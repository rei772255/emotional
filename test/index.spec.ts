import { applyD1Migrations } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import { distanceMeters } from "../src/shared/drops";

const PNG =
	"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const HERE = { lat: 43.0621, lng: 141.3544 };
/** 約100m北 */
const AWAY = { lat: HERE.lat + 0.0009, lng: HERE.lng };
const OWNER = "owner-token-aaaaaaaa";
const OTHER = "other-token-bbbbbbbb";

function api(path: string, body: unknown, owner = OTHER, method = "POST") {
	return exports.default.fetch(`http://example.com/api${path}`, {
		method,
		headers: { "x-owner-token": owner },
		body: method === "DELETE" ? undefined : JSON.stringify(body),
	});
}

async function drop(extra: Record<string, unknown> = {}) {
	const response = await api(
		"/drops",
		{ ...HERE, image: PNG, style: "clay", visibility: "public", message: "おつかれ", ...extra },
		OWNER
	);
	expect(response.status).toBe(201);
	return ((await response.json()) as { id: string }).id;
}

async function search(extra: Record<string, unknown> = {}) {
	const response = await api("/drops/search", { ...HERE, ...extra });
	return ((await response.json()) as { pins: Array<Record<string, unknown>> }).pins;
}

beforeAll(async () => {
	const { TEST_MIGRATIONS } = env as unknown as {
		TEST_MIGRATIONS: Parameters<typeof applyD1Migrations>[1];
	};
	await applyD1Migrations(env.DB, TEST_MIGRATIONS);
});

describe("distanceMeters", () => {
	it("緯度0.0009度は約100m", () => {
		expect(distanceMeters(HERE, AWAY)).toBeCloseTo(100, 0);
	});
});

describe("drops API", () => {
	it("一覧には中身が含まれない", async () => {
		const id = await drop();
		const pin = (await search()).find((p) => p.id === id);
		expect(pin).toMatchObject({ mine: false });
		expect(pin).not.toHaveProperty("image");
		expect(pin).not.toHaveProperty("message");
	});

	it("半径50m以内でだけ中身が返る", async () => {
		const id = await drop();
		expect((await api(`/drops/${id}/unlock`, AWAY)).status).toBe(403);
		const near = await api(`/drops/${id}/unlock`, HERE);
		expect(near.status).toBe(200);
		expect(await near.json()).toMatchObject({ message: "おつかれ", image: PNG });
	});

	it("フレンド限定は合言葉がないと見えない", async () => {
		const id = await drop({ visibility: "friends", friendCode: "きょうだい" });
		expect((await search()).some((p) => p.id === id)).toBe(false);
		expect((await api(`/drops/${id}/unlock`, HERE)).status).toBe(404);
		expect((await search({ friendCodes: ["きょうだい"] })).some((p) => p.id === id)).toBe(true);
		const opened = await api(`/drops/${id}/unlock`, { ...HERE, friendCodes: ["ぜんぜん違う", "きょうだい"] });
		expect(opened.status).toBe(200);
	});

	it("別の合言葉では見えない", async () => {
		const id = await drop({ visibility: "friends", friendCode: "やきゅうぶ" });
		expect((await search({ friendCodes: ["きょうだい"] })).some((p) => p.id === id)).toBe(false);
		expect((await search({ friendCodes: ["きょうだい", "やきゅうぶ"] })).some((p) => p.id === id)).toBe(
			true
		);
	});

	it("削除できるのは置いた端末だけ", async () => {
		const id = await drop();
		expect((await api(`/drops/${id}`, null, OTHER, "DELETE")).status).toBe(404);
		expect((await api(`/drops/${id}`, null, OWNER, "DELETE")).status).toBe(204);
	});

	it("PNG以外は受け付けない", async () => {
		const response = await api(
			"/drops",
			{ ...HERE, image: "data:image/png;base64,aGVsbG8=", style: "clay", visibility: "public" },
			OWNER
		);
		expect(response.status).toBe(400);
	});
});
