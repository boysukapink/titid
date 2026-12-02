const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const { spawn } = require('child_process');

const engine = require('./src/templateEngine');
const contentGen = require('./src/contentGenerator');
const { parseCsv } = require('./src/bulkCsv');
const { createZipBuffer, collectFilesRecursively } = require('./src/zipBuilder');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const SETTINGS_PATH = path.join(ROOT, 'settings.json');
const PORT = Number(process.env.PORT || 3777);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.zip': 'application/zip'
};

function readSettings() {
  if (!fs.existsSync(SETTINGS_PATH)) {
    return { provider: 'local', apiKey: '', model: '', baseUrl: '', defaultYear: String(new Date().getFullYear()) };
  }
  try {
    return JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8'));
  } catch {
    return { provider: 'local', apiKey: '', model: '', baseUrl: '', defaultYear: String(new Date().getFullYear()) };
  }
}

function saveSettings(next) {
  const merged = {
    provider: next.provider || 'local',
    apiKey: next.apiKey !== undefined ? String(next.apiKey) : '',
    model: next.model !== undefined ? String(next.model) : '',
    baseUrl: next.baseUrl !== undefined ? String(next.baseUrl) : '',
    defaultYear: next.defaultYear || String(new Date().getFullYear())
  };
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(merged, null, 2), 'utf8');
  return merged;
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function sendBuffer(res, status, buf, contentType, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': contentType,
    'Content-Length': buf.length,
    ...extraHeaders
  });
  res.end(buf);
}

function parseJsonBody(req, maxBytes = 25 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload terlalu besar (maks 25MB).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Format JSON tidak valid.'));
      }
    });
    req.on('error', reject);
  });
}

function serveStaticFile(res, filePath) {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const buf = fs.readFileSync(filePath);
  sendBuffer(res, 200, buf, mime, { 'Cache-Control': 'no-cache' });
}

function safeJoin(baseDir, relPath) {
  const resolved = path.resolve(baseDir, relPath);
  if (!resolved.startsWith(path.resolve(baseDir))) return null;
  return resolved;
}

function listOutputs() {
  if (!fs.existsSync(engine.OUTPUT_DIR)) return [];
  const dirs = fs.readdirSync(engine.OUTPUT_DIR, { withFileTypes: true }).filter(d => d.isDirectory());
  const list = [];
  for (const d of dirs) {
    const full = path.join(engine.OUTPUT_DIR, d.name);
    const indexFile = path.join(full, 'index.html');
    if (!fs.existsSync(indexFile)) continue;
    const manifestPath = path.join(full, 'lp-manifest.json');
    let manifest = {};
    if (fs.existsSync(manifestPath)) {
      try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); } catch {}
    }
    const stat = fs.statSync(indexFile);
    list.push({
      slug: d.name,
      templateId: manifest.templateId || 'unknown',
      templateName: manifest.templateName || manifest.templateId || 'Unknown',
      generatedAt: manifest.generatedAt || stat.mtime.toISOString(),
      sizeBytes: stat.size,
      previewUrl: `/preview/output/${encodeURIComponent(d.name)}/index.html`,
      ampPreviewUrl: fs.existsSync(path.join(full, 'amp', 'index.html'))
        ? `/preview/output/${encodeURIComponent(d.name)}/amp/index.html`
        : '',
      zipUrl: `/api/outputs/${encodeURIComponent(d.name)}/zip`,
      outputDir: full,
      checklist: manifest.checklist || []
    });
  }
  list.sort((a, b) => new Date(b.generatedAt) - new Date(a.generatedAt));
  return list;
}

function formatOutputSlug(brand, templateId) {
  const cleanBrand = engine.slugify(brand || 'site');
  const cleanTpl = String(templateId || 'template01').replace(/-/g, '');
  return `${cleanBrand}-${cleanTpl}`;
}

async function generateSingleSite(body, aiConfig) {
  const templateId = body.templateId || 'template-01';
  const validation = engine.validateTemplate(templateId);
  if (!validation.valid) {
    const err = new Error(`Template "${templateId}" gagal validasi dan tidak dapat digunakan sampai diperbaiki: ${validation.errors.join('; ')}`);
    err.statusCode = 400;
    err.validation = validation;
    throw err;
  }

  const tplMeta = engine.getTemplate(templateId);
  const brand = String(body.brand || '').trim();
  if (!brand) {
    const err = new Error('Nama BRAND wajib diisi.');
    err.statusCode = 400;
    throw err;
  }

  // Generate missing content automatically while preserving any user-supplied ready article or edits!
  const bundle = await contentGen.generateFullContentBundle({
    brand,
    domain: body.domain || '',
    keyword: body.keyword || brand,
    topic: body.topic || `Landing page resmi ${brand}`,
    templateId,
    styleProfile: tplMeta.styleProfile,
    style: body.titleStyle || 'balanced',
    metaTitle: body.metaTitle || '',
    metaDescription: body.metaDescription || '',
    h1: body.h1 || '',
    ogTitle: body.ogTitle || '',
    ogDescription: body.ogDescription || '',
    intro: body.intro || '',
    articleMode: body.articleMode || (body.readyArticle ? 'ready' : 'ai'),
    readyArticle: body.readyArticle || '',
    brief: body.brief || '',
    referenceArticle: body.referenceArticle || '',
    variationCount: body.variationCount || 1,
    faqItems: Array.isArray(body.faqItems) && body.faqItems.length ? body.faqItems : undefined,
    ctaText: body.ctaText || '',
    imageAlt: body.imageAlt || ''
  }, aiConfig);

  const selected = bundle.selected;
  // If user explicitly supplied edited articleHtml directly (e.g. from Update Preview / Article picker), use it verbatim
  const finalArticleHtml = body.articleHtml && String(body.articleHtml).trim()
    ? String(body.articleHtml)
    : selected.articleHtml;

  const renderPayload = {
    brand,
    domain: body.domain || `https://${engine.slugify(brand)}.com`,
    canonicalUrl: body.canonicalUrl || body.domain || `https://${engine.slugify(brand)}.com`,
    ampUrl: body.ampUrl || '',
    ctaUrl: body.ctaUrl || body.ampUrl || '',
    keyword: body.keyword || brand,
    secondaryKeywords: body.secondaryKeywords || `${brand}, ${body.keyword || brand}, ${brand} resmi`,
    metaTitle: selected.metaTitle,
    metaDescription: selected.metaDescription,
    h1: selected.h1,
    ogTitle: selected.ogTitle,
    ogDescription: selected.ogDescription,
    ogImage: body.ogImage || body.heroImage || '',
    intro: selected.intro,
    articleHtml: finalArticleHtml,
    faqItems: selected.faqItems,
    ctaText: selected.ctaText,
    logoUrl: body.logoUrl || '',
    logoDataUri: body.logoDataUri || '',
    faviconUrl: body.faviconUrl || '',
    faviconDataUri: body.faviconDataUri || '',
    heroImage: body.heroImage || '',
    image1: body.image1 || '',
    image2: body.image2 || '',
    image3: body.image3 || '',
    imageAlt: selected.imageAlt,
    year: body.year || String(new Date().getFullYear()),
    customVars: body.customVars || {}
  };

  const renderResult = engine.renderTemplate(templateId, renderPayload, { inlineAssets: false });
  const outputSlug = body.outputSlug ? engine.sanitizeId(body.outputSlug) : formatOutputSlug(brand, templateId);
  const saved = engine.writeRenderedSiteToDisk(outputSlug, templateId, renderResult);

  return {
    outputSlug: saved.outputSlug,
    outputDir: saved.outputDir,
    templateId,
    templateName: tplMeta.name,
    previewUrl: `/preview/output/${encodeURIComponent(saved.outputSlug)}/index.html`,
    ampPreviewUrl: `/preview/output/${encodeURIComponent(saved.outputSlug)}/amp/index.html`,
    zipUrl: `/api/outputs/${encodeURIComponent(saved.outputSlug)}/zip`,
    checklist: renderResult.checklist,
    resolvedAssets: renderResult.resolvedAssets,
    usedVariables: renderResult.usedVariables,
    unreplacedTokens: renderResult.unreplacedTokens,
    editableState: {
      templateId,
      outputSlug: saved.outputSlug,
      brand,
      domain: renderPayload.domain,
      canonicalUrl: renderPayload.canonicalUrl,
      ampUrl: renderResult.resolvedAssets.ampUrl,
      ctaUrl: renderResult.resolvedAssets.ctaUrl,
      keyword: renderPayload.keyword,
      secondaryKeywords: renderPayload.secondaryKeywords,
      topic: body.topic || '',
      metaTitle: renderPayload.metaTitle,
      metaDescription: renderPayload.metaDescription,
      h1: renderPayload.h1,
      ogTitle: renderPayload.ogTitle,
      ogDescription: renderPayload.ogDescription,
      intro: renderPayload.intro,
      articleHtml: renderPayload.articleHtml,
      faqItems: renderPayload.faqItems,
      ctaText: renderPayload.ctaText,
      heroImage: body.heroImage || '',
      image1: body.image1 || '',
      image2: body.image2 || '',
      image3: body.image3 || '',
      imageAlt: renderPayload.imageAlt,
      logoUrl: body.logoUrl || '',
      logoDataUri: body.logoDataUri || '',
      faviconUrl: body.faviconUrl || '',
      faviconDataUri: body.faviconDataUri || '',
      customVars: renderPayload.customVars
    },
    suggestions: {
      titles: bundle.titles,
      descriptions: bundle.descriptions,
      variations: bundle.variations
    }
  };
}

async function handleRequest(req, res) {
  const parsedUrl = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const pathname = decodeURIComponent(parsedUrl.pathname);
  const method = req.method.toUpperCase();

  try {
    // 1. Live Template Dummy Preview (/preview/template/:id[/asset])
    const tplPreviewMatch = pathname.match(/^\/preview\/template\/([^/]+)(?:\/(.*))?$/);
    if (method === 'GET' && tplPreviewMatch) {
      const tplId = engine.sanitizeId(tplPreviewMatch[1]);
      const rest = tplPreviewMatch[2] || '';
      if (!rest || rest === 'index.html') {
        const rendered = engine.renderDummyPreview(tplId);
        // Inject <base href="/preview/template/:id/"> so style.css, script.js, assets/ resolve cleanly
        const withBase = rendered.html.replace(/<head([^>]*)>/i, `<head$1>\n  <base href="/preview/template/${encodeURIComponent(tplId)}/">`);
        return sendBuffer(res, 200, Buffer.from(withBase, 'utf8'), 'text/html; charset=utf-8', { 'Cache-Control': 'no-store' });
      }
      const filePath = safeJoin(path.join(engine.TEMPLATES_DIR, tplId), rest);
      if (!filePath) return sendJson(res, 403, { error: 'Forbidden' });
      return serveStaticFile(res, filePath);
    }

    // 2. Live Output Preview (/preview/output/:slug/*)
    const outPreviewMatch = pathname.match(/^\/preview\/output\/([^/]+)(?:\/(.*))?$/);
    if (method === 'GET' && outPreviewMatch) {
      const slug = engine.sanitizeId(outPreviewMatch[1]);
      const rest = outPreviewMatch[2] || 'index.html';
      const filePath = safeJoin(path.join(engine.OUTPUT_DIR, slug), rest);
      if (!filePath) return sendJson(res, 403, { error: 'Forbidden' });
      return serveStaticFile(res, filePath);
    }

    // 3. API Routes
    if (pathname === '/api/health' && method === 'GET') {
      return sendJson(res, 200, { ok: true, templates: engine.listTemplates().length, outputs: listOutputs().length });
    }

    if (pathname === '/api/settings' && method === 'GET') {
      const s = readSettings();
      return sendJson(res, 200, { ...s, hasApiKey: Boolean(s.apiKey) });
    }

    if (pathname === '/api/settings' && method === 'POST') {
      const body = await parseJsonBody(req);
      const saved = saveSettings(body);
      return sendJson(res, 200, { ...saved, hasApiKey: Boolean(saved.apiKey) });
    }

    // Templates list
    if (pathname === '/api/templates' && method === 'GET') {
      return sendJson(res, 200, { templates: engine.listTemplates() });
    }

    // Import new template
    if (pathname === '/api/templates/import' && method === 'POST') {
      const body = await parseJsonBody(req);
      const imported = engine.importTemplate(body);
      return sendJson(res, 201, { template: imported });
    }

    // Single template routes: /api/templates/:id[/:action]
    const tplApiMatch = pathname.match(/^\/api\/templates\/([^/]+)(?:\/([^/]+))?$/);
    if (tplApiMatch) {
      const tplId = engine.sanitizeId(tplApiMatch[1]);
      const action = tplApiMatch[2] || '';

      if (!action && method === 'GET') {
        const tpl = engine.getTemplate(tplId);
        if (!tpl) return sendJson(res, 404, { error: 'Template tidak ditemukan.' });
        return sendJson(res, 200, { template: tpl });
      }
      if (!action && method === 'PUT') {
        const body = await parseJsonBody(req);
        const updated = engine.saveTemplateFiles(tplId, body);
        return sendJson(res, 200, { template: updated });
      }
      if (!action && method === 'DELETE') {
        const confirmMaster = parsedUrl.searchParams.get('confirmMaster') === 'true';
        const result = engine.deleteTemplate(tplId, confirmMaster);
        return sendJson(res, 200, result);
      }
      if (action === 'validate' && (method === 'POST' || method === 'GET')) {
        const validation = engine.validateTemplate(tplId);
        return sendJson(res, 200, { templateId: tplId, validation });
      }
      if (action === 'duplicate' && method === 'POST') {
        const body = await parseJsonBody(req);
        const copy = engine.duplicateTemplate(tplId, body.name);
        return sendJson(res, 201, { template: copy });
      }
      if (action === 'rename' && method === 'POST') {
        const body = await parseJsonBody(req);
        const renamed = engine.renameTemplate(tplId, body.name, body.description);
        return sendJson(res, 200, { template: renamed });
      }
      if (action === 'export' && method === 'GET') {
        const zipBuf = engine.exportTemplateZip(tplId);
        return sendBuffer(res, 200, zipBuf, 'application/zip', {
          'Content-Disposition': `attachment; filename="${tplId}.zip"`
        });
      }
    }

    // Content Generator APIs
    if (pathname === '/api/content/titles' && method === 'POST') {
      const body = await parseJsonBody(req);
      const tpl = body.templateId ? engine.getTemplate(body.templateId) : null;
      const titles = contentGen.generateTitles({ ...body, styleProfile: tpl?.styleProfile });
      return sendJson(res, 200, { titles });
    }

    if (pathname === '/api/content/descriptions' && method === 'POST') {
      const body = await parseJsonBody(req);
      const tpl = body.templateId ? engine.getTemplate(body.templateId) : null;
      const descriptions = contentGen.generateMetaDescriptions({ ...body, styleProfile: tpl?.styleProfile });
      return sendJson(res, 200, { descriptions });
    }

    if (pathname === '/api/content/articles' && method === 'POST') {
      const body = await parseJsonBody(req);
      const tpl = body.templateId ? engine.getTemplate(body.templateId) : null;
      const aiConfig = readSettings();
      const variations = await contentGen.generateArticleVariations(
        { ...body, styleProfile: tpl?.styleProfile },
        body.variationCount || 1,
        aiConfig
      );
      return sendJson(res, 200, { variations });
    }

    if (pathname === '/api/content/faqs' && method === 'POST') {
      const body = await parseJsonBody(req);
      const faqs = contentGen.generateFaqs(body);
      return sendJson(res, 200, { faqs });
    }

    if (pathname === '/api/content/bundle' && method === 'POST') {
      const body = await parseJsonBody(req);
      const tpl = body.templateId ? engine.getTemplate(body.templateId) : null;
      const aiConfig = readSettings();
      const bundle = await contentGen.generateFullContentBundle({ ...body, styleProfile: tpl?.styleProfile }, aiConfig);
      return sendJson(res, 200, bundle);
    }

    // Generate Single Website
    if (pathname === '/api/generate' && method === 'POST') {
      const body = await parseJsonBody(req);
      const aiConfig = readSettings();
      const result = await generateSingleSite(body, aiConfig);
      return sendJson(res, 200, result);
    }

    // Update Preview (User Control — re-render with user's exact edits without locking)
    if (pathname === '/api/generate/update-preview' && method === 'POST') {
      const body = await parseJsonBody(req);
      const aiConfig = readSettings();
      const result = await generateSingleSite(body, aiConfig);
      return sendJson(res, 200, result);
    }

    // Generate Using ALL Templates (Multi Template Generation)
    if (pathname === '/api/generate/all-templates' && method === 'POST') {
      const body = await parseJsonBody(req);
      const aiConfig = readSettings();
      const activeTemplates = engine.listTemplates().filter(t => t.active && t.validation.valid);
      if (activeTemplates.length === 0) {
        return sendJson(res, 400, { error: 'Tidak ada template aktif yang lolos validasi.' });
      }
      const results = [];
      for (const tpl of activeTemplates) {
        // Generate distinct title & description tailored to each template unless user explicitly locked overrideForAll
        const perTplBody = {
          ...body,
          templateId: tpl.id,
          metaTitle: body.lockTitleAcrossAll ? body.metaTitle : '',
          metaDescription: body.lockDescAcrossAll ? body.metaDescription : '',
          h1: body.lockTitleAcrossAll ? body.h1 : '',
          outputSlug: formatOutputSlug(body.brand, tpl.id)
        };
        const resItem = await generateSingleSite(perTplBody, aiConfig);
        results.push(resItem);
      }
      return sendJson(res, 200, {
        count: results.length,
        slugs: results.map(r => r.outputSlug),
        results
      });
    }

    // Bulk CSV Generation
    if (pathname === '/api/generate/bulk' && method === 'POST') {
      const body = await parseJsonBody(req);
      const aiConfig = readSettings();
      const rows = parseCsv(body.csv || '');
      if (rows.length === 0) {
        return sendJson(res, 400, { error: 'CSV kosong atau tidak memiliki baris data yang valid. Pastikan header berisi brand,domain,keyword,...' });
      }
      const targetMode = body.templateId || 'template-01';
      const targetTemplates = targetMode === 'ALL'
        ? engine.listTemplates().filter(t => t.active && t.validation.valid).map(t => t.id)
        : [targetMode];

      if (targetTemplates.length === 0) {
        return sendJson(res, 400, { error: 'Tidak ada template aktif & valid untuk bulk generation.' });
      }

      const generated = [];
      const errors = [];
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        for (const tplId of targetTemplates) {
          try {
            const site = await generateSingleSite({
              templateId: tplId,
              brand: row.brand,
              domain: row.domain,
              keyword: row.keyword || row.brand,
              topic: row.topic || `Landing page resmi ${row.brand}`,
              metaTitle: row.title || '',
              metaDescription: row.description || '',
              articleMode: row.article ? 'ready' : 'ai',
              readyArticle: row.article || '',
              logoUrl: row.logo || '',
              faviconUrl: row.favicon || '',
              heroImage: row.hero_image || '',
              image1: row.image_1 || '',
              image2: row.image_2 || '',
              image3: row.image_3 || '',
              ampUrl: row.amp_url || '',
              ctaUrl: row.cta_url || row.amp_url || '',
              outputSlug: formatOutputSlug(row.brand, tplId)
            }, aiConfig);
            generated.push({
              row: i + 1,
              brand: row.brand,
              domain: row.domain,
              ampUrl: site.resolvedAssets.ampUrl,
              templateId: tplId,
              outputSlug: site.outputSlug,
              previewUrl: site.previewUrl,
              ampPreviewUrl: site.ampPreviewUrl,
              zipUrl: site.zipUrl
            });
          } catch (e) {
            errors.push({ row: i + 1, brand: row.brand, templateId: tplId, error: e.message });
          }
        }
      }
      return sendJson(res, 200, {
        totalRows: rows.length,
        totalTemplates: targetTemplates.length,
        generatedCount: generated.length,
        errorCount: errors.length,
        slugs: generated.map(g => g.outputSlug),
        generated,
        errors
      });
    }

    // Outputs management
    if (pathname === '/api/outputs' && method === 'GET') {
      return sendJson(res, 200, { outputs: listOutputs(), outputRoot: engine.OUTPUT_DIR });
    }

    if (pathname === '/api/outputs/zip-batch' && method === 'POST') {
      const body = await parseJsonBody(req);
      const slugs = Array.isArray(body.slugs) ? body.slugs : [];
      if (slugs.length === 0) return sendJson(res, 400, { error: 'Tidak ada folder output untuk di-zip.' });
      const entries = [];
      for (const s of slugs) {
        const safe = engine.sanitizeId(s);
        const dir = path.join(engine.OUTPUT_DIR, safe);
        if (fs.existsSync(dir)) {
          entries.push(...collectFilesRecursively(dir, safe));
        }
      }
      const zipBuf = createZipBuffer(entries);
      const zipName = engine.sanitizeId(body.filename || 'lp-batch-export') + '.zip';
      return sendBuffer(res, 200, zipBuf, 'application/zip', {
        'Content-Disposition': `attachment; filename="${zipName}"`
      });
    }

    const outApiMatch = pathname.match(/^\/api\/outputs\/([^/]+)\/([^/]+)$/);
    if (outApiMatch) {
      const slug = engine.sanitizeId(outApiMatch[1]);
      const action = outApiMatch[2];
      if (action === 'zip' && method === 'GET') {
        const zipBuf = engine.exportOutputZip(slug);
        return sendBuffer(res, 200, zipBuf, 'application/zip', {
          'Content-Disposition': `attachment; filename="${slug}.zip"`
        });
      }
      if (action === 'open-folder' && method === 'POST') {
        const dir = path.join(engine.OUTPUT_DIR, slug);
        if (!fs.existsSync(dir)) return sendJson(res, 404, { error: 'Folder output tidak ditemukan.' });
        try {
          if (process.platform === 'win32') {
            spawn('explorer.exe', [dir], { detached: true, stdio: 'ignore' }).unref();
          }
          return sendJson(res, 200, { opened: true, path: dir });
        } catch (err) {
          return sendJson(res, 200, { opened: false, path: dir, message: err.message });
        }
      }
    }

    // 4. Static Studio Frontend (public/)
    if (method === 'GET') {
      const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const filePath = safeJoin(PUBLIC_DIR, rel);
      if (filePath && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        return serveStaticFile(res, filePath);
      }
      // SPA fallback
      return serveStaticFile(res, path.join(PUBLIC_DIR, 'index.html'));
    }

    sendJson(res, 404, { error: 'Endpoint tidak ditemukan.' });
  } catch (err) {
    console.error('[Server Error]', err);
    sendJson(res, err.statusCode || 500, {
      error: err.message || 'Terjadi kesalahan internal server.',
      validation: err.validation || undefined
    });
  }
}

const server = http.createServer(handleRequest);

if (require.main === module) {
  fs.mkdirSync(engine.OUTPUT_DIR, { recursive: true });
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`\n=======================================================`);
    console.log(`  LP GENERATOR STUDIO — Master Template Engine Ready`);
    console.log(`  URL: http://127.0.0.1:${PORT}`);
    console.log(`  Templates loaded: ${engine.listTemplates().length}`);
    console.log(`=======================================================\n`);
  });
}

module.exports = { server, handleRequest, generateSingleSite };
