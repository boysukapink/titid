const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const { handleRequest } = require('../server');
const engine = require('../src/templateEngine');

async function invoke(method, urlPath, body) {
  const req = new EventEmitter();
  req.method = method;
  req.url = urlPath;
  req.headers = body ? { 'content-type': 'application/json' } : {};
  req.destroy = () => {};

  const chunks = [];
  let statusCode = 200;
  let headers = {};
  let resolveDone;
  const donePromise = new Promise(r => { resolveDone = r; });

  const res = {
    writeHead(status, hdrs = {}) {
      statusCode = status;
      headers = hdrs;
    },
    end(chunk) {
      if (chunk !== undefined && chunk !== null) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8'));
      }
      resolveDone();
    }
  };

  const handlePromise = handleRequest(req, res);
  process.nextTick(() => {
    if (body !== undefined) {
      req.emit('data', Buffer.from(JSON.stringify(body), 'utf8'));
    }
    req.emit('end');
  });

  await Promise.all([handlePromise, donePromise]);
  const buf = Buffer.concat(chunks);
  const text = buf.toString('utf8');
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: statusCode, headers, buf, text, json };
}

async function run() {
  console.log('Running full in-process E2E verification against server.js...');
  const createdOutputs = [];

  try {
    // 1. Check all 5 Master Templates loaded & valid
    const tplRes = await invoke('GET', '/api/templates');
    assert.strictEqual(tplRes.status, 200);
    assert.strictEqual(tplRes.json.templates.length, 5, 'Should have 5 master templates');
    for (const t of tplRes.json.templates) {
      assert.strictEqual(t.isMaster, true, `${t.id} must be master`);
      assert.strictEqual(t.validation.valid, true, `${t.id} must pass validation: ${t.validation.errors.join(', ')}`);
    }
    console.log('✓ [1/10] 5 Master Templates loaded & all pass 100% Quality Validation');

    // 2. Check Dummy Preview on all 5 templates
    for (const id of ['template-01', 'template-02', 'template-03', 'template-04', 'template-05']) {
      const prev = await invoke('GET', `/preview/template/${id}`);
      assert.strictEqual(prev.status, 200);
      assert.ok(prev.text.includes('DEMO BRAND'), `${id} preview should show DEMO BRAND`);
      assert.ok(!/nagawin/i.test(prev.text), `${id} preview must not contain old brand NAGAWIN`);
    }
    console.log('✓ [2/10] Dummy Live Preview verified across all 5 templates (zero old brand)');

    // 3. Check Template-Aware Title Generator (distinct per template!)
    const t1 = await invoke('POST', '/api/content/titles', { brand: 'KUDawin777', keyword: 'KUDawin777', topic: 'Landing page brand KUDawin777', templateId: 'template-01' });
    const t2 = await invoke('POST', '/api/content/titles', { brand: 'KUDawin777', keyword: 'KUDawin777', topic: 'Landing page brand KUDawin777', templateId: 'template-02' });
    assert.strictEqual(t1.json.titles.length, 5);
    assert.strictEqual(t2.json.titles.length, 5);
    assert.notStrictEqual(t1.json.titles[0].text, t2.json.titles[0].text, 'Template 01 and Template 02 titles must differ');
    console.log('✓ [3/10] Title Generator creates 5 distinct template-aware titles');

    // 4. Check Meta Description Generator
    const d1 = await invoke('POST', '/api/content/descriptions', { brand: 'KUDawin777', keyword: 'KUDawin777', templateId: 'template-01' });
    assert.strictEqual(d1.json.descriptions.length, 5);
    console.log('✓ [4/10] Meta Description Generator creates 5 natural descriptions');

    // 5. Check Article Generator: Ready Article preservation + 3 Variations
    const userExactArticle = 'Ini adalah artikel asli milik user KUDawin777 yang TIDAK BOLEH diubah sedikit pun oleh AI.';
    const readyRes = await invoke('POST', '/api/content/articles', {
      brand: 'KUDawin777', keyword: 'KUDawin777', articleMode: 'ready', readyArticle: userExactArticle
    });
    assert.strictEqual(readyRes.json.variations.length, 1);
    assert.ok(readyRes.json.variations[0].articleHtml.includes(userExactArticle), 'Ready article must be preserved verbatim');

    const var3Res = await invoke('POST', '/api/content/articles', {
      brand: 'KUDawin777', keyword: 'KUDawin777', articleMode: 'ai', variationCount: 3
    });
    assert.strictEqual(var3Res.json.variations.length, 3);
    assert.notStrictEqual(var3Res.json.variations[0].articleHtml, var3Res.json.variations[1].articleHtml);
    console.log('✓ [5/10] Article Generator preserves ready articles & creates 3 distinct variations');

    // 6. One-Click Generate Website on Template 01 (with explicit AMP URL)
    const genRes = await invoke('POST', '/api/generate', {
      templateId: 'template-01',
      brand: 'KUDawin777',
      domain: 'kudawin777.net',
      ampUrl: 'https://kudawin777.pages.dev/',
      keyword: 'KUDawin777',
      topic: 'Landing page brand KUDawin777'
    });
    assert.strictEqual(genRes.status, 200, genRes.text);
    const slug1 = genRes.json.outputSlug;
    createdOutputs.push(slug1);
    const outDir1 = path.join(engine.OUTPUT_DIR, slug1);
    const outHtml = fs.readFileSync(path.join(outDir1, 'index.html'), 'utf8');
    const ampFilePath = path.join(outDir1, 'amp', 'index.html');
    assert.ok(fs.existsSync(ampFilePath), 'amp/index.html must be generated automatically');
    const ampHtml = fs.readFileSync(ampFilePath, 'utf8');
    assert.ok(fs.existsSync(path.join(outDir1, 'assets', 'kudawin777.svg')), 'Auto SVG logo must exist');
    assert.ok(fs.existsSync(path.join(outDir1, 'favicon.svg')), 'Auto favicon.svg must exist');
    assert.ok(fs.existsSync(path.join(outDir1, 'favicon.ico')), 'Auto favicon.ico must exist');
    assert.ok(outHtml.includes('KUDawin777'), 'Generated HTML must contain KUDawin777');
    assert.ok(outHtml.includes('https://kudawin777.net/'), 'Canonical/Domain must be https://kudawin777.net/');
    assert.ok(outHtml.includes('rel="amphtml" href="https://kudawin777.pages.dev/"'), 'rel=amphtml must use user AMP URL');
    assert.ok(ampHtml.includes('<html ⚡ lang="id">'), 'amp/index.html must be valid AMP HTML');
    assert.ok(ampHtml.includes('rel="canonical" href="https://kudawin777.net/"'), 'AMP canonical must point to main domain');
    assert.ok(ampHtml.includes('KUDawin777') && !/nagawin/i.test(ampHtml), 'AMP HTML must have new brand and zero old brand');
    assert.ok(!/nagawin/i.test(outHtml), 'Zero leftover NAGAWIN');
    assert.ok(!/bosnaganow/i.test(outHtml), 'Zero leftover old domain');
    assert.strictEqual(genRes.json.unreplacedTokens.length, 0, 'Zero unreplaced placeholders');
    assert.ok(outHtml.includes('"@type": "Article"'), 'Article schema present');
    assert.ok(outHtml.includes('"@type": "FAQPage"'), 'FAQ schema present');
    assert.ok(outHtml.includes('"@type": "BreadcrumbList"'), 'Breadcrumb schema present');
    const ampPreviewRes = await invoke('GET', genRes.json.ampPreviewUrl);
    assert.strictEqual(ampPreviewRes.status, 200, 'AMP preview endpoint must return 200');
    console.log('✓ [6/10] Single Generation + AMP URL + amp/index.html verified (zero leftovers)');

    // 7. User Control Update Preview (including AMP URL edit)
    const updRes = await invoke('POST', '/api/generate/update-preview', {
      ...genRes.json.editableState,
      metaTitle: 'KUDawin777 — Custom Edited Title By User',
      ctaText: 'GABUNG KUDawin777 VIP',
      ampUrl: 'https://amp-baru.kudawin777.pages.dev/'
    });
    assert.strictEqual(updRes.status, 200);
    const updatedHtml = fs.readFileSync(path.join(outDir1, 'index.html'), 'utf8');
    assert.ok(updatedHtml.includes('KUDawin777 — Custom Edited Title By User'));
    assert.ok(updatedHtml.includes('GABUNG KUDawin777 VIP'));
    assert.ok(updatedHtml.includes('https://amp-baru.kudawin777.pages.dev/'), 'Updated AMP URL must be reflected in HTML');
    console.log('✓ [7/10] User Control [UPDATE PREVIEW] (including AMP URL) verified');

    // 8. Multi-Template Generation (ALL 5 templates with AMP URL)
    const allRes = await invoke('POST', '/api/generate/all-templates', {
      brand: 'KUDawin777',
      domain: 'kudawin777.net',
      ampUrl: 'https://kudawin777.pages.dev/',
      keyword: 'KUDawin777'
    });
    assert.strictEqual(allRes.status, 200);
    assert.strictEqual(allRes.json.count, 5);
    allRes.json.slugs.forEach(s => createdOutputs.push(s));
    for (const s of allRes.json.slugs) {
      const h = fs.readFileSync(path.join(engine.OUTPUT_DIR, s, 'index.html'), 'utf8');
      assert.ok(h.includes('KUDawin777'), `${s} must include KUDawin777`);
      assert.ok(h.includes('https://kudawin777.pages.dev/'), `${s} must include AMP URL`);
      assert.ok(fs.existsSync(path.join(engine.OUTPUT_DIR, s, 'amp', 'index.html')), `${s} must include amp/index.html`);
      assert.ok(!/nagawin/i.test(h), `${s} must have zero NAGAWIN`);
    }
    console.log('✓ [8/10] Multi-Template Generation (+ AMP) verified:', allRes.json.slugs.join(', '));

    // 9. Bulk CSV Generation (with amp_url) + ZIP Export + Batch ZIP Export
    const csvSample = 'brand,domain,amp_url,keyword,title,description,article,logo,hero_image\nULTI288,ulti288.net,https://ulti288.pages.dev/,ULTI288,,,,,\n';
    const bulkRes = await invoke('POST', '/api/generate/bulk', { csv: csvSample, templateId: 'template-03' });
    assert.strictEqual(bulkRes.status, 200);
    assert.strictEqual(bulkRes.json.generatedCount, 1);
    bulkRes.json.slugs.forEach(s => createdOutputs.push(s));
    const bulkHtml = fs.readFileSync(path.join(engine.OUTPUT_DIR, bulkRes.json.slugs[0], 'index.html'), 'utf8');
    assert.ok(bulkHtml.includes('https://ulti288.pages.dev/'), 'Bulk CSV amp_url must be applied');

    const zipRes = await invoke('GET', `/api/outputs/${slug1}/zip`);
    assert.strictEqual(zipRes.status, 200);
    assert.strictEqual(zipRes.buf.slice(0, 4).toString('hex'), '504b0304', 'ZIP signature PK\\x03\\x04 valid');

    const batchZipRes = await invoke('POST', '/api/outputs/zip-batch', { slugs: allRes.json.slugs, filename: 'kudawin777-all' });
    assert.strictEqual(batchZipRes.status, 200);
    assert.strictEqual(batchZipRes.buf.slice(0, 4).toString('hex'), '504b0304', 'Batch ZIP signature valid');
    console.log(`✓ [9/10] Bulk CSV Generation, Single ZIP (${zipRes.buf.length}B), & Batch ZIP (${batchZipRes.buf.length}B) verified`);

    // 10. Template Manager Duplicate + Master Protection + Clean Delete + Static UI check
    const dupRes = await invoke('POST', '/api/templates/template-01/duplicate', { name: 'Template 06 — Test Copy' });
    assert.strictEqual(dupRes.status, 201);
    const dupId = dupRes.json.template.id;
    const protectDel = await invoke('DELETE', '/api/templates/template-01');
    assert.strictEqual(protectDel.status, 500, 'Master template deletion without confirmation must be blocked');
    const delDup = await invoke('DELETE', `/api/templates/${dupId}`);
    assert.strictEqual(delDup.status, 200);

    const uiRes = await invoke('GET', '/');
    assert.strictEqual(uiRes.status, 200);
    assert.ok(uiRes.text.includes('LP GENERATOR STUDIO'));
    console.log(`✓ [10/10] Template Duplicate (${dupId}), Master Protection, Cleanup, & Studio UI verified`);

    console.log('\n🎉 ALL 10 END-TO-END VERIFICATION CHECKS PASSED!');
  } finally {
    for (const s of [...new Set(createdOutputs)]) {
      fs.rmSync(path.join(engine.OUTPUT_DIR, s), { recursive: true, force: true });
    }
  }
}

run().catch(err => {
  console.error('❌ E2E Verification Failed:', err);
  process.exit(1);
});
