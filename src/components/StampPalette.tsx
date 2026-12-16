import { Layers, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PRESET_STAMP_ASSETS } from "@/lib/presetStamps";
import type { StampAsset } from "@/types/sora";

type StampTab = "preset" | "custom";

interface StampPaletteProps {
	customStamps: StampAsset[];
	selectedPlacedId: string | null;
	onPickStamp: (stamp: StampAsset) => void;
	onOpenCreator: () => void;
	onDeleteCustomStamp: (stampId: string) => void;
	onDeleteSelectedPlaced: () => void;
	onBringSelectedToFront: () => void;
}

export function StampPalette({
	customStamps,
	selectedPlacedId,
	onPickStamp,
	onOpenCreator,
	onDeleteCustomStamp,
	onDeleteSelectedPlaced,
	onBringSelectedToFront,
}: StampPaletteProps) {
	const [tab, setTab] = useState<StampTab>("preset");

	return (
		<div className="flex flex-col gap-2">
			{/* 選択中スタンプの編集アクション & プリセット/自作切り替え */}
			<div className="flex items-center justify-between gap-2">
				<div className="grid flex-1 grid-cols-2 gap-1 rounded-xl bg-slate-100 p-0.5">
					<button
						type="button"
						onClick={() => setTab("preset")}
						className={`h-7 rounded-lg text-xs font-bold transition cursor-pointer ${
							tab === "preset"
								? "bg-white text-slate-900 shadow-xs"
								: "text-slate-500 hover:text-slate-800"
						}`}
					>
						プリセット ({PRESET_STAMP_ASSETS.length})
					</button>
					<button
						type="button"
						onClick={() => setTab("custom")}
						className={`h-7 rounded-lg text-xs font-bold transition cursor-pointer ${
							tab === "custom"
								? "bg-white text-slate-900 shadow-xs"
								: "text-slate-500 hover:text-slate-800"
						}`}
					>
						自作 ({customStamps.length})
					</button>
				</div>

				{selectedPlacedId && (
					<div className="flex items-center gap-1">
						<Button
							size="sm"
							variant="secondary"
							onClick={onBringSelectedToFront}
							title="最前面へ"
							className="h-8 px-2.5 text-xs"
						>
							<Layers className="h-3.5 w-3.5" />
							前面
						</Button>
						<Button
							size="sm"
							variant="destructive"
							onClick={onDeleteSelectedPlaced}
							title="選択中のスタンプを削除"
							className="h-8 px-2.5 text-xs"
						>
							<Trash2 className="h-3.5 w-3.5" />
							削除
						</Button>
					</div>
				)}
			</div>

			{/* スタンプグリッド */}
			<div className="h-28 overflow-y-auto pr-0.5">
				{tab === "preset" ? (
					<div className="grid grid-cols-5 gap-1.5 sm:grid-cols-6">
						{PRESET_STAMP_ASSETS.map((stamp) => (
							<button
								key={stamp.id}
								type="button"
								onClick={() => onPickStamp(stamp)}
								title={`${stamp.name} を貼る`}
								className="flex h-13 w-full items-center justify-center rounded-xl border border-slate-200/70 bg-slate-50 p-1.5 transition hover:border-sky-300 hover:bg-sky-50/50 active:scale-95 cursor-pointer"
							>
								<img
									src={stamp.src}
									alt={stamp.name}
									loading="lazy"
									decoding="async"
									className="h-full w-full object-contain pointer-events-none"
								/>
							</button>
						))}
					</div>
				) : (
					<div className="grid grid-cols-5 gap-1.5 sm:grid-cols-6">
						<button
							type="button"
							onClick={onOpenCreator}
							className="flex h-13 w-full flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-dashed border-sky-300 bg-sky-50/60 text-[11px] font-bold text-sky-700 transition hover:bg-sky-100/70 active:scale-95 cursor-pointer"
						>
							<Plus className="h-4 w-4" />
							<span>つくる</span>
						</button>

						{customStamps.map((stamp) => (
							<div key={stamp.id} className="group relative">
								<button
									type="button"
									onClick={() => onPickStamp(stamp)}
									title={`${stamp.name} を貼る`}
									className="flex h-13 w-full items-center justify-center rounded-xl border border-slate-200/70 bg-slate-50 p-1.5 transition hover:border-sky-300 hover:bg-sky-50/50 active:scale-95 cursor-pointer"
								>
									<img
										src={stamp.src}
										alt={stamp.name}
										className="h-full w-full object-contain pointer-events-none"
									/>
								</button>
								<button
									type="button"
									onClick={(e) => {
										e.stopPropagation();
										onDeleteCustomStamp(stamp.id);
									}}
									aria-label={`${stamp.name}を削除`}
									className="absolute -right-1 -top-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-slate-700/85 text-white shadow-xs transition hover:bg-rose-500 cursor-pointer"
								>
									<X className="h-3 w-3" />
								</button>
							</div>
						))}
					</div>
				)}
			</div>
		</div>
	);
}
