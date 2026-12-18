/**
 * iPhone は「動きと方向」の利用に許可が要り、ボタンを押した直接の操作の中で尋ねる必要がある。
 * それ以外の端末は許可が要らないので true。
 */
export async function requestMotionPermission(): Promise<boolean> {
	const api = DeviceOrientationEvent as unknown as {
		requestPermission?: () => Promise<"granted" | "denied">;
	};
	if (typeof api.requestPermission !== "function") return true;
	try {
		return (await api.requestPermission()) === "granted";
	} catch {
		return false;
	}
}
