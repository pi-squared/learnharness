import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const archivePath = fileURLToPath(new URL("../vendor/pdf-viewer/pdf-viewer-98655f9.tar.gz", import.meta.url));
const wrapperPath = fileURLToPath(new URL("./pdf-viewer-backend.cjs", import.meta.url));
const stamp = ".learnharness-vendor-sha256";
const distributionFiles = ["manifest.json", "backend.cjs", "backend.vendor.cjs", "main.js", "styles.css", "assets/pdf.worker.min.js"];

const dataDirectory = process.env.LH_DATA_DIR;
if (!dataDirectory || !path.isAbsolute(dataDirectory)) throw new Error("Set LH_DATA_DIR to the absolute path of the LearnHarness profile data directory.");

const archive = readFileSync(archivePath);
const expected = readFileSync(`${archivePath}.sha256`, "utf8").trim();
if (createHash("sha256").update(archive).digest("hex") !== expected) throw new Error("The bundled PDF Viewer archive failed its checksum.");
const version = createHash("sha256").update(archive).update(readFileSync(wrapperPath)).digest("hex");

const pluginDirectory = path.join(dataDirectory, "plugins", "pdf-viewer");
const installed = path.join(pluginDirectory, "dist");
const marker = path.join(installed, stamp);
if (existsSync(installed) && !existsSync(marker)) throw new Error("PDF Viewer already has a separately installed distribution in this profile.");
if (existsSync(marker) && readFileSync(marker, "utf8").trim() === version
	&& distributionFiles.every(file => existsSync(path.join(installed, file)))) process.exit(0);

mkdirSync(pluginDirectory, { recursive: true });
const stage = mkdtempSync(path.join(pluginDirectory, ".install-"));
const staged = path.join(stage, "dist");
const previous = path.join(stage, "previous");
let preserveBackup = false;
try {
	execFileSync("tar", ["-xzf", "-", "-C", stage, "./dist"], { input: archive });
	renameSync(path.join(staged, "backend.cjs"), path.join(staged, "backend.vendor.cjs"));
	copyFileSync(wrapperPath, path.join(staged, "backend.cjs"));
	writeFileSync(path.join(staged, stamp), `${version}\n`);
	if (existsSync(installed)) renameSync(installed, previous);
	try {
		renameSync(staged, installed);
	} catch (error) {
		if (existsSync(previous)) {
			try {
				renameSync(previous, installed);
			} catch (restoreError) {
				preserveBackup = true;
				throw new AggregateError([error, restoreError], `PDF Viewer could not be restored. The previous distribution is in ${previous}.`);
			}
		}
		throw error;
	}
	console.log("Installed the bundled PDF Viewer in the LearnHarness profile.");
} finally {
	if (!preserveBackup) rmSync(stage, { recursive: true, force: true });
}
