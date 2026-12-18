import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requestMotionPermission } from "@/lib/ar";
import { useSoraStore } from "@/store/useSoraStore";

/** スタンプを現実の景色に浮かべるカメラ画面を開く */
export function ArButton({ image, message }: { image: string; message: string }) {
	const setArStamp = useSoraStore((s) => s.setArStamp);

	return (
		<Button
			variant="outline"
			className="w-full"
			onClick={async () => {
				// iPhone の許可ダイアログは、押した直後でないと出せない
				const motion = await requestMotionPermission();
				setArStamp({ image, message, motion });
			}}
		>
			<Camera className="h-4 w-4" />
			カメラで見る
		</Button>
	);
}
