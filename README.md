# PasarKu — one message orders from three independent shops

> **PasarKu — one message orders from three independent shops, and you watch their agents do it in your own browser.**

Entry for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/)
(Devpost, deadline 11 Jan 2027). Three independent static agent websites — a vegetable
shop, a bakery and a courier — that serve a customer from one message, in the customer's
own browser, following the
[Worldwide Agentic Web MVP spec 0.3](https://github.com/cognizant-ai-labs/agentic-web).

**Status: foundation (E1–E4), 6 Dec 2026.** This is a temporary README. The winner-pattern
README (measured results first, screenshots, quickstart) is written in Week 3 (E10).

## What is here now

| Path | What it is |
|---|---|
| `index.html` + `agent-manifest.json` (repo root) | E1 hosting trial page — proves this host serves public files with CORS headers |
| `HOSTING.md` | E1 results: which hosts passed CORS, and what is still needed for 3 origins |
| `sites/sayur-segar/` | E3: the first agentified site (vegetable shop), built with `skills/agentify-website` |
| `data/` | E4: grounded catalogues (vegetables, bread) + courier tariffs — fictional but consistent, realistic Pekanbaru prices |

## Run the vegetable shop locally

```shell
node <spec-repo>/skills/agentify-website/scripts/serve_site.mjs sites/sayur-segar --port 8080
```

Then open http://127.0.0.1:8080/. The assistant needs your own LLM key
(⚙ AI model settings); nothing is sent anywhere until you add one.

## Tests

```shell
node <spec-repo>/skills/agentify-website/scripts/build_network.mjs sites/sayur-segar/sayur_segar.hocon --manifest sites/sayur-segar/agent-manifest.json --check
node --test "sites/sayur-segar/tests/*.test.mjs"
```

## Data note

All prices, stock levels, names and addresses in `data/` and in the sites are
**fictional but consistent** — realistic Pekanbaru market prices, written for the demo.
Nothing here claims to be real data from a real shop.

## License

MIT. See `LICENSE`.
