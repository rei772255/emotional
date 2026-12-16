import { Copy, Download, Share2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { copyStamp, downloadStamp, shareStamp } from "@/lib/share";

export function StampActions({ image }: { image: string }) {
	const [notice, setNotice] = useState<string | null>(null);

	return (
		<div className="flex w-full flex-col gap-1.5">
			<div className="grid grid-cols-3 gap-1.5">
				<Button onClick={() => void shareStamp(image).then(setNotice)}>
					<Share2 className="h-4 w-4" />
					送る
				</Button>
				<Button variant="secondary" onClick={() => void copyStamp(image).then(setNotice)}>
					<Copy className="h-4 w-4" />
					コピー
				</Button>
				<Button variant="secondary" onClick={() => downloadStamp(image)}>
					<Download className="h-4 w-4" />
					保存
				</Button>
			</div>
			{notice && <p className="text-center text-[11px] text-slate-500">{notice}</p>}
		</div>
	);
}
