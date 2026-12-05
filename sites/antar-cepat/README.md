# Antar Cepat — agentified courier (PasarKu)

Kurir fiktif di Pekanbaru. One of the three peer sites of
**PasarKu** (Open Agentic Web Challenge entry): one message orders from three
independent shops. This site is the courier; the vegetable shop (`sayur-segar`)
and the bakery (`roti-pagi`) are its peers, and the hub (`pasarku-hub`) calls all
three in the same phase (E5–E7).

## Run it

```shell
node <spec-repo>/skills/agentify-website/scripts/serve_site.mjs . --open-as localhost --port 8083
```

Then open http://localhost:8083/. The assistant needs your own LLM key
(⚙ AI model settings); nothing is sent anywhere until you add one. To try the
chat without a key, use the console checks in the skill's
`references/bundle_and_hosting.md` ("Check without a key").

## Test it

```shell
node <spec-repo>/skills/agentify-website/scripts/build_network.mjs antar_cepat.hocon --manifest agent-manifest.json --check
node --test "tests/*.test.mjs"
```

## What the assistant can do

- Quote a delivery fee from the site's own tariff: Rp8.000 for the first 3 km,
  then Rp2.000 per additional km, to 6 zones in Pekanbaru.
- Free delivery when the goods total is at least Rp150.000 AND the distance is
  at most 5 km (the distance fee is waived; an express order still pays the
  Rp5.000 express fee). The quote always shows the breakdown.
- Book a delivery (name + address + zone + time, confirmed in a dialog first).
  Payment is to the courier when the goods arrive; the site takes no payment.
- It declines what the courier cannot do: delivery outside Pekanbaru (more than
  20 km from Pasar Sail), online payment, real-time courier tracking, or delivery
  outside 08:00–20:00 WIB.

## Network

- Network URL: `<site base>/antar_cepat` (the folder that holds
  `agent-manifest.json`, then the network name).
- Other agent sites that call it get no site tools, so their assistant points to
  this site's page. They do get the tariff reads the bridge shares
  (`bridge/bridge-actions.js`: zones, tariff, rules and a computed quote only, no
  bookings), and the hub may book through the reserve-delivery window
  (`bridge/book-window.js`).
- This site calls no partner sites yet (the hub links it in E6).

## Data note

All prices, zones, distances and addresses here are **fictional but
consistent** — realistic Pekanbaru courier tariffs, written for the demo. The
tariff in `js/kurir-data.js` is the site's copy of `data/tarif-kurir.json`
in the repo root; a test checks the two stay identical. Nothing here claims to
be real data from a real courier.

## Files the skill added

- `antar_cepat.hocon` — the network (source of truth); `antar_cepat.network.json`
  is generated, do not edit by hand.
- `agent-manifest.json`, `links.json`, `agent-mcp.json`, `.well-known/` — public bundle.
- `site-actions.js` — the site's operations as `website_*` tools.
- `site.js` — boots the assistant + the confirmation dialog.
- `bridge/` — the action bridge other agent sites load; `bridge-actions.js`
  shares the tariff reads, `book-window.js` shares the delivery booking.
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
