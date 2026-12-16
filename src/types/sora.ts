export type AppTab = "home" | "studio" | "profile";

export type StudioMode = "draw" | "stamp";

export type BrushTool = "pen" | "marker" | "neon" | "chalk" | "eraser";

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
