import { Check, Eraser, PenTool, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

const CREATOR_COLORS = [
	"#0f172a",
	"#0ea5e9",
	"#f43f5e",
	"#f59e0b",
	"#10b981",
	"#8b5cf6",
	"#f97316",
	"#ffffff",
];

interface StampCreatorModalProps {
	open: boolean;
	onClose: () => void;
	onCreate: (name: string, dataUrl: string) => Promise<void> | void;
}

export function StampCreatorModal({ open, onClose, onCreate }: StampCreatorModalProps) {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const isDrawingRef = useRef(false);
	const pointerIdRef = useRef<number | null>(null);
	const lastPointRef = useRef<{ x: number; y: number } | null>(null);

	const [color, setColor] = useState("#0f172a");
	const [lineWidth, setLineWidth] = useState(12);
	const [isEraser, setIsEraser] = useState(false);
	const [hasInk, setHasInk] = useState(false);
	const [stampName, setStampName] = useState("");
	const [saving, setSaving] = useState(false);

	const clearCanvas = useCallback(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		ctx?.clearRect(0, 0, canvas.width, canvas.height);
		setHasInk(false);
	}, []);

	useEffect(() => {
		if (!open) return;
		const canvas = canvasRef.current;
		if (!canvas) return;
		const rect = canvas.getBoundingClientRect();
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const size = Math.max(320, Math.round((rect.width || 320) * dpr));
		canvas.width = size;
		canvas.height = size;
		const ctx = canvas.getContext("2d");
		ctx?.clearRect(0, 0, size, size);
		setHasInk(false);
		setIsEraser(false);
		setStampName("");
		isDrawingRef.current = false;
		pointerIdRef.current = null;
		lastPointRef.current = null;
	}, [open]);

	if (!open) return null;

	const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
		const canvas = canvasRef.current!;
		const rect = canvas.getBoundingClientRect();
		return {
			x: ((e.clientX - rect.left) * canvas.width) / rect.width,
			y: ((e.clientY - rect.top) * canvas.height) / rect.height,
		};
	};

	const configureCtx = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
		const scale = canvas.width / 320;
		ctx.lineCap = "round";
		ctx.lineJoin = "round";
		ctx.lineWidth = Math.max(3, lineWidth * scale * (isEraser ? 1.5 : 1));
		if (isEraser) {
			ctx.globalCompositeOperation = "destination-out";
			ctx.strokeStyle = "#000000";
			ctx.fillStyle = "#000000";
		} else {
			ctx.globalCompositeOperation = "source-over";
			ctx.strokeStyle = color;
			ctx.fillStyle = color;
		}
	};

	const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
		if (e.button !== 0 && e.pointerType === "mouse") return;
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d", { willReadFrequently: true });
		if (!ctx) return;

		e.preventDefault();
		canvas.setPointerCapture(e.pointerId);
		isDrawingRef.current = true;
		pointerIdRef.current = e.pointerId;

		const pt = getCanvasPoint(e);
		lastPointRef.current = pt;

		configureCtx(ctx, canvas);
		ctx.beginPath();
		ctx.arc(pt.x, pt.y, ctx.lineWidth / 2, 0, Math.PI * 2);
		ctx.fill();

		if (!isEraser) {
			setHasInk(true);
		}
	};

	const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
		if (!isDrawingRef.current || pointerIdRef.current !== e.pointerId) return;
		const canvas = canvasRef.current;
		const last = lastPointRef.current;
		if (!canvas || !last) return;
		const ctx = canvas.getContext("2d", { willReadFrequently: true });
		if (!ctx) return;

		e.preventDefault();
		const pt = getCanvasPoint(e);
		configureCtx(ctx, canvas);
		ctx.beginPath();
		ctx.moveTo(last.x, last.y);
		ctx.lineTo(pt.x, pt.y);
		ctx.stroke();
		lastPointRef.current = pt;
	};

	const handlePointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
		if (!isDrawingRef.current || pointerIdRef.current !== e.pointerId) return;
		isDrawingRef.current = false;
		pointerIdRef.current = null;
		lastPointRef.current = null;
	};

	const exportTrimmedPng = (): string | null => {
		const canvas = canvasRef.current;
		if (!canvas) return null;
		const ctx = canvas.getContext("2d", { willReadFrequently: true });
		if (!ctx) return null;

		const w = canvas.width;
		const h = canvas.height;
		const data = ctx.getImageData(0, 0, w, h).data;

		let minX = w;
		let minY = h;
		let maxX = -1;
		let maxY = -1;

		for (let y = 0; y < h; y++) {
			const rowOffset = y * w * 4;
			for (let x = 0; x < w; x++) {
				if (data[rowOffset + x * 4 + 3] > 10) {
					if (x < minX) minX = x;
					if (x > maxX) maxX = x;
					if (y < minY) minY = y;
					if (y > maxY) maxY = y;
				}
			}
		}

		if (maxX < minX || maxY < minY) return null;

		const cropW = maxX - minX + 1;
		const cropH = maxY - minY + 1;
		const outSize = 320;
		const padding = 20;
		const usable = outSize - padding * 2;
		const fitScale = Math.min(usable / cropW, usable / cropH);
		const destW = cropW * fitScale;
		const destH = cropH * fitScale;
		const destX = (outSize - destW) / 2;
		const destY = (outSize - destH) / 2;

		const outCanvas = document.createElement("canvas");
		outCanvas.width = outSize;
		outCanvas.height = outSize;
		const outCtx = outCanvas.getContext("2d");
		if (!outCtx) return null;
		outCtx.drawImage(canvas, minX, minY, cropW, cropH, destX, destY, destW, destH);
		return outCanvas.toDataURL("image/png");
	};

	const handleSubmit = async () => {
		if (!hasInk || saving) return;
		const dataUrl = exportTrimmedPng();
		if (!dataUrl) {
			setHasInk(false);
			return;
		}
		setSaving(true);
		try {
			const label = stampName.trim() || `自作スタンプ`;
			await onCreate(label, dataUrl);
			onClose();
		} finally {
			setSaving(false);
		}
	};

	return (
		<div
			className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs"
			role="dialog"
			aria-modal="true"
			aria-label="オリジナルスタンプ作成"
		>
			<div className="flex w-full max-w-md flex-col gap-3 rounded-2xl bg-white p-4 shadow-xl">
				<div className="flex items-center justify-between">
					<div>
						<h3 className="text-base font-bold text-slate-900">オリジナルスタンプ作成</h3>
						<p className="text-[11px] text-slate-500">描いた絵はIndexedDBに保存されます</p>
					</div>
					<Button variant="ghost" size="icon" onClick={onClose} aria-label="閉じる">
						<X className="h-5 w-5" />
					</Button>
				</div>

				{/* 透過チェッカー描画パッド */}
				<div
					className="relative aspect-square w-full overflow-hidden rounded-xl border-2 border-slate-300"
					style={{
						backgroundColor: "#ffffff",
						backgroundImage:
							"linear-gradient(45deg, #f1f5f9 25%, transparent 25%), linear-gradient(-45deg, #f1f5f9 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f1f5f9 75%), linear-gradient(-45deg, transparent 75%, #f1f5f9 75%)",
						backgroundSize: "16px 16px",
						backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0",
					}}
				>
					<canvas
						ref={canvasRef}
						onPointerDown={handlePointerDown}
						onPointerMove={handlePointerMove}
						onPointerUp={handlePointerEnd}
						onPointerCancel={handlePointerEnd}
						className="h-full w-full touch-none cursor-crosshair"
					/>
				</div>

				{/* ツール・色・太さ */}
				<div className="flex flex-col gap-2">
					<div className="flex items-center justify-between gap-2">
						<div className="flex items-center gap-1.5">
							{CREATOR_COLORS.map((c) => (
								<button
									key={c}
									type="button"
									aria-label={`スタンプ色 ${c}`}
									onClick={() => {
										setColor(c);
										setIsEraser(false);
									}}
									className={`h-6 w-6 rounded-full border transition cursor-pointer ${
										c === "#ffffff" ? "border-slate-300" : "border-transparent"
									} ${!isEraser && color === c ? "ring-2 ring-sky-500 ring-offset-1" : ""}`}
									style={{ backgroundColor: c }}
								/>
							))}
						</div>
						<div className="flex items-center gap-1">
							<Button
								size="icon"
								variant={!isEraser ? "default" : "secondary"}
								onClick={() => setIsEraser(false)}
								aria-label="ペン"
								className="h-8 w-8"
							>
								<PenTool className="h-3.5 w-3.5" />
							</Button>
							<Button
								size="icon"
								variant={isEraser ? "default" : "secondary"}
								onClick={() => setIsEraser(true)}
								aria-label="消しゴム"
								className="h-8 w-8"
							>
								<Eraser className="h-3.5 w-3.5" />
							</Button>
							<Button
								size="icon"
								variant="ghost"
								onClick={clearCanvas}
								aria-label="描き直す"
								title="描き直す"
								className="h-8 w-8"
							>
								<RotateCcw className="h-3.5 w-3.5" />
							</Button>
						</div>
					</div>

					<div className="flex items-center gap-2">
						<span className="text-[11px] font-semibold text-slate-500">太さ</span>
						<input
							type="range"
							min={3}
							max={30}
							value={lineWidth}
							onChange={(e) => setLineWidth(Number(e.target.value))}
							className="flex-1 accent-sky-500"
						/>
						<input
							type="text"
							value={stampName}
							onChange={(e) => setStampName(e.target.value)}
							placeholder="スタンプ名（任意）"
							maxLength={20}
							className="h-8 w-36 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 outline-none focus:border-sky-400 focus:bg-white"
						/>
					</div>
				</div>

				<div className="flex gap-2">
					<Button variant="outline" onClick={onClose} className="flex-1">
						キャンセル
					</Button>
					<Button
						onClick={handleSubmit}
						disabled={!hasInk || saving}
						className="flex-1"
					>
						<Check className="h-4 w-4" />
						{saving ? "保存中..." : "スタンプを保存"}
					</Button>
				</div>
			</div>
		</div>
	);
}
