import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
	deleteCollectionItem,
	deleteCustomStampFromDb,
	loadCollection,
	loadCustomStampsFromDb,
	saveCollectionItem,
	saveCustomStampToDb,
} from "@/lib/soraDb";
import type { DropPin, StyleId, UnlockedDrop, Visibility } from "@/shared/drops";
import type {
	AppSettings,
	AppTab,
	BrushTool,
	CanvasBackdrop,
	CanvasSnapshot,
	FriendGroup,
	GeoPosition,
	LocalProfile,
	PlacedStampItem,
	StampAsset,
	StrokeLine,
	StudioMode,
} from "@/types/sora";

const DEFAULT_PROFILE: LocalProfile = {
	displayName: "わたしのSORA",
	handle: "@my_sora",
	bio: "空中に描いて遊ぶ、わたしだけのクリエイティブノート。",
	avatarEmoji: "☁️",
};

const DEFAULT_SETTINGS: AppSettings = {
	mirrorCamera: true,
	showHandSkeleton: true,
	smoothing: 0.45,
	canvasBackdrop: "camera",
};

const MAX_HISTORY = 40;

interface SoraState {
	// Navigation
	activeTab: AppTab;
	setActiveTab: (tab: AppTab) => void;
	studioMode: StudioMode;
	setStudioMode: (mode: StudioMode) => void;

	// メニューシート・設定
	sheetOpen: boolean;
	setSheetOpen: (open: boolean) => void;
	/** シートを開いてメニュー一覧を見せる */
	showMenu: () => void;
	settingsOpen: boolean;
	setSettingsOpen: (open: boolean) => void;
	/** 初回の説明を見たか (persisted) */
	introSeen: boolean;
	setIntroSeen: (seen: boolean) => void;

	// 現在地 (App が見張って、画面側は読むだけ)
	position: GeoPosition | null;
	geoError: string | null;
	setGeo: (position: GeoPosition | null, error: string | null) => void;

	// 地図のピンとコレクション
	pins: DropPin[];
	setPins: (pins: DropPin[]) => void;
	upsertPin: (pin: DropPin) => void;
	removePin: (id: string) => void;
	collection: UnlockedDrop[];
	collectionLoaded: boolean;
	hydrateCollection: () => Promise<void>;
	collectItem: (item: UnlockedDrop) => void;
	discardItem: (id: string) => void;
	openedDrop: UnlockedDrop | null;
	/** カメラ越しに浮かべているスタンプ */
	arStamp: { image: string; message: string; motion: boolean } | null;
	setArStamp: (ar: { image: string; message: string; motion: boolean } | null) => void;
	setOpenedDrop: (item: UnlockedDrop | null) => void;

	// グループのあいことば (persisted)
	groups: FriendGroup[];
	addGroup: (name: string, code: string) => void;
	removeGroup: (id: string) => void;

	// 落書きドロップの前回の選択 (persisted)
	dropStyle: StyleId;
	/** false のときは AI を使わず、線画に白フチを付けるだけ */
	dropUseAi: boolean;
	dropVisibility: Visibility;
	activeGroupId: string | null;
	setDropPrefs: (
		patch: Partial<Pick<SoraState, "dropStyle" | "dropUseAi" | "dropVisibility" | "activeGroupId">>
	) => void;

	// Local Profile & Settings (persisted to localStorage)
	profile: LocalProfile;
	updateProfile: (patch: Partial<LocalProfile>) => void;
	settings: AppSettings;
	updateSettings: (patch: Partial<AppSettings>) => void;

	// Drawing Tool State (Phase 2)
	tool: BrushTool;
	color: string;
	strokeWidth: number;
	setTool: (tool: BrushTool) => void;
	setColor: (color: string) => void;
	setStrokeWidth: (width: number) => void;
	setCanvasBackdrop: (backdrop: CanvasBackdrop) => void;

	// Custom Stamps (IndexedDB)
	customStamps: StampAsset[];
	customStampsLoaded: boolean;
	hydrateCustomStamps: () => Promise<void>;
	addCustomStamp: (name: string, dataUrl: string) => Promise<StampAsset>;
	removeCustomStamp: (stampId: string) => Promise<void>;

	// Canvas Entities (Strokes + Placed Stamps) & Unified Undo/Redo
	strokes: StrokeLine[];
	placedStamps: PlacedStampItem[];
	selectedStampId: string | null;
	undoStack: CanvasSnapshot[];
	redoStack: CanvasSnapshot[];

	beginStroke: (x: number, y: number) => void;
	appendStrokePoint: (x: number, y: number) => void;
	endStroke: () => void;

	placeStamp: (stamp: StampAsset, x: number, y: number, size: number) => void;
	selectPlacedStamp: (id: string | null) => void;
	updatePlacedStamp: (
		id: string,
		patch: Partial<Pick<PlacedStampItem, "x" | "y" | "scaleX" | "scaleY" | "rotation">>,
		recordHistory?: boolean
	) => void;
	removePlacedStamp: (id: string) => void;
	bringPlacedStampToFront: (id: string) => void;
	pushCanvasHistory: () => void;

	undo: () => void;
	redo: () => void;
	clearCanvas: () => void;
}

function makeSnapshot(state: Pick<SoraState, "strokes" | "placedStamps">): CanvasSnapshot {
	return {
		strokes: state.strokes,
		placedStamps: state.placedStamps,
	};
}

export const useSoraStore = create<SoraState>()(
	persist(
		(set, get) => ({
			activeTab: "map",
			// 地図に戻るときはシートを閉じ、それ以外の画面ではシートを開く
			setActiveTab: (activeTab) => set({ activeTab, sheetOpen: activeTab !== "map" }),
			sheetOpen: false,
			setSheetOpen: (sheetOpen) => set({ sheetOpen }),
			showMenu: () => set({ activeTab: "map", sheetOpen: true }),
			settingsOpen: false,
			setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
			introSeen: false,
			setIntroSeen: (introSeen) => set({ introSeen }),

			position: null,
			geoError: null,
			setGeo: (position, geoError) =>
				set((state) => ({ position: position ?? state.position, geoError })),

			pins: [],
			setPins: (pins) => set({ pins }),
			upsertPin: (pin) =>
				set((state) => ({ pins: [pin, ...state.pins.filter((p) => p.id !== pin.id)] })),
			removePin: (id) => set((state) => ({ pins: state.pins.filter((p) => p.id !== id) })),
			collection: [],
			collectionLoaded: false,
			hydrateCollection: async () => {
				if (get().collectionLoaded) return;
				set({ collectionLoaded: true });
				try {
					const saved = await loadCollection();
					set((state) => ({
						collection: [
							...state.collection,
							...saved.filter((item) => !state.collection.some((c) => c.id === item.id)),
						].sort((a, b) => b.createdAt - a.createdAt),
					}));
				} catch {
					// IndexedDBが使えない環境でもセッション内では使える
				}
			},
			collectItem: (item) => {
				set((state) => ({
					collection: [item, ...state.collection.filter((c) => c.id !== item.id)],
				}));
				void saveCollectionItem(item).catch(() => {});
			},
			discardItem: (id) => {
				set((state) => ({
					collection: state.collection.filter((c) => c.id !== id),
					openedDrop: state.openedDrop?.id === id ? null : state.openedDrop,
				}));
				void deleteCollectionItem(id).catch(() => {});
			},
			arStamp: null,
			setArStamp: (arStamp) => set({ arStamp }),
			openedDrop: null,
			setOpenedDrop: (openedDrop) => set({ openedDrop }),

			groups: [],
			addGroup: (name, code) =>
				set((state) => {
					const group: FriendGroup = {
						id: `group-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
						name,
						code,
					};
					return {
						groups: [...state.groups, group],
						activeGroupId: state.activeGroupId ?? group.id,
					};
				}),
			removeGroup: (id) =>
				set((state) => {
					const groups = state.groups.filter((g) => g.id !== id);
					return {
						groups,
						activeGroupId: state.activeGroupId === id ? (groups[0]?.id ?? null) : state.activeGroupId,
					};
				}),
			studioMode: "draw",
			setStudioMode: (studioMode) =>
				set((state) => ({
					studioMode,
					selectedStampId: studioMode === "draw" ? null : state.selectedStampId,
				})),

			dropStyle: "yurukawa",
			dropUseAi: true,
			dropVisibility: "public",
			activeGroupId: null,
			setDropPrefs: (patch) => set(patch),

			profile: DEFAULT_PROFILE,
			updateProfile: (patch) =>
				set((state) => ({
					profile: { ...state.profile, ...patch },
				})),

			settings: DEFAULT_SETTINGS,
			updateSettings: (patch) =>
				set((state) => ({
					settings: { ...state.settings, ...patch },
				})),

			tool: "pen",
			color: "#0ea5e9",
			strokeWidth: 10,
			setTool: (tool) => set({ tool }),
			setColor: (color) =>
				set((state) => ({
					color,
					tool: state.tool === "eraser" ? "pen" : state.tool,
				})),
			setStrokeWidth: (strokeWidth) => set({ strokeWidth }),
			setCanvasBackdrop: (canvasBackdrop) =>
				set((state) => ({
					settings: { ...state.settings, canvasBackdrop },
				})),

			customStamps: [],
			customStampsLoaded: false,
			hydrateCustomStamps: async () => {
				if (get().customStampsLoaded) return;
				try {
					const loaded = await loadCustomStampsFromDb();
					set({ customStamps: loaded, customStampsLoaded: true });
				} catch {
					set({ customStampsLoaded: true });
				}
			},
			addCustomStamp: async (name, dataUrl) => {
				const newStamp: StampAsset = {
					id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
					name,
					src: dataUrl,
					isCustom: true,
					createdAt: Date.now(),
				};
				set((state) => ({
					customStamps: [newStamp, ...state.customStamps],
				}));
				try {
					await saveCustomStampToDb(newStamp);
				} catch {
					// IndexedDBが使えない環境でもセッション内ではそのまま利用可能にする
				}
				return newStamp;
			},
			removeCustomStamp: async (stampId) => {
				set((state) => ({
					customStamps: state.customStamps.filter((s) => s.id !== stampId),
				}));
				try {
					await deleteCustomStampFromDb(stampId);
				} catch {
					// ignore
				}
			},

			strokes: [],
			placedStamps: [],
			selectedStampId: null,
			undoStack: [],
			redoStack: [],

			beginStroke: (x, y) => {
				const state = get();
				const nextUndo = [...state.undoStack, makeSnapshot(state)].slice(-MAX_HISTORY);
				const newLine: StrokeLine = {
					id: `stroke-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
					tool: state.tool,
					color: state.color,
					strokeWidth: state.strokeWidth,
					points: [x, y, x + 0.1, y + 0.1],
				};
				set({
					undoStack: nextUndo,
					redoStack: [],
					strokes: [...state.strokes, newLine],
				});
			},

			appendStrokePoint: (x, y) => {
				set((state) => {
					if (state.strokes.length === 0) return state;
					const lastIndex = state.strokes.length - 1;
					const last = state.strokes[lastIndex];
					const len = last.points.length;
					if (len >= 2) {
						const dx = x - last.points[len - 2];
						const dy = y - last.points[len - 1];
						if (dx * dx + dy * dy < 4) return state;
					}
					const updated: StrokeLine = {
						...last,
						points: [...last.points, x, y],
					};
					const next = state.strokes.slice();
					next[lastIndex] = updated;
					return { strokes: next };
				});
			},

			endStroke: () => {},

			placeStamp: (stamp, x, y, size) => {
				const state = get();
				const nextUndo = [...state.undoStack, makeSnapshot(state)].slice(-MAX_HISTORY);
				const newItem: PlacedStampItem = {
					id: `placed-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
					stampId: stamp.id,
					name: stamp.name,
					src: stamp.src,
					x,
					y,
					width: size,
					height: size,
					scaleX: 1,
					scaleY: 1,
					rotation: 0,
				};
				set({
					undoStack: nextUndo,
					redoStack: [],
					placedStamps: [...state.placedStamps, newItem],
					selectedStampId: newItem.id,
					studioMode: "stamp",
				});
			},

			selectPlacedStamp: (selectedStampId) => set({ selectedStampId }),

			updatePlacedStamp: (id, patch, recordHistory = true) => {
				const state = get();
				const nextStamps = state.placedStamps.map((item) =>
					item.id === id ? { ...item, ...patch } : item
				);
				if (recordHistory) {
					set({
						undoStack: [...state.undoStack, makeSnapshot(state)].slice(-MAX_HISTORY),
						redoStack: [],
						placedStamps: nextStamps,
					});
				} else {
					set({ placedStamps: nextStamps });
				}
			},

			removePlacedStamp: (id) => {
				const state = get();
				if (!state.placedStamps.some((item) => item.id === id)) return;
				set({
					undoStack: [...state.undoStack, makeSnapshot(state)].slice(-MAX_HISTORY),
					redoStack: [],
					placedStamps: state.placedStamps.filter((item) => item.id !== id),
					selectedStampId: state.selectedStampId === id ? null : state.selectedStampId,
				});
			},

			bringPlacedStampToFront: (id) => {
				const state = get();
				const target = state.placedStamps.find((item) => item.id === id);
				if (!target) return;
				const others = state.placedStamps.filter((item) => item.id !== id);
				set({
					undoStack: [...state.undoStack, makeSnapshot(state)].slice(-MAX_HISTORY),
					redoStack: [],
					placedStamps: [...others, target],
				});
			},

			pushCanvasHistory: () => {
				const state = get();
				set({
					undoStack: [...state.undoStack, makeSnapshot(state)].slice(-MAX_HISTORY),
					redoStack: [],
				});
			},

			undo: () => {
				const state = get();
				if (state.undoStack.length === 0) return;
				const previous = state.undoStack[state.undoStack.length - 1];
				const nextSelected = previous.placedStamps.some((s) => s.id === state.selectedStampId)
					? state.selectedStampId
					: null;
				set({
					strokes: previous.strokes,
					placedStamps: previous.placedStamps,
					selectedStampId: nextSelected,
					undoStack: state.undoStack.slice(0, -1),
					redoStack: [...state.redoStack, makeSnapshot(state)].slice(-MAX_HISTORY),
				});
			},

			redo: () => {
				const state = get();
				if (state.redoStack.length === 0) return;
				const next = state.redoStack[state.redoStack.length - 1];
				const nextSelected = next.placedStamps.some((s) => s.id === state.selectedStampId)
					? state.selectedStampId
					: null;
				set({
					strokes: next.strokes,
					placedStamps: next.placedStamps,
					selectedStampId: nextSelected,
					undoStack: [...state.undoStack, makeSnapshot(state)].slice(-MAX_HISTORY),
					redoStack: state.redoStack.slice(0, -1),
				});
			},

			clearCanvas: () => {
				const state = get();
				if (state.strokes.length === 0 && state.placedStamps.length === 0) return;
				set({
					undoStack: [...state.undoStack, makeSnapshot(state)].slice(-MAX_HISTORY),
					redoStack: [],
					strokes: [],
					placedStamps: [],
					selectedStampId: null,
				});
			},
		}),
		{
			name: "sora-app-storage-v1",
			storage: createJSONStorage(() => localStorage),
			partialize: (state) => ({
				introSeen: state.introSeen,
				dropStyle: state.dropStyle,
				dropUseAi: state.dropUseAi,
				dropVisibility: state.dropVisibility,
				activeGroupId: state.activeGroupId,
				groups: state.groups,
				profile: state.profile,
				settings: state.settings,
				tool: state.tool,
				color: state.color,
				strokeWidth: state.strokeWidth,
			}),
			merge: (persistedState, currentState) => {
				const persisted = persistedState as Partial<SoraState> | undefined;
				const mergedTool: BrushTool = persisted?.tool === "eraser" ? "eraser" : "pen";
				return {
					...currentState,
					...persisted,
					tool: mergedTool,
				};
			},
		}
	)
);
