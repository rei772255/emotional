async function toFile(dataUrl: string): Promise<File> {
	const blob = await (await fetch(dataUrl)).blob();
	return new File([blob], "mapon-stamp.png", { type: "image/png" });
}

export function downloadStamp(dataUrl: string) {
	const a = document.createElement("a");
	a.href = dataUrl;
	a.download = "mapon-stamp.png";
	document.body.appendChild(a);
	a.click();
	a.remove();
}

/** LINE などの共有シートを開く。非対応の端末では画像を保存する */
export async function shareStamp(dataUrl: string): Promise<string | null> {
	const file = await toFile(dataUrl);
	if (navigator.canShare?.({ files: [file] })) {
		try {
			await navigator.share({ files: [file] });
		} catch {
			// 共有シートを閉じた場合
		}
		return null;
	}
	downloadStamp(dataUrl);
	return "共有に未対応のため、画像を保存しました";
}

export async function copyStamp(dataUrl: string): Promise<string> {
	try {
		// Safari はクリック直後に ClipboardItem を作る必要があるので Promise を渡す
		await navigator.clipboard.write([new ClipboardItem({ "image/png": toFile(dataUrl) })]);
		return "コピーしました。トークに貼り付けてください";
	} catch {
		return "コピーできませんでした。「保存」を使ってください";
	}
}
