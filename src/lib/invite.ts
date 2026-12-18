import { FRIEND_CODE_MIN } from "@/shared/drops";

const NAME_MAX = 16;
const CODE_MAX = 32;

interface Invite {
	code: string;
	name: string;
}

/**
 * 招待リンク。あいことばは # 以降に入れる。
 * # 以降はサーバーにも、リンク先の他サイトにも送られない。
 */
export function inviteUrl(group: Invite): string {
	const url = new URL("/", location.origin);
	url.hash = new URLSearchParams({ join: group.code, name: group.name }).toString();
	return url.toString();
}

/** いま開いているページが招待リンクなら、その内容を返す */
export function readInvite(): Invite | null {
	const params = new URLSearchParams(location.hash.replace(/^#/, ""));
	const code = params.get("join")?.trim() ?? "";
	if (code.length < FRIEND_CODE_MIN || code.length > CODE_MAX) return null;
	return { code, name: (params.get("name") ?? "").trim().slice(0, NAME_MAX) };
}

export function clearInvite() {
	history.replaceState(null, "", location.pathname + location.search);
}

/** 共有シートで招待リンクを送る。使えない端末ではリンクをコピーする */
export async function shareInvite(group: Invite): Promise<string | null> {
	const url = inviteUrl(group);
	const text = `Map onの「${group.name}」に参加しよう。同じ場所に行くと、置いてあるスタンプが見られるよ`;
	if (navigator.share) {
		try {
			await navigator.share({ title: "Map onへの招待", text, url });
			return null;
		} catch (error) {
			if (error instanceof DOMException && error.name === "AbortError") return null;
		}
	}
	try {
		await navigator.clipboard.writeText(`${text}\n${url}`);
		return "招待リンクをコピーしました。LINEなどに貼り付けてください";
	} catch {
		return `招待リンク: ${url}`;
	}
}
