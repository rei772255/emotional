import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig(async () => {
	const migrations = await readD1Migrations(path.join(import.meta.dirname, "migrations"));
	return {
		plugins: [
			cloudflareTest({
				wrangler: { configPath: "./wrangler.jsonc" },
				// Workers AI はログインと課金が必要なので、テストでは接続しない
				remoteBindings: false,
				miniflare: { bindings: { TEST_MIGRATIONS: migrations } },
			}),
		],
	};
});
