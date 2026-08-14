// dsh-file-explorer — host half.
//
// Registers one exact webserver route (POST /plugins/file-explorer/fs) that
// lists one directory level with BOTH files and directories. The browser
// bundle calls it directly; it exists because the shipped `host.listDirectory`
// wire returns directories only, and a file directory needs files too.
//
// CSRF posture mirrors the /api gateway: only POST with `content-type:
// application/json` is accepted, so a cross-origin page is forced into a CORS
// preflight this server never answers. The GUI page itself is same-origin and
// passes unencumbered.
import { join, resolve, sep } from "node:path";
import { homedir } from "node:os";
import { readdir, stat } from "node:fs/promises";

/** Stable Cordis plugin name. */
export const name = "file-explorer";
/** Services required before the route can mount. */
export const inject = ["webServer"];

/** Cap on entries per level (name-sorted tail cut); mirrors the built-in browse bound. */
const MAX_ENTRIES = 5000;
/** Request body cap — the payload is one path string. */
const MAX_BODY_BYTES = 64 * 1024;

/** Hidden convention: dot-prefixed on POSIX; everything is visible on Windows. */
function isHidden(name) {
	return process.platform !== "win32" && name.startsWith(".");
}

/** Collect the request body as text, bounded. */
function readBody(req) {
	return new Promise((resolveBody, rejectBody) => {
		const chunks = [];
		let size = 0;
		req.on("data", (chunk) => {
			size += chunk.length;
			if (size > MAX_BODY_BYTES) {
				rejectBody(new Error("body too large"));
				req.destroy();
				return;
			}
			chunks.push(chunk);
		});
		req.on("end", () => resolveBody(Buffer.concat(chunks).toString("utf8")));
		req.on("error", rejectBody);
	});
}

/** Classify one dirent into 'dir' | 'file', resolving symlinks to their target kind. */
async function classify(entry, base) {
	if (entry.isDirectory()) return "dir";
	if (entry.isFile()) return "file";
	if (entry.isSymbolicLink()) {
		try {
			const target = await stat(join(base, entry.name));
			return target.isDirectory() ? "dir" : "file";
		} catch {
			return "file";
		}
	}
	return null;
}

/** Write a JSON response. */
function json(res, status, value) {
	res.writeHead(status, {
		"content-type": "application/json; charset=utf-8",
		"cache-control": "no-store"
	});
	res.end(JSON.stringify(value));
}

/** List one directory level; throws with a `.code` for client-facing errors. */
async function listLevel(target) {
	const dirents = await readdir(target, { withFileTypes: true });
	const dirs = [];
	const files = [];
	for (const entry of dirents) {
		const kind = await classify(entry, target);
		if (kind === null) continue;
		(kind === "dir" ? dirs : files).push({
			name: entry.name,
			path: join(target, entry.name),
			kind,
			hidden: isHidden(entry.name)
		});
	}
	const byName = (a, b) => a.name.localeCompare(b.name, void 0, { numeric: true, sensitivity: "base" });
	dirs.sort(byName);
	files.sort(byName);
	const entries = [...dirs, ...files];
	return {
		path: target,
		home: homedir(),
		entries: entries.slice(0, MAX_ENTRIES),
		truncated: entries.length > MAX_ENTRIES
	};
}

/** Plugin body: mount the fs route. */
export function apply(ctx) {
	ctx.effect(() => ctx.webServer.register({
		kind: "exact",
		path: "/plugins/file-explorer/fs",
		handler: async (req, res) => {
			if (req.method !== "POST") {
				res.writeHead(405);
				res.end();
				return;
			}
			const mediaType = (req.headers["content-type"] ?? "").split(";", 1)[0]?.trim().toLowerCase();
			if (mediaType !== "application/json") {
				res.writeHead(415);
				res.end();
				return;
			}
			let payload = {};
			try {
				const raw = await readBody(req);
				payload = raw === "" ? {} : JSON.parse(raw);
			} catch {
				res.writeHead(400);
				res.end();
				return;
			}
			if (payload === null || typeof payload !== "object") {
				json(res, 200, { error: "bad request" });
				return;
			}
			// Drive/root selection page ("This PC"): the "up" target from any drive root.
			if (payload.op === "drives") {
				try {
					json(res, 200, {
						kind: "drives",
						path: "(drives)",
						home: homedir(),
						drives: await listDrives()
					});
				} catch (error) {
					json(res, 200, { error: error instanceof Error ? error.message : String(error) });
				}
				return;
			}
			if (payload.path !== void 0 && (typeof payload.path !== "string" || payload.path === "")) {
				json(res, 200, { error: "path must be a non-empty string" });
				return;
			}
			// Absent path lists the host account's home directory (same contract as
			// the built-in `host.listDirectory` browse capability).
			const target = typeof payload.path === "string" && payload.path !== "" ? resolve(payload.path) : homedir();
			try {
				json(res, 200, {
					kind: "listing",
					...await listLevel(target)
				});
			} catch (error) {
				const code = error?.code;
				const message = code === "ENOENT" || code === "ENOTDIR"
					? `directory not found: ${target}`
					: code === "EACCES" || code === "EPERM"
						? `permission denied: ${target}`
						: error instanceof Error ? error.message : String(error);
				json(res, 200, { error: message });
			}
		}
	}), "file-explorer: fs route");
}

/** Enumerate mountable roots: every present drive letter on Windows, "/" on POSIX. */
async function listDrives() {
	if (process.platform !== "win32") return [{ name: "/", path: "/", kind: "dir", hidden: false }];
	const found = [];
	for (let i = 65; i <= 90; i++) {
		const letter = String.fromCharCode(i);
		const root = `${letter}:\\`;
		try {
			await stat(root);
			found.push({ name: `${letter}:`, path: root, kind: "dir", hidden: false });
		} catch {
			/* drive absent */
		}
	}
	return found;
}

export { sep as platformSeparator };
