import { ChevronLeft, Menu, Pencil } from "lucide-react";
import { useEffect } from "react";
import { ArViewer } from "@/components/ArViewer";
import { CollectionPanel } from "@/components/CollectionPanel";
import { BottomSheet } from "@/components/BottomSheet";
import { DrawStudioView } from "@/components/DrawStudioView";
import { DropView } from "@/components/DropView";
import { IntroDialog } from "@/components/IntroDialog";
import { InviteDialog } from "@/components/InviteDialog";
import { MapView } from "@/components/MapView";
import { MenuPanel } from "@/components/MenuPanel";
import { SettingsView } from "@/components/SettingsView";
import { StampDialog } from "@/components/StampDialog";
import { useGeolocationWatcher } from "@/hooks/useGeolocation";
import { useSoraStore } from "@/store/useSoraStore";
import type { AppTab } from "@/types/sora";

const TITLES: Record<AppTab, string> = {
	map: "メニュー",
	drop: "落書きして置く",
	collection: "コレクション",
	studio: "空中描画",
};

export function App() {
	const activeTab = useSoraStore((s) => s.activeTab);
	const sheetOpen = useSoraStore((s) => s.sheetOpen);
	const settingsOpen = useSoraStore((s) => s.settingsOpen);
	const setSheetOpen = useSoraStore((s) => s.setSheetOpen);
	const setActiveTab = useSoraStore((s) => s.setActiveTab);
	const showMenu = useSoraStore((s) => s.showMenu);
	const setSettingsOpen = useSoraStore((s) => s.setSettingsOpen);
	const hydrateCollection = useSoraStore((s) => s.hydrateCollection);

	const introSeen = useSoraStore((s) => s.introSeen);
	useGeolocationWatcher(introSeen);
	useEffect(() => {
		void hydrateCollection();
	}, [hydrateCollection]);

	return (
		<div className="fixed inset-0 overflow-hidden bg-slate-100 text-slate-900">
			<MapView />

			<button
				type="button"
				aria-label="設定を開く"
				onClick={() => setSettingsOpen(true)}
				className="absolute right-3 top-[calc(12px+env(safe-area-inset-top))] z-20 flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-md transition active:scale-95 cursor-pointer"
			>
				<Menu className="h-5 w-5" />
			</button>

			<BottomSheet
				open={sheetOpen}
				onOpenChange={setSheetOpen}
				peek={
					<button
						type="button"
						onClick={() => setActiveTab("drop")}
						className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 text-sm font-bold text-white shadow-sm transition active:scale-[0.98] cursor-pointer"
					>
						<Pencil className="h-4 w-4" />
						落書きして置く
					</button>
				}
			>
				<div className="flex h-full flex-col">
					<div className="relative flex h-10 shrink-0 items-center px-2">
						{activeTab === "map" ? (
							<h2 className="px-2 text-lg font-extrabold text-slate-900">{TITLES.map}</h2>
						) : (
							<>
								<button
									type="button"
									onClick={showMenu}
									className="flex items-center text-sm font-semibold text-sky-600 cursor-pointer"
								>
									<ChevronLeft className="h-5 w-5" />
									メニュー
								</button>
								<h2 className="absolute left-1/2 -translate-x-1/2 text-sm font-bold text-slate-900">
									{TITLES[activeTab]}
								</h2>
							</>
						)}
					</div>
					<div className="min-h-0 flex-1">
						{activeTab === "map" && <MenuPanel />}
						{activeTab === "drop" && <DropView />}
						{activeTab === "collection" && <CollectionPanel />}
						{/* カメラを回し続けないよう、シートを閉じたら外す */}
						{activeTab === "studio" && sheetOpen && <DrawStudioView />}
					</div>
				</div>
			</BottomSheet>

			{settingsOpen && <SettingsView />}
			<StampDialog />
			<ArViewer />
			<IntroDialog />
			<InviteDialog />
		</div>
	);
}

export default App;
