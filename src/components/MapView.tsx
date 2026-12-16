import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Loader2, LocateFixed, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { StampActions } from "@/components/StampActions";
import { Button } from "@/components/ui/button";
import { useGeolocation } from "@/hooks/useGeolocation";
import { deleteDrop, searchDrops, unlockDrop } from "@/lib/dropApi";
import { deleteCollectionItem, loadCollection, saveCollectionItem } from "@/lib/soraDb";
import { distanceMeters, UNLOCK_RADIUS_M, type DropPin, type UnlockedDrop } from "@/shared/drops";
import { useSoraStore } from "@/store/useSoraStore";

/** 位置がこれだけ変わったら周辺を取り直す */
const REFETCH_DISTANCE_M = 200;

function pinIcon(emoji: string) {
	return L.divIcon({
		className: "",
		html: `<div style="font-size:28px;line-height:32px;text-align:center">${emoji}</div>`,
		iconSize: [32, 32],
		iconAnchor: [16, 30],
	});
}

export function MapView() {
	const elementRef = useRef<HTMLDivElement | null>(null);
	const mapRef = useRef<L.Map | null>(null);
	const pinLayerRef = useRef<L.LayerGroup | null>(null);
	const meLayerRef = useRef<L.LayerGroup | null>(null);
	const centeredRef = useRef(false);
	const fetchedAtRef = useRef<{ lat: number; lng: number } | null>(null);

	const [pins, setPins] = useState<DropPin[]>([]);
	const [collection, setCollection] = useState<UnlockedDrop[]>([]);
	const [selected, setSelected] = useState<DropPin | null>(null);
	const [opened, setOpened] = useState<UnlockedDrop | null>(null);
	const [busy, setBusy] = useState(false);
	const [notice, setNotice] = useState<string | null>(null);

	const friendCode = useSoraStore((s) => s.friendCode);
	const setDropPrefs = useSoraStore((s) => s.setDropPrefs);
	const { position, error: geoError } = useGeolocation();

	useEffect(() => {
		const map = L.map(elementRef.current!, { zoomControl: false }).setView([43.0621, 141.3544], 13);
		L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
			maxZoom: 19,
			attribution: "&copy; OpenStreetMap contributors",
		}).addTo(map);
		pinLayerRef.current = L.layerGroup().addTo(map);
		meLayerRef.current = L.layerGroup().addTo(map);
		mapRef.current = map;
		void loadCollection().then(setCollection, () => {});
		return () => {
			map.remove();
			mapRef.current = null;
			centeredRef.current = false;
			fetchedAtRef.current = null;
		};
	}, []);

	const refresh = useCallback(async (at: { lat: number; lng: number }) => {
		fetchedAtRef.current = at;
		try {
			const code = useSoraStore.getState().friendCode;
			setPins((await searchDrops(at, code)).pins);
			setNotice(null);
		} catch (error) {
			fetchedAtRef.current = null;
			setNotice(error instanceof Error ? error.message : "読み込めませんでした");
		}
	}, []);

	useEffect(() => {
		const map = mapRef.current;
		const layer = meLayerRef.current;
		if (!map || !layer || !position) return;
		const here: L.LatLngTuple = [position.lat, position.lng];
		if (!centeredRef.current) {
			centeredRef.current = true;
			map.setView(here, 17);
		}
		layer.clearLayers();
		L.circle(here, { radius: UNLOCK_RADIUS_M, weight: 1 }).addTo(layer);
		L.circleMarker(here, {
			radius: 7,
			color: "#ffffff",
			fillColor: "#0ea5e9",
			fillOpacity: 1,
		}).addTo(layer);
		const last = fetchedAtRef.current;
		if (!last || distanceMeters(last, position) > REFETCH_DISTANCE_M) void refresh(position);
	}, [position, refresh]);

	useEffect(() => {
		const layer = pinLayerRef.current;
		if (!layer) return;
		layer.clearLayers();
		for (const pin of pins) {
			const near = position !== null && distanceMeters(position, pin) <= UNLOCK_RADIUS_M;
			const emoji = collection.some((c) => c.id === pin.id) ? "⭐" : near ? "🎁" : "🔒";
			L.marker([pin.lat, pin.lng], { icon: pinIcon(emoji) })
				.on("click", () => {
					setSelected(pin);
					setNotice(null);
				})
				.addTo(layer);
		}
	}, [pins, position, collection]);

	const distance = selected && position ? distanceMeters(position, selected) : null;
	const near = distance !== null && distance <= UNLOCK_RADIUS_M;

	const open = async () => {
		if (!selected || !position) return;
		setBusy(true);
		try {
			const item = await unlockDrop(selected.id, position, friendCode);
			await saveCollectionItem(item).catch(() => {});
			setCollection((items) => [item, ...items.filter((i) => i.id !== item.id)]);
			setOpened(item);
			setSelected(null);
		} catch (error) {
			setNotice(error instanceof Error ? error.message : "開けませんでした");
		} finally {
			setBusy(false);
		}
	};

	const remove = async (item: UnlockedDrop) => {
		const question = item.mine
			? "置いたスタンプを地図からも削除しますか？"
			: "コレクションから外しますか？";
		if (!window.confirm(question)) return;
		try {
			if (item.mine) {
				await deleteDrop(item.id);
				setPins((list) => list.filter((p) => p.id !== item.id));
			}
			await deleteCollectionItem(item.id);
			setCollection((items) => items.filter((i) => i.id !== item.id));
			setOpened(null);
		} catch (error) {
			setNotice(error instanceof Error ? error.message : "削除できませんでした");
			setOpened(null);
		}
	};

	return (
		<div className="mx-auto flex w-full max-w-xl flex-col gap-2.5 px-3 pb-24 pt-3">
			<div className="relative isolate h-[52dvh] shrink-0 overflow-hidden rounded-2xl border border-slate-200">
				<div ref={elementRef} className="h-full w-full" />
				<Button
					size="icon"
					variant="outline"
					aria-label="現在地に戻って更新"
					disabled={!position}
					onClick={() => {
						if (!position) return;
						mapRef.current?.setView([position.lat, position.lng], 17);
						void refresh(position);
					}}
					className="absolute right-2 top-2 z-[1000]"
				>
					<LocateFixed className="h-4 w-4" />
				</Button>
			</div>

			{(notice ?? geoError) && (
				<p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
					{notice ?? geoError}
				</p>
			)}

			{selected && (
				<div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3">
					<p className="text-xs text-slate-600">
						{distance === null
							? "現在地を確認中…"
							: near
								? "すぐ近くです！開けられます"
								: `あと約${Math.ceil(distance - UNLOCK_RADIUS_M)}m近づくと開けられます`}
					</p>
					<Button size="sm" disabled={!near || busy} onClick={() => void open()}>
						{busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
						開ける
					</Button>
				</div>
			)}

			<label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
				<span className="shrink-0">🔑 合言葉</span>
				<input
					type="text"
					value={friendCode}
					onChange={(e) => setDropPrefs({ friendCode: e.target.value })}
					onBlur={() => position && void refresh(position)}
					placeholder="仲間のスタンプを探すとき"
					maxLength={32}
					className="h-9 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-sky-400"
				/>
			</label>

			<h3 className="px-1 text-xs font-bold text-slate-500">コレクション（{collection.length}）</h3>
			{collection.length === 0 ? (
				<p className="px-1 text-xs text-slate-400">
					🔒の場所に{UNLOCK_RADIUS_M}m以内まで近づいて開けると、ここにたまります
				</p>
			) : (
				<div className="grid grid-cols-4 gap-2">
					{collection.map((item) => (
						<button
							key={item.id}
							type="button"
							onClick={() => setOpened(item)}
							className="aspect-square rounded-xl border border-slate-200 bg-white p-1 cursor-pointer"
						>
							<img src={item.image} alt={item.message || "スタンプ"} className="h-full w-full" />
						</button>
					))}
				</div>
			)}

			{opened && (
				<div
					className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
					role="dialog"
					aria-modal="true"
					aria-label="スタンプ"
				>
					<div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl bg-white p-4">
						<div className="flex w-full items-center justify-between">
							<Button size="icon" variant="ghost" aria-label="削除" onClick={() => void remove(opened)}>
								<Trash2 className="h-4 w-4" />
							</Button>
							<span className="text-[11px] text-slate-400">
								{new Date(opened.createdAt).toLocaleString("ja-JP")}
							</span>
							<Button size="icon" variant="ghost" aria-label="閉じる" onClick={() => setOpened(null)}>
								<X className="h-5 w-5" />
							</Button>
						</div>
						<img src={opened.image} alt="スタンプ" className="w-64 max-w-full" />
						{opened.message && <p className="text-sm font-bold text-slate-900">{opened.message}</p>}
						<StampActions image={opened.image} />
					</div>
				</div>
			)}
		</div>
	);
}
