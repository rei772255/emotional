import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [react(), tailwindcss()],
	resolve: {
		alias: {
			"@": path.resolve(__dirname, "./src"),
		},
	},
	server: {
		// `npm run dev` のときは、別ターミナルの `npm run dev:api` に API を中継する
		proxy: { "/api": "http://localhost:8787" },
	},
	build: {
		outDir: "dist",
		emptyOutDir: true,
	},
});
