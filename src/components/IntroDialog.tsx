import { Button } from "@/components/ui/button";
import { UNLOCK_RADIUS_M } from "@/shared/drops";
import { useSoraStore } from "@/store/useSoraStore";

const STEPS = [
	{ emoji: "✏️", title: "指でテキトーに描く", note: "絵が下手でも大丈夫" },
	{ emoji: "✨", title: "AIがおもしろスタンプに変身", note: "気に入らなければやり直せます" },
	{
		emoji: "📍",
		title: "今いる場所に置く",
		note: `${UNLOCK_RADIUS_M}m以内まで来た人だけが開けます`,
	},
];

/** 初めて開いたときだけ。位置情報の許可は、この説明のあとに求める */
export function IntroDialog() {
	const introSeen = useSoraStore((s) => s.introSeen);
	const setIntroSeen = useSoraStore((s) => s.setIntroSeen);

	if (introSeen) return null;

	return (
		<div
			className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/60 p-4"
			role="dialog"
			aria-modal="true"
			aria-label="Map onの使い方"
		>
			<div className="flex w-full max-w-sm flex-col gap-4 rounded-2xl bg-white p-5">
				<div className="text-center">
					<h2 className="text-lg font-extrabold text-slate-900">落書きを、その場所に置こう</h2>
					<p className="mt-1 text-xs text-slate-500">友だちが現地に来たときの、ちょっとしたサプライズに</p>
				</div>
				<ol className="flex flex-col gap-2.5">
					{STEPS.map((step, index) => (
						<li key={step.title} className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
							<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-lg shadow-xs">
								{step.emoji}
							</span>
							<span className="min-w-0">
								<span className="block text-sm font-bold text-slate-900">
									{index + 1}. {step.title}
								</span>
								<span className="block text-xs text-slate-500">{step.note}</span>
							</span>
						</li>
					))}
				</ol>
				<p className="text-center text-[11px] text-slate-400">
					現在地を使います。このあと許可を求められたら「許可」を選んでください。
				</p>
				<Button size="lg" onClick={() => setIntroSeen(true)}>
					はじめる
				</Button>
			</div>
		</div>
	);
}
