import { FilesetResolver, HandLandmarker, type NormalizedLandmark } from "@mediapipe/tasks-vision";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BrushTool } from "@/types/sora";

export type CameraStatus = "idle" | "loading" | "active" | "error";
export type HandGesture = "none" | "hover" | "drawing";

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

function distance2D(a: NormalizedLandmark, b: NormalizedLandmark): number {
	return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * 人差し指だけが伸びていて中指が曲がっていれば「空中描画」ポーズと判定する。
 * 手首(0)からの距離比で判定するため、手が多少傾いていても安定する。
 */
function detectIndexDrawGesture(landmarks: NormalizedLandmark[]): HandGesture {
	const wrist = landmarks[0];
	const indexPip = landmarks[6];
	const indexTip = landmarks[8];
	const middlePip = landmarks[10];
	const middleTip = landmarks[12];
	const ringPip = landmarks[14];
	const ringTip = landmarks[16];

	const indexExtended = distance2D(wrist, indexTip) > distance2D(wrist, indexPip) * 1.12;
	const middleExtended = distance2D(wrist, middleTip) > distance2D(wrist, middlePip) * 1.12;
	const ringExtended = distance2D(wrist, ringTip) > distance2D(wrist, ringPip) * 1.12;

	if (indexExtended && !middleExtended && !ringExtended) {
		return "drawing";
	}
	return "hover";
}

function mapLandmarkToStage(
	lm: NormalizedLandmark,
	stageW: number,
	stageH: number,
	videoW: number,
	videoH: number,
	mirror: boolean
): { x: number; y: number } {
	const coverScale = Math.max(stageW / videoW, stageH / videoH);
	const renderedW = videoW * coverScale;
	const renderedH = videoH * coverScale;
	const offsetX = (stageW - renderedW) / 2;
	const offsetY = (stageH - renderedH) / 2;
	const nx = mirror ? 1 - lm.x : lm.x;
	return {
		x: nx * renderedW + offsetX,
		y: lm.y * renderedH + offsetY,
	};
}

interface UseHandTrackerOptions {
	videoRef: React.RefObject<HTMLVideoElement | null>;
	overlayCanvasRef: React.RefObject<HTMLCanvasElement | null>;
	stageSize: { width: number; height: number };
	mirror: boolean;
	showSkeleton: boolean;
	smoothing: number;
	tool: BrushTool;
	color: string;
	strokeWidth: number;
	onStrokeStart: (x: number, y: number) => void;
	onStrokeMove: (x: number, y: number) => void;
	onStrokeEnd: () => void;
}

export function useHandTracker({
	videoRef,
	overlayCanvasRef,
	stageSize,
	mirror,
	showSkeleton,
	smoothing,
	tool,
	color,
	strokeWidth,
	onStrokeStart,
	onStrokeMove,
	onStrokeEnd,
}: UseHandTrackerOptions) {
	const [cameraStatus, setCameraStatus] = useState<CameraStatus>("idle");
	const [handGesture, setHandGesture] = useState<HandGesture>("none");
	const [errorMessage, setErrorMessage] = useState<string | null>(null);

	const landmarkerRef = useRef<HandLandmarker | null>(null);
	const streamRef = useRef<MediaStream | null>(null);
	const rafRef = useRef<number | null>(null);
	const lastVideoTimeRef = useRef<number>(-1);

	const isAirDrawingRef = useRef(false);
	const smoothPosRef = useRef<{ x: number; y: number } | null>(null);
	const missedFramesRef = useRef(0);

	// 最新のpropsを推論ループから参照するためのref
	const configRef = useRef({
		stageSize,
		mirror,
		showSkeleton,
		smoothing,
		tool,
		color,
		strokeWidth,
		onStrokeStart,
		onStrokeMove,
		onStrokeEnd,
	});
	configRef.current = {
		stageSize,
		mirror,
		showSkeleton,
		smoothing,
		tool,
		color,
		strokeWidth,
		onStrokeStart,
		onStrokeMove,
		onStrokeEnd,
	};

	const clearOverlay = useCallback(() => {
		const canvas = overlayCanvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		ctx?.clearRect(0, 0, canvas.width, canvas.height);
	}, [overlayCanvasRef]);

	const finishAirStroke = useCallback(() => {
		if (isAirDrawingRef.current) {
			isAirDrawingRef.current = false;
			configRef.current.onStrokeEnd();
		}
		smoothPosRef.current = null;
	}, []);

	const stopCamera = useCallback(() => {
		if (rafRef.current !== null) {
			cancelAnimationFrame(rafRef.current);
			rafRef.current = null;
		}
		finishAirStroke();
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
	}, [clearOverlay, finishAirStroke, videoRef]);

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
					const landmarks = result.landmarks?.[0];

					if (landmarks && landmarks.length >= 21) {
						missedFramesRef.current = 0;
						const mapped = landmarks.map((lm) =>
							mapLandmarkToStage(
								lm,
								cfg.stageSize.width,
								cfg.stageSize.height,
								video.videoWidth,
								video.videoHeight,
								cfg.mirror
							)
						);

						const gesture = detectIndexDrawGesture(landmarks);
						setHandGesture((prev) => (prev === gesture ? prev : gesture));

						// 人差し指先端 (index 8) の座標スムージング
						const rawTip = mapped[8];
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

						// 手の骨格ガイド描画
						if (cfg.showSkeleton) {
							ctx.strokeStyle =
								gesture === "drawing" ? "rgba(14, 165, 233, 0.75)" : "rgba(100, 116, 139, 0.55)";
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
								ctx.beginPath();
								ctx.arc(p.x, p.y, i === 8 ? 5 : 2.5, 0, Math.PI * 2);
								ctx.fillStyle = i === 8 ? "#0ea5e9" : "rgba(255, 255, 255, 0.9)";
								ctx.fill();
							}
						}

						// 人差し指カーソルリング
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
						missedFramesRef.current += 1;
						if (missedFramesRef.current > 4) {
							finishAirStroke();
							setHandGesture((prev) => (prev === "none" ? prev : "none"));
						}
					}

					ctx.restore();
				}
			}
		}

		rafRef.current = requestAnimationFrame(runLoop);
	}, [finishAirStroke, overlayCanvasRef, videoRef]);

	const startCamera = useCallback(async () => {
		if (!navigator.mediaDevices?.getUserMedia) {
			setCameraStatus("error");
			setErrorMessage("このブラウザはカメラアクセスに対応していません。タッチ・マウスで描画できます。");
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
					: "カメラまたは手認識モデルの起動に失敗しました。タッチ・マウスでの描画は引き続き利用できます。";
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
		errorMessage,
		startCamera,
		stopCamera,
	};
}
