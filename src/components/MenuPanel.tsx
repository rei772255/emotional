import { ChevronRight, Home, Pencil, Settings, Sparkles, Star } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { useSoraStore } from "@/store/useSoraStore";
import type { AppTab } from "@/types/sora";

export function MenuPanel() {
	const profile = useSoraStore((s) => s.profile);
	const collectionCount = useSoraStore((s) => s.collection.length);
	const setActiveTab = useSoraStore((s) => s.setActiveTab);
	const setSettingsOpen = useSoraStore((s) => s.setSettingsOpen);

	const items: Array<{
		tab: AppTab;
		label: string;
		note: string;
		icon: typeof Home;
		color: string;
	}> = [
		{ tab: "drop", label: "落書きして置く", note: "描いてAIで変身、今いる場所に", icon: Pencil, color: "bg-sky-500" },
		{ tab: "collection", label: "コレクション", note: `${collectionCount}枚`, icon: Star, color: "bg-amber-400" },
		{ tab: "studio", label: "空中描画", note: "カメラの前で指で描く", icon: Sparkles, color: "bg-violet-500" },
		{ tab: "home", label: "マイギャラリー", note: "この端末の作品", icon: Home, color: "bg-emerald-500" },
	];

	return (
		<div className="flex flex-col gap-3 px-3 pb-6 pt-1">
			<button
				type="button"
				onClick={() => setSettingsOpen(true)}
				className="flex items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-xs cursor-pointer"
			>
				<Avatar profile={profile} className="h-12 w-12 shrink-0 rounded-full bg-sky-50 text-2xl" />
				<div className="min-w-0 flex-1">
					<div className="truncate text-sm font-bold text-slate-900">{profile.displayName}</div>
					<div className="truncate text-xs text-slate-500">{profile.handle}</div>
				</div>
				<Settings className="h-5 w-5 text-slate-400" />
			</button>

			<div className="overflow-hidden rounded-2xl bg-white shadow-xs">
				{items.map(({ tab, label, note, icon: Icon, color }) => (
					<button
						key={tab}
						type="button"
						onClick={() => setActiveTab(tab)}
						className="flex w-full items-center gap-3 border-b border-slate-100 px-3 py-3 text-left last:border-b-0 cursor-pointer active:bg-slate-50"
					>
						<span className={`flex h-9 w-9 items-center justify-center rounded-xl text-white ${color}`}>
							<Icon className="h-5 w-5" />
						</span>
						<span className="min-w-0 flex-1">
							<span className="block text-sm font-bold text-slate-900">{label}</span>
							<span className="block truncate text-xs text-slate-500">{note}</span>
						</span>
						<ChevronRight className="h-4 w-4 text-slate-300" />
					</button>
				))}
			</div>
		</div>
	);
}
