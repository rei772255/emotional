// カメラ越しに、地面基準の方角にあるものが画面のどこに見えるかを計算する。
// 端末の向きは DeviceOrientation (alpha/beta/gamma) で与える。画面は縦向き前提。

export type Vec3 = [number, number, number];
/** 行優先の 3x3 回転行列。端末の座標 → 地面基準 (X=東, Y=北, Z=上) */
export type Matrix3 = [number, number, number, number, number, number, number, number, number];

const rad = (deg: number) => (deg * Math.PI) / 180;

/** W3C DeviceOrientation の Z-X'-Y'' 回転 */
export function rotationMatrix(alpha: number, beta: number, gamma: number): Matrix3 {
	const x = rad(beta);
	const y = rad(gamma);
	const z = rad(alpha);
	const cX = Math.cos(x);
	const cY = Math.cos(y);
	const cZ = Math.cos(z);
	const sX = Math.sin(x);
	const sY = Math.sin(y);
	const sZ = Math.sin(z);
	return [
		cZ * cY - sZ * sX * sY,
		-cX * sZ,
		cY * sZ * sX + cZ * sY,
		cY * sZ + cZ * sX * sY,
		cZ * cX,
		sZ * sY - cZ * cY * sX,
		-cX * sY,
		sX,
		cX * cY,
	];
}

/** 背面カメラが向いている方角 (地面基準) */
export function cameraForward(m: Matrix3): Vec3 {
	return [-m[2], -m[5], -m[8]];
}

/** 地面基準の方角を、端末の座標 (x=右, y=上, z=画面から手前) に直す */
function toDevice(m: Matrix3, d: Vec3): Vec3 {
	return [
		m[0] * d[0] + m[3] * d[1] + m[6] * d[2],
		m[1] * d[0] + m[4] * d[1] + m[7] * d[2],
		m[2] * d[0] + m[5] * d[1] + m[8] * d[2],
	];
}

export interface Projection {
	/** 画面上の位置 (px)。カメラの後ろ側のときは画面中央 */
	x: number;
	y: number;
	/** カメラの前方にある (画面の外でも true) */
	inFront: boolean;
	/** 画面の外にあるとき、画面上でどちらを向けば見つかるか (右=0, 下=π/2) */
	arrow: number;
}

/**
 * 方角 d を画面に映す。
 * verticalFovDeg は縦向きで見たときの縦方向の画角。一般的なスマホの背面カメラで 65 度前後。
 */
export function project(
	m: Matrix3,
	d: Vec3,
	width: number,
	height: number,
	verticalFovDeg = 65
): Projection {
	const [dx, dy, dz] = toDevice(m, d);
	const depth = -dz;
	const arrow = Math.atan2(-dy, dx);
	if (depth <= 0.05) return { x: width / 2, y: height / 2, inFront: false, arrow };
	const focal = height / 2 / Math.tan(rad(verticalFovDeg) / 2);
	return {
		x: width / 2 + (focal * dx) / depth,
		y: height / 2 - (focal * dy) / depth,
		inFront: true,
		arrow,
	};
}
