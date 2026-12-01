import { memo, useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { cx } from '../utils/helpers';

/*
  MathText — renders text with LaTeX math.
    inline:  $\sigma = \frac{My}{I}$
    display: $$\sigma' = \sigma - u$$
  Escaped dollars (\$) stay as text, and "$5 and $10" isn't treated as math
  (inline math can't start or end with a space). Invalid LaTeX never throws:
  it falls back to showing the source as plain text.
*/

const cache = new Map();

export function renderTex(tex, display = false) {
  const key = `${display ? 'D' : 'I'}:${tex}`;
  if (cache.has(key)) return cache.get(key);
  let html = null;
  try {
    html = katex.renderToString(tex, { displayMode: display, throwOnError: true, strict: 'ignore', output: 'html' });
  } catch {
    html = null;
  }
  if (cache.size > 800) cache.clear();
  cache.set(key, html);
  return html;
}

/** Split a string into text / inline-math / display-math segments. */
export function splitMath(text = '') {
  const out = [];
  let buf = '';
  let i = 0;
  const flush = () => {
    if (buf) out.push({ type: 'text', value: buf.replace(/\\\$/g, '$') });
    buf = '';
  };
  while (i < text.length) {
    if (text[i] === '\\' && text[i + 1] === '$') {
      buf += '\\$';
      i += 2;
      continue;
    }
    if (text.startsWith('$$', i)) {
      const end = text.indexOf('$$', i + 2);
      if (end > i + 2) {
        flush();
        out.push({ type: 'display', value: text.slice(i + 2, end).trim() });
        i = end + 2;
        continue;
      }
    }
    if (text[i] === '$') {
      let end = i + 1;
      while (end < text.length && !(text[end] === '$' && text[end - 1] !== '\\')) end++;
      const inner = text.slice(i + 1, end);
      if (end < text.length && inner && !/^\s|\s$/.test(inner) && !inner.includes('\n')) {
        flush();
        out.push({ type: 'inline', value: inner });
        i = end + 1;
        continue;
      }
    }
    buf += text[i];
    i++;
  }
  flush();
  return out;
}

/** Text with embedded math. `as` lets callers render a <p>/<div>; whitespace is preserved when `pre`. */
function MathTextImpl({ text, as: Tag = 'span', className, pre = false }) {
  const segments = useMemo(() => splitMath(String(text ?? '')), [text]);
  return (
    <Tag className={cx(pre && 'whitespace-pre-wrap', className)}>
      {segments.map((s, i) => {
        if (s.type === 'text') return <span key={i}>{s.value}</span>;
        const html = renderTex(s.value, s.type === 'display');
        if (!html)
          return (
            <code key={i} className="rounded bg-haj-mist px-1 font-mono text-[0.9em] text-haj-deep" title="Couldn’t render this LaTeX">
              {s.value}
            </code>
          );
        return s.type === 'display' ? (
          <span key={i} className="katex-block my-1 block max-w-full overflow-x-auto overflow-y-hidden py-1" dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <span key={i} dangerouslySetInnerHTML={{ __html: html }} />
        );
      })}
    </Tag>
  );
}
export const MathText = memo(MathTextImpl);
export default MathText;

/** A bare LaTeX expression (no $ delimiters) rendered as display math — used by the Formula Vault. */
export const MathBlock = memo(function MathBlock({ tex, className, inline = false }) {
  const html = renderTex(tex ?? '', !inline);
  if (!html)
    return <code className={cx('block whitespace-pre-wrap rounded-xl bg-haj-mist px-2 py-1 font-mono text-sm text-haj-deep', className)}>{tex}</code>;
  return <span className={cx(inline ? '' : 'block max-w-full overflow-x-auto overflow-y-hidden py-1', className)} dangerouslySetInnerHTML={{ __html: html }} />;
});
