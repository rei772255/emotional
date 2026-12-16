import { useEffect, useState } from "react";

export interface GeoPosition {
	lat: number;
	lng: number;
	accuracy: number;
}

/** 画面を開いている間、現在地を追いかける */
export function useGeolocation() {
	const [position, setPosition] = useState<GeoPosition | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!navigator.geolocation || !window.isSecureContext) {
			setError("位置情報は HTTPS か localhost で開くと使えます");
			return;
		}
		const id = navigator.geolocation.watchPosition(
			({ coords }) => {
				setPosition({
					lat: coords.latitude,
					lng: coords.longitude,
					accuracy: coords.accuracy,
				});
				setError(null);
			},
			(e) =>
				setError(
					e.code === e.PERMISSION_DENIED
						? "位置情報の利用を許可してください"
						: "現在地を取得できません"
				),
			{ enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
		);
		return () => navigator.geolocation.clearWatch(id);
	}, []);

	return { position, error };
}
