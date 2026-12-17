export type AppTab = "map" | "drop" | "collection" | "studio" | "home";

export type StudioMode = "draw" | "stamp";

export type BrushTool = "pen" | "eraser";

export type CanvasBackdrop = "paper" | "camera" | "night";

export interface StrokeLine {
	id: string;
	tool: BrushTool;
	color: string;
	strokeWidth: number;
	points: number[];
}

export interface StampAsset {
	id: string;
	name: string;
	src: string;
	isCustom: boolean;
	createdAt?: number;
}

export interface PlacedStampItem {
	id: string;
	stampId: string;
	name: string;
	src: string;
	x: number;
	y: number;
	width: number;
	height: number;
	scaleX: number;
	scaleY: number;
	rotation: number;
}

export interface CanvasSnapshot {
	strokes: StrokeLine[];
	placedStamps: PlacedStampItem[];
}

export interface LocalProfile {
	displayName: string;
	handle: string;
	bio: string;
	avatarEmoji: string;
	/** 端末の写真から作ったアイコン。あれば絵文字より優先 */
	avatarImage?: string;
}

export interface LocalPost {
	id: string;
	title: string;
	caption: string;
	tags: string[];
	createdAt: string;
	liked: boolean;
	likes: number;
	imageDataUrl: string;
	strokeCount: number;
	stampCount?: number;
	isSample?: boolean;
}

export interface AppSettings {
	mirrorCamera: boolean;
	showHandSkeleton: boolean;
	smoothing: number;
	canvasBackdrop: CanvasBackdrop;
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
