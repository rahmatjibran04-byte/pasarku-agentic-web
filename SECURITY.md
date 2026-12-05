# Security policy — PasarKu

## No keys in this repo

There are no API keys, tokens, passwords, or personal data in this
repository. `.env.example` is empty on purpose: your key is never written
to a file here. If you find anything that looks like a credential in the
repo, treat it as a leak and report it (below) — do not use it.

## How keys work here

- **Bring your own key (BYOK).** The keyed assistant takes your LLM key in
  the browser's **⚙ AI model settings** panel on each site. The runtime
  stores it in origin-scoped `localStorage` in your browser and sends it
  only to the router you chose (default: Otari, `https://api.otari.ai/api/v1`).
- **The key never reaches a peer site.** Peer networks inherit the caller's
  router and cannot change it; a peer never receives the key. This is
  checked by the eval: `eval/run-eval.mjs` (B5) puts a sentinel fake key in
  every peer-bound payload and asserts it appears 0 times, and scans all
  30 peer-facing files for key-like strings (0 found).
- **No payment data.** There is no payment anywhere in this project. Orders
  are paid at the shops on pickup, or to the courier when the goods arrive —
  that is a property of the demo, not a missing integration.
- **Orders live only in your tab.** There is no server. No order, name, or
  address leaves your browser except inside a request you approved to a
  peer site (the address you gave for delivery).

## Reporting a vulnerability

Open a GitHub issue in this repo with "SECURITY" in the title, or contact
the repo owner. Do not open a public issue with exploit details, credentials,
or personal data in it. We will confirm receipt and fix verified issues in
the open, in this repo.

## What this policy does not cover

The demo data (prices, stock, names, addresses) is fictional, written for
the demo. The hosting checklist in `PEER-CONFIG.md` / `HOSTING.md` is about
CORS headers on static hosts, not about secrets: those hosts need no
credentials in this repo either.
