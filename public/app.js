"use strict";
const PRESET_STAMPS = [
    {
        "id": "preset-1",
        "name": "無題34_20261216145211",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145211.png"
    },
    {
        "id": "preset-2",
        "name": "無題34_20261216145221",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145221.png"
    },
    {
        "id": "preset-3",
        "name": "無題34_20261216145229",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145229.png"
    },
    {
        "id": "preset-4",
        "name": "無題34_20261216145236",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145236.png"
    },
    {
        "id": "preset-5",
        "name": "無題34_20261216145248",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145248.png"
    },
    {
        "id": "preset-6",
        "name": "無題34_20261216145253",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145253.png"
    },
    {
        "id": "preset-7",
        "name": "無題34_20261216145259",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145259.png"
    },
    {
        "id": "preset-8",
        "name": "無題34_20261216145303",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145303.png"
    },
    {
        "id": "preset-9",
        "name": "無題34_20261216145308",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145308.png"
    },
    {
        "id": "preset-10",
        "name": "無題34_20261216145312",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145312.png"
    },
    {
        "id": "preset-11",
        "name": "無題34_20261216145317",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145317.png"
    },
    {
        "id": "preset-12",
        "name": "無題34_20261216145329",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145329.png"
    },
    {
        "id": "preset-13",
        "name": "無題34_20261216145334",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145334.png"
    },
    {
        "id": "preset-14",
        "name": "無題34_20261216145339",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145339.png"
    },
    {
        "id": "preset-15",
        "name": "無題34_20261216145343",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145343.png"
    },
    {
        "id": "preset-16",
        "name": "無題34_20261216145348",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145348.png"
    },
    {
        "id": "preset-17",
        "name": "無題34_20261216145354",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145354.png"
    },
    {
        "id": "preset-18",
        "name": "無題34_20261216145358",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145358.png"
    },
    {
        "id": "preset-19",
        "name": "無題34_20261216145402",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145402.png"
    },
    {
        "id": "preset-20",
        "name": "無題34_20261216145406",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145406.png"
    },
    {
        "id": "preset-21",
        "name": "無題34_20261216145411",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145411.png"
    },
    {
        "id": "preset-22",
        "name": "無題34_20261216145415",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145415.png"
    },
    {
        "id": "preset-23",
        "name": "無題34_20261216145420",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145420.png"
    },
    {
        "id": "preset-24",
        "name": "無題34_20261216145424",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145424.png"
    },
    {
        "id": "preset-25",
        "name": "無題34_20261216145428",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145428.png"
    },
    {
        "id": "preset-26",
        "name": "無題34_20261216145433",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145433.png"
    },
    {
        "id": "preset-27",
        "name": "無題34_20261216145437",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145437.png"
    },
    {
        "id": "preset-28",
        "name": "無題34_20261216145441",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145441.png"
    },
    {
        "id": "preset-29",
        "name": "無題34_20261216145446",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145446.png"
    },
    {
        "id": "preset-30",
        "name": "無題34_20261216145450",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145450.png"
    },
    {
        "id": "preset-31",
        "name": "無題34_20261216145454",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145454.png"
    },
    {
        "id": "preset-32",
        "name": "無題34_20261216145458",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145458.png"
    },
    {
        "id": "preset-33",
        "name": "無題34_20261216145502",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145502.png"
    },
    {
        "id": "preset-34",
        "name": "無題34_20261216145506",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145506.png"
    },
    {
        "id": "preset-35",
        "name": "無題34_20261216145512",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145512.png"
    },
    {
        "id": "preset-36",
        "name": "無題34_20261216145516",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145516.png"
    },
    {
        "id": "preset-37",
        "name": "無題34_20261216145521",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145521.png"
    },
    {
        "id": "preset-38",
        "name": "無題34_20261216145525",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145525.png"
    },
    {
        "id": "preset-39",
        "name": "無題34_20261216145529",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145529.png"
    },
    {
        "id": "preset-40",
        "name": "無題34_20261216145533",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145533.png"
    },
    {
        "id": "preset-41",
        "name": "無題34_20261216145537",
        "src": "./stamps/%E7%84%A1%E9%A1%8C34_20261216145537.png"
    }
];
(() => {
    "use strict";
    function getRequiredElement(id) {
        const el = document.getElementById(id);
        if (!el) {
            throw new Error(`Required element not found: #${id}`);
        }
        return el;
    }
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
    let activeStampId = PRESET_STAMPS[0]?.id ?? null;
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
            PRESET_STAMPS[0] ??
            null);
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
        img.loading = "lazy";
        img.decoding = "async";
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
        if (!stamp)
            return;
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
