# PasarKu Hub — one message orders from three independent shops

The PasarKu hub (Open Agentic Web Challenge entry): one message orders from
three independent shops, and you watch their agents do it in your own browser.
This site is the hub; the three peer sites are `sayur-segar` (vegetables),
`roti-pagi` (bread) and `antar-cepat` (courier). The hub calls all three after
the visitor agrees on a consent card for each.

## Run it (local, with the three peers)

Serve each site on its own loopback origin, in four terminals:

```shell
node <spec-repo>/skills/agentify-website/scripts/serve_site.mjs sites/pasarku-hub --port 8080 --open-as 127.0.0.1
node <spec-repo>/skills/agentify-website/scripts/serve_site.mjs sites/sayur-segar --port 8081 --open-as localhost
node <spec-repo>/skills/agentify-website/scripts/serve_site.mjs sites/roti-pagi --host ::1 --port 8082
node <spec-repo>/skills/agentify-website/scripts/serve_site.mjs sites/antar-cepat --port 8083 --open-as localhost
```

Then open http://127.0.0.1:8080/. The assistant needs your own LLM key
(⚙ AI model settings); nothing is sent anywhere until you add one.

## Demo without a key (deterministic)

No key? Use the **"Demo tanpa key"** section on the page, or open
http://127.0.0.1:8080/?demo=zero-key — the demo runs itself and ends in
receipt PK-0001. It calls the same page functions as the assistant's tools
(`js/zero-key.js`: parse → stock check → basket → quote → receipt), with no
model call, no key, and no network request. The steps stream live, one at a
time, with each step's real measured time — not a static numbered list. Honest limit, stated on the page:
this mode does **not** contact the three peer networks — it uses the hub's own
copies of their public catalogs and tariffs. A live peer call needs the keyed
assistant and your consent on each card. Tests: `tests/zero-key.test.mjs`
(11 tests); eval scenarios S1–S9 + N1–N5 in `eval/` run the same flow.

Why four origins on three host names: the skill allows http only on
`localhost`, `127.0.0.1` and `[::1]`, so Sayur Segar and Antar Cepat share the
`localhost` host on different ports (8081 and 8083). Different ports are
different origins, so consent cards still appear — but the two sites share the
key-cookie host. Local testing only, with a low-limit key; production hosts are
all distinct, so this goes away. See `PEER-CONFIG.md` in the repo.

## Test it

```shell
node <spec-repo>/skills/agentify-website/scripts/build_network.mjs pasarku_hub.hocon --manifest agent-manifest.json --check
node --test "tests/*.test.mjs"
```

Check each peer the way a caller does (with the servers above running):

```shell
node <spec-repo>/skills/agentify-website/scripts/check_partner.mjs http://localhost:8081/sayur_segar --origin http://127.0.0.1:8080
node <spec-repo>/skills/agentify-website/scripts/check_partner.mjs "http://[::1]:8082/roti_pagi" --origin http://127.0.0.1:8080
node <spec-repo>/skills/agentify-website/scripts/check_partner.mjs http://localhost:8083/antar_cepat --origin http://127.0.0.1:8080
node <spec-repo>/skills/agentify-website/scripts/check_partner.mjs http://127.0.0.1:8080/pasarku_hub
```

## What the assistant can do

- Take one shopping message ("Belanja mingguan: sayur untuk 4 orang 3 hari,
  roti 2 loaf, antar ke Jl. Samarinda No. 5 jam 4 sore") and arrange it across
  the three shops.
- Ask each peer to confirm live stock, prices and fees first (one partner call
  each per message, after the visitor agrees on a consent card), then build one
  combined basket with totals worked out by this site's own functions.
- Quote the delivery fee from the courier tariff, including free delivery
  (goods ≥ Rp150.000 and distance ≤ 5 km).
- Place one combined order (name + address + zone + time, confirmed in a
  dialog first) and show one receipt: per-shop lines, goods total, delivery
  fee, grand total. Payment is at the shops on pickup, or to the courier when
  the goods arrive; the site takes no payment.
- Offer to also reserve the order at each shop: when the visitor agrees, the
  peer's own window opens, where the visitor checks it and types their own
  details — the assistant never asks for them in chat.
- Before presenting a receipt, ask `pasarku_validator` — the second agent in
  this network — to re-check its arithmetic, and report what it says
  (spec MVP 0.3 §6 check #1: a two-agent HOCON network; test
  `testValidatorAgentDelegation`).
- It declines what the hub cannot do: delivery outside Pekanbaru (more than
  20 km from Pasar Sail), online payment, real-time courier tracking, or items
  not in the shops' catalogs.

## Linked sites

- Sayur Segar — network `http://localhost:8081/sayur_segar` (local only).
  What the consent card shows: "Sayur Segar", its host, and the first 140
  characters of the request. **Always allow** skips the card for every partner
  on that host until the page is reloaded.
- Roti Pagi — network `http://[::1]:8082/roti_pagi` (local only).
- Antar Cepat — network `http://localhost:8083/antar_cepat` (local only).
- What a request contains: one or two short sentences with the items and
  quantities, or the zone and goods total — never names, emails, phone numbers
  or booking codes. The runtime does not filter the request, so the visitor
  checks it on the card.
- Each partner's network runs in this browser on the visitor's key, with only
  the actions that partner's bridge shares with this site (catalog/tariff reads,
  plus the reserve-order/delivery writes). A call costs more than the card's
  token estimate.
- A partner that shares a write opens it in the partner's own window, where the
  visitor types their details, and the chat gets only a reference, such as a
  code, and what was done.

**Before hosting:** the three partner URLs above work only on this machine.
Replace them from the single checklist in `PEER-CONFIG.md` in the repo: the
partner tool URLs and `link_labels` in `pasarku_hub.hocon`, the origins in
`agent-manifest.json` (`allowed_peers`), the peer links in `js/hub-data.js`,
and the `CALLERS` lists in each peer's bridge window. Then rebuild and run
`check_partner.mjs` on the https URLs.

## Data note

All prices, stock levels, zones and addresses here are **fictional but
consistent** — realistic Pekanbaru market prices, written for the demo. The
catalogs and tariff in `js/hub-data.js` are the hub's copies of
`data/catalog-sayur.json`, `data/catalog-roti.json` and `data/tarif-kurir.json`
in the repo root; tests check they stay identical. Nothing here claims to be
real data from a real shop.

## What the hub does NOT share (deny-by-default)

The hub's bridge shares no actions: the combined basket and the receipt belong
to one visitor, so no other site gets them. Peers get only what their own
bridges share (see each peer's README). No `sly_data` field is allowed anywhere.

## Files the skill added

- `pasarku_hub.hocon` — the network (source of truth); `pasarku_hub.network.json`
  is generated, do not edit by hand.
- `agent-manifest.json`, `links.json`, `agent-mcp.json`, `.well-known/` — public bundle.
- `site-actions.js` — the site's operations as `website_*` tools.
- `js/zero-key.js` + `js/zero-key-ui.js` — the zero-key deterministic demo
  (E9): same page functions, no model, no key; `tests/zero-key.test.mjs`.
- `site.js` — boots the assistant + the confirmation dialog.
- `bridge/` — the action bridge the build writes; it shares no actions.
- `runtime/` — the skill's browser runtime, copied unchanged.
- `tests/` — Node tests with a DOM stand-in and a scripted model (no LLM calls).
- `_headers` — CORS headers for Netlify / Cloudflare Pages hosting.

## Limits (honest, from the skill)

- Static hosting only, with a patched copy of nsdeploy's runtime.
- `write` actions run without showing the visitor first, which the spec does not
  allow, so a model that follows text in a partner's answer could change the
  page's state without asking.
- Every agent can see every `website_*` tool.
- Partners get only the actions `bridge/bridge-actions.js` shares with them.
- Each partner call runs on the visitor's key after the visitor agrees, at most 4
  per message and 1 per partner.
- A partner that accepts the connection but never answers leaves the chat waiting,
  with no way to stop it except reloading the page.
- The consent card shows only the first 140 characters of a request, and the
  partner gets all of it.
- The LLM provider must allow CORS.
- The network file, including instructions, is public.
