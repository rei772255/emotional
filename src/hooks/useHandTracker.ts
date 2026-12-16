import { FilesetResolver, HandLandmarker, type NormalizedLandmark } from "@mediapipe/tasks-vision";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BrushTool, PlacedStampItem, StudioMode } from "@/types/sora";

export type CameraStatus = "idle" | "loading" | "active" | "error";
export type HandGesture = "none" | "hover" | "drawing" | "stamp-active";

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

// 前後距離（手のひらサイズ比）の微小ブレ抑制デッドゾーンと感度指数
const DEPTH_SCALE_DEADZONE = 0.04;
const DEPTH_SCALE_SENSITIVITY = 1.35;
// 回転の微小ブレ抑制デッドゾーン（度）
const ROTATION_DEADZONE_DEG = 5;

interface Point2D {
	x: number;
	y: number;
}

interface StampGestureSession {
	stampId: string;
	startCenter: Point2D;
	smoothCenter: Point2D;
	startPalmSize: number;
	smoothPalmSize: number;
	scaleEngaged: boolean;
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

/**
 * 親指先(4)と人差し指先(8)のつまみ（ピンチ）判定
 */
function isPinching(landmarks: NormalizedLandmark[], wasPinching: boolean): boolean {
	const handScale = distance2D(landmarks[0], landmarks[9]) || 0.1;
	const pinchRatio = distance2D(landmarks[4], landmarks[8]) / handScale;
	const threshold = wasPinching ? 0.56 : 0.42;
	return pinchRatio < threshold;
}

/**
 * 画面（カメラ）と手の距離を測るための手のひら剛体サイズ（等尺ピクセル座標の3辺合計）。
 * 回転や指の開閉に影響されず、画面に近づくほど大きく、遠くなるほど小さくなる。
 */
function measurePalmSizePx(mapped: Point2D[]): number {
	const d05 = distance2D(mapped[0], mapped[5]);
	const d017 = distance2D(mapped[0], mapped[17]);
	const d517 = distance2D(mapped[5], mapped[17]);
	return Math.max(24, d05 + d017 + d517);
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
				numHands: 1,
				minHandDetectionConfidence: 0.55,
				minHandPresenceConfidence: 0.55,
				minTrackingConfidence: 0.5,
			});
		} catch {
			landmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
				baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
				runningMode: "VIDEO",
				numHands: 1,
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
					const primaryRaw = result.landmarks?.[0];

					if (primaryRaw && primaryRaw.length >= 21) {
						missedFramesRef.current = 0;
						const primaryMapped = primaryRaw.map((lm) =>
							mapLandmarkToStage(
								lm,
								cfg.stageSize.width,
								cfg.stageSize.height,
								video.videoWidth,
								video.videoHeight,
								cfg.mirror
							)
						);

						const alpha = cfg.smoothing;

						if (cfg.mode === "draw") {
							// --- 描画モード（人差し指1本で空中描画） ---
							stampSessionRef.current = null;
							setLiveTransformInfo(null);

							const gesture = detectIndexDrawGesture(primaryRaw);
							setHandGesture((prev) => (prev === gesture ? prev : gesture));

							const rawTip = primaryMapped[8];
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
							// --- スタンプモード（つまんで移動 / 画面との距離で拡大縮小 / 指を回して回転） ---
							if (isAirDrawingRef.current) {
								isAirDrawingRef.current = false;
								cfg.onStrokeEnd();
							}
							smoothPosRef.current = null;

							const prevSession = stampSessionRef.current;
							const pinching = isPinching(primaryRaw, prevSession !== null);

							const thumb = primaryMapped[4];
							const index = primaryMapped[8];
							const pinchCenter: Point2D = {
								x: (thumb.x + index.x) / 2,
								y: (thumb.y + index.y) / 2,
							};

							if (cfg.showSkeleton) {
								drawHandSkeleton(
									ctx,
									primaryMapped,
									pinching ? "rgba(16, 185, 129, 0.8)" : "rgba(100, 116, 139, 0.5)",
									[4, 8]
								);
							}

							if (pinching) {
								const palmSize = measurePalmSizePx(primaryMapped);
								const palmAngle = Math.atan2(
									primaryMapped[9].y - primaryMapped[0].y,
									primaryMapped[9].x - primaryMapped[0].x
								);

								let session = prevSession;
								if (!session) {
									const hit = findStampAtPoint(cfg.placedStamps, pinchCenter);
									const target =
										hit ??
										(cfg.selectedStampId
											? cfg.placedStamps.find((s) => s.id === cfg.selectedStampId) ?? null
											: null) ??
										cfg.placedStamps[cfg.placedStamps.length - 1] ??
										null;

									if (target) {
										cfg.onSelectStamp(target.id);
										cfg.onStampGestureStart();
										session = {
											stampId: target.id,
											startCenter: pinchCenter,
											smoothCenter: pinchCenter,
											startPalmSize: palmSize,
											smoothPalmSize: palmSize,
											scaleEngaged: false,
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
									// 位置スムージング
									session.smoothCenter = {
										x: session.smoothCenter.x * alpha + pinchCenter.x * (1 - alpha),
										y: session.smoothCenter.y * alpha + pinchCenter.y * (1 - alpha),
									};

									// 画面と手の距離（手のひらサイズに反比例：近づく=サイズ大=縮小、遠くなる=サイズ小=拡大）
									session.smoothPalmSize =
										session.smoothPalmSize * alpha + palmSize * (1 - alpha);
									const rawDepthRatio = session.startPalmSize / session.smoothPalmSize;
									if (
										!session.scaleEngaged &&
										Math.abs(rawDepthRatio - 1) >= DEPTH_SCALE_DEADZONE
									) {
										session.scaleEngaged = true;
									}
									const scaleFactor = session.scaleEngaged
										? Math.pow(rawDepthRatio, DEPTH_SCALE_SENSITIVITY)
										: 1;

									// 指（手首）回転
									const angleDelta = shortestAngleDiffRad(
										palmAngle,
										session.prevPalmAngle
									);
									session.prevPalmAngle = palmAngle;
									session.accumulatedRotRad += angleDelta;
									const rawRotDeg = (session.accumulatedRotRad * 180) / Math.PI;
									if (
										!session.rotationEngaged &&
										Math.abs(rawRotDeg) >= ROTATION_DEADZONE_DEG
									) {
										session.rotationEngaged = true;
									}
									const effectiveRawRotDeg = session.rotationEngaged ? rawRotDeg : 0;
									session.smoothRotDeg =
										session.smoothRotDeg * alpha + effectiveRawRotDeg * (1 - alpha);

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
										prev === "stamp-active" ? prev : "stamp-active"
									);

									// つまみリング＆倍率・角度ピル描画
									ctx.beginPath();
									ctx.arc(pinchCenter.x, pinchCenter.y, 14, 0, Math.PI * 2);
									ctx.fillStyle = "rgba(16, 185, 129, 0.28)";
									ctx.fill();
									ctx.lineWidth = 3;
									ctx.strokeStyle = "#10b981";
									ctx.stroke();

									drawFloatingPill(
										ctx,
										pinchCenter.x,
										pinchCenter.y - 28,
										`${scalePercent}% · ${rotationDeg}°`
									);
								} else {
									setHandGesture((prev) => (prev === "hover" ? prev : "hover"));
								}
							} else {
								// 指を開いて待機／操作終了
								stampSessionRef.current = null;
								setLiveTransformInfo(null);
								setHandGesture((prev) => (prev === "hover" ? prev : "hover"));

								ctx.beginPath();
								ctx.arc(pinchCenter.x, pinchCenter.y, 12, 0, Math.PI * 2);
								ctx.lineWidth = 2;
								ctx.setLineDash([4, 4]);
								ctx.strokeStyle = "#0ea5e9";
								ctx.stroke();
								ctx.setLineDash([]);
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
