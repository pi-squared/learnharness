/** Public mount point, fixed by Next at build time. Keep root deployments unchanged. */
export function normalizeBasePath(value: string | undefined): string {
	if (!value || value === "/") return "";
	const base = value.replace(/\/+$/, "");
	if (!/^\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/.test(base)) {
		throw new Error("LH_BASE_PATH must be an absolute path such as /learnharness, without query or fragment.");
	}
	return base;
}

export const APP_BASE_PATH = normalizeBasePath(process.env.NEXT_PUBLIC_BASE_PATH);

/** Prefix app-owned root paths; leave external, relative and already-prefixed URLs alone. */
export function appPath(path: string, base = APP_BASE_PATH): string {
	if (!base || !path.startsWith("/") || path.startsWith("//")) return path;
	if (path === base || path.startsWith(`${base}/`) || path.startsWith(`${base}?`) || path.startsWith(`${base}#`)) return path;
	return `${base}${path}`;
}

/** Browser pathname values include the mount; Next router values do not. */
export function stripAppPath(path: string, base = APP_BASE_PATH): string {
	if (!base) return path;
	if (path === base) return "/";
	return path.startsWith(`${base}/`) || path.startsWith(`${base}?`) || path.startsWith(`${base}#`) ? path.slice(base.length) : path;
}

/** Only app-owned string paths need adapting. Request/URL objects retain their semantics. */
export const appFetch: typeof globalThis.fetch = (input, init) =>
	globalThis.fetch(typeof input === "string" ? appPath(input) : input, init);
