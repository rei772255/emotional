import { Trash2, X } from "lucide-react";
import { ArButton } from "@/components/ArButton";
import { StampActions } from "@/components/StampActions";
import { Button } from "@/components/ui/button";
import { deleteDrop } from "@/lib/dropApi";
import { useSoraStore } from "@/store/useSoraStore";

/** 開けたスタンプを大きく見せる。どの画面からでも使う */
export function StampDialog() {
	const item = useSoraStore((s) => s.openedDrop);
	const setOpenedDrop = useSoraStore((s) => s.setOpenedDrop);
	const discardItem = useSoraStore((s) => s.discardItem);
	const removePin = useSoraStore((s) => s.removePin);

	if (!item) return null;

	const remove = async () => {
		const question = item.mine
			? "置いたスタンプを地図からも削除しますか？"
			: "コレクションから外しますか？";
		if (!window.confirm(question)) return;
		try {
			if (item.mine) {
				await deleteDrop(item.id);
				removePin(item.id);
			}
			discardItem(item.id);
		} catch (error) {
			window.alert(error instanceof Error ? error.message : "削除できませんでした");
		}
	};

	return (
		<div
			className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4"
			role="dialog"
			aria-modal="true"
			aria-label="スタンプ"
		>
			<div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl bg-white p-4">
				<div className="flex w-full items-center justify-between">
					<Button size="icon" variant="ghost" aria-label="削除" onClick={() => void remove()}>
						<Trash2 className="h-4 w-4" />
					</Button>
					<span className="text-[11px] text-slate-400">
						{new Date(item.createdAt).toLocaleString("ja-JP")}
					</span>
					<Button size="icon" variant="ghost" aria-label="閉じる" onClick={() => setOpenedDrop(null)}>
						<X className="h-5 w-5" />
					</Button>
				</div>
				<img src={item.image} alt="スタンプ" className="w-64 max-w-full" />
				{item.message && <p className="text-sm font-bold text-slate-900">{item.message}</p>}
				<ArButton image={item.image} message={item.message} />
				<StampActions image={item.image} />
			</div>
		</div>
	);
}
