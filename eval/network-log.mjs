// Live browser network-log check for B4 (E8 evidence).
// Run: node eval/network-log.mjs
// Needs: a Chrome/Chromium binary (CHROME_BIN, or the Playwright cache) and
// the four sites served locally. The script starts the servers and Chrome
// itself, loads the hub page, waits, and records every request the page
// makes. It proves with a real network log — not a code reading — that the
// hub contacts NO peer origin before the visitor consents to anything.
//
// This is an optional check: `npm run eval` does not run it, because it
// needs a browser. When eval/network-log.json exists, run-eval.mjs quotes
// its numbers in RESULTS.md.
//
// Exit code 0 only when zero requests went to a peer origin.
import { spawn } from "node:child_process";
import { access, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const CHROME_CANDIDATES = [
  process.env.CHROME_BIN,
  join(homedir(), ".cache/ms-playwright/chromium-1255/chrome-linux64/chrome"),
  "/opt/meta-chromium/chrome",
].filter(Boolean);

async function findChrome() {
  for (const candidate of CHROME_CANDIDATES) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      // Try the next candidate.
    }
  }
  return null;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(url, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        return true;
      }
    } catch {
      // Not up yet.
    }
    await sleep(200);
  }
  return false;
}

async function main() {
  const chrome = await findChrome();
  if (!chrome) {
    console.log("SKIP: no Chrome binary found (set CHROME_BIN).");
    process.exit(0);
  }
  // Four loopback origins, exactly like PEER-CONFIG.md.
  const servers = [
    spawn("node", ["scripts/serve.mjs", "sites/pasarku-hub", "--port", "8080", "--host", "127.0.0.1"], { cwd: ROOT }),
    spawn("node", ["scripts/serve.mjs", "sites/sayur-segar", "--port", "8081", "--host", "localhost"], { cwd: ROOT }),
    spawn("node", ["scripts/serve.mjs", "sites/roti-pagi", "--port", "8082", "--host", "::1"], { cwd: ROOT }),
    spawn("node", ["scripts/serve.mjs", "sites/antar-cepat", "--port", "8083", "--host", "localhost"], { cwd: ROOT }),
  ];
  const chromeProcess = spawn(chrome, [
    "--headless=new", "--disable-gpu", "--no-sandbox",
    "--remote-debugging-port=9222", "--window-size=1280,900", "about:blank",
  ]);
  const requests = [];
  // NOTE: process.exit must never run inside the try below — it would skip
  // the finally that kills Chrome and the servers, leaving them orphaned.
  let exitCode = 1;
  try {
    if (!(await waitFor("http://127.0.0.1:8080/agent-manifest.json"))) {
      throw new Error("hub server did not come up");
    }
    let targets = null;
    for (let i = 0; i < 50 && !targets; i += 1) {
      try {
        const response = await fetch("http://127.0.0.1:9222/json");
        targets = await response.json();
      } catch {
        await sleep(200);
      }
    }
    if (!targets || targets.length === 0) {
      throw new Error("Chrome DevTools endpoint did not answer");
    }
    const page = targets.find((entry) => entry.type === "page");
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener("open", resolve);
      socket.addEventListener("error", reject);
    });
    let messageId = 0;
    const pending = new Map();
    const send = (method, params = {}) => new Promise((resolve) => {
      const id = (messageId += 1);
      pending.set(id, resolve);
      socket.send(JSON.stringify({ id, method, params }));
    });
    socket.addEventListener("message", (event) => {
      const data = JSON.parse(event.data);
      if (data.id && pending.has(data.id)) {
        pending.get(data.id)(data.result || {});
        pending.delete(data.id);
      }
      if (data.method === "Network.requestWillBeSent") {
        requests.push({ url: data.params.request.url, at: Date.now() });
      }
    });
    await send("Network.enable");
    await send("Page.enable");
    await send("Page.navigate", { url: "http://127.0.0.1:8080/" });
    // Load + assistant boot + 5 idle seconds: any pre-consent peer contact
    // would show up here. No clicks, no consent given.
    await sleep(8000);
    const peerRequests = requests.filter((entry) =>
      /:(8081|8082|8083)\//.test(entry.url));
    const hubRequests = requests.filter((entry) => entry.url.includes("127.0.0.1:8080"));
    const result = {
      ranAt: new Date().toISOString(),
      page: "http://127.0.0.1:8080/",
      waitedMs: 8000,
      consentGiven: false,
      totalRequests: requests.length,
      hubOriginRequests: hubRequests.length,
      peerOriginRequests: peerRequests.length,
      peerRequests,
      pass: peerRequests.length === 0,
    };
    await writeFile(new URL("network-log.json", import.meta.url), `${JSON.stringify(result, null, 2)}\n`);
    console.log(`Network log: ${requests.length} requests total, ${hubRequests.length} to hub origin, ${peerRequests.length} to peer origins before any consent.`);
    if (peerRequests.length > 0) {
      console.log(`Peer requests: ${JSON.stringify(peerRequests)}`);
    }
    console.log(`Wrote eval/network-log.json — ${result.pass ? "PASS" : "FAIL"}`);
    exitCode = result.pass ? 0 : 1;
  } finally {
    chromeProcess.kill();
    for (const server of servers) {
      server.kill();
    }
  }
  process.exit(exitCode);
}

main().catch((error) => {
  console.error(`network-log check failed: ${error.stack || error.message}`);
  process.exit(1);
});
