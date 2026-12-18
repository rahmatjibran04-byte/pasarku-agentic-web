# Eval results — PasarKu (E13)

Run: 2026-12-18T01:04:19.590Z — 2026-12-18T01:04:19.899Z. Runner: `node eval/run-eval.mjs` (`npm run eval`). No model, no key, no browser.

## B1 — scenarios: 14/14

| ID | Kind | Result | ms | Evidence |
|----|------|--------|----|----------|
| S1 | success | PASS | 26.1 | goods Rp76.000, fee Rp8.000, grand Rp84.000, receipt PK-0001, oracle match 100% |
| S2 | success | PASS | 1.8 | goods Rp154.000, fee Rp0, grand Rp154.000, receipt PK-0001, oracle match 100% |
| S3 | success | PASS | 1 | goods Rp42.000, fee Rp19.000, grand Rp61.000, receipt PK-0001, oracle match 100% |
| S4 | success | PASS | 1.8 | fee Rp10.000 for Marpoyan Damai, oracle match, no receipt |
| S5 | success | PASS | 0.8 | goods Rp27.000, fee Rp20.000, grand Rp47.000, receipt PK-0001, oracle match 100% |
| S6 | success | PASS | 0.9 | goods Rp59.000, fee Rp16.000, grand Rp75.000, receipt PK-0001, oracle match 100% |
| S7 | success | PASS | 0.4 | goods Rp12.000, version 2 |
| S8 | success | PASS | 1.1 | first PK-0001 Rp84.000, second PK-0002 Rp48.000 |
| S9 | success | PASS | 1 | allowed_keys [] on both agents; 4 private fields in (user_key, home_address, session_token, phone), 0 out |
| N1 | negative | PASS | 6.6 | https://toko-asing.example not in allowed_peers (https://pasarku-sayur-segar.netlify.app, https://pasarku-roti-pagi.pages.dev, https://pasarku-antar-cepat.vercel.app); policy closed; 3 consent labels |
| N2 | negative | PASS | 1.3 | validation errors: Network 'tools' array must not be empty. No front-man agent found.; unknown name resolves to nothing; malformed JSON throws |
| N3 | negative | PASS | 0.2 | max_steps 12; step 13 refused: "Permintaan melebihi batas: 13 langkah, batas 12 langkah. Minta yang lebih singkat, atau pecah jadi dua pesan." |
| N5 | negative | PASS | 0.4 | cycle refused: "composition cycle detected: http://127.0.0.1:8080::pasarku_hub -> http://127.0.0.1:8080::pasarku_hub"; second call to same peer refused: "that network was already consulted for this query" |
| N4 | negative | PASS | 0.9 | Cabai Rawit Merah tidak tersedia dalam jumlah 50 — stok tinggal 12. Alternatif yang tersedia: Daun Bawang Rp3.000/ikat, Kangkung Rp4.000/ikat. |

## B2 — full order timing

- Zero-key, message -> receipt: median **0.3 ms** (runs: 0.4, 0.3, 0.3 ms). Reported as **< 1 ms** — the stable form: sub-millisecond medians jitter 0.3–0.4 ms between runs, so the exact median is kept in results.json and the human-readable claim stays < 1 ms.
- With-key: **not measured** — NOT MEASURED: needs a real key and a live browser; this runner has neither. Do not quote a with-key time until QA (E12) measures it in a browser.

## B3 — receipt totals vs independent oracle (data/*.json)

- 6/6 receipt scenarios recomputed exactly from data/*.json (goods total + delivery fee).

## B4 — consent before peer contact

- 3/3 peers have a consent label + allowed origin; peer policy: closed.
- Sayur Segar: https://pasarku-sayur-segar.netlify.app/sayur_segar (origin allowed: true)
- Roti Pagi: https://pasarku-roti-pagi.pages.dev/roti_pagi (origin allowed: true)
- Antar Cepat: https://pasarku-antar-cepat.vercel.app/antar_cepat (origin allowed: true)
- Live network log: Live browser network log (eval/network-log.json, 2026-12-06T05:37:37.086Z): 45 requests in 8000 ms after load with no consent given — 0 to peer origins. Raw log: eval/network-log.json.

## B5 — user key never reaches a peer

- Sentinel fake key `sk-test-PASARKU-7f3a9c1e`: **0** occurrences in peer-bound payloads.
- Key-like strings in **0/30** peer-facing files (none).

## B6 — honest failure

- N4: PASS — Cabai Rawit Merah tidak tersedia dalam jumlah 50 — stok tinggal 12. Alternatif yang tersedia: Daun Bawang Rp3.000/ikat, Kangkung Rp4.000/ikat.

## B7 — quickstart dry-run

- Automated dry-run: node scripts/serve.mjs + fetch / and /agent-manifest.json (the README quickstart's own commands). Not a stranger test — that is QA (E12).
- serve + front page + manifest in 0.2s (first byte 234.3 ms); page OK, manifest OK
- Reported as **< 1 s** — the stable form: fresh runs measure 0.2–0.3 s, so the exact seconds stay in results.json and the human-readable claim stays < 1 s.

## Verdict: ALL PASS
