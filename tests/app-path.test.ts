import assert from "node:assert/strict";
import { test } from "node:test";

const previous = process.env.NEXT_PUBLIC_BASE_PATH;
process.env.NEXT_PUBLIC_BASE_PATH = "/learnharness";
const { appFetch, appPath, normalizeBasePath, stripAppPath } = await import("../lib/app-path.ts");
if (previous === undefined) delete process.env.NEXT_PUBLIC_BASE_PATH;
else process.env.NEXT_PUBLIC_BASE_PATH = previous;

test("mounted app paths preserve query strings, hashes and prefix boundaries", () => {
	assert.equal(appPath("/api/chats?mode=teach#first"), "/learnharness/api/chats?mode=teach#first");
	assert.equal(appPath("/learnharness/api/events"), "/learnharness/api/events");
	assert.equal(appPath("/learnharness-extra"), "/learnharness/learnharness-extra");
	assert.equal(appPath("/api/events", ""), "/api/events");
	assert.equal(stripAppPath("/learnharness/chat/one"), "/chat/one");
	assert.equal(stripAppPath("/learnharness"), "/");
	assert.equal(stripAppPath("/learnharness-extra/chat/one"), "/learnharness-extra/chat/one");
});

test("external, scheme-relative, data and relative URLs remain untouched", () => {
	for (const url of ["https://api.openai.com/v1", "//example.org/file", "data:image/png;base64,AA", "./image.svg", "#section"]) {
		assert.equal(appPath(url), url);
	}
});

test("mount configuration rejects origins, traversal and ambiguous delimiters", () => {
	assert.equal(normalizeBasePath(undefined), "");
	assert.equal(normalizeBasePath("/"), "");
	assert.equal(normalizeBasePath("/learnharness/"), "/learnharness");
	for (const value of ["https://example.org/app", "//example.org", "app", "/../app", "/app?q=1", "/app#one", "/app//nested"]) {
		assert.throws(() => normalizeBasePath(value));
	}
});

test("browser transport prefixes local requests while preserving POST payload and abort signal", async () => {
	const original = globalThis.fetch;
	const calls: Parameters<typeof fetch>[] = [];
	const reply = new Response("{}", { status: 200 });
	globalThis.fetch = async (...args) => { calls.push(args); return reply; };
	try {
		const init: RequestInit = { method: "POST", body: "lesson", signal: new AbortController().signal };
		assert.equal(await appFetch("/api/chat", init), reply);
		assert.equal(calls[0]?.[0], "/learnharness/api/chat");
		assert.equal(calls[0]?.[1], init);
		const request = new Request("https://example.org/resource");
		await appFetch(request);
		assert.equal(calls[1]?.[0], request);
	} finally { globalThis.fetch = original; }
});
