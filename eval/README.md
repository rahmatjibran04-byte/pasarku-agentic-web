# eval/ — measurable evidence for PasarKu (E8)

Run everything with no key, no browser, no network:

```shell
npm run eval          # node eval/run-eval.mjs — 12 scenarios + evidence B1–B7
```

`npm run eval` writes `eval/results.json` (machine-readable) and
`eval/RESULTS.md` (human-readable), and exits non-zero when any scenario
fails. Latest run: **12/12 scenarios pass** — see `RESULTS.md` for the
measured numbers.

## What is checked

| File | What it does |
|---|---|
| `scenarios.mjs` | The 12 scenarios as data: 8 success (S1–S8) + 4 negative (N1–N4). Expected totals were worked out by hand from `data/*.json` and are listed with their arithmetic. |
| `run-eval.mjs` | The runner. Drives the hub's real page functions (via the zero-key flow), recomputes every receipt from `data/*.json` as an independent oracle, and checks the consent/key/budget gates. |
| `network-log.mjs` | Optional live-browser check for B4: loads the hub in headless Chrome, waits 8 s with no consent given, and records every request. Run: `node eval/network-log.mjs`. Writes `network-log.json`. Needs Chrome (`CHROME_BIN` or the Playwright cache). |
| `results.json` | Raw output of the latest `npm run eval`. |
| `RESULTS.md` | The same results as a readable table, with the B1–B7 evidence. |
| `network-log.json` | Raw output of the latest network-log check (0 requests to peer origins before consent). |

## Evidence targets (CONCEPT.md §6)

- **B1** — 12/12 scenarios pass.
- **B2** — full zero-key order, message → receipt: median of 3 fresh runs,
  measured in the runner (sub-millisecond for the pure functions; the
  browser-perceived time also includes page load and the visitor's clicks).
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
  commands): ~0.2 s. A real stranger test is QA (E12), not claimed here.

## Adding a scenario

1. Add the entry to `scenarios.mjs` with hand-computed expected totals.
2. Add the branch in `run-eval.mjs` (or reuse the S1 pattern for a new
   zero-key order).
3. Run `npm run eval` — the scenario counts toward B1, so it must pass.
