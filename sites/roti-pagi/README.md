# Roti Pagi — agentified bakery (PasarKu)

Toko roti fiktif di Jl. Sudirman, Pekanbaru. One of the three peer sites of
**PasarKu** (Open Agentic Web Challenge entry): one message orders from three
independent shops. This site is the bakery; the vegetable shop (`sayur-segar`)
and the courier (`antar-cepat`) and the hub (`pasarku-hub`) are built in the same phase (E5–E7).

## Run it

```shell
node <spec-repo>/skills/agentify-website/scripts/serve_site.mjs . --host ::1 --port 8082
```

Then open http://[::1]:8082/. The assistant needs your own LLM key
(⚙ AI model settings); nothing is sent anywhere until you add one. To try the
chat without a key, use the console checks in the skill's
`references/bundle_and_hosting.md` ("Check without a key").

## Test it

```shell
node <spec-repo>/skills/agentify-website/scripts/build_network.mjs roti_pagi.hocon --manifest agent-manifest.json --check
node --test "tests/*.test.mjs"
```

## What the assistant can do

- Answer from the real catalog: 12 breads and pastries with prices, units and stock.
- Add items to the basket and set exact quantities (undoable on the page).
- Place a pickup order (name + address, confirmed in a dialog first). Payment is
  at the shop on pickup; the site takes no payment.
- It declines what the shop cannot do: birthday cakes, delivery by itself, online payment,
  coupons, tracking, refunds, or items not in the catalog (meat, fruit, rice).

## Network

- Network URL: `<site base>/roti_pagi` (the folder that holds
  `agent-manifest.json`, then the network name).
- Other agent sites that call it get no site tools, so their assistant points to
  this site's page. They do get the catalog read the bridge shares, and the hub may order through the reserve-order window
  (`bridge/bridge-actions.js`: catalog + shop facts only, no basket, no orders).
- This site calls no partner sites yet (the hub links it in E6).

## Data note

All prices, stock levels, names and addresses here are **fictional but
consistent** — realistic Pekanbaru market prices, written for the demo. The
catalog in `js/roti-data.js` is the site's copy of `data/catalog-roti.json`
in the repo root; a test checks the two stay identical. Nothing here claims to
be real data from a real shop.

## Files the skill added

- `roti_pagi.hocon` — the network (source of truth); `roti_pagi.network.json`
  is generated, do not edit by hand.
- `agent-manifest.json`, `links.json`, `agent-mcp.json`, `.well-known/` — public bundle.
- `site-actions.js` — the site's operations as `website_*` tools.
- `site.js` — boots the assistant + the confirmation dialog.
- `bridge/` — the action bridge other agent sites load; `bridge-actions.js`
  shares the catalog read.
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
