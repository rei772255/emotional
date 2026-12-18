import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { deleteCollectionItem, loadCollection, saveCollectionItem } from "@/lib/soraDb";
import type { DropPin, StyleId, UnlockedDrop, Visibility } from "@/shared/drops";
import type { AppTab, FriendGroup, GeoPosition, LocalProfile } from "@/types/sora";

const DEFAULT_PROFILE: LocalProfile = {
	displayName: "わたしのMap on",
	handle: "@my_mapon",
	bio: "落書きをスタンプにして、街に置いていく。",
	avatarEmoji: "☁️",
};

interface SoraState {
	// Navigation
	activeTab: AppTab;
	setActiveTab: (tab: AppTab) => void;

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

	// Local Profile (persisted to localStorage)
	profile: LocalProfile;
	updateProfile: (patch: Partial<LocalProfile>) => void;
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
			}),
		}
	)
);
