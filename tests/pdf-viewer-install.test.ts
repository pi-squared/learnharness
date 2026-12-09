import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const installer = fileURLToPath(new URL("../scripts/install-pdf-viewer.mjs", import.meta.url));

test("the bundled PDF Viewer can be restored without touching the live profile settings or annotations", () => {
	const data = mkdtempSync(join(tmpdir(), "lh-pdf-viewer-"));
	const install = () => execFileSync(process.execPath, [installer], { env: { ...process.env, LH_DATA_DIR: data } });
	try {
		install();
		const plugin = join(data, "plugins", "pdf-viewer");
		const dist = join(plugin, "dist");
		const runtimeFile = join(dist, "main.js");
		const expectedRuntime = readFileSync(runtimeFile);
		const marker = join(dist, ".learnharness-vendor-sha256");
		const expectedMarker = readFileSync(marker);
		assert.equal(install().toString(), "");

		mkdirSync(join(plugin, "data"));
		const annotations = join(plugin, "data", "annotations.json");
		const state = join(data, "plugins-state.json");
		writeFileSync(annotations, '{"annotation":"keep"}');
		writeFileSync(state, '{"enabled":{"pdf-viewer":false}}');
		unlinkSync(runtimeFile);
		install();

		assert.deepEqual(readFileSync(runtimeFile), expectedRuntime);
		assert.deepEqual(readFileSync(marker), expectedMarker);
		assert.equal(readFileSync(annotations, "utf8"), '{"annotation":"keep"}');
		assert.equal(readFileSync(state, "utf8"), '{"enabled":{"pdf-viewer":false}}');
	} finally {
		rmSync(data, { recursive: true, force: true });
	}
});
