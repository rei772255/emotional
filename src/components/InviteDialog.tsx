import { Check, KeyRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { clearInvite, readInvite } from "@/lib/invite";
import { normalizeFriendCode } from "@/shared/drops";
import { useSoraStore } from "@/store/useSoraStore";

type Invite = NonNullable<ReturnType<typeof readInvite>>;

/** 招待リンクから開いたとき、参加するか確認する */
export function InviteDialog() {
	const [invite, setInvite] = useState<Invite | null>(() => readInvite());
	const [joinedName, setJoinedName] = useState<string | null>(null);
	const setActiveTab = useSoraStore((s) => s.setActiveTab);

	// 開いたまま別の招待リンクに移ったときも拾う
	useEffect(() => {
		const onHashChange = () => {
			const next = readInvite();
			if (next) setInvite(next);
		};
		window.addEventListener("hashchange", onHashChange);
		return () => window.removeEventListener("hashchange", onHashChange);
	}, []);

	if (!invite && !joinedName) return null;

	const close = () => {
		clearInvite();
		setInvite(null);
		setJoinedName(null);
	};

	const join = () => {
		if (!invite) return;
		const { groups, addGroup, setDropPrefs, setIntroSeen } = useSoraStore.getState();
		const normalized = normalizeFriendCode(invite.code);
		let group = groups.find((g) => normalizeFriendCode(g.code) === normalized);
		if (!group) {
			addGroup(invite.name || "招待されたグループ", invite.code);
			group = useSoraStore.getState().groups.at(-1);
		}
		if (group) setDropPrefs({ activeGroupId: group.id });
		setIntroSeen(true);
		clearInvite();
		setJoinedName(group?.name ?? invite.name);
		setInvite(null);
	};

	return (
		<div
			className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4"
			role="dialog"
			aria-modal="true"
			aria-label="グループへの招待"
		>
			<div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl bg-white p-5 text-center">
				{joinedName !== null ? (
					<>
						<span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
							<Check className="h-6 w-6" />
						</span>
						<p className="text-base font-bold text-slate-900">
							{joinedName ? `「${joinedName}」に参加しました` : "参加しました"}
						</p>
						<p className="text-xs text-slate-500">
							地図で、このグループのスタンプを探せます。近くまで行くと開けます。
						</p>
						<div className="grid w-full grid-cols-2 gap-2">
							<Button variant="outline" onClick={close}>
								閉じる
							</Button>
							<Button
								onClick={() => {
									close();
									setActiveTab("map");
								}}
							>
								地図を見る
							</Button>
						</div>
					</>
				) : (
					<>
						<span className="flex h-12 w-12 items-center justify-center rounded-full bg-sky-100 text-sky-600">
							<KeyRound className="h-6 w-6" />
						</span>
						<p className="text-base font-bold text-slate-900">
							{invite?.name ? `「${invite.name}」に参加しますか？` : "グループに参加しますか？"}
						</p>
						<p className="text-xs text-slate-500">
							参加すると、このグループの人が置いた「グループだけ」のスタンプが地図に出ます。
							あなたが「グループだけ」で置いたスタンプも、このグループの人に見えます。
						</p>
						<div className="grid w-full grid-cols-2 gap-2">
							<Button variant="outline" onClick={close}>
								やめる
							</Button>
							<Button onClick={join}>参加する</Button>
						</div>
					</>
				)}
			</div>
		</div>
	);
}
