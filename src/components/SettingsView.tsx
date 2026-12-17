import { Camera, Copy, KeyRound, Plus, SlidersHorizontal, Trash2, User, X } from "lucide-react";
import { useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { FRIEND_CODE_MIN } from "@/shared/drops";
import { useSoraStore } from "@/store/useSoraStore";

const AVATAR_OPTIONS = ["☁️", "🎨", "✨", "🌈", "🐱", "🌙", "🫧", "🚀"];
/** 読み間違えやすい 0/O や 1/I を避けた文字 */
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const AVATAR_SIZE = 160;

function randomCode(): string {
	return Array.from(
		crypto.getRandomValues(new Uint8Array(6)),
		(n) => CODE_CHARS[n % CODE_CHARS.length]
	).join("");
}

function normalizeCode(code: string) {
	return code.normalize("NFKC").trim().toLowerCase();
}

/** 選んだ写真を正方形に切り抜いて小さくする */
async function squareAvatar(file: File): Promise<string> {
	const bitmap = await createImageBitmap(file);
	const side = Math.min(bitmap.width, bitmap.height);
	const canvas = document.createElement("canvas");
	canvas.width = AVATAR_SIZE;
	canvas.height = AVATAR_SIZE;
	canvas
		.getContext("2d")!
		.drawImage(
			bitmap,
			(bitmap.width - side) / 2,
			(bitmap.height - side) / 2,
			side,
			side,
			0,
			0,
			AVATAR_SIZE,
			AVATAR_SIZE
		);
	bitmap.close();
	return canvas.toDataURL("image/jpeg", 0.85);
}

const inputClass =
	"h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-sky-400 focus:bg-white";

function GroupSection() {
	const groups = useSoraStore((s) => s.groups);
	const addGroup = useSoraStore((s) => s.addGroup);
	const removeGroup = useSoraStore((s) => s.removeGroup);

	const [name, setName] = useState("");
	const [code, setCode] = useState("");
	const [notice, setNotice] = useState<string | null>(null);

	const add = () => {
		const normalized = normalizeCode(code);
		if (normalized.length < FRIEND_CODE_MIN) {
			setNotice(`あいことばは${FRIEND_CODE_MIN}文字以上にしてください`);
			return;
		}
		if (groups.some((g) => normalizeCode(g.code) === normalized)) {
			setNotice("そのあいことばは登録済みです");
			return;
		}
		addGroup(name.trim() || `グループ${groups.length + 1}`, code.trim());
		setName("");
		setCode("");
		setNotice(null);
	};

	const copy = async (value: string) => {
		try {
			await navigator.clipboard.writeText(value);
			setNotice("あいことばをコピーしました。友だちに送ってください");
		} catch {
			setNotice(`あいことば: ${value}`);
		}
	};

	return (
		<Card>
			<CardHeader className="pb-2">
				<div className="flex items-center gap-2 text-sm font-bold text-slate-900">
					<KeyRound className="h-4 w-4 text-sky-500" />
					グループのあいことば
				</div>
				<p className="text-xs text-slate-500">
					同じあいことばを入れた人どうしだけ、そのグループのスタンプが見えます。
				</p>
			</CardHeader>
			<CardContent className="flex flex-col gap-3">
				{groups.length === 0 ? (
					<p className="rounded-xl bg-slate-50 px-3 py-3 text-xs text-slate-400">
						まだグループがありません。下から作るか、友だちに教えてもらったあいことばを入れてください。
					</p>
				) : (
					<ul className="flex flex-col gap-2">
						{groups.map((group) => (
							<li
								key={group.id}
								className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2"
							>
								<div className="min-w-0 flex-1">
									<div className="truncate text-sm font-semibold text-slate-800">{group.name}</div>
									<div className="truncate font-mono text-xs text-slate-500">{group.code}</div>
								</div>
								<Button
									size="icon"
									variant="ghost"
									aria-label={`${group.name}のあいことばをコピー`}
									onClick={() => void copy(group.code)}
								>
									<Copy className="h-4 w-4" />
								</Button>
								<Button
									size="icon"
									variant="ghost"
									aria-label={`${group.name}を削除`}
									className="text-slate-400 hover:text-rose-500"
									onClick={() => {
										if (window.confirm(`「${group.name}」を外しますか？（置いたスタンプは消えません）`)) {
											removeGroup(group.id);
										}
									}}
								>
									<Trash2 className="h-4 w-4" />
								</Button>
							</li>
						))}
					</ul>
				)}

				<div className="flex flex-col gap-2 border-t border-slate-100 pt-3">
					<div className="text-xs font-semibold text-slate-600">グループを追加</div>
					<input
						type="text"
						value={name}
						onChange={(e) => setName(e.target.value)}
						placeholder="呼び名（例: 野球部、兄）"
						maxLength={16}
						className={inputClass}
					/>
					<div className="flex gap-2">
						<input
							type="text"
							value={code}
							onChange={(e) => setCode(e.target.value)}
							placeholder={`あいことば（${FRIEND_CODE_MIN}文字以上）`}
							maxLength={32}
							className={`${inputClass} min-w-0 flex-1`}
						/>
						<Button variant="secondary" onClick={() => setCode(randomCode())}>
							おまかせ
						</Button>
					</div>
					<Button onClick={add} disabled={code.trim().length === 0}>
						<Plus className="h-4 w-4" />
						追加する
					</Button>
					{notice && <p className="text-xs text-slate-500">{notice}</p>}
				</div>
			</CardContent>
		</Card>
	);
}

export function SettingsView() {
	const profile = useSoraStore((s) => s.profile);
	const updateProfile = useSoraStore((s) => s.updateProfile);
	const settings = useSoraStore((s) => s.settings);
	const updateSettings = useSoraStore((s) => s.updateSettings);
	const setSettingsOpen = useSoraStore((s) => s.setSettingsOpen);
	const fileRef = useRef<HTMLInputElement | null>(null);
	const [photoError, setPhotoError] = useState<string | null>(null);

	const pickPhoto = async (file: File | undefined) => {
		if (!file) return;
		try {
			updateProfile({ avatarImage: await squareAvatar(file) });
			setPhotoError(null);
		} catch {
			setPhotoError("この画像は使えませんでした");
		}
	};

	return (
		<div
			className="fixed inset-0 z-[60] flex flex-col bg-slate-50"
			role="dialog"
			aria-modal="true"
			aria-label="設定"
		>
			<header className="flex h-13 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 pt-[env(safe-area-inset-top)]">
				<h2 className="text-base font-bold text-slate-900">設定</h2>
				<Button size="icon" variant="ghost" aria-label="設定を閉じる" onClick={() => setSettingsOpen(false)}>
					<X className="h-5 w-5" />
				</Button>
			</header>

			<div className="min-h-0 flex-1 overflow-y-auto">
				<div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-3 pb-10 pt-3">
					<Card>
						<CardHeader className="pb-2">
							<div className="flex items-center gap-2 text-sm font-bold text-slate-900">
								<User className="h-4 w-4 text-sky-500" />
								プロフィール
							</div>
						</CardHeader>
						<CardContent className="flex flex-col gap-3">
							<div className="flex items-center gap-3">
								<Avatar
									profile={profile}
									className="h-16 w-16 shrink-0 rounded-full bg-sky-50 text-3xl ring-1 ring-sky-100"
								/>
								<div className="flex flex-wrap gap-2">
									<Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
										<Camera className="h-3.5 w-3.5" />
										写真を選ぶ
									</Button>
									{profile.avatarImage && (
										<Button
											size="sm"
											variant="ghost"
											onClick={() => updateProfile({ avatarImage: undefined })}
										>
											写真を外す
										</Button>
									)}
									<input
										ref={fileRef}
										type="file"
										accept="image/*"
										className="hidden"
										onChange={(e) => {
											void pickPhoto(e.target.files?.[0]);
											e.target.value = "";
										}}
									/>
								</div>
							</div>
							{photoError && <p className="text-xs text-rose-500">{photoError}</p>}

							<div>
								<div className="mb-1.5 text-xs font-semibold text-slate-600">
									絵文字から選ぶ{profile.avatarImage ? "（写真を外すと使われます）" : ""}
								</div>
								<div className="flex flex-wrap gap-2">
									{AVATAR_OPTIONS.map((emoji) => (
										<button
											key={emoji}
											type="button"
											onClick={() => updateProfile({ avatarEmoji: emoji })}
											className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl transition cursor-pointer ${
												profile.avatarEmoji === emoji
													? "bg-sky-100 ring-2 ring-sky-500"
													: "bg-slate-100 hover:bg-slate-200"
											}`}
										>
											{emoji}
										</button>
									))}
								</div>
							</div>

							<label className="flex flex-col gap-1">
								<span className="text-xs font-semibold text-slate-600">名前</span>
								<input
									type="text"
									value={profile.displayName}
									onChange={(e) => updateProfile({ displayName: e.target.value })}
									maxLength={24}
									className={inputClass}
								/>
							</label>

							<label className="flex flex-col gap-1">
								<span className="text-xs font-semibold text-slate-600">ハンドル</span>
								<input
									type="text"
									value={profile.handle}
									onChange={(e) => updateProfile({ handle: e.target.value })}
									maxLength={24}
									className={inputClass}
								/>
							</label>

							<label className="flex flex-col gap-1">
								<span className="text-xs font-semibold text-slate-600">ひとこと</span>
								<textarea
									value={profile.bio}
									onChange={(e) => updateProfile({ bio: e.target.value })}
									rows={2}
									maxLength={80}
									className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 outline-none focus:border-sky-400 focus:bg-white"
								/>
							</label>
						</CardContent>
					</Card>

					<GroupSection />

					<Card>
						<CardHeader className="pb-2">
							<div className="flex items-center gap-2 text-sm font-bold text-slate-900">
								<SlidersHorizontal className="h-4 w-4 text-sky-500" />
								空中描画・表示
							</div>
						</CardHeader>
						<CardContent className="flex flex-col gap-3">
							<label className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 cursor-pointer">
								<div>
									<div className="text-sm font-semibold text-slate-800">カメラの左右反転（ミラー）</div>
									<div className="text-xs text-slate-500">鏡のように自然な動きで描けます</div>
								</div>
								<input
									type="checkbox"
									checked={settings.mirrorCamera}
									onChange={(e) => updateSettings({ mirrorCamera: e.target.checked })}
									className="h-5 w-5 accent-sky-500"
								/>
							</label>

							<label className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 cursor-pointer">
								<div>
									<div className="text-sm font-semibold text-slate-800">手の骨格ガイド表示</div>
									<div className="text-xs text-slate-500">認識した指のランドマークを重ねて表示</div>
								</div>
								<input
									type="checkbox"
									checked={settings.showHandSkeleton}
									onChange={(e) => updateSettings({ showHandSkeleton: e.target.checked })}
									className="h-5 w-5 accent-sky-500"
								/>
							</label>

							<div className="rounded-xl bg-slate-50 px-3 py-2.5">
								<div className="flex items-center justify-between text-sm font-semibold text-slate-800">
									<span>手ブレ補正（スムージング）</span>
									<span className="text-xs font-mono text-sky-600">
										{Math.round(settings.smoothing * 100)}%
									</span>
								</div>
								<input
									type="range"
									min={0.1}
									max={0.75}
									step={0.05}
									value={settings.smoothing}
									onChange={(e) => updateSettings({ smoothing: Number(e.target.value) })}
									className="mt-2 w-full accent-sky-500"
								/>
								<div className="flex justify-between text-[11px] text-slate-400">
									<span>きびきび</span>
									<span>なめらか</span>
								</div>
							</div>
						</CardContent>
					</Card>
				</div>
			</div>
		</div>
	);
}
