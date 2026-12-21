/** 最初から用意してある既成スタンプ。描かずに選んで置ける */
const files = import.meta.glob<string>("../assets/stamps/*.png", {
	eager: true,
	query: "?url",
	import: "default",
});

export const PRESET_STAMPS: Array<{ id: string; url: string }> = Object.entries(files)
	.sort(([a], [b]) => a.localeCompare(b))
	.map(([path, url]) => ({ id: path.split("/").pop() ?? path, url }));

/** 画像のURLを、サーバーへ送れる PNG の data URL にする */
export async function stampDataUrl(url: string): Promise<string> {
	const blob = await (await fetch(url)).blob();
	return await new Promise<string>((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(reader.result as string);
		reader.onerror = () => reject(reader.error ?? new Error("スタンプを読み込めませんでした"));
		reader.readAsDataURL(new Blob([blob], { type: "image/png" }));
	});
}
