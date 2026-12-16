import { SlidersHorizontal, Sparkles, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useSoraStore } from "@/store/useSoraStore";

const AVATAR_OPTIONS = ["☁️", "🎨", "✨", "🌈", "🐱", "🌙", "🫧", "🚀"];

export function ProfileView() {
	const profile = useSoraStore((s) => s.profile);
	const updateProfile = useSoraStore((s) => s.updateProfile);
	const settings = useSoraStore((s) => s.settings);
	const updateSettings = useSoraStore((s) => s.updateSettings);

	return (
		<div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-3 pb-24 pt-3">
			{/* ローカルプロフィール設定 */}
			<Card>
				<CardHeader className="pb-2">
					<div className="flex items-center justify-between">
						<div className="flex items-center gap-2 text-sm font-bold text-slate-900">
							<User className="h-4 w-4 text-sky-500" />
							ローカルプロフィール
						</div>
						<Badge variant="sky">localStorage保存</Badge>
					</div>
				</CardHeader>
				<CardContent className="flex flex-col gap-3">
					<div>
						<div className="mb-1.5 text-xs font-semibold text-slate-600">アイコン</div>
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
						<span className="text-xs font-semibold text-slate-600">表示名</span>
						<input
							type="text"
							value={profile.displayName}
							onChange={(e) => updateProfile({ displayName: e.target.value })}
							maxLength={24}
							className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-sky-400 focus:bg-white"
						/>
					</label>

					<label className="flex flex-col gap-1">
						<span className="text-xs font-semibold text-slate-600">ハンドル</span>
						<input
							type="text"
							value={profile.handle}
							onChange={(e) => updateProfile({ handle: e.target.value })}
							maxLength={24}
							className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-sky-400 focus:bg-white"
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

			{/* 空中描画・カメラ設定 */}
			<Card>
				<CardHeader className="pb-2">
					<div className="flex items-center gap-2 text-sm font-bold text-slate-900">
						<SlidersHorizontal className="h-4 w-4 text-sky-500" />
						空中描画・表示設定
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

			{/* ロードマップ確認カード */}
			<Card className="border-dashed border-slate-200 bg-slate-50/70">
				<CardContent className="flex flex-col gap-2 p-4">
					<div className="flex items-center gap-2 text-xs font-bold text-slate-700">
						<Sparkles className="h-4 w-4 text-sky-500" />
						開発ステータス
					</div>
					<div className="flex flex-wrap gap-1.5">
						<Badge variant="emerald">Phase 1: UI・基本画面 完了</Badge>
						<Badge variant="emerald">Phase 2: カメラ・手認識・空中描画 完了</Badge>
						<Badge variant="emerald">Phase 3: スタンプ作成・配置・編集 完了</Badge>
						<Badge variant="secondary">Phase 4: 作品保存・ギャラリー・書き出し</Badge>
					</div>
				</CardContent>
			</Card>
		</div>
	);
}
