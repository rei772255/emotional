import type Konva from "konva";
import {
	Aperture,
	Camera,
	CameraOff,
	Check,
	Eraser,
	Eye,
	EyeOff,
	FlipHorizontal2,
	Hand,
	Loader2,
	Moon,
	PenTool,
	Redo2,
	Send,
	Sparkles,
	Sticker,
	Sun,
	Trash2,
	Undo2,
	X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Layer, Line, Stage, Transformer } from "react-konva";
import { CanvasStampNode } from "@/components/CanvasStampNode";
import { type CapturedPhotoResult, PhotoPreviewModal } from "@/components/PhotoPreviewModal";
import { StampCreatorModal } from "@/components/StampCreatorModal";
import { StampPalette } from "@/components/StampPalette";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useHandTracker } from "@/hooks/useHandTracker";
import { useSoraStore } from "@/store/useSoraStore";
import type { BrushTool, CanvasBackdrop, StampAsset, StrokeLine } from "@/types/sora";

const COLOR_PALETTE = [
	"#0f172a",
	"#0ea5e9",
	"#f43f5e",
	"#f59e0b",
	"#10b981",
	"#8b5cf6",
	"#f97316",
	"#ffffff",
];

const BRUSH_TOOLS: Array<{ id: BrushTool; label: string; icon: typeof PenTool }> = [
	{ id: "pen", label: "ペン", icon: PenTool },
	{ id: "eraser", label: "消しゴム", icon: Eraser },
];

const BACKDROPS: Array<{ id: CanvasBackdrop; label: string; icon: typeof Sun }> = [
	{ id: "camera", label: "カメラ", icon: Camera },
	{ id: "paper", label: "ホワイト", icon: Sun },
	{ id: "night", label: "ナイト", icon: Moon },
];

function getLineProps(line: StrokeLine) {
	if (line.tool === "eraser") {
		return {
			stroke: "#000000",
			strokeWidth: line.strokeWidth * 1.5,
			opacity: 1,
			globalCompositeOperation: "destination-out" as const,
		};
	}
	return {
		stroke: line.color,
		strokeWidth: line.strokeWidth,
		opacity: 1,
		globalCompositeOperation: "source-over" as const,
	};
}

function drawCoverMedia(
	ctx: CanvasRenderingContext2D,
	media: CanvasImageSource,
	mediaW: number,
	mediaH: number,
	outW: number,
	outH: number,
	mirror: boolean
) {
	if (mediaW <= 0 || mediaH <= 0) return;
	const coverScale = Math.max(outW / mediaW, outH / mediaH);
	const drawW = mediaW * coverScale;
	const drawH = mediaH * coverScale;
	const offsetX = (outW - drawW) / 2;
	const offsetY = (outH - drawH) / 2;

	ctx.save();
	if (mirror) {
		ctx.translate(outW, 0);
		ctx.scale(-1, 1);
	}
	ctx.drawImage(media, offsetX, offsetY, drawW, drawH);
	ctx.restore();
}

export function DrawStudioView() {
	const stageContainerRef = useRef<HTMLDivElement | null>(null);
	const videoRef = useRef<HTMLVideoElement | null>(null);
	const photoBgImgRef = useRef<HTMLImageElement | null>(null);
	const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
	const konvaStageRef = useRef<Konva.Stage | null>(null);
	const transformerRef = useRef<Konva.Transformer | null>(null);
	const stampNodeRefs = useRef<Map<string, Konva.Image>>(new Map());

	const [stageSize, setStageSize] = useState({ width: 360, height: 420 });
	const [postedNotice, setPostedNotice] = useState(false);
	const [creatorOpen, setCreatorOpen] = useState(false);
	const [photoBackgroundUrl, setPhotoBackgroundUrl] = useState<string | null>(null);
	const [capturedPhoto, setCapturedPhoto] = useState<CapturedPhotoResult | null>(null);
	const [flashActive, setFlashActive] = useState(false);
	const isPointerDrawingRef = useRef(false);

	const studioMode = useSoraStore((s) => s.studioMode);
	const setStudioMode = useSoraStore((s) => s.setStudioMode);
	const tool = useSoraStore((s) => s.tool);
	const color = useSoraStore((s) => s.color);
	const strokeWidth = useSoraStore((s) => s.strokeWidth);
	const settings = useSoraStore((s) => s.settings);
	const strokes = useSoraStore((s) => s.strokes);
	const placedStamps = useSoraStore((s) => s.placedStamps);
	const selectedStampId = useSoraStore((s) => s.selectedStampId);
	const customStamps = useSoraStore((s) => s.customStamps);
	const undoCount = useSoraStore((s) => s.undoStack.length);
	const redoCount = useSoraStore((s) => s.redoStack.length);

	const setTool = useSoraStore((s) => s.setTool);
	const setColor = useSoraStore((s) => s.setColor);
	const setStrokeWidth = useSoraStore((s) => s.setStrokeWidth);
	const setCanvasBackdrop = useSoraStore((s) => s.setCanvasBackdrop);
	const updateSettings = useSoraStore((s) => s.updateSettings);
	const beginStroke = useSoraStore((s) => s.beginStroke);
	const appendStrokePoint = useSoraStore((s) => s.appendStrokePoint);
	const endStroke = useSoraStore((s) => s.endStroke);
	const hydrateCustomStamps = useSoraStore((s) => s.hydrateCustomStamps);
	const addCustomStamp = useSoraStore((s) => s.addCustomStamp);
	const removeCustomStamp = useSoraStore((s) => s.removeCustomStamp);
	const placeStamp = useSoraStore((s) => s.placeStamp);
	const selectPlacedStamp = useSoraStore((s) => s.selectPlacedStamp);
	const updatePlacedStamp = useSoraStore((s) => s.updatePlacedStamp);
	const removePlacedStamp = useSoraStore((s) => s.removePlacedStamp);
	const bringPlacedStampToFront = useSoraStore((s) => s.bringPlacedStampToFront);
	const pushCanvasHistory = useSoraStore((s) => s.pushCanvasHistory);
	const undo = useSoraStore((s) => s.undo);
	const redo = useSoraStore((s) => s.redo);
	const clearCanvas = useSoraStore((s) => s.clearCanvas);
	const addLocalPost = useSoraStore((s) => s.addLocalPost);
	const setActiveTab = useSoraStore((s) => s.setActiveTab);

	// IndexedDB から自作スタンプを読み込み
	useEffect(() => {
		void hydrateCustomStamps();
	}, [hydrateCustomStamps]);

	// Konva Transformer のアタッチ同期
	useEffect(() => {
		const tr = transformerRef.current;
		if (!tr) return;
		if (studioMode === "stamp" && selectedStampId) {
			const node = stampNodeRefs.current.get(selectedStampId);
			if (node) {
				tr.nodes([node]);
				tr.getLayer()?.batchDraw();
				return;
			}
		}
		tr.nodes([]);
		tr.getLayer()?.batchDraw();
	}, [selectedStampId, studioMode, placedStamps]);

	const registerStampNode = useCallback((id: string, node: Konva.Image | null) => {
		if (node) {
			stampNodeRefs.current.set(id, node);
		} else {
			stampNodeRefs.current.delete(id);
		}
	}, []);

	const handleAirStrokeStart = useCallback(
		(x: number, y: number) => {
			if (studioMode !== "draw") return;
			beginStroke(x, y);
		},
		[beginStroke, studioMode]
	);

	const handleAirStrokeMove = useCallback(
		(x: number, y: number) => {
			if (studioMode !== "draw") return;
			appendStrokePoint(x, y);
		},
		[appendStrokePoint, studioMode]
	);

	const handleStampTransformLive = useCallback(
		(
			id: string,
			patch: { x?: number; y?: number; scaleX?: number; scaleY?: number; rotation?: number }
		) => {
			updatePlacedStamp(id, patch, false);
		},
		[updatePlacedStamp]
	);

	const { cameraStatus, handGesture, liveTransformInfo, errorMessage, startCamera, stopCamera } =
		useHandTracker({
			videoRef,
			overlayCanvasRef,
			stageSize,
			mode: studioMode,
			mirror: settings.mirrorCamera,
			showSkeleton: settings.showHandSkeleton,
			smoothing: settings.smoothing,
			tool,
			color,
			strokeWidth,
			placedStamps,
			selectedStampId,
			onStrokeStart: handleAirStrokeStart,
			onStrokeMove: handleAirStrokeMove,
			onStrokeEnd: endStroke,
			onSelectStamp: selectPlacedStamp,
			onStampGestureStart: pushCanvasHistory,
			onStampTransformLive: handleStampTransformLive,
		});

	// ステージサイズ追従
	useEffect(() => {
		const el = stageContainerRef.current;
		if (!el) return;
		const updateSize = () => {
			const rect = el.getBoundingClientRect();
			if (rect.width > 0 && rect.height > 0) {
				setStageSize({ width: Math.floor(rect.width), height: Math.floor(rect.height) });
			}
		};
		updateSize();
		const observer = new ResizeObserver(updateSize);
		observer.observe(el);
		return () => observer.disconnect();
	}, []);

	// マウス・タッチ操作（描画モード: 描画、スタンプモード: 空き部分タップで選択解除）
	const handleStagePointerDown = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
		const stage = e.target.getStage();
		if (studioMode === "stamp") {
			if (e.target === stage) {
				selectPlacedStamp(null);
			}
			return;
		}
		const pos = stage?.getPointerPosition();
		if (!pos) return;
		isPointerDrawingRef.current = true;
		beginStroke(pos.x, pos.y);
	};

	const handleStagePointerMove = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
		if (studioMode !== "draw" || !isPointerDrawingRef.current) return;
		const stage = e.target.getStage();
		const pos = stage?.getPointerPosition();
		if (!pos) return;
		appendStrokePoint(pos.x, pos.y);
	};

	const handleStagePointerUp = () => {
		if (!isPointerDrawingRef.current) return;
		isPointerDrawingRef.current = false;
		endStroke();
	};

	// スタンプ配置
	const handlePickStamp = (stamp: StampAsset) => {
		const baseSize = Math.round(Math.min(stageSize.width, stageSize.height) * 0.28);
		const jitter = ((placedStamps.length % 5) - 2) * 14;
		placeStamp(stamp, stageSize.width / 2 + jitter, stageSize.height / 2 + jitter, baseSize);
	};

	// 自作スタンプ作成完了時
	const handleCreateCustomStamp = async (name: string, dataUrl: string) => {
		const created = await addCustomStamp(name, dataUrl);
		handlePickStamp(created);
	};

	const hasContent = strokes.length > 0 || placedStamps.length > 0 || photoBackgroundUrl !== null;

	// 現在の画面（カメラ映像 or 背景写真 or 単色背景 + 描画 + スタンプ）を合成して Data URL を生成
	const buildCompositeCanvas = useCallback((): {
		compositeCanvas: HTMLCanvasElement;
		rawCameraPhotoUrl: string | null;
	} | null => {
		const stage = konvaStageRef.current;
		if (!stage) return null;

		const pixelRatio = 2;
		const outW = stageSize.width * pixelRatio;
		const outH = stageSize.height * pixelRatio;

		const compositeCanvas = document.createElement("canvas");
		compositeCanvas.width = outW;
		compositeCanvas.height = outH;
		const ctx = compositeCanvas.getContext("2d");
		if (!ctx) return null;

		// ベース背景塗りつぶし
		ctx.fillStyle = settings.canvasBackdrop === "night" ? "#0f172a" : "#ffffff";
		ctx.fillRect(0, 0, outW, outH);

		let rawCameraPhotoUrl: string | null = null;
		const video = videoRef.current;
		const canDrawVideo =
			cameraStatus === "active" &&
			settings.canvasBackdrop === "camera" &&
			video !== null &&
			video.readyState >= 2 &&
			video.videoWidth > 0;

		if (canDrawVideo && video) {
			drawCoverMedia(
				ctx,
				video,
				video.videoWidth,
				video.videoHeight,
				outW,
				outH,
				settings.mirrorCamera
			);
			// 背景デコ用の生カメラ写真も同時にキャプチャ
			const rawCanvas = document.createElement("canvas");
			rawCanvas.width = outW;
			rawCanvas.height = outH;
			const rawCtx = rawCanvas.getContext("2d");
			if (rawCtx) {
				drawCoverMedia(
					rawCtx,
					video,
					video.videoWidth,
					video.videoHeight,
					outW,
					outH,
					settings.mirrorCamera
				);
				rawCameraPhotoUrl = rawCanvas.toDataURL("image/jpeg", 0.92);
			}
		} else if (photoBackgroundUrl && photoBgImgRef.current?.complete) {
			const bgImg = photoBgImgRef.current;
			drawCoverMedia(
				ctx,
				bgImg,
				bgImg.naturalWidth,
				bgImg.naturalHeight,
				outW,
				outH,
				false
			);
		}

		// 選択枠を一時非表示にして Konva（描画＋スタンプ）を合成
		const tr = transformerRef.current;
		const wasVisible = tr?.visible() ?? false;
		if (tr) {
			tr.hide();
			tr.getLayer()?.draw();
		}

		const contentCanvas = stage.toCanvas({ pixelRatio });
		ctx.drawImage(contentCanvas, 0, 0);

		if (tr && wasVisible) {
			tr.show();
			tr.getLayer()?.draw();
		}

		return { compositeCanvas, rawCameraPhotoUrl };
	}, [cameraStatus, photoBackgroundUrl, settings.canvasBackdrop, settings.mirrorCamera, stageSize]);

	// シャッターで写真撮影
	const handleTakePhoto = () => {
		const result = buildCompositeCanvas();
		if (!result) return;

		setFlashActive(true);
		setTimeout(() => setFlashActive(false), 180);

		setCapturedPhoto({
			compositePngUrl: result.compositeCanvas.toDataURL("image/png"),
			compositeJpegUrl: result.compositeCanvas.toDataURL("image/jpeg", 0.92),
			rawCameraPhotoUrl: result.rawCameraPhotoUrl,
		});
	};

	const handleUsePhotoAsBackground = (rawPhotoUrl: string) => {
		setPhotoBackgroundUrl(rawPhotoUrl);
		stopCamera();
	};

	const submitPostToFeed = (title: string, imageUrl: string) => {
		const tags = ["SORA"];
		if (cameraStatus === "active" || photoBackgroundUrl) tags.push("フォト");
		if (placedStamps.length > 0) tags.push("スタンプ");
		if (strokes.length > 0) tags.push("ドローイング");

		addLocalPost({
			title,
			caption: `ストローク ${strokes.length}本 / スタンプ ${placedStamps.length}個で作成しました。`,
			tags,
			imageDataUrl: imageUrl,
			strokeCount: strokes.length,
			stampCount: placedStamps.length,
		});
		setCapturedPhoto(null);
		setPostedNotice(true);
		setTimeout(() => {
			setPostedNotice(false);
			setActiveTab("home");
		}, 650);
	};

	// 現在のキャンバスをローカルフィードへ飾る
	const handlePostToLocalFeed = () => {
		if (!hasContent && cameraStatus !== "active") return;
		const result = buildCompositeCanvas();
		if (!result) return;
		const defaultTitle =
			cameraStatus === "active" || photoBackgroundUrl
				? "SORA フォト作品"
				: placedStamps.length > 0
					? "スタンプ＆アート作品"
					: "マイキャンバス作品";
		submitPostToFeed(defaultTitle, result.compositeCanvas.toDataURL("image/png"));
	};

	const showVideoLayer = cameraStatus === "active" && settings.canvasBackdrop === "camera";
	const showPhotoBgLayer = !showVideoLayer && photoBackgroundUrl !== null;
	const backdropClass =
		settings.canvasBackdrop === "night"
			? "bg-slate-950"
			: showVideoLayer || showPhotoBgLayer
				? "bg-slate-900"
				: "bg-white";

	return (
		<div className="mx-auto flex h-full w-full max-w-2xl flex-col gap-2 px-2.5 pb-[76px] pt-2">
			{/* 上部アクションバー */}
			<div className="flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-slate-200/80 bg-white px-2.5 py-2 shadow-xs">
				<div className="flex items-center gap-1.5">
					{cameraStatus === "active" ? (
						<Button size="sm" variant="destructive" onClick={stopCamera}>
							<CameraOff className="h-3.5 w-3.5" />
							カメラ停止
						</Button>
					) : (
						<Button size="sm" onClick={startCamera} disabled={cameraStatus === "loading"}>
							{cameraStatus === "loading" ? (
								<Loader2 className="h-3.5 w-3.5 animate-spin" />
							) : (
								<Camera className="h-3.5 w-3.5" />
							)}
							{cameraStatus === "loading" ? "起動中..." : "手認識カメラON"}
						</Button>
					)}

					<Button
						size="icon"
						variant={settings.mirrorCamera ? "secondary" : "ghost"}
						title="左右反転（ミラー）"
						aria-label="カメラ左右反転"
						onClick={() => updateSettings({ mirrorCamera: !settings.mirrorCamera })}
					>
						<FlipHorizontal2 className="h-4 w-4" />
					</Button>

					<Button
						size="icon"
						variant={settings.showHandSkeleton ? "secondary" : "ghost"}
						title="手の骨格表示切替"
						aria-label="手の骨格表示切替"
						onClick={() => updateSettings({ showHandSkeleton: !settings.showHandSkeleton })}
					>
						{settings.showHandSkeleton ? (
							<Eye className="h-4 w-4" />
						) : (
							<EyeOff className="h-4 w-4" />
						)}
					</Button>
				</div>

				<div className="flex items-center gap-1">
					<Button
						size="icon"
						variant="ghost"
						onClick={undo}
						disabled={undoCount === 0}
						aria-label="元に戻す"
						title="元に戻す (Undo)"
					>
						<Undo2 className="h-4 w-4" />
					</Button>
					<Button
						size="icon"
						variant="ghost"
						onClick={redo}
						disabled={redoCount === 0}
						aria-label="やり直す"
						title="やり直す (Redo)"
					>
						<Redo2 className="h-4 w-4" />
					</Button>
					<Button
						size="icon"
						variant="ghost"
						onClick={clearCanvas}
						disabled={strokes.length === 0 && placedStamps.length === 0}
						aria-label="すべて消去"
						title="すべて消去"
						className="text-slate-500 hover:text-rose-500"
					>
						<Trash2 className="h-4 w-4" />
					</Button>
					<Button
						size="sm"
						variant="secondary"
						onClick={handleTakePhoto}
						disabled={!hasContent && cameraStatus !== "active"}
						title="写真を撮る"
						className="bg-slate-100 text-slate-800 hover:bg-slate-200"
					>
						<Aperture className="h-3.5 w-3.5 text-sky-600" />
						<span className="hidden sm:inline">写真を撮る</span>
					</Button>
					<Button
						size="sm"
						variant="secondary"
						onClick={handlePostToLocalFeed}
						disabled={!hasContent && cameraStatus !== "active"}
						className="ml-0.5 bg-sky-50 text-sky-700 hover:bg-sky-100"
					>
						{postedNotice ? <Check className="h-3.5 w-3.5" /> : <Send className="h-3.5 w-3.5" />}
						{postedNotice ? "追加済み" : "フィードへ"}
					</Button>
				</div>
			</div>

			{errorMessage && (
				<div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
					{errorMessage}
				</div>
			)}

			{/* メインキャンバス（カメラ + Konva描画層 + Konvaスタンプ層 + 骨格オーバーレイ） */}
			<div
				ref={stageContainerRef}
				className={`relative min-h-[220px] flex-1 overflow-hidden rounded-2xl border-2 border-slate-200 shadow-sm touch-none select-none ${backdropClass}`}
			>
				<video
					ref={videoRef}
					playsInline
					muted
					className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${
						showVideoLayer ? "opacity-100" : "opacity-0"
					} ${settings.mirrorCamera ? "-scale-x-100" : ""}`}
				/>

				{photoBackgroundUrl && (
					<img
						ref={photoBgImgRef}
						src={photoBackgroundUrl}
						alt="撮影した背景写真"
						className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${
							showPhotoBgLayer ? "opacity-100" : "opacity-0"
						}`}
					/>
				)}

				<div className="absolute inset-0">
					<Stage
						ref={konvaStageRef}
						width={stageSize.width}
						height={stageSize.height}
						onMouseDown={handleStagePointerDown}
						onMouseMove={handleStagePointerMove}
						onMouseUp={handleStagePointerUp}
						onMouseLeave={handleStagePointerUp}
						onTouchStart={handleStagePointerDown}
						onTouchMove={handleStagePointerMove}
						onTouchEnd={handleStagePointerUp}
					>
						{/* ペン・消しゴム専用レイヤー（消しゴムがスタンプに影響しない） */}
						<Layer>
							{strokes.map((line) => (
								<Line
									key={line.id}
									points={line.points}
									tension={0.45}
									lineCap="round"
									lineJoin="round"
									listening={false}
									{...getLineProps(line)}
								/>
							))}
						</Layer>

						{/* スタンプ専用レイヤー */}
						<Layer>
							{placedStamps.map((item) => (
								<CanvasStampNode
									key={item.id}
									item={item}
									interactive={studioMode === "stamp"}
									onSelect={selectPlacedStamp}
									onChange={(id, patch) => updatePlacedStamp(id, patch, true)}
									registerNode={registerStampNode}
								/>
							))}
							<Transformer
								ref={transformerRef}
								keepRatio={true}
								rotateEnabled={true}
								enabledAnchors={["top-left", "top-right", "bottom-left", "bottom-right"]}
								borderStroke="#0ea5e9"
								borderDash={[4, 3]}
								anchorStroke="#0ea5e9"
								anchorFill="#ffffff"
								anchorSize={12}
								anchorCornerRadius={6}
								rotateAnchorOffset={22}
								boundBoxFunc={(oldBox, newBox) => {
									if (Math.abs(newBox.width) < 24 || Math.abs(newBox.height) < 24) {
										return oldBox;
									}
									return newBox;
								}}
							/>
						</Layer>
					</Stage>
				</div>

				{/* MediaPipe 手骨格オーバーレイ */}
				<canvas
					ref={overlayCanvasRef}
					className="pointer-events-none absolute inset-0 h-full w-full"
				/>

				{/* 撮影フラッシュ演出 */}
				<div
					className={`pointer-events-none absolute inset-0 bg-white transition-opacity duration-150 ${
						flashActive ? "opacity-85" : "opacity-0"
					}`}
				/>

				{/* 背景写真解除ボタン */}
				{showPhotoBgLayer && (
					<button
						type="button"
						onClick={() => setPhotoBackgroundUrl(null)}
						className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-3 py-1.5 text-xs font-semibold text-white shadow-sm backdrop-blur transition hover:bg-slate-900 cursor-pointer"
					>
						<X className="h-3.5 w-3.5" />
						背景写真を外す
					</button>
				)}

				{/* カメラON時のフローティングシャッターボタン */}
				{cameraStatus === "active" && (
					<button
						type="button"
						onClick={handleTakePhoto}
						aria-label="写真を撮る"
						title="写真を撮る"
						className="group absolute bottom-3 left-1/2 flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-full border-4 border-white bg-white/25 shadow-lg backdrop-blur-xs transition active:scale-90 cursor-pointer"
					>
						<span className="h-10 w-10 rounded-full bg-white shadow-inner transition group-hover:scale-95" />
					</button>
				)}

				{/* 上部フローティングステータス＆背景切替 */}
				<div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-2">
					<div>
						{studioMode === "stamp" ? (
							cameraStatus === "active" ? (
								handGesture === "stamp-active" ? (
									<Badge variant="emerald" className="bg-emerald-500 text-white shadow-sm">
										<Hand className="h-3 w-3" />
										操作中（近い=縮小 / 遠い=拡大）
										{liveTransformInfo
											? ` ${liveTransformInfo.scalePercent}% / ${liveTransformInfo.rotationDeg}°`
											: ""}
									</Badge>
								) : placedStamps.length === 0 ? (
									<Badge variant="secondary" className="bg-white/90 text-slate-600 shadow-xs backdrop-blur">
										<Sticker className="h-3 w-3 text-sky-500" />
										下のスタンプをタップして配置
									</Badge>
								) : (
									<Badge variant="sky" className="bg-white/90 text-sky-700 shadow-xs backdrop-blur">
										<Hand className="h-3 w-3" />
										つまんで移動・近づけて縮小 / 離して拡大・回して回転
									</Badge>
								)
							) : (
								<Badge variant="sky" className="bg-white/90 text-sky-700 shadow-xs backdrop-blur">
									<Sticker className="h-3 w-3" />
									スタンプ編集（カメラONで手操作も可）
								</Badge>
							)
						) : cameraStatus === "active" ? (
							handGesture === "drawing" ? (
								<Badge variant="sky" className="bg-sky-500 text-white shadow-sm">
									<Sparkles className="h-3 w-3" />
									人差し指で空中描画中
								</Badge>
							) : handGesture === "hover" ? (
								<Badge variant="emerald" className="bg-white/90 text-slate-700 shadow-sm backdrop-blur">
									<Hand className="h-3 w-3 text-emerald-500" />
									待機中（人差し指1本で描く）
								</Badge>
							) : (
								<Badge variant="secondary" className="bg-white/85 text-slate-600 shadow-sm backdrop-blur">
									<Hand className="h-3 w-3" />
									手をカメラに映してください
								</Badge>
							)
						) : (
							<Badge variant="secondary" className="bg-white/85 text-slate-600 shadow-xs backdrop-blur">
								タッチ・マウスで描画可 / カメラONで空中描画
							</Badge>
						)}
					</div>

					<div className="pointer-events-auto flex items-center rounded-full border border-slate-200/80 bg-white/90 p-0.5 shadow-xs backdrop-blur">
						{BACKDROPS.map(({ id, label, icon: Icon }) => (
							<button
								key={id}
								type="button"
								onClick={() => setCanvasBackdrop(id)}
								className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
									settings.canvasBackdrop === id
										? "bg-slate-900 text-white"
										: "text-slate-600 hover:text-slate-900"
								}`}
							>
								<Icon className="h-3 w-3" />
								<span className="hidden sm:inline">{label}</span>
							</button>
						))}
					</div>
				</div>
			</div>

			{/* 下部パレット：描画モード / スタンプモード 切り替え */}
			<div className="flex flex-col gap-2 rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-xs">
				<div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
					<button
						type="button"
						onClick={() => setStudioMode("draw")}
						className={`flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
							studioMode === "draw"
								? "bg-white text-sky-600 shadow-xs"
								: "text-slate-500 hover:text-slate-800"
						}`}
					>
						<PenTool className="h-3.5 w-3.5" />
						ペン描画
					</button>
					<button
						type="button"
						onClick={() => setStudioMode("stamp")}
						className={`flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
							studioMode === "stamp"
								? "bg-white text-sky-600 shadow-xs"
								: "text-slate-500 hover:text-slate-800"
						}`}
					>
						<Sticker className="h-3.5 w-3.5" />
						スタンプ
						{placedStamps.length > 0 && (
							<span className="rounded-full bg-sky-100 px-1.5 py-0.2 text-[10px] text-sky-700">
								{placedStamps.length}
							</span>
						)}
					</button>
				</div>

				{studioMode === "draw" ? (
					<div className="flex flex-col gap-2.5">
						<div className="grid grid-cols-2 gap-1.5">
							{BRUSH_TOOLS.map(({ id, label, icon: Icon }) => {
								const active = tool === id;
								return (
									<button
										key={id}
										type="button"
										onClick={() => setTool(id)}
										className={`flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
											active
												? "bg-sky-500 text-white shadow-xs"
												: "bg-slate-100 text-slate-600 hover:bg-slate-200/80"
										}`}
									>
										<Icon className="h-4 w-4" />
										<span>{label}</span>
									</button>
								);
							})}
						</div>

						<div className="flex flex-wrap items-center justify-between gap-2">
							<div className="flex items-center gap-1.5">
								{COLOR_PALETTE.map((swatch) => {
									const active =
										tool !== "eraser" && color.toLowerCase() === swatch.toLowerCase();
									return (
										<button
											key={swatch}
											type="button"
											aria-label={`色 ${swatch}`}
											onClick={() => setColor(swatch)}
											className={`h-7 w-7 rounded-full border transition active:scale-90 cursor-pointer ${
												swatch === "#ffffff" ? "border-slate-300" : "border-transparent"
											} ${active ? "ring-2 ring-sky-500 ring-offset-2" : ""}`}
											style={{ backgroundColor: swatch }}
										/>
									);
								})}
								<label
									title="カスタムカラー"
									className="relative flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border border-dashed border-slate-400 bg-gradient-to-tr from-rose-400 via-amber-300 to-sky-400 cursor-pointer"
								>
									<input
										type="color"
										value={color}
										onChange={(e) => setColor(e.target.value)}
										className="absolute inset-0 cursor-pointer opacity-0"
										aria-label="カスタムカラーを選択"
									/>
								</label>
							</div>

							<div className="flex min-w-[140px] flex-1 items-center gap-2 sm:max-w-[200px]">
								<span className="text-[11px] font-semibold text-slate-500">太さ</span>
								<input
									type="range"
									min={2}
									max={36}
									step={1}
									value={strokeWidth}
									onChange={(e) => setStrokeWidth(Number(e.target.value))}
									aria-label="ペンの太さ"
									className="w-full accent-sky-500"
								/>
								<div className="flex h-7 w-7 shrink-0 items-center justify-center">
									<span
										className="rounded-full border border-slate-300"
										style={{
											width: `${Math.max(4, Math.min(26, strokeWidth))}px`,
											height: `${Math.max(4, Math.min(26, strokeWidth))}px`,
											backgroundColor: tool === "eraser" ? "#f1f5f9" : color,
										}}
									/>
								</div>
							</div>
						</div>
					</div>
				) : (
					<StampPalette
						customStamps={customStamps}
						selectedPlacedId={selectedStampId}
						onPickStamp={handlePickStamp}
						onOpenCreator={() => setCreatorOpen(true)}
						onDeleteCustomStamp={(id) => void removeCustomStamp(id)}
						onDeleteSelectedPlaced={() => {
							if (selectedStampId) removePlacedStamp(selectedStampId);
						}}
						onBringSelectedToFront={() => {
							if (selectedStampId) bringPlacedStampToFront(selectedStampId);
						}}
					/>
				)}
			</div>

			<StampCreatorModal
				open={creatorOpen}
				onClose={() => setCreatorOpen(false)}
				onCreate={handleCreateCustomStamp}
			/>

			<PhotoPreviewModal
				photo={capturedPhoto}
				onClose={() => setCapturedPhoto(null)}
				onUseAsBackground={handleUsePhotoAsBackground}
				onPostToFeed={submitPostToFeed}
			/>
		</div>
	);
}
