// Turns extracted document text into suggested notes and flashcards.
// Pure heuristics (no AI, no network): glossary lines, "X is …" sentences,
// and short definition slides. Everything is a draft the user reviews.

const BULLET = /^\s*(?:[•●○◦▪▫■□‣⁃∙·*–—-]|\(?\d{1,2}[.)]|\(?[a-z][.)])\s+/i;
const SKIP_FRONTS = new Set([
  'note', 'notes', 'example', 'examples', 'e.g', 'eg', 'figure', 'fig', 'source', 'sources', 'answer', 'question',
  'tip', 'step', 'date', 'page', 'slide', 'chapter', 'lesson', 'objective', 'objectives', 'summary', 'reference',
  'references', 'remember', 'important', 'name', 'section', 'time', 'instructor', 'given', 'required', 'solution',
  'activity', 'exercise', 'quiz', 'table', 'module', 'week', 'topic', 'outline', 'agenda', 'warning', 'caution',
]);

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const words = (s) => s.trim().split(/\s+/).length;
const tidy = (s) =>
  s
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();

/** Strip bullets and merge wrapped lines (a line that continues in lowercase). */
export function cleanLines(lines) {
  const out = [];
  for (const raw of lines) {
    const line = tidy(raw.replace(BULLET, ''));
    if (!line || /^\d+$/.test(line)) continue; // drop page numbers
    const prev = out[out.length - 1];
    const startsNewBullet = BULLET.test(raw);
    if (prev && !startsNewBullet && /^[a-z(]/.test(line) && !/[.!?:]$/.test(prev)) {
      out[out.length - 1] = `${prev} ${line}`;
    } else {
      out.push(line);
    }
  }
  return out;
}

function goodFront(front) {
  const f = front.trim();
  if (f.length < 2 || f.length > 60 || words(f) > 8) return false;
  if (!/[a-z]/i.test(f)) return false;
  if (SKIP_FRONTS.has(f.toLowerCase().replace(/[^a-z. ]/g, '').trim())) return false;
  if (/^(the|a|an|this|that|these|it|they|we|you|i)\b/i.test(f) && words(f) < 3) return false;
  return true;
}

// "Term: definition", "Term – definition", "Term — definition", "Term - definition", "Term → definition"
const GLOSSARY = /^(.{2,60}?)\s*(?::|–|—|\s-\s|=>|→)\s+(.{12,})$/;
// "Term is/are/refers to/means … "
const DEFINES = /^(?:(?:A|An|The)\s+)?([\w'’()/+\- ]{2,55}?)\s+(is defined as|are defined as|refers to|refer to|is called|means|is|are|describes|represents)\s+(.{12,})$/;

function fromGlossary(line) {
  const m = line.match(GLOSSARY);
  if (!m) return null;
  const [, front, back] = m;
  if (!goodFront(front) || /\d{1,2}:\d{2}/.test(front)) return null;
  return { front: tidy(front), back: cap(tidy(back)) };
}

function fromSentence(sentence) {
  const m = sentence.match(DEFINES);
  if (!m) return null;
  const [whole, rawFront, verb, rest] = m;
  const hadArticle = /^(A|An|The)\s/.test(whole);
  if (!hadArticle && !/^[A-Z]/.test(rawFront)) return null; // sentence must start the definition
  const front = cap(rawFront);
  if (!goodFront(front) || words(front) > 6) return null;
  // skip vague subjects ("This is…", "It is…") and non-definitional "is" (e.g. "X is shown in Fig. 2")
  if (/^(shown|given|used|found|seen|listed|discussed|illustrated)\b/i.test(rest)) return null;
  let back = rest;
  if (/^(is|are)$/i.test(verb) && !/^(a|an|the|one|any|how|when|where|what|used|defined|known|measured|calculated|equal|expressed)\b/i.test(rest))
    return null; // "X is important…" isn't a definition
  back = cap(tidy(back)).replace(/[.;]\s*$/, '');
  return { front: tidy(front), back: `${back}.` };
}

const sentencesOf = (text) =>
  text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20 && s.length < 400);

/**
 * sections: [{ title, lines[] }]
 * returns { cards: [{ front, back, source }], notes: [{ title, content, source }] }
 */
export function generateDrafts(sections, { docTitle = 'Imported notes', maxCards = 40, maxNotes = 12 } = {}) {
  const cards = [];
  const seen = new Set();
  const push = (card, source) => {
    if (!card) return;
    const key = card.front.toLowerCase();
    if (seen.has(key) || card.back.length < 10) return;
    seen.add(key);
    cards.push({ ...card, back: card.back.length > 320 ? `${card.back.slice(0, 317)}…` : card.back, source });
  };

  const cleaned = sections.map((s, i) => {
    const lines = cleanLines(s.lines);
    const title = tidy(s.title || lines[0] || `${docTitle} · part ${i + 1}`);
    const body = lines[0] === title ? lines.slice(1) : lines;
    return { title, body, label: s.label ?? `Part ${i + 1}` };
  });

  for (const s of cleaned) {
    for (const line of s.body) push(fromGlossary(line), s.label);
    for (const sent of sentencesOf(s.body.join(' '))) push(fromSentence(sent), s.label);
    // short "definition slide": title + one short body paragraph
    if (s.body.length === 1 && s.body[0].length >= 20 && s.body[0].length <= 220 && goodFront(s.title) && words(s.title) <= 6) {
      push({ front: s.title, back: cap(s.body[0]) }, s.label);
    }
  }

  // notes: one per section with real content, merged into groups if there are too many
  const meaty = cleaned.filter((s) => s.body.join(' ').length >= 40);
  const groupSize = Math.max(1, Math.ceil(meaty.length / maxNotes));
  const notes = [];
  for (let i = 0; i < meaty.length; i += groupSize) {
    const group = meaty.slice(i, i + groupSize);
    const title = group.length === 1 ? group[0].title : `${group[0].title} (+${group.length - 1} more)`;
    const content = group
      .map((s) => [group.length > 1 ? `## ${s.title}` : null, ...s.body.map((l) => `• ${l}`)].filter(Boolean).join('\n'))
      .join('\n\n')
      .slice(0, 6000);
    notes.push({ title: title.slice(0, 90), content, source: group.map((s) => s.label).join(', ') });
  }

  return { cards: cards.slice(0, maxCards), notes };
}
