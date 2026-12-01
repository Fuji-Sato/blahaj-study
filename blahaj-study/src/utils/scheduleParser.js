// Turns pasted schedule text (e.g. copied from a student portal) into draft class blocks.
// Handles common formats such as:
//   "ECE201  MWF  7:30-9:00 AM  Rm 402"
//   "CPE009C   TTh   1:00 PM - 2:30 PM"
//   "Mon 0730-0900 Physics"
// Every draft is editable before saving.

const DAY_TOKENS = [
  ['wednesday', 3], ['thursday', 4], ['saturday', 6], ['tuesday', 2], ['monday', 1], ['friday', 5], ['sunday', 0],
  ['thurs', 4], ['tues', 2], ['thur', 4],
  ['sun', 0], ['mon', 1], ['tue', 2], ['wed', 3], ['thu', 4], ['fri', 5], ['sat', 6],
  ['th', 4], ['tu', 2], ['sa', 6], ['su', 0],
  ['m', 1], ['t', 2], ['w', 3], ['r', 4], ['f', 5], ['s', 6], ['h', 4],
];

/** "MWF" → [1,3,5]; "TTh" → [2,4]; "Sat" → [6]; anything else → null. */
export function parseDays(token) {
  const t = token.toLowerCase().replace(/[^a-z]/g, '');
  if (!t || t.length > 12) return null;
  const days = [];
  let i = 0;
  while (i < t.length) {
    const hit = DAY_TOKENS.find(([code]) => t.startsWith(code, i));
    if (!hit) return null;
    days.push(hit[1]);
    i += hit[0].length;
  }
  // a lone "s"/"h"/"r" is too ambiguous unless it's the whole (short) token
  if (t.length === 1 && !'mtwfs'.includes(t)) return null;
  return [...new Set(days)];
}

const MER = '(a\\.?m\\.?|p\\.?m\\.?|a|p)?';
const TIME_RANGE = new RegExp(
  `(\\d{1,2})(?:[:.](\\d{2})|(\\d{2}))?\\s*${MER}\\s*(?:-|–|—|to|~)\\s*(\\d{1,2})(?:[:.](\\d{2})|(\\d{2}))?\\s*${MER}`,
  'i',
);

const pad = (n) => String(n).padStart(2, '0');

function to24(h, m, mer) {
  if (mer) {
    const pm = mer.toLowerCase().startsWith('p');
    if (h === 12) h = pm ? 12 : 0;
    else if (pm) h += 12;
  }
  return { h, m };
}

/** Finds a time range in a line → { start: 'HH:MM', end: 'HH:MM', match } or null. */
export function parseTimeRange(line) {
  const m = line.match(TIME_RANGE);
  if (!m) return null;
  const [, h1s, m1a, m1b, mer1, h2s, m2a, m2b, mer2] = m;
  const min1 = m1a ?? m1b;
  const min2 = m2a ?? m2b;
  // require minutes or an am/pm marker so "201-2" isn't read as a time
  if (!min1 && !min2 && !mer1 && !mer2) return null;
  let h1 = Number(h1s);
  let h2 = Number(h2s);
  const mm1 = Number(min1 ?? 0);
  const mm2 = Number(min2 ?? 0);
  if (h1 > 23 || h2 > 23 || mm1 > 59 || mm2 > 59) return null;

  let s;
  let e;
  if (mer1 || mer2) {
    e = to24(h2, mm2, mer2 ?? mer1);
    // "11:00-1:00 PM": start keeps the end's meridiem only if that keeps start < end
    let startMer = mer1 ?? mer2;
    if (!mer1 && mer2 && h1 <= 12 && h1 > h2 && h2 !== 12) startMer = 'am';
    s = to24(h1, mm1, startMer);
  } else {
    s = { h: h1, m: mm1 };
    e = { h: h2, m: mm2 };
    // no markers: 1:00–6:59 are almost always afternoon classes
    if (s.h >= 1 && s.h < 7) s.h += 12;
    if (e.h >= 1 && e.h < 8 && e.h + 12 > s.h) e.h += 12;
  }
  const start = s.h * 60 + s.m;
  const end = e.h * 60 + e.m;
  if (end <= start || end - start > 6 * 60) return null;
  return { start: `${pad(s.h)}:${pad(s.m)}`, end: `${pad(e.h)}:${pad(e.m)}`, match: m[0] };
}

const ROOM = /\b(?:rm\.?|room|bldg\.?|lab)\s*[\w-]+/i;

/** OCR text → [{ subject, days[], start, end, room, needsReview }] */
export function parseScheduleText(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/[|_]+/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const drafts = [];
  let lastLabel = '';
  for (const line of lines) {
    const tr = parseTimeRange(line);
    if (!tr) {
      // remember a plausible subject line for the next time-only line (table layouts)
      if (/[a-z]{3,}/i.test(line) && line.length <= 60) lastLabel = line;
      continue;
    }
    let rest = line.replace(tr.match, ' ');
    const roomMatch = rest.match(ROOM);
    const room = roomMatch ? roomMatch[0].trim() : '';
    if (roomMatch) rest = rest.replace(roomMatch[0], ' ');

    const days = [];
    const words = [];
    for (const tok of rest.split(/[\s/,;&]+/).filter(Boolean)) {
      const d = parseDays(tok);
      if (d && (tok.length <= 9 || /day$/i.test(tok))) days.push(...d);
      else words.push(tok);
    }
    let subject = words.join(' ').replace(/^[\W_]+|[\W_]+$/g, '').trim();
    if (!subject && lastLabel) subject = lastLabel;
    lastLabel = '';
    const uniqDays = [...new Set(days)];
    drafts.push({
      subject: subject || 'Class',
      days: uniqDays.length ? uniqDays : [1],
      start: tr.start,
      end: tr.end,
      room,
      needsReview: !subject || !uniqDays.length,
    });
  }
  return drafts;
}
