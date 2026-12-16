"use strict";
(() => {
    "use strict";
    function getRequiredElement(id) {
        const el = document.getElementById(id);
        if (!el) {
            throw new Error(`Required element not found: #${id}`);
        }
        return el;
    }
    // --- プリセットスタンプ (SVG Data URL) ---
    function svgToDataUrl(svg) {
        return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.trim());
    }
    const PRESET_STAMPS = [
        {
            id: "preset-heart",
            name: "ハート",
            src: svgToDataUrl(`
				<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
					<path d="M60 102 C22 76 12 52 12 36 C12 20 24 10 38 10 C48 10 56 16 60 25 C64 16 72 10 82 10 C96 10 108 20 108 36 C108 52 98 76 60 102 Z"
						fill="#ff6b8b" stroke="#222" stroke-width="5" stroke-linejoin="round"/>
					<path d="M30 28 C25 32 24 40 27 46" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.7"/>
				</svg>
			`),
        },
        {
            id: "preset-star",
            name: "ほし",
            src: svgToDataUrl(`
				<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
					<path d="M60 10 L74 42 L109 45 L82 68 L90 103 L60 85 L30 103 L38 68 L11 45 L46 42 Z"
						fill="#ffd43b" stroke="#222" stroke-width="5" stroke-linejoin="round"/>
					<circle cx="52" cy="48" r="5" fill="#fff" opacity="0.65"/>
				</svg>
			`),
        },
        {
            id: "preset-smile",
            name: "スマイル",
            src: svgToDataUrl(`
				<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
					<circle cx="60" cy="60" r="48" fill="#ffe066" stroke="#222" stroke-width="5"/>
					<circle cx="43" cy="50" r="5.5" fill="#222"/>
					<circle cx="77" cy="50" r="5.5" fill="#222"/>
					<circle cx="33" cy="63" r="6" fill="#ff8787" opacity="0.55"/>
					<circle cx="87" cy="63" r="6" fill="#ff8787" opacity="0.55"/>
					<path d="M40 70 Q60 88 80 70" fill="none" stroke="#222" stroke-width="5" stroke-linecap="round"/>
				</svg>
			`),
        },
        {
            id: "preset-flower",
            name: "はな",
            src: svgToDataUrl(`
				<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
					<g fill="#ff9eb5" stroke="#222" stroke-width="4.5">
						<circle cx="60" cy="28" r="20"/>
						<circle cx="90" cy="50" r="20"/>
						<circle cx="79" cy="86" r="20"/>
						<circle cx="41" cy="86" r="20"/>
						<circle cx="30" cy="50" r="20"/>
					</g>
					<circle cx="60" cy="60" r="19" fill="#ffd43b" stroke="#222" stroke-width="4.5"/>
				</svg>
			`),
        },
        {
            id: "preset-moon",
            name: "つき",
            src: svgToDataUrl(`
				<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
					<path d="M78 16 A46 46 0 1 0 104 82 A36 36 0 1 1 78 16 Z"
						fill="#fff3a1" stroke="#222" stroke-width="5" stroke-linejoin="round"/>
				</svg>
			`),
        },
        {
            id: "preset-sparkle",
            name: "キラキラ",
            src: svgToDataUrl(`
				<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
					<path d="M60 10 Q64 52 108 60 Q64 68 60 110 Q56 68 12 60 Q56 52 60 10 Z"
						fill="#74c0fc" stroke="#222" stroke-width="5" stroke-linejoin="round"/>
					<path d="M96 14 Q98 25 108 27 Q98 29 96 40 Q94 29 84 27 Q94 25 96 14 Z"
						fill="#ffd43b" stroke="#222" stroke-width="3.5" stroke-linejoin="round"/>
				</svg>
			`),
        },
        {
            id: "preset-note",
            name: "おんぷ",
            src: svgToDataUrl(`
				<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
					<path d="M46 86 L46 28 L98 18 L98 76" fill="none" stroke="#222" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
					<path d="M46 44 L98 34" fill="none" stroke="#222" stroke-width="7" stroke-linecap="round"/>
					<ellipse cx="34" cy="88" rx="16" ry="12" transform="rotate(-18 34 88)" fill="#63e6be" stroke="#222" stroke-width="5"/>
					<ellipse cx="86" cy="78" rx="16" ry="12" transform="rotate(-18 86 78)" fill="#63e6be" stroke="#222" stroke-width="5"/>
				</svg>
			`),
        },
        {
            id: "preset-paw",
            name: "にくきゅう",
            src: svgToDataUrl(`
				<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
					<g fill="#ffa8a8" stroke="#222" stroke-width="5">
						<ellipse cx="28" cy="48" rx="12" ry="15" transform="rotate(-18 28 48)"/>
						<ellipse cx="50" cy="30" rx="12" ry="16" transform="rotate(-6 50 30)"/>
						<ellipse cx="74" cy="30" rx="12" ry="16" transform="rotate(6 74 30)"/>
						<ellipse cx="94" cy="48" rx="12" ry="15" transform="rotate(18 94 48)"/>
						<path d="M60 54 C42 54 30 68 32 82 C34 94 45 99 60 95 C75 99 86 94 88 82 C90 68 78 54 60 54 Z"/>
					</g>
				</svg>
			`),
        },
        {
            id: "preset-ribbon",
            name: "リボン",
            src: svgToDataUrl(`
				<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
					<path d="M56 60 L20 34 C12 48 12 72 20 86 Z" fill="#f783ac" stroke="#222" stroke-width="5" stroke-linejoin="round"/>
					<path d="M64 60 L100 34 C108 48 108 72 100 86 Z" fill="#f783ac" stroke="#222" stroke-width="5" stroke-linejoin="round"/>
					<path d="M54 68 L36 102 L50 96 L58 72 Z" fill="#f783ac" stroke="#222" stroke-width="5" stroke-linejoin="round"/>
					<path d="M66 68 L84 102 L70 96 L62 72 Z" fill="#f783ac" stroke="#222" stroke-width="5" stroke-linejoin="round"/>
					<circle cx="60" cy="60" r="13" fill="#ffdeeb" stroke="#222" stroke-width="5"/>
				</svg>
			`),
        },
        {
            id: "preset-crown",
            name: "おうかん",
            src: svgToDataUrl(`
				<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
					<path d="M16 90 L24 38 L46 62 L60 28 L74 62 L96 38 L104 90 Z"
						fill="#fcc419" stroke="#222" stroke-width="5" stroke-linejoin="round"/>
					<rect x="18" y="88" width="84" height="14" rx="5" fill="#ffd43b" stroke="#222" stroke-width="5"/>
					<circle cx="60" cy="70" r="6" fill="#ff6b6b" stroke="#222" stroke-width="3"/>
				</svg>
			`),
        },
    ];
    // --- 定数 ---
    const BASE_SIZE_RATIO = 0.24;
    const MIN_SCALE = 0.3;
    const MAX_SCALE = 3.0;
    const TAP_MOVE_THRESHOLD = 10;
    // --- DOM ---
    const frameEl = getRequiredElement("frame");
    const emptyHintEl = getRequiredElement("empty-hint");
    const tabPresetBtn = getRequiredElement("tab-preset");
    const tabCustomBtn = getRequiredElement("tab-custom");
    const panelPresetEl = getRequiredElement("panel-preset");
    const panelCustomEl = getRequiredElement("panel-custom");
    const drawModalEl = getRequiredElement("draw-modal");
    const closeDrawBtn = getRequiredElement("close-draw-btn");
    const drawCanvas = getRequiredElement("draw-canvas");
    const createStampBtn = getRequiredElement("create-stamp-btn");
    // --- アプリ状態 ---
    const customStamps = [];
    let activeStampId = PRESET_STAMPS[0].id;
    const placedStamps = [];
    let selectedPlacedId = null;
    let nextPlacedId = 1;
    let nextCustomId = 1;
    // ポインタ管理（枠内の単指操作 & 2本指ピンチ・回転）
    const activePointers = new Map();
    let interaction = null;
    // --- ユーティリティ ---
    function clamp(val, min, max) {
        return Math.min(max, Math.max(min, val));
    }
    function normalizeAngle(deg) {
        let a = ((((deg + 180) % 360) + 360) % 360) - 180;
        if (a === -180)
            a = 180;
        return a;
    }
    function getFrameSize() {
        const rect = frameEl.getBoundingClientRect();
        return { width: rect.width, height: rect.height, left: rect.left, top: rect.top };
    }
    function getSelectedPlaced() {
        return placedStamps.find((s) => s.id === selectedPlacedId) ?? null;
    }
    function getActiveStamp() {
        return (customStamps.find((s) => s.id === activeStampId) ??
            PRESET_STAMPS.find((s) => s.id === activeStampId) ??
            PRESET_STAMPS[0]);
    }
    // --- タブ切り替え ---
    function setActiveTab(tab) {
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
    function createStampButton(stamp) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "stamp-item" + (stamp.id === activeStampId ? " active" : "");
        btn.setAttribute("aria-pressed", String(stamp.id === activeStampId));
        btn.setAttribute("aria-label", stamp.name);
        const img = document.createElement("img");
        img.src = stamp.src;
        img.alt = stamp.name;
        btn.appendChild(img);
        btn.addEventListener("click", () => {
            if (activeStampId === stamp.id) {
                placeStampAt(0.5, 0.5);
            }
            else {
                activeStampId = stamp.id;
                renderStampLists();
            }
        });
        return btn;
    }
    function createDrawTile() {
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
    function renderStampLists() {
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
    function updatePlacedElement(item) {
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
    function updateAllPlacedElements() {
        for (const item of placedStamps) {
            updatePlacedElement(item);
        }
    }
    function selectPlaced(id) {
        selectedPlacedId = id;
        updateAllPlacedElements();
    }
    function deletePlaced(id) {
        const idx = placedStamps.findIndex((s) => s.id === id);
        if (idx === -1)
            return;
        const [removed] = placedStamps.splice(idx, 1);
        removed.el.remove();
        if (selectedPlacedId === id) {
            selectedPlacedId = null;
        }
        if (placedStamps.length === 0) {
            emptyHintEl.hidden = false;
        }
    }
    function placeStampAt(xRatio, yRatio) {
        const stamp = getActiveStamp();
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
        const item = {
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
    function startPinch() {
        const sel = getSelectedPlaced();
        if (!sel || activePointers.size < 2)
            return;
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
    frameEl.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 && e.pointerType === "mouse")
            return;
        e.preventDefault();
        frameEl.setPointerCapture(e.pointerId);
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activePointers.size === 2) {
            if (getSelectedPlaced()) {
                startPinch();
            }
            else {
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
            const placedEl = deleteEl.closest(".placed-stamp");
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
            const placedEl = handleEl.closest(".placed-stamp");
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
        const placedEl = targetEl?.closest(".placed-stamp");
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
    frameEl.addEventListener("pointermove", (e) => {
        if (!activePointers.has(e.pointerId))
            return;
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (!interaction)
            return;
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
        if ((interaction.mode === "tap-empty" || interaction.mode === "delete-handle") &&
            interaction.pointerId === e.pointerId) {
            const dist = Math.hypot(e.clientX - interaction.startX, e.clientY - interaction.startY);
            if (dist > TAP_MOVE_THRESHOLD) {
                interaction.moved = true;
            }
        }
    });
    function handlePointerEnd(e) {
        if (!activePointers.has(e.pointerId))
            return;
        activePointers.delete(e.pointerId);
        if (e.type === "pointerup" &&
            interaction &&
            (interaction.mode === "delete-handle" || interaction.mode === "tap-empty") &&
            interaction.pointerId === e.pointerId &&
            !interaction.moved &&
            activePointers.size === 0) {
            if (interaction.mode === "delete-handle") {
                deletePlaced(interaction.targetId);
            }
            else {
                const rect = getFrameSize();
                const xRatio = (e.clientX - rect.left) / rect.width;
                const yRatio = (e.clientY - rect.top) / rect.height;
                placeStampAt(xRatio, yRatio);
            }
        }
        if (activePointers.size === 0) {
            interaction = null;
        }
        else if (interaction && interaction.mode === "pinch" && activePointers.size < 2) {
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
    const drawCtx = drawCtxRaw;
    let isDrawing = false;
    let drawPointerId = null;
    let hasInk = false;
    let lastPoint = null;
    function resetDrawCanvas() {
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
    function openDrawModal() {
        drawModalEl.hidden = false;
        resetDrawCanvas();
    }
    function getCanvasPoint(e) {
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
    drawCanvas.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 && e.pointerType === "mouse")
            return;
        if (isDrawing)
            return;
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
    drawCanvas.addEventListener("pointermove", (e) => {
        if (!isDrawing || e.pointerId !== drawPointerId || !lastPoint)
            return;
        e.preventDefault();
        const pt = getCanvasPoint(e);
        drawCtx.beginPath();
        drawCtx.moveTo(lastPoint.x, lastPoint.y);
        drawCtx.lineTo(pt.x, pt.y);
        drawCtx.stroke();
        lastPoint = pt;
    });
    function endDrawing(e) {
        if (!isDrawing || e.pointerId !== drawPointerId)
            return;
        isDrawing = false;
        drawPointerId = null;
        lastPoint = null;
    }
    drawCanvas.addEventListener("pointerup", endDrawing);
    drawCanvas.addEventListener("pointercancel", endDrawing);
    function exportHandDrawnStamp() {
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
                    if (x < minX)
                        minX = x;
                    if (x > maxX)
                        maxX = x;
                    if (y < minY)
                        minY = y;
                    if (y > maxY)
                        maxY = y;
                }
            }
        }
        if (maxX < minX || maxY < minY)
            return null;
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
        if (!outCtx)
            return null;
        outCtx.drawImage(drawCanvas, minX, minY, cropW, cropH, destX, destY, destW, destH);
        return outCanvas.toDataURL("image/png");
    }
    createStampBtn.addEventListener("click", () => {
        if (!hasInk)
            return;
        const dataUrl = exportHandDrawnStamp();
        if (!dataUrl)
            return;
        const newStamp = {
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
