import { type ReactNode, useRef, useState } from "react";

/** 閉じているときに見えている高さ (つまみ + ひと言ボタン) */
const PEEK_PX = 96;
/** この速さ(px/ms)を超えたら、位置に関係なく指の向きで開閉する */
const FLICK_SPEED = 0.5;
/** これ以下の動きは「タップ」として扱う */
const TAP_SLOP_PX = 6;

interface BottomSheetProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** 閉じているときだけ見える内容 */
	peek: ReactNode;
	/** true なら画面の大部分まで広げる。false はメニュー用に半分ほど */
	tall?: boolean;
	children: ReactNode;
}

interface Drag {
	startY: number;
	startOffset: number;
	lastY: number;
	lastTime: number;
	velocity: number;
	offset: number;
	moved: boolean;
}

/** iPhone のマップ風。つまみを上下にドラッグ（またはタップ）して開閉する */
export function BottomSheet({ open, onOpenChange, peek, tall = true, children }: BottomSheetProps) {
	const sheetRef = useRef<HTMLDivElement | null>(null);
	const dragRef = useRef<Drag | null>(null);
	/** ドラッグ中だけ、開いた位置からのズレ(px)が入る */
	const [offset, setOffset] = useState<number | null>(null);

	const closedOffset = () => {
		const sheet = sheetRef.current;
		if (!sheet) return 0;
		const safeBottom = Number.parseFloat(getComputedStyle(sheet).paddingBottom) || 0;
		return Math.max(0, sheet.offsetHeight - PEEK_PX - safeBottom);
	};

	const handleDown = (e: React.PointerEvent<HTMLDivElement>) => {
		e.currentTarget.setPointerCapture(e.pointerId);
		const startOffset = open ? 0 : closedOffset();
		dragRef.current = {
			startY: e.clientY,
			startOffset,
			lastY: e.clientY,
			lastTime: e.timeStamp,
			velocity: 0,
			offset: startOffset,
			moved: false,
		};
	};

	const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
		const drag = dragRef.current;
		if (!drag) return;
		const dy = e.clientY - drag.startY;
		if (Math.abs(dy) > TAP_SLOP_PX) drag.moved = true;
		if (!drag.moved) return;
		const elapsed = Math.max(1, e.timeStamp - drag.lastTime);
		drag.velocity = (e.clientY - drag.lastY) / elapsed;
		drag.lastY = e.clientY;
		drag.lastTime = e.timeStamp;
		drag.offset = Math.min(Math.max(drag.startOffset + dy, 0), closedOffset());
		setOffset(drag.offset);
	};

	const handleUp = () => {
		const drag = dragRef.current;
		dragRef.current = null;
		if (!drag) return;
		setOffset(null);
		if (!drag.moved) {
			onOpenChange(!open);
		} else if (Math.abs(drag.velocity) > FLICK_SPEED) {
			onOpenChange(drag.velocity < 0);
		} else {
			onOpenChange(drag.offset < closedOffset() / 2);
		}
	};

	const dragging = offset !== null;
	const transform = dragging
		? `translateY(${offset}px)`
		: open
			? "translateY(0)"
			: `translateY(calc(100% - ${PEEK_PX}px - env(safe-area-inset-bottom)))`;

	return (
		<>
			{(open || dragging) && (
				<button
					type="button"
					aria-label="メニューを閉じる"
					onClick={() => onOpenChange(false)}
					className="fixed inset-0 z-30 bg-slate-950/25"
				/>
			)}
			<div
				ref={sheetRef}
				className={`fixed inset-x-0 bottom-0 z-40 mx-auto flex ${tall ? "h-[90dvh]" : "h-[45dvh]"} max-w-xl flex-col rounded-t-3xl border border-b-0 border-slate-200 bg-slate-50 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgba(15,23,42,0.18)] ${
					dragging ? "" : "transition-[transform,height] duration-300 ease-out"
				}`}
				style={{ transform }}
			>
				<div
					onPointerDown={handleDown}
					onPointerMove={handleMove}
					onPointerUp={handleUp}
					onPointerCancel={handleUp}
					role="button"
					tabIndex={0}
					aria-label={open ? "メニューを閉じる" : "メニューを開く"}
					onKeyDown={(e) => {
						if (e.key === "Enter" || e.key === " ") onOpenChange(!open);
					}}
					className="flex h-8 shrink-0 cursor-grab touch-none items-center justify-center"
				>
					<span className="h-1.5 w-10 rounded-full bg-slate-300" />
				</div>

				{!open && !dragging && <div className="px-3">{peek}</div>}

				{/* 閉じている間も描きかけが消えないよう、隠すだけにする */}
				<div
					className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${
						open || dragging ? "" : "invisible"
					}`}
				>
					{children}
				</div>
			</div>
		</>
	);
}
