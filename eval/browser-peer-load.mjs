// eval/browser-peer-load.mjs — scripted-model browser demo of a peer load
// after consent (spec MVP 0.3 §6 checks #4 + #2 + #5), in a REAL browser.
//
// HONEST LABEL: this is a MOCK run, not a live keyed run. The "model" is the
// local scripted router in eval/mock-router.mjs (model neuro-san-mock-scripted):
// it replays a fixed script of tool calls and answers from the REAL tool
// results it receives. The key is the documented sentinel fake key
// sk-test-PASARKU-7f3a9c1e, never a real key. A live keyed run still needs
// Otari credit, which this repo does not have — see README Known limits.
//
// What it proves, in a real headless Chrome via CDP:
//   1. The hub's keyed assistant runs with a user-selected router + key
//      (BYOK profile seeded before load, exactly as a returning visitor's
//      saved profile would be read).
//   2. Asking a peer shows a consent card FIRST (peer label, origin, request
//      text) and nothing is fetched from the peer before the visitor clicks
//      Allow.
//   3. After Allow, the peer's manifest + network are fetched from the second
//      origin and run locally in the caller's browser; the peer reads its own
//      catalog and answers with its real numbers (2 kg wortel + 1 kg tomat =
//      Rp40.000).
//   4. The visitor's key is sent ONLY to the chosen router (mock router
//      127.0.0.1:8091): no Authorization header ever reaches a peer origin.
//
// Run: node eval/browser-peer-load.mjs
// Writes: eval/browser-peer-load/log.json + 01-chat-ready.png,
// 02-consent-card.png, 03-peer-answer.png. Exit 0 only when every check passes.
import { spawn } from "node:child_process";
import { access, mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const OUT = new URL("browser-peer-load/", import.meta.url).pathname;
const CHROME_CANDIDATES = [
  process.env.CHROME_BIN,
  join(homedir(), ".cache/ms-playwright/chromium-1255/chrome-linux64/chrome"),
  "/opt/meta-chromium/chrome",
].filter(Boolean);
const SENTINEL_KEY = "sk-test-PASARKU-7f3a9c1e";
const MOCK_ROUTER = "http://127.0.0.1:8091/v1";
const MESSAGE = "Cek stok: 2 kg wortel dan 1 kg tomat di Sayur Segar — berapa totalnya?";
const EXPECTED_TOTAL = "Rp40.000";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
  await mkdir(OUT, { recursive: true });
  const log = {
    ranAt: new Date().toISOString(),
    mock: true,
    scriptedModel: "neuro-san-mock-scripted",
    scriptedRouter: "eval/mock-router.mjs (local, 127.0.0.1:8091)",
    keyUsed: "sentinel fake key sk-test-PASARKU-7f3a9c1e (never a real key)",
    liveKeyedRun: "PENDING — needs Otari credit, which this repo does not have",
    message: MESSAGE,
    checks: {},
    requests: [],
    mockRouterLog: null,
    pass: false,
  };
  const servers = [
    spawn("node", ["scripts/serve.mjs", "sites/pasarku-hub", "--port", "8080", "--host", "127.0.0.1"], { cwd: ROOT }),
    spawn("node", ["scripts/serve.mjs", "sites/sayur-segar", "--port", "8081", "--host", "localhost"], { cwd: ROOT }),
    spawn("node", ["scripts/serve.mjs", "sites/roti-pagi", "--port", "8082", "--host", "::1"], { cwd: ROOT }),
    spawn("node", ["scripts/serve.mjs", "sites/antar-cepat", "--port", "8083", "--host", "localhost"], { cwd: ROOT }),
    spawn("node", ["eval/mock-router.mjs", "--port", "8091"], { cwd: ROOT }),
  ];
  const chromeProcess = spawn(chrome, [
    "--headless=new", "--disable-gpu", "--no-sandbox",
    "--remote-debugging-port=9222", "--window-size=1280,1000", "about:blank",
  ]);
  // NOTE: process.exit must never run inside the try below — it would skip
  // the finally that kills Chrome and the servers. Set exitCode and exit
  // after the finally has run.
  let exitCode = 1;
  try {
    if (!(await waitFor("http://127.0.0.1:8080/agent-manifest.json"))) {
      throw new Error("hub server did not come up");
    }
    if (!(await waitFor("http://127.0.0.1:8091/__health"))) {
      throw new Error("mock router did not come up");
    }
    let targets = null;
    for (let i = 0; i < 50 && !targets; i += 1) {
      try {
        targets = await (await fetch("http://127.0.0.1:9222/json")).json();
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
    const requests = [];
    socket.addEventListener("message", (event) => {
      const data = JSON.parse(event.data);
      if (data.id && pending.has(data.id)) {
        pending.get(data.id)(data.result || {});
        pending.delete(data.id);
      }
      if (data.method === "Network.requestWillBeSent") {
        const headers = data.params.request.headers || {};
        requests.push({
          url: data.params.request.url,
          method: data.params.request.method,
          hasAuthorization: Boolean(headers.Authorization || headers.authorization),
        });
      }
    });
    const send = (method, params = {}) => new Promise((resolve) => {
      const id = (messageId += 1);
      pending.set(id, resolve);
      socket.send(JSON.stringify({ id, method, params }));
    });
    const evalJs = async (expression) => {
      const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) {
        throw new Error(`page eval failed: ${JSON.stringify(result.exceptionDetails).slice(0, 300)}`);
      }
      return result.result?.value;
    };
    const shot = async (name, clip) => {
      const result = await send("Page.captureScreenshot", { format: "png", ...(clip ? { clip, captureBeyondViewport: true } : {}) });
      await writeFile(join(OUT, name), Buffer.from(result.data, "base64"));
    };
    await send("Runtime.enable");
    await send("Page.enable");
    await send("Network.enable");
    // The visitor's saved BYOK profile, seeded before load exactly as the
    // browser would read a returning visitor's saved profile. The key is
    // the sentinel fake key, the router is the local scripted mock router.
    await send("Page.addScriptToEvaluateOnNewDocument", {
      source: `localStorage.setItem("nsweb-byok-profiles-v1", JSON.stringify({version:1, selectedId:"p_mock_router", updatedAt:new Date().toISOString(), profiles:[{id:"p_mock_router", name:"Mock router lokal (scripted)", key:"${SENTINEL_KEY}", model:"neuro-san-mock-scripted", router:"${MOCK_ROUTER}", runner:false, updatedAt:new Date().toISOString()}]}));`,
    });
    await send("Page.navigate", { url: "http://127.0.0.1:8080/" });
    let ready = false;
    for (let i = 0; i < 30 && !ready; i += 1) {
      await sleep(1000);
      ready = await evalJs("!!(window.__nsweb && window.__nsweb.engine && window.__nsweb.engine.top && document.querySelector('#ns-input'))");
    }
    log.checks.assistantReady = ready;
    if (!ready) {
      throw new Error("assistant did not boot in 30 s");
    }
    log.routerInUse = await evalJs("JSON.stringify({baseUrl: window.__nsweb.engine.top.llm.baseUrl, model: window.__nsweb.engine.top.llm.model, keySuffix: window.__nsweb.engine.byokKey.slice(-4)})");
    log.inUseLine = await evalJs("document.querySelector('#ns-in-use')?.textContent || null");
    await shot("01-chat-ready.png");

    // Send the stock question to the keyed assistant.
    const sent = await evalJs(`(() => {
      const el = document.querySelector('#ns-input');
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, ${JSON.stringify(MESSAGE)});
      el.dispatchEvent(new Event('input', { bubbles: true }));
      const sendBtn = [...document.querySelectorAll('#agent-app button')].find((b) => b.textContent.trim() === 'Send');
      if (!sendBtn) return 'no Send button';
      sendBtn.click();
      return 'clicked Send';
    })()`);
    log.checks.messageSent = sent === "clicked Send";

    // The consent card must appear BEFORE any peer contact.
    let card = null;
    for (let i = 0; i < 45 && !card; i += 1) {
      await sleep(1000);
      card = await evalJs("(() => { const c = document.querySelector('.ns-consent'); return c ? { title: c.querySelector('.ns-consent-title')?.textContent, sub: c.querySelector('.ns-consent-sub')?.textContent, request: c.querySelector('.ns-consent-req')?.textContent } : null; })()");
    }
    log.consentCard = card;
    log.checks.consentCardShown = Boolean(card);
    const peerRequestsBeforeConsent = requests.filter((entry) => /:(8081|8082|8083)\//.test(entry.url));
    log.checks.noPeerContactBeforeConsent = peerRequestsBeforeConsent.length === 0;
    log.peerRequestsBeforeConsent = peerRequestsBeforeConsent.length;
    if (card) {
      // Scroll the card into view and shoot the viewport: clipping by
      // getBoundingClientRect proved unreliable across viewport/page offsets.
      await evalJs("document.querySelector('.ns-consent').scrollIntoView({ block: 'center' })");
      await sleep(300);
      await shot("02-consent-card.png");
    }
    if (!card) {
      throw new Error("no consent card appeared in 45 s");
    }
    const allowed = await evalJs("(() => { const b = document.querySelector('.ns-consent button[data-d=\"allow\"]'); if (!b) return 'no Allow button'; b.click(); return 'clicked Allow'; })()");
    log.checks.consentAllowed = allowed === "clicked Allow";

    // After Allow: the peer network loads and answers with its real numbers.
    let chatText = "";
    for (let i = 0; i < 60 && !chatText.includes(EXPECTED_TOTAL); i += 1) {
      await sleep(1000);
      chatText = (await evalJs("document.querySelector('#ns-msgs')?.textContent || ''")) || "";
    }
    log.finalChatText = chatText.slice(0, 1500);
    log.checks.peerAnsweredWithRealTotal = chatText.includes(EXPECTED_TOTAL);
    // The runtime itself flags the mock: its badge reads "LLM ROUTING ERROR
    // — peer used mock" when a peer's model call reaches the mock router.
    // That is the honest label, from the runtime, not from this script.
    log.runtimeMockBadge = await evalJs("(() => { const badge = [...document.querySelectorAll('.ns-llmbadge')].map((b) => b.textContent.trim()); return badge.length ? badge : null; })()");
    await shot("03-peer-answer.png");

    // Evidence: what was fetched, and where the key went.
    log.requests = requests;
    log.peerManifestFetched = requests.some((entry) => entry.url === "http://localhost:8081/agent-manifest.json");
    log.peerNetworkFetched = requests.some((entry) => entry.url === "http://localhost:8081/sayur_segar.network.json");
    const peerRequests = requests.filter((entry) => /:(8081|8082|8083)\//.test(entry.url));
    log.peerRequests = peerRequests;
    log.checks.noAuthorizationToPeer = peerRequests.every((entry) => !entry.hasAuthorization);
    const routerRequests = requests.filter((entry) => entry.url.startsWith("http://127.0.0.1:8091/"));
    log.checks.keySentOnlyToChosenRouter = routerRequests.some((entry) => entry.hasAuthorization)
      && peerRequests.every((entry) => !entry.hasAuthorization);
    log.mockRouterLog = await (await fetch("http://127.0.0.1:8091/__log")).json();
    log.checks.mockScriptFollowed = Array.isArray(log.mockRouterLog.requests)
      && log.mockRouterLog.requests.length === 4
      && log.mockRouterLog.requests.map((entry) => entry.decision).join(" | ").includes("hub asks peer")
      && log.mockRouterLog.requests.map((entry) => entry.decision).join(" | ").includes("peer answers from its own catalog result");

    log.pass = Object.values(log.checks).every(Boolean) && log.peerManifestFetched && log.peerNetworkFetched;
    await writeFile(join(OUT, "log.json"), `${JSON.stringify(log, null, 2)}\n`);
    console.log(`Browser peer-load (MOCK): ${log.pass ? "PASS" : "FAIL"} — consent card: ${log.checks.consentCardShown}, peer answered ${EXPECTED_TOTAL}: ${log.checks.peerAnsweredWithRealTotal}, no auth to peer: ${log.checks.noAuthorizationToPeer}`);
    console.log(`Wrote ${OUT}log.json + screenshots`);
    exitCode = log.pass ? 0 : 1;
  } finally {
    chromeProcess.kill();
    for (const server of servers) {
      server.kill();
    }
  }
  process.exit(exitCode);
}

main().catch((error) => {
  console.error(`browser peer-load failed: ${error.stack || error.message}`);
  process.exit(1);
});
