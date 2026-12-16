import { Heart, Pencil, Sparkles, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { useSoraStore } from "@/store/useSoraStore";

export function HomeView() {
	const profile = useSoraStore((s) => s.profile);
	const posts = useSoraStore((s) => s.posts);
	const toggleLike = useSoraStore((s) => s.toggleLike);
	const deleteLocalPost = useSoraStore((s) => s.deleteLocalPost);
	const setActiveTab = useSoraStore((s) => s.setActiveTab);

	const totalLikes = posts.reduce((acc, p) => acc + p.likes, 0);

	return (
		<div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-3 pb-24 pt-3">
			{/* プロフィール風ヘッダーカード */}
			<Card className="overflow-hidden border-sky-100 bg-gradient-to-br from-sky-50 via-white to-indigo-50/40">
				<CardContent className="flex items-center gap-3.5 p-4">
					<div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl shadow-xs ring-1 ring-sky-100">
						{profile.avatarEmoji}
					</div>
					<div className="min-w-0 flex-1">
						<div className="flex items-center gap-2">
							<h2 className="truncate text-base font-bold text-slate-900">
								{profile.displayName}
							</h2>
							<Badge variant="sky">ローカル専用</Badge>
						</div>
						<p className="truncate text-xs text-slate-500">{profile.handle}</p>
						<p className="mt-1 line-clamp-2 text-xs text-slate-600">{profile.bio}</p>
					</div>
				</CardContent>
				<div className="grid grid-cols-3 border-t border-sky-100/80 bg-white/70 px-4 py-2.5 text-center">
					<div>
						<div className="text-sm font-bold text-slate-900">{posts.length}</div>
						<div className="text-[11px] text-slate-500">ローカル投稿</div>
					</div>
					<div>
						<div className="text-sm font-bold text-slate-900">{totalLikes}</div>
						<div className="text-[11px] text-slate-500">いいね</div>
					</div>
					<div className="flex items-center justify-center">
						<Button size="sm" onClick={() => setActiveTab("studio")} className="w-full">
							<Pencil className="h-3.5 w-3.5" />
							空に描く
						</Button>
					</div>
				</div>
			</Card>

			{/* クイックスタートバナー */}
			<button
				type="button"
				onClick={() => setActiveTab("studio")}
				className="group flex items-center justify-between rounded-2xl border border-sky-200/80 bg-white px-4 py-3 text-left shadow-xs transition hover:border-sky-300 hover:bg-sky-50/40 active:scale-[0.99] cursor-pointer"
			>
				<div className="flex items-center gap-3">
					<div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500 text-white shadow-xs transition group-hover:scale-105">
						<Sparkles className="h-5 w-5" />
					</div>
					<div>
						<div className="text-sm font-bold text-slate-900">人差し指で空中描画をはじめよう</div>
						<div className="text-xs text-slate-500">
							カメラの手認識・タッチどちらでもすぐに描けます
						</div>
					</div>
				</div>
				<span className="text-xs font-semibold text-sky-600">ひらく →</span>
			</button>

			{/* SNS風ローカル投稿フィード */}
			<div className="flex items-center justify-between px-1">
				<h3 className="text-xs font-bold tracking-wider text-slate-500">マイタイムライン</h3>
				<span className="text-[11px] text-slate-400">この端末内だけに保存されます</span>
			</div>

			{posts.length === 0 ? (
				<Card className="p-8 text-center">
					<p className="text-sm font-semibold text-slate-600">まだ作品カードがありません</p>
					<p className="mt-1 text-xs text-slate-400">
						「描く」タブで描いた作品をローカルフィードに飾れます
					</p>
					<Button className="mt-4" onClick={() => setActiveTab("studio")}>
						最初の作品を描く
					</Button>
				</Card>
			) : (
				<div className="flex flex-col gap-4">
					{posts.map((post) => (
						<Card key={post.id} className="overflow-hidden">
							<CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
								<div className="flex items-center gap-2.5">
									<div className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-50 text-lg ring-1 ring-sky-100">
										{profile.avatarEmoji}
									</div>
									<div>
										<div className="flex items-center gap-1.5">
											<span className="text-sm font-bold text-slate-900">
												{profile.displayName}
											</span>
											{post.isSample && <Badge variant="secondary">サンプル</Badge>}
										</div>
										<div className="text-[11px] text-slate-400">
											{profile.handle} · {post.createdAt}
										</div>
									</div>
								</div>
								<Button
									variant="ghost"
									size="icon"
									aria-label="カードを削除"
									onClick={() => deleteLocalPost(post.id)}
									className="h-8 w-8 text-slate-400 hover:text-rose-500"
								>
									<Trash2 className="h-4 w-4" />
								</Button>
							</CardHeader>

							<div className="px-4">
								<div className="overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
									<img
										src={post.imageDataUrl}
										alt={post.title}
										className="aspect-[4/3] w-full object-contain"
									/>
								</div>
							</div>

							<CardContent className="pt-3 pb-2">
								<h4 className="text-sm font-bold text-slate-900">{post.title}</h4>
								{post.caption && (
									<p className="mt-1 text-xs leading-relaxed text-slate-600">{post.caption}</p>
								)}
								{post.tags.length > 0 && (
									<div className="mt-2 flex flex-wrap gap-1.5">
										{post.tags.map((tag) => (
											<span
												key={tag}
												className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
											>
												#{tag}
											</span>
										))}
									</div>
								)}
							</CardContent>

							<CardFooter className="justify-between border-t border-slate-100 pt-2.5 pb-3">
								<button
									type="button"
									onClick={() => toggleLike(post.id)}
									className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition active:scale-95 cursor-pointer ${
										post.liked
											? "bg-rose-50 text-rose-500"
											: "bg-slate-50 text-slate-500 hover:bg-slate-100"
									}`}
								>
									<Heart
										className={`h-4 w-4 transition ${
											post.liked ? "fill-rose-500 text-rose-500 scale-110" : ""
										}`}
									/>
									<span>{post.likes}</span>
								</button>
								<span className="text-[11px] text-slate-400">
									ストローク: {post.strokeCount}
									{typeof post.stampCount === "number" && post.stampCount > 0
										? ` · スタンプ: ${post.stampCount}`
										: ""}
								</span>
							</CardFooter>
						</Card>
					))}
				</div>
			)}
		</div>
	);
}
