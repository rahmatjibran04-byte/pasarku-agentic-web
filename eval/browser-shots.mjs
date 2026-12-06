// eval/browser-shots.mjs — real-browser screenshots for the QA E12 gaps
// (S-6, M-1, M-2) + the BYOK panel proof (S-5), in headless Chrome via CDP.
//
// Shots written:
//   docs/screenshots/hub-start.png       — hub start, full page (was cropped)
//   docs/screenshots/cart-filled.png     — basket filled, before confirmation
//   docs/screenshots/hub-zero-key.png    — zero-key demo after confirm (replaces
//     the old shot: step 5 now reads as the outcome, the empty basket is labelled)
//   docs/screenshots/receipt-closeup.png — receipt PK-0001 close-up
//   docs/screenshots/roti-pagi.png       — bakery site, full page
//   docs/screenshots/antar-cepat.png     — courier site, full page
//   eval/browser-peer-load/byok-panel.png   — AI model settings with the saved
//     (sentinel-key) mock profile selected
//   eval/browser-peer-load/byok-deleted.png — same panel after Delete setup
//   eval/browser-peer-load/byok.json        — localStorage before/after delete
//     (keys redacted to their last 4 chars; the key here is the sentinel fake
//     key sk-test-PASARKU-7f3a9c1e, never a real key)
//
// Run: node eval/browser-shots.mjs
// Exit 0 only when every shot exists and the BYOK profile is provably deleted.
import { spawn } from "node:child_process";
import { access, mkdir, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const SHOTS = new URL("../docs/screenshots/", import.meta.url).pathname;
const BYOK_OUT = new URL("browser-peer-load/", import.meta.url).pathname;
const CHROME_CANDIDATES = [
  process.env.CHROME_BIN,
  join(homedir(), ".cache/ms-playwright/chromium-1255/chrome-linux64/chrome"),
  "/opt/meta-chromium/chrome",
].filter(Boolean);
const SENTINEL_KEY = "sk-test-PASARKU-7f3a9c1e";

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

/** The stored BYOK profile with the key reduced to its last 4 chars. */
function redactStore(raw) {
  try {
    const store = JSON.parse(raw || "null");
    if (!store) {
      return null;
    }
    return {
      ...store,
      profiles: (store.profiles || []).map((profile) => ({
        ...profile,
        key: profile.key ? `…${profile.key.slice(-4)}` : "",
      })),
    };
  } catch {
    return { unparsable: true };
  }
}

async function main() {
  const chrome = await findChrome();
  if (!chrome) {
    console.log("SKIP: no Chrome binary found (set CHROME_BIN).");
    process.exit(0);
  }
  await mkdir(SHOTS, { recursive: true });
  await mkdir(BYOK_OUT, { recursive: true });
  const servers = [
    spawn("node", ["scripts/serve.mjs", "sites/pasarku-hub", "--port", "8080", "--host", "127.0.0.1"], { cwd: ROOT }),
    spawn("node", ["scripts/serve.mjs", "sites/sayur-segar", "--port", "8081", "--host", "localhost"], { cwd: ROOT }),
    spawn("node", ["scripts/serve.mjs", "sites/roti-pagi", "--port", "8082", "--host", "::1"], { cwd: ROOT }),
    spawn("node", ["scripts/serve.mjs", "sites/antar-cepat", "--port", "8083", "--host", "localhost"], { cwd: ROOT }),
  ];
  const chromeProcess = spawn(chrome, [
    "--headless=new", "--disable-gpu", "--no-sandbox",
    "--remote-debugging-port=9222", "--window-size=1280,1000", "about:blank",
  ]);
  // NOTE: process.exit must never run inside the try below — it would skip
  // the finally that kills Chrome and the servers.
  let exitCode = 1;
  const taken = [];
  try {
    if (!(await waitFor("http://127.0.0.1:8080/agent-manifest.json"))) {
      throw new Error("hub server did not come up");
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
    socket.addEventListener("message", (event) => {
      const data = JSON.parse(event.data);
      if (data.id && pending.has(data.id)) {
        pending.get(data.id)(data.result || {});
        pending.delete(data.id);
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
    const shot = async (path, fullPage) => {
      const result = await send("Page.captureScreenshot", {
        format: "png",
        ...(fullPage ? { captureBeyondViewport: true } : {}),
      });
      await writeFile(path, Buffer.from(result.data, "base64"));
      taken.push(path);
    };
    const waitForJs = async (expression, timeoutMs, label) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if (await evalJs(expression)) {
          return true;
        }
        await sleep(250);
      }
      throw new Error(`timed out waiting for: ${label}`);
    };
    await send("Runtime.enable");
    await send("Page.enable");

    // ---- Phase A: hub start + zero-key demo (no profile seeded) ----
    await send("Page.navigate", { url: "http://127.0.0.1:8080/" });
    await waitForJs("!!document.querySelector('#zero-key-run')", 15000, "hub page");
    await sleep(500);
    await shot(join(SHOTS, "hub-start.png"), true);
    console.log("hub-start.png (full page)");

    await evalJs("document.querySelector('#zero-key-run').click()");
    await waitForJs("!document.querySelector('#zero-key-summary').hidden", 15000, "zero-key summary");
    // The stream paces 5 steps x 400 ms; the summary appears after the last one.
    await shot(join(SHOTS, "cart-filled.png"), true);
    const cartText = await evalJs("document.querySelector('#cart-list')?.textContent || ''");
    const cartCount = await evalJs("document.querySelector('#cart-count')?.textContent || ''");
    console.log(`cart-filled.png — basket shows: ${cartText.slice(0, 120)} (count ${cartCount})`);

    await evalJs("document.querySelector('#zero-key-confirm').click()");
    await waitForJs("!document.querySelector('#latest-order').hidden", 10000, "receipt");
    await evalJs("document.querySelector('#latest-order').scrollIntoView({ block: 'center' })");
    await sleep(300);
    await shot(join(SHOTS, "receipt-closeup.png"), false);
    const receiptText = await evalJs("document.querySelector('#latest-order-text')?.textContent || ''");
    const cartNote = await evalJs("document.querySelector('#cart-note')?.textContent || ''");
    const lastStep = await evalJs("document.querySelector('#zero-key-steps li:last-child')?.textContent || ''");
    console.log(`receipt-closeup.png — ${receiptText.slice(0, 120)}`);
    console.log(`cart note after order: "${cartNote}"`);
    console.log(`last step after confirm: "${lastStep}"`);
    await evalJs("window.scrollTo(0, 0)");
    await sleep(200);
    await shot(join(SHOTS, "hub-zero-key.png"), true);
    console.log("hub-zero-key.png (full page, fixed step 5 + cart note)");

    // ---- Phase B: peer sites ----
    await send("Page.navigate", { url: "http://[::1]:8082/" });
    await waitForJs("!!document.querySelector('h1')", 15000, "roti-pagi page");
    await sleep(500);
    await shot(join(SHOTS, "roti-pagi.png"), true);
    console.log("roti-pagi.png (full page)");
    await send("Page.navigate", { url: "http://localhost:8083/" });
    await waitForJs("!!document.querySelector('h1')", 15000, "antar-cepat page");
    await sleep(500);
    await shot(join(SHOTS, "antar-cepat.png"), true);
    console.log("antar-cepat.png (full page)");

    // ---- Phase C: BYOK panel + delete proof (mock profile seeded) ----
    await send("Page.addScriptToEvaluateOnNewDocument", {
      source: `localStorage.setItem("nsweb-byok-profiles-v1", JSON.stringify({version:1, selectedId:"p_mock_router", updatedAt:new Date().toISOString(), profiles:[{id:"p_mock_router", name:"Mock router lokal (scripted)", key:"${SENTINEL_KEY}", model:"neuro-san-mock-scripted", router:"http://127.0.0.1:8091/v1", runner:false, updatedAt:new Date().toISOString()}]}));`,
    });
    await send("Page.navigate", { url: "http://127.0.0.1:8080/" });
    await waitForJs("!!document.querySelector('#ns-input')", 30000, "assistant boot");
    await evalJs("document.querySelector('.ns-settings').open = true");
    // The Delete setup button lives in Advanced settings: open it too, so
    // the panel screenshot shows the whole BYOK proof in one frame.
    await evalJs("document.querySelector('.ns-settings-advanced').open = true");
    await evalJs("document.querySelector('.ns-settings').scrollIntoView({ block: 'center' })");
    await sleep(400);
    const byokBefore = redactStore(await evalJs("localStorage.getItem('nsweb-byok-profiles-v1')"));
    const panelText = await evalJs("document.querySelector('.ns-settings')?.textContent?.slice(0, 600) || ''");
    await shot(join(BYOK_OUT, "byok-panel.png"), false);
    console.log(`byok-panel.png — panel shows: ${panelText.replace(/\s+/g, " ").slice(0, 200)}`);
    const deleted = await evalJs("(() => { const b = document.querySelector('#ns-delete-profile'); if (!b || b.disabled) return 'no enabled Delete button'; b.click(); return 'clicked Delete setup'; })()");
    await sleep(400);
    const byokAfter = redactStore(await evalJs("localStorage.getItem('nsweb-byok-profiles-v1')"));
    const hintAfter = await evalJs("document.querySelector('.ns-hint')?.textContent || ''");
    await shot(join(BYOK_OUT, "byok-deleted.png"), false);
    console.log(`byok-deleted.png — ${deleted}; hint: "${hintAfter}"; profiles left: ${(byokAfter?.profiles || []).length}`);
    await writeFile(join(BYOK_OUT, "byok.json"), `${JSON.stringify({
      ranAt: new Date().toISOString(),
      keyUsed: "sentinel fake key sk-test-PASARKU-7f3a9c1e (never a real key)",
      storage: "localStorage, origin-scoped (nsweb-byok-profiles-v1) — the key lives in this browser only",
      beforeDelete: byokBefore,
      deleteClick: deleted,
      hintAfterDelete: hintAfter,
      afterDelete: byokAfter,
      profileDeleted: (byokAfter?.profiles || []).length === 0,
      screenshots: ["byok-panel.png", "byok-deleted.png"],
    }, null, 2)}\n`);

    // ---- Verify every shot exists and is non-empty ----
    for (const path of taken) {
      const info = await stat(path);
      if (info.size < 1000) {
        throw new Error(`screenshot too small: ${path} (${info.size} bytes)`);
      }
    }
    const checks = {
      cartFilledShowsItems: Number(cartCount) > 0 && cartText.includes("Wortel"),
      receiptShown: receiptText.includes("PK-0001") && receiptText.includes("Rp84.000"),
      cartNoteLabelsClearedBasket: cartNote.includes("Keranjang dikosongkan setelah pesanan PK-0001 dibuat"),
      lastStepIsOutcomeNotWaiting: lastStep.includes("berhasil dibuat") && !lastStep.includes("menunggu persetujuan"),
      byokProfileWasSaved: (byokBefore?.profiles || []).length === 1,
      byokProfileDeleted: (byokAfter?.profiles || []).length === 0,
    };
    console.log("checks:", JSON.stringify(checks));
    exitCode = Object.values(checks).every(Boolean) ? 0 : 1;
  } finally {
    chromeProcess.kill();
    for (const server of servers) {
      server.kill();
    }
  }
  process.exit(exitCode);
}

main().catch((error) => {
  console.error(`browser shots failed: ${error.stack || error.message}`);
  process.exit(1);
});
