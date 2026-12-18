import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Loader2, LocateFixed } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { searchDrops, unlockDrop } from "@/lib/dropApi";
import { distanceMeters, UNLOCK_RADIUS_M, type DropPin } from "@/shared/drops";
import { useSoraStore } from "@/store/useSoraStore";

/** 位置がこれだけ変わったら周辺を取り直す */
const REFETCH_DISTANCE_M = 200;

type PinState = "near" | "done" | "locked";

function pinIcon(emoji: string, state: PinState) {
	const cls = state === "near" ? " sora-pin-near" : state === "done" ? " sora-pin-done" : "";
	return L.divIcon({
		className: "",
		html: `<div class="sora-pin${cls}">${emoji}</div>`,
		iconSize: [40, 40],
		iconAnchor: [20, 46],
	});
}

const meIcon = L.divIcon({ className: "", html: '<div class="sora-me"></div>', iconSize: [22, 22], iconAnchor: [11, 11] });

/** 全画面の地図。ピンを押すと、近ければ開ける */
export function MapView() {
	const elementRef = useRef<HTMLDivElement | null>(null);
	const mapRef = useRef<L.Map | null>(null);
	const pinLayerRef = useRef<L.LayerGroup | null>(null);
	const meLayerRef = useRef<L.LayerGroup | null>(null);
	const centeredRef = useRef(false);
	const fetchedAtRef = useRef<{ lat: number; lng: number } | null>(null);

	const [selected, setSelected] = useState<DropPin | null>(null);
	const [busy, setBusy] = useState(false);
	/** 周辺の検索が一度でも成功した */
	const [loaded, setLoaded] = useState(false);
	const [notice, setNotice] = useState<string | null>(null);

	const position = useSoraStore((s) => s.position);
	const geoError = useSoraStore((s) => s.geoError);
	const pins = useSoraStore((s) => s.pins);
	const setPins = useSoraStore((s) => s.setPins);
	const collection = useSoraStore((s) => s.collection);
	const collectItem = useSoraStore((s) => s.collectItem);
	const setOpenedDrop = useSoraStore((s) => s.setOpenedDrop);
	const groups = useSoraStore((s) => s.groups);
	const codesKey = groups.map((g) => g.code).join("\n");

	useEffect(() => {
		const map = L.map(elementRef.current!, { zoomControl: false, attributionControl: false }).setView(
			[43.0621, 141.3544],
			13
		);
		L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
				maxZoom: 19,
				subdomains: "abcd",
			}).addTo(map);
		// 下はメニューシートで隠れるので、著作権表示は左上に置く
		L.control
			.attribution({ position: "topleft", prefix: false })
			.addAttribution("&copy; OpenStreetMap contributors &copy; CARTO")
			.addTo(map);
		pinLayerRef.current = L.layerGroup().addTo(map);
		meLayerRef.current = L.layerGroup().addTo(map);
		mapRef.current = map;
		return () => {
			map.remove();
			mapRef.current = null;
			centeredRef.current = false;
			fetchedAtRef.current = null;
		};
	}, []);

	const refresh = useCallback(
		async (at: { lat: number; lng: number }) => {
			fetchedAtRef.current = at;
			try {
				const codes = useSoraStore.getState().groups.map((g) => g.code);
				setPins((await searchDrops(at, codes)).pins);
				setLoaded(true);
				setNotice(null);
			} catch (error) {
				fetchedAtRef.current = null;
				setNotice(error instanceof Error ? error.message : "読み込めませんでした");
			}
		},
		[setPins]
	);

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
		L.circle(here, {
			radius: UNLOCK_RADIUS_M,
			color: "#0ea5e9",
			weight: 1.5,
			dashArray: "6 6",
			fillColor: "#0ea5e9",
			fillOpacity: 0.12,
			interactive: false,
		}).addTo(layer);
		L.marker(here, { icon: meIcon, interactive: false, keyboard: false }).addTo(layer);
		const last = fetchedAtRef.current;
		if (!last || distanceMeters(last, position) > REFETCH_DISTANCE_M) void refresh(position);
	}, [position, refresh]);

	// あいことばを増減したら、見えるスタンプが変わるので取り直す
	// biome-ignore lint/correctness/useExhaustiveDependencies: codesKey の変化だけで動かしたい
	useEffect(() => {
		const here = useSoraStore.getState().position;
		if (here) void refresh(here);
	}, [codesKey, refresh]);

	useEffect(() => {
		const layer = pinLayerRef.current;
		if (!layer) return;
		layer.clearLayers();
		for (const pin of pins) {
			const near = position !== null && distanceMeters(position, pin) <= UNLOCK_RADIUS_M;
			const done = collection.some((c) => c.id === pin.id);
			const emoji = done ? "⭐" : near ? "🎁" : pin.visibility === "friends" ? "🔐" : "🔒";
			const state: PinState = done ? "done" : near ? "near" : "locked";
			L.marker([pin.lat, pin.lng], { icon: pinIcon(emoji, state) })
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
			const codes = groups.map((g) => g.code);
			const item = await unlockDrop(selected.id, position, codes);
			collectItem(item);
			setOpenedDrop(item);
			setSelected(null);
		} catch (error) {
			setNotice(error instanceof Error ? error.message : "開けませんでした");
		} finally {
			setBusy(false);
		}
	};

	const message = notice ?? geoError;

	return (
		<div className="absolute inset-0 isolate">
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
				className="absolute right-3 top-[calc(12px+env(safe-area-inset-top))] z-[1000] h-11 w-11 rounded-full shadow-md"
			>
				<LocateFixed className="h-5 w-5" />
			</Button>

			{message && (
				<p className="absolute left-3 right-16 top-[calc(48px+env(safe-area-inset-top))] z-[1000] rounded-xl bg-amber-50/95 px-3 py-2 text-xs text-amber-800 shadow-md">
					{message}
				</p>
			)}

			{loaded && pins.length === 0 && !selected && position && (
				<p className="absolute inset-x-3 bottom-[calc(112px+env(safe-area-inset-bottom))] z-[1000] mx-auto max-w-md rounded-2xl bg-white/95 px-4 py-3 text-center text-xs text-slate-600 shadow-lg">
					まわりにはまだスタンプがありません。
					<br />
					下の「落書きして置く」で、最初の1枚を置いてみよう
				</p>
			)}

			{selected && (
				<div className="absolute inset-x-3 bottom-[calc(112px+env(safe-area-inset-bottom))] z-[1000] mx-auto flex max-w-md items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-lg">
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
		</div>
	);
}
