import { Loader2, MapPin, RotateCcw, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { StampActions } from "@/components/StampActions";
import { Button } from "@/components/ui/button";
import { createDrop, deleteDrop, stylizeSketch } from "@/lib/dropApi";
import { sketchForAi, stickerFromAi, stickerFromSketch } from "@/lib/sticker";
import { MESSAGE_MAX, STYLES, UNLOCK_RADIUS_M } from "@/shared/drops";
import { useSoraStore } from "@/store/useSoraStore";

const CANVAS_SIZE = 640;
const COLORS = ["#0f172a", "#f43f5e", "#f59e0b", "#10b981", "#0ea5e9", "#8b5cf6"];

interface Result {
	id: string;
	image: string;
	/** AI を使おうとして失敗し、簡易版になった */
	fallback: boolean;
}

export function DropView() {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const lastRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
	const historyRef = useRef<ImageData[]>([]);
	/** 投稿に失敗しても AI 変換をやり直さないために取っておく */
	const stickerRef = useRef<{ key: string; image: string; fallback: boolean } | null>(null);

	const [color, setColor] = useState(COLORS[0]);
	const [strokes, setStrokes] = useState(0);
	const [message, setMessage] = useState("");
	const [busy, setBusy] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);
	const [result, setResult] = useState<Result | null>(null);

	const style = useSoraStore((s) => s.dropStyle);
	const useAi = useSoraStore((s) => s.dropUseAi);
	const visibility = useSoraStore((s) => s.dropVisibility);
	const groups = useSoraStore((s) => s.groups);
	const activeGroupId = useSoraStore((s) => s.activeGroupId);
	const setDropPrefs = useSoraStore((s) => s.setDropPrefs);
	const setActiveTab = useSoraStore((s) => s.setActiveTab);
	const setSettingsOpen = useSoraStore((s) => s.setSettingsOpen);
	const position = useSoraStore((s) => s.position);
	const geoError = useSoraStore((s) => s.geoError);
	const upsertPin = useSoraStore((s) => s.upsertPin);
	const removePin = useSoraStore((s) => s.removePin);
	const collectItem = useSoraStore((s) => s.collectItem);
	const discardItem = useSoraStore((s) => s.discardItem);

	const group = groups.find((g) => g.id === activeGroupId) ?? groups[0] ?? null;
	const needsGroup = visibility === "friends" && !group;

	// 描き足したら変換し直す
	useEffect(() => {
		stickerRef.current = null;
	}, [strokes]);

	const context = () => canvasRef.current!.getContext("2d", { willReadFrequently: true })!;

	const pointOf = (e: React.PointerEvent<HTMLCanvasElement>) => {
		const rect = e.currentTarget.getBoundingClientRect();
		return {
			x: ((e.clientX - rect.left) * CANVAS_SIZE) / rect.width,
			y: ((e.clientY - rect.top) * CANVAS_SIZE) / rect.height,
			pointerId: e.pointerId,
		};
	};

	const drawSegment = (from: { x: number; y: number }, to: { x: number; y: number }) => {
		const ctx = context();
		ctx.lineCap = "round";
		ctx.lineJoin = "round";
		ctx.lineWidth = 14;
		ctx.strokeStyle = color;
		ctx.beginPath();
		ctx.moveTo(from.x, from.y);
		ctx.lineTo(to.x, to.y);
		ctx.stroke();
	};

	const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
		if (busy || lastRef.current) return;
		e.currentTarget.setPointerCapture(e.pointerId);
		historyRef.current.push(context().getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE));
		if (historyRef.current.length > 20) historyRef.current.shift();
		const point = pointOf(e);
		drawSegment(point, { x: point.x + 0.1, y: point.y });
		lastRef.current = point;
		setStrokes((n) => n + 1);
		setNotice(null);
	};

	const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
		const last = lastRef.current;
		if (!last || last.pointerId !== e.pointerId) return;
		const point = pointOf(e);
		drawSegment(last, point);
		lastRef.current = point;
	};

	const handleUp = () => {
		lastRef.current = null;
	};

	const undo = () => {
		const previous = historyRef.current.pop();
		if (!previous) return;
		context().putImageData(previous, 0, 0);
		setStrokes((n) => n - 1);
	};

	const reset = () => {
		context().clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
		historyRef.current = [];
		setStrokes(0);
		setMessage("");
		setResult(null);
		setNotice(null);
	};

	/** 変換から現在地への投稿までを 1 タップで行う */
	const handleDrop = async () => {
		const canvas = canvasRef.current;
		if (!canvas || !position || busy || needsGroup) return;
		setNotice(null);
		try {
			const key = useAi ? style : "plain";
			let sticker = stickerRef.current?.key === key ? stickerRef.current : null;
			if (!sticker) {
				if (useAi) {
					setBusy("AIが変身させています…");
					try {
						const { image } = await stylizeSketch(sketchForAi(canvas), style);
						sticker = { key, image: await stickerFromAi(image), fallback: false };
					} catch {
						sticker = { key, image: stickerFromSketch(canvas), fallback: true };
					}
				} else {
					sticker = { key, image: stickerFromSketch(canvas), fallback: false };
				}
				stickerRef.current = sticker;
			}
			setBusy("この場所に置いています…");
			const pin = await createDrop({
				lat: position.lat,
				lng: position.lng,
				image: sticker.image,
				style,
				message: message.trim(),
				visibility,
				friendCode: group?.code ?? "",
			});
			setResult({ id: pin.id, image: sticker.image, fallback: sticker.fallback });
			upsertPin(pin);
			collectItem({ ...pin, message: message.trim(), style, image: sticker.image });
		} catch (error) {
			setNotice(error instanceof Error ? error.message : "置けませんでした");
		} finally {
			setBusy(null);
		}
	};

	const cancelDrop = async () => {
		if (!result) return;
		try {
			await deleteDrop(result.id);
			discardItem(result.id);
			removePin(result.id);
			setResult(null);
			setNotice("取り消しました");
		} catch (error) {
			setNotice(error instanceof Error ? error.message : "取り消せませんでした");
		}
	};

	return (
		<div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 pb-24 pt-3">
			{result && (
				<div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
					<p className="text-sm font-bold text-slate-900">ここに置きました！</p>
					<img src={result.image} alt="できたスタンプ" className="w-64 max-w-full" />
					<p className="text-center text-xs text-slate-500">
						{UNLOCK_RADIUS_M}m以内に来た人だけが見られます
						{result.fallback && "（AI変換できなかったので、白フチの簡易版で置きました）"}
					</p>
					<StampActions image={result.image} />
					<div className="grid w-full grid-cols-3 gap-1.5">
						<Button variant="outline" onClick={reset}>
							もう1枚
						</Button>
						<Button variant="outline" onClick={() => setActiveTab("map")}>
							地図で見る
						</Button>
						<Button variant="ghost" onClick={() => void cancelDrop()}>
							取り消す
						</Button>
					</div>
				</div>
			)}

			{/* 取り消したときに描き直さなくて済むよう、結果表示中は隠すだけにする */}
			<div className={result ? "hidden" : "flex flex-col gap-2.5"}>
				<div className="relative aspect-square w-full overflow-hidden rounded-2xl border-2 border-slate-200 bg-white">
					<canvas
						ref={canvasRef}
						width={CANVAS_SIZE}
						height={CANVAS_SIZE}
						onPointerDown={handleDown}
						onPointerMove={handleMove}
						onPointerUp={handleUp}
						onPointerCancel={handleUp}
						aria-label="落書きキャンバス"
						className="h-full w-full touch-none cursor-crosshair"
					/>
					{strokes === 0 && (
						<p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-semibold text-slate-300">
							指でテキトーに描いてOK
						</p>
					)}
				</div>

				<div className="flex items-center justify-between">
					<div className="flex gap-2">
						{COLORS.map((c) => (
							<button
								key={c}
								type="button"
								aria-label={`色 ${c}`}
								onClick={() => setColor(c)}
								className={`h-7 w-7 rounded-full cursor-pointer ${
									color === c ? "ring-2 ring-sky-500 ring-offset-2" : ""
								}`}
								style={{ backgroundColor: c }}
							/>
						))}
					</div>
					<div className="flex gap-1">
						<Button
							size="icon"
							variant="ghost"
							onClick={undo}
							disabled={strokes === 0 || busy !== null}
							aria-label="元に戻す"
						>
							<Undo2 className="h-4 w-4" />
						</Button>
						<Button
							size="icon"
							variant="ghost"
							onClick={reset}
							disabled={strokes === 0 || busy !== null}
							aria-label="描き直す"
						>
							<RotateCcw className="h-4 w-4" />
						</Button>
					</div>
				</div>

				<label className="flex items-center justify-between rounded-xl bg-white px-3 py-2.5 cursor-pointer">
					<span>
						<span className="block text-sm font-bold text-slate-800">✨ AIで変身させる</span>
						<span className="block text-xs text-slate-500">
							{useAi ? "線画をスタイルに合わせて描き直します" : "描いた絵に白フチを付けるだけ"}
						</span>
					</span>
					<input
						type="checkbox"
						checked={useAi}
						onChange={(e) => setDropPrefs({ dropUseAi: e.target.checked })}
						className="h-5 w-5 accent-sky-500"
					/>
				</label>

				{useAi && (
					<div className="grid grid-cols-4 gap-1.5">
						{STYLES.map((s) => (
							<button
								key={s.id}
								type="button"
								onClick={() => setDropPrefs({ dropStyle: s.id })}
								className={`rounded-xl py-1.5 text-[11px] font-bold cursor-pointer ${
									style === s.id ? "bg-sky-500 text-white" : "bg-white text-slate-600"
								}`}
							>
								<span className="block text-lg">{s.emoji}</span>
								{s.label}
							</button>
						))}
					</div>
				)}

				<div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1">
					{(
						[
							["public", "🌏 みんなに公開"],
							["friends", "🔑 グループだけ"],
						] as const
					).map(([id, label]) => (
						<button
							key={id}
							type="button"
							onClick={() => setDropPrefs({ dropVisibility: id })}
							className={`h-8 rounded-lg text-xs font-bold cursor-pointer ${
								visibility === id ? "bg-white text-sky-600" : "text-slate-500"
							}`}
						>
							{label}
						</button>
					))}
				</div>
				{visibility === "friends" &&
					(groups.length === 0 ? (
						<button
							type="button"
							onClick={() => setSettingsOpen(true)}
							className="rounded-xl bg-amber-50 px-3 py-2.5 text-left text-xs font-semibold text-amber-800 cursor-pointer"
						>
							グループがありません。設定でグループのあいことばを作る →
						</button>
					) : (
						<div className="flex flex-wrap gap-1.5">
							{groups.map((g) => (
								<button
									key={g.id}
									type="button"
									onClick={() => setDropPrefs({ activeGroupId: g.id })}
									className={`rounded-full px-3 py-1.5 text-xs font-bold cursor-pointer ${
										group?.id === g.id ? "bg-sky-500 text-white" : "bg-white text-slate-600"
									}`}
								>
									{g.name}
								</button>
							))}
						</div>
					))}
				<input
					type="text"
					value={message}
					onChange={(e) => setMessage(e.target.value)}
					placeholder="ひとこと（なくてもOK）"
					maxLength={MESSAGE_MAX}
					className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-sky-400"
				/>

				<Button
					size="lg"
					onClick={() => void handleDrop()}
					disabled={strokes === 0 || !position || busy !== null || needsGroup}
					className="h-13"
				>
					{busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <MapPin className="h-5 w-5" />}
					{busy ?? (position ? (useAi ? "変身させてここに置く" : "ここに置く") : "現在地を確認中…")}
				</Button>
			</div>

			{(notice ?? geoError) && (
				<p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
					{notice ?? geoError}
				</p>
			)}
		</div>
	);
}
