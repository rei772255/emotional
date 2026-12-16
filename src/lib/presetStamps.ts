import type { StampAsset } from "@/types/sora";

// src/client/スタンプだよ 配下の画像を Vite が自動でバンドル解決する
const imageModules = import.meta.glob<string>(
	"../client/スタンプだよ/*.{png,jpg,jpeg,webp,gif,svg}",
	{
		eager: true,
		import: "default",
	}
);

export const PRESET_STAMP_ASSETS: StampAsset[] = Object.entries(imageModules)
	.sort(([pathA], [pathB]) => pathA.localeCompare(pathB, "ja", { numeric: true }))
	.map(([filePath, url], index) => {
		const fileName = filePath.split("/").pop() ?? `stamp-${index + 1}`;
		const baseName = fileName.replace(/\.[^.]+$/, "");
		return {
			id: `preset-${index + 1}`,
			name: baseName,
			src: url,
			isCustom: false,
		};
	});
