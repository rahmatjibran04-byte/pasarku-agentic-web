// Zero-key deterministic demo for the PasarKu hub.
//
// Runs the whole demo flow — one message -> basket -> delivery quote ->
// receipt — WITHOUT a model call, WITHOUT a key, and WITHOUT any network
// request. It calls the same deterministic page functions the assistant's
// website_* tools call (HubPage.searchProduce / searchBakery / buildBasket /
// quoteDelivery / submitOrder), so the prices, stock checks and totals are
// exactly the site's own numbers, never invented by a model.
//
// Honest limits, stated on the page next to the demo button:
// - This mode does NOT contact the three peer networks. The hub uses its own
//   copies of the peers' public catalogs and tariffs (js/hub-data.js), which
//   the site tests check stay identical to data/*.json. A live peer call
//   needs the keyed assistant and the visitor's consent on each consent card.
// - It does NOT understand free-form language the way a model does. It parses
//   quantities, item names, zones and times with fixed rules below; anything
//   it cannot parse is reported as "cannot understand", never guessed.
// - The order it places lives only in this browser tab, like every order on
//   these static sites: there is no server, no payment and no real delivery.
//
// This module never calls fetch, never touches a key, and never leaves the
// page: import it in Node and grep it — the tests do exactly that.
import { HubData } from "./hub-data.js";

/** Maximum model/tool round trips per agent invocation in pasarku_hub.network.json. */
export const ZERO_KEY_BUDGET = 12;

/** Indonesian number words the parser accepts, besides digits. */
const NUMBER_WORDS = {
  satu: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  delapan: 8,
  sembilan: 9,
  sepuluh: 10,
};

/** Street/area keywords -> delivery zone (the courier's six zones). */
const ZONE_KEYWORDS = [
  { words: ["sukajadi", "senapelan", "pusat kota", "samarinda"], zone: "Sukajadi / Senapelan (pusat kota)" },
  { words: ["marpoyan"], zone: "Marpoyan Damai" },
  { words: ["tampan", "tuah madani"], zone: "Tuah Madani / Tampan" },
  { words: ["panam", "binawidya"], zone: "Binawidya / Panam" },
  { words: ["rumbai"], zone: "Rumbai" },
  { words: ["kulim", "tenayan"], zone: "Kulim / Tenayan Raya" },
];

/**
 * Refuse a plan that would use more steps than the network allows.
 * Mirrors spec MVP 0.3 §3.2: the runtime stops over-budget requests with a
 * visible error instead of running them.
 *
 * :param steps: How many steps the plan would take.
 * :param maxSteps: The budget (network max_steps, 12).
 * :return: {ok: true} or {ok: false, reason}.
 */
export function checkStepBudget(steps, maxSteps = ZERO_KEY_BUDGET) {
  if (!Number.isInteger(steps) || steps < 0) {
    return { ok: false, reason: "Jumlah langkah harus bilangan bulat 0 atau lebih." };
  }
  if (steps > maxSteps) {
    return {
      ok: false,
      reason: `Permintaan melebihi batas: ${steps} langkah, batas ${maxSteps} langkah. Minta yang lebih singkat, atau pecah jadi dua pesan.`,
    };
  }
  return { ok: true };
}

/**
 * Find the quantity written just before an item name in the message.
 * Accepts digits ("2 kg wortel") and number words ("dua kg wortel").
 * No number before the name means 1, noted by the caller.
 *
 * :param before: The message text before the item name.
 * :return: The quantity, or 1 when none is written.
 */
function quantityBefore(before) {
  const match = before.match(/(?:^|[^\p{L}\p{N}])(satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|\d+)\s*(?:kg|ikat|loaf|pcs|pack|papan|bungkus|loyang)?\s*$/iu);
  if (!match) {
    return 1;
  }
  const raw = match[1].toLowerCase();
  return NUMBER_WORDS[raw] !== undefined ? NUMBER_WORDS[raw] : Number.parseInt(raw, 10);
}

/**
 * Find every catalog item named in the message, longest name first so
 * "Roti Tawar Putih" wins over "Roti Tawar Gandum" and "roti" alone never
 * matches a specific bread. A bare "roti" or "sayur" with no item name is
 * reported as an issue, never guessed into a specific item.
 *
 * Visitors shorten names ("cabai merah" for "Cabai Merah Keriting"), so each
 * item also matches its name without the last word, when that still leaves
 * at least two words. Lines come back in message order.
 *
 * :param text: The visitor's message, lower-cased.
 * :param catalog: HubData.PRODUCE or HubData.BAKERY.
 * :return: {lines: [{id, quantity}], issues: [string]}.
 */
function findItems(text, catalog) {
  const lines = [];
  const issues = [];
  const taken = [];
  const candidates = [];
  for (const item of catalog) {
    candidates.push({ id: item.id, key: item.name.toLowerCase() });
    const words = item.name.toLowerCase().split(/\s+/u);
    if (words.length >= 3) {
      candidates.push({ id: item.id, key: words.slice(0, -1).join(" ") });
    }
  }
  candidates.sort((a, b) => b.key.length - a.key.length);
  const seen = new Set();
  for (const candidate of candidates) {
    if (seen.has(candidate.id)) {
      continue;
    }
    const at = text.indexOf(candidate.key);
    if (at === -1) {
      continue;
    }
    // Do not match the same span twice (e.g. "roti tawar" inside "roti tawar putih").
    if (taken.some(([from, to]) => at >= from && at < to)) {
      continue;
    }
    taken.push([at, at + candidate.key.length]);
    seen.add(candidate.id);
    lines.push({ id: candidate.id, quantity: quantityBefore(text.slice(0, at)), at });
  }
  lines.sort((a, b) => a.at - b.at);
  return { lines: lines.map(({ id, quantity }) => ({ id, quantity })), issues };
}

/**
 * Parse a delivery time: "jam 4 sore" -> "16:00", "jam 16:00" -> "16:00",
 * "pukul 9 pagi" -> "09:00". Returns null when no time is written.
 *
 * :param text: The visitor's message, lower-cased.
 * :return: "HH:MM" or null.
 */
function parseTime(text) {
  const match = text.match(/(?:jam|pukul)\s+(\d{1,2})(?::(\d{2}))?\s*(pagi|siang|sore|malam)?/u);
  if (!match) {
    const bare = text.match(/\b(\d{1,2}):(\d{2})\b/);
    if (!bare) {
      return null;
    }
    return `${bare[1].padStart(2, "0")}:${bare[2]}`;
  }
  let hour = Number.parseInt(match[1], 10);
  const minute = match[2] ? match[2] : "00";
  const part = match[3];
  if ((part === "sore" || part === "malam" || part === "siang") && hour < 12) {
    hour += 12;
  }
  return `${String(hour).padStart(2, "0")}:${minute}`;
}

/**
 * Parse one shopping message with fixed rules. Nothing is guessed: an item,
 * zone or time that is not named stays missing and is reported.
 *
 * :param message: The visitor's message.
 * :return: {produce, bakery, zone, deliveryTime, express, customerName,
 *   address, issues}.
 */
export function parseOrderMessage(message) {
  const text = typeof message === "string" ? message.toLowerCase() : "";
  const issues = [];
  const produce = findItems(text, HubData.PRODUCE);
  const bakery = findItems(text, HubData.BAKERY);
  issues.push(...produce.issues, ...bakery.issues);

  let zone = null;
  for (const entry of ZONE_KEYWORDS) {
    if (entry.words.some((word) => text.includes(word))) {
      zone = entry.zone;
      break;
    }
  }
  for (const candidate of HubData.zoneAreas()) {
    if (text.includes(candidate.toLowerCase())) {
      zone = candidate;
      break;
    }
  }

  const deliveryTime = parseTime(text);
  const express = /\bekspres\b/u.test(text) || text.includes("kurang dari 1 jam");

  const nameMatch = message.match(/atas nama\s+([A-Za-z][A-Za-z ]{0,78}?)(?:[.,]|$)/u);
  const customerName = nameMatch ? nameMatch[1].trim() : null;
  // Street + number only: stop before " jam ..." so the time is not eaten.
  const addressMatch = message.match(/jl\.?\s*[A-Za-z]+(?:\s+No\.?\s*\d+)?/iu);
  const address = addressMatch ? addressMatch[0].trim() : null;

  if (produce.lines.length === 0 && bakery.lines.length === 0) {
    issues.push("Tidak ada sayur atau roti yang dikenali. Tulis nama barangnya, contoh: \"2 kg wortel, 1 kg tomat, 2 loaf roti tawar putih\".");
  }
  if (/\broti\b/u.test(text) && bakery.lines.length === 0) {
    issues.push("Kata \"roti\" saja belum cukup — tulis roti yang mana, contoh: \"roti tawar putih\".");
  }
  if (!zone) {
    issues.push("Zona antar belum disebut. Tulis alamat atau zonanya, contoh: \"Jl. Samarinda No. 5\" (Sukajadi) atau \"Marpoyan Damai\".");
  }
  if (!deliveryTime) {
    issues.push("Jam antar belum disebut. Tulis jamnya, contoh: \"jam 4 sore\".");
  }
  return {
    produce: produce.lines,
    bakery: bakery.lines,
    zone,
    deliveryTime,
    express,
    customerName,
    address,
    issues,
  };
}

/**
 * Suggest in-stock alternatives from the same shop when an item is out of
 * stock or the visitor asks for more than the stock. Cheapest first, so the
 * suggestion is deterministic.
 *
 * :param shop: "produce" or "bakery".
 * :param requestedId: The item that is not available.
 * :param count: How many alternatives to suggest.
 * :return: [{id, name, price, priceText, unit, stock}].
 */
export function suggestAlternatives(shop, requestedId, count = 2) {
  const catalog = shop === "bakery" ? HubData.BAKERY : HubData.PRODUCE;
  return catalog
    .filter((item) => item.id !== requestedId && item.stock > 0)
    .sort((a, b) => a.price - b.price)
    .slice(0, count)
    .map((item) => ({
      id: item.id,
      name: item.name,
      price: item.price,
      priceText: HubData.formatIDR(item.price),
      unit: item.unit,
      stock: item.stock,
    }));
}

/**
 * Clock that works in a browser and under Node.
 *
 * :return: Milliseconds since an arbitrary origin.
 */
function now() {
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return performance.now();
  }
  return Date.now();
}

/**
 * Run the deterministic demo flow on a HubPage: parse -> check stock ->
 * build the basket -> quote delivery -> summary for the visitor to confirm.
 * Nothing here calls a model, a key, or the network. The confirmation itself
 * is a separate step (confirmZeroKeyOrder), exactly like the assistant's
 * irreversible place_order, which the browser only runs after the visitor
 * confirms.
 *
 * :param page: A HubPage (the same object the page and the assistant use).
 * :param input: {message, customerName, address, deliveryZone, deliveryTime,
 *   express}. Fields the message does not name fall back to the explicit
 *   input; a field missing in both stops the flow with a visible reason.
 * :return: {ok, steps, summary?, unavailable?, reason?}. steps is the
 *   execution trace: [{step, label, ms, ok, detail}].
 */
export function runZeroKeyOrder(page, input) {
  const started = now();
  const steps = [];
  const step = (label, fn) => {
    const budget = checkStepBudget(steps.length + 1);
    if (!budget.ok) {
      throw new Error(budget.reason);
    }
    const at = now();
    const result = fn();
    steps.push({ step: steps.length + 1, label, ms: Math.round((now() - at) * 10) / 10, ok: result.ok !== false, detail: result.detail || "" });
    return result;
  };

  const parsed = parseOrderMessage(input.message);
  steps.push({
    step: 1,
    label: "Baca pesan dan kenali barang, zona, dan jam antar",
    ms: 0,
    ok: parsed.produce.length + parsed.bakery.length > 0,
    detail: parsed.issues.join(" "),
  });
  if (parsed.produce.length + parsed.bakery.length === 0) {
    return { ok: false, kind: "unparsed", reason: parsed.issues.join(" "), steps, ms: Math.round((now() - started) * 10) / 10 };
  }

  const customerName = input.customerName || parsed.customerName;
  const address = input.address || parsed.address;
  const deliveryZone = input.deliveryZone || parsed.zone;
  const deliveryTime = input.deliveryTime || parsed.deliveryTime;
  const express = input.express === true || parsed.express === true;
  const missing = [];
  if (!customerName) {
    missing.push("nama pemesan");
  }
  if (!address) {
    missing.push("alamat");
  }
  if (!deliveryZone) {
    missing.push("zona antar");
  }
  if (!deliveryTime) {
    missing.push("jam antar");
  }
  if (missing.length > 0) {
    return { ok: false, kind: "incomplete", reason: `Belum bisa pesan: ${missing.join(", ")} belum disebut.`, issues: parsed.issues, steps, ms: Math.round((now() - started) * 10) / 10 };
  }

  // Stock check through the page's own search functions, so the answer comes
  // from the site's data, not from the parser's copy of it.
  const unavailable = [];
  const stockCheck = step("Cek stok di Sayur Segar dan Roti Pagi (fungsi situs)", () => {
    const produce = page.searchProduce("").items;
    const bakery = page.searchBakery("").items;
    const byId = new Map([...produce, ...bakery].map((item) => [item.id, item]));
    for (const line of parsed.produce) {
      const item = byId.get(line.id);
      if (item && line.quantity > item.stock) {
        unavailable.push({ shop: "produce", id: line.id, name: item.name, requested: line.quantity, stock: item.stock, alternatives: suggestAlternatives("produce", line.id) });
      }
    }
    for (const line of parsed.bakery) {
      const item = byId.get(line.id);
      if (item && line.quantity > item.stock) {
        unavailable.push({ shop: "bakery", id: line.id, name: item.name, requested: line.quantity, stock: item.stock, alternatives: suggestAlternatives("bakery", line.id) });
      }
    }
    if (unavailable.length > 0) {
      const first = unavailable[0];
      return { ok: false, detail: `Stok ${first.name} tinggal ${first.stock} ${byId.get(first.id).unit} — minta ${first.requested}.` };
    }
    return { ok: true, detail: `${parsed.produce.length + parsed.bakery.length} barang tersedia.` };
  });
  if (unavailable.length > 0) {
    const first = unavailable[0];
    const alt = first.alternatives.map((item) => `${item.name} ${item.priceText}/${item.unit}`).join(", ");
    return {
      ok: false,
      kind: "unavailable",
      reason: `${first.name} tidak tersedia dalam jumlah ${first.requested} — stok tinggal ${first.stock}. Alternatif yang tersedia: ${alt}.`,
      unavailable,
      steps,
      ms: Math.round((now() - started) * 10) / 10,
    };
  }

  const basket = step("Isi keranjang gabungan (fungsi situs)", () => {
    const result = page.buildBasket({ produce: parsed.produce, bakery: parsed.bakery });
    if (result.ok === false) {
      return { ok: false, detail: result.reason };
    }
    return { ok: true, detail: `Total belanja ${result.basket.goodsTotalText}, versi keranjang ${result.basket.version}.` };
  });
  if (basket.ok === false) {
    return { ok: false, kind: "refused", reason: basket.detail || "Keranjang ditolak situs.", steps, ms: Math.round((now() - started) * 10) / 10 };
  }

  const quote = step("Hitung ongkir dari tarif kurir (fungsi situs)", () => {
    const result = page.quoteDelivery({ zone: deliveryZone, express });
    if (result.ok === false) {
      return { ok: false, detail: result.reason };
    }
    // page.quoteDelivery is pure: it returns the quote without storing it,
    // so carry the quote itself forward instead of reading latestQuote.
    return { ...result, detail: `Ongkir ke ${result.zone}: ${result.feeText}.` };
  });
  if (quote.ok === false) {
    return { ok: false, kind: "refused", reason: quote.detail || "Ongkir ditolak situs.", steps, ms: Math.round((now() - started) * 10) / 10 };
  }

  const state = page.getState();
  const summary = {
    produce: state.basket.produce,
    bakery: state.basket.bakery,
    goodsTotal: state.basket.goodsTotal,
    goodsTotalText: state.basket.goodsTotalText,
    delivery: { zone: quote.zone, distanceKm: quote.distanceKm, fee: quote.fee, feeText: quote.feeText, freeDelivery: quote.freeDelivery, express: quote.express, expressFee: quote.expressFee },
    grandTotal: state.basket.goodsTotal + quote.fee,
    grandTotalText: HubData.formatIDR(state.basket.goodsTotal + quote.fee),
    name: customerName,
    address,
    deliveryZone,
    deliveryTime,
    express,
    version: state.basket.version,
  };
  steps.push({ step: steps.length + 1, label: "Ringkasan siap — menunggu persetujuan Anda", ms: 0, ok: true, detail: `Bayar ${summary.grandTotalText} (${summary.goodsTotalText} + ongkir ${summary.delivery.feeText}).` });
  return { ok: true, steps, summary, ms: Math.round((now() - started) * 10) / 10 };
}

/**
 * Place the order for a summary the visitor has just confirmed. This is the
 * only step that changes anything irreversible, and it runs only after the
 * visitor clicks "Setuju & buat pesanan" in the page (or the ?demo=zero-key
 * recording mode, which says so on screen).
 *
 * :param page: A HubPage.
 * :param summary: The summary runZeroKeyOrder returned.
 * :return: {ok: true, receipt} or the site's refusal {ok: false, reason}.
 */
export function confirmZeroKeyOrder(page, summary) {
  return page.submitOrder({
    customerName: summary.name,
    address: summary.address,
    deliveryZone: summary.deliveryZone,
    deliveryTime: summary.deliveryTime,
    express: summary.express,
    expectedVersion: summary.version,
  });
}
