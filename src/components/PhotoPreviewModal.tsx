import { Check, Download, Image as ImageIcon, Send, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export interface CapturedPhotoResult {
	/** カメラ/背景 + 描画 + スタンプを合成した写真 (PNG Data URL) */
	compositePngUrl: string;
	/** 合成写真の JPEG Data URL */
	compositeJpegUrl: string;
	/** カメラ映像のみの生写真（背景に固定してデコる用・カメラON撮影時のみ） */
	rawCameraPhotoUrl: string | null;
}

interface PhotoPreviewModalProps {
	photo: CapturedPhotoResult | null;
	onClose: () => void;
	onUseAsBackground: (rawPhotoUrl: string) => void;
	onPostToFeed: (title: string, imageUrl: string) => void;
}

function triggerDownload(dataUrl: string, ext: "png" | "jpg") {
	const now = new Date();
	const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
		now.getDate()
	).padStart(2, "0")}_${String(now.getHours()).padStart(2, "0")}${String(
		now.getMinutes()
	).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}`;
	const a = document.createElement("a");
	a.href = dataUrl;
	a.download = `sora_${stamp}.${ext}`;
	document.body.appendChild(a);
	a.click();
	a.remove();
}

export function PhotoPreviewModal({
	photo,
	onClose,
	onUseAsBackground,
	onPostToFeed,
}: PhotoPreviewModalProps) {
	const [title, setTitle] = useState("");
	const [savedLabel, setSavedLabel] = useState<string | null>(null);

	if (!photo) return null;

	const handleDownload = (ext: "png" | "jpg") => {
		const url = ext === "png" ? photo.compositePngUrl : photo.compositeJpegUrl;
		triggerDownload(url, ext);
		setSavedLabel(ext.toUpperCase());
		setTimeout(() => setSavedLabel(null), 1500);
	};

	const handlePost = () => {
		onPostToFeed(title.trim() || "SORA フォト", photo.compositePngUrl);
		setTitle("");
	};

	return (
		<div
			className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs"
			role="dialog"
			aria-modal="true"
			aria-label="撮影した写真"
		>
			<div className="flex max-h-[92dvh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-2xl bg-white p-4 shadow-xl">
				<div className="flex items-center justify-between">
					<div>
						<h3 className="text-base font-bold text-slate-900">撮影しました</h3>
						<p className="text-[11px] text-slate-500">保存・フィード投稿・背景デコができます</p>
					</div>
					<Button variant="ghost" size="icon" onClick={onClose} aria-label="閉じる">
						<X className="h-5 w-5" />
					</Button>
				</div>

				<div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
					<img
						src={photo.compositePngUrl}
						alt="撮影した写真"
						className="max-h-[45dvh] w-full object-contain"
					/>
				</div>

				{/* 画像保存（PNG / JPEG） */}
				<div className="grid grid-cols-2 gap-2">
					<Button variant="outline" onClick={() => handleDownload("png")}>
						{savedLabel === "PNG" ? (
							<Check className="h-4 w-4 text-emerald-500" />
						) : (
							<Download className="h-4 w-4" />
						)}
						PNGで保存
					</Button>
					<Button variant="outline" onClick={() => handleDownload("jpg")}>
						{savedLabel === "JPG" ? (
							<Check className="h-4 w-4 text-emerald-500" />
						) : (
							<Download className="h-4 w-4" />
						)}
						JPEGで保存
					</Button>
				</div>

				{/* 撮った写真を背景に固定して落書き・スタンプ */}
				{photo.rawCameraPhotoUrl && (
					<Button
						variant="secondary"
						onClick={() => {
							onUseAsBackground(photo.rawCameraPhotoUrl!);
							onClose();
						}}
						className="w-full"
					>
						<ImageIcon className="h-4 w-4 text-sky-600" />
						この写真を背景にしてデコる
					</Button>
				)}

				{/* ローカルフィードへ投稿 */}
				<div className="flex gap-2 border-t border-slate-100 pt-2">
					<input
						type="text"
						value={title}
						onChange={(e) => setTitle(e.target.value)}
						placeholder="タイトル（任意）"
						maxLength={32}
						className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-sky-400 focus:bg-white"
					/>
					<Button onClick={handlePost}>
						<Send className="h-4 w-4" />
						フィードへ
					</Button>
				</div>
			</div>
		</div>
	);
}
