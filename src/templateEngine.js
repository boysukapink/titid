const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { crc32, zipDirectory } = require('./zipBuilder');

const ROOT = path.resolve(__dirname, '..');
const TEMPLATES_DIR = path.join(ROOT, 'templates');
const OUTPUT_DIR = path.join(ROOT, 'output');

const REQUIRED_PLACEHOLDERS = ['BRAND_NAME', 'META_TITLE', 'META_DESCRIPTION', 'H1', 'DOMAIN'];
const KNOWN_STANDARD_PLACEHOLDERS = [
  'BRAND_NAME', 'DOMAIN', 'CANONICAL_URL', 'AMP_URL', 'CTA_URL', 'META_TITLE', 'META_DESCRIPTION',
  'OG_TITLE', 'OG_DESCRIPTION', 'OG_IMAGE', 'H1', 'INTRO', 'ARTICLE', 'FAQ', 'CTA_TEXT',
  'LOGO_URL', 'FAVICON_URL', 'HERO_IMAGE', 'IMAGE_1', 'IMAGE_2', 'IMAGE_3', 'IMAGE_ALT',
  'PRIMARY_KEYWORD', 'SECONDARY_KEYWORDS', 'YEAR', 'SCHEMA_JSON'
];

function sanitizeId(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || `template-${Date.now()}`;
}

function slugify(raw) {
  return String(raw || 'brand')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'site';
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeDomain(domain) {
  let d = String(domain || '').trim();
  if (!d) return 'https://example.com/';
  if (!/^https?:\/\//i.test(d)) d = 'https://' + d;
  try {
    const u = new URL(d);
    if (u.pathname === '' || u.pathname === '/') {
      return `${u.origin}/`;
    }
    return u.toString();
  } catch {
    return d.endsWith('/') ? d : d + '/';
  }
}

function getBrandInitials(brandName) {
  const clean = String(brandName || 'LP').trim();
  const words = clean.split(/[\s\-_]+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  const caps = clean.match(/[A-Z]/g);
  if (caps && caps.length >= 2) {
    return (caps[0] + caps[1]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase() || 'LP';
}

function pickBrandColors(brandName, accentHex) {
  const palettes = [
    ['#6366f1', '#4338ca', '#e0e7ff'],
    ['#0ea5e9', '#0369a1', '#e0f2fe'],
    ['#10b981', '#047857', '#d1fae5'],
    ['#f59e0b', '#b45309', '#fef3c7'],
    ['#ef4444', '#b91c1c', '#fee2e2'],
    ['#8b5cf6', '#6d28d9', '#ede9fe']
  ];
  let hash = 0;
  const s = String(brandName || 'Brand');
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  const [c1, c2, c3] = palettes[hash % palettes.length];
  return { primary: accentHex || c1, secondary: c2, light: c3 };
}

function generateSvgLogo(brandName, accentColor) {
  const safeName = escapeHtml(String(brandName || 'BRAND').trim());
  const initials = escapeHtml(getBrandInitials(brandName));
  const { primary, secondary } = pickBrandColors(brandName, accentColor);
  const width = Math.max(210, Math.min(420, 74 + safeName.length * 16));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 56" width="${width}" height="56" role="img" aria-label="${safeName} Logo">
  <defs>
    <linearGradient id="lpLogoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${primary}"/>
      <stop offset="100%" stop-color="${secondary}"/>
    </linearGradient>
  </defs>
  <rect x="2" y="4" width="48" height="48" rx="12" fill="url(#lpLogoGrad)"/>
  <text x="26" y="35" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="20" font-weight="800" fill="#ffffff" letter-spacing="0.5">${initials}</text>
  <text x="64" y="36" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="24" font-weight="800" fill="#ffffff" stroke="#0f172a" stroke-width="0.6" paint-order="stroke" letter-spacing="0.8">${safeName}</text>
</svg>`;
}

function generateFaviconSvg(brandName, accentColor) {
  const initials = escapeHtml(getBrandInitials(brandName));
  const { primary, secondary } = pickBrandColors(brandName, accentColor);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="lpFavGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${primary}"/>
      <stop offset="100%" stop-color="${secondary}"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#lpFavGrad)"/>
  <text x="32" y="42" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="28" font-weight="800" fill="#ffffff">${initials}</text>
</svg>`;
}

function hexToRgb(hex) {
  const clean = String(hex || '#6366f1').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean.padEnd(6, '0');
  return [
    parseInt(full.slice(0, 2), 16) || 99,
    parseInt(full.slice(2, 4), 16) || 102,
    parseInt(full.slice(4, 6), 16) || 241
  ];
}

function makePngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

/**
 * Generate a valid 32x32 PNG-wrapped favicon.ico with rounded square & center monogram badge (zero native deps)
 */
function generateFaviconIco(brandName, accentColor) {
  const size = 32;
  const { primary, secondary } = pickBrandColors(brandName, accentColor);
  const [r1, g1, b1] = hexToRgb(primary);
  const [r2, g2, b2] = hexToRgb(secondary);
  const raw = Buffer.alloc((size * 4 + 1) * size);

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter type 0
    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 4;
      // Rounded corners radius 6
      const dx = Math.max(6 - x, 0, x - (size - 7));
      const dy = Math.max(6 - y, 0, y - (size - 7));
      const inside = (dx * dx + dy * dy) <= 36;
      if (!inside) {
        raw[px] = 0; raw[px + 1] = 0; raw[px + 2] = 0; raw[px + 3] = 0;
      } else {
        const t = (x + y) / (size * 2);
        const isCenterRing = Math.abs(x - 15.5) < 7 && Math.abs(y - 15.5) < 7 && (Math.abs(x - 15.5) > 4 || Math.abs(y - 15.5) > 4);
        if (isCenterRing) {
          raw[px] = 255; raw[px + 1] = 255; raw[px + 2] = 255; raw[px + 3] = 245;
        } else {
          raw[px] = Math.round(r1 * (1 - t) + r2 * t);
          raw[px + 1] = Math.round(g1 * (1 - t) + g2 * t);
          raw[px + 2] = Math.round(b1 * (1 - t) + b2 * t);
          raw[px + 3] = 255;
        }
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const pngSig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const pngBuf = Buffer.concat([
    pngSig,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', zlib.deflateSync(raw)),
    makePngChunk('IEND', Buffer.alloc(0))
  ]);

  // Wrap PNG inside standard ICO container (6-byte ICONDIR + 16-byte ICONDIRENTRY + PNG)
  const icoHeader = Buffer.alloc(22);
  icoHeader.writeUInt16LE(0, 0); // reserved
  icoHeader.writeUInt16LE(1, 2); // type 1 = ICO
  icoHeader.writeUInt16LE(1, 4); // count = 1
  icoHeader[6] = size; // width
  icoHeader[7] = size; // height
  icoHeader[8] = 0; // colors
  icoHeader[9] = 0; // reserved
  icoHeader.writeUInt16LE(1, 10); // planes
  icoHeader.writeUInt16LE(32, 12); // bpp
  icoHeader.writeUInt32LE(pngBuf.length, 14); // bytes in resource
  icoHeader.writeUInt32LE(22, 18); // image offset

  return Buffer.concat([icoHeader, pngBuf]);
}

function generateDummyHeroSvg(brandName, templateName, accentColor) {
  const safeBrand = escapeHtml(brandName || 'DEMO BRAND');
  const safeTpl = escapeHtml(templateName || 'Master Template');
  const { primary, secondary } = pickBrandColors(brandName, accentColor);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="50%" stop-color="${secondary}"/>
      <stop offset="100%" stop-color="${primary}"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <circle cx="980" cy="140" r="220" fill="#ffffff" fill-opacity="0.06"/>
  <circle cx="220" cy="520" r="180" fill="#ffffff" fill-opacity="0.05"/>
  <rect x="80" y="90" width="240" height="38" rx="19" fill="#ffffff" fill-opacity="0.16"/>
  <text x="200" y="115" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700" fill="#ffffff">${safeTpl}</text>
  <text x="80" y="290" font-family="Segoe UI, Arial, sans-serif" font-size="68" font-weight="900" fill="#ffffff">${safeBrand}</text>
  <text x="80" y="355" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="500" fill="#e2e8f0">Official Master Template Preview Banner</text>
  <rect x="80" y="420" width="280" height="58" rx="14" fill="#ffffff"/>
  <text x="220" y="457" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#0f172a">LIVE PREVIEW READY</text>
</svg>`;
}

function svgToDataUri(svg) {
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

function detectPlaceholders(html) {
  const vars = [...new Set([...String(html || '').matchAll(/\{\{([A-Z][A-Z0-9_]*)\}\}/g)].map(m => m[1]))].sort();
  return vars.map(name => ({
    name,
    token: `{{${name}}}`,
    required: REQUIRED_PLACEHOLDERS.includes(name),
    standard: KNOWN_STANDARD_PLACEHOLDERS.includes(name),
    custom: !KNOWN_STANDARD_PLACEHOLDERS.includes(name)
  }));
}

function getTemplateDir(id) {
  const safe = sanitizeId(id);
  return path.join(TEMPLATES_DIR, safe);
}

function readTemplateMeta(id) {
  const dir = getTemplateDir(id);
  const metaPath = path.join(dir, 'template.json');
  const htmlPath = path.join(dir, 'index.html');
  if (!fs.existsSync(htmlPath)) return null;
  let meta = {};
  if (fs.existsSync(metaPath)) {
    try { meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch {}
  }
  const html = fs.readFileSync(htmlPath, 'utf8');
  const detected = detectPlaceholders(html);
  return {
    id: meta.id || sanitizeId(id),
    name: meta.name || id,
    shortName: meta.shortName || meta.name || id,
    description: meta.description || 'Custom HTML landing page template.',
    sourceFile: meta.sourceFile || 'index.html',
    isMaster: Boolean(meta.isMaster),
    active: meta.active !== false,
    styleProfile: meta.styleProfile || 'custom',
    badge: meta.badge || (meta.isMaster ? 'Master Template' : 'Custom Template'),
    faqStyle: meta.faqStyle || 'lx-accordion',
    accentColor: meta.accentColor || '#6366f1',
    variables: detected.map(v => v.name),
    variableDetails: detected,
    sizeBytes: Buffer.byteLength(html, 'utf8'),
    createdAt: meta.createdAt || new Date().toISOString(),
    updatedAt: meta.updatedAt || new Date().toISOString()
  };
}

function validateTemplate(id) {
  const dir = getTemplateDir(id);
  const htmlPath = path.join(dir, 'index.html');
  const cssPath = path.join(dir, 'style.css');
  const jsPath = path.join(dir, 'script.js');

  const checks = [];
  const errors = [];
  const warnings = [];

  if (!fs.existsSync(htmlPath)) {
    return {
      valid: false,
      score: 0,
      checks: [{ key: 'htmlValid', label: 'HTML valid', passed: false, detail: 'index.html tidak ditemukan' }],
      errors: ['File index.html tidak ditemukan pada template ini.'],
      warnings: []
    };
  }

  const html = fs.readFileSync(htmlPath, 'utf8');
  const hasDoctype = /<!doctype\s+html/i.test(html);
  const hasHtml = /<html[\s>]/i.test(html) && /<\/html>/i.test(html);
  const hasHead = /<head[\s>]/i.test(html) && /<\/head>/i.test(html);
  const hasBody = /<body[\s>]/i.test(html) && /<\/body>/i.test(html);
  const htmlValid = hasDoctype && hasHtml && hasHead && hasBody;
  checks.push({
    key: 'htmlValid',
    label: 'HTML valid',
    passed: htmlValid,
    detail: htmlValid ? 'DOCTYPE, html, head, body lengkap' : 'Struktur tag dasar HTML belum lengkap'
  });
  if (!htmlValid) errors.push('Struktur HTML tidak valid (pastikan DOCTYPE, html, head, dan body lengkap).');

  // CSS check
  const cssFound = fs.existsSync(cssPath) || /<style[\s>]/i.test(html) || /rel=["']stylesheet["']/i.test(html);
  checks.push({
    key: 'cssFound',
    label: 'CSS found',
    passed: cssFound,
    detail: fs.existsSync(cssPath) ? 'style.css + template CSS ditemukan' : 'Stylesheet ditemukan di HTML'
  });
  if (!cssFound) errors.push('Tidak ada file CSS atau tag <style> ditemukan.');

  // JS check
  const jsFound = fs.existsSync(jsPath) || /<script[\s>]/i.test(html);
  checks.push({
    key: 'jsFound',
    label: 'JS found',
    passed: jsFound,
    detail: fs.existsSync(jsPath) ? 'script.js ditemukan' : 'Inline/external script ditemukan'
  });
  if (!jsFound) warnings.push('Tidak ada file JS ditemukan.');

  // Placeholder syntax check
  const vars = detectPlaceholders(html);
  const brokenTokens = (html.match(/\{\{[A-Z0-9_]+\}(?!\})/g) || []).concat(html.match(/(?<!\{)\{[A-Z0-9_]+\}\}/g) || []);
  const placeholdersValid = vars.length > 0 && brokenTokens.length === 0;
  checks.push({
    key: 'placeholdersValid',
    label: 'Placeholder valid',
    passed: placeholdersValid,
    detail: placeholdersValid ? `${vars.length} placeholder terdeteksi valid` : 'Ada placeholder rusak atau kosong'
  });
  if (!placeholdersValid) errors.push('Placeholder tidak valid atau tidak ditemukan placeholder {{VAR}}.');

  // Required fields check
  const varNames = new Set(vars.map(v => v.name));
  const missingReq = REQUIRED_PLACEHOLDERS.filter(r => !varNames.has(r));
  const requiredFieldsFound = missingReq.length === 0;
  checks.push({
    key: 'requiredFieldsFound',
    label: 'Required fields found',
    passed: requiredFieldsFound,
    detail: requiredFieldsFound ? `Semua field wajib tersedia (${REQUIRED_PLACEHOLDERS.join(', ')})` : `Kurang: ${missingReq.join(', ')}`
  });
  if (!requiredFieldsFound) errors.push(`Placeholder wajib belum ada: ${missingReq.join(', ')}`);

  // Broken local assets check
  const assetRefs = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/gi)].map(m => m[1]);
  const brokenLocal = [];
  for (const ref of assetRefs) {
    const trimmed = ref.trim();
    if (
      !trimmed ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('//') ||
      trimmed.startsWith('data:') ||
      trimmed.startsWith('#') ||
      trimmed.startsWith('mailto:') ||
      trimmed.startsWith('tel:') ||
      trimmed.startsWith('javascript:') ||
      trimmed.startsWith('/') ||
      trimmed.includes('{{')
    ) continue;
    const cleanRel = trimmed.split('?')[0].split('#')[0];
    if (!cleanRel) continue;
    const abs = path.join(dir, cleanRel);
    if (!fs.existsSync(abs)) {
      brokenLocal.push(cleanRel);
    }
  }
  const uniqueBroken = [...new Set(brokenLocal)];
  const noBrokenLocalAssets = uniqueBroken.length === 0;
  checks.push({
    key: 'noBrokenLocalAssets',
    label: 'No broken local assets',
    passed: noBrokenLocalAssets,
    detail: noBrokenLocalAssets ? 'Semua aset lokal terverifikasi' : `Aset lokal tidak ditemukan: ${uniqueBroken.slice(0, 5).join(', ')}`
  });
  if (!noBrokenLocalAssets) errors.push(`Aset lokal tidak ditemukan: ${uniqueBroken.join(', ')}`);

  // Mobile layout check
  const mobileLayout = /<meta[^>]+name=["']viewport["']/i.test(html);
  checks.push({
    key: 'mobileLayout',
    label: 'Mobile layout',
    passed: mobileLayout,
    detail: mobileLayout ? 'Meta viewport responsif tersedia' : 'Meta viewport belum ditemukan'
  });
  if (!mobileLayout) warnings.push('Meta viewport tidak ditemukan — tampilan mobile mungkin kurang optimal.');

  // Desktop layout check
  const desktopLayout = /@media|max-width|min-width|container|grid|flex|stylesheet/i.test(html);
  checks.push({
    key: 'desktopLayout',
    label: 'Desktop layout',
    passed: desktopLayout,
    detail: desktopLayout ? 'Layout responsif desktop terdeteksi' : 'Aturan layout desktop tidak terdeteksi'
  });

  const passedCount = checks.filter(c => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);
  const valid = errors.length === 0;

  return { valid, score, checks, errors, warnings };
}

function listTemplates() {
  if (!fs.existsSync(TEMPLATES_DIR)) return [];
  const entries = fs.readdirSync(TEMPLATES_DIR, { withFileTypes: true }).filter(d => d.isDirectory());
  const list = [];
  for (const dir of entries) {
    const meta = readTemplateMeta(dir.name);
    if (!meta) continue;
    const validation = validateTemplate(dir.name);
    list.push({ ...meta, validation });
  }
  list.sort((a, b) => {
    if (a.isMaster !== b.isMaster) return a.isMaster ? -1 : 1;
    return a.id.localeCompare(b.id, undefined, { numeric: true });
  });
  return list;
}

function getTemplate(id) {
  const dir = getTemplateDir(id);
  const meta = readTemplateMeta(id);
  if (!meta) return null;
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const css = fs.existsSync(path.join(dir, 'style.css')) ? fs.readFileSync(path.join(dir, 'style.css'), 'utf8') : '';
  const js = fs.existsSync(path.join(dir, 'script.js')) ? fs.readFileSync(path.join(dir, 'script.js'), 'utf8') : '';
  const validation = validateTemplate(id);
  return { ...meta, html, css, js, validation };
}

function saveTemplateFiles(id, { html, css, js, name, description, active, faqStyle, styleProfile, accentColor }) {
  const dir = getTemplateDir(id);
  if (!fs.existsSync(dir)) throw new Error(`Template ${id} tidak ditemukan.`);
  const meta = readTemplateMeta(id);
  if (typeof html === 'string') fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
  if (typeof css === 'string') fs.writeFileSync(path.join(dir, 'style.css'), css, 'utf8');
  if (typeof js === 'string') fs.writeFileSync(path.join(dir, 'script.js'), js, 'utf8');

  const updatedHtml = typeof html === 'string' ? html : fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const nextMeta = {
    ...meta,
    name: name !== undefined ? String(name).trim() || meta.name : meta.name,
    shortName: name !== undefined ? String(name).trim().split('—')[0].trim() || meta.shortName : meta.shortName,
    description: description !== undefined ? String(description) : meta.description,
    active: active !== undefined ? Boolean(active) : meta.active,
    faqStyle: faqStyle || meta.faqStyle,
    styleProfile: styleProfile || meta.styleProfile,
    accentColor: accentColor || meta.accentColor,
    variables: detectPlaceholders(updatedHtml).map(v => v.name),
    updatedAt: new Date().toISOString()
  };
  delete nextMeta.variableDetails;
  delete nextMeta.sizeBytes;
  fs.writeFileSync(path.join(dir, 'template.json'), JSON.stringify(nextMeta, null, 2), 'utf8');
  return getTemplate(id);
}

function copyDirSync(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const item of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, item.name);
    const d = path.join(dest, item.name);
    if (item.isDirectory()) copyDirSync(s, d);
    else fs.copyFileSync(s, d);
  }
}

function getNextTemplateId() {
  const existing = listTemplates().map(t => t.id);
  let idx = 6;
  while (existing.includes(`template-${String(idx).padStart(2, '0')}`)) idx++;
  return `template-${String(idx).padStart(2, '0')}`;
}

function duplicateTemplate(sourceId, newName) {
  const srcDir = getTemplateDir(sourceId);
  const srcMeta = readTemplateMeta(sourceId);
  if (!srcMeta) throw new Error(`Template sumber "${sourceId}" tidak ditemukan.`);
  const newId = getNextTemplateId();
  const destDir = getTemplateDir(newId);
  copyDirSync(srcDir, destDir);

  const labelNum = newId.replace('template-', '');
  const finalName = (newName && String(newName).trim()) || `Template ${labelNum} — Copy of ${srcMeta.shortName}`;
  const nextMeta = {
    ...srcMeta,
    id: newId,
    name: finalName,
    shortName: `Template ${labelNum}`,
    isMaster: false,
    active: true,
    badge: 'Duplicated Template',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  delete nextMeta.variableDetails;
  delete nextMeta.sizeBytes;
  fs.writeFileSync(path.join(destDir, 'template.json'), JSON.stringify(nextMeta, null, 2), 'utf8');
  return getTemplate(newId);
}

function renameTemplate(id, newName, newDescription) {
  return saveTemplateFiles(id, { name: newName, description: newDescription });
}

function deleteTemplate(id, confirmMaster = false) {
  const meta = readTemplateMeta(id);
  if (!meta) throw new Error(`Template "${id}" tidak ditemukan.`);
  if (meta.isMaster && !confirmMaster) {
    throw new Error('Template Master dilindungi dari penghapusan tidak sengaja. Gunakan konfirmasi eksplisit jika benar-benar ingin menghapus.');
  }
  const dir = getTemplateDir(id);
  fs.rmSync(dir, { recursive: true, force: true });
  return { deleted: id };
}

function importTemplate({ name, description, html, css, js, faqStyle, styleProfile }) {
  if (!html || !String(html).trim()) {
    throw new Error('Konten HTML template wajib diisi.');
  }
  const id = getNextTemplateId();
  const dir = getTemplateDir(id);
  fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });

  let finalHtml = String(html);
  // Ensure local style.css & script.js references exist if user supplies them
  if (!/href=["']style\.css["']/i.test(finalHtml) && /<\/head>/i.test(finalHtml)) {
    finalHtml = finalHtml.replace(/<\/head>/i, '  <link rel="stylesheet" href="style.css">\n  <script src="script.js" defer></script>\n</head>');
  }

  fs.writeFileSync(path.join(dir, 'index.html'), finalHtml, 'utf8');
  fs.writeFileSync(path.join(dir, 'style.css'), css || '/* Imported template custom CSS */\n', 'utf8');
  fs.writeFileSync(path.join(dir, 'script.js'), js || '/* Imported template custom JS */\n', 'utf8');

  const labelNum = id.replace('template-', '');
  const meta = {
    id,
    name: (name && String(name).trim()) || `Template ${labelNum} — Imported`,
    shortName: `Template ${labelNum}`,
    description: description || 'Template hasil import oleh user.',
    sourceFile: 'imported.html',
    isMaster: false,
    active: true,
    styleProfile: styleProfile || 'custom',
    badge: 'Imported Template',
    faqStyle: faqStyle || 'lx-accordion',
    accentColor: '#3b82f6',
    variables: detectPlaceholders(finalHtml).map(v => v.name),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  fs.writeFileSync(path.join(dir, 'template.json'), JSON.stringify(meta, null, 2), 'utf8');
  return getTemplate(id);
}

function renderFaqHtml(faqItems, faqStyle, brandName) {
  if (!Array.isArray(faqItems) || faqItems.length === 0) return '';
  const safeBrand = escapeHtml(brandName || '');
  if (faqStyle === 'ngw-forest') {
    return faqItems.map((item, idx) => {
      const num = String(idx + 1).padStart(2, '0');
      return `<div class="ngw-faq-card${idx === 0 ? ' open' : ''}">
  <button type="button" class="ngw-faq-trigger">
    <div class="ngw-faq-q-wrap">
      <div class="ngw-faq-num">${num}</div>
      <div class="ngw-faq-q-text">${escapeHtml(item.q)}</div>
    </div>
    <div class="ngw-faq-arrow">▼</div>
  </button>
  <div class="ngw-faq-body">
    <div class="ngw-faq-inner">
      <span class="ngw-faq-key">💡 Inti Jawaban ${safeBrand}:</span><br>
      ${escapeHtml(item.a)}
    </div>
  </div>
</div>`;
    }).join('\n');
  }

  if (faqStyle === 'ngw-evanto') {
    return faqItems.map((item, idx) => {
      const num = String(idx + 1).padStart(2, '0');
      return `<div class="ngw-faq-item${idx === 0 ? ' active' : ''}">
  <div class="ngw-faq-q">
    <div class="ngw-faq-q-left">
      <span class="ngw-faq-num">${num}</span>
      <span class="ngw-faq-q-txt">${escapeHtml(item.q)}</span>
    </div>
    <span class="ngw-faq-icon">+</span>
  </div>
  <div class="ngw-faq-a">
    <p class="ngw-faq-a-txt">${escapeHtml(item.a)}</p>
  </div>
</div>`;
    }).join('\n');
  }

  // Default: lx-accordion (used by Template 01, Template 05, and custom templates)
  return faqItems.map((item, idx) => `<div class="faq-item${idx === 0 ? ' open' : ''}">
  <button class="faq-question" type="button" aria-expanded="${idx === 0 ? 'true' : 'false'}">
    <span>${escapeHtml(item.q)}</span>
    <span class="icon" aria-hidden="true">⌃</span>
  </button>
  <div class="faq-answer">
    <p>${escapeHtml(item.a)}</p>
  </div>
</div>`).join('\n');
}

function buildSchemaJsonLd({ brand, domain, canonicalUrl, metaTitle, metaDescription, heroImage, logoUrl, faqItems, keyword }) {
  const nowIso = new Date().toISOString().split('T')[0];
  const graphs = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: brand,
      url: canonicalUrl
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: brand,
      url: canonicalUrl,
      logo: logoUrl
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: metaTitle,
      description: metaDescription,
      image: heroImage ? [heroImage] : [],
      author: { '@type': 'Organization', name: brand, url: canonicalUrl },
      publisher: {
        '@type': 'Organization',
        name: brand,
        logo: { '@type': 'ImageObject', url: logoUrl }
      },
      mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
      datePublished: nowIso,
      dateModified: nowIso,
      keywords: keyword || brand
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: domain },
        { '@type': 'ListItem', position: 2, name: brand, item: canonicalUrl }
      ]
    }
  ];

  if (Array.isArray(faqItems) && faqItems.length > 0) {
    graphs.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqItems.map(f => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a }
      }))
    });
  }

  return graphs
    .map(g => `<script type="application/ld+json">\n${JSON.stringify(g, null, 2)}\n</script>`)
    .join('\n  ');
}

function sanitizeArticleForAmp(articleHtml) {
  return String(articleHtml || '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/\sstyle=(?:"[^"]*"|'[^']*')/gi, '')
    .replace(/<img\b([^>]*)>/gi, (m, attrs) => {
      const src = (attrs.match(/\bsrc=["']([^"']+)["']/i) || [])[1] || '';
      const alt = (attrs.match(/\balt=["']([^"']*)["']/i) || [])[1] || '';
      if (!src) return '';
      const resolvedSrc = /^https?:\/\/|^data:|^\/|^\.\.\//i.test(src) ? src : `../${src}`;
      return `<amp-img src="${escapeHtml(resolvedSrc)}" alt="${escapeHtml(alt)}" width="800" height="450" layout="responsive"></amp-img>`;
    });
}

function buildAmpHtml({
  brand,
  domain,
  canonicalUrl,
  ampUrl,
  ctaUrl,
  metaTitle,
  metaDescription,
  h1,
  intro,
  articleHtml,
  faqItems,
  ctaText,
  logoUrl,
  faviconUrl,
  heroImage,
  imageAlt,
  ogImage,
  accentColor,
  schemaJson,
  year
}) {
  const { primary, secondary } = pickBrandColors(brand, accentColor);
  const resolveAmpAsset = (u) => {
    if (!u) return '';
    if (/^https?:\/\/|^data:|^\/\//i.test(u)) return u;
    return `../${u.replace(/^\//, '')}`;
  };
  const ampLogo = resolveAmpAsset(logoUrl);
  const ampFav = resolveAmpAsset(faviconUrl);
  const ampHero = resolveAmpAsset(heroImage);
  const safeArticle = sanitizeArticleForAmp(articleHtml);
  const hasFaq = Array.isArray(faqItems) && faqItems.length > 0;

  const faqAmpBlock = hasFaq
    ? `<section class="amp-card">
      <h2>FAQ Seputar ${escapeHtml(brand)}</h2>
      <amp-accordion disable-session-states animate>
        ${faqItems.map((item, idx) => `<section${idx === 0 ? ' expanded' : ''}>
          <h3 class="amp-faq-q">${escapeHtml(item.q)}</h3>
          <div class="amp-faq-a"><p>${escapeHtml(item.a)}</p></div>
        </section>`).join('\n        ')}
      </amp-accordion>
    </section>`
    : '';

  return `<!doctype html>
<html ⚡ lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,minimum-scale=1,initial-scale=1">
  <title>${escapeHtml(metaTitle)}</title>
  <meta name="description" content="${escapeHtml(metaDescription)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  <link rel="icon" href="${escapeHtml(ampFav)}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHtml(metaTitle)}">
  <meta property="og:description" content="${escapeHtml(metaDescription)}">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:image" content="${escapeHtml(ogImage)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(metaTitle)}">
  <meta name="twitter:description" content="${escapeHtml(metaDescription)}">
  <script async src="https://cdn.ampproject.org/v0.js"></script>
  ${hasFaq ? '<script async custom-element="amp-accordion" src="https://cdn.ampproject.org/v0/amp-accordion-0.1.js"></script>' : ''}
  <style amp-boilerplate>body{-webkit-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-moz-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-ms-animation:-amp-start 8s steps(1,end) 0s 1 normal both;animation:-amp-start 8s steps(1,end) 0s 1 normal both}@-webkit-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-moz-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-ms-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-o-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}</style>
  <noscript><style amp-boilerplate>body{-webkit-animation:none;-moz-animation:none;-ms-animation:none;animation:none}</style></noscript>
  <style amp-custom>
    *{box-sizing:border-box}
    body{margin:0;padding:0;background:#0b0f19;color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;line-height:1.65}
    .amp-wrap{max-width:540px;margin:0 auto;padding:14px 14px 48px}
    .amp-header{display:flex;align-items:center;justify-content:center;padding:12px 0 16px}
    .amp-hero{border-radius:16px;overflow:hidden;border:1px solid rgba(255,255,255,.14);box-shadow:0 12px 30px rgba(0,0,0,.45)}
    .amp-cta-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:16px 0}
    .amp-btn{display:block;text-align:center;padding:14px 12px;border-radius:12px;font-weight:800;font-size:14px;text-decoration:none;letter-spacing:.5px}
    .amp-btn-primary{background:linear-gradient(135deg,${primary},${secondary});color:#fff;box-shadow:0 6px 18px rgba(0,0,0,.35)}
    .amp-btn-outline{background:#182134;color:#fff;border:1px solid ${primary}}
    .amp-card{background:#121826;border:1px solid #263248;border-radius:14px;padding:18px;margin-top:16px}
    h1{font-size:21px;line-height:1.3;margin:0 0 10px;color:#fff}
    h2{font-size:17px;line-height:1.35;margin:18px 0 8px;color:#fff}
    h3{font-size:15px;margin:14px 0 6px;color:#e2e8f0}
    p{margin:0 0 12px;color:#cbd5e1;font-size:14px}
    ul{padding-left:18px;margin:0 0 14px;color:#cbd5e1;font-size:14px}
    li{margin-bottom:6px}
    a{color:#38bdf8}
    .amp-faq-q{background:#182134;color:#fff;border:1px solid #263248;border-radius:10px;padding:12px 14px;font-size:14px;font-weight:700;margin-top:8px}
    .amp-faq-a{padding:10px 14px;background:#0f172a;border:1px solid #1e293b;border-top:0;border-radius:0 0 10px 10px}
    .amp-footer{text-align:center;color:#94a3b8;font-size:12px;margin-top:24px;padding-top:14px;border-top:1px solid #263248}
  </style>
  ${schemaJson}
</head>
<body>
  <main class="amp-wrap">
    <header class="amp-header">
      <a href="${escapeHtml(canonicalUrl)}" aria-label="${escapeHtml(brand)}">
        <amp-img src="${escapeHtml(ampLogo)}" alt="${escapeHtml(brand)} Logo" width="210" height="52" layout="intrinsic"></amp-img>
      </a>
    </header>
    <div class="amp-hero">
      <amp-img src="${escapeHtml(ampHero)}" alt="${escapeHtml(imageAlt)}" width="1200" height="630" layout="responsive"></amp-img>
    </div>
    <div class="amp-cta-grid">
      <a href="${escapeHtml(ctaUrl)}" rel="nofollow noreferrer" class="amp-btn amp-btn-primary">${escapeHtml(ctaText)}</a>
      <a href="${escapeHtml(ctaUrl)}" rel="nofollow noreferrer" class="amp-btn amp-btn-outline">LOGIN ${escapeHtml(brand)}</a>
    </div>
    <article class="amp-card">
      <h1>${escapeHtml(h1)}</h1>
      ${intro ? `<p>${escapeHtml(intro)}</p>` : ''}
      ${safeArticle}
    </article>
    ${faqAmpBlock}
    <footer class="amp-footer">
      &copy; ${escapeHtml(year)} ${escapeHtml(brand)} &middot; <a href="${escapeHtml(canonicalUrl)}">${escapeHtml(domain)}</a>
    </footer>
  </main>
</body>
</html>`;
}

function renderTemplate(templateId, payload, options = {}) {
  const tpl = getTemplate(templateId);
  if (!tpl) throw new Error(`Template "${templateId}" tidak ditemukan.`);

  const brand = String(payload.brand || 'MyBrand').trim();
  const brandSlug = slugify(brand);
  const domain = normalizeDomain(payload.domain || `https://${brandSlug}.com`);
  const canonicalUrl = payload.canonicalUrl ? normalizeDomain(payload.canonicalUrl) : domain;
  const ampUrl = payload.ampUrl && String(payload.ampUrl).trim()
    ? normalizeDomain(payload.ampUrl)
    : `${domain.replace(/\/$/, '')}/amp/`;
  const ctaUrl = payload.ctaUrl && String(payload.ctaUrl).trim()
    ? normalizeDomain(payload.ctaUrl)
    : ampUrl;
  const keyword = String(payload.keyword || brand).trim();
  const secondaryKeywords = String(payload.secondaryKeywords || `${brand} resmi, ${keyword} terbaru, layanan ${brand}`).trim();
  const year = String(payload.year || new Date().getFullYear());

  const extraFiles = [];
  const isInlinePreview = Boolean(options.inlineAssets);

  // 1. LOGO SYSTEM (Priority: 1. User URL, 2. User upload DataURL/file, 3. Auto SVG)
  let logoUrl = '';
  let logoSource = 'auto-svg';
  if (payload.logoUrl && String(payload.logoUrl).trim()) {
    logoUrl = String(payload.logoUrl).trim();
    logoSource = 'user-url';
  } else if (payload.logoDataUri && String(payload.logoDataUri).startsWith('data:image/')) {
    if (isInlinePreview) {
      logoUrl = payload.logoDataUri;
    } else {
      const m = payload.logoDataUri.match(/^data:image\/([a-z0-9+.-]+);base64,(.+)$/i);
      const ext = m ? (m[1].includes('svg') ? 'svg' : m[1].replace('jpeg', 'jpg')) : 'png';
      const fileName = `assets/${brandSlug}-logo.${ext}`;
      if (m) extraFiles.push({ name: fileName, data: Buffer.from(m[2], 'base64') });
      logoUrl = fileName;
    }
    logoSource = 'user-upload';
  } else {
    const svg = generateSvgLogo(brand, tpl.accentColor);
    const fileName = `assets/${brandSlug}.svg`;
    extraFiles.push({ name: fileName, data: Buffer.from(svg, 'utf8') });
    logoUrl = isInlinePreview ? svgToDataUri(svg) : fileName;
    logoSource = 'auto-svg';
  }

  // 2. FAVICON SYSTEM (User URL/upload OR auto-generated favicon.svg + favicon.ico)
  let faviconUrl = '';
  let faviconSource = 'auto-svg';
  if (payload.faviconUrl && String(payload.faviconUrl).trim()) {
    faviconUrl = String(payload.faviconUrl).trim();
    faviconSource = 'user-url';
  } else if (payload.faviconDataUri && String(payload.faviconDataUri).startsWith('data:image/')) {
    if (isInlinePreview) {
      faviconUrl = payload.faviconDataUri;
    } else {
      const m = payload.faviconDataUri.match(/^data:image\/([a-z0-9+.-]+);base64,(.+)$/i);
      const ext = m ? (m[1].includes('svg') ? 'svg' : m[1].replace('jpeg', 'jpg')) : 'png';
      const fileName = `favicon.${ext}`;
      if (m) extraFiles.push({ name: fileName, data: Buffer.from(m[2], 'base64') });
      faviconUrl = fileName;
    }
    faviconSource = 'user-upload';
  } else {
    const favSvg = generateFaviconSvg(brand, tpl.accentColor);
    const favIco = generateFaviconIco(brand, tpl.accentColor);
    extraFiles.push({ name: 'favicon.svg', data: Buffer.from(favSvg, 'utf8') });
    extraFiles.push({ name: 'favicon.ico', data: favIco });
    faviconUrl = isInlinePreview ? svgToDataUri(favSvg) : 'favicon.svg';
    faviconSource = 'auto-svg';
  }

  // 3. IMAGE SYSTEM (Hero + Image 1, 2, 3)
  let heroImage = String(payload.heroImage || '').trim();
  if (!heroImage) {
    const heroSvg = generateDummyHeroSvg(brand, tpl.shortName, tpl.accentColor);
    const heroFile = `assets/${brandSlug}-hero.svg`;
    extraFiles.push({ name: heroFile, data: Buffer.from(heroSvg, 'utf8') });
    heroImage = isInlinePreview ? svgToDataUri(heroSvg) : heroFile;
  }
  const image1 = String(payload.image1 || '').trim();
  const image2 = String(payload.image2 || '').trim();
  const image3 = String(payload.image3 || '').trim();
  const ogImage = String(payload.ogImage || heroImage).trim();

  // Contextual Image Alt (never "image" or "photo")
  const imageAlt = String(payload.imageAlt || `${brand} ${keyword !== brand ? keyword + ' ' : ''}landing page resmi`).trim();

  // 4. ARTICLE + Optional Gallery for IMAGE_1..3 if template does not explicitly embed them
  let articleHtml = String(payload.articleHtml || '').trim();
  const extraImages = [
    { url: image1, token: '{{IMAGE_1}}', alt: `${brand} ${keyword} galeri unggulan 1` },
    { url: image2, token: '{{IMAGE_2}}', alt: `${brand} ${keyword} galeri unggulan 2` },
    { url: image3, token: '{{IMAGE_3}}', alt: `${brand} ${keyword} galeri unggulan 3` }
  ].filter(img => img.url && !tpl.html.includes(img.token));

  if (extraImages.length > 0) {
    const galleryHtml = `<div class="lp-gallery-grid">\n${extraImages
      .map(img => `  <img src="${escapeHtml(img.url)}" alt="${escapeHtml(img.alt)}" loading="lazy">`)
      .join('\n')}\n</div>`;
    articleHtml = `${articleHtml}\n${galleryHtml}`;
  }

  const introHtml = payload.introHtml
    ? String(payload.introHtml)
    : (payload.intro ? `<p>${escapeHtml(payload.intro)}</p>` : '');

  // 5. FAQ HTML formatted natively to this template's CSS classes
  const faqItems = Array.isArray(payload.faqItems) ? payload.faqItems : [];
  const faqHtml = payload.faqHtmlOverride
    ? String(payload.faqHtmlOverride)
    : renderFaqHtml(faqItems, tpl.faqStyle, brand);

  // 6. SEO Schema JSON-LD
  const metaTitle = String(payload.metaTitle || `${brand} — ${keyword}`).trim();
  const metaDescription = String(payload.metaDescription || `${brand} menghadirkan layanan ${keyword} dengan akses cepat dan dukungan 24 jam.`).trim();
  const h1 = String(payload.h1 || metaTitle).trim();
  const ogTitle = String(payload.ogTitle || metaTitle).trim();
  const ogDescription = String(payload.ogDescription || metaDescription).trim();
  const ctaText = String(payload.ctaText || `DAFTAR ${brand}`).trim();

  const schemaJson = buildSchemaJsonLd({
    brand,
    domain,
    canonicalUrl,
    metaTitle,
    metaDescription,
    heroImage: /^https?:\/\//i.test(ogImage) ? ogImage : `${domain.replace(/\/$/, '')}/${ogImage.replace(/^\//, '')}`,
    logoUrl: /^https?:\/\//i.test(logoUrl) ? logoUrl : `${domain.replace(/\/$/, '')}/${logoUrl.replace(/^\//, '')}`,
    faqItems,
    keyword
  });

  // 7. Build replacement map (Strict Template Lock — only replaces {{TOKENS}})
  const replacements = {
    BRAND_NAME: escapeHtml(brand),
    DOMAIN: escapeHtml(domain),
    CANONICAL_URL: escapeHtml(canonicalUrl),
    AMP_URL: escapeHtml(ampUrl),
    CTA_URL: escapeHtml(ctaUrl),
    META_TITLE: escapeHtml(metaTitle),
    META_DESCRIPTION: escapeHtml(metaDescription),
    OG_TITLE: escapeHtml(ogTitle),
    OG_DESCRIPTION: escapeHtml(ogDescription),
    OG_IMAGE: escapeHtml(ogImage),
    H1: escapeHtml(h1),
    INTRO: introHtml,
    ARTICLE: articleHtml,
    FAQ: faqHtml,
    CTA_TEXT: escapeHtml(ctaText),
    LOGO_URL: escapeHtml(logoUrl),
    FAVICON_URL: escapeHtml(faviconUrl),
    HERO_IMAGE: escapeHtml(heroImage),
    IMAGE_1: escapeHtml(image1 || heroImage),
    IMAGE_2: escapeHtml(image2 || heroImage),
    IMAGE_3: escapeHtml(image3 || heroImage),
    IMAGE_ALT: escapeHtml(imageAlt),
    PRIMARY_KEYWORD: escapeHtml(keyword),
    SECONDARY_KEYWORDS: escapeHtml(secondaryKeywords),
    YEAR: escapeHtml(year),
    SCHEMA_JSON: schemaJson
  };

  // Also generate ready-to-deploy AMP HTML page (amp/index.html)
  if (!isInlinePreview) {
    const ampHtml = buildAmpHtml({
      brand,
      domain,
      canonicalUrl,
      ampUrl,
      ctaUrl,
      metaTitle,
      metaDescription,
      h1,
      intro: payload.intro || '',
      articleHtml,
      faqItems,
      ctaText,
      logoUrl,
      faviconUrl,
      heroImage,
      imageAlt,
      ogImage,
      accentColor: tpl.accentColor,
      schemaJson,
      year
    });
    extraFiles.push({ name: 'amp/index.html', data: Buffer.from(ampHtml, 'utf8') });
  }

  // Merge user custom template-specific placeholders if provided
  if (payload.customVars && typeof payload.customVars === 'object') {
    for (const [k, v] of Object.entries(payload.customVars)) {
      const upperKey = String(k).toUpperCase().replace(/[^A-Z0-9_]/g, '');
      if (upperKey && v !== undefined && v !== null) {
        replacements[upperKey] = String(v);
      }
    }
  }

  let rendered = tpl.html;
  const usedVariables = [];
  rendered = rendered.replace(/\{\{([A-Z][A-Z0-9_]*)\}\}/g, (match, key) => {
    if (Object.prototype.hasOwnProperty.call(replacements, key)) {
      usedVariables.push(key);
      return replacements[key];
    }
    return match;
  });

  // Validate output HTML
  const unreplacedTokens = [...new Set([...rendered.matchAll(/\{\{([A-Z][A-Z0-9_]*)\}\}/g)].map(m => m[1]))];
  const htmlValid = /<!doctype\s+html/i.test(rendered) && /<\/html>/i.test(rendered);

  const checklist = [
    { key: 'templateLoaded', label: 'Template loaded', done: true, detail: tpl.name },
    { key: 'brandReplaced', label: 'Brand replaced', done: true, detail: brand },
    { key: 'titleGenerated', label: 'Title generated', done: Boolean(metaTitle), detail: metaTitle },
    { key: 'descriptionGenerated', label: 'Description generated', done: Boolean(metaDescription), detail: `${metaDescription.length} karakter` },
    { key: 'articleInserted', label: 'Article inserted', done: Boolean(articleHtml), detail: `${articleHtml.replace(/<[^>]+>/g, '').split(/\s+/).filter(Boolean).length} kata` },
    { key: 'faqGenerated', label: 'FAQ generated', done: faqItems.length > 0, detail: `${faqItems.length} FAQ + FAQ Schema` },
    { key: 'imagesInserted', label: 'Images inserted', done: Boolean(heroImage), detail: imageAlt },
    { key: 'logoGenerated', label: 'Logo generated', done: Boolean(logoUrl), detail: logoSource },
    { key: 'faviconGenerated', label: 'Favicon generated', done: Boolean(faviconUrl), detail: faviconSource },
    { key: 'seoGenerated', label: 'SEO generated', done: true, detail: `Canonical: ${canonicalUrl}` },
    { key: 'ampGenerated', label: 'AMP URL & AMP Page ready', done: Boolean(ampUrl), detail: `${ampUrl} (+ amp/index.html)` },
    { key: 'schemaGenerated', label: 'Schema generated', done: true, detail: 'Article + FAQ + Breadcrumb + Organization' },
    { key: 'htmlValidated', label: 'HTML validated', done: htmlValid && unreplacedTokens.length === 0, detail: unreplacedTokens.length ? `Unreplaced: ${unreplacedTokens.join(', ')}` : 'Valid HTML5' }
  ];

  return {
    template: { id: tpl.id, name: tpl.name, shortName: tpl.shortName, faqStyle: tpl.faqStyle },
    html: rendered,
    css: tpl.css,
    js: tpl.js,
    extraFiles,
    usedVariables: [...new Set(usedVariables)],
    unreplacedTokens,
    checklist,
    resolvedAssets: { logoUrl, logoSource, faviconUrl, faviconSource, heroImage, imageAlt, canonicalUrl, domain, ampUrl, ctaUrl }
  };
}

function writeRenderedSiteToDisk(outputSlug, templateId, renderResult) {
  const safeSlug = sanitizeId(outputSlug);
  const outDir = path.join(OUTPUT_DIR, safeSlug);
  fs.mkdirSync(path.join(outDir, 'assets'), { recursive: true });

  // Copy template assets folder if it has files
  const tplAssets = path.join(getTemplateDir(templateId), 'assets');
  if (fs.existsSync(tplAssets)) {
    copyDirSync(tplAssets, path.join(outDir, 'assets'));
  }

  fs.writeFileSync(path.join(outDir, 'index.html'), renderResult.html, 'utf8');
  fs.writeFileSync(path.join(outDir, 'style.css'), renderResult.css || '', 'utf8');
  fs.writeFileSync(path.join(outDir, 'script.js'), renderResult.js || '', 'utf8');

  for (const file of renderResult.extraFiles || []) {
    const dest = path.join(outDir, file.name);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, file.data);
  }

  // Save generation manifest for user inspection/re-editing
  const manifest = {
    outputSlug: safeSlug,
    templateId,
    templateName: renderResult.template.name,
    generatedAt: new Date().toISOString(),
    checklist: renderResult.checklist,
    resolvedAssets: renderResult.resolvedAssets
  };
  fs.writeFileSync(path.join(outDir, 'lp-manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  return { outputSlug: safeSlug, outputDir: outDir };
}

function renderDummyPreview(templateId) {
  const tpl = getTemplate(templateId);
  if (!tpl) throw new Error(`Template "${templateId}" tidak ditemukan.`);
  const dummyPayload = {
    brand: 'DEMO BRAND',
    domain: 'https://demobrand-preview.example/',
    canonicalUrl: 'https://demobrand-preview.example/',
    ctaUrl: '#preview-cta',
    keyword: 'Demo Brand Official',
    secondaryKeywords: 'demo brand, preview template, landing page master',
    metaTitle: `DEMO BRAND — Live Preview ${tpl.shortName}`,
    metaDescription: `Ini adalah halaman dummy preview untuk ${tpl.name}. Struktur desain, CSS, dan layout tetap terkunci saat Anda melakukan generate dengan data brand asli.`,
    h1: `DEMO BRAND — Preview Desain ${tpl.shortName}`,
    intro: `Selamat datang di pratinjau langsung ${tpl.name}. Semua elemen layout, header, hero, kartu informasi, artikel, dan footer akan dipertahankan 100% saat generate website final.`,
    articleHtml: `<h2>Struktur Template Master Terkunci</h2>
<p>Ini adalah konten artikel contoh (dummy content) untuk memperlihatkan tipografi, spasi, dan tata letak asli dari <strong>${escapeHtml(tpl.name)}</strong>. Saat proses generate, bagian ini otomatis diisi dengan artikel Anda atau hasil AI Content Generator.</p>
<h3>Keunggulan Sistem Master Template</h3>
<ul>
  <li><strong>Desain 100% Konsisten:</strong> Struktur HTML dan CSS master template tidak pernah diacak.</li>
  <li><strong>Penggantian Brand Otomatis:</strong> Seluruh placeholder nama brand, domain, logo, favicon, dan SEO terganti otomatis.</li>
  <li><strong>Siap SEO &amp; Schema:</strong> Meta tag, Open Graph, Twitter Card, Article Schema, FAQ Schema, dan Breadcrumb aktif otomatis.</li>
</ul>`,
    faqItems: [
      { q: 'Apakah desain template ini akan berubah saat digenerate?', a: 'Tidak. Struktur HTML, CSS, dan layout template master tetap terkunci 100%; hanya konten, brand, domain, gambar, dan SEO yang berubah.' },
      { q: 'Apakah saya bisa mengedit judul dan artikel sebelum export?', a: 'Ya, Anda memiliki kontrol penuh untuk mengedit Title, Description, Article, FAQ, CTA, dan Image URL lalu menekan Update Preview.' },
      { q: 'Format apa saja yang tersedia saat export?', a: 'Website siap pakai tersedia di folder output lokal dan dapat langsung diunduh dalam format arsip ZIP.' }
    ],
    ctaText: 'DAFTAR DEMO BRAND'
  };
  return renderTemplate(templateId, dummyPayload, { inlineAssets: true });
}

function exportTemplateZip(templateId) {
  const dir = getTemplateDir(templateId);
  if (!fs.existsSync(dir)) throw new Error(`Template "${templateId}" tidak ditemukan.`);
  return zipDirectory(dir, templateId);
}

function exportOutputZip(outputSlug) {
  const safe = sanitizeId(outputSlug);
  const dir = path.join(OUTPUT_DIR, safe);
  if (!fs.existsSync(dir)) throw new Error(`Output "${safe}" tidak ditemukan.`);
  return zipDirectory(dir, safe);
}

module.exports = {
  ROOT,
  TEMPLATES_DIR,
  OUTPUT_DIR,
  REQUIRED_PLACEHOLDERS,
  KNOWN_STANDARD_PLACEHOLDERS,
  sanitizeId,
  slugify,
  escapeHtml,
  normalizeDomain,
  getBrandInitials,
  generateSvgLogo,
  generateFaviconSvg,
  generateFaviconIco,
  detectPlaceholders,
  listTemplates,
  getTemplate,
  validateTemplate,
  saveTemplateFiles,
  duplicateTemplate,
  renameTemplate,
  deleteTemplate,
  importTemplate,
  renderFaqHtml,
  renderTemplate,
  writeRenderedSiteToDisk,
  renderDummyPreview,
  exportTemplateZip,
  exportOutputZip
};
