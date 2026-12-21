import { ChevronDown, Loader2, MapPin, RotateCcw, Share2, Sparkles, Undo2 } from "lucide-react";
import { useRef, useState } from "react";
import { ArButton } from "@/components/ArButton";
import { StampActions } from "@/components/StampActions";
import { Button } from "@/components/ui/button";
import { createDrop, deleteDrop, stylizeSketch } from "@/lib/dropApi";
import { shareInvite } from "@/lib/invite";
import { PRESET_STAMPS, stampDataUrl } from "@/lib/presetStamps";
import { sketchForAi, stickerFromAi, stickerFromSketch } from "@/lib/sticker";
import { MESSAGE_MAX, STYLES, UNLOCK_RADIUS_M } from "@/shared/drops";
import { useSoraStore } from "@/store/useSoraStore";

const CANVAS_SIZE = 640;
const COLORS = ["#0f172a", "#f43f5e", "#f59e0b", "#10b981", "#0ea5e9", "#8b5cf6"];

interface Sticker {
	image: string;
	/** AI を使おうとして失敗し、簡易版になった */
	fallback: boolean;
}

interface Result extends Sticker {
	id: string;
	/** 「グループだけ」で置いたときの、置き先のグループ */
	group: { name: string; code: string } | null;
}

export function DropView() {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const lastRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
	const historyRef = useRef<ImageData[]>([]);

	const [color, setColor] = useState(COLORS[0]);
	const [strokes, setStrokes] = useState(0);
	const [message, setMessage] = useState("");
	const [optionsOpen, setOptionsOpen] = useState(false);
	const [busy, setBusy] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);
	/** AI 変換の仕上がり。確認してから置く */
	const [preview, setPreview] = useState<Sticker | null>(null);
	const [result, setResult] = useState<Result | null>(null);
	/** 既成スタンプの一覧を開いている */
	const [pickerOpen, setPickerOpen] = useState(false);
	/** 確認中のスタンプが既成スタンプ (AI の「もう1回」は出さない) */
	const [fromStamp, setFromStamp] = useState(false);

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
	const styleInfo = STYLES.find((s) => s.id === style) ?? STYLES[0];
	const showOptions = optionsOpen;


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
		setPreview(null);
		setResult(null);
		setNotice(null);
		setFromStamp(false);
		setPickerOpen(false);
	};

	/** 既成スタンプを選んだら、描かずにそのまま公開範囲の画面へ */
	const pickStamp = async (url: string) => {
		if (busy) return;
		setNotice(null);
		try {
			setPreview({ image: await stampDataUrl(url), fallback: false });
			setFromStamp(true);
			setPickerOpen(false);
		} catch (error) {
			setNotice(error instanceof Error ? error.message : "スタンプを読み込めませんでした");
		}
	};

	const backFromPreview = () => {
		setPreview(null);
		if (fromStamp) setPickerOpen(true);
		setFromStamp(false);
	};

	/** 現在地にスタンプを置く */
	const place = async (sticker: Sticker) => {
		if (!position || busy) return;
		setNotice(null);
		setBusy("この場所に置いています…");
		try {
			const pin = await createDrop({
				lat: position.lat,
				lng: position.lng,
				image: sticker.image,
				style,
				message: message.trim(),
				visibility,
				friendCode: group?.code ?? "",
			});
			setResult({
				id: pin.id,
				image: sticker.image,
				fallback: sticker.fallback,
				group: visibility === "friends" && group ? { name: group.name, code: group.code } : null,
			});
			setPreview(null);
			setFromStamp(false);
			upsertPin(pin);
			collectItem({ ...pin, message: message.trim(), style, image: sticker.image });
		} catch (error) {
			setNotice(error instanceof Error ? error.message : "置けませんでした");
		} finally {
			setBusy(null);
		}
	};

	/** AI オン: 仕上がりを見せる / AI オフ: 自分の絵のまま。どちらも置く前に公開範囲を選ぶ */
	const handleConvert = async () => {
		const canvas = canvasRef.current;
		if (!canvas || !position || busy) return;
		setNotice(null);
		if (!useAi) {
			setPreview({ image: stickerFromSketch(canvas), fallback: false });
			return;
		}
		setBusy("AIが変身させています…");
		try {
			const { image } = await stylizeSketch(sketchForAi(canvas), style);
			setPreview({ image: await stickerFromAi(image), fallback: false });
		} catch (error) {
			if (preview) {
				// もう1回に失敗しても、今の仕上がりは残す
				setNotice(error instanceof Error ? error.message : "変身できませんでした");
			} else {
				setPreview({ image: stickerFromSketch(canvas), fallback: true });
			}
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
					<ArButton image={result.image} message={message.trim()} />
					<StampActions image={result.image} />
					{result.group && (
						<Button
							variant="outline"
							className="w-full"
							onClick={() => {
								const target = result.group;
								if (target) void shareInvite(target).then((message) => message && setNotice(message));
							}}
						>
							<Share2 className="h-4 w-4" />
							「{result.group.name}」の仲間に知らせる
						</Button>
					)}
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

			{preview && !result && (
				<div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
					<p className="text-sm font-bold text-slate-900">こんなふうに置けます</p>
					<div
						className="rounded-xl p-2"
						style={{
							backgroundColor: "#ffffff",
							backgroundImage:
								"linear-gradient(45deg, #f1f5f9 25%, transparent 25%), linear-gradient(-45deg, #f1f5f9 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f1f5f9 75%), linear-gradient(-45deg, transparent 75%, #f1f5f9 75%)",
							backgroundSize: "16px 16px",
							backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0",
						}}
					>
						<img src={preview.image} alt="置くスタンプ" className="w-64 max-w-full" />
					</div>
					{preview.fallback && (
						<p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
							AI変換できなかったので、白フチだけの簡易版です
						</p>
					)}
					{message.trim() && <p className="text-sm font-bold text-slate-800">{message.trim()}</p>}
					<div className="flex w-full flex-col gap-2">
						<p className="text-xs font-semibold text-slate-500">公開範囲</p>
						<div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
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
									className={`h-9 rounded-lg text-xs font-bold cursor-pointer ${
										visibility === id ? "bg-white text-sky-600 shadow-xs" : "text-slate-500"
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
												group?.id === g.id ? "bg-sky-500 text-white" : "bg-slate-100 text-slate-600"
											}`}
										>
											{g.name}
										</button>
									))}
								</div>
							))}
					</div>
					<Button
						size="lg"
						className="h-13 w-full"
						onClick={() => void place(preview)}
						disabled={!position || busy !== null || needsGroup}
					>
						{busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <MapPin className="h-5 w-5" />}
						{busy ?? (needsGroup ? "グループを選んでください" : "今いる場所に置く")}
					</Button>
					<div className={`grid w-full gap-1.5 ${useAi && !fromStamp ? "grid-cols-2" : "grid-cols-1"}`}>
						{useAi && !fromStamp && (
							<Button variant="outline" onClick={() => void handleConvert()} disabled={busy !== null}>
								<Sparkles className="h-4 w-4" />
								もう1回変身
							</Button>
						)}
						<Button variant="outline" onClick={backFromPreview} disabled={busy !== null}>
							{fromStamp ? "ほかのスタンプ" : useAi ? "描き直す" : "戻る"}
						</Button>
					</div>
				</div>
			)}

			{pickerOpen && !preview && !result && (
				<div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3">
					<div className="flex items-center justify-between">
						<p className="text-sm font-bold text-slate-900">スタンプを選ぶ</p>
						<Button size="sm" variant="ghost" onClick={() => setPickerOpen(false)}>
							描くにもどる
						</Button>
					</div>
					<div className="grid grid-cols-5 gap-2">
						{PRESET_STAMPS.map((stamp) => (
							<button
								key={stamp.id}
								type="button"
								aria-label={`スタンプ ${stamp.id}`}
								onClick={() => void pickStamp(stamp.url)}
								className="aspect-square rounded-xl bg-slate-50 p-1 transition active:scale-90 cursor-pointer"
							>
								<img src={stamp.url} alt="" loading="lazy" className="h-full w-full object-contain" />
							</button>
						))}
					</div>
					<input
						type="text"
						value={message}
						onChange={(e) => setMessage(e.target.value)}
						placeholder="ひとこと（なくてもOK）"
						maxLength={MESSAGE_MAX}
						className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-sky-400"
					/>
				</div>
			)}

			{/* 取り消し・描き直しのときに消えないよう、確認中や結果表示中は隠すだけにする */}
			<div className={result || preview || pickerOpen ? "hidden" : "flex flex-col gap-2.5"}>
				<div
					className="relative mx-auto aspect-square w-full overflow-hidden rounded-2xl border-2 border-slate-200 bg-white"
					// 小さい画面でも、置くボタンまで見える大きさに収める
					style={{ maxWidth: "min(100%, 44dvh)" }}
				>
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
						<span className="mx-0.5 w-px self-stretch bg-slate-200" />
						<button
							type="button"
							aria-label="既成スタンプから選ぶ"
							title="既成スタンプから選ぶ"
							onClick={() => setPickerOpen(true)}
							disabled={busy !== null}
							className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-50 text-base ring-1 ring-amber-300 cursor-pointer"
						>
							😀
						</button>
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

				<button
					type="button"
					onClick={() => setOptionsOpen((open) => !open)}
					aria-expanded={showOptions}
					className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-left cursor-pointer"
				>
					<span className="text-xs font-semibold text-slate-500">仕上がり</span>
					<span className="flex items-center gap-1 text-sm font-bold text-slate-800">
						{useAi ? `${styleInfo.emoji} ${styleInfo.label}` : "✏️ そのまま"}
						<ChevronDown
							className={`h-4 w-4 text-slate-400 transition ${showOptions ? "rotate-180" : ""}`}
						/>
					</span>
				</button>
				{showOptions && (
					<div className="flex flex-col gap-2.5 rounded-xl bg-slate-100/70 p-2.5">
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
					</div>
				)}
				<input
					type="text"
					value={message}
					onChange={(e) => setMessage(e.target.value)}
					placeholder="ひとこと（なくてもOK）"
					maxLength={MESSAGE_MAX}
					className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-sky-400"
				/>

				{/* 画面が低くても、置くボタンはいつも見える */}
				<div className="sticky bottom-0 -mx-3 bg-gradient-to-t from-slate-50 via-slate-50 to-transparent px-3 pb-2 pt-3">
					<Button
						size="lg"
						onClick={() => void handleConvert()}
						disabled={strokes === 0 || !position || busy !== null}
						className="h-13 w-full"
					>
						{busy ? (
							<Loader2 className="h-5 w-5 animate-spin" />
						) : useAi ? (
							<Sparkles className="h-5 w-5" />
						) : (
							<MapPin className="h-5 w-5" />
						)}
						{busy ??
							(!position
								? "現在地を確認中…"
								: useAi
									? "変身させてみる"
									: "公開範囲を選ぶ")}
					</Button>
				</div>
			</div>

			{(notice ?? geoError) && (
				<p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
					{notice ?? geoError}
				</p>
			)}
		</div>
	);
}
