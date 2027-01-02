# SAKTI Suite Pro v3.1

Ekstensi Chrome Manifest V3 modular untuk mengotomasi alur kerja keuangan APBN dan PPSPM pada portal `https://sakti.kemenkeu.go.id/*` (**SMK Kehutanan Negeri Pekanbaru, Satker 693705**).

## Fitur Utama

1. **Uraian SPM S-1644 + Ekstraksi PDF Offline & Gemini Vision OCR (`src/modules/uraian-ocr.js`)**
   - Generator uraian SPM sesuai pedoman S-1644/KPN.0401/2024 (111, 211, 221/229, 231, 237, 271, 312, 322).
   - Kompresor otomatis ≤ 250 karakter, pin kode favorit, dan pengisian langsung ke form SAKTI.
   - **Ekstraksi PDF lokal offline (`pdfjs-dist`)** tanpa API Key dan tanpa CDN eksternal untuk membaca dokumen BAST/BAPP/BAP/Kontrak.
   - Dukungan OCR multi-gambar (`Ctrl+V`) via Gemini Vision API untuk dokumen hasil scan/foto.

2. **Kalkulator & Validasi Pajak DPP 11/12 (`src/modules/pajak.js`)**
   - Perhitungan PPN (12% × 11/12), PPh 21/22/23, serta PPh Final Jasa Konstruksi PP 9/2022 lengkap dengan kode akun BAS.
   - Ringkasan angka penting dalam **KPI stat cards** (*Bruto, Total Pajak, Netto*) dan sinkronisasi nilai dari layar SAKTI.

3. **Pre-Audit PPSPM Multi-SPM + Kepatuhan Audit (`src/modules/preaudit.js`)**
   - DOM Highlighter pada `Lihat dan Setuju SPM` & `Catat/Ubah SPP` serta auto-scan antrean (`> Lewati`).
   - Validasi silang SSP > Rp 2 juta, pekerjaan konstruksi, dan uji norma waktu 17 hari kerja (PMK 62/2023).
   - **Deteksi Duplikasi Tagihan:** peringatan merah otomatis jika `No. BAST` / `No. Kuitansi` atau kombinasi `Supplier + Nominal` sudah pernah tercatat di `chrome.storage.local`.
   - **Log Audit Lokal (*Audit Trail*):** mencatat riwayat pemindaian, perubahan checklist/norma waktu, dan ekspor, serta dapat diekspor ke `.xlsx`.
   - **Ekspor Native `.docx` & `.xlsx`:** dokumen Word asli (`docx`) dengan kop satker, pemisah halaman antar-SPM, dan blok tanda tangan PPSPM; serta Excel asli (`xlsx`) dengan tipe angka & rumus `SUM` otomatis.

4. **Bulk Unduh Arsip & Monitoring Perintah Bayar (`src/modules/bulk-unduh.js`)**
   - Unduh massal SPM/SPP dengan Auto-Renamer PDF (`chrome.downloads.onDeterminingFilename`) dan progress bar.
   - Ekspor Monitoring Perintah Bayar multi-halaman ke `.xlsx` (dengan rumus `SUM`) atau `.csv`.

5. **Pembersih FA Detail (`src/modules/fa-cleaner.js`)**
   - Membuang header/footer berulang pada laporan FA Detail dan mengekspor langsung ke `.xlsx` asli.

6. **Desain Modern Shadow DOM & Chrome Side Panel API (`chrome.sidePanel`)**
   - Terisolasi dalam Shadow DOM menggunakan Tailwind CSS lokal, ikon vektor Lucide lokal, serta toggle **Light / Dark Mode**.
   - Mendukung **Chrome Side Panel API** untuk layar laptop kecil di samping *compact translucent dock pill*.

---

## Cara Instalasi di Chrome (Load Unpacked)

### Opsi A — Langsung dari Release ZIP (Tercepat)
1. Unduh **`sakti-suite-pro-v3.1-chrome-ready.zip`** dari halaman **Releases** repositori ini.
2. Ekstrak ke sebuah folder lokal.
3. Buka `chrome://extensions/`, aktifkan **Developer mode**, klik **Load unpacked**, lalu pilih folder hasil ekstrak tersebut.

### Opsi B — Build dari Source Code
```bash
npm install
npm run build
```
Lalu muat folder `dist/` melalui `chrome://extensions/` → **Load unpacked**.

## Pengujian Otomatis & Mock SAKTI
```bash
npm run test:verify
```
Untuk mencoba UI & alur pemindaian secara lokal tanpa login ke portal SAKTI, jalankan server statis pada root proyek lalu buka `test/mock-sakti.html`.

---

## Versi Aplikasi Web di Cloudflare Workers (`.workers.dev`)

Folder `web/` berisi versi aplikasi web full-page responsif (**SAKTI Suite Pro Web**) yang siap di-deploy ke **Cloudflare Workers** (`*.workers.dev`) dengan fitur:
- **Proxy Aman `/api/ocr`:** Menyimpan `GEMINI_API_KEY` sebagai *Cloudflare Worker Secret* (tanpa mengekspos API Key ke browser).
- **Mode Hybrid:** Impor file `Register_PPSPM_*.json` hasil pindai Ekstensi Chrome untuk dikelola & dicetak ke `.docx` / `.xlsx` dari perangkat mana saja.
- **FA Detail Cleaner + Upload Langsung:** Mendukung upload file `.xlsx` / `.xls` / `.csv` langsung.
- **Opsional Cloudflare KV (`SAKTI_KV`):** Sinkronisasi Register Pre-Audit & Audit Trail lintas perangkat.

### Cara Deploy ke `.workers.dev`

#### Opsi 1 — Langsung dari Cloudflare Dashboard (Tanpa Install CLI)
1. Buka **Cloudflare Dashboard → Workers & Pages → Create → Continue with GitHub**.
2. Pilih repositori **`antonijunior92-asn/sakti-suite-pro`**.
3. Isi konfigurasi build:
   - **Build command:** `npm run build:web`
   - **Deploy command:** `npx wrangler deploy --config web/wrangler.toml`
4. *(Opsional untuk OCR server-side)* Tambahkan Secret **`GEMINI_API_KEY`** di menu **Settings → Variables and Secrets**.
5. Klik **Save and Deploy** — aplikasi langsung aktif di `https://sakti-suite-pro.<subdomain>.workers.dev`!

#### Opsi 2 — Via Terminal Lokal (Wrangler CLI)
```bash
npm install
npx wrangler login
# Opsional: simpan Gemini API Key di server Worker
npx wrangler secret put GEMINI_API_KEY --config web/wrangler.toml
# Build & deploy ke .workers.dev
npm run deploy:web
```
