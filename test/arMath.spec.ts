import { describe, expect, it } from "vitest";
import { cameraForward, project, rotationMatrix } from "../src/shared/arMath";

const W = 390;
const H = 844;
/** 端末を縦に立てて、真北を向いた状態 */
const upright = (alpha = 0, beta = 90, gamma = 0) => rotationMatrix(alpha, beta, gamma);

describe("arMath", () => {
	it("縦に立てて北向きなら、カメラは真北の水平を向く", () => {
		const [x, y, z] = cameraForward(upright());
		expect(x).toBeCloseTo(0);
		expect(y).toBeCloseTo(1);
		expect(z).toBeCloseTo(0);
	});

	it("向いている方角にあるものは画面の中央に映る", () => {
		const m = upright(30, 80, 0);
		const p = project(m, cameraForward(m), W, H);
		expect(p.inFront).toBe(true);
		expect(p.x).toBeCloseTo(W / 2);
		expect(p.y).toBeCloseTo(H / 2);
	});

	it("左へ向きを変える(alpha が増える)と、ものは右へ動く", () => {
		const anchor = cameraForward(upright(0));
		const right = project(upright(10), anchor, W, H);
		const left = project(upright(-10), anchor, W, H);
		expect(right.x).toBeGreaterThan(W / 2 + 50);
		expect(left.x).toBeLessThan(W / 2 - 50);
		expect(right.y).toBeCloseTo(H / 2, 0);
	});

	it("上を向くと、ものは下へ動く", () => {
		const anchor = cameraForward(upright(0, 90));
		const lookUp = project(upright(0, 100), anchor, W, H);
		const lookDown = project(upright(0, 80), anchor, W, H);
		expect(lookUp.y).toBeGreaterThan(H / 2 + 50);
		expect(lookDown.y).toBeLessThan(H / 2 - 50);
	});

	it("真後ろに向くと、画面の外になり、向きを示す矢印が出せる", () => {
		const anchor = cameraForward(upright(0));
		const behind = project(upright(180), anchor, W, H);
		expect(behind.inFront).toBe(false);
		const side = project(upright(90), anchor, W, H);
		expect(side.inFront).toBe(false);
		// 左へ90度向いたので、ものは右手にある
		expect(Math.cos(side.arrow)).toBeGreaterThan(0.9);
	});

	it("画角の端 (縦65度の半分) で、ものは画面の端に映る", () => {
		const anchor = cameraForward(upright(0, 90));
		const edge = project(upright(0, 90 + 32.5), anchor, W, H);
		expect(edge.y).toBeCloseTo(H, 0);
	});
});
