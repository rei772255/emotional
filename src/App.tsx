import { Cloud, Home, Map as MapIcon, Pencil, Sparkles, User } from "lucide-react";
import { DrawStudioView } from "@/components/DrawStudioView";
import { DropView } from "@/components/DropView";
import { HomeView } from "@/components/HomeView";
import { MapView } from "@/components/MapView";
import { ProfileView } from "@/components/ProfileView";
import { useSoraStore } from "@/store/useSoraStore";
import type { AppTab } from "@/types/sora";

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
	{ id: "drop", label: "落書き", icon: Pencil },
	{ id: "map", label: "地図", icon: MapIcon },
	{ id: "studio", label: "空中描画", icon: Sparkles },
	{ id: "home", label: "ホーム", icon: Home },
	{ id: "profile", label: "設定", icon: User },
];

export function App() {
	const activeTab = useSoraStore((s) => s.activeTab);
	const setActiveTab = useSoraStore((s) => s.setActiveTab);

	return (
		<div className="flex h-dvh flex-col bg-slate-50 text-slate-900">
			{/* SNS風トップヘッダー */}
			<header className="sticky top-0 z-20 flex h-13 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur">
				<div className="flex items-center gap-2">
					<div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-sky-500 to-cyan-400 text-white shadow-xs">
						<Cloud className="h-4.5 w-4.5" />
					</div>
					<span className="text-lg font-extrabold tracking-tight text-slate-900">SORA</span>
				</div>
				<span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
					Personal Creative Studio
				</span>
			</header>

			{/* メインコンテンツ */}
			<main className="min-h-0 flex-1 overflow-y-auto">
				{activeTab === "drop" && <DropView />}
				{activeTab === "map" && <MapView />}
				{activeTab === "home" && <HomeView />}
				{activeTab === "studio" && <DrawStudioView />}
				{activeTab === "profile" && <ProfileView />}
			</main>

			{/* SNS風ボトムナビゲーション */}
			<nav
				aria-label="メインナビゲーション"
				className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
			>
				<div className="mx-auto grid h-15 max-w-xl grid-cols-5">
					{NAV_ITEMS.map(({ id, label, icon: Icon }) => {
						const active = activeTab === id;
						return (
							<button
								key={id}
								type="button"
								onClick={() => setActiveTab(id)}
								className={`flex flex-col items-center justify-center gap-1 text-xs font-semibold transition cursor-pointer ${
									active ? "text-sky-600" : "text-slate-400 hover:text-slate-700"
								}`}
							>
								<div
									className={`flex h-7 w-12 items-center justify-center rounded-full transition ${
										active ? "bg-sky-100/90 text-sky-600" : ""
									}`}
								>
									<Icon className="h-4.5 w-4.5" />
								</div>
								<span>{label}</span>
							</button>
						);
					})}
				</div>
			</nav>
		</div>
	);
}

export default App;
