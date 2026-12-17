import type { DropPin, StyleId, UnlockedDrop, Visibility } from "@/shared/drops";

const TOKEN_KEY = "sora-owner-token";

/** この端末で置いたスタンプを消すための合鍵 */
function ownerToken(): string {
	let token = localStorage.getItem(TOKEN_KEY);
	if (!token) {
		// randomUUID は HTTPS 以外で使えないため getRandomValues で作る
		token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
			b.toString(16).padStart(2, "0")
		).join("");
		localStorage.setItem(TOKEN_KEY, token);
	}
	return token;
}

async function call<T>(path: string, body?: unknown, method = "POST"): Promise<T> {
	let response: Response;
	try {
		response = await fetch(`/api${path}`, {
			method,
			headers: { "content-type": "application/json", "x-owner-token": ownerToken() },
			body: body === undefined ? undefined : JSON.stringify(body),
		});
	} catch {
		throw new Error("通信できませんでした");
	}
	if (response.status === 204) return undefined as T;
	const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
	if (!response.ok || !data) throw new Error(data?.error ?? "サーバーに接続できません");
	return data;
}

type Position = { lat: number; lng: number };

export const stylizeSketch = (image: string, style: StyleId) =>
	call<{ image: string }>("/stylize", { image, style });

export const createDrop = (
	input: Position & {
		image: string;
		style: StyleId;
		message: string;
		visibility: Visibility;
		friendCode: string;
	}
) => call<DropPin>("/drops", input);

export const searchDrops = (position: Position, friendCodes: string[]) =>
	call<{ pins: DropPin[] }>("/drops/search", {
		lat: position.lat,
		lng: position.lng,
		friendCodes,
	});

export const unlockDrop = (id: string, position: Position, friendCodes: string[]) =>
	call<UnlockedDrop>(`/drops/${id}/unlock`, {
		lat: position.lat,
		lng: position.lng,
		friendCodes,
	});

export const deleteDrop = (id: string) => call<void>(`/drops/${id}`, undefined, "DELETE");
