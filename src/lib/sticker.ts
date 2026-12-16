// 線画と AI の出力を「白フチ付き透過スタンプ」にする処理

const STICKER_SIZE = 480;
const OUTLINE = 10;
const WHITE_THRESHOLD = 232;

function createCanvas() {
	const canvas = document.createElement("canvas");
	canvas.width = STICKER_SIZE;
	canvas.height = STICKER_SIZE;
	const ctx = canvas.getContext("2d", { willReadFrequently: true });
	if (!ctx) throw new Error("Canvas が使えません");
	return { canvas, ctx };
}

/** AI に渡す用: 白背景の 480px (入力は 512px 未満という制限がある) */
export function sketchForAi(sketch: HTMLCanvasElement): string {
	const { canvas, ctx } = createCanvas();
	ctx.fillStyle = "#ffffff";
	ctx.fillRect(0, 0, STICKER_SIZE, STICKER_SIZE);
	ctx.drawImage(sketch, 0, 0, STICKER_SIZE, STICKER_SIZE);
	return canvas.toDataURL("image/png");
}

/** 外周につながる白っぽい画素だけを透明にする (内側の白は残る) */
function removeWhiteBackground(ctx: CanvasRenderingContext2D) {
	const size = STICKER_SIZE;
	const image = ctx.getImageData(0, 0, size, size);
	const { data } = image;
	const visited = new Uint8Array(size * size);
	const stack: number[] = [];
	const push = (p: number) => {
		if (visited[p]) return;
		visited[p] = 1;
		const i = p * 4;
		if (Math.min(data[i], data[i + 1], data[i + 2]) >= WHITE_THRESHOLD) {
			data[i + 3] = 0;
			stack.push(p);
		}
	};
	for (let k = 0; k < size; k++) {
		push(k);
		push(size * (size - 1) + k);
		push(k * size);
		push(k * size + size - 1);
	}
	while (stack.length > 0) {
		const p = stack.pop()!;
		const x = p % size;
		if (x > 0) push(p - 1);
		if (x < size - 1) push(p + 1);
		if (p >= size) push(p - size);
		if (p < size * (size - 1)) push(p + size);
	}
	ctx.putImageData(image, 0, 0);
}

/** 絵の部分を中央に寄せて、白フチと影を付ける */
function toSticker(source: ReturnType<typeof createCanvas>): string {
	const size = STICKER_SIZE;
	const { data } = source.ctx.getImageData(0, 0, size, size);
	let minX = size;
	let minY = size;
	let maxX = -1;
	let maxY = -1;
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			if (data[(y * size + x) * 4 + 3] > 10) {
				minX = Math.min(minX, x);
				maxX = Math.max(maxX, x);
				minY = Math.min(minY, y);
				maxY = Math.max(maxY, y);
			}
		}
	}
	if (maxX < 0) throw new Error("絵が見つかりません。もう一度描いてください");

	const width = maxX - minX + 1;
	const height = maxY - minY + 1;
	const scale = (size - OUTLINE * 4) / Math.max(width, height);
	const art = createCanvas();
	art.ctx.drawImage(
		source.canvas,
		minX,
		minY,
		width,
		height,
		(size - width * scale) / 2,
		(size - height * scale) / 2,
		width * scale,
		height * scale
	);

	const silhouette = createCanvas();
	silhouette.ctx.drawImage(art.canvas, 0, 0);
	silhouette.ctx.globalCompositeOperation = "source-in";
	silhouette.ctx.fillStyle = "#ffffff";
	silhouette.ctx.fillRect(0, 0, size, size);

	const outline = createCanvas();
	for (let i = 0; i < 24; i++) {
		const angle = (i / 24) * Math.PI * 2;
		outline.ctx.drawImage(silhouette.canvas, Math.cos(angle) * OUTLINE, Math.sin(angle) * OUTLINE);
	}

	const result = createCanvas();
	result.ctx.shadowColor = "rgba(15, 23, 42, 0.35)";
	result.ctx.shadowBlur = 8;
	result.ctx.shadowOffsetY = 4;
	result.ctx.drawImage(outline.canvas, 0, 0);
	result.ctx.shadowColor = "transparent";
	result.ctx.drawImage(art.canvas, 0, 0);
	return result.canvas.toDataURL("image/png");
}

/** AI の出力 (base64) から背景を抜いてスタンプにする */
export async function stickerFromAi(base64: string): Promise<string> {
	const image = new Image();
	image.src = `data:image/${base64.startsWith("iVBOR") ? "png" : "jpeg"};base64,${base64}`;
	await image.decode();
	const target = createCanvas();
	target.ctx.drawImage(image, 0, 0, STICKER_SIZE, STICKER_SIZE);
	removeWhiteBackground(target.ctx);
	return toSticker(target);
}

/** AI が使えないときの簡易版: 線画にそのまま白フチを付ける */
export function stickerFromSketch(sketch: HTMLCanvasElement): string {
	const target = createCanvas();
	target.ctx.drawImage(sketch, 0, 0, STICKER_SIZE, STICKER_SIZE);
	return toSticker(target);
}
