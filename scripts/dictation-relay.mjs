import { createServer } from "node:http";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

// Each deployment runner starts from its own release directory.
const appModule = (name) => pathToFileURL(resolve(name));
const WebSocket = createRequire(appModule("package.json"))("ws");
const { WebSocketServer } = WebSocket;
const { deepgramListenUrl, isDictationLanguage } = await import(appModule("src/core/dictation.ts"));
const { appPath } = await import(appModule("lib/app-path.ts"));

const relayPort = Number(process.env.LH_DICTATION_RELAY_PORT ?? process.env.LH_PAPERS_DICTATION_RELAY_PORT);
const appPort = Number(process.env.LH_DICTATION_APP_PORT ?? process.env.LH_PAPERS_APP_PORT);
for (const port of [appPort, relayPort]) {
	if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid dictation relay port configuration");
}
const appOrigin = `http://127.0.0.1:${appPort}`;
const publicOrigin = `https://${process.env.LH_ALLOWED_HOSTS}`;
const maxStreams = 8;
const maxBufferedBytes = 1024 * 1024;
const closeStream = JSON.stringify({ type: "CloseStream" });
const sockets = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
let streams = 0;

function refuse(socket, status) {
	if (socket.writable && !socket.writableEnded) {
		socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
	}
}

function forward(destination, data, binary) {
	if (destination.readyState !== WebSocket.OPEN) return;
	if (destination.bufferedAmount >= maxBufferedBytes) {
		destination.close(1011);
		return;
	}
	destination.send(data, { binary }, (error) => {
		if (error) destination.terminate();
	});
}

const server = createServer((_request, response) => response.writeHead(426).end());
server.on("upgrade", (request, socket, head) => {
	socket.on("error", () => socket.destroy());
	const url = URL.parse(request.url, appOrigin);
	const language = url?.searchParams.get("language");
	if (url?.pathname !== "/dictation" || request.headers.upgrade?.toLowerCase() !== "websocket" || !isDictationLanguage(language)) {
		return refuse(socket, "400 Bad Request");
	}
	// The Azure gateway authenticates the browser. This listener is loopback-only.
	if (request.headers.origin !== publicOrigin && request.headers.origin !== appOrigin) return refuse(socket, "403 Forbidden");
	if (streams >= maxStreams) return refuse(socket, "503 Service Unavailable");

	streams++;
	const disconnected = new AbortController();
	let upstream;
	let browser;
	socket.once("close", () => {
		streams--;
		disconnected.abort();
		upstream?.terminate();
	});

	// Reuse the server-side key lookup and grant route. The browser receives
	// only the stream, and the provider hostname and parameters are fixed here.
	const signal = AbortSignal.any([disconnected.signal, AbortSignal.timeout(8000)]);
	void (async () => {
		const grant = await fetch(appOrigin + appPath("/api/stt/token"), { signal });
		if (!grant.ok) throw new Error(`token grant HTTP ${grant.status}`);
		const { token } = await grant.json();
		if (typeof token !== "string" || !token) throw new Error("missing token");
		if (disconnected.signal.aborted) return;

		upstream = new WebSocket(deepgramListenUrl(language), {
			headers: { Authorization: `Bearer ${token}` },
			handshakeTimeout: 8000,
			maxPayload: 1024 * 1024,
			perMessageDeflate: false,
		});
		upstream.on("error", () => {
			if (!disconnected.signal.aborted) console.warn("Dictation relay could not communicate with Deepgram");
		});
		upstream.on("close", (code) => {
			if (browser) browser.close(code === 1000 ? 1000 : 1011);
			else refuse(socket, "502 Bad Gateway");
		});
		upstream.on("message", (data, binary) => {
			if (browser) forward(browser, data, binary);
		});
		upstream.once("open", () => {
			try {
				sockets.handleUpgrade(request, socket, head, (client) => {
					browser = client;
					browser.on("error", () => browser.terminate());
					browser.on("message", (data, binary) => {
						if ((binary && data.length === 0) || (!binary && data.toString() !== closeStream)) {
							browser.close(1008);
							return;
						}
						forward(upstream, data, binary);
					});
				});
			} catch {
				socket.destroy();
			}
		});
	})().catch(() => {
		if (disconnected.signal.aborted) return;
		console.warn("Dictation relay could not obtain a Deepgram token");
		refuse(socket, "502 Bad Gateway");
	});
});

server.listen(relayPort, "127.0.0.1");
