# eval/ — measurable evidence for PasarKu (E13)

Run everything with no key, no browser, no network:

```shell
npm run eval          # node eval/run-eval.mjs — 14 scenarios + evidence B1–B7
```

`npm run eval` writes `eval/results.json` (machine-readable) and
`eval/RESULTS.md` (human-readable), and exits non-zero when any scenario
fails. Latest run: **14/14 scenarios pass** — see `RESULTS.md` for the
measured numbers.

## What is checked

| File | What it does |
|---|---|
| `scenarios.mjs` | The 14 scenarios as data: 9 success (S1–S9) + 5 negative (N1–N5). Expected totals were worked out by hand from `data/*.json` and are listed with their arithmetic. |
| `run-eval.mjs` | The runner. Drives the hub's real page functions (via the zero-key flow), recomputes every receipt from `data/*.json` as an independent oracle, and checks the consent/key/budget/sly_data/cycle gates. |
| `network-log.mjs` | Optional live-browser check for B4: loads the hub in headless Chrome, waits 8 s with no consent given, and records every request. Run: `node eval/network-log.mjs`. Writes `network-log.json`. Needs Chrome (`CHROME_BIN` or the Playwright cache). |
| `mock-router.mjs` | Local scripted (mock) OpenAI-compatible router for the peer-load demo. NOT a real model: it replays a fixed script of tool calls and answers from the real tool results it receives. Run: `node eval/mock-router.mjs [--port 8091]`. |
| `browser-peer-load.mjs` | Scripted-model peer-load demo in a real browser (MOCK, labelled honestly): consent card → Allow → peer fetched from 2nd origin → peer answers with its real numbers; key sent only to the chosen router. Writes `browser-peer-load/log.json` + 3 screenshots. Needs Chrome. |
| `browser-shots.mjs` | Re-takes all screenshots: hub start, filled basket, zero-key demo, receipt close-up, roti-pagi, antar-cepat, BYOK panel + delete proof. Writes `docs/screenshots/*.png` + `browser-peer-load/byok*.png` + `byok.json`. Needs Chrome. |
| `browser-peer-load/` | Evidence of the mock peer-load run: `log.json`, `01-chat-ready.png`, `02-consent-card.png`, `03-peer-answer.png`, `byok-panel.png`, `byok-deleted.png`, `byok.json`. |
| `results.json` | Raw output of the latest `npm run eval`. |
| `RESULTS.md` | The same results as a readable table, with the B1–B7 evidence. |
| `network-log.json` | Raw output of the latest network-log check (0 requests to peer origins before consent). |

## Evidence targets (CONCEPT.md §6)

- **B1** — 14/14 scenarios pass.
- **B2** — full zero-key order, message → receipt: median of 3 fresh runs,
  measured in the runner (sub-millisecond for the pure functions; the
  browser-perceived time also includes page load and the visitor's clicks).
  Reported as **< 1 ms** (stable form — medians jitter 0.3–0.4 ms between
  runs; the exact numbers stay in `results.json`).
  With-key timing is **not measured** here — it needs a key and a live
  browser, and is reported as such, never guessed.
- **B3** — every receipt total recomputed from `data/*.json`: 6/6 receipt
  scenarios match exactly.
- **B4** — consent card config 3/3 peers + live network log: 0 requests to
  peer origins before consent (45 requests total, 44 to the hub origin).
- **B5** — a sentinel fake key appears 0 times in peer-bound payloads; 0
  key-like strings in 30 peer-facing files.
- **B6** — N4: stock-out answered honestly with alternatives, nothing ordered.
- **B7** — automated quickstart dry-run (serve + fetch from the README's own
  commands): reported as **< 1 s** (stable form — fresh runs measure
  0.2–0.3 s). A real stranger test is QA (E12), not claimed here.

## Adding a scenario

1. Add the entry to `scenarios.mjs` with hand-computed expected totals.
2. Add the branch in `run-eval.mjs` (or reuse the S1 pattern for a new
   zero-key order).
3. Run `npm run eval` — the scenario counts toward B1, so it must pass.
