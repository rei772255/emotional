import {
	distanceMeters,
	FRIEND_CODE_MIN,
	MAX_FRIEND_CODES,
	MESSAGE_MAX,
	normalizeFriendCode,
	STYLES,
	UNLOCK_RADIUS_M,
	type StyleId,
	type Visibility,
} from "./shared/drops";

const MODEL = "@cf/black-forest-labs/flux-2-klein-4b";
const MAX_BODY_CHARS = 2_100_000;
/** D1 の1行上限(2MB)に収まる大きさ */
const MAX_IMAGE_BYTES = 1_500_000;
const SEARCH_SPAN_DEG = 0.2;
const DATA_URL_PREFIX = "data:image/png;base64,";

class HttpError extends Error {
	constructor(
		readonly status: number,
		message: string
	) {
		super(message);
	}
}

interface PinRow {
	id: string;
	lat: number;
	lng: number;
	visibility: Visibility;
	owner_hash: string;
	created_at: number;
}

interface DropRow extends PinRow {
	message: string;
	style: StyleId;
	friend_hash: string | null;
	image: number[];
}

async function sha256(text: string): Promise<string> {
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
	return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** 合言葉は表記ゆれを吸収してからハッシュ化する。短すぎるものは無効 */
async function friendHash(code: unknown): Promise<string | null> {
	if (typeof code !== "string") return null;
	const normalized = normalizeFriendCode(code);
	return normalized.length >= FRIEND_CODE_MIN ? sha256(`friend:${normalized}`) : null;
}

async function friendHashes(codes: unknown): Promise<string[]> {
	if (!Array.isArray(codes)) return [];
	const hashes = await Promise.all(codes.slice(0, MAX_FRIEND_CODES).map(friendHash));
	return hashes.filter((hash): hash is string => hash !== null);
}

async function ownerHash(request: Request): Promise<string | null> {
	const token = request.headers.get("x-owner-token");
	return token && token.length >= 16 ? sha256(`owner:${token}`) : null;
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
	if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_CHARS) {
		throw new HttpError(413, "データが大きすぎます");
	}
	const text = await request.text();
	if (text.length > MAX_BODY_CHARS) throw new HttpError(413, "データが大きすぎます");
	try {
		const body: unknown = JSON.parse(text);
		if (body && typeof body === "object") return body as Record<string, unknown>;
	} catch {
		// 下でまとめてエラーにする
	}
	throw new HttpError(400, "リクエストの形式が正しくありません");
}

function readPosition(body: Record<string, unknown>) {
	const { lat, lng } = body;
	if (
		typeof lat !== "number" ||
		typeof lng !== "number" ||
		!(Math.abs(lat) <= 90) ||
		!(Math.abs(lng) <= 180)
	) {
		throw new HttpError(400, "位置情報が正しくありません");
	}
	return { lat, lng };
}

function readPng(value: unknown): Uint8Array {
	if (typeof value !== "string" || !value.startsWith(DATA_URL_PREFIX)) {
		throw new HttpError(400, "PNG画像が必要です");
	}
	let binary: string;
	try {
		binary = atob(value.slice(DATA_URL_PREFIX.length));
	} catch {
		throw new HttpError(400, "画像を読み取れません");
	}
	if (binary.length > MAX_IMAGE_BYTES) throw new HttpError(413, "画像が大きすぎます");
	const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
	if (bytes[0] !== 0x89 || bytes[1] !== 0x50 || bytes[2] !== 0x4e || bytes[3] !== 0x47) {
		throw new HttpError(400, "PNG画像が必要です");
	}
	return bytes;
}

function toDataUrl(bytes: number[]): string {
	let binary = "";
	for (let i = 0; i < bytes.length; i += 0x8000) {
		binary += String.fromCharCode(...bytes.slice(i, i + 0x8000));
	}
	return DATA_URL_PREFIX + btoa(binary);
}

async function enforceLimit(limiter: RateLimit, request: Request) {
	const key = request.headers.get("cf-connecting-ip") ?? "local";
	const { success } = await limiter.limit({ key });
	if (!success) throw new HttpError(429, "少し時間をおいて試してください");
}

function toPin(row: PinRow, owner: string | null) {
	return {
		id: row.id,
		lat: row.lat,
		lng: row.lng,
		createdAt: row.created_at,
		visibility: row.visibility,
		mine: row.owner_hash === owner,
	};
}

/** ラフな線画をスタイル変換する。背景の透過はブラウザ側で行う */
async function stylize(request: Request, env: Env) {
	await enforceLimit(env.STYLIZE_LIMIT, request);
	const body = await readJson(request);
	const style = STYLES.find((s) => s.id === body.style);
	if (!style) throw new HttpError(400, "スタイルが正しくありません");
	const sketch = readPng(body.image);

	const form = new FormData();
	form.append("input_image_0", new Blob([sketch], { type: "image/png" }));
	form.append(
		"prompt",
		`Turn the rough doodle in image 0 into a polished, funny sticker. Style: ${style.prompt}. ` +
			"Keep the composition and pose of the doodle. Single subject, centered, " +
			"isolated on a plain pure white background. " +
			"If the doodle contains handwritten letters or words, keep exactly the same characters " +
			"in the same place as large, bold, clearly legible lettering. " +
			"Never translate, rewrite, add or remove any text."
	);
	form.append("width", "768");
	form.append("height", "768");
	const encoded = new Response(form);

	let image: string | undefined;
	try {
		const result = await env.AI.run(MODEL, {
			multipart: {
				body: encoded.body as ReadableStream,
				contentType: encoded.headers.get("content-type") as string,
			},
		});
		image = (result as { image?: string }).image;
	} catch (error) {
		console.error("stylize failed", error);
	}
	if (!image) throw new HttpError(502, "AI変換に失敗しました");
	return Response.json({ image });
}

async function createDrop(request: Request, env: Env) {
	await enforceLimit(env.DROP_LIMIT, request);
	const body = await readJson(request);
	const { lat, lng } = readPosition(body);
	const owner = await ownerHash(request);
	if (!owner) throw new HttpError(400, "端末トークンがありません");
	const style = STYLES.find((s) => s.id === body.style);
	if (!style) throw new HttpError(400, "スタイルが正しくありません");
	const visibility = body.visibility;
	if (visibility !== "public" && visibility !== "friends") {
		throw new HttpError(400, "公開範囲が正しくありません");
	}
	const friends = visibility === "friends" ? await friendHash(body.friendCode) : null;
	if (visibility === "friends" && !friends) {
		throw new HttpError(400, `合言葉は${FRIEND_CODE_MIN}文字以上で設定してください`);
	}
	const message = typeof body.message === "string" ? body.message.trim() : "";
	if (message.length > MESSAGE_MAX) throw new HttpError(400, "メッセージが長すぎます");
	const image = readPng(body.image);

	const row: PinRow = {
		id: crypto.randomUUID(),
		lat,
		lng,
		visibility,
		owner_hash: owner,
		created_at: Date.now(),
	};
	await env.DB.prepare(
		`INSERT INTO drops (id, lat, lng, message, style, visibility, friend_hash, owner_hash, image, created_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
	)
		.bind(row.id, lat, lng, message, style.id, visibility, friends, owner, image, row.created_at)
		.run();
	return Response.json(toPin(row, owner), { status: 201 });
}

/** 周辺のピン一覧。画像とメッセージは返さない */
async function searchDrops(request: Request, env: Env) {
	const body = await readJson(request);
	const { lat, lng } = readPosition(body);
	const owner = await ownerHash(request);
	const friends = await friendHashes(body.friendCodes);
	const { results } = await env.DB.prepare(
		`SELECT id, lat, lng, visibility, owner_hash, created_at FROM drops
		 WHERE lat BETWEEN ?1 AND ?2 AND lng BETWEEN ?3 AND ?4
		   AND (visibility = 'public' OR friend_hash IN (SELECT value FROM json_each(?5)) OR owner_hash = ?6)
		 ORDER BY created_at DESC LIMIT 200`
	)
		.bind(
			lat - SEARCH_SPAN_DEG,
			lat + SEARCH_SPAN_DEG,
			lng - SEARCH_SPAN_DEG,
			lng + SEARCH_SPAN_DEG,
			JSON.stringify(friends),
			owner
		)
		.all<PinRow>();
	return Response.json({ pins: results.map((row) => toPin(row, owner)) });
}

/** 現在地が半径内のときだけ中身を返す */
async function unlockDrop(request: Request, env: Env, id: string) {
	const body = await readJson(request);
	const position = readPosition(body);
	const owner = await ownerHash(request);
	const friends = await friendHashes(body.friendCodes);
	const row = await env.DB.prepare("SELECT * FROM drops WHERE id = ?").bind(id).first<DropRow>();
	const allowed =
		row &&
		(row.visibility === "public" || row.owner_hash === owner ||
			(row.friend_hash !== null && friends.includes(row.friend_hash)));
	if (!allowed) throw new HttpError(404, "スタンプが見つかりません");
	const distance = distanceMeters(position, row);
	if (distance > UNLOCK_RADIUS_M) {
		throw new HttpError(403, `あと約${Math.ceil(distance - UNLOCK_RADIUS_M)}m近づくと見られます`);
	}
	return Response.json({
		...toPin(row, owner),
		message: row.message,
		style: row.style,
		image: toDataUrl(row.image),
	});
}

async function deleteDrop(request: Request, env: Env, id: string) {
	const owner = await ownerHash(request);
	const result = await env.DB.prepare("DELETE FROM drops WHERE id = ? AND owner_hash = ?")
		.bind(id, owner)
		.run();
	if (result.meta.changes === 0) throw new HttpError(404, "スタンプが見つかりません");
	return new Response(null, { status: 204 });
}

export default {
	async fetch(request, env): Promise<Response> {
		const { pathname } = new URL(request.url);
		const [, api, resource, id, action] = pathname.split("/");
		try {
			if (api === "api") {
				const post = request.method === "POST";
				if (resource === "stylize" && !id && post) return await stylize(request, env);
				if (resource === "drops") {
					if (!id && post) return await createDrop(request, env);
					if (id === "search" && !action && post) return await searchDrops(request, env);
					if (id && action === "unlock" && post) return await unlockDrop(request, env, id);
					if (id && !action && request.method === "DELETE") {
						return await deleteDrop(request, env, id);
					}
				}
			}
			throw new HttpError(404, "Not Found");
		} catch (error) {
			if (error instanceof HttpError) {
				return Response.json({ error: error.message }, { status: error.status });
			}
			console.error(error);
			return Response.json({ error: "サーバーでエラーが起きました" }, { status: 500 });
		}
	},
} satisfies ExportedHandler<Env>;
