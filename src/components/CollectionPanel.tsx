import { UNLOCK_RADIUS_M } from "@/shared/drops";
import { useSoraStore } from "@/store/useSoraStore";

export function CollectionPanel() {
	const collection = useSoraStore((s) => s.collection);
	const setOpenedDrop = useSoraStore((s) => s.setOpenedDrop);

	if (collection.length === 0) {
		return (
			<p className="px-6 py-10 text-center text-sm text-slate-400">
				まだありません。
				<br />
				地図の🔒に{UNLOCK_RADIUS_M}m以内まで近づいて開けると、ここにたまります。
			</p>
		);
	}

	return (
		<div className="grid grid-cols-3 gap-2.5 p-3">
			{collection.map((item) => (
				<button
					key={item.id}
					type="button"
					onClick={() => setOpenedDrop(item)}
					className="aspect-square rounded-2xl border border-slate-200 bg-white p-1.5 cursor-pointer"
				>
					<img src={item.image} alt={item.message || "スタンプ"} className="h-full w-full" />
				</button>
			))}
		</div>
	);
}
