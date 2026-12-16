import { FilesetResolver, HandLandmarker, type NormalizedLandmark } from "@mediapipe/tasks-vision";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BrushTool, PlacedStampItem, StudioMode } from "@/types/sora";

export type CameraStatus = "idle" | "loading" | "active" | "error";
export type HandGesture =
	| "none"
	| "hover"
	| "drawing"
	| "stamp-one-hand"
	| "stamp-two-hand";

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

// つまみ広げ拡大の基準下限（ぴったりつまんで移動中はサイズを変えないためのデッドバンド）
const PINCH_SPREAD_FLOOR = 0.42;
// 片手操作で意図しない微小傾きを防ぐ回転デッドゾーン（度）
const ONE_HAND_ROTATION_DEADZONE_DEG = 5;

interface Point2D {
	x: number;
	y: number;
}

type StampGestureSession =
	| {
			kind: "one-hand";
			stampId: string;
			startCenter: Point2D;
			smoothCenter: Point2D;
			startSpreadRatio: number;
			smoothSpreadRatio: number;
			prevTipAngle: number;
			prevPalmAngle: number;
			accumulatedRotRad: number;
			smoothRotDeg: number;
			rotationEngaged: boolean;
			initX: number;
			initY: number;
			initScaleX: number;
			initScaleY: number;
			initRotation: number;
	  }
	| {
			kind: "two-hand";
			stampId: string;
			startDist: number;
			smoothDist: number;
			startMid: Point2D;
			smoothMid: Point2D;
			prevAngle: number;
			accumulatedRotRad: number;
			smoothRotDeg: number;
			initX: number;
			initY: number;
			initScaleX: number;
			initScaleY: number;
			initRotation: number;
	  };

function distance2D(a: { x: number; y: number }, b: { x: number; y: number }): number {
	return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(v: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, v));
}

function shortestAngleDiffRad(current: number, previous: number): number {
	let diff = current - previous;
	while (diff > Math.PI) diff -= Math.PI * 2;
	while (diff < -Math.PI) diff += Math.PI * 2;
	return diff;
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

function getPinchRatio(landmarks: NormalizedLandmark[]): number {
	const handScale = distance2D(landmarks[0], landmarks[9]) || 0.1;
	return distance2D(landmarks[4], landmarks[8]) / handScale;
}

/**
 * スタンプ操作中（つまみ / つまみ広げ / ひねり）の判定：
 * - 親指と人差し指をくっつけている（ピンチ）
 * - または、中指・薬指を軽く握ったまま親指と人差し指でつまみ広げ・回転している状態
 * パッとパー（中指・薬指を開く）にすると解除される。
 */
function isStampGrabPose(landmarks: NormalizedLandmark[], wasActive: boolean): boolean {
	const pinchRatio = getPinchRatio(landmarks);
	const tightPinch = pinchRatio < (wasActive ? 0.52 : 0.42);
	if (tightPinch) return true;

	const middleExt = isFingerExtended(landmarks, 10, 12);
	const ringExt = isFingerExtended(landmarks, 14, 16);
	const indexExt = isFingerExtended(landmarks, 6, 8);

	// 中指・薬指が閉じていて人差し指が出ている＝親指＋人差し指のつまみ広げ/回転ポーズ
	return !middleExt && !ringExt && indexExt;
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
	const ny = Number.isFinite(lm.y) ? lm.y : 0.5;
	return {
		x: nx * renderedW + offsetX,
		y: ny * renderedH + offsetY,
	};
}

function findStampAtPoint(stamps: PlacedStampItem[], pt: Point2D): PlacedStampItem | null {
	for (let i = stamps.length - 1; i >= 0; i--) {
		const item = stamps[i];
		const dx = pt.x - item.x;
		const dy = pt.y - item.y;
		const rad = (-item.rotation * Math.PI) / 180;
		const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
		const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
		const halfW = ((item.width * Math.abs(item.scaleX)) / 2) * 1.2;
		const halfH = ((item.height * Math.abs(item.scaleY)) / 2) * 1.2;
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

function drawFloatingPill(ctx: CanvasRenderingContext2D, x: number, y: number, text: string) {
	ctx.font = "bold 12px sans-serif";
	const tw = ctx.measureText(text).width;
	ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
	ctx.beginPath();
	ctx.roundRect(x - tw / 2 - 10, y - 13, tw + 20, 26, 13);
	ctx.fill();
	ctx.fillStyle = "#ffffff";
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText(text, x, y);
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
		patch: Partial<Pick<PlacedStampItem, "x" | "y" | "scaleX" | "scaleY" | "rotation">>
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
	const [liveTransformInfo, setLiveTransformInfo] = useState<{
		scalePercent: number;
		rotationDeg: number;
	} | null>(null);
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
		setLiveTransformInfo(null);
	}, []);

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
							// --- 描画モード（人差し指1本で空中描画） ---
							stampSessionRef.current = null;
							setLiveTransformInfo(null);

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
							// --- スタンプモード（つまみ移動・つまみ広げ拡縮・指回転） ---
							if (isAirDrawingRef.current) {
								isAirDrawingRef.current = false;
								cfg.onStrokeEnd();
							}
							smoothPosRef.current = null;

							const prevSession = stampSessionRef.current;
							const wasActive = prevSession !== null;

							const handInfos = hands.map((raw, idx) => {
								const mapped = mappedHands[idx];
								const grabbing = isStampGrabPose(raw, wasActive);
								const pinchRatio = getPinchRatio(raw);
								const thumb = mapped[4];
								const index = mapped[8];
								const center: Point2D = {
									x: (thumb.x + index.x) / 2,
									y: (thumb.y + index.y) / 2,
								};
								return { raw, mapped, grabbing, pinchRatio, thumb, index, center };
							});

							const grabbingHands = handInfos.filter((h) => h.grabbing);

							if (cfg.showSkeleton) {
								for (const h of handInfos) {
									drawHandSkeleton(
										ctx,
										h.mapped,
										h.grabbing
											? "rgba(14, 165, 233, 0.8)"
											: "rgba(100, 116, 139, 0.48)",
										[4, 8]
									);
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

							if (grabbingHands.length >= 2) {
								// === 両手つまみ：広げて拡大・縮めて縮小・回して回転・移動 ===
								const p1 = grabbingHands[0].center;
								const p2 = grabbingHands[1].center;
								const rawDist = Math.max(24, distance2D(p1, p2));
								const rawMid: Point2D = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
								const rawAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x);

								let session = prevSession?.kind === "two-hand" ? prevSession : null;
								if (!session) {
									const target = resolveTargetStamp(rawMid);
									if (target) {
										cfg.onSelectStamp(target.id);
										cfg.onStampGestureStart();
										session = {
											kind: "two-hand",
											stampId: target.id,
											startDist: rawDist,
											smoothDist: rawDist,
											startMid: rawMid,
											smoothMid: rawMid,
											prevAngle: rawAngle,
											accumulatedRotRad: 0,
											smoothRotDeg: 0,
											initX: target.x,
											initY: target.y,
											initScaleX: target.scaleX,
											initScaleY: target.scaleY,
											initRotation: target.rotation,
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
									const angleDelta = shortestAngleDiffRad(rawAngle, session.prevAngle);
									session.prevAngle = rawAngle;
									session.accumulatedRotRad += angleDelta;
									const rawRotDeg = (session.accumulatedRotRad * 180) / Math.PI;
									session.smoothRotDeg =
										session.smoothRotDeg * alpha + rawRotDeg * (1 - alpha);

									const factor = session.smoothDist / session.startDist;
									const nextScaleX = clamp(session.initScaleX * factor, 0.25, 4);
									const nextScaleY = clamp(session.initScaleY * factor, 0.25, 4);
									const nextRotation = session.initRotation + session.smoothRotDeg;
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
										rotation: nextRotation,
									});

									const scalePercent = Math.round(nextScaleX * 100);
									const rotationDeg = Math.round(((nextRotation % 360) + 360) % 360);
									setLiveTransformInfo({ scalePercent, rotationDeg });
									setHandGesture((prev) =>
										prev === "stamp-two-hand" ? prev : "stamp-two-hand"
									);

									// 2点間の操作ラインとガイド描画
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

									drawFloatingPill(
										ctx,
										rawMid.x,
										rawMid.y - 22,
										`${scalePercent}% · ${rotationDeg}°`
									);
								}
							} else if (grabbingHands.length === 1) {
								// === 片手つまみ：移動 + 親指と人差し指を広げて拡大/閉じて縮小 + 指を回して回転 ===
								const h = grabbingHands[0];
								const spreadRatio = Math.max(PINCH_SPREAD_FLOOR, h.pinchRatio);
								const tipDistPx = distance2D(h.thumb, h.index);
								const tipAngle = Math.atan2(
									h.index.y - h.thumb.y,
									h.index.x - h.thumb.x
								);
								const palmAngle = Math.atan2(
									h.mapped[5].y - h.mapped[0].y,
									h.mapped[5].x - h.mapped[0].x
								);

								let session = prevSession?.kind === "one-hand" ? prevSession : null;
								if (!session) {
									const target = resolveTargetStamp(h.center);
									if (target) {
										cfg.onSelectStamp(target.id);
										cfg.onStampGestureStart();
										session = {
											kind: "one-hand",
											stampId: target.id,
											startCenter: h.center,
											smoothCenter: h.center,
											startSpreadRatio: spreadRatio,
											smoothSpreadRatio: spreadRatio,
											prevTipAngle: tipAngle,
											prevPalmAngle: palmAngle,
											accumulatedRotRad: 0,
											smoothRotDeg: 0,
											rotationEngaged: false,
											initX: target.x,
											initY: target.y,
											initScaleX: target.scaleX,
											initScaleY: target.scaleY,
											initRotation: target.rotation,
										};
										stampSessionRef.current = session;
									}
								}

								if (session) {
									session.smoothCenter = {
										x: session.smoothCenter.x * alpha + h.center.x * (1 - alpha),
										y: session.smoothCenter.y * alpha + h.center.y * (1 - alpha),
									};
									session.smoothSpreadRatio =
										session.smoothSpreadRatio * alpha + spreadRatio * (1 - alpha);

									// 指が離れているときは親指↔人差し指の回転、ぴったり閉じているときは手首→人差し指付け根の回転を途切れなく合成
									const tipDelta = shortestAngleDiffRad(tipAngle, session.prevTipAngle);
									const palmDelta = shortestAngleDiffRad(
										palmAngle,
										session.prevPalmAngle
									);
									session.prevTipAngle = tipAngle;
									session.prevPalmAngle = palmAngle;

									const rotStep = tipDistPx >= 26 ? tipDelta : palmDelta;
									session.accumulatedRotRad += rotStep;
									const rawRotDeg = (session.accumulatedRotRad * 180) / Math.PI;

									if (
										!session.rotationEngaged &&
										Math.abs(rawRotDeg) >= ONE_HAND_ROTATION_DEADZONE_DEG
									) {
										session.rotationEngaged = true;
									}
									const effectiveRawRotDeg = session.rotationEngaged ? rawRotDeg : 0;
									session.smoothRotDeg =
										session.smoothRotDeg * alpha + effectiveRawRotDeg * (1 - alpha);

									const scaleFactor =
										session.smoothSpreadRatio / session.startSpreadRatio;
									const nextScaleX = clamp(session.initScaleX * scaleFactor, 0.25, 4);
									const nextScaleY = clamp(session.initScaleY * scaleFactor, 0.25, 4);
									const nextRotation = session.initRotation + session.smoothRotDeg;
									const nextX = clamp(
										session.initX + (session.smoothCenter.x - session.startCenter.x),
										0,
										cfg.stageSize.width
									);
									const nextY = clamp(
										session.initY + (session.smoothCenter.y - session.startCenter.y),
										0,
										cfg.stageSize.height
									);

									cfg.onStampTransformLive(session.stampId, {
										x: nextX,
										y: nextY,
										scaleX: nextScaleX,
										scaleY: nextScaleY,
										rotation: nextRotation,
									});

									const scalePercent = Math.round(nextScaleX * 100);
									const rotationDeg = Math.round(((nextRotation % 360) + 360) % 360);
									setLiveTransformInfo({ scalePercent, rotationDeg });
									setHandGesture((prev) =>
										prev === "stamp-one-hand" ? prev : "stamp-one-hand"
									);

									// 親指↔人差し指の操作ガイド描画
									ctx.strokeStyle = "#10b981";
									ctx.lineWidth = 3;
									ctx.beginPath();
									ctx.moveTo(h.thumb.x, h.thumb.y);
									ctx.lineTo(h.index.x, h.index.y);
									ctx.stroke();

									for (const pt of [h.thumb, h.index]) {
										ctx.beginPath();
										ctx.arc(pt.x, pt.y, 9, 0, Math.PI * 2);
										ctx.fillStyle = "rgba(16, 185, 129, 0.3)";
										ctx.fill();
										ctx.lineWidth = 2.5;
										ctx.strokeStyle = "#10b981";
										ctx.stroke();
									}

									drawFloatingPill(
										ctx,
										h.center.x,
										Math.min(h.thumb.y, h.index.y) - 24,
										`${scalePercent}% · ${rotationDeg}°`
									);
								} else {
									setHandGesture((prev) => (prev === "hover" ? prev : "hover"));
								}
							} else {
								// === 待機中（パーで離した状態） ===
								stampSessionRef.current = null;
								setLiveTransformInfo(null);
								setHandGesture((prev) => (prev === "hover" ? prev : "hover"));

								for (const h of handInfos) {
									ctx.beginPath();
									ctx.arc(h.center.x, h.center.y, 12, 0, Math.PI * 2);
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
		liveTransformInfo,
		errorMessage,
		startCamera,
		stopCamera,
	};
}
