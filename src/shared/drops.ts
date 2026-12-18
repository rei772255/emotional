// Worker とブラウザの両方で使う定義

/** この距離以内に近づくとスタンプの中身が見られる */
export const UNLOCK_RADIUS_M = 50;

export const MESSAGE_MAX = 60;
export const FRIEND_CODE_MIN = 4;
/** 全角・半角や大文字小文字の違いを同じあいことばとして扱う */
export function normalizeFriendCode(code: string): string {
	return code.normalize("NFKC").trim().toLowerCase();
}

/** 1回の検索で使えるあいことばの数 */
export const MAX_FRIEND_CODES = 20;

export const STYLES = [
	{
		id: "yurukawa",
		label: "ゆるかわ",
		emoji: "🐣",
		prompt: "cute kawaii messenger sticker, soft pastel colors, thick rounded outlines, funny expression",
	},
	{
		id: "amecomi",
		label: "劇画",
		emoji: "💥",
		prompt: "american comic book art, dramatic gekiga shading, bold black ink, halftone, over the top",
	},
	{
		id: "clay",
		label: "3Dクレイ",
		emoji: "🧸",
		prompt: "3D claymation figurine, glossy plasticine, studio lighting, adorable and silly",
	},
	{
		id: "neon",
		label: "ネオン",
		emoji: "🌃",
		prompt: "glowing neon sign, vivid saturated tubes on a dark solid sign board, retro nightlife",
	},
] as const;

export type StyleId = (typeof STYLES)[number]["id"];

export type Visibility = "public" | "friends";

export interface DropPin {
	id: string;
	lat: number;
	lng: number;
	createdAt: number;
	visibility: Visibility;
	mine: boolean;
}

export interface UnlockedDrop extends DropPin {
	message: string;
	style: StyleId;
	image: string;
}

export function distanceMeters(
	a: { lat: number; lng: number },
	b: { lat: number; lng: number }
): number {
	const rad = Math.PI / 180;
	const dLat = (b.lat - a.lat) * rad;
	const dLng = (b.lng - a.lng) * rad;
	const h =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
	return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}
