import { Camera, Crosshair, MoveUpRight, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { StampActions } from "@/components/StampActions";
import { Button } from "@/components/ui/button";
import {
	type Matrix3,
	type Vec3,
	cameraForward,
	project,
	rotationMatrix,
} from "@/shared/arMath";
import { useSoraStore } from "@/store/useSoraStore";

const DEFAULT_SIZE = 220;
const POP_MS = 800;
/** 動きの向きが取れるまで待つ時間。これを過ぎたら画面の中央に固定する */
const SENSOR_WAIT_MS = 1500;
/** 画面に出ている判定の余裕 (スタンプの半分の大きさ + これ) */
const EDGE_MARGIN = 24;

type SensorMode = "waiting" | "ok" | "none";

interface ArViewerInnerProps {
	image: string;
	message: string;
	/** iPhone で「動きと方向」の許可が得られたか */
	motionAllowed: boolean;
	onClose: () => void;
}

/** 勢いよく出て、少し行き過ぎてから落ち着く */
function easeOutBack(t: number): number {
	const c1 = 1.70158;
	const c3 = c1 + 1;
	return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
}

function ArViewerInner({ image, message, motionAllowed, onClose }: ArViewerInnerProps) {
	const boxRef = useRef<HTMLDivElement | null>(null);
	const videoRef = useRef<HTMLVideoElement | null>(null);
	const stickerRef = useRef<HTMLImageElement | null>(null);
	const arrowRef = useRef<HTMLDivElement | null>(null);

	const matrixRef = useRef<Matrix3 | null>(null);
	const anchorRef = useRef<Vec3 | null>(null);
	const sizeRef = useRef(DEFAULT_SIZE);
	const popStartRef = useRef(performance.now());
	const smoothRef = useRef<{ x: number; y: number } | null>(null);
	const lastRef = useRef({ x: 0, y: 0, size: DEFAULT_SIZE, rot: 0, pop: 0, visible: false });

	const [cameraError, setCameraError] = useState<string | null>(null);
	const [sensorMode, setSensorMode] = useState<SensorMode>("waiting");
	const [size, setSize] = useState(DEFAULT_SIZE);
	const [shot, setShot] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);
	const sensorModeRef = useRef<SensorMode>(sensorMode);
	sensorModeRef.current = sensorMode;

	// カメラ
	useEffect(() => {
		let cancelled = false;
		let stream: MediaStream | null = null;
		if (!navigator.mediaDevices?.getUserMedia) {
			setCameraError("カメラを使えません。HTTPSのページで開いてください");
			return;
		}
		navigator.mediaDevices
			.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
			.then((media) => {
				if (cancelled) {
					for (const track of media.getTracks()) track.stop();
					return;
				}
				stream = media;
				const video = videoRef.current;
				if (video) {
					video.srcObject = media;
					void video.play().catch(() => {});
				}
			})
			.catch(() => setCameraError("カメラを許可してください"));
		return () => {
			cancelled = true;
			if (stream) for (const track of stream.getTracks()) track.stop();
		};
	}, []);

	// 端末の向き。許可の結果に関わらず受け取り、届かなければ中央固定にする
	useEffect(() => {
		const onOrientation = (e: DeviceOrientationEvent) => {
			if (e.alpha === null || e.beta === null || e.gamma === null) return;
			const matrix = rotationMatrix(e.alpha, e.beta, e.gamma);
			matrixRef.current = matrix;
			if (!anchorRef.current) {
				// 最初に向けた方角に、スタンプを浮かべる
				anchorRef.current = cameraForward(matrix);
				popStartRef.current = performance.now();
				setSensorMode("ok");
			}
		};
		window.addEventListener("deviceorientation", onOrientation);
		const timer = window.setTimeout(() => {
			if (!anchorRef.current) setSensorMode("none");
		}, SENSOR_WAIT_MS);
		return () => {
			window.removeEventListener("deviceorientation", onOrientation);
			window.clearTimeout(timer);
		};
	}, []);

	// 毎フレーム、スタンプの位置を更新する (React の再描画は使わない)
	// biome-ignore lint/correctness/useExhaustiveDependencies: 値は ref から読む
	useEffect(() => {
		let frame = 0;
		const tick = (now: number) => {
			const box = boxRef.current;
			const sticker = stickerRef.current;
			const arrow = arrowRef.current;
			if (box && sticker && arrow) {
				const width = box.clientWidth;
				const height = box.clientHeight;
				const stickerSize = sizeRef.current;
				const matrix = matrixRef.current;
				const anchor = anchorRef.current;
				const mode = sensorModeRef.current;

				let x = width / 2;
				let y = height * 0.45;
				let visible = true;
				let arrowAngle: number | null = null;

				if (mode === "ok" && matrix && anchor) {
					const p = project(matrix, anchor, width, height);
					const margin = stickerSize / 2 + EDGE_MARGIN;
					visible = p.inFront && p.x > -margin && p.x < width + margin && p.y > -margin && p.y < height + margin;
					if (visible) {
						// 手ぶれで小刻みに揺れないよう、少しなめらかにする
						const prev = smoothRef.current ?? { x: p.x, y: p.y };
						x = prev.x + (p.x - prev.x) * 0.35;
						y = prev.y + (p.y - prev.y) * 0.35;
						smoothRef.current = { x, y };
					} else {
						smoothRef.current = null;
						arrowAngle = p.arrow;
					}
				}

				const pop = Math.min(1, (now - popStartRef.current) / POP_MS);
				const scale = easeOutBack(pop);
				const bob = Math.sin(now / 600) * 8;
				const rot = Math.sin(now / 900) * 3;
				sticker.style.width = `${stickerSize}px`;
				sticker.style.height = `${stickerSize}px`;
				sticker.style.opacity = visible ? "1" : "0";
				sticker.style.transform = `translate(${x - stickerSize / 2}px, ${y - stickerSize / 2 + bob}px) rotate(${rot}deg) scale(${scale})`;
				lastRef.current = { x, y: y + bob, size: stickerSize, rot, pop: scale, visible };

				if (arrowAngle !== null) {
					const radius = Math.min(width, height) / 2 - 56;
					const ax = width / 2 + Math.cos(arrowAngle) * radius;
					const ay = height / 2 + Math.sin(arrowAngle) * radius;
					arrow.style.display = "flex";
					arrow.style.transform = `translate(${ax - 28}px, ${ay - 28}px) rotate(${(arrowAngle * 180) / Math.PI}deg)`;
				} else {
					arrow.style.display = "none";
				}
			}
			frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	}, []);

	const changeSize = (next: number) => {
		sizeRef.current = next;
		setSize(next);
	};

	/** いま向いている方角に、スタンプを浮かべ直す */
	const reanchor = () => {
		popStartRef.current = performance.now();
		smoothRef.current = null;
		if (matrixRef.current) anchorRef.current = cameraForward(matrixRef.current);
	};

	/** カメラの映像とスタンプを重ねた写真にする */
	const capture = () => {
		const box = boxRef.current;
		const sticker = stickerRef.current;
		const last = lastRef.current;
		if (!box || !sticker || !last.visible) {
			setNotice("スタンプが画面に入ってから撮ってください");
			return;
		}
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const width = box.clientWidth;
		const height = box.clientHeight;
		const canvas = document.createElement("canvas");
		canvas.width = Math.round(width * dpr);
		canvas.height = Math.round(height * dpr);
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		ctx.fillStyle = "#000000";
		ctx.fillRect(0, 0, canvas.width, canvas.height);

		const video = videoRef.current;
		if (video && video.videoWidth > 0 && video.videoHeight > 0) {
			// object-cover と同じ切り取り方
			const scale = Math.max(canvas.width / video.videoWidth, canvas.height / video.videoHeight);
			const drawW = video.videoWidth * scale;
			const drawH = video.videoHeight * scale;
			ctx.drawImage(video, (canvas.width - drawW) / 2, (canvas.height - drawH) / 2, drawW, drawH);
		}

		const drawSize = last.size * last.pop * dpr;
		ctx.save();
		ctx.translate(last.x * dpr, last.y * dpr);
		ctx.rotate((last.rot * Math.PI) / 180);
		ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
		ctx.shadowBlur = 18 * dpr;
		ctx.shadowOffsetY = 10 * dpr;
		ctx.drawImage(sticker, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
		ctx.restore();

		setNotice(null);
		setShot(canvas.toDataURL("image/png"));
	};

	const hint =
		cameraError ??
		(sensorMode === "none"
			? motionAllowed
				? "この端末では向きを読み取れないので、画面の中央に表示します"
				: "「動きと方向」が許可されていないので、画面の中央に表示します"
			: sensorMode === "waiting"
				? "スマホの向きを読み取っています…"
				: null);

	return (
		<div
			ref={boxRef}
			className="fixed inset-0 z-[85] overflow-hidden bg-black"
			role="dialog"
			aria-modal="true"
			aria-label="カメラで見る"
		>
			<video
				ref={videoRef}
				playsInline
				muted
				className="absolute inset-0 h-full w-full object-cover"
			/>

			<img
				ref={stickerRef}
				src={image}
				alt="浮かんでいるスタンプ"
				draggable={false}
				className="pointer-events-none absolute left-0 top-0 origin-center select-none drop-shadow-[0_10px_18px_rgba(0,0,0,0.35)]"
				style={{ width: DEFAULT_SIZE, height: DEFAULT_SIZE, opacity: 0 }}
			/>

			<div
				ref={arrowRef}
				style={{ display: "none" }}
				className="pointer-events-none absolute left-0 top-0 h-14 w-14 items-center justify-center rounded-full bg-white/85 text-sky-600 shadow-md"
			>
				<MoveUpRight className="h-6 w-6 -rotate-45" />
			</div>

			<div className="absolute inset-x-0 top-0 flex items-start justify-between p-3 pt-[calc(12px+env(safe-area-inset-top))]">
				<Button
					size="icon"
					variant="outline"
					aria-label="カメラを閉じる"
					onClick={onClose}
					className="h-11 w-11 rounded-full bg-white/90 shadow-md"
				>
					<X className="h-5 w-5" />
				</Button>
				{hint && (
					<p className="ml-3 flex-1 rounded-xl bg-black/60 px-3 py-2 text-xs text-white">{hint}</p>
				)}
			</div>

			<div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 bg-gradient-to-t from-black/60 to-transparent px-4 pb-[calc(20px+env(safe-area-inset-bottom))] pt-10">
				{message && (
					<p className="max-w-full rounded-full bg-white/90 px-4 py-1.5 text-sm font-bold text-slate-900 shadow">
						{message}
					</p>
				)}
				{notice && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">{notice}</p>}
				<label className="flex w-full max-w-xs items-center gap-2 text-xs font-semibold text-white">
					大きさ
					<input
						type="range"
						min={100}
						max={420}
						value={size}
						onChange={(e) => changeSize(Number(e.target.value))}
						aria-label="スタンプの大きさ"
						className="flex-1 accent-sky-400"
					/>
				</label>
				<div className="flex w-full max-w-xs items-center justify-between">
					<Button
						variant="outline"
						onClick={reanchor}
						disabled={sensorMode !== "ok"}
						className="bg-white/90"
					>
						<Crosshair className="h-4 w-4" />
						ここに浮かべる
					</Button>
					<button
						type="button"
						onClick={capture}
						aria-label="写真を撮る"
						className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-white/25 transition active:scale-90 cursor-pointer"
					>
						<span className="h-11 w-11 rounded-full bg-white" />
					</button>
					<span className="w-[132px]" />
				</div>
			</div>

			{shot && (
				<div className="absolute inset-0 z-10 flex flex-col items-center gap-3 overflow-y-auto bg-slate-950/90 p-4 pt-[calc(16px+env(safe-area-inset-top))]">
					<p className="text-sm font-bold text-white">撮れました</p>
					<img src={shot} alt="撮った写真" className="max-h-[60dvh] rounded-xl" />
					<div className="w-full max-w-sm">
						<StampActions image={shot} />
					</div>
					<Button variant="outline" onClick={() => setShot(null)} className="w-full max-w-sm bg-white/90">
						<Camera className="h-4 w-4" />
						撮り直す
					</Button>
				</div>
			)}
		</div>
	);
}

/** スタンプをカメラ越しの景色に浮かべる。ストアの arStamp が入っている間だけ開く */
export function ArViewer() {
	const ar = useSoraStore((s) => s.arStamp);
	const setArStamp = useSoraStore((s) => s.setArStamp);
	if (!ar) return null;
	return (
		<ArViewerInner
			image={ar.image}
			message={ar.message}
			motionAllowed={ar.motion}
			onClose={() => setArStamp(null)}
		/>
	);
}
