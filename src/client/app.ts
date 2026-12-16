(() => {
	"use strict";

	interface PlacedStamp {
		id: number;
		src: string;
		xRatio: number;
		yRatio: number;
		scale: number;
		angle: number;
		el: HTMLDivElement;
	}

	type TabId = "preset" | "custom";

	interface Point {
		x: number;
		y: number;
	}

	interface FrameRect {
		width: number;
		height: number;
		left: number;
		top: number;
	}

	type Interaction =
		| {
				mode: "pinch";
				item: PlacedStamp;
				startDist: number;
				startAngleRad: number;
				initScale: number;
				initAngle: number;
		  }
		| {
				mode: "handle-transform";
				pointerId: number;
				item: PlacedStamp;
				cx: number;
				cy: number;
				startDist: number;
				startAngleRad: number;
				initScale: number;
				initAngle: number;
		  }
		| {
				mode: "drag-stamp";
				pointerId: number;
				item: PlacedStamp;
				startX: number;
				startY: number;
				initXRatio: number;
				initYRatio: number;
		  }
		| {
				mode: "delete-handle";
				pointerId: number;
				targetId: number;
				startX: number;
				startY: number;
				moved: boolean;
		  }
		| {
				mode: "tap-empty";
				pointerId: number;
				startX: number;
				startY: number;
				moved: boolean;
		  }
		| {
				mode: "ignore";
		  };

	function getRequiredElement<T extends HTMLElement>(id: string): T {
		const el = document.getElementById(id);
		if (!el) {
			throw new Error(`Required element not found: #${id}`);
		}
		return el as T;
	}

	// --- 定数 ---
	const BASE_SIZE_RATIO = 0.24;
	const MIN_SCALE = 0.3;
	const MAX_SCALE = 3.0;
	const TAP_MOVE_THRESHOLD = 10;

	// --- DOM ---
	const frameEl = getRequiredElement<HTMLDivElement>("frame");
	const emptyHintEl = getRequiredElement<HTMLParagraphElement>("empty-hint");
	const tabPresetBtn = getRequiredElement<HTMLButtonElement>("tab-preset");
	const tabCustomBtn = getRequiredElement<HTMLButtonElement>("tab-custom");
	const panelPresetEl = getRequiredElement<HTMLDivElement>("panel-preset");
	const panelCustomEl = getRequiredElement<HTMLDivElement>("panel-custom");

	const drawModalEl = getRequiredElement<HTMLDivElement>("draw-modal");
	const closeDrawBtn = getRequiredElement<HTMLButtonElement>("close-draw-btn");
	const drawCanvas = getRequiredElement<HTMLCanvasElement>("draw-canvas");
	const createStampBtn = getRequiredElement<HTMLButtonElement>("create-stamp-btn");

	// --- アプリ状態 ---
	const customStamps: StampDefinition[] = [];
	let activeStampId: string | null = PRESET_STAMPS[0]?.id ?? null;
	const placedStamps: PlacedStamp[] = [];
	let selectedPlacedId: number | null = null;
	let nextPlacedId = 1;
	let nextCustomId = 1;

	// ポインタ管理（枠内の単指操作 & 2本指ピンチ・回転）
	const activePointers = new Map<number, Point>();
	let interaction: Interaction | null = null;

	// --- ユーティリティ ---
	function clamp(val: number, min: number, max: number): number {
		return Math.min(max, Math.max(min, val));
	}

	function normalizeAngle(deg: number): number {
		let a = ((((deg + 180) % 360) + 360) % 360) - 180;
		if (a === -180) a = 180;
		return a;
	}

	function getFrameSize(): FrameRect {
		const rect = frameEl.getBoundingClientRect();
		return { width: rect.width, height: rect.height, left: rect.left, top: rect.top };
	}

	function getSelectedPlaced(): PlacedStamp | null {
		return placedStamps.find((s) => s.id === selectedPlacedId) ?? null;
	}

	function getActiveStamp(): StampDefinition | null {
		return (
			customStamps.find((s) => s.id === activeStampId) ??
			PRESET_STAMPS.find((s) => s.id === activeStampId) ??
			PRESET_STAMPS[0] ??
			null
		);
	}

	// --- タブ切り替え ---
	function setActiveTab(tab: TabId): void {
		const isPreset = tab === "preset";

		tabPresetBtn.classList.toggle("active", isPreset);
		tabPresetBtn.setAttribute("aria-selected", String(isPreset));
		panelPresetEl.hidden = !isPreset;

		tabCustomBtn.classList.toggle("active", !isPreset);
		tabCustomBtn.setAttribute("aria-selected", String(!isPreset));
		panelCustomEl.hidden = isPreset;
	}

	tabPresetBtn.addEventListener("click", () => setActiveTab("preset"));
	tabCustomBtn.addEventListener("click", () => setActiveTab("custom"));

	// --- スタンプ一覧の描画 ---
	function createStampButton(stamp: StampDefinition): HTMLButtonElement {
		const btn = document.createElement("button");
		btn.type = "button";
		btn.className = "stamp-item" + (stamp.id === activeStampId ? " active" : "");
		btn.setAttribute("aria-pressed", String(stamp.id === activeStampId));
		btn.setAttribute("aria-label", stamp.name);

		const img = document.createElement("img");
		img.src = stamp.src;
		img.alt = stamp.name;
		img.loading = "lazy";
		img.decoding = "async";
		btn.appendChild(img);

		btn.addEventListener("click", () => {
			if (activeStampId === stamp.id) {
				placeStampAt(0.5, 0.5);
			} else {
				activeStampId = stamp.id;
				renderStampLists();
			}
		});

		return btn;
	}

	function createDrawTile(): HTMLButtonElement {
		const btn = document.createElement("button");
		btn.type = "button";
		btn.className = "draw-tile";
		btn.setAttribute("aria-label", "手書きスタンプを描く");
		btn.innerHTML = `
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zm17.71-10.21a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" fill="currentColor"/>
			</svg>
			<span>描く</span>
		`;
		btn.addEventListener("click", openDrawModal);
		return btn;
	}

	function renderStampLists(): void {
		panelPresetEl.innerHTML = "";
		for (const stamp of PRESET_STAMPS) {
			panelPresetEl.appendChild(createStampButton(stamp));
		}

		panelCustomEl.innerHTML = "";
		panelCustomEl.appendChild(createDrawTile());
		for (const stamp of customStamps) {
			panelCustomEl.appendChild(createStampButton(stamp));
		}
	}

	// --- 貼られたスタンプのDOM同期 ---
	function updatePlacedElement(item: PlacedStamp): void {
		const el = item.el;
		const { width, height } = getFrameSize();
		const sizePx = Math.min(width, height) * BASE_SIZE_RATIO * item.scale;
		const cx = item.xRatio * width;
		const cy = item.yRatio * height;

		el.style.width = `${sizePx}px`;
		el.style.height = `${sizePx}px`;
		el.style.transform = `translate(${cx - sizePx / 2}px, ${cy - sizePx / 2}px) rotate(${item.angle}deg)`;
		el.classList.toggle("selected", item.id === selectedPlacedId);
	}

	function updateAllPlacedElements(): void {
		for (const item of placedStamps) {
			updatePlacedElement(item);
		}
	}

	function selectPlaced(id: number): void {
		selectedPlacedId = id;
		updateAllPlacedElements();
	}

	function deletePlaced(id: number): void {
		const idx = placedStamps.findIndex((s) => s.id === id);
		if (idx === -1) return;
		const [removed] = placedStamps.splice(idx, 1);
		removed.el.remove();
		if (selectedPlacedId === id) {
			selectedPlacedId = null;
		}
		if (placedStamps.length === 0) {
			emptyHintEl.hidden = false;
		}
	}

	function placeStampAt(xRatio: number, yRatio: number): void {
		const stamp = getActiveStamp();
		if (!stamp) return;

		const el = document.createElement("div");
		el.className = "placed-stamp";
		el.dataset.placedId = String(nextPlacedId);

		const img = document.createElement("img");
		img.src = stamp.src;
		img.alt = stamp.name;
		el.appendChild(img);

		const deleteBtn = document.createElement("div");
		deleteBtn.className = "delete-handle";
		deleteBtn.dataset.role = "delete-handle";
		deleteBtn.setAttribute("role", "button");
		deleteBtn.setAttribute("aria-label", "スタンプを削除");
		deleteBtn.textContent = "×";
		el.appendChild(deleteBtn);

		const handle = document.createElement("div");
		handle.className = "transform-handle";
		handle.dataset.role = "transform-handle";
		handle.innerHTML = `
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M12 5V2L8 6l4 4V7c2.76 0 5 2.24 5 5 0 1.01-.3 1.94-.81 2.73l1.46 1.46A6.93 6.93 0 0 0 19 12c0-3.87-3.13-7-7-7zm0 12c-2.76 0-5-2.24-5-5 0-1.01.3-1.94.81-2.73L6.35 7.81A6.93 6.93 0 0 0 5 12c0 3.87 3.13 7 7 7v3l4-4-4-4v3z" fill="currentColor"/>
			</svg>
		`;
		el.appendChild(handle);

		const item: PlacedStamp = {
			id: nextPlacedId++,
			src: stamp.src,
			xRatio: clamp(xRatio, 0, 1),
			yRatio: clamp(yRatio, 0, 1),
			scale: 1,
			angle: 0,
			el,
		};

		placedStamps.push(item);
		frameEl.appendChild(el);
		emptyHintEl.hidden = true;

		selectPlaced(item.id);
	}

	// --- 枠内のポインタ＆マルチタッチ操作 ---
	function startPinch(): void {
		const sel = getSelectedPlaced();
		if (!sel || activePointers.size < 2) return;
		const pts = Array.from(activePointers.values());
		const dx = pts[1].x - pts[0].x;
		const dy = pts[1].y - pts[0].y;
		interaction = {
			mode: "pinch",
			item: sel,
			startDist: Math.hypot(dx, dy) || 1,
			startAngleRad: Math.atan2(dy, dx),
			initScale: sel.scale,
			initAngle: sel.angle,
		};
	}

	frameEl.addEventListener("pointerdown", (e: PointerEvent) => {
		if (e.button !== 0 && e.pointerType === "mouse") return;
		e.preventDefault();
		frameEl.setPointerCapture(e.pointerId);
		activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

		if (activePointers.size === 2) {
			if (getSelectedPlaced()) {
				startPinch();
			} else {
				interaction = { mode: "ignore" };
			}
			return;
		}
		if (activePointers.size > 2) {
			return;
		}

		const targetEl = e.target instanceof Element ? e.target : null;

		const deleteEl = targetEl?.closest("[data-role='delete-handle']");
		if (deleteEl) {
			const placedEl = deleteEl.closest<HTMLDivElement>(".placed-stamp");
			if (placedEl?.dataset.placedId) {
				const id = Number(placedEl.dataset.placedId);
				interaction = {
					mode: "delete-handle",
					pointerId: e.pointerId,
					targetId: id,
					startX: e.clientX,
					startY: e.clientY,
					moved: false,
				};
				return;
			}
		}

		const handleEl = targetEl?.closest("[data-role='transform-handle']");
		if (handleEl) {
			const placedEl = handleEl.closest<HTMLDivElement>(".placed-stamp");
			if (placedEl?.dataset.placedId) {
				const id = Number(placedEl.dataset.placedId);
				const item = placedStamps.find((s) => s.id === id);
				if (item) {
					selectPlaced(item.id);
					const rect = getFrameSize();
					const cx = rect.left + item.xRatio * rect.width;
					const cy = rect.top + item.yRatio * rect.height;
					const dx = e.clientX - cx;
					const dy = e.clientY - cy;
					interaction = {
						mode: "handle-transform",
						pointerId: e.pointerId,
						item,
						cx,
						cy,
						startDist: Math.hypot(dx, dy) || 1,
						startAngleRad: Math.atan2(dy, dx),
						initScale: item.scale,
						initAngle: item.angle,
					};
					return;
				}
			}
		}

		const placedEl = targetEl?.closest<HTMLDivElement>(".placed-stamp");
		if (placedEl?.dataset.placedId) {
			const id = Number(placedEl.dataset.placedId);
			const item = placedStamps.find((s) => s.id === id);
			if (item) {
				selectPlaced(item.id);
				interaction = {
					mode: "drag-stamp",
					pointerId: e.pointerId,
					item,
					startX: e.clientX,
					startY: e.clientY,
					initXRatio: item.xRatio,
					initYRatio: item.yRatio,
				};
				return;
			}
		}

		interaction = {
			mode: "tap-empty",
			pointerId: e.pointerId,
			startX: e.clientX,
			startY: e.clientY,
			moved: false,
		};
	});

	frameEl.addEventListener("pointermove", (e: PointerEvent) => {
		if (!activePointers.has(e.pointerId)) return;
		activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

		if (!interaction) return;

		if (interaction.mode === "pinch" && activePointers.size >= 2) {
			const pts = Array.from(activePointers.values());
			const dx = pts[1].x - pts[0].x;
			const dy = pts[1].y - pts[0].y;
			const dist = Math.hypot(dx, dy) || 1;
			const angleRad = Math.atan2(dy, dx);

			const scaleFactor = dist / interaction.startDist;
			const angleDiffDeg = ((angleRad - interaction.startAngleRad) * 180) / Math.PI;

			interaction.item.scale = clamp(interaction.initScale * scaleFactor, MIN_SCALE, MAX_SCALE);
			interaction.item.angle = normalizeAngle(interaction.initAngle + angleDiffDeg);

			updatePlacedElement(interaction.item);
			return;
		}

		if (interaction.mode === "handle-transform" && interaction.pointerId === e.pointerId) {
			const dx = e.clientX - interaction.cx;
			const dy = e.clientY - interaction.cy;
			const dist = Math.hypot(dx, dy) || 1;
			const angleRad = Math.atan2(dy, dx);

			const scaleFactor = dist / interaction.startDist;
			const angleDiffDeg = ((angleRad - interaction.startAngleRad) * 180) / Math.PI;

			interaction.item.scale = clamp(interaction.initScale * scaleFactor, MIN_SCALE, MAX_SCALE);
			interaction.item.angle = normalizeAngle(interaction.initAngle + angleDiffDeg);

			updatePlacedElement(interaction.item);
			return;
		}

		if (interaction.mode === "drag-stamp" && interaction.pointerId === e.pointerId) {
			const rect = getFrameSize();
			const dx = e.clientX - interaction.startX;
			const dy = e.clientY - interaction.startY;
			interaction.item.xRatio = clamp(interaction.initXRatio + dx / rect.width, 0, 1);
			interaction.item.yRatio = clamp(interaction.initYRatio + dy / rect.height, 0, 1);
			updatePlacedElement(interaction.item);
			return;
		}

		if (
			(interaction.mode === "tap-empty" || interaction.mode === "delete-handle") &&
			interaction.pointerId === e.pointerId
		) {
			const dist = Math.hypot(e.clientX - interaction.startX, e.clientY - interaction.startY);
			if (dist > TAP_MOVE_THRESHOLD) {
				interaction.moved = true;
			}
		}
	});

	function handlePointerEnd(e: PointerEvent): void {
		if (!activePointers.has(e.pointerId)) return;
		activePointers.delete(e.pointerId);

		if (
			e.type === "pointerup" &&
			interaction &&
			(interaction.mode === "delete-handle" || interaction.mode === "tap-empty") &&
			interaction.pointerId === e.pointerId &&
			!interaction.moved &&
			activePointers.size === 0
		) {
			if (interaction.mode === "delete-handle") {
				deletePlaced(interaction.targetId);
			} else {
				const rect = getFrameSize();
				const xRatio = (e.clientX - rect.left) / rect.width;
				const yRatio = (e.clientY - rect.top) / rect.height;
				placeStampAt(xRatio, yRatio);
			}
		}

		if (activePointers.size === 0) {
			interaction = null;
		} else if (interaction && interaction.mode === "pinch" && activePointers.size < 2) {
			interaction = { mode: "ignore" };
		}
	}

	frameEl.addEventListener("pointerup", handlePointerEnd);
	frameEl.addEventListener("pointercancel", handlePointerEnd);

	const resizeObserver = new ResizeObserver(() => {
		updateAllPlacedElements();
	});
	resizeObserver.observe(frameEl);

	// --- 手書きスタンプ作成 ---
	const drawCtxRaw = drawCanvas.getContext("2d", { willReadFrequently: true });
	if (!drawCtxRaw) {
		throw new Error("2D canvas context is not available");
	}
	const drawCtx: CanvasRenderingContext2D = drawCtxRaw;

	let isDrawing = false;
	let drawPointerId: number | null = null;
	let hasInk = false;
	let lastPoint: Point | null = null;

	function resetDrawCanvas(): void {
		const rect = drawCanvas.getBoundingClientRect();
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const size = Math.max(240, Math.round(rect.width * dpr));
		drawCanvas.width = size;
		drawCanvas.height = size;

		drawCtx.clearRect(0, 0, size, size);
		drawCtx.strokeStyle = "#222222";
		drawCtx.fillStyle = "#222222";
		drawCtx.lineWidth = Math.max(6, size * 0.032);
		drawCtx.lineCap = "round";
		drawCtx.lineJoin = "round";

		isDrawing = false;
		drawPointerId = null;
		hasInk = false;
		lastPoint = null;
		createStampBtn.disabled = true;
	}

	function openDrawModal(): void {
		drawModalEl.hidden = false;
		resetDrawCanvas();
	}

	function getCanvasPoint(e: PointerEvent): Point {
		const rect = drawCanvas.getBoundingClientRect();
		const scaleX = drawCanvas.width / rect.width;
		const scaleY = drawCanvas.height / rect.height;
		return {
			x: (e.clientX - rect.left) * scaleX,
			y: (e.clientY - rect.top) * scaleY,
		};
	}

	closeDrawBtn.addEventListener("click", () => {
		drawModalEl.hidden = true;
	});

	drawCanvas.addEventListener("pointerdown", (e: PointerEvent) => {
		if (e.button !== 0 && e.pointerType === "mouse") return;
		if (isDrawing) return;
		e.preventDefault();
		drawCanvas.setPointerCapture(e.pointerId);
		isDrawing = true;
		drawPointerId = e.pointerId;

		const pt = getCanvasPoint(e);
		lastPoint = pt;

		drawCtx.beginPath();
		drawCtx.arc(pt.x, pt.y, drawCtx.lineWidth / 2, 0, Math.PI * 2);
		drawCtx.fill();

		if (!hasInk) {
			hasInk = true;
			createStampBtn.disabled = false;
		}
	});

	drawCanvas.addEventListener("pointermove", (e: PointerEvent) => {
		if (!isDrawing || e.pointerId !== drawPointerId || !lastPoint) return;
		e.preventDefault();
		const pt = getCanvasPoint(e);
		drawCtx.beginPath();
		drawCtx.moveTo(lastPoint.x, lastPoint.y);
		drawCtx.lineTo(pt.x, pt.y);
		drawCtx.stroke();
		lastPoint = pt;
	});

	function endDrawing(e: PointerEvent): void {
		if (!isDrawing || e.pointerId !== drawPointerId) return;
		isDrawing = false;
		drawPointerId = null;
		lastPoint = null;
	}

	drawCanvas.addEventListener("pointerup", endDrawing);
	drawCanvas.addEventListener("pointercancel", endDrawing);

	function exportHandDrawnStamp(): string | null {
		const w = drawCanvas.width;
		const h = drawCanvas.height;
		const data = drawCtx.getImageData(0, 0, w, h).data;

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
		const outSize = 256;
		const padding = 16;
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
		outCtx.drawImage(drawCanvas, minX, minY, cropW, cropH, destX, destY, destW, destH);

		return outCanvas.toDataURL("image/png");
	}

	createStampBtn.addEventListener("click", () => {
		if (!hasInk) return;
		const dataUrl = exportHandDrawnStamp();
		if (!dataUrl) return;

		const newStamp: StampDefinition = {
			id: `custom-${nextCustomId}`,
			name: `手書きスタンプ${nextCustomId}`,
			src: dataUrl,
		};
		nextCustomId += 1;

		customStamps.unshift(newStamp);
		activeStampId = newStamp.id;
		renderStampLists();
		setActiveTab("custom");

		drawModalEl.hidden = true;
	});

	// 初期描画
	renderStampLists();
	setActiveTab("preset");
})();
