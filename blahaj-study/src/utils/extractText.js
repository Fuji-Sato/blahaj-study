// In-browser text extraction. Heavy libraries are loaded lazily, only when a file is imported.
//   PDF  → pdf.js (worker created from a bundled blob, so no CDN is needed)
//   PPTX → unzip + read slide XML (<a:t> runs, title placeholders)
//   DOCX → unzip + read word/document.xml (headings start new sections)
//   TXT / MD → split on markdown headings
//   Images → not read (no 10 MB OCR download); the UI offers paste-text instead
//
// Result: { kind, sections: [{ title, lines[], label }], pages, chars, scannedLikely }

const ext = (name) => name.toLowerCase().split('.').pop();

export const ACCEPTED_FILES = '.pdf,.pptx,.docx,.txt,.md';

export function fileKind(file) {
  const e = ext(file.name);
  if (e === 'pdf' || file.type === 'application/pdf') return 'pdf';
  if (e === 'pptx') return 'pptx';
  if (e === 'docx') return 'docx';
  if (e === 'txt' || e === 'md' || file.type.startsWith('text/')) return 'text';
  if (file.type.startsWith('image/')) return 'image';
  if (e === 'ppt' || e === 'doc') return 'legacy';
  return 'unknown';
}

// ---------- PDF ----------
let pdfjsPromise = null;
async function loadPdfjs() {
  pdfjsPromise ??= (async () => {
    const pdfjs = await import('pdfjs-dist/build/pdf.min.mjs');
    const workerCode = (await import('pdfjs-dist/build/pdf.worker.min.mjs?raw')).default;
    const blobUrl = URL.createObjectURL(new Blob([workerCode], { type: 'text/javascript' }));
    pdfjs.GlobalWorkerOptions.workerSrc = blobUrl;
    return pdfjs;
  })();
  return pdfjsPromise;
}

async function extractPdf(file, onProgress) {
  const pdfjs = await loadPdfjs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const sections = [];
  for (let p = 1; p <= doc.numPages; p++) {
    onProgress?.(`Reading page ${p} of ${doc.numPages}…`);
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const lines = [];
    let current = '';
    let lastY = null;
    for (const item of content.items) {
      if (!('str' in item)) continue;
      const y = item.transform[5];
      if (lastY !== null && Math.abs(y - lastY) > Math.max(2, (item.height || 10) * 0.6) && current.trim()) {
        lines.push(current.trim());
        current = '';
      }
      current += item.str;
      if (item.hasEOL) {
        if (current.trim()) lines.push(current.trim());
        current = '';
      }
      lastY = y;
    }
    if (current.trim()) lines.push(current.trim());
    sections.push({ title: '', lines, label: `p.${p}` });
  }
  return { kind: 'pdf', sections, pages: doc.numPages };
}

// ---------- Office (zip + XML) ----------
async function unzip(file) {
  const { unzipSync } = await import('fflate');
  return unzipSync(new Uint8Array(await file.arrayBuffer()));
}
const xml = (bytes) => new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'application/xml');
const byLocal = (node, name) => Array.from(node.getElementsByTagNameNS('*', name));
const paraText = (p, runName) => byLocal(p, runName).map((t) => t.textContent).join('').trim();

async function extractPptx(file, onProgress) {
  const files = await unzip(file);
  const slideNames = Object.keys(files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/(\d+)\.xml$/)[1]) - Number(b.match(/(\d+)\.xml$/)[1]));
  const sections = slideNames.map((name, i) => {
    onProgress?.(`Reading slide ${i + 1} of ${slideNames.length}…`);
    const doc = xml(files[name]);
    let title = '';
    const lines = [];
    for (const sp of byLocal(doc, 'sp')) {
      const ph = byLocal(sp, 'ph')[0];
      const isTitle = ph && /title|ctrTitle/i.test(ph.getAttribute('type') || '');
      const paras = byLocal(sp, 'p').map((p) => paraText(p, 't')).filter(Boolean);
      if (isTitle && !title) title = paras.join(' ');
      else lines.push(...paras);
    }
    // tables
    for (const tc of byLocal(doc, 'tc')) {
      const t = byLocal(tc, 'p').map((p) => paraText(p, 't')).filter(Boolean).join(' ');
      if (t && !lines.includes(t)) lines.push(t);
    }
    return { title, lines, label: `slide ${i + 1}` };
  });
  return { kind: 'pptx', sections, pages: slideNames.length };
}

async function extractDocx(file, onProgress) {
  onProgress?.('Reading document…');
  const files = await unzip(file);
  const doc = xml(files['word/document.xml']);
  const sections = [];
  let cur = { title: '', lines: [], label: 'section 1' };
  for (const p of byLocal(doc, 'p')) {
    const text = paraText(p, 't');
    if (!text) continue;
    const style = byLocal(p, 'pStyle')[0]?.getAttributeNS('*', 'val') ?? byLocal(p, 'pStyle')[0]?.getAttribute('w:val') ?? '';
    if (/heading|title/i.test(style)) {
      if (cur.title || cur.lines.length) sections.push(cur);
      cur = { title: text, lines: [], label: `section ${sections.length + 1}` };
    } else {
      const isList = byLocal(p, 'numPr').length > 0;
      cur.lines.push(isList ? `• ${text}` : text);
    }
  }
  if (cur.title || cur.lines.length) sections.push(cur);
  return { kind: 'docx', sections, pages: sections.length };
}

// ---------- plain text ----------
export function sectionsFromText(text) {
  const sections = [];
  let cur = { title: '', lines: [], label: 'part 1' };
  for (const raw of text.split(/\r?\n/)) {
    const h = raw.match(/^\s{0,3}#{1,4}\s+(.+)/);
    if (h) {
      if (cur.title || cur.lines.length) sections.push(cur);
      cur = { title: h[1].trim(), lines: [], label: `part ${sections.length + 1}` };
    } else if (raw.trim()) {
      cur.lines.push(raw);
    }
  }
  if (cur.title || cur.lines.length) sections.push(cur);
  return sections;
}

/** Main entry: file → sections. Throws with a friendly message on unsupported files. */
export async function extractFromFile(file, onProgress) {
  const kind = fileKind(file);
  let result;
  if (kind === 'pdf') result = await extractPdf(file, onProgress);
  else if (kind === 'pptx') result = await extractPptx(file, onProgress);
  else if (kind === 'docx') result = await extractDocx(file, onProgress);
  else if (kind === 'text') result = { kind, sections: sectionsFromText(await file.text()), pages: 1 };
  else if (kind === 'image')
    throw new Error('Pictures can’t be read here~ copy the text (most phones can copy text from photos) and use “Paste text” ♡');
  else if (kind === 'legacy')
    throw new Error('Old .ppt/.doc files can’t be read here. Save as .pptx / .docx or PDF and try again~');
  else throw new Error('That file type isn’t supported yet. Try PDF, PPTX, DOCX, TXT or a picture~');

  const chars = result.sections.reduce((n, s) => n + s.title.length + s.lines.join('').length, 0);
  // very little text per page → probably a scanned/image-only file
  const scannedLikely = (kind === 'pdf' || kind === 'pptx') && chars < Math.max(80, result.pages * 40);
  return { ...result, chars, scannedLikely };
}
