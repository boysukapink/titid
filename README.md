# LP GENERATOR STUDIO — Master Template System (`v2.0.0`)

Aplikasi generator landing page berbasis **5 Master Template Terkunci** (`TEMPLATE = DESIGN`, `AI = CONTENT`, `USER = DATA`) dengan dukungan lengkap **AMP (`{{AMP_URL}}` + `amp/index.html`)**, **SEO & Schema.org**, **Multi-Template Generation**, **Bulk CSV Import**, dan **Export ZIP**.

## Fitur Utama (`v2.0.0`)
- **5 Master Template Terkunci (`templates/template-01` – `template-05`)** dengan struktur HTML & CSS asli tetap utuh.
- **Template Selector & Live Preview** (Desktop, Tablet, Mobile) dengan dummy content preview.
- **Placeholder System & Detector** (`{{BRAND_NAME}}`, `{{DOMAIN}}`, `{{AMP_URL}}`, `{{CTA_URL}}`, `{{META_TITLE}}`, `{{META_DESCRIPTION}}`, `{{H1}}`, `{{INTRO}}`, `{{ARTICLE}}`, `{{FAQ}}`, `{{HERO_IMAGE}}`, `{{LOGO_URL}}`, `{{FAVICON_URL}}`, `{{SCHEMA_JSON}}`, dll.).
- **AMP Ready**: input khusus `{{AMP_URL}}` untuk `<link rel="amphtml">` + auto-generate halaman **`amp/index.html`** siap deploy.
- **Title Generator (5 variasi per karakter template)** & **Meta Description Generator (5 variasi natural)**.
- **Article Generator & Variations** (Mode Artikel Sudah Jadi tanpa diubah AI, Brief, Reference/AI dengan 1/3/5 variasi).
- **Auto SVG Logo & Auto Favicon (SVG + ICO)** jika user tidak mengunggah logo/favicon.
- **User Control Editor** (`[UPDATE PREVIEW]`) + **Template Manager** (Preview, Edit, Validate, Duplicate, Rename, Import, Export ZIP, Safe Delete).
- **Multi-Template Generation** (`ALL TEMPLATES`) & **Bulk CSV Generation**.
- **Windows Launcher**: `LP-Generator-Studio.exe` & `Start-LP-Generator.bat`.

## Cara Menjalankan
1. Pastikan **Node.js 20+** sudah terpasang.
2. Klik ganda **`LP-Generator-Studio.exe`** atau **`Start-LP-Generator.bat`**, atau jalankan:
   ```bash
   node server.js
   ```
3. Buka browser ke `http://127.0.0.1:3777`.

## Script Utilitas
- `node scripts/init-templates.js` — Inisialisasi ulang 5 Master Template dari file HTML sumber.
- `node scripts/verify-e2e.js` — Menjalankan 10 pengujian End-to-End otomatis.
- `node scripts/build-exe.js` — Build ulang launcher `LP-Generator-Studio.exe`.
