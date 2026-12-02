(() => {
  'use strict';

  const state = {
    templates: [],
    selectedTemplateId: 'template-01',
    articleMode: 'ready',
    logoDataUri: '',
    faviconDataUri: '',
    generatedArticleHtml: '',
    generatedIntro: '',
    generatedFaqItems: [],
    lastResult: null,
    lastMultiSlugs: [],
    lastBulkSlugs: [],
    editingTemplateId: null,
    outputs: []
  };

  const $ = (id) => document.getElementById(id);

  function toast(msg, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    $('toastContainer').appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request gagal (${res.status})`);
    }
    return data;
  }

  function escHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatBytes(b) {
    if (!b) return '0 B';
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    return (b / (1024 * 1024)).toFixed(2) + ' MB';
  }

  /* =========================================================
     NAVIGATION TABS
  ========================================================== */
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const tabId = 'tab-' + btn.dataset.tab;
      $(tabId).classList.add('active');
      if (btn.dataset.tab === 'outputs') loadOutputs();
      if (btn.dataset.tab === 'templates') renderTemplateManager();
      if (btn.dataset.tab === 'settings') loadSettings();
    });
  });

  /* =========================================================
     LOAD & RENDER TEMPLATES
  ========================================================== */
  async function loadTemplates() {
    const data = await api('/api/templates');
    state.templates = data.templates || [];
    if (!state.templates.find(t => t.id === state.selectedTemplateId) && state.templates.length > 0) {
      state.selectedTemplateId = state.templates[0].id;
    }
    renderTemplateSelector();
    renderSelectedTemplateDetails();
    renderTemplateManager();
    populateBulkTemplateSelect();
    updatePreGenSummary();
  }

  function renderTemplateSelector() {
    const grid = $('selectorTemplateGrid');
    const activeTemplates = state.templates.filter(t => t.active);
    grid.innerHTML = activeTemplates.map(tpl => {
      const isSelected = tpl.id === state.selectedTemplateId;
      const isValid = tpl.validation && tpl.validation.valid;
      return `
        <div class="tpl-card ${isSelected ? 'selected' : ''}" data-id="${escHtml(tpl.id)}">
          <div class="tpl-thumb">
            <iframe loading="lazy" src="/preview/template/${encodeURIComponent(tpl.id)}" tabindex="-1" title="${escHtml(tpl.shortName)}"></iframe>
            <div class="tpl-thumb-overlay">
              <span class="tpl-badge">${escHtml(tpl.isMaster ? 'MASTER' : 'CUSTOM')} · ${escHtml(tpl.badge)}</span>
              <span class="tpl-status-dot ${isValid ? 'active' : 'invalid'}">${isValid ? '● AKTIF' : '✕ ERROR'}</span>
            </div>
          </div>
          <div class="tpl-card-body">
            <div class="tpl-title-row">
              <div class="tpl-name">${escHtml(tpl.shortName.toUpperCase())}</div>
              <span class="muted small">${(tpl.variables || []).length} vars</span>
            </div>
            <div class="tpl-desc" title="${escHtml(tpl.description)}">${escHtml(tpl.description)}</div>
            <div class="tpl-meta-line">
              <span>${escHtml(tpl.name.split('—')[1]?.trim() || tpl.styleProfile)}</span>
              <span>${formatBytes(tpl.sizeBytes)}</span>
            </div>
            <div class="tpl-actions">
              <button type="button" class="btn btn-sm btn-secondary js-preview-tpl" data-id="${escHtml(tpl.id)}">👁️ PREVIEW</button>
              <button type="button" class="btn btn-sm ${isSelected ? 'btn-success' : 'btn-primary'} js-select-tpl" data-id="${escHtml(tpl.id)}" ${!isValid ? 'disabled' : ''}>
                ${isSelected ? '✓ SELECTED' : 'SELECT TEMPLATE'}
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('.js-select-tpl').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedTemplateId = btn.dataset.id;
        renderTemplateSelector();
        renderSelectedTemplateDetails();
        updatePreGenSummary();
        toast(`Template aktif: ${getSelectedTemplate()?.name}`, 'success');
      });
    });

    grid.querySelectorAll('.js-preview-tpl').forEach(btn => {
      btn.addEventListener('click', () => {
        const tpl = state.templates.find(t => t.id === btn.dataset.id);
        openPreviewModal(
          `/preview/template/${encodeURIComponent(btn.dataset.id)}`,
          `Preview ${tpl ? tpl.name : btn.dataset.id}`,
          'Dummy Content Preview — Struktur Template Master Terkunci'
        );
      });
    });
  }

  function getSelectedTemplate() {
    return state.templates.find(t => t.id === state.selectedTemplateId) || state.templates[0];
  }

  function renderSelectedTemplateDetails() {
    const tpl = getSelectedTemplate();
    if (!tpl) return;
    $('selectedTemplateBadge').textContent = `✓ SELECTED: ${tpl.shortName}`;
    $('selectedTemplateVarsMeta').textContent = `${tpl.name} · ${(tpl.variables || []).length} placeholder terdeteksi`;

    const listEl = $('selectedTemplateVarsList');
    const details = tpl.variableDetails || [];
    listEl.innerHTML = details.map(v =>
      `<span class="var-chip ${v.custom ? 'custom' : ''}">✓ ${escHtml(v.name)}</span>`
    ).join('');

    // Render template-specific custom fields dynamically (Section 18)
    const customVars = details.filter(v => v.custom);
    const customBox = $('customVarsContainer');
    if (customVars.length > 0) {
      customBox.classList.remove('hidden');
      customBox.innerHTML = customVars.map(v => `
        <div class="field">
          <label>Custom Field: <code>{{${escHtml(v.name)}}}</code></label>
          <input type="text" class="js-custom-var" data-var="${escHtml(v.name)}" placeholder="Isi nilai untuk {{${escHtml(v.name)}}}">
        </div>
      `).join('');
    } else {
      customBox.classList.add('hidden');
      customBox.innerHTML = '';
    }
  }

  function collectCustomVars() {
    const map = {};
    document.querySelectorAll('.js-custom-var').forEach(inp => {
      if (inp.value.trim()) map[inp.dataset.var] = inp.value.trim();
    });
    return map;
  }

  function updatePreGenSummary() {
    const tpl = getSelectedTemplate();
    $('sumTpl').textContent = tpl ? tpl.shortName : '-';
    $('sumBrand').textContent = $('inpBrand').value.trim() || '(Belum diisi)';
    $('sumDomain').textContent = $('inpDomain').value.trim() || '(Auto dari Brand)';
    $('sumAmp').textContent = $('inpAmpUrl').value.trim() || '(Auto /amp/)';
  }

  ['inpBrand', 'inpDomain', 'inpAmpUrl'].forEach(id => $(id).addEventListener('input', updatePreGenSummary));
  $('inpMetaDescription').addEventListener('input', () => {
    $('metaDescCounter').textContent = `${$('inpMetaDescription').value.length} karakter`;
  });

  /* =========================================================
     LOGO & FAVICON UPLOADS
  ========================================================== */
  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }

  $('inpLogoUrl').addEventListener('input', () => {
    $('logoModeBadge').textContent = $('inpLogoUrl').value.trim() ? 'User URL' : (state.logoDataUri ? 'User Upload' : 'Auto SVG');
  });

  $('inpLogoFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    state.logoDataUri = await readFileAsDataUrl(file);
    $('logoModeBadge').textContent = 'User Upload';
    $('logoFileStatus').textContent = `Uploaded: ${file.name}`;
    $('btnClearLogoUpload').classList.remove('hidden');
  });

  $('btnClearLogoUpload').addEventListener('click', () => {
    state.logoDataUri = '';
    $('inpLogoFile').value = '';
    $('logoModeBadge').textContent = $('inpLogoUrl').value.trim() ? 'User URL' : 'Auto SVG';
    $('logoFileStatus').textContent = 'Tidak ada upload — akan generate {{BRAND_NAME}}.svg';
    $('btnClearLogoUpload').classList.add('hidden');
  });

  $('inpFaviconUrl').addEventListener('input', () => {
    $('faviconModeBadge').textContent = $('inpFaviconUrl').value.trim() ? 'User URL' : (state.faviconDataUri ? 'User Upload' : 'Auto SVG + ICO');
  });

  $('inpFaviconFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    state.faviconDataUri = await readFileAsDataUrl(file);
    $('faviconModeBadge').textContent = 'User Upload';
    $('faviconFileStatus').textContent = `Uploaded: ${file.name}`;
    $('btnClearFaviconUpload').classList.remove('hidden');
  });

  $('btnClearFaviconUpload').addEventListener('click', () => {
    state.faviconDataUri = '';
    $('inpFaviconFile').value = '';
    $('faviconModeBadge').textContent = $('inpFaviconUrl').value.trim() ? 'User URL' : 'Auto SVG + ICO';
    $('faviconFileStatus').textContent = 'Auto generate favicon.svg & favicon.ico dari inisial brand';
    $('btnClearFaviconUpload').classList.add('hidden');
  });

  /* =========================================================
     ARTICLE INPUT MODE TABS + FILE UPLOAD
  ========================================================== */
  document.querySelectorAll('#articleModeTabs .mode-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('#articleModeTabs .mode-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      state.articleMode = tab.dataset.mode;
      $('articlePanelReady').classList.toggle('hidden', state.articleMode !== 'ready');
      $('articlePanelBrief').classList.toggle('hidden', state.articleMode !== 'brief');
      $('articlePanelReference').classList.toggle('hidden', state.articleMode !== 'reference');
    });
  });

  $('inpArticleFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const text = await file.text();
    $('inpReadyArticle').value = text;
    toast(`File artikel "${file.name}" dimuat (isi artikel tetap utuh).`, 'success');
  });

  /* =========================================================
     TITLE, META DESCRIPTION & ARTICLE GENERATORS
  ========================================================== */
  function getBaseInputPayload() {
    const brand = $('inpBrand').value.trim();
    return {
      templateId: state.selectedTemplateId,
      brand,
      domain: $('inpDomain').value.trim(),
      ampUrl: $('inpAmpUrl').value.trim(),
      ctaUrl: $('inpCtaUrl').value.trim(),
      keyword: $('inpKeyword').value.trim() || brand,
      secondaryKeywords: $('inpSecondaryKeywords').value.trim(),
      topic: $('inpTopic').value.trim() || (brand ? `Landing page resmi ${brand}` : ''),
      style: $('inpTitleStyle').value,
      titleStyle: $('inpTitleStyle').value,
      metaTitle: $('inpMetaTitle').value.trim(),
      metaDescription: $('inpMetaDescription').value.trim(),
      ctaText: $('inpCtaText').value.trim(),
      articleMode: state.articleMode === 'ready' && !$('inpReadyArticle').value.trim() ? 'ai' : state.articleMode,
      readyArticle: $('inpReadyArticle').value.trim(),
      brief: $('inpArticleBrief').value.trim(),
      referenceArticle: $('inpArticleReference').value.trim(),
      articleHtml: state.generatedArticleHtml || '',
      intro: state.generatedIntro || '',
      variationCount: Number($('selVariations').value || 1),
      logoUrl: $('inpLogoUrl').value.trim(),
      logoDataUri: state.logoDataUri,
      faviconUrl: $('inpFaviconUrl').value.trim(),
      faviconDataUri: state.faviconDataUri,
      heroImage: $('inpHeroImage').value.trim(),
      imageAlt: $('inpImageAlt').value.trim(),
      image1: $('inpImage1').value.trim(),
      image2: $('inpImage2').value.trim(),
      image3: $('inpImage3').value.trim(),
      customVars: collectCustomVars()
    };
  }

  $('btnGenTitles').addEventListener('click', async () => {
    const p = getBaseInputPayload();
    if (!p.brand) return toast('Masukkan BRAND NAME terlebih dahulu.', 'error');
    try {
      const data = await api('/api/content/titles', { method: 'POST', body: JSON.stringify(p) });
      renderTitleOptions(data.titles || []);
      toast(`5 variasi Title khusus ${getSelectedTemplate()?.shortName} berhasil dibuat!`, 'success');
    } catch (err) { toast(err.message, 'error'); }
  });

  function renderTitleOptions(titles) {
    const box = $('titlesList');
    box.innerHTML = titles.map(t => `
      <div class="option-item">
        <div class="option-item-text">
          <div><strong>${escHtml(t.label)}:</strong> ${escHtml(t.text)}</div>
          <div class="option-item-meta">${t.length} karakter · Profil: ${escHtml(t.templateProfile)}</div>
        </div>
        <button type="button" class="btn btn-sm btn-secondary js-use-title" data-val="${escHtml(t.text)}">Use Title</button>
      </div>
    `).join('');
    box.querySelectorAll('.js-use-title').forEach(btn => {
      btn.addEventListener('click', () => {
        $('inpMetaTitle').value = btn.dataset.val;
        box.querySelectorAll('.option-item').forEach(i => i.classList.remove('picked'));
        btn.closest('.option-item').classList.add('picked');
        toast('Title diterapkan.', 'success');
      });
    });
  }

  $('btnGenDescriptions').addEventListener('click', async () => {
    const p = getBaseInputPayload();
    if (!p.brand) return toast('Masukkan BRAND NAME terlebih dahulu.', 'error');
    try {
      const data = await api('/api/content/descriptions', { method: 'POST', body: JSON.stringify(p) });
      renderDescriptionOptions(data.descriptions || []);
      toast('5 variasi Meta Description natural berhasil dibuat!', 'success');
    } catch (err) { toast(err.message, 'error'); }
  });

  function renderDescriptionOptions(descs) {
    const box = $('descriptionsList');
    box.innerHTML = descs.map(d => `
      <div class="option-item">
        <div class="option-item-text">
          <div><strong>${escHtml(d.label)}:</strong> ${escHtml(d.text)}</div>
          <div class="option-item-meta">${d.length} karakter · Natural SEO</div>
        </div>
        <button type="button" class="btn btn-sm btn-secondary js-use-desc" data-val="${escHtml(d.text)}">Use Description</button>
      </div>
    `).join('');
    box.querySelectorAll('.js-use-desc').forEach(btn => {
      btn.addEventListener('click', () => {
        $('inpMetaDescription').value = btn.dataset.val;
        $('metaDescCounter').textContent = `${btn.dataset.val.length} karakter`;
        box.querySelectorAll('.option-item').forEach(i => i.classList.remove('picked'));
        btn.closest('.option-item').classList.add('picked');
        toast('Meta Description diterapkan.', 'success');
      });
    });
  }

  $('btnGenArticle').addEventListener('click', async () => {
    const p = getBaseInputPayload();
    if (!p.brand) return toast('Masukkan BRAND NAME terlebih dahulu.', 'error');
    // Explicit user click on [Generate Article] always generates variations unless they are in ready mode with text
    const mode = state.articleMode === 'ready' && $('inpReadyArticle').value.trim() ? 'ready' : state.articleMode;
    const btn = $('btnGenArticle');
    btn.disabled = true; btn.textContent = '⏳ Generating...';
    try {
      const data = await api('/api/content/articles', {
        method: 'POST',
        body: JSON.stringify({ ...p, articleMode: mode === 'ready' ? 'ready' : (mode || 'ai'), title: p.metaTitle })
      });
      renderArticleVariations(data.variations || []);
      toast(`${(data.variations || []).length} variasi artikel siap dipilih!`, 'success');
    } catch (err) { toast(err.message, 'error'); }
    finally { btn.disabled = false; btn.textContent = '✨ Generate Article'; }
  });

  function renderArticleVariations(variations) {
    const box = $('articleVariationsList');
    box.innerHTML = variations.map((v, idx) => `
      <div class="var-card" data-idx="${idx}">
        <div class="var-card-head">
          <strong>${escHtml(v.label)}</strong>
          <span class="mini-tag">${v.wordCount} kata</span>
        </div>
        <div class="muted small">${escHtml(v.angle)}</div>
        <div class="var-card-snippet">
          ${v.intro ? `<p><em>${escHtml(v.intro)}</em></p>` : ''}
          ${v.articleHtml}
        </div>
        <button type="button" class="btn btn-sm btn-primary js-use-article" data-idx="${idx}">✓ USE THIS ARTICLE</button>
      </div>
    `).join('');

    box.querySelectorAll('.js-use-article').forEach(btn => {
      btn.addEventListener('click', () => {
        const chosen = variations[Number(btn.dataset.idx)];
        state.generatedArticleHtml = chosen.articleHtml;
        state.generatedIntro = chosen.intro || '';
        $('activeArticleStatus').textContent = `✓ Dipakai: ${chosen.label} (${chosen.wordCount} kata)`;
        box.querySelectorAll('.var-card').forEach(c => c.classList.remove('picked'));
        btn.closest('.var-card').classList.add('picked');
        toast(`${chosen.label} dipilih untuk website.`, 'success');
      });
    });
  }

  /* =========================================================
     ONE CLICK GENERATION & ALL TEMPLATES GENERATION
  ========================================================== */
  $('btnGenerateWebsite').addEventListener('click', async () => {
    const p = getBaseInputPayload();
    if (!p.brand) {
      $('inpBrand').focus();
      return toast('Masukkan BRAND NAME terlebih dahulu (contoh: KUDawin777).', 'error');
    }
    const btn = $('btnGenerateWebsite');
    btn.disabled = true; btn.textContent = '⏳ GENERATING WEBSITE...';
    try {
      const result = await api('/api/generate', { method: 'POST', body: JSON.stringify(p) });
      state.lastResult = result;
      state.lastMultiSlugs = [];
      $('multiResultContainer').classList.add('hidden');
      renderGenerationResult(result);
      loadOutputs();
      toast(`Website ${result.outputSlug} berhasil dibuat!`, 'success');
      $('sec-result').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false; btn.textContent = '🚀 GENERATE WEBSITE';
    }
  });

  $('btnGenerateAllTemplates').addEventListener('click', async () => {
    const p = getBaseInputPayload();
    if (!p.brand) {
      $('inpBrand').focus();
      return toast('Masukkan BRAND NAME terlebih dahulu.', 'error');
    }
    const btn = $('btnGenerateAllTemplates');
    btn.disabled = true; btn.textContent = '⏳ GENERATING ALL TEMPLATES...';
    try {
      const data = await api('/api/generate/all-templates', { method: 'POST', body: JSON.stringify(p) });
      state.lastMultiSlugs = data.slugs || [];
      if (data.results && data.results.length > 0) {
        state.lastResult = data.results[0];
        renderGenerationResult(data.results[0]);
        renderMultiTemplateResults(data.results);
      }
      loadOutputs();
      toast(`Berhasil generate ${data.count} website untuk semua template aktif!`, 'success');
      $('sec-result').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false; btn.textContent = '⚡ GENERATE USING ALL TEMPLATES';
    }
  });

  function renderMultiTemplateResults(results) {
    const wrap = $('multiResultContainer');
    wrap.classList.remove('hidden');
    $('multiResultGrid').innerHTML = results.map((r, idx) => `
      <div class="multi-card">
        <div class="tpl-title-row">
          <strong>${escHtml(r.outputSlug)}</strong>
          <span class="mini-tag">${escHtml(r.templateId)}</span>
        </div>
        <div class="muted small">${escHtml(r.editableState.metaTitle)}</div>
        <div class="header-actions">
          <button type="button" class="btn btn-sm btn-primary js-multi-load" data-idx="${idx}">👁️ Preview &amp; Edit</button>
          <a href="${escHtml(r.zipUrl)}" class="btn btn-sm btn-secondary" download>📦 ZIP</a>
        </div>
      </div>
    `).join('');

    $('multiResultGrid').querySelectorAll('.js-multi-load').forEach(btn => {
      btn.addEventListener('click', () => {
        const chosen = results[Number(btn.dataset.idx)];
        state.lastResult = chosen;
        renderGenerationResult(chosen);
      });
    });
  }

  $('btnExportMultiZip').addEventListener('click', () => {
    downloadBatchZip(state.lastMultiSlugs, `${$('inpBrand').value.trim() || 'multi'}-all-templates`);
  });

  async function downloadBatchZip(slugs, filename) {
    if (!slugs || slugs.length === 0) return toast('Tidak ada output untuk diekspor.', 'error');
    try {
      const res = await fetch('/api/outputs/zip-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slugs, filename })
      });
      if (!res.ok) throw new Error('Gagal membuat arsip ZIP batch.');
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${filename}.zip`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast('Arsip ZIP batch berhasil diunduh!', 'success');
    } catch (err) { toast(err.message, 'error'); }
  }

  /* =========================================================
     RENDER GENERATION COMPLETE & USER CONTROL EDITOR
  ========================================================== */
  function renderGenerationResult(result) {
    $('sec-result').classList.remove('hidden');
    $('resultHeadline').textContent = `GENERATION COMPLETE — ${result.outputSlug}`;
    $('resultPathInfo').textContent = `Tersimpan di: ${result.outputDir}`;
    $('btnResultExportZip').href = result.zipUrl;

    // 8 summary status pills (Section 31)
    const pills = [
      { label: 'TITLE', val: '✓ Generated' },
      { label: 'DESCRIPTION', val: '✓ Generated' },
      { label: 'ARTICLE', val: '✓ Ready' },
      { label: 'FAQ', val: `✓ ${(result.editableState.faqItems || []).length} FAQ` },
      { label: 'SEO', val: '✓ Ready' },
      { label: 'DESIGN', val: `✓ ${result.templateId}` },
      { label: 'PREVIEW', val: '✓ Ready' },
      { label: 'EXPORT', val: '✓ Ready' }
    ];
    $('resultStatusPills').innerHTML = pills.map(p => `
      <div class="status-pill">
        <div class="status-pill-label">${escHtml(p.label)}</div>
        <div class="status-pill-val">${escHtml(p.val)}</div>
      </div>
    `).join('');

    // 12-item checklist (Section 28)
    $('resultChecklist').innerHTML = (result.checklist || []).map(item => `
      <div class="check-item ${item.done ? 'ok' : 'fail'}">
        <div class="check-title">${item.done ? '✅' : '⚠️'} ${escHtml(item.label)}</div>
        <div class="check-detail" title="${escHtml(item.detail)}">${escHtml(item.detail)}</div>
      </div>
    `).join('');

    // Populate User Control Editor (Section 29)
    const ed = result.editableState;
    $('editTitle').value = ed.metaTitle || '';
    $('editH1').value = ed.h1 || '';
    $('editDescription').value = ed.metaDescription || '';
    $('editIntro').value = ed.intro || '';
    $('editArticle').value = ed.articleHtml || '';
    $('editAmpUrl').value = ed.ampUrl || '';
    $('editCtaUrl').value = ed.ctaUrl || '';
    $('editCta').value = ed.ctaText || '';
    $('editHeroImage').value = ed.heroImage || '';
    $('editImageAlt').value = ed.imageAlt || '';
    renderFaqEditor(ed.faqItems || []);

    // Load live preview iframe (respects HTML vs AMP inline switcher)
    const activePreviewMode = document.querySelector('#inlineModeSwitcher .dev-btn.active')?.dataset.pmode || 'html';
    const targetPreviewUrl = activePreviewMode === 'amp' && result.ampPreviewUrl ? result.ampPreviewUrl : result.previewUrl;
    $('inlinePreviewFrame').src = `${targetPreviewUrl}?t=${Date.now()}`;

    // Also show generated title/description suggestions if user hadn't generated them yet
    if (result.suggestions) {
      if (!$('titlesList').children.length && result.suggestions.titles) {
        renderTitleOptions(result.suggestions.titles);
      }
      if (!$('descriptionsList').children.length && result.suggestions.descriptions) {
        renderDescriptionOptions(result.suggestions.descriptions);
      }
    }
  }

  function renderFaqEditor(faqItems) {
    const box = $('editFaqList');
    box.innerHTML = '';
    (faqItems || []).forEach((item, idx) => appendFaqRow(item.q, item.a, idx));
  }

  function appendFaqRow(q = '', a = '', idx = null) {
    const box = $('editFaqList');
    const num = idx !== null ? idx + 1 : box.children.length + 1;
    const row = document.createElement('div');
    row.className = 'faq-edit-row';
    row.innerHTML = `
      <div class="faq-edit-head">
        <strong>FAQ #${num}</strong>
        <button type="button" class="btn btn-sm btn-danger js-del-faq">Hapus</button>
      </div>
      <input type="text" class="js-faq-q" placeholder="Pertanyaan FAQ..." value="${escHtml(q)}">
      <textarea rows="2" class="js-faq-a" placeholder="Jawaban FAQ...">${escHtml(a)}</textarea>
    `;
    row.querySelector('.js-del-faq').addEventListener('click', () => row.remove());
    box.appendChild(row);
  }

  $('btnAddFaqRow').addEventListener('click', () => appendFaqRow());

  function collectEditedFaqs() {
    const items = [];
    document.querySelectorAll('#editFaqList .faq-edit-row').forEach(row => {
      const q = row.querySelector('.js-faq-q').value.trim();
      const a = row.querySelector('.js-faq-a').value.trim();
      if (q && a) items.push({ q, a });
    });
    return items;
  }

  $('btnUpdatePreview').addEventListener('click', async () => {
    if (!state.lastResult) return;
    const base = state.lastResult.editableState;
    const updatedPayload = {
      ...base,
      metaTitle: $('editTitle').value.trim(),
      ogTitle: $('editTitle').value.trim(),
      h1: $('editH1').value.trim(),
      metaDescription: $('editDescription').value.trim(),
      ogDescription: $('editDescription').value.trim(),
      intro: $('editIntro').value.trim(),
      articleHtml: $('editArticle').value,
      ampUrl: $('editAmpUrl').value.trim(),
      ctaUrl: $('editCtaUrl').value.trim(),
      ctaText: $('editCta').value.trim(),
      heroImage: $('editHeroImage').value.trim(),
      imageAlt: $('editImageAlt').value.trim(),
      faqItems: collectEditedFaqs()
    };
    const btn = $('btnUpdatePreview');
    btn.disabled = true; btn.textContent = '⏳ UPDATING...';
    try {
      const updated = await api('/api/generate/update-preview', { method: 'POST', body: JSON.stringify(updatedPayload) });
      state.lastResult = updated;
      renderGenerationResult(updated);
      toast('Preview & file output berhasil diperbarui!', 'success');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false; btn.textContent = '🔄 UPDATE PREVIEW';
    }
  });

  $('btnResultPreview').addEventListener('click', () => {
    if (!state.lastResult) return;
    openPreviewModal(
      `${state.lastResult.previewUrl}?t=${Date.now()}`,
      `Live Website Preview — ${state.lastResult.outputSlug}`,
      `${state.lastResult.templateName}`
    );
  });

  $('btnResultPreviewAmp').addEventListener('click', () => {
    if (!state.lastResult || !state.lastResult.ampPreviewUrl) return;
    openPreviewModal(
      `${state.lastResult.ampPreviewUrl}?t=${Date.now()}`,
      `AMP Page Preview — ${state.lastResult.outputSlug}/amp/`,
      `AMP URL: ${state.lastResult.resolvedAssets?.ampUrl || ''}`
    );
  });

  document.querySelectorAll('#inlineModeSwitcher .dev-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#inlineModeSwitcher .dev-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (!state.lastResult) return;
      const url = btn.dataset.pmode === 'amp' && state.lastResult.ampPreviewUrl
        ? state.lastResult.ampPreviewUrl
        : state.lastResult.previewUrl;
      $('inlinePreviewFrame').src = `${url}?t=${Date.now()}`;
    });
  });

  $('btnResultOpenFolder').addEventListener('click', async () => {
    if (!state.lastResult) return;
    try {
      const res = await api(`/api/outputs/${encodeURIComponent(state.lastResult.outputSlug)}/open-folder`, { method: 'POST' });
      toast(res.opened ? `Folder dibuka: ${res.path}` : `Lokasi folder: ${res.path}`, 'success');
    } catch (err) { toast(err.message, 'error'); }
  });

  $('btnResultGenerateAgain').addEventListener('click', () => {
    $('sec-template').scrollIntoView({ behavior: 'smooth' });
  });

  // Device switcher for inline preview
  bindDeviceSwitcher('inlineDeviceSwitcher', 'inlinePreviewStage');
  bindDeviceSwitcher('modalDeviceSwitcher', 'modalPreviewStage');

  function bindDeviceSwitcher(switcherId, stageId) {
    const sw = $(switcherId);
    const stage = $(stageId);
    sw.querySelectorAll('.dev-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        sw.querySelectorAll('.dev-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        stage.classList.remove('device-desktop', 'device-tablet', 'device-mobile');
        stage.classList.add('device-' + btn.dataset.device);
      });
    });
  }

  /* =========================================================
     PREVIEW MODAL
  ========================================================== */
  function openPreviewModal(url, title, subtitle) {
    $('previewModalTitle').textContent = title;
    $('previewModalSub').textContent = subtitle || '';
    $('previewOpenNewTab').href = url;
    $('modalPreviewFrame').src = url;
    $('previewModal').classList.remove('hidden');
  }

  $('btnClosePreviewModal').addEventListener('click', () => {
    $('previewModal').classList.add('hidden');
    $('modalPreviewFrame').src = 'about:blank';
  });

  /* =========================================================
     BULK CSV GENERATOR
  ========================================================== */
  function populateBulkTemplateSelect() {
    const sel = $('selBulkTemplate');
    const prev = sel.value;
    sel.innerHTML = `<option value="ALL">ALL ACTIVE TEMPLATES (Generate ke semua template aktif)</option>` +
      state.templates.filter(t => t.active && t.validation.valid).map(t =>
        `<option value="${escHtml(t.id)}">${escHtml(t.shortName)} — ${escHtml(t.name.split('—')[1]?.trim() || t.styleProfile)}</option>`
      ).join('');
    if (prev && [...sel.options].some(o => o.value === prev)) sel.value = prev;
  }

  $('btnLoadSampleCsv').addEventListener('click', () => {
    $('inpBulkCsv').value = [
      'brand,domain,amp_url,keyword,title,description,article,logo,hero_image',
      'KUDawin777,https://kudawin777.net/,https://kudawin777.pages.dev/,KUDawin777,,,,,',
      'NAGAWIN,https://nagawin.net/,https://nagawin.pages.dev/,NAGAWIN,,,,,',
      'ULTI288,https://ulti288.net/,https://ulti288.pages.dev/,ULTI288,,,,,'
    ].join('\n');
    toast('Contoh CSV (termasuk amp_url) dimuat.', 'success');
  });

  $('inpCsvFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    $('inpBulkCsv').value = await file.text();
    toast(`CSV "${file.name}" dimuat.`, 'success');
  });

  $('btnRunBulk').addEventListener('click', async () => {
    const csv = $('inpBulkCsv').value.trim();
    if (!csv) return toast('Masukkan atau upload data CSV terlebih dahulu.', 'error');
    const btn = $('btnRunBulk');
    btn.disabled = true; btn.textContent = '⏳ GENERATING BULK...';
    try {
      const data = await api('/api/generate/bulk', {
        method: 'POST',
        body: JSON.stringify({ csv, templateId: $('selBulkTemplate').value })
      });
      state.lastBulkSlugs = data.slugs || [];
      $('bulkResultPanel').classList.remove('hidden');
      $('bulkResultSummary').textContent = `BULK COMPLETE: ${data.generatedCount} website dibuat dari ${data.totalRows} baris CSV (${data.errorCount} error)`;
      $('bulkResultTbody').innerHTML = (data.generated || []).map((g, i) => `
        <tr>
          <td>${i + 1}</td>
          <td><strong>${escHtml(g.brand)}</strong></td>
          <td>${escHtml(g.domain)}</td>
          <td><span class="mini-tag">${escHtml(g.templateId)}</span></td>
          <td><code>${escHtml(g.outputSlug)}</code></td>
          <td>
            <button type="button" class="btn btn-sm btn-secondary js-bulk-preview" data-url="${escHtml(g.previewUrl)}" data-slug="${escHtml(g.outputSlug)}">👁️ HTML</button>
            ${g.ampPreviewUrl ? `<button type="button" class="btn btn-sm btn-secondary js-bulk-preview" data-url="${escHtml(g.ampPreviewUrl)}" data-slug="${escHtml(g.outputSlug)} (AMP)">⚡ AMP</button>` : ''}
            <a href="${escHtml(g.zipUrl)}" class="btn btn-sm btn-accent" download>📦 ZIP</a>
          </td>
        </tr>
      `).join('');

      $('bulkResultTbody').querySelectorAll('.js-bulk-preview').forEach(b => {
        b.addEventListener('click', () => openPreviewModal(`${b.dataset.url}?t=${Date.now()}`, `Preview ${b.dataset.slug}`, 'Bulk Generated Website'));
      });
      loadOutputs();
      toast(`Bulk Generation selesai: ${data.generatedCount} website berhasil dibuat!`, 'success');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false; btn.textContent = '🚀 GENERATE BULK';
    }
  });

  $('btnExportBulkZip').addEventListener('click', () => {
    downloadBatchZip(state.lastBulkSlugs, 'lp-bulk-websites');
  });

  /* =========================================================
     TEMPLATE MANAGER (CRUD + VALIDATE + IMPORT + EXPORT)
  ========================================================== */
  function renderTemplateManager() {
    const list = $('managerTemplateList');
    list.innerHTML = state.templates.map(tpl => {
      const val = tpl.validation || { valid: false, score: 0 };
      return `
        <div class="manager-row">
          <div class="manager-info">
            <div class="manager-title">
              <span>${escHtml(tpl.name)}</span>
              <span class="mini-tag">${tpl.isMaster ? '🔒 MASTER' : 'CUSTOM'}</span>
              <span class="tpl-status-dot ${val.valid ? 'active' : 'invalid'}">${val.valid ? `✓ VALID (${val.score}%)` : `✕ ERROR (${val.score}%)`}</span>
            </div>
            <div class="muted small mt-10">${escHtml(tpl.description)} · <code>${escHtml(tpl.id)}</code> · ${(tpl.variables || []).length} variables · ${formatBytes(tpl.sizeBytes)}</div>
          </div>
          <div class="manager-actions">
            <button type="button" class="btn btn-sm btn-secondary js-mgr-preview" data-id="${escHtml(tpl.id)}">👁️ Preview</button>
            <button type="button" class="btn btn-sm btn-primary js-mgr-edit" data-id="${escHtml(tpl.id)}">✏️ Edit</button>
            <button type="button" class="btn btn-sm btn-secondary js-mgr-validate" data-id="${escHtml(tpl.id)}">✅ Validate</button>
            <button type="button" class="btn btn-sm btn-secondary js-mgr-dup" data-id="${escHtml(tpl.id)}">📄 Duplicate</button>
            <button type="button" class="btn btn-sm btn-ghost js-mgr-rename" data-id="${escHtml(tpl.id)}">🏷️ Rename</button>
            <a href="/api/templates/${encodeURIComponent(tpl.id)}/export" class="btn btn-sm btn-accent" download>📦 Export</a>
            <button type="button" class="btn btn-sm btn-danger js-mgr-del" data-id="${escHtml(tpl.id)}" data-master="${tpl.isMaster ? '1' : '0'}">🗑️ Delete</button>
          </div>
        </div>
      `;
    }).join('');

    list.querySelectorAll('.js-mgr-preview').forEach(b => b.addEventListener('click', () => {
      const tpl = state.templates.find(t => t.id === b.dataset.id);
      openPreviewModal(`/preview/template/${encodeURIComponent(b.dataset.id)}`, `Preview ${tpl?.name || b.dataset.id}`, 'Template Manager Live Preview');
    }));

    list.querySelectorAll('.js-mgr-edit').forEach(b => b.addEventListener('click', () => openTemplateEditor(b.dataset.id)));

    list.querySelectorAll('.js-mgr-validate').forEach(b => b.addEventListener('click', async () => {
      try {
        const res = await api(`/api/templates/${encodeURIComponent(b.dataset.id)}/validate`, { method: 'POST' });
        const v = res.validation;
        toast(`${b.dataset.id}: ${v.valid ? 'LOLOS VALIDASI' : 'GAGAL VALIDASI'} (${v.score}%)`, v.valid ? 'success' : 'error');
        await openTemplateEditor(b.dataset.id);
        renderValidationBox(v);
      } catch (err) { toast(err.message, 'error'); }
    }));

    list.querySelectorAll('.js-mgr-dup').forEach(b => b.addEventListener('click', async () => {
      try {
        const res = await api(`/api/templates/${encodeURIComponent(b.dataset.id)}/duplicate`, { method: 'POST', body: '{}' });
        toast(`Berhasil duplicate menjadi ${res.template.name}!`, 'success');
        loadTemplates();
      } catch (err) { toast(err.message, 'error'); }
    }));

    list.querySelectorAll('.js-mgr-rename').forEach(b => b.addEventListener('click', async () => {
      const tpl = state.templates.find(t => t.id === b.dataset.id);
      const nextName = window.prompt('Masukkan nama template baru:', tpl?.name || b.dataset.id);
      if (!nextName || !nextName.trim()) return;
      try {
        await api(`/api/templates/${encodeURIComponent(b.dataset.id)}/rename`, {
          method: 'POST',
          body: JSON.stringify({ name: nextName.trim() })
        });
        toast('Nama template diperbarui.', 'success');
        loadTemplates();
      } catch (err) { toast(err.message, 'error'); }
    }));

    list.querySelectorAll('.js-mgr-del').forEach(b => b.addEventListener('click', async () => {
      const id = b.dataset.id;
      const isMaster = b.dataset.master === '1';
      if (isMaster) {
        const ok1 = window.confirm(`PERINGATAN: "${id}" adalah TEMPLATE MASTER! Apakah Anda yakin ingin menghapusnya?`);
        if (!ok1) return;
        const typed = window.prompt(`Ketik "${id}" untuk konfirmasi penghapusan Template Master:`);
        if (typed !== id) return toast('Penghapusan Template Master dibatalkan.', 'info');
      } else {
        if (!window.confirm(`Hapus template "${id}"?`)) return;
      }
      try {
        await api(`/api/templates/${encodeURIComponent(id)}?confirmMaster=${isMaster ? 'true' : 'false'}`, { method: 'DELETE' });
        toast(`Template ${id} dihapus.`, 'success');
        if (state.editingTemplateId === id) $('templateEditorCard').classList.add('hidden');
        loadTemplates();
      } catch (err) { toast(err.message, 'error'); }
    }));
  }

  async function openTemplateEditor(id) {
    try {
      const data = await api(`/api/templates/${encodeURIComponent(id)}`);
      const tpl = data.template;
      state.editingTemplateId = tpl.id;
      $('templateEditorCard').classList.remove('hidden');
      $('tplEditorTitle').textContent = `Edit Template — ${tpl.name} (${tpl.id})`;
      $('tplEditName').value = tpl.name;
      $('tplEditDesc').value = tpl.description;
      $('tplEditFaqStyle').value = tpl.faqStyle || 'lx-accordion';
      $('tplCodeHtml').value = tpl.html || '';
      $('tplCodeCss').value = tpl.css || '';
      $('tplCodeJs').value = tpl.js || '';

      const vars = tpl.variableDetails || [];
      $('tplEditorVarCount').textContent = `${vars.length} placeholder terdeteksi`;
      $('tplEditorVarsChips').innerHTML = vars.map(v =>
        `<span class="var-chip clickable ${v.custom ? 'custom' : ''}" data-token="{{${escHtml(v.name)}}}" title="Klik untuk copy">{{${escHtml(v.name)}}}</span>`
      ).join('');
      $('tplEditorVarsChips').querySelectorAll('.var-chip').forEach(chip => {
        chip.addEventListener('click', () => {
          navigator.clipboard?.writeText(chip.dataset.token);
          toast(`Disalin: ${chip.dataset.token}`, 'info');
        });
      });

      renderValidationBox(tpl.validation);
      $('templateEditorCard').scrollIntoView({ behavior: 'smooth' });
    } catch (err) { toast(err.message, 'error'); }
  }

  function renderValidationBox(v) {
    const box = $('tplValidationBox');
    if (!v) return box.classList.add('hidden');
    box.classList.remove('hidden');
    box.innerHTML = `
      <div class="gen-subblock-head">
        <strong>${v.valid ? '✅ TEMPLATE QUALITY CHECK: PASSED' : '❌ TEMPLATE QUALITY CHECK: FAILED'} (${v.score}%)</strong>
        <span class="muted small">${v.errors.length} error · ${v.warnings.length} warning</span>
      </div>
      <div class="checklist-grid mt-10">
        ${(v.checks || []).map(c => `
          <div class="check-item ${c.passed ? 'ok' : 'fail'}">
            <div class="check-title">${c.passed ? '✓' : '✕'} ${escHtml(c.label)}</div>
            <div class="check-detail">${escHtml(c.detail)}</div>
          </div>
        `).join('')}
      </div>
    `;
  }

  document.querySelectorAll('#tplCodeTabs .mode-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('#tplCodeTabs .mode-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const code = tab.dataset.code;
      $('tplCodeHtml').classList.toggle('hidden', code !== 'html');
      $('tplCodeCss').classList.toggle('hidden', code !== 'css');
      $('tplCodeJs').classList.toggle('hidden', code !== 'js');
    });
  });

  $('btnTplSave').addEventListener('click', async () => {
    if (!state.editingTemplateId) return;
    try {
      const res = await api(`/api/templates/${encodeURIComponent(state.editingTemplateId)}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: $('tplEditName').value.trim(),
          description: $('tplEditDesc').value.trim(),
          faqStyle: $('tplEditFaqStyle').value,
          html: $('tplCodeHtml').value,
          css: $('tplCodeCss').value,
          js: $('tplCodeJs').value
        })
      });
      renderValidationBox(res.template.validation);
      toast('Template berhasil disimpan!', 'success');
      loadTemplates();
    } catch (err) { toast(err.message, 'error'); }
  });

  $('btnTplValidate').addEventListener('click', async () => {
    if (!state.editingTemplateId) return;
    try {
      const res = await api(`/api/templates/${encodeURIComponent(state.editingTemplateId)}/validate`, { method: 'POST' });
      renderValidationBox(res.validation);
      toast(res.validation.valid ? 'Template LOLOS semua quality check!' : 'Template memiliki error validasi.', res.validation.valid ? 'success' : 'error');
    } catch (err) { toast(err.message, 'error'); }
  });

  $('btnTplCloseEditor').addEventListener('click', () => {
    $('templateEditorCard').classList.add('hidden');
    state.editingTemplateId = null;
  });

  /* =========================================================
     IMPORT TEMPLATE MODAL
  ========================================================== */
  $('btnOpenImportModal').addEventListener('click', () => $('importModal').classList.remove('hidden'));
  $('btnCloseImportModal').addEventListener('click', () => $('importModal').classList.add('hidden'));
  $('btnCancelImport').addEventListener('click', () => $('importModal').classList.add('hidden'));

  $('impHtmlFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    $('impHtml').value = await file.text();
    if (!$('impName').value.trim()) {
      $('impName').value = file.name.replace(/\.(html|htm)$/i, '');
    }
  });

  $('btnSubmitImport').addEventListener('click', async () => {
    const html = $('impHtml').value.trim();
    if (!html) return toast('Masukkan kode HTML template terlebih dahulu.', 'error');
    try {
      const res = await api('/api/templates/import', {
        method: 'POST',
        body: JSON.stringify({
          name: $('impName').value.trim(),
          description: $('impDesc').value.trim(),
          faqStyle: $('impFaqStyle').value,
          html,
          css: $('impCss').value,
          js: $('impJs').value
        })
      });
      $('importModal').classList.add('hidden');
      $('impHtml').value = ''; $('impCss').value = ''; $('impJs').value = ''; $('impName').value = ''; $('impDesc').value = '';
      toast(`Template "${res.template.name}" berhasil diimport! (${res.template.variables.length} placeholder terdeteksi)`, 'success');
      await loadTemplates();
      openTemplateEditor(res.template.id);
    } catch (err) { toast(err.message, 'error'); }
  });

  /* =========================================================
     OUTPUTS LIBRARY
  ========================================================== */
  async function loadOutputs() {
    try {
      const data = await api('/api/outputs');
      state.outputs = data.outputs || [];
      $('navOutputCount').textContent = state.outputs.length;
      if (data.outputRoot) {
        $('outputRootLabel').textContent = `Lokasi folder output: ${data.outputRoot}`;
      }
      const tbody = $('outputsTbody');
      if (state.outputs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="muted">Belum ada website yang digenerate.</td></tr>';
        return;
      }
      tbody.innerHTML = state.outputs.map(o => `
        <tr>
          <td><strong><code>${escHtml(o.slug)}</code></strong></td>
          <td>${escHtml(o.templateName)}</td>
          <td>${formatBytes(o.sizeBytes)}</td>
          <td>${new Date(o.generatedAt).toLocaleString('id-ID')}</td>
          <td>
            <button type="button" class="btn btn-sm btn-secondary js-out-preview" data-url="${escHtml(o.previewUrl)}" data-slug="${escHtml(o.slug)}">👁️ HTML</button>
            ${o.ampPreviewUrl ? `<button type="button" class="btn btn-sm btn-secondary js-out-preview" data-url="${escHtml(o.ampPreviewUrl)}" data-slug="${escHtml(o.slug)} (AMP)">⚡ AMP</button>` : ''}
            <button type="button" class="btn btn-sm btn-ghost js-out-folder" data-slug="${escHtml(o.slug)}">📂 Folder</button>
            <a href="${escHtml(o.zipUrl)}" class="btn btn-sm btn-accent" download>📦 ZIP</a>
          </td>
        </tr>
      `).join('');

      tbody.querySelectorAll('.js-out-preview').forEach(b => b.addEventListener('click', () => {
        openPreviewModal(`${b.dataset.url}?t=${Date.now()}`, `Preview ${b.dataset.slug}`, 'Generated Output Website');
      }));
      tbody.querySelectorAll('.js-out-folder').forEach(b => b.addEventListener('click', async () => {
        const res = await api(`/api/outputs/${encodeURIComponent(b.dataset.slug)}/open-folder`, { method: 'POST' });
        toast(res.opened ? `Folder dibuka: ${res.path}` : `Path: ${res.path}`, 'success');
      }));
    } catch (err) { toast(err.message, 'error'); }
  }

  $('btnRefreshOutputs').addEventListener('click', loadOutputs);

  /* =========================================================
     SETTINGS
  ========================================================== */
  async function loadSettings() {
    try {
      const s = await api('/api/settings');
      $('setProvider').value = s.provider || 'local';
      $('setModel').value = s.model || '';
      $('setApiKey').value = s.apiKey || '';
      $('setBaseUrl').value = s.baseUrl || '';
    } catch {}
  }

  $('btnSaveSettings').addEventListener('click', async () => {
    try {
      await api('/api/settings', {
        method: 'POST',
        body: JSON.stringify({
          provider: $('setProvider').value,
          model: $('setModel').value.trim(),
          apiKey: $('setApiKey').value.trim(),
          baseUrl: $('setBaseUrl').value.trim()
        })
      });
      toast('Pengaturan AI Engine berhasil disimpan!', 'success');
    } catch (err) { toast(err.message, 'error'); }
  });

  /* =========================================================
     INIT
  ========================================================== */
  loadTemplates();
  loadOutputs();
})();
