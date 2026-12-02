/**
 * RFC-4180 compliant CSV parser (handles quoted fields, escaped quotes, CRLF/LF, UTF-8 BOM)
 */
function parseCsv(csvText) {
  const text = String(csvText || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field.trim());
        if (row.some(cell => cell.length > 0)) rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field.trim());
        if (row.some(cell => cell.length > 0)) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some(cell => cell.length > 0)) rows.push(row);
  }

  if (rows.length < 2) return [];
  const headers = rows[0].map(h => h.toLowerCase().replace(/\s+/g, '_'));
  const records = [];
  for (let r = 1; r < rows.length; r++) {
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = rows[r][c] !== undefined ? rows[r][c] : '';
    }
    if (obj.brand || obj.domain) {
      records.push({
        brand: obj.brand || '',
        domain: obj.domain || '',
        keyword: obj.keyword || obj.brand || '',
        topic: obj.topic || '',
        title: obj.title || obj.meta_title || '',
        description: obj.description || obj.meta_description || '',
        article: obj.article || '',
        logo: obj.logo || obj.logo_url || '',
        favicon: obj.favicon || obj.favicon_url || '',
        hero_image: obj.hero_image || obj.hero || '',
        image_1: obj.image_1 || '',
        image_2: obj.image_2 || '',
        image_3: obj.image_3 || '',
        amp_url: obj.amp_url || obj.amp || '',
        cta_url: obj.cta_url || obj.amp_url || obj.amp || ''
      });
    }
  }
  return records;
}

module.exports = { parseCsv };
