import { memo, useMemo } from 'react';
import { splitMath, renderTex } from './MathText';

/*
  ChatMarkdown: the light Markdown + LaTeX that Blåhaj's replies use.
    **bold**, `code`, "- " / "1. " lists, "> " quotes, "# " headings,
    inline $math$ and display $$math$$ (also \( \) and \[ \], which some AIs emit).
  Safe: never uses raw HTML except KaTeX's own output.
*/

function normalize(text) {
  return String(text ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, m) => `$$${m}$$`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, m) => `$${m.trim()}$`);
}

/** Splits text into lines of inline parts, with display math as its own "line". */
function toLines(text) {
  const lines = [];
  let cur = [];
  const push = () => {
    lines.push({ parts: cur });
    cur = [];
  };
  for (const seg of splitMath(text)) {
    if (seg.type === 'display') {
      if (cur.length) push();
      lines.push({ display: seg.value });
    } else if (seg.type === 'inline') {
      cur.push(seg);
    } else {
      const pieces = seg.value.split('\n');
      pieces.forEach((p, i) => {
        if (i > 0) push();
        if (p) cur.push({ type: 'text', value: p });
      });
    }
  }
  if (cur.length) push();
  return lines;
}

const PREFIX = [
  { kind: 'ul', re: /^\s*(?:[-•*])\s+/ },
  { kind: 'ol', re: /^\s*(\d+)[.)]\s+/ },
  { kind: 'quote', re: /^\s*>\s?/ },
  { kind: 'h', re: /^\s*#{1,4}\s+/ },
];

function classify(line) {
  if (line.display != null) return { kind: 'display', ...line };
  const parts = line.parts;
  if (!parts.length || (parts.length === 1 && parts[0].type === 'text' && !parts[0].value.trim())) return { kind: 'blank' };
  const first = parts[0];
  if (first.type === 'text') {
    for (const { kind, re } of PREFIX) {
      const m = first.value.match(re);
      if (m) {
        const rest = first.value.slice(m[0].length);
        return { kind, num: kind === 'ol' ? Number(m[1]) : undefined, parts: [{ type: 'text', value: rest }, ...parts.slice(1)] };
      }
    }
  }
  return { kind: 'p', parts };
}

/** Inline renderer: bold toggles can span math, `code` stays inside text. */
function Inline({ parts }) {
  let bold = false;
  const out = [];
  parts.forEach((p, i) => {
    if (p.type === 'inline') {
      const html = renderTex(p.value, false);
      const node = html ? (
        <span key={`m${i}`} dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <code key={`m${i}`} className="rounded bg-haj-mist px-1 font-mono text-[0.9em]">
          {p.value}
        </code>
      );
      out.push(bold ? <b key={`b${i}`} className="font-extrabold text-haj-deep">{node}</b> : node);
      return;
    }
    p.value.split('**').forEach((chunk, j) => {
      if (j > 0) bold = !bold;
      if (!chunk) return;
      const bits = chunk.split(/(`[^`]+`|\*[^*\s][^*]*?\*)/g).map((b, k) => {
        if (b.length > 2 && b.startsWith('`') && b.endsWith('`'))
          return (
            <code key={k} className="rounded bg-haj-mist px-1 font-mono text-[0.88em] text-haj-deep">
              {b.slice(1, -1)}
            </code>
          );
        if (b.length > 2 && b.startsWith('*') && b.endsWith('*')) return <em key={k}>{b.slice(1, -1)}</em>;
        return b;
      });
      out.push(
        bold ? (
          <b key={`t${i}-${j}`} className="font-extrabold text-haj-deep">
            {bits}
          </b>
        ) : (
          <span key={`t${i}-${j}`}>{bits}</span>
        ),
      );
    });
  });
  return out;
}

function Display({ tex }) {
  const html = renderTex(tex, true);
  if (!html) return <code className="my-1 block whitespace-pre-wrap rounded-xl bg-haj-mist px-2 py-1 font-mono text-xs text-haj-deep">{tex}</code>;
  return <div className="katex-block -mx-1 my-1 max-w-full overflow-x-auto overflow-y-hidden px-1 py-1" dangerouslySetInnerHTML={{ __html: html }} />;
}

function ChatMarkdownImpl({ text, streaming = false }) {
  const blocks = useMemo(() => {
    const lines = toLines(normalize(text)).map(classify);
    // group consecutive list items
    const out = [];
    for (const l of lines) {
      const prev = out[out.length - 1];
      if ((l.kind === 'ul' || l.kind === 'ol') && prev?.kind === `${l.kind}-group`) prev.items.push(l);
      else if (l.kind === 'ul' || l.kind === 'ol') out.push({ kind: `${l.kind}-group`, items: [l], start: l.num });
      else if (l.kind === 'blank' && prev?.kind === 'blank') continue;
      else out.push(l);
    }
    while (out[out.length - 1]?.kind === 'blank') out.pop();
    return out;
  }, [text]);

  return (
    <div className="space-y-1.5 break-words">
      {blocks.map((b, i) => {
        const caret = streaming && i === blocks.length - 1 ? <span className="chat-caret" aria-hidden="true" /> : null;
        switch (b.kind) {
          case 'display':
            return <Display key={i} tex={b.display} />;
          case 'blank':
            return <div key={i} className="h-1" />;
          case 'h':
            return (
              <p key={i} className="pt-1 font-black text-haj-deep">
                <Inline parts={b.parts} />
                {caret}
              </p>
            );
          case 'quote':
            return (
              <blockquote key={i} className="rounded-r-xl border-l-4 border-haj-coral/70 bg-haj-coral/10 px-3 py-1.5 font-semibold text-haj-ink">
                <Inline parts={b.parts} />
                {caret}
              </blockquote>
            );
          case 'ul-group':
            return (
              <ul key={i} className="space-y-1 pl-1">
                {b.items.map((it, k) => (
                  <li key={k} className="flex gap-2">
                    <span className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-haj" aria-hidden="true" />
                    <span className="min-w-0">
                      <Inline parts={it.parts} />
                      {k === b.items.length - 1 && caret}
                    </span>
                  </li>
                ))}
              </ul>
            );
          case 'ol-group':
            return (
              <ol key={i} className="space-y-1">
                {b.items.map((it, k) => (
                  <li key={k} className="flex gap-2">
                    <span className="mt-0.5 flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-haj-mist px-1 text-[11px] font-black text-haj-deep">
                      {it.num ?? k + 1}
                    </span>
                    <span className="min-w-0">
                      <Inline parts={it.parts} />
                      {k === b.items.length - 1 && caret}
                    </span>
                  </li>
                ))}
              </ol>
            );
          default:
            return (
              <p key={i}>
                <Inline parts={b.parts} />
                {caret}
              </p>
            );
        }
      })}
      {streaming && !blocks.length && <span className="chat-caret" aria-hidden="true" />}
    </div>
  );
}

export default memo(ChatMarkdownImpl);
