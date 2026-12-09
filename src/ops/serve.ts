import http from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { once } from "node:events";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".wasm": "application/wasm",
  ".swf": "application/x-shockwave-flash",
  ".jar": "application/java-archive",
  ".class": "application/java-vm",
  ".data": "application/octet-stream",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".ttf": "font/ttf",
  ".xml": "application/xml; charset=utf-8",
};

export interface ServeHandle {
  url: string;
  port: number;
  close: () => Promise<void>;
}

export interface ServeOptions {
  port?: number;
  host?: string;
  /** Add COOP/COEP headers (needed only if a runtime uses SharedArrayBuffer). */
  crossOriginIsolation?: boolean;
}

/**
 * Serve a static site directory. Sends the correct wasm MIME type, which is the
 * common reason a packaged build fails to load elsewhere, plus the Flash and
 * Java content types.
 */
export async function serve(siteDir: string, options: ServeOptions = {}): Promise<ServeHandle> {
  const root = path.resolve(siteDir);
  const host = options.host ?? "127.0.0.1";

  const server = http.createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent((req.url ?? "/").split("?")[0]!);
      const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      const target = path.join(root, rel);
      if (!target.startsWith(root)) {
        res.writeHead(403).end("forbidden");
        return;
      }
      const info = await stat(target).catch(() => null);
      if (!info || !info.isFile()) {
        res.writeHead(404).end("not found");
        return;
      }
      const ext = path.extname(target).toLowerCase();
      const headers: Record<string, string> = {
        "content-type": MIME[ext] ?? "application/octet-stream",
        "content-length": String(info.size),
        "cache-control": "no-cache",
      };
      if (options.crossOriginIsolation) {
        headers["cross-origin-opener-policy"] = "same-origin";
        headers["cross-origin-embedder-policy"] = "require-corp";
      }
      headers["accept-ranges"] = "bytes";
      // CheerpJ reads individual parts of a JAR over HTTP.
      const range = req.method === "GET" && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
      if (range && (range[1] || range[2])) {
        const start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]));
        const end = range[1] && range[2] ? Math.min(Number(range[2]), info.size - 1) : info.size - 1;
        if (start > end || start >= info.size) {
          res.writeHead(416, { "content-range": `bytes */${info.size}` }).end();
          return;
        }
        headers["content-range"] = `bytes ${start}-${end}/${info.size}`;
        headers["content-length"] = String(end - start + 1);
        res.writeHead(206, headers);
        createReadStream(target, { start, end }).pipe(res);
        return;
      }
      res.writeHead(200, headers);
      if (req.method === "HEAD") res.end();
      else createReadStream(target).pipe(res);
    } catch {
      res.writeHead(500).end("server error");
    }
  });

  server.listen(options.port ?? 0, host);
  await once(server, "listening");
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : (options.port ?? 0);

  return {
    url: `http://${host}:${port}/`,
    port,
    close: () => new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}
