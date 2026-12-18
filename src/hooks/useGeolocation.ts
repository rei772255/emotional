import { useEffect } from "react";
import { useSoraStore } from "@/store/useSoraStore";

/**
 * アプリ全体で 1 回だけ呼び、現在地をストアに入れ続ける。
 * enabled が false の間は許可を求めない (初回の説明を読んでから求めるため)
 */
export function useGeolocationWatcher(enabled: boolean) {
	const setGeo = useSoraStore((s) => s.setGeo);

	useEffect(() => {
		if (!enabled) return;
		if (!navigator.geolocation || !window.isSecureContext) {
			setGeo(null, "位置情報は HTTPS か localhost で開くと使えます");
			return;
		}
		const id = navigator.geolocation.watchPosition(
			({ coords }) =>
				setGeo({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }, null),
			(e) =>
				setGeo(
					null,
					e.code === e.PERMISSION_DENIED
						? "位置情報の利用を許可してください"
						: "現在地を取得できません"
				),
			{ enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
		);
		return () => navigator.geolocation.clearWatch(id);
	}, [enabled, setGeo]);
}
