# PEER-CONFIG — satu tempat ganti URL peer (PasarKu, E5–E7)

**Tanggal:** 6 Des 2026
**Status:** fase lokal selesai dan terverifikasi (lihat "Bukti fase lokal" di bawah).
URL produksi **belum diganti** — origin #2/#3 masih menunggu ukup
(`HOSTING.md`).

## Aturan keras

JANGAN menulis network yang memanggil peer lewat URL produksi sebelum origin
#2 dan #3 live DAN lolos tes CORS yang sama seperti GitHub Pages
(`HOSTING.md` § "Tes yang harus diulang per origin baru"). Sampai saat itu,
semua URL peer di bawah ini tetap localhost.

## Tata letak lokal saat ini (4 origin berbeda di satu mesin)

| Situs | Origin lokal | Network URL lokal | Serve |
|---|---|---|---|
| Hub (`pasarku-hub`) | `http://127.0.0.1:8080` | `http://127.0.0.1:8080/pasarku_hub` | `serve_site.mjs . --port 8080 --open-as 127.0.0.1` |
| Sayur (`sayur-segar`) | `http://localhost:8081` | `http://localhost:8081/sayur_segar` | `serve_site.mjs . --port 8081 --open-as localhost` |
| Roti (`roti-pagi`) | `http://[::1]:8082` | `http://[::1]:8082/roti_pagi` | `serve_site.mjs . --host ::1 --port 8082` |
| Kurir (`antar-cepat`) | `http://localhost:8083` | `http://localhost:8083/antar_cepat` | `serve_site.mjs . --port 8083 --open-as localhost` |

Perintah di atas dijalankan dari folder masing-masing situs
(`pasarku/sites/<situs>/`). Argumen pertama `serve_site.mjs` adalah **folder
situs (`.`)**, bukan file `.hocon`.

### Caveat localhost (hanya lokal, hilang di produksi)

- Skill hanya mengizinkan `http` pada `localhost`, `127.0.0.1`, dan `[::1]`
  — `http://127.0.0.2:8083` **ditolak build** ("Use https for every host but
  localhost, 127.0.0.1 and [::1]").
- Karena ada 4 situs dan hanya 3 host http yang diizinkan, sayur dan kurir
  berbagi host `localhost` (port berbeda = origin berbeda, kartu consent tetap
  muncul) — tapi keduanya berbagi key-cookie host. Hanya untuk pengujian lokal
  dengan key limit rendah. Di produksi tiap host berbeda, masalah ini hilang.

## Slot URL produksi (diisi saat origin live)

| Situs | Host rencana (`HOSTING.md`) | Origin produksi | Status |
|---|---|---|---|
| Hub (`pasarku-hub`) | GitHub Pages | `https://rahmatjibran04-byte.github.io/pasarku-agentic-web/` (hub served from repo root since E13) | ✅ Live, CORS lolos |
| Sayur (`sayur-segar`) | Netlify (gratis) | `https://<nama>.netlify.app` | ⏳ TBD — butuh ukup |
| Roti (`roti-pagi`) | Cloudflare Pages (gratis) | `https://<nama>.pages.dev` | ⏳ TBD — butuh ukup |
| Kurir (`antar-cepat`) | Vercel (gratis) | `https://<nama>.vercel.app` | ⏳ TBD — butuh ukup; fallback: jadi site action di hub |

## Checklist penggantian (ganti di sini saja, bukan tersebar)

### 1. Hub — `sites/pasarku-hub/` (satu-satunya situs yang memanggil peer)

| File | Field | Isi sekarang (lokal) | Ganti dengan |
|---|---|---|---|
| `pasarku_hub.hocon` | `link_labels` (3 baris) | `http://localhost:8081/sayur_segar`, `http://[::1]:8082/roti_pagi`, `http://localhost:8083/antar_cepat` | URL network produksi tiap peer |
| `pasarku_hub.hocon` | `tools` front agent (3 baris) | 3 URL network lokal yang sama | URL network produksi yang sama |
| `agent-manifest.json` | `allowed_peers` | `["http://localhost:8081", "http://[::1]:8082", "http://localhost:8083"]` | 3 origin produksi (tanpa path network) |
| `js/hub-data.js` | `PEERS` — `pageUrl` + `networkUrl` tiap peer (6 URL) | URL lokal di atas | URL produksi (page = root situs peer, network = root + nama network) |

Catatan: `index.html` hub **tidak** memuat URL peer secara hardcode (link
peer dirender dari `js/hub-data.js`). Hub tidak membagikan apa pun lewat
bridge (`bridge/agent-manifest.json` tanpa modul action) — tidak ada yang
diganti di sisi bridge hub.

### 2. Tiap peer — `CALLERS` write bridge (hanya origin hub yang boleh memanggil write)

| File | Field | Isi sekarang | Ganti dengan |
|---|---|---|---|
| `sites/sayur-segar/bridge/order-window.js` | `OrderWindow.CALLERS` | `["http://127.0.0.1:8080"]` | `[origin produksi hub]` |
| `sites/roti-pagi/bridge/order-window.js` | `OrderWindow.CALLERS` | `["http://127.0.0.1:8080"]` | `[origin produksi hub]` |
| `sites/antar-cepat/bridge/book-window.js` | `BookWindow.CALLERS` | `["http://127.0.0.1:8080"]` | `[origin produksi hub]` |

Catatan: `CALLERS` harus origin hub yang **persis** — jangan pernah `"*"`.
Read bridge (`get_shop_state`, `get_courier_state`, `get_delivery_quote`)
sengaja `callerOrigins: ["*"]` (fakta halaman publik saja) dan tidak diganti.
Manifest tiap peer `allowed_peers: []` — peer tidak memanggil situs lain,
jadi tidak ada yang diganti di sana. File `.hocon` tiap peer juga tidak
memuat URL hub.

### 3. Setelah semua URL diganti — verifikasi ulang tiap situs

```shell
# Dari folder tiap situs:
node <SKILL_DIR>/scripts/build_network.mjs <network>.hocon --manifest agent-manifest.json --check
node --test "tests/*.test.mjs"
# Serve keempat situs dari URL produksinya, lalu dari folder skill:
node <SKILL_DIR>/scripts/check_partner.mjs <URL-network-peer> --origin <origin-hub-produksi>
node <SKILL_DIR>/scripts/check_partner.mjs <URL-network-hub>
# Tes CORS per origin baru (HOSTING.md):
curl -s -D - -o /dev/null -H "Origin: https://example.com" \
  "<origin-situs>/agent-manifest.json" | grep -i "access-control-allow-origin"
# Harus muncul: Access-Control-Allow-Origin: *
```

Perhatian: tes Node memakai `BASE = "http://127.0.0.1:8080"` (hub) dan URL
lokal di `testAllowedPeersAndPartnerTools` — bila URL produksi diganti, tes
itu perlu disesuaikan ke origin produksi (atau tetap dites lokal sebelum
deploy; build `--check` + `check_partner` produksi adalah gerbang utamanya).

## Bukti fase lokal (6 Des 2026)

- Build `--check` lolos keempat situs; tes Node: sayur 24/24, roti 24/24,
  kurir 23/23, hub 24/24 (total 95).
- `check_partner.mjs` OK: ketiga peer bisa dipanggil dari origin hub
  `http://127.0.0.1:8080`; hub bisa dipanggil situs lain dan mencantumkan
  ketiga partner network (masing-masing "asks the visitor first").
- CORS lokal: semua file publik (`agent-manifest.json`, `<network>.network.json`,
  `.well-known/nsdeploy-agent.json`) menjawab `Access-Control-Allow-Origin: *`
  saat diminta dengan `Origin: http://127.0.0.1:8080`, di keempat situs.
  File bridge tidak mengirim header CORS — sesuai desain skill (bridge dimuat
  lewat hidden frame di origin peer sendiri, bukan fetch lintas origin).

## Yang belum terverifikasi

- Obrolan live di browser dengan key sungguhan (butuh key + browser agent —
  worker ini tidak bisa live-browser). Alur end-to-end baru terverifikasi di
  tingkat Node test + `check_partner` + fetch CORS.
- Deploy + CORS di Netlify / Cloudflare Pages / Vercel (menunggu ukup).
