// Tests for the zero-key deterministic demo (E9).
// Run: node --test "sites/pasarku-hub/tests/*.test.mjs"
// No model, no key, no network: the flow runs on the page's own functions.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { HubPage } from "../js/hub-page.js";
import {
  ZERO_KEY_BUDGET,
  checkStepBudget,
  confirmZeroKeyOrder,
  parseOrderMessage,
  runZeroKeyOrder,
  suggestAlternatives,
} from "../js/zero-key.js";
import { StubDocument } from "./stub_document.mjs";
import { StubOption } from "./stub_option.mjs";

const BASE = "http://127.0.0.1:8080";
const CANONICAL =
  "Belanja mingguan: 2 kg wortel, 1 kg tomat, 2 loaf roti tawar putih, antar ke Jl. Samarinda No. 5 jam 4 sore, atas nama Budi Santoso.";

/**
 * Build a fresh hub page backed by the stub document, like one browser tab.
 *
 * :return: A started HubPage.
 */
async function makePage() {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  globalThis.document = StubDocument.fromHtml(html, `${BASE}/`);
  globalThis.Option = StubOption;
  const page = new HubPage(globalThis.document);
  page.start();
  return page;
}

test("parser finds items, zone, time, name and address in the canonical message", () => {
  const found = parseOrderMessage(CANONICAL);
  assert.deepEqual(found.produce, [
    { id: "wortel", quantity: 2 },
    { id: "tomat", quantity: 1 },
  ]);
  assert.deepEqual(found.bakery, [{ id: "tawar-putih", quantity: 2 }]);
  assert.equal(found.zone, "Sukajadi / Senapelan (pusat kota)");
  assert.equal(found.deliveryTime, "16:00");
  assert.equal(found.customerName, "Budi Santoso");
  assert.match(found.address, /Jl\. Samarinda No\. 5/);
  assert.deepEqual(found.issues, []);
});

test("parser turns 'jam 9 pagi' into 09:00 and 'jam 7 malam' into 19:00", () => {
  assert.equal(parseOrderMessage("1 kg wortel, antar jam 9 pagi").deliveryTime, "09:00");
  assert.equal(parseOrderMessage("1 kg wortel, antar jam 7 malam").deliveryTime, "19:00");
  assert.equal(parseOrderMessage("1 kg wortel, antar 16:30").deliveryTime, "16:30");
});

test("parser never guesses a bare 'roti' into a specific bread", () => {
  const found = parseOrderMessage("roti 2 loaf, antar ke Marpoyan Damai jam 10 pagi");
  assert.deepEqual(found.bakery, []);
  assert.ok(found.issues.some((issue) => issue.includes("roti tawar putih")));
});

test("step budget allows 12 steps and refuses the 13th with a visible reason", () => {
  assert.deepEqual(checkStepBudget(12, ZERO_KEY_BUDGET), { ok: true });
  const refused = checkStepBudget(13, ZERO_KEY_BUDGET);
  assert.equal(refused.ok, false);
  assert.match(refused.reason, /melebihi batas: 13 langkah, batas 12 langkah/);
});

test("zero-key flow ends in a receipt whose totals are the site's own numbers", async () => {
  const page = await makePage();
  const result = runZeroKeyOrder(page, { message: CANONICAL });
  assert.equal(result.ok, true);
  assert.equal(result.summary.goodsTotal, 76000);
  assert.equal(result.summary.delivery.fee, 8000);
  assert.equal(result.summary.grandTotal, 84000);
  assert.equal(result.summary.grandTotalText, "Rp84.000");
  assert.ok(result.ms >= 0 && result.ms < 30000, `flow took ${result.ms} ms`);
  assert.equal(result.steps.length, 5);
  const confirmed = confirmZeroKeyOrder(page, result.summary);
  assert.equal(confirmed.ok, true);
  assert.equal(confirmed.receipt.code, "PK-0001");
  assert.equal(confirmed.receipt.grandTotal, 84000);
  assert.equal(page.getState().basket.count, 0, "basket is cleared after the order");
});

test("zero-key flow gives free delivery at Rp150.000 within 5 km", async () => {
  const page = await makePage();
  const result = runZeroKeyOrder(page, {
    message: "2 kg cabai merah, 1 kg bawang merah, 1 loaf roti tawar gandum, antar ke Jl. Marpoyan No. 3 jam 10 pagi, atas nama Budi Santoso.",
  });
  assert.equal(result.ok, true);
  assert.equal(result.summary.goodsTotal, 154000);
  assert.equal(result.summary.delivery.fee, 0);
  assert.equal(result.summary.delivery.freeDelivery, true);
  assert.equal(result.summary.grandTotal, 154000);
});

test("zero-key flow adds the Rp5.000 express fee", async () => {
  const page = await makePage();
  const result = runZeroKeyOrder(page, {
    message: "1 kg kentang, 1 kg wortel, 2 pcs donat cokelat meses, antar ekspres ke Jl. Tampan No. 8 jam 11 pagi, atas nama Budi Santoso.",
  });
  assert.equal(result.ok, true);
  assert.equal(result.summary.goodsTotal, 42000);
  assert.equal(result.summary.delivery.fee, 23000);
  assert.equal(result.summary.grandTotal, 65000);
});

test("stock-out is answered honestly with alternatives, and nothing is ordered", async () => {
  const page = await makePage();
  const result = runZeroKeyOrder(page, {
    message: "50 kg cabai rawit merah, antar ke Jl. Samarinda No. 5 jam 4 sore, atas nama Budi Santoso.",
  });
  assert.equal(result.ok, false);
  assert.equal(result.kind, "unavailable");
  assert.match(result.reason, /tidak tersedia/);
  assert.match(result.reason, /stok tinggal 12/);
  assert.equal(result.unavailable[0].id, "cabai-rawit");
  assert.equal(result.unavailable[0].requested, 50);
  assert.equal(result.unavailable[0].stock, 12);
  assert.ok(result.unavailable[0].alternatives.length > 0);
  for (const alt of result.unavailable[0].alternatives) {
    assert.ok(alt.stock > 0, `${alt.name} must be in stock to be suggested`);
  }
  assert.equal(page.getState().basket.count, 0, "basket stays empty");
  assert.equal(page.getState().latestReceipt, null, "no receipt is created");
});

test("a stale basket version refuses the confirm, like place_order does", async () => {
  const page = await makePage();
  const result = runZeroKeyOrder(page, { message: CANONICAL });
  assert.equal(result.ok, true);
  page.buildBasket({ produce: [{ id: "wortel", quantity: 1 }], bakery: [] });
  const confirmed = confirmZeroKeyOrder(page, result.summary);
  assert.equal(confirmed.ok, false);
  assert.match(confirmed.reason, /Keranjang berubah/);
});

test("alternatives are in-stock items from the same shop, cheapest first", () => {
  const alts = suggestAlternatives("produce", "cabai-rawit", 2);
  assert.equal(alts.length, 2);
  assert.ok(alts[0].price <= alts[1].price);
  assert.ok(alts.every((item) => item.stock > 0 && item.id !== "cabai-rawit"));
});

test("the zero-key module never fetches and never mentions a key", async () => {
  const source = await readFile(new URL("../js/zero-key.js", import.meta.url), "utf8");
  assert.ok(!source.includes("fetch("), "zero-key must not call fetch");
  assert.ok(!source.includes("XMLHttpRequest"), "zero-key must not use XHR");
  for (const word of ["api_key", "apiKey", "Authorization", "Bearer", "OTARI", "sk-"]) {
    assert.ok(!source.includes(word), `zero-key must not mention ${word}`);
  }
});
