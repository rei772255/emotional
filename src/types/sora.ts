export type AppTab = "map" | "drop" | "collection";

export interface LocalProfile {
	displayName: string;
	handle: string;
	bio: string;
	avatarEmoji: string;
	/** 端末の写真から作ったアイコン。あれば絵文字より優先 */
	avatarImage?: string;
}

export interface FriendGroup {
	id: string;
	/** 自分の端末だけの呼び名 (相手には伝わらない) */
	name: string;
	/** 同じあいことばを入れた人どうしでスタンプが見える */
	code: string;
}

export interface GeoPosition {
	lat: number;
	lng: number;
	accuracy: number;
}
