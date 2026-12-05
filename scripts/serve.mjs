// Minimal static file server for PasarKu sites (quickstart + eval B7).
// Usage: node scripts/serve.mjs <site-dir> [--port 8080] [--host 127.0.0.1]
//
// Serves one site directory over http. Public agent files
// (agent-manifest.json, *.network.json, links.json, .well-known/*) are sent
// with `Access-Control-Allow-Origin: *`, like the production hosts in
// HOSTING.md — plain `python3 -m http.server` cannot do that, which is why
// this script exists. Nothing is logged, nothing is uploaded.
//
// The skill's serve_site.mjs does the same job with more checks; use that
// when the agentify-website skill is at hand. This script only needs Node.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";

const CORS_PATHS = [/agent-manifest\.json$/, /\.network\.json$/, /links\.json$/, /\.well-known\//];
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".md": "text/markdown; charset=utf-8",
};

const args = process.argv.slice(2);
const dir = resolve(args[0] || "sites/pasarku-hub");
let port = 8080;
let host = "127.0.0.1";
for (let i = 1; i < args.length; i += 1) {
  if (args[i] === "--port" && args[i + 1]) {
    port = Number.parseInt(args[i + 1], 10);
  }
  if (args[i] === "--host" && args[i + 1]) {
    host = args[i + 1];
  }
}

const server = createServer(async (request, response) => {
  try {
    // IPv6 hosts need brackets in a URL base (http://::1:8082 is invalid).
    const baseHost = host.includes(":") ? `[${host}]` : host;
    const url = new URL(request.url, `http://${baseHost}:${port}`);
    let path = decodeURIComponent(url.pathname);
    if (path.endsWith("/")) {
      path += "index.html";
    }
    const file = resolve(join(dir, normalize(path).replace(/^(\.\.[/\\])+/, "")));
    if (!file.startsWith(dir + sep) && file !== dir) {
      response.writeHead(403);
      response.end("Forbidden");
      return;
    }
    const body = await readFile(file);
    if (CORS_PATHS.some((pattern) => pattern.test(path))) {
      response.setHeader("Access-Control-Allow-Origin", "*");
    }
    response.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream" });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end("Not found");
  }
});

server.listen(port, host, () => {
  console.log(`Serving ${dir} at http://${host}:${port}/`);
});
