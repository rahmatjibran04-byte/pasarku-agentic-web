# PasarKu — one message orders from three independent shops

> **PasarKu — one message orders from three independent shops, and you watch their agents do it in your own browser.**

Entry for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/)
(Devpost, deadline 11 Jan 2027). A housewife in Pekanbaru wants her weekly shop:
vegetables from one stall, bread from another, a courier to deliver it. Today that is
three WhatsApp chats, three rounds of haggling, and no one knows the final total until
everyone replies. PasarKu flips it: **one message, three shops, one receipt** — written
in her own browser, with her approval at every step between shops. No central
marketplace. Three independent static agent websites, following the
[Worldwide Agentic Web MVP spec 0.3](https://github.com/cognizant-ai-labs/agentic-web).

## Results — measured, not claimed

| Check | Result | Raw evidence |
|---|---|---|
| Eval scenarios (`npm run eval`) | **14/14 pass** (9 success + 5 negative) | [eval/RESULTS.md](eval/RESULTS.md) · [eval/results.json](eval/results.json) |
| Node tests, per action per site (`npm test`) | **107/107 pass** (hub 36, sayur 24, roti 24, kurir 23) | `sites/*/tests/*.test.mjs` |
| Full order, zero-key, message → receipt | **< 1 ms** (median of 3 runs, exact numbers in `eval/results.json`) | [eval/RESULTS.md](eval/RESULTS.md) §B2 |
| Receipt totals vs independent oracle (`data/*.json`) | **6/6 match exactly** (0 invented numbers) | [eval/RESULTS.md](eval/RESULTS.md) §B3 |
| Consent before peer contact | **3/3 peers** labelled + allowed; live network log: **0 requests to peer origins** before consent (45 requests total, 44 to the hub) | [eval/network-log.json](eval/network-log.json) |
| User key reaching a peer | **0 occurrences** (sentinel fake key in every peer-bound payload; 0 key-like strings in 30 peer-facing files) | [eval/RESULTS.md](eval/RESULTS.md) §B5 |
| Private context (`sly_data`) reaching a peer | **0 fields** — both hub agents declare `allow.sly_data: []` (deny-by-default) | [eval/RESULTS.md](eval/RESULTS.md) §S9 |
| Composition cycle stopped | **Refused with a visible error** (`COMPOSITION_CYCLE`); 2nd call to same peer in one query refused | [eval/RESULTS.md](eval/RESULTS.md) §N5 |
| Peer load after consent, scripted model (MOCK) | **PASS in a real browser** — consent card → Allow → peer manifest + network fetched from 2nd origin → peer answers with its real numbers (Rp40.000); key sent only to the chosen router | [eval/browser-peer-load/log.json](eval/browser-peer-load/log.json) |
| Stock-out answered honestly | "tidak tersedia" + in-stock alternatives; **no receipt, no basket change** | [eval/RESULTS.md](eval/RESULTS.md) §B6 |
| Quickstart dry-run (serve + fetch from README) | **< 1 s** to first page + manifest | [eval/RESULTS.md](eval/RESULTS.md) §B7 |

With-key timing is **not measured** yet: it needs a real key and a live browser,
and this repo does not guess numbers it has not measured. See Known limits.

![Receipt PK-0001 for Rp84.000, close-up: 2× Wortel, 1× Tomat + 2× Roti Tawar Putih, belanja Rp76.000 + ongkir Rp8.000](docs/screenshots/receipt-closeup.png)

*Receipt PK-0001, close-up — 2× Wortel, 1× Tomat + 2× Roti Tawar Putih,
belanja Rp76.000 + ongkir Rp8.000 = Rp84.000. The basket above it now says
"Keranjang dikosongkan setelah pesanan PK-0001 dibuat", and the last demo step
reads as the outcome, not as "waiting for approval".*

![Consent card in a real browser: "Contact Sayur Segar on your behalf?", localhost:8081, request text, Allow / Always allow / Decline](eval/browser-peer-load/02-consent-card.png)

*A consent card in a real browser (scripted-model run, see below): the peer's
name, origin and the exact request text, before anything is fetched from the
peer. Full-page shots: [hub start](docs/screenshots/hub-start.png) ·
[filled basket](docs/screenshots/cart-filled.png) ·
[zero-key demo](docs/screenshots/hub-zero-key.png) ·
[Sayur Segar](docs/screenshots/sayur-segar.png) ·
[Roti Pagi](docs/screenshots/roti-pagi.png) ·
[Antar Cepat](docs/screenshots/antar-cepat.png).*

```mermaid
flowchart LR
    V["Visitor\n(one message)"] --> H["pasarku-hub\nassistant + basket + receipt"]
    H -->|"consent card"| S["sayur-segar\nvegetables: stock + price"]
    H -->|"consent card"| R["roti-pagi\nbread: stock + price"]
    H -->|"consent card"| K["antar-cepat\ncourier: fee + slot"]
    S --> H
    R --> H
    K --> H
    H --> RC["Receipt PK-0001\nRp84.000"]
```

## Quickstart — no key needed

```shell
git clone https://github.com/rahmatjibran04-byte/pasarku-agentic-web.git
cd pasarku-agentic-web
node scripts/serve-all.mjs
```

Open **http://127.0.0.1:8080/?demo=zero-key** — the demo runs itself and ends in
receipt PK-0001. Or open **http://127.0.0.1:8080/** and click **"Jalankan demo
tanpa key"**, then **"Setuju & buat pesanan"**.

That is the whole demo path: no key, no model call, no network request beyond
the four local sites. It uses the sites' own deterministic functions, so its
numbers are exactly the sites' numbers.

For the live keyed assistant instead: open the hub, click **⚙ AI model settings**,
paste your own key (Otari by default, or OpenRouter) — the key stays in your
browser and is never sent to a peer site. The keyed chat is the bonus; the
zero-key demo is the main path.

Requires Node.js 22+ and nothing else. The four sites run on four loopback
origins (hub `127.0.0.1:8080`, sayur `localhost:8081`, roti `[::1]:8082`, kurir
`localhost:8083`), so the browser treats them as different sites and the
consent cards appear — exactly like the Marrow Point example in the spec repo.

## Example — input → output

**Input** (one message, typed or pasted):

> Belanja mingguan: 2 kg wortel, 1 kg tomat, 2 loaf roti tawar putih, antar ke Jl. Samarinda No. 5 jam 4 sore, atas nama Budi Santoso.

**Output** (receipt PK-0001, from the sites' own functions):

| Line | Detail | Amount |
|---|---|---|
| 2 × Wortel (Sayur Segar) | Rp14.000/kg | Rp28.000 |
| 1 × Tomat (Sayur Segar) | Rp12.000/kg | Rp12.000 |
| 2 × Roti Tawar Putih (Roti Pagi) | Rp18.000/loaf | Rp36.000 |
| Goods total | | **Rp76.000** |
| Delivery, Pusat Kota 2 km (Antar Cepat) | Rp8.000 for the first 3 km | **Rp8.000** |
| **Grand total** | | **Rp84.000** |

Delivery to Budi Santoso, Jl. Samarinda No. 5, at 16:00 WIB. Pay at the shops on
pickup, or to the courier when the goods arrive — this site takes no payment.

**When something is not available**, the answer is honest, not invented:

> 50 kg cabai rawit merah → "Cabai Rawit Merah tidak tersedia dalam jumlah 50 —
> stok tinggal 12. Alternatif yang tersedia: Daun Bawang Rp3.000/ikat, Kangkung
> Rp4.000/ikat." No receipt is created, the basket stays empty. ([eval N4](eval/RESULTS.md))

## How it works

| Site | What it is | Agent + tools |
|---|---|---|
| `sites/pasarku-hub/` | The market: chat, combined basket, execution stream, receipt | `pasarku_assistant`: `website_get_hub_state`, `website_search_produce`, `website_search_bakery`, `website_quote_delivery`, `website_build_basket`, `website_place_order` (irreversible → confirmation dialog) + partner tools to the three peers + `pasarku_validator` (second agent in the network: re-checks a receipt's arithmetic before it is presented) |
| `sites/sayur-segar/` | Vegetable stall: catalog, stock, basket | `sayur_segar` front agent; shared read `get_shop_state` (any caller), shared write `reserve_order` (hub origin only, visitor types details in the peer's own window) |
| `sites/roti-pagi/` | Bakery: catalog, stock, basket | Same shape as the vegetable stall |
| `sites/antar-cepat/` | Courier: 6 Pekanbaru zones, tariff, booking | `antar_cepat` front agent; shared reads `get_courier_state` + `get_delivery_quote`, shared write `reserve_delivery` (hub origin only) |

**Rules that make the numbers honest:**

- Every price and total comes from a site function (`HubData.quoteFee`,
  `HubPage.buildBasket`, …), never from model text. The eval recomputes each
  receipt from `data/*.json` and requires an exact match.
- A peer is contacted only after the visitor approves its consent card, which
  names the peer's origin and shows the request. Peer policy is `closed`;
  `allowed_peers` lists exactly the three peer origins. The runtime defers
  every peer fetch until after consent — verified with a real browser network
  log: 0 peer requests before consent.
- The visitor's key is sent only to the router they chose, never to a peer,
  never in a URL, manifest, network file, prompt, or log.
- Irreversible actions (`place_order`, `book_delivery`) need the visitor's
  confirmation first, with a read-only check; a stale basket version or an
  empty basket refuses the order with a visible reason.
- Over-budget requests stop with a visible error: the hub network allows
  `max_steps: 12`; a 13-step plan is refused before it runs.

## Repository layout

| Path | What it is |
|---|---|
| `sites/` | The four agent websites (each: manifest, network, runtime, site actions, page, tests) |
| `eval/` | Measurable evidence: 14 scenarios + `npm run eval` + live-browser network-log check + scripted-model peer-load demo (`browser-peer-load/`) + screenshot driver (`browser-shots.mjs`, `mock-router.mjs`) |
| `scripts/` | `serve.mjs` (static server with CORS headers) and `serve-all.mjs` (all four sites at once) |
| `data/` | Grounded catalogs + courier tariff (fictional but consistent, realistic Pekanbaru prices) |
| `docs/screenshots/` | Real browser screenshots of the flow |
| `HOSTING.md` / `PEER-CONFIG.md` | Hosting validation (hub live on GitHub Pages root; 2 peer origins still need the owner to connect them) and the single place where production peer URLs are swapped in |
| `package.json` | `npm test`, `npm run eval`, `npm run serve` |
| `.github/workflows/ci.yml` | Build `--check` + tests + eval on every push |
| `SECURITY.md` / `.env.example` | No keys in this repo; the example env file is empty on purpose |
| `delete-files.py` / `enable-pages.py` | **Local-only admin scripts, not shipped to the repo** (they are not in git; the QA diff confirmed it). One-off E1 tools: `enable-pages.py` turned GitHub Pages on for this repo, `delete-files.py` deletes repo paths. Both authenticate through the registered `custom.github` credential (surrogate, no secret in the files) and are kept locally only as a record of how the repo was set up. |
| `/` (repo root) | **Deploy copy of the hub** (`sites/pasarku-hub/`, without `tests/`): the real PasarKu hub served by GitHub Pages at https://rahmatjibran04-byte.github.io/pasarku-agentic-web/ — this replaced the E1 trial page. Re-copy from `sites/pasarku-hub/` after hub changes; see `HOSTING.md`. |

## Tests + CI

```shell
npm test        # 107 Node tests (per action, per site) — all must pass
npm run eval    # 14 eval scenarios + evidence B1–B7 — all must pass
npm run check   # both, in order
node eval/network-log.mjs   # optional live-browser B4 check (needs Chrome)
node eval/browser-peer-load.mjs  # scripted-model peer-load demo in a real browser (MOCK — needs Chrome)
node eval/browser-shots.mjs     # re-take all screenshots (needs Chrome)
```

CI (`.github/workflows/ci.yml`) runs the skill's `build_network.mjs --check`
for all four networks, then `npm test`, then `npm run eval`, on every push to
`main`.

## Known limits — read before judging

- **Localhost only, for now — except the hub.** The hub itself is live on
  GitHub Pages at https://rahmatjibran04-byte.github.io/pasarku-agentic-web/
  (repo root now serves the real hub, not the E1 trial page — see
  `HOSTING.md`). Its three peers are still localhost, so a visitor on the live
  hub still needs the peers served locally until Netlify, Cloudflare Pages,
  and Vercel are connected by the owner. Until then, peer URLs are localhost
  and `PEER-CONFIG.md` is the single place they change.
- **Orders live only in the browser tab.** There is no server, no database,
  no payment, and no real delivery. An order is a receipt in the tab that
  made it. That is the spec's static-hosting shape, not a bug we hid.
- **The zero-key demo does not contact the peers.** It uses the hub's own
  copies of the peers' public catalogs and tariffs (tests check they stay
  identical to `data/*.json`). A live peer call needs the keyed assistant and
  your consent on each card. That path is demonstrated in a real browser with
  a scripted model and a local mock router — `node
  eval/browser-peer-load.mjs`, evidence in `eval/browser-peer-load/log.json`
  (consent card → Allow → peer manifest + network fetched from the second
  origin → peer answers with its real numbers; the key goes only to the
  chosen router). It is labelled MOCK there and here: the model is scripted,
  the key is the sentinel fake key, and a live keyed run still needs Otari
  credit. That verification is QA work, not claimed here.
- **The keyed assistant is a two-agent network.** The hub network has
  `pasarku_assistant` (front agent) and `pasarku_validator` (re-checks a
  receipt's arithmetic before it is presented). Both declare
  `allow.sly_data: []` — private context is deny-by-default: no field
  reaches a peer unless it is named, and none is named (eval S9).
- **The zero-key parser understands fixed patterns, not free language.** It
  parses quantities, item names, zones, and times with fixed rules; anything
  it cannot parse is reported as "cannot understand", never guessed. A bare
  "roti" is refused until you name the bread.
- **Runtime limits, inherited from the skill and documented in the research,
  not hidden:** a write action runs without a dialog first (the spec does not
  allow that — the model following text in a partner's reply could change
  page state without asking); each agent can see all `website_*` tools;
  partner calls are at most 4 per message and 1 per partner; a partner that
  accepts a connection but never answers leaves the chat waiting until
  reload; a consent card shows only the first 140 characters of the request
  although the partner receives all of it.
- **With-key timing is unmeasured.** The eval reports the zero-key time it
  measured (under 1 ms for the pure functions; exact medians in
  `eval/results.json`) and says plainly that the with-key time needs a key
  and a browser. Do not quote a with-key time from this repo.
- **Demo data is fictional.** All prices, stock levels, names, and addresses
  are realistic Pekanbaru market prices written for the demo, not data from
  real shops.

## Links

- Challenge: https://cognizant-agenticweb.devpost.com/ (submit by 11 Jan 2027)
- Spec: https://github.com/cognizant-ai-labs/agentic-web (MVP Profile 0.3)

## License

MIT. See `LICENSE`.
