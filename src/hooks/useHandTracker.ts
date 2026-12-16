import { FilesetResolver, HandLandmarker, type NormalizedLandmark } from "@mediapipe/tasks-vision";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BrushTool, PlacedStampItem, StudioMode } from "@/types/sora";

export type CameraStatus = "idle" | "loading" | "active" | "error";
export type HandGesture =
	| "none"
	| "hover"
	| "drawing"
	| "stamp-move"
	| "stamp-scale-two-hand"
	| "stamp-scale-one-hand";

const HAND_CONNECTIONS: Array<[number, number]> = [
	[0, 1],
	[1, 2],
	[2, 3],
	[3, 4],
	[0, 5],
	[5, 6],
	[6, 7],
	[7, 8],
	[5, 9],
	[9, 10],
	[10, 11],
	[11, 12],
	[9, 13],
	[13, 14],
	[14, 15],
	[15, 16],
	[13, 17],
	[17, 18],
	[18, 19],
	[19, 20],
	[0, 17],
];

const WASM_CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm";
const MODEL_URL =
	"https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

interface Point2D {
	x: number;
	y: number;
}

type StampGestureSession =
	| {
			kind: "move";
			stampId: string;
			startHand: Point2D;
			smoothHand: Point2D;
			initX: number;
			initY: number;
	  }
	| {
			kind: "two-hand-scale";
			stampId: string;
			startDist: number;
			startMid: Point2D;
			smoothDist: number;
			smoothMid: Point2D;
			initScaleX: number;
			initScaleY: number;
			initX: number;
			initY: number;
	  }
	| {
			kind: "one-hand-scale";
			stampId: string;
			startY: number;
			smoothY: number;
			initScaleX: number;
			initScaleY: number;
	  };

function distance2D(a: { x: number; y: number }, b: { x: number; y: number }): number {
	return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(v: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, v));
}

function isFingerExtended(landmarks: NormalizedLandmark[], pipIdx: number, tipIdx: number): boolean {
	const wrist = landmarks[0];
	return distance2D(wrist, landmarks[tipIdx]) > distance2D(wrist, landmarks[pipIdx]) * 1.12;
}

/**
 * 描画モード：人差し指1本立て判定
 */
function detectIndexDrawGesture(landmarks: NormalizedLandmark[]): "drawing" | "hover" {
	const indexExtended = isFingerExtended(landmarks, 6, 8);
	const middleExtended = isFingerExtended(landmarks, 10, 12);
	const ringExtended = isFingerExtended(landmarks, 14, 16);

	if (indexExtended && !middleExtended && !ringExtended) {
		return "drawing";
	}
	return "hover";
}

/**
 * 親指先(4)と人差し指先(8)のピンチ判定（手の大きさ基準で正規化）
 */
function isPinching(landmarks: NormalizedLandmark[], wasPinching: boolean): boolean {
	const handScale = distance2D(landmarks[0], landmarks[9]) || 0.1;
	const pinchRatio = distance2D(landmarks[4], landmarks[8]) / handScale;
	const threshold = wasPinching ? 0.56 : 0.42;
	return pinchRatio < threshold;
}

/**
 * 片手ズーム用：ピースサイン（人差し指＋中指が伸びていて、薬指＋小指が曲がっている）
 */
function isPeaceGesture(landmarks: NormalizedLandmark[]): boolean {
	const indexExt = isFingerExtended(landmarks, 6, 8);
	const middleExt = isFingerExtended(landmarks, 10, 12);
	const ringExt = isFingerExtended(landmarks, 14, 16);
	const pinkyExt = isFingerExtended(landmarks, 18, 20);
	return indexExt && middleExt && !ringExt && !pinkyExt;
}

function mapLandmarkToStage(
	lm: NormalizedLandmark,
	stageW: number,
	stageH: number,
	videoW: number,
	videoH: number,
	mirror: boolean
): Point2D {
	const coverScale = Math.max(stageW / videoW, stageH / videoH);
	const renderedW = videoW * coverScale;
	const renderedH = videoH * coverScale;
	const offsetX = (stageW - renderedW) / 2;
	const offsetY = (stageH - renderedH) / 2;
	const nx = mirror ? 1 - lm.x : lm.x;
	return {
		x: nx * renderedW + offsetX,
		y: nyOrClamp(lm.y) * renderedH + offsetY,
	};
}

function nyOrClamp(y: number): number {
	return Number.isFinite(y) ? y : 0.5;
}

function findStampAtPoint(stamps: PlacedStampItem[], pt: Point2D): PlacedStampItem | null {
	for (let i = stamps.length - 1; i >= 0; i--) {
		const item = stamps[i];
		const dx = pt.x - item.x;
		const dy = pt.y - item.y;
		const rad = (-item.rotation * Math.PI) / 180;
		const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
		const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
		const halfW = (item.width * Math.abs(item.scaleX)) / 2 * 1.18;
		const halfH = (item.height * Math.abs(item.scaleY)) / 2 * 1.18;
		if (Math.abs(lx) <= halfW && Math.abs(ly) <= halfH) {
			return item;
		}
	}
	return null;
}

function drawHandSkeleton(
	ctx: CanvasRenderingContext2D,
	mapped: Point2D[],
	accentColor: string,
	highlightIndices: number[]
) {
	ctx.strokeStyle = accentColor;
	ctx.lineWidth = 2;
	ctx.beginPath();
	for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
		const a = mapped[startIdx];
		const b = mapped[endIdx];
		ctx.moveTo(a.x, a.y);
		ctx.lineTo(b.x, b.y);
	}
	ctx.stroke();

	for (let i = 0; i < mapped.length; i++) {
		const p = mapped[i];
		const isHighlight = highlightIndices.includes(i);
		ctx.beginPath();
		ctx.arc(p.x, p.y, isHighlight ? 5 : 2.5, 0, Math.PI * 2);
		ctx.fillStyle = isHighlight ? "#0ea5e9" : "rgba(255, 255, 255, 0.9)";
		ctx.fill();
	}
}

interface UseHandTrackerOptions {
	videoRef: React.RefObject<HTMLVideoElement | null>;
	overlayCanvasRef: React.RefObject<HTMLCanvasElement | null>;
	stageSize: { width: number; height: number };
	mode: StudioMode;
	mirror: boolean;
	showSkeleton: boolean;
	smoothing: number;
	tool: BrushTool;
	color: string;
	strokeWidth: number;
	placedStamps: PlacedStampItem[];
	selectedStampId: string | null;
	onStrokeStart: (x: number, y: number) => void;
	onStrokeMove: (x: number, y: number) => void;
	onStrokeEnd: () => void;
	onSelectStamp: (id: string | null) => void;
	onStampGestureStart: () => void;
	onStampTransformLive: (
		id: string,
		patch: Partial<Pick<PlacedStampItem, "x" | "y" | "scaleX" | "scaleY">>
	) => void;
}

export function useHandTracker({
	videoRef,
	overlayCanvasRef,
	stageSize,
	mode,
	mirror,
	showSkeleton,
	smoothing,
	tool,
	color,
	strokeWidth,
	placedStamps,
	selectedStampId,
	onStrokeStart,
	onStrokeMove,
	onStrokeEnd,
	onSelectStamp,
	onStampGestureStart,
	onStampTransformLive,
}: UseHandTrackerOptions) {
	const [cameraStatus, setCameraStatus] = useState<CameraStatus>("idle");
	const [handGesture, setHandGesture] = useState<HandGesture>("none");
	const [liveScalePercent, setLiveScalePercent] = useState<number | null>(null);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);

	const landmarkerRef = useRef<HandLandmarker | null>(null);
	const streamRef = useRef<MediaStream | null>(null);
	const rafRef = useRef<number | null>(null);
	const lastVideoTimeRef = useRef<number>(-1);

	const isAirDrawingRef = useRef(false);
	const smoothPosRef = useRef<Point2D | null>(null);
	const missedFramesRef = useRef(0);
	const stampSessionRef = useRef<StampGestureSession | null>(null);

	const configRef = useRef({
		stageSize,
		mode,
		mirror,
		showSkeleton,
		smoothing,
		tool,
		color,
		strokeWidth,
		placedStamps,
		selectedStampId,
		onStrokeStart,
		onStrokeMove,
		onStrokeEnd,
		onSelectStamp,
		onStampGestureStart,
		onStampTransformLive,
	});
	configRef.current = {
		stageSize,
		mode,
		mirror,
		showSkeleton,
		smoothing,
		tool,
		color,
		strokeWidth,
		placedStamps,
		selectedStampId,
		onStrokeStart,
		onStrokeMove,
		onStrokeEnd,
		onSelectStamp,
		onStampGestureStart,
		onStampTransformLive,
	};

	const clearOverlay = useCallback(() => {
		const canvas = overlayCanvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		ctx?.clearRect(0, 0, canvas.width, canvas.height);
	}, [overlayCanvasRef]);

	const finishInteractions = useCallback(() => {
		if (isAirDrawingRef.current) {
			isAirDrawingRef.current = false;
			configRef.current.onStrokeEnd();
		}
		smoothPosRef.current = null;
		stampSessionRef.current = null;
		setLiveScalePercent(null);
	}, []);

	// モード切替時に進行中のジェスチャーを安全リセット
	useEffect(() => {
		finishInteractions();
		setHandGesture((prev) => (prev === "none" ? prev : "hover"));
	}, [mode, finishInteractions]);

	const stopCamera = useCallback(() => {
		if (rafRef.current !== null) {
			cancelAnimationFrame(rafRef.current);
			rafRef.current = null;
		}
		finishInteractions();
		if (streamRef.current) {
			for (const track of streamRef.current.getTracks()) {
				track.stop();
			}
			streamRef.current = null;
		}
		if (videoRef.current) {
			videoRef.current.srcObject = null;
		}
		clearOverlay();
		setHandGesture("none");
		setCameraStatus("idle");
		setErrorMessage(null);
	}, [clearOverlay, finishInteractions, videoRef]);

	const ensureLandmarker = useCallback(async () => {
		if (landmarkerRef.current) return landmarkerRef.current;
		const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
		try {
			landmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
				baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" },
				runningMode: "VIDEO",
				numHands: 2,
				minHandDetectionConfidence: 0.55,
				minHandPresenceConfidence: 0.55,
				minTrackingConfidence: 0.5,
			});
		} catch {
			landmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
				baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
				runningMode: "VIDEO",
				numHands: 2,
				minHandDetectionConfidence: 0.55,
				minHandPresenceConfidence: 0.55,
				minTrackingConfidence: 0.5,
			});
		}
		return landmarkerRef.current;
	}, []);

	const runLoop = useCallback(() => {
		const video = videoRef.current;
		const canvas = overlayCanvasRef.current;
		const landmarker = landmarkerRef.current;
		const cfg = configRef.current;

		if (
			video &&
			canvas &&
			landmarker &&
			video.readyState >= 2 &&
			video.videoWidth > 0 &&
			cfg.stageSize.width > 0 &&
			cfg.stageSize.height > 0
		) {
			if (video.currentTime !== lastVideoTimeRef.current) {
				lastVideoTimeRef.current = video.currentTime;

				const dpr = Math.min(window.devicePixelRatio || 1, 2);
				const targetW = Math.round(cfg.stageSize.width * dpr);
				const targetH = Math.round(cfg.stageSize.height * dpr);
				if (canvas.width !== targetW || canvas.height !== targetH) {
					canvas.width = targetW;
					canvas.height = targetH;
				}

				const ctx = canvas.getContext("2d");
				if (ctx) {
					ctx.save();
					ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
					ctx.clearRect(0, 0, cfg.stageSize.width, cfg.stageSize.height);

					const result = landmarker.detectForVideo(video, performance.now());
					const hands = (result.landmarks ?? []).filter((lm) => lm.length >= 21);

					if (hands.length > 0) {
						missedFramesRef.current = 0;
						const mappedHands = hands.map((hand) =>
							hand.map((lm) =>
								mapLandmarkToStage(
									lm,
									cfg.stageSize.width,
									cfg.stageSize.height,
									video.videoWidth,
									video.videoHeight,
									cfg.mirror
								)
							)
						);

						if (cfg.mode === "draw") {
							// --- 描画モード（1本目の手の人差し指で空中描画） ---
							stampSessionRef.current = null;
							setLiveScalePercent(null);

							const primaryRaw = hands[0];
							const primaryMapped = mappedHands[0];
							const gesture = detectIndexDrawGesture(primaryRaw);
							setHandGesture((prev) => (prev === gesture ? prev : gesture));

							const rawTip = primaryMapped[8];
							const alpha = cfg.smoothing;
							const prevPos = smoothPosRef.current;
							const smoothTip = prevPos
								? {
										x: prevPos.x * alpha + rawTip.x * (1 - alpha),
										y: prevPos.y * alpha + rawTip.y * (1 - alpha),
									}
								: rawTip;
							smoothPosRef.current = smoothTip;

							if (gesture === "drawing") {
								if (!isAirDrawingRef.current) {
									isAirDrawingRef.current = true;
									cfg.onStrokeStart(smoothTip.x, smoothTip.y);
								} else {
									cfg.onStrokeMove(smoothTip.x, smoothTip.y);
								}
							} else if (isAirDrawingRef.current) {
								isAirDrawingRef.current = false;
								cfg.onStrokeEnd();
							}

							if (cfg.showSkeleton) {
								drawHandSkeleton(
									ctx,
									primaryMapped,
									gesture === "drawing"
										? "rgba(14, 165, 233, 0.78)"
										: "rgba(100, 116, 139, 0.55)",
									[8]
								);
							}

							const cursorRadius = Math.max(8, cfg.strokeWidth / 2 + 4);
							ctx.beginPath();
							ctx.arc(smoothTip.x, smoothTip.y, cursorRadius, 0, Math.PI * 2);
							if (gesture === "drawing") {
								ctx.fillStyle =
									cfg.tool === "eraser" ? "rgba(255, 255, 255, 0.7)" : `${cfg.color}44`;
								ctx.fill();
								ctx.lineWidth = 3;
								ctx.strokeStyle = cfg.tool === "eraser" ? "#f43f5e" : cfg.color;
								ctx.stroke();
							} else {
								ctx.lineWidth = 2;
								ctx.setLineDash([4, 4]);
								ctx.strokeStyle = "#0ea5e9";
								ctx.stroke();
								ctx.setLineDash([]);
							}
						} else {
							// --- スタンプモード（片手ピンチ移動 / 両手ピンチ拡大縮小 / 片手ピース拡大縮小） ---
							if (isAirDrawingRef.current) {
								isAirDrawingRef.current = false;
								cfg.onStrokeEnd();
							}
							smoothPosRef.current = null;

							const prevSession = stampSessionRef.current;
							const wasPinch =
								prevSession?.kind === "move" || prevSession?.kind === "two-hand-scale";

							const handInfos = hands.map((raw, idx) => {
								const mapped = mappedHands[idx];
								const pinching = isPinching(raw, wasPinch);
								const peace = !pinching && isPeaceGesture(raw);
								const pinchCenter: Point2D = {
									x: (mapped[4].x + mapped[8].x) / 2,
									y: (mapped[4].y + mapped[8].y) / 2,
								};
								return { raw, mapped, pinching, peace, pinchCenter };
							});

							const pinchingHands = handInfos.filter((h) => h.pinching);
							const peaceHand = handInfos.find((h) => h.peace);

							// 骨格表示（最大2本の手）
							if (cfg.showSkeleton) {
								for (const h of handInfos) {
									const skeletonColor = h.pinching
										? "rgba(16, 185, 129, 0.8)"
										: h.peace
											? "rgba(139, 92, 246, 0.8)"
											: "rgba(100, 116, 139, 0.5)";
									drawHandSkeleton(ctx, h.mapped, skeletonColor, [4, 8, 12]);
								}
							}

							const resolveTargetStamp = (point?: Point2D): PlacedStampItem | null => {
								if (point) {
									const hit = findStampAtPoint(cfg.placedStamps, point);
									if (hit) return hit;
								}
								if (cfg.selectedStampId) {
									const sel = cfg.placedStamps.find((s) => s.id === cfg.selectedStampId);
									if (sel) return sel;
								}
								return cfg.placedStamps[cfg.placedStamps.length - 1] ?? null;
							};

							const alpha = cfg.smoothing;

							if (pinchingHands.length >= 2) {
								// === 両手ピンチ：拡大・縮小（＆中心移動） ===
								const p1 = pinchingHands[0].pinchCenter;
								const p2 = pinchingHands[1].pinchCenter;
								const rawDist = Math.max(24, distance2D(p1, p2));
								const rawMid: Point2D = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };

								let session =
									prevSession?.kind === "two-hand-scale" ? prevSession : null;
								if (!session) {
									const target = resolveTargetStamp(rawMid);
									if (target) {
										cfg.onSelectStamp(target.id);
										cfg.onStampGestureStart();
										session = {
											kind: "two-hand-scale",
											stampId: target.id,
											startDist: rawDist,
											startMid: rawMid,
											smoothDist: rawDist,
											smoothMid: rawMid,
											initScaleX: target.scaleX,
											initScaleY: target.scaleY,
											initX: target.x,
											initY: target.y,
										};
										stampSessionRef.current = session;
									}
								}

								if (session) {
									session.smoothDist = session.smoothDist * alpha + rawDist * (1 - alpha);
									session.smoothMid = {
										x: session.smoothMid.x * alpha + rawMid.x * (1 - alpha),
										y: session.smoothMid.y * alpha + rawMid.y * (1 - alpha),
									};

									const factor = session.smoothDist / session.startDist;
									const nextScaleX = clamp(session.initScaleX * factor, 0.25, 4);
									const nextScaleY = clamp(session.initScaleY * factor, 0.25, 4);
									const nextX = clamp(
										session.initX + (session.smoothMid.x - session.startMid.x),
										0,
										cfg.stageSize.width
									);
									const nextY = clamp(
										session.initY + (session.smoothMid.y - session.startMid.y),
										0,
										cfg.stageSize.height
									);

									cfg.onStampTransformLive(session.stampId, {
										x: nextX,
										y: nextY,
										scaleX: nextScaleX,
										scaleY: nextScaleY,
									});
									const pct = Math.round(nextScaleX * 100);
									setLiveScalePercent((prev) => (prev === pct ? prev : pct));
									setHandGesture((prev) =>
										prev === "stamp-scale-two-hand" ? prev : "stamp-scale-two-hand"
									);

									// 両手ズームライン＆倍率バッジ描画
									ctx.strokeStyle = "#0ea5e9";
									ctx.lineWidth = 3;
									ctx.setLineDash([6, 4]);
									ctx.beginPath();
									ctx.moveTo(p1.x, p1.y);
									ctx.lineTo(p2.x, p2.y);
									ctx.stroke();
									ctx.setLineDash([]);

									for (const p of [p1, p2]) {
										ctx.beginPath();
										ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
										ctx.fillStyle = "rgba(14, 165, 233, 0.28)";
										ctx.fill();
										ctx.lineWidth = 3;
										ctx.strokeStyle = "#0ea5e9";
										ctx.stroke();
									}

									ctx.font = "bold 13px sans-serif";
									const label = `${pct}%`;
									const tw = ctx.measureText(label).width;
									ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
									ctx.beginPath();
									ctx.roundRect(rawMid.x - tw / 2 - 10, rawMid.y - 14, tw + 20, 26, 13);
									ctx.fill();
									ctx.fillStyle = "#ffffff";
									ctx.textAlign = "center";
									ctx.textBaseline = "middle";
									ctx.fillText(label, rawMid.x, rawMid.y - 1);
								}
							} else if (pinchingHands.length === 1) {
								// === 片手ピンチ：スタンプを掴んで移動 ===
								const p = pinchingHands[0].pinchCenter;

								let session = prevSession?.kind === "move" ? prevSession : null;
								if (!session) {
									const target = resolveTargetStamp(p);
									if (target) {
										cfg.onSelectStamp(target.id);
										cfg.onStampGestureStart();
										session = {
											kind: "move",
											stampId: target.id,
											startHand: p,
											smoothHand: p,
											initX: target.x,
											initY: target.y,
										};
										stampSessionRef.current = session;
									}
								}

								if (session) {
									session.smoothHand = {
										x: session.smoothHand.x * alpha + p.x * (1 - alpha),
										y: session.smoothHand.y * alpha + p.y * (1 - alpha),
									};
									const nextX = clamp(
										session.initX + (session.smoothHand.x - session.startHand.x),
										0,
										cfg.stageSize.width
									);
									const nextY = clamp(
										session.initY + (session.smoothHand.y - session.startHand.y),
										0,
										cfg.stageSize.height
									);
									cfg.onStampTransformLive(session.stampId, { x: nextX, y: nextY });
									setLiveScalePercent(null);
									setHandGesture((prev) => (prev === "stamp-move" ? prev : "stamp-move"));
								} else {
									setHandGesture((prev) => (prev === "hover" ? prev : "hover"));
								}

								// 掴みリング表示
								ctx.beginPath();
								ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
								ctx.fillStyle = "rgba(16, 185, 129, 0.28)";
								ctx.fill();
								ctx.lineWidth = 3;
								ctx.strokeStyle = "#10b981";
								ctx.stroke();
							} else if (peaceHand && cfg.placedStamps.length > 0) {
								// === 片手ピースサイン：上下移動で拡大・縮小 ===
								const tip = peaceHand.mapped[8];
								const midTip = peaceHand.mapped[12];
								const center: Point2D = {
									x: (tip.x + midTip.x) / 2,
									y: (tip.y + midTip.y) / 2,
								};

								let session =
									prevSession?.kind === "one-hand-scale" ? prevSession : null;
								if (!session) {
									const target = resolveTargetStamp();
									if (target) {
										cfg.onSelectStamp(target.id);
										cfg.onStampGestureStart();
										session = {
											kind: "one-hand-scale",
											stampId: target.id,
											startY: center.y,
											smoothY: center.y,
											initScaleX: target.scaleX,
											initScaleY: target.scaleY,
										};
										stampSessionRef.current = session;
									}
								}

								if (session) {
									session.smoothY = session.smoothY * alpha + center.y * (1 - alpha);
									const deltaY = session.startY - session.smoothY; // 上に動かすと拡大
									const factor = Math.pow(2, deltaY / 140);
									const nextScaleX = clamp(session.initScaleX * factor, 0.25, 4);
									const nextScaleY = clamp(session.initScaleY * factor, 0.25, 4);

									cfg.onStampTransformLive(session.stampId, {
										scaleX: nextScaleX,
										scaleY: nextScaleY,
									});
									const pct = Math.round(nextScaleX * 100);
									setLiveScalePercent((prev) => (prev === pct ? prev : pct));
									setHandGesture((prev) =>
										prev === "stamp-scale-one-hand" ? prev : "stamp-scale-one-hand"
									);

									// 片手ズームガイド表示
									ctx.beginPath();
									ctx.arc(center.x, center.y, 14, 0, Math.PI * 2);
									ctx.fillStyle = "rgba(139, 92, 246, 0.25)";
									ctx.fill();
									ctx.lineWidth = 3;
									ctx.strokeStyle = "#8b5cf6";
									ctx.stroke();

									ctx.font = "bold 13px sans-serif";
									const label = `↕ ${pct}%`;
									const tw = ctx.measureText(label).width;
									ctx.fillStyle = "rgba(88, 28, 135, 0.85)";
									ctx.beginPath();
									ctx.roundRect(center.x - tw / 2 - 10, center.y - 38, tw + 20, 24, 12);
									ctx.fill();
									ctx.fillStyle = "#ffffff";
									ctx.textAlign = "center";
									ctx.textBaseline = "middle";
									ctx.fillText(label, center.x, center.y - 26);
								}
							} else {
								// === 待機中（カーソル表示のみ） ===
								stampSessionRef.current = null;
								setLiveScalePercent(null);
								setHandGesture((prev) => (prev === "hover" ? prev : "hover"));

								for (const h of handInfos) {
									const pt = h.pinchCenter;
									ctx.beginPath();
									ctx.arc(pt.x, pt.y, 12, 0, Math.PI * 2);
									ctx.lineWidth = 2;
									ctx.setLineDash([4, 4]);
									ctx.strokeStyle = "#0ea5e9";
									ctx.stroke();
									ctx.setLineDash([]);
								}
							}
						}
					} else {
						missedFramesRef.current += 1;
						if (missedFramesRef.current > 4) {
							finishInteractions();
							setHandGesture((prev) => (prev === "none" ? prev : "none"));
						}
					}

					ctx.restore();
				}
			}
		}

		rafRef.current = requestAnimationFrame(runLoop);
	}, [finishInteractions, overlayCanvasRef, videoRef]);

	const startCamera = useCallback(async () => {
		if (!navigator.mediaDevices?.getUserMedia) {
			setCameraStatus("error");
			setErrorMessage("このブラウザはカメラアクセスに対応していません。タッチ・マウスで操作できます。");
			return;
		}
		setCameraStatus("loading");
		setErrorMessage(null);

		try {
			const [stream] = await Promise.all([
				navigator.mediaDevices.getUserMedia({
					video: {
						facingMode: "user",
						width: { ideal: 1280 },
						height: { ideal: 720 },
					},
					audio: false,
				}),
				ensureLandmarker(),
			]);

			streamRef.current = stream;
			const video = videoRef.current;
			if (!video) {
				stopCamera();
				return;
			}
			video.srcObject = stream;
			await video.play();

			lastVideoTimeRef.current = -1;
			missedFramesRef.current = 0;
			setCameraStatus("active");
			rafRef.current = requestAnimationFrame(runLoop);
		} catch (err) {
			stopCamera();
			setCameraStatus("error");
			const msg =
				err instanceof DOMException && err.name === "NotAllowedError"
					? "カメラの使用が許可されませんでした。ブラウザ設定からカメラを許可してください。"
					: "カメラまたは手認識モデルの起動に失敗しました。タッチ・マウスでの操作は引き続き利用できます。";
			setErrorMessage(msg);
		}
	}, [ensureLandmarker, runLoop, stopCamera, videoRef]);

	useEffect(() => {
		return () => {
			if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
			if (streamRef.current) {
				for (const track of streamRef.current.getTracks()) track.stop();
			}
			landmarkerRef.current?.close();
		};
	}, []);

	return {
		cameraStatus,
		handGesture,
		liveScalePercent,
		errorMessage,
		startCamera,
		stopCamera,
	};
}
