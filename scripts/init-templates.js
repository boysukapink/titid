const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TEMPLATES_DIR = path.join(ROOT, 'templates');

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function replaceBetweenBalancedDiv(html, openTagRegex, replacementInner) {
  const match = openTagRegex.exec(html);
  if (!match) return { html, replaced: false };
  const startOpen = match.index;
  const openTag = match[0];
  const tagName = (openTag.match(/^<([a-z0-9]+)/i) || [])[1].toLowerCase();
  const contentStart = startOpen + openTag.length;

  const tagRegex = new RegExp(`<\\/?${tagName}\\b[^>]*>`, 'gi');
  tagRegex.lastIndex = contentStart;
  let depth = 1;
  let m;
  let endTagStart = -1;
  while ((m = tagRegex.exec(html)) !== null) {
    if (m[0].startsWith('</')) {
      depth--;
      if (depth === 0) {
        endTagStart = m.index;
        break;
      }
    } else if (!m[0].endsWith('/>')) {
      depth++;
    }
  }
  if (endTagStart === -1) return { html, replaced: false };
  const updated = html.slice(0, contentStart) + '\n' + replacementInner + '\n' + html.slice(endTagStart);
  return { html: updated, replaced: true };
}

const TEMPLATE_CONFIGS = [
  {
    id: 'template-01',
    name: 'Template 01 — Flagship Product Store',
    shortName: 'Template 01',
    sourceFile: 'samsung.html',
    description: 'Layout e-commerce flagship bergaya Samsung Product Page dengan galeri hero, info card, artikel premium, accordion FAQ, dan review member.',
    styleProfile: 'flagship',
    badge: 'E-Commerce Flagship',
    faqStyle: 'lx-accordion',
    accentColor: '#1428a0',
    originalBrand: 'NAGAWIN',
    originalTitle: 'NAGAWIN - Daftar dan Login Mobile Langsung Rasakan Sensasi Maxwin Hari Ini',
    originalDescription: 'NAGAWIN merupakan platform hiburan digital terpercaya dengan akses kilat. Segera daftar dan login mobile langsung rasakan sensasi maxwin hari ini bersama layanan 24 jam.',
    originalCanonical: 'https://bosnaganow.com/mobile/register',
    originalAmp: 'https://bosnaganow.pages.dev/',
    originalLogo: 'https://pasti.ayomenangdisini.shop/logo/nagawin.webp',
    originalFavicon: 'https://pasti.ayomenangdisini.shop/favicon/nagawin.webp',
    originalHero: 'https://pasti.ayomenangdisini.shop/poster-anime-110-2.webp',
    customTransform(html) {
      // Replace article inside <div class="highlight-box">
      let res = replaceBetweenBalancedDiv(html, /<div\s+class="highlight-box">/i, '{{INTRO}}\n{{ARTICLE}}');
      if (!res.replaced) console.warn('[template-01] highlight-box not replaced');
      html = res.html;

      // Replace FAQ items inside <div class="faq-container" id="slot terpercayaFaq">
      res = replaceBetweenBalancedDiv(html, /<div\s+class="faq-container"[^>]*>/i, '{{FAQ}}');
      if (!res.replaced) console.warn('[template-01] faq-container not replaced');
      html = res.html;

      // Replace main CTA button text
      html = html.replace(/(<a[^>]*class="btn-gold btn-register-gold"[^>]*>)([\s\S]*?)(<\/a>)/i, '$1{{CTA_TEXT}}$3');
      html = html.replace(/(<a[^>]*class="btn btn-register"[^>]*>)([\s\S]*?)(<\/a>)/i, '$1{{CTA_TEXT}}$3');
      // Replace keywords meta content
      html = html.replace(
        /(<meta\s+name="keywords"\s+content=")([^"]*)(")/i,
        '$1{{PRIMARY_KEYWORD}}, {{SECONDARY_KEYWORDS}}$3'
      );
      return html;
    }
  },
  {
    id: 'template-02',
    name: 'Template 02 — App Store Showcase',
    shortName: 'Template 02',
    sourceFile: 'playstore.html',
    description: 'Layout halaman aplikasi modern bergaya Google Play Store dengan rating bintang, tombol aksi ganda, deskripsi About, dan ulasan pengguna.',
    styleProfile: 'appstore',
    badge: 'Mobile App Store',
    faqStyle: 'none',
    accentColor: '#01875f',
    originalBrand: 'NAGAWIN',
    originalTitle: 'NAGAWIN | Liga Bola Terbaik & Platform Terpercaya dengan Akses Paling Cepat',
    originalDescription: 'NAGAWIN adalah situs hiburan interaktif berstandar tinggi dan responsif. Temukan Liga Bola Terbaik & Platform Terpercaya dalam satu genggaman dengan layanan aktif 24 jam penuh.',
    originalCanonical: 'https://www.nagabola7.net/_view/odds5.aspx',
    originalAmp: 'https://nagabola7.pages.dev/',
    originalLogo: 'https://pasti.ayomenangdisini.shop/logo/nagawin.webp',
    originalFavicon: 'https://pasti.ayomenangdisini.shop/favicon/nagawin.webp',
    originalHero: 'https://pasti.ayomenangdisini.shop/poster-anime-54-2.webp',
    customTransform(html) {
      // Replace app description container with INTRO + ARTICLE
      const res = replaceBetweenBalancedDiv(
        html,
        /<div\s+class="bARER"\s+data-g-id="description">/i,
        '<div class="lp-intro">{{INTRO}}</div>\n<div class="lp-article">{{ARTICLE}}</div>'
      );
      if (!res.replaced) console.warn('[template-02] bARER not replaced');
      html = res.html;
      // Primary CTA label on DAFTAR button
      html = html.replace(/(<meta itemprop="price" content="0">\s*<\/span><\/span>)DAFTAR/i, '$1{{CTA_TEXT}}');
      // Updated year
      html = html.replace(/Mar 02, 2026/g, 'Updated {{YEAR}}');
      return html;
    }
  },
  {
    id: 'template-03',
    name: 'Template 03 — Digital Marketplace Pro',
    shortName: 'Template 03',
    sourceFile: 'forest.html',
    description: 'Layout marketplace digital bergaya ThemeForest dengan split article + sticky highlight sidebar, kartu metrik, FAQ interaktif, dan panel review.',
    styleProfile: 'marketplace',
    badge: 'Digital Marketplace',
    faqStyle: 'ngw-forest',
    accentColor: '#82b541',
    originalBrand: 'NAGAWIN',
    originalTitle: 'NAGAWIN - Daftar Situs Game Online & Login Link Premium Resmi Terpercaya',
    originalDescription: 'NAGAWIN merupakan pilihan terbaik bagi para pemain untuk daftar situs game online & login link premium dengan akses cepat, sistem keamanan tinggi, dan layanan 24 jam.',
    originalCanonical: 'https://naga4dasli.com/register',
    originalAmp: 'https://naga4dasli.pages.dev/',
    originalLogo: 'https://pasti.ayomenangdisini.shop/logo/nagawin.webp',
    originalFavicon: 'https://pasti.ayomenangdisini.shop/favicon/nagawin.webp',
    originalHero: 'https://pasti.ayomenangdisini.shop/merah-18-5.webp',
    customTransform(html) {
      // Replace article content inside <article class="ngw-article-container">
      let res = replaceBetweenBalancedDiv(
        html,
        /<article\s+class="ngw-article-container">/i,
        `<div class="ngw-sovereign-tag">👑 <span>LINK RESMI TERPERCAYA {{BRAND_NAME}}</span></div>\n<h2>{{H1}}</h2>\n<div class="ngw-quote-card">{{INTRO}}</div>\n{{ARTICLE}}`
      );
      if (!res.replaced) console.warn('[template-03] ngw-article-container not replaced');
      html = res.html;

      // Replace FAQ inside <div class="ngw-faq-list">
      res = replaceBetweenBalancedDiv(html, /<div\s+class="ngw-faq-list">/i, '{{FAQ}}');
      if (!res.replaced) console.warn('[template-03] ngw-faq-list not replaced');
      html = res.html;

      // Sidebar primary CTA
      html = html.replace(/(<a[^>]*class="ngw-btn-gold-red daftar"[^>]*>)([\s\S]*?)(<\/a>)/i, '$1{{CTA_TEXT}}$3');
      return html;
    }
  },
  {
    id: 'template-04',
    name: 'Template 04 — Creative Studio Portal',
    shortName: 'Template 04',
    sourceFile: 'evanto.html',
    description: 'Layout portal premium bergaya Envato Elements dengan live widgets, metric grid, split editorial article + sticky profile card, dan FAQ accordion.',
    styleProfile: 'editorial',
    badge: 'Creative Portal',
    faqStyle: 'ngw-evanto',
    accentColor: '#e53935',
    originalBrand: 'NAGAWIN',
    originalTitle: 'NAGAWIN : Situs Resmi Link Alternatif & Hubungi Kami Layanan Aktif 24 Jam',
    originalDescription: 'NAGAWIN adalah situs resmi dengan akses link alternatif cepat setiap hari sehingga anda bisa hubungi kami kapan saja melalui dukungan layanan aktif 24 jam penuh tanpa henti.',
    originalCanonical: 'https://slotcuan5000.com/hubungi-kami/',
    originalAmp: 'https://slotcuan5000.com/disclaimer/',
    originalLogo: 'https://pasti.ayomenangdisini.shop/logo/NAGAWIN.webp',
    originalFavicon: 'https://pasti.ayomenangdisini.shop/favicon/NAGAWIN.webp',
    originalHero: 'https://pasti.ayomenangdisini.shop/poster-anime-109-2.webp',
    customTransform(html) {
      // Replace hero srcset variants with clean {{HERO_IMAGE}}
      html = html.replace(
        /https:\/\/pasti\.ayomenangdisini\.shop\/poster-anime-109-2\.webp\?[^\s"'<>]+/gi,
        '{{HERO_IMAGE}}'
      );

      // Replace article box
      let res = replaceBetweenBalancedDiv(
        html,
        /<div\s+class="ngw-article-box">/i,
        `<h2 class="ngw-h2"><span>🏛️</span> {{H1}}</h2>\n<div class="ngw-quote-card">{{INTRO}}</div>\n{{ARTICLE}}`
      );
      if (!res.replaced) console.warn('[template-04] ngw-article-box not replaced');
      html = res.html;

      // Replace FAQ container
      res = replaceBetweenBalancedDiv(html, /<div\s+class="ngw-faq-container">/i, '{{FAQ}}');
      if (!res.replaced) console.warn('[template-04] ngw-faq-container not replaced');
      html = res.html;

      // Replace sidebar CTA
      html = html.replace(
        /(<a[^>]*class="ngw-cta-btn ngw-btn-gold"[^>]*>)([\s\S]*?DAFTAR NAGAWIN SEKARANG[\s\S]*?)(<\/a>)/i,
        '$1{{CTA_TEXT}}$3'
      );
      return html;
    }
  },
  {
    id: 'template-05',
    name: 'Template 05 — Brand Merch & Showcase',
    shortName: 'Template 05',
    sourceFile: 'tpublic.html',
    description: 'Layout showcase brand bergaya TeePublic dengan galeri produk, kotak highlight artikel terstruktur, info grid 4 kolom, FAQ accordion, dan testimoni.',
    styleProfile: 'showcase',
    badge: 'Brand Showcase',
    faqStyle: 'lx-accordion',
    accentColor: '#f59e0b',
    originalBrand: 'NAGAWIN',
    originalTitle: 'NAGAWIN - Daftar Situs Liga Bola & Game Online Resmi Terlengkap Hari Ini',
    originalDescription: 'NAGAWIN adalah daftar situs liga bola & game online terpercaya yang menghadirkan pasaran olahraga resmi, permainan interaktif lengkap, transaksi cepat, serta layanan 24 jam.',
    originalCanonical: 'https://bandarjudisepakbola.com/register/',
    originalAmp: 'https://bandarjudisepakbola.com/deposit/',
    originalLogo: 'https://pasti.ayomenangdisini.shop/logo/nagawin.webp',
    originalFavicon: 'https://pasti.ayomenangdisini.shop/favicon/nagawin.webp',
    originalHero: 'https://pasti.ayomenangdisini.shop/poster-anime-17-3.webp',
    customTransform(html) {
      // Replace article inside <div class="highlight-box">
      let res = replaceBetweenBalancedDiv(html, /<div\s+class="highlight-box">/i, '{{INTRO}}\n{{ARTICLE}}');
      if (!res.replaced) console.warn('[template-05] highlight-box not replaced');
      html = res.html;

      // Replace FAQ inside <div class="faq-container">
      res = replaceBetweenBalancedDiv(html, /<div\s+class="faq-container">/i, '{{FAQ}}');
      if (!res.replaced) console.warn('[template-05] faq-container not replaced');
      html = res.html;

      // Replace CTA button text on main DAFTAR AKUN RESMI or DAFTAR DISINI
      html = html.replace(/(<a[^>]*class="btn-x"[^>]*>)\s*DAFTAR\s*DISINI\s*(<\/a>)/i, '$1{{CTA_TEXT}}$2');
      return html;
    }
  }
];

function templatize(cfg) {
  const srcPath = path.join(ROOT, cfg.sourceFile);
  if (!fs.existsSync(srcPath)) {
    throw new Error(`Master source file not found: ${srcPath}`);
  }
  let html = fs.readFileSync(srcPath, 'utf8');

  // 1. Run template-specific structural replacements FIRST (article, FAQ, CTA)
  if (cfg.customTransform) {
    html = cfg.customTransform(html);
  }

  // 2. Replace exact Title & H1
  // Replace <title> content
  html = html.replace(/<title([^>]*)>[\s\S]*?<\/title>/i, '<title$1>{{META_TITLE}}</title>');
  // Replace og:title and twitter:title and meta name="title"
  html = html.replace(
    /(<meta[^>]+(?:property="og:title"|name="twitter:title"|name="title")[^>]+content=")([^"]*)(")/gi,
    (m, a, val, c) => `${a}${/og:title/i.test(a) ? '{{OG_TITLE}}' : '{{META_TITLE}}'}${c}`
  );
  // Replace exact original title text wherever it appears in H1 or JSON-LD
  html = html.replace(new RegExp(escapeRegExp(cfg.originalTitle), 'g'), '{{H1}}');
  // Also handle HTML-encoded &amp; variant of title
  const encodedTitle = cfg.originalTitle.replace(/&/g, '&amp;');
  if (encodedTitle !== cfg.originalTitle) {
    html = html.replace(new RegExp(escapeRegExp(encodedTitle), 'g'), '{{H1}}');
  }

  // 3. Replace exact Description
  html = html.replace(
    /(<meta[^>]+property="og:description"[^>]+content=["'])([\s\S]*?)(["'])/gi,
    '$1{{OG_DESCRIPTION}}$3'
  );
  html = html.replace(new RegExp(escapeRegExp(cfg.originalDescription), 'g'), '{{META_DESCRIPTION}}');
  const encodedDesc = cfg.originalDescription.replace(/&/g, '&amp;');
  if (encodedDesc !== cfg.originalDescription) {
    html = html.replace(new RegExp(escapeRegExp(encodedDesc), 'g'), '{{META_DESCRIPTION}}');
  }

  // 4. Replace OG Image / Twitter Image meta tags before general hero image replacement
  html = html.replace(
    /(<meta[^>]+(?:property="og:image"|name="twitter:image")[^>]+content=["'])([^"']*)(["'])/gi,
    '$1{{OG_IMAGE}}$3'
  );

  // 5. Replace Logo, Favicon, Hero Image URLs (case-insensitive)
  html = html.replace(new RegExp(escapeRegExp(cfg.originalLogo), 'gi'), '{{LOGO_URL}}');
  html = html.replace(new RegExp(escapeRegExp(cfg.originalFavicon), 'gi'), '{{FAVICON_URL}}');
  html = html.replace(new RegExp(escapeRegExp(cfg.originalHero), 'gi'), '{{HERO_IMAGE}}');

  // 6. Replace Canonical & AMP/CTA URLs
  html = html.replace(
    /(<link[^>]+rel=["']canonical["'][^>]+href=["'])([^"']*)(["'])/gi,
    '$1{{CANONICAL_URL}}$3'
  );
  html = html.replace(
    /(<link[^>]+href=["'])([^"']*)(["'][^>]+rel=["']canonical["'])/gi,
    '$1{{CANONICAL_URL}}$3'
  );
  // Replace <link rel="amphtml" href="..."> explicitly with {{AMP_URL}}
  html = html.replace(
    /(<link[^>]+rel=["']amphtml["'][^>]+href=["'])([^"']*)(["'])/gi,
    '$1{{AMP_URL}}$3'
  );
  html = html.replace(
    /(<link[^>]+href=["'])([^"']*)(["'][^>]+rel=["']amphtml["'])/gi,
    '$1{{AMP_URL}}$3'
  );
  // Replace remaining AMP/CTA button links with {{CTA_URL}}
  if (cfg.originalAmp) {
    html = html.replace(new RegExp(escapeRegExp(cfg.originalAmp), 'gi'), '{{CTA_URL}}');
  }
  // Replace all occurrences of original canonical URL and its origin
  if (cfg.originalCanonical) {
    html = html.replace(new RegExp(escapeRegExp(cfg.originalCanonical), 'gi'), '{{DOMAIN}}');
    try {
      const origin = new URL(cfg.originalCanonical).origin;
      html = html.replace(new RegExp(escapeRegExp(origin + '/'), 'gi'), '{{DOMAIN}}');
      html = html.replace(new RegExp(escapeRegExp(origin), 'gi'), '{{DOMAIN}}');
    } catch {}
  }

  // 7. Replace ALL occurrences of original brand name (case-insensitive, careful not to break URLs/tokens already replaced)
  html = html.replace(new RegExp(escapeRegExp(cfg.originalBrand), 'gi'), '{{BRAND_NAME}}');

  // 8. Clean image alt attributes on hero & logo images so none have alt="" or alt="Icon image"
  html = html.replace(
    /(<img\b[^>]*src=["']\{\{HERO_IMAGE\}\}["'][^>]*\balt=)["'][^"']*["']/gi,
    '$1"{{IMAGE_ALT}}"'
  );
  html = html.replace(
    /(<img\b[^>]*\balt=)["'][^"']*["']([^>]*src=["']\{\{HERO_IMAGE\}\}["'])/gi,
    '$1"{{IMAGE_ALT}}"$2'
  );
  html = html.replace(
    /(<img\b[^>]*src=["']\{\{LOGO_URL\}\}["'][^>]*\balt=)["'][^"']*["']/gi,
    '$1"{{BRAND_NAME}} Logo"'
  );
  html = html.replace(
    /(<img\b[^>]*\balt=)["'][^"']*["']([^>]*src=["']\{\{LOGO_URL\}\}["'])/gi,
    '$1"{{BRAND_NAME}} Logo"$2'
  );

  // 9. Inject optional secondary gallery images support + local style.css, script.js, and Schema JSON-LD before </head>
  const headInjection = `\n  <!-- LP Master Template SEO & Custom Assets -->\n  <meta name="lp-primary-keyword" content="{{PRIMARY_KEYWORD}}">\n  <meta name="lp-secondary-keywords" content="{{SECONDARY_KEYWORDS}}">\n  <meta name="lp-year" content="{{YEAR}}">\n  {{SCHEMA_JSON}}\n  <link rel="stylesheet" href="style.css">\n  <script src="script.js" defer></script>\n`;
  html = html.replace(/<\/head>/i, `${headInjection}</head>`);

  // 10. Detect placeholders actually present in this template
  const detectedVars = [...new Set([...html.matchAll(/\{\{([A-Z][A-Z0-9_]*)\}\}/g)].map(m => m[1]))].sort();

  // Create template directory structure
  const tplDir = path.join(TEMPLATES_DIR, cfg.id);
  const assetsDir = path.join(tplDir, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });

  fs.writeFileSync(path.join(tplDir, 'index.html'), html, 'utf8');

  // Custom override CSS (empty-safe so master design is 100% preserved)
  const styleCss = `/* ${cfg.name} — Custom Style Overrides\n * Master template CSS is preserved intact in index.html.\n * Add optional overrides below only if needed.\n */\n.lp-gallery-grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));\n  gap: 14px;\n  margin: 20px 0;\n}\n.lp-gallery-grid img {\n  width: 100%;\n  height: auto;\n  border-radius: 10px;\n  object-fit: cover;\n}\n`;
  fs.writeFileSync(path.join(tplDir, 'style.css'), styleCss, 'utf8');

  // Custom script.js (ensures FAQ accordion works smoothly even if dynamically injected)
  const scriptJs = `/* ${cfg.name} — Interactive Helper */\n(function () {\n  document.addEventListener('DOMContentLoaded', function () {\n    document.querySelectorAll('.faq-question').forEach(function (btn) {\n      if (btn.dataset.lpBound) return;\n      btn.dataset.lpBound = '1';\n      btn.addEventListener('click', function () {\n        var item = btn.closest('.faq-item');\n        if (!item) return;\n        var isOpen = item.classList.toggle('open');\n        btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');\n      });\n    });\n    document.querySelectorAll('.ngw-faq-trigger').forEach(function (btn) {\n      if (btn.dataset.lpBound) return;\n      btn.dataset.lpBound = '1';\n      btn.addEventListener('click', function () {\n        var card = btn.closest('.ngw-faq-card');\n        if (card) card.classList.toggle('open');\n      });\n    });\n    document.querySelectorAll('.ngw-faq-q').forEach(function (el) {\n      if (el.dataset.lpBound) return;\n      el.dataset.lpBound = '1';\n      el.addEventListener('click', function () {\n        var item = el.closest('.ngw-faq-item');\n        if (item) item.classList.toggle('active');\n      });\n    });\n  });\n})();\n`;
  fs.writeFileSync(path.join(tplDir, 'script.js'), scriptJs, 'utf8');

  const meta = {
    id: cfg.id,
    name: cfg.name,
    shortName: cfg.shortName,
    description: cfg.description,
    sourceFile: cfg.sourceFile,
    isMaster: true,
    active: true,
    styleProfile: cfg.styleProfile,
    badge: cfg.badge,
    faqStyle: cfg.faqStyle,
    accentColor: cfg.accentColor,
    variables: detectedVars,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  fs.writeFileSync(path.join(tplDir, 'template.json'), JSON.stringify(meta, null, 2), 'utf8');

  // Audit leftovers
  const leftovers = {
    nagawin: (html.match(/nagawin/gi) || []).length,
    pasti: (html.match(/pasti\.ayomenangdisini\.shop/gi) || []).length,
    oldCanon: cfg.originalCanonical ? (html.match(new RegExp(escapeRegExp(new URL(cfg.originalCanonical).hostname), 'gi')) || []).length : 0,
    oldAmp: cfg.originalAmp ? (html.match(new RegExp(escapeRegExp(new URL(cfg.originalAmp).hostname), 'gi')) || []).length : 0,
  };
  console.log(`✓ Built ${cfg.id} (${cfg.sourceFile}) -> ${(html.length / 1024).toFixed(1)} KB | Vars(${detectedVars.length}): ${detectedVars.join(', ')} | Leftovers:`, leftovers);
}

console.log('Initializing 5 Master Templates...');
fs.mkdirSync(TEMPLATES_DIR, { recursive: true });
for (const cfg of TEMPLATE_CONFIGS) {
  templatize(cfg);
}
console.log('All 5 Master Templates initialized cleanly!');
