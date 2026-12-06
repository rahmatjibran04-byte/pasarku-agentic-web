# HOSTING — validasi E1 (Open Agentic Web Challenge, PasarKu)

**Tanggal:** 6 Des 2026
**Status:** hub LIVE di root GitHub Pages (E13, ganti halaman trial E1). 2 origin
peer sisanya MENUNGGU ukup menghubungkan akun hosting — langkahnya ada di
bawah, tidak ada kredensial yang ditulis di sini.

## Kenapa ini penting

Spec MVP 0.3 §6 check #4–#6 menuntut network dimuat dari **origin kedua** setelah
persetujuan pengguna. GitHub Pages project pages di bawah satu akun semuanya berbagi
host `<user>.github.io` = **satu origin** — tidak cukup. PasarKu butuh 3 origin
berbeda (hub + sayur + roti; kurir jadi origin ke-4 bila waktu cukup, atau site
action di hub sebagai fallback).

## Hasil E1 — apa yang dites, apa buktinya

### 1. GitHub Pages — ✅ LOLOS (origin #1, terverifikasi live)

- **Deploy:** repo `rahmatjibran04-byte/pasarku-agentic-web`, branch `main`, path `/`,
  diaktifkan via GitHub Pages API 6 Des 2026. File trial E1 (`index.html`,
  `agent-manifest.json`, `.nojekyll` di root) diganti E13 dengan **hub asli**:
  salinan deploy `sites/pasarku-hub/` (tanpa `tests/`) di root repo.
- **URL:** https://rahmatjibran04-byte.github.io/pasarku-agentic-web/
- **Bukti fetch lintas origin** (6 Des 2026, `curl -H "Origin: https://example.com"`):
  - `GET .../agent-manifest.json` → **HTTP 200**, `Content-Type: application/json`,
    **`Access-Control-Allow-Origin: *`**, isi byte-identik dengan file yang diunggah.
  - `GET .../` (index.html trial) → **HTTP 200**.
- **Bukti E13 (root = hub, bukan trial):** setelah upload, `curl` ke root
  mengembalikan `index.html` hub ("PasarKu — Satu Pesan, Tiga Warung") dan
  `agent-manifest.json` dengan `networks[0].name = "pasarku_hub"` (bukan lagi
  `hosting_trial`). Diverifikasi lokal dulu dengan serve root copy di port
  8095 (200 untuk `/`, `/agent-manifest.json`, `/pasarku_hub.network.json`),
  lalu `curl` ke URL Pages setelah deploy.
- **Aturan re-copy:** root adalah salinan deploy, bukan sumber. Setelah ada
  perubahan di `sites/pasarku-hub/`, salin ulang file yang berubah ke root
  (kecuali `tests/` dan `README.md` situs) dan upload. Satu-satunya beda
  antara root dan situs: footer root menautkan `README.md`, bukan
  `../README.md`.
- **Kesimpulan:** GitHub Pages mengirim `Access-Control-Allow-Origin: *` secara
  default — tanpa konfigurasi tambahan. Cocok untuk SATU situs PasarKu.
  Bukti tambahan: `https://pages.github.com/` juga mengirim header yang sama
  (200 OK). Satu-satunya batasan: semua project pages satu akun = satu origin,
  jadi host ini hanya memberi 1 dari 3 origin yang dibutuhkan.

### 2. Vercel — ⏳ BELUM BISA DITES dari box ini (butuh login ukup)

- **Bukti tidak langsung:** `https://nextjs.org/` (di-host Vercel) menjawab
  `Access-Control-Allow-Origin: *` pada `curl` dengan `Origin` lintas origin
  (6 Des 2026). Jadi Vercel BISA menyajikan header itu — tapi itu konfigurasi
  situs nextjs.org, bukan default deploy statis kosong.
- **Yang dibutuhkan untuk deploy statis di Vercel:** file `vercel.json` di root
  situs dengan header CORS (lihat "Config CORS per host" di bawah).
- **Kenapa belum dites:** konektor Vercel di box ini berstatus `not_connected`
  (6 Des 2026); tidak ada login/CLI yang sudah diautentikasi. Membuat akun
  Vercel adalah tindakan ukup (atau koordinator lewat browser), bukan worker.

### 3. Cloudflare Pages — ⏳ BELUM BISA DITES dari box ini (butuh login ukup)

- **Bukti tidak langsung:** `https://developers.cloudflare.com/` (Cloudflare Pages)
  menjawab `Access-Control-Allow-Origin: *` (6 Des 2026). Cloudflare Pages juga
  mendukung file `_headers` seperti Netlify.
- **Yang dibutuhkan:** file `_headers` di root situs (lihat di bawah).
- **Kenapa belum dites:** tidak ada CLI/token Cloudflare di box ini; pembuatan
  akun/proyek adalah tindakan ukup (atau koordinator lewat browser).

### 4. Netlify — ⏳ BELUM BISA DITES dari box ini (butuh login ukup)

- **Bukti tidak langsung:** `https://www.netlify.com/` menjawab **TANPA**
  `Access-Control-Allow-Origin` (6 Des 2026). Artinya Netlify TIDAK mengirim
  header CORS secara default — file `_headers` di root situs WAJIB ada.
  Skill `agentify-website` sendiri memberi contoh `_headers` untuk Netlify.
- **Yang dibutuhkan:** file `_headers` di root situs (lihat di bawah).
- **Kenapa belum dites:** tidak ada CLI/token Netlify di box ini; pembuatan
  akun/proyek adalah tindakan ukup (atau koordinator lewat browser).

### Bukti tambahan (bukan host deploy — hanya pembanding)

- **jsDelivr** (`https://cdn.jsdelivr.net/gh/rahmatjibran04-byte/pasarku-agentic-web@main/agent-manifest.json`,
  origin `cdn.jsdelivr.net`) menjawab **HTTP 200** dengan
  `access-control-allow-origin: *` dan isi **identik** dengan file di GitHub Pages
  (6 Des 2026). Ini membuktikan artefak yang sama bisa dibaca lintas origin dari
  origin kedua — TAPI jsDelivr adalah cermin CDN dari repo GitHub, bukan host tempat
  kita men-deploy situs. **Jangan jadikan jsDelivr sebagai origin situs entry.**
  Dicatat hanya sebagai bukti bahwa fetch lintas origin atas artefak ini bekerja.

## Keputusan E1

| # | Situs | Host yang direncanakan | Origin | Status |
|---|---|---|---|---|
| 1 | Hub (`pasarku-hub`) | **GitHub Pages** (repo ini) | `rahmatjibran04-byte.github.io` | ✅ Live + CORS lolos |
| 2 | Sayur (`sayur-segar`) | **Netlify** (tier gratis) | `*.netlify.app` (atau domain sendiri) | ⏳ Butuh ukup: buat proyek Netlify |
| 3 | Roti (`roti-pagi`) | **Cloudflare Pages** (tier gratis) | `*.pages.dev` | ⏳ Butuh ukup: buat proyek Cloudflare Pages |
| 4 | Kurir (`antar-cepat`) | **Vercel** (tier gratis) — bila waktu cukup | `*.vercel.app` | ⏳ Butuh ukup: hubungkan Vercel; fallback: jadi site action di hub |

**Aturan keras:** JANGAN menulis network (E5–E6) yang memanggil peer lewat URL
produksi sebelum origin #2 dan #3 di atas live dan lolos tes fetch yang sama
seperti GitHub Pages di atas. Tes lokal (`serve_site.mjs` + `check_partner.mjs`)
boleh jalan dulu; URL produksi diganti belakangan.

**Fallback** (bila hanya 2 origin yang berhasil, sesuai `CONCEPT.md` §7): 2 origin
(hub + 1 peer) masih memenuhi §6 check #4; kurir jadi site action di hub, bukan
situs peer. Bila hanya 1 origin yang berhasil, konsep gugur — putuskan bersama
ukup sebelum lanjut.

## Config CORS per host (salin ke root tiap situs peer)

### Netlify / Cloudflare Pages — file `_headers` di root situs

```text
/agent-manifest.json
  Access-Control-Allow-Origin: *
/<network>.network.json
  Access-Control-Allow-Origin: *
/links.json
  Access-Control-Allow-Origin: *
/agent-mcp.json
  Access-Control-Allow-Origin: *
/.well-known/nsdeploy.json
  Access-Control-Allow-Origin: *
/.well-known/nsdeploy-agent.json
  Access-Control-Allow-Origin: *
/runtime/sandbox-worker.js
  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'
```

(Ganti `<network>` dengan nama network situs itu, mis. `sayur_segar`.
`<protocol_name>` untuk skill ini adalah `nsdeploy` — lihat `runtime/README.md`.)

### Vercel — file `vercel.json` di root situs

```json
{
  "headers": [
    {
      "source": "/(agent-manifest.json|links.json|agent-mcp.json)",
      "headers": [{ "key": "Access-Control-Allow-Origin", "value": "*" }]
    },
    {
      "source": "/<network>.network.json",
      "headers": [{ "key": "Access-Control-Allow-Origin", "value": "*" }]
    },
    {
      "source": "/.well-known/(nsdeploy.json|nsdeploy-agent.json)",
      "headers": [{ "key": "Access-Control-Allow-Origin", "value": "*" }]
    },
    {
      "source": "/runtime/sandbox-worker.js",
      "headers": [{ "key": "Content-Security-Policy", "value": "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'" }]
    }
  ]
}
```

### Tes yang harus diulang per origin baru (sebelum origin itu dipakai)

```shell
curl -s -D - -o /dev/null -H "Origin: https://example.com" \
  "https://<host-situs>/agent-manifest.json" | grep -i "access-control-allow-origin"
# Harus muncul: Access-Control-Allow-Origin: *
```

## E2 — Yang harus UKUP lakukan sendiri (worker TIDAK boleh melakukannya)

### U1. Daftar Devpost (challenge Open Agentic Web)

1. Buka https://cognizant-agenticweb.devpost.com/ di browser sendiri.
2. Klik **"Join Hackathon"** (atau "Register") dan masuk/daftar dengan akun
   Devpost sendiri.
3. Jangan bagikan password Devpost ke siapa pun, termasuk ke Muse.

### U2. Klaim kredit Otari (untuk demo live ber-key)

1. Buka https://otari.ai/ di browser sendiri.
2. Cari klaim voucher hackathon untuk peserta Open Agentic Web Challenge
   (kode voucher dibagikan penyelenggara; bila tidak ketemu, tanya di channel
   Discord `#otari-ai` milik Mozilla OSAI).
3. Simpan key yang didapat di tempat aman. **Jangan pernah kirim key lewat chat.**
   Key itu nanti dimasukkan sendiri di panel **⚙ AI model settings** pada situs
   demo — bukan diserahkan ke Muse.

### U3. (Opsional, bila diminta) Hubungkan akun hosting untuk origin #2/#3

- **Netlify:** buka https://app.netlify.com/ → buat site baru dari repo GitHub
  `pasarku-agentic-web` (atau drag-and-drop folder situs) → tambahkan file
  `_headers` di atas → catat URL `*.netlify.app` yang didapat.
- **Cloudflare Pages:** buka https://dash.cloudflare.com/ → Pages → buat proyek
  dari repo GitHub yang sama → tambahkan `_headers` → catat URL `*.pages.dev`.
- **Vercel:** buka https://vercel.com/ → import repo → tambahkan `vercel.json`
  di atas → catat URL `*.vercel.app`.
- Kirim ketiga URL itu ke koordinator (bukan kredensialnya). Tanpa URL ini,
  network lintas origin tidak bisa dites di hosting produksi.

## Yang belum terverifikasi (jujur)

- Deploy live di Netlify / Cloudflare Pages / Vercel: belum ada akun yang
  terhubung dari box ini, jadi belum ada URL produksi untuk dites. Tes header
  di atas hanya membuktikan host-host itu *mampu* menyajikan `ACAO: *`, bukan
  bahwa deploy kita sudah lolos.
- Kuota kredit Otari "100 pendaftar pertama": belum dicek — dicek saat U2.
- Galeri Devpost: belum dibuka saat riset (6 Des 2026); cek ulang minggu 1.
