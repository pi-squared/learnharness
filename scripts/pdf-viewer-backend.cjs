"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const viewer = require("./backend.vendor.cjs");

exports.activate = (ctx) => viewer.activate({
	...ctx,
	handle(name, handler) {
		if (name !== "read-pdf") return ctx.handle(name, handler);
		return ctx.handle(name, async (input) => {
			const dataDirectory = process.env.LH_DATA_DIR;
			if (!dataDirectory || typeof input?.path !== "string" || !path.isAbsolute(input.path)) {
				throw new Error("Choose a PDF uploaded through this app.");
			}
			const uploads = await fs.realpath(path.join(dataDirectory, "attachments"));
			const pdf = await fs.realpath(input.path);
			if (!pdf.startsWith(uploads + path.sep)) {
				throw new Error("Choose a PDF uploaded through this app.");
			}
			return handler({ path: pdf });
		});
	},
});
