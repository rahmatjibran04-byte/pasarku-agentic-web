# Sayur Segar — agentified vegetable shop (PasarKu)

Warung sayur fiktif di Pasar Sail, Pekanbaru. One of the three peer sites of
**PasarKu** (Open Agentic Web Challenge entry): one message orders from three
independent shops. This site is the vegetable shop; the bakery (`roti-pagi`)
and the courier (`antar-cepat`) and the hub (`pasarku-hub`) come in later phases.

## Run it

```shell
node <spec-repo>/skills/agentify-website/scripts/serve_site.mjs . --port 8080
```

Then open http://127.0.0.1:8080/. The assistant needs your own LLM key
(⚙ AI model settings); nothing is sent anywhere until you add one. To try the
chat without a key, use the console checks in the skill's
`references/bundle_and_hosting.md` ("Check without a key").

## Test it

```shell
node <spec-repo>/skills/agentify-website/scripts/build_network.mjs sayur_segar.hocon --manifest agent-manifest.json --check
node --test "tests/*.test.mjs"
```

## What the assistant can do

- Answer from the real catalog: 18 vegetables and staples with prices, units and stock.
- Add items to the basket and set exact quantities (undoable on the page).
- Place a pickup order (name + address, confirmed in a dialog first). Payment is
  at the shop on pickup; the site takes no payment.
- It declines what the shop cannot do: delivery by itself, online payment,
  coupons, tracking, refunds, or items not in the catalog (meat, fruit, rice).

## Network

- Network URL: `<site base>/sayur_segar` (the folder that holds
  `agent-manifest.json`, then the network name).
- Other agent sites that call it get no site tools, so their assistant points to
  this site's page. They do get the catalog read the bridge shares
  (`bridge/bridge-actions.js`: catalog + shop facts only, no basket, no orders).
- This site calls no partner sites yet (the hub links it in E6).

## Data note

All prices, stock levels, names and addresses here are **fictional but
consistent** — realistic Pekanbaru market prices, written for the demo. The
catalog in `js/sayur-data.js` is the site's copy of `data/catalog-sayur.json`
in the repo root; a test checks the two stay identical. Nothing here claims to
be real data from a real shop.

## Files the skill added

- `sayur_segar.hocon` — the network (source of truth); `sayur_segar.network.json`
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
