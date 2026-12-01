// Tiny, safe calculator for the offline brain (no eval).
// Supports + - * / ^, parentheses, implicit "2pi", constants pi/e,
// functions sqrt, abs, ln, log (base 10), sin/cos/tan (degrees), and the "×" "÷" "√" symbols.

const FUNCS = {
  sqrt: Math.sqrt,
  abs: Math.abs,
  ln: Math.log,
  log: Math.log10,
  sin: (d) => Math.sin((d * Math.PI) / 180),
  cos: (d) => Math.cos((d * Math.PI) / 180),
  tan: (d) => Math.tan((d * Math.PI) / 180),
};
const CONSTS = { pi: Math.PI, e: Math.E, π: Math.PI };

function tokenize(src) {
  const s = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/√/g, 'sqrt').replace(/\*\*/g, '^').replace(/,/g, '');
  const out = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) {
      i++;
    } else if (/[0-9.]/.test(c)) {
      const m = s.slice(i).match(/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i);
      if (!m) return null;
      out.push({ t: 'num', v: parseFloat(m[0]) });
      i += m[0].length;
    } else if (/[a-zπ]/i.test(c)) {
      const m = s.slice(i).match(/^(π|[a-z]+)/i);
      const w = m[0].toLowerCase();
      if (w in FUNCS) out.push({ t: 'fn', v: w });
      else if (w in CONSTS) out.push({ t: 'num', v: CONSTS[w] });
      else return null;
      i += m[0].length;
    } else if ('+-*/^()%'.includes(c)) {
      out.push({ t: 'op', v: c });
      i++;
    } else return null;
  }
  // implicit multiplication: 2pi, 3(4), )(, 2sqrt(4)
  const res = [];
  for (const tok of out) {
    const prev = res[res.length - 1];
    const prevEnds = prev && (prev.t === 'num' || (prev.t === 'op' && prev.v === ')'));
    const curStarts = tok.t === 'num' || tok.t === 'fn' || (tok.t === 'op' && tok.v === '(');
    if (prevEnds && curStarts) res.push({ t: 'op', v: '*' });
    res.push(tok);
  }
  return res;
}

function parse(tokens) {
  let p = 0;
  const peek = () => tokens[p];
  const eat = (v) => (peek()?.v === v ? (p++, true) : false);

  function expr() {
    let v = term();
    for (;;) {
      if (eat('+')) v += term();
      else if (eat('-')) v -= term();
      else return v;
    }
  }
  function term() {
    let v = power();
    for (;;) {
      if (eat('*')) v *= power();
      else if (eat('/')) v /= power();
      else if (eat('%')) v %= power();
      else return v;
    }
  }
  function power() {
    const base = unary();
    return eat('^') ? base ** power() : base; // right-associative
  }
  function unary() {
    if (eat('-')) return -unary();
    if (eat('+')) return unary();
    return atom();
  }
  function atom() {
    const tok = peek();
    if (!tok) throw new Error('end');
    if (tok.t === 'num') {
      p++;
      return tok.v;
    }
    if (tok.t === 'fn') {
      p++;
      const arg = eat('(') ? (() => { const v = expr(); if (!eat(')')) throw new Error(')'); return v; })() : unary();
      return FUNCS[tok.v](arg);
    }
    if (eat('(')) {
      const v = expr();
      if (!eat(')')) throw new Error(')');
      return v;
    }
    throw new Error('bad');
  }
  const v = expr();
  if (p !== tokens.length) throw new Error('trailing');
  return v;
}

/** Returns { expr, value } when the message is a plain calculation, else null. */
export function tryCalculate(message) {
  const m = message
    .trim()
    .replace(/^(what('|’)?s|what is|calculate|calc|compute|solve|eval(uate)?)\s+/i, '')
    .replace(/[=?\s]+$/g, '');
  // must contain an operator or function and only calculator characters
  if (!/^[\d\s.+\-*/^()%×÷√πa-z,]+$/i.test(m)) return null;
  if (!/[+\-*/^%×÷√]|sqrt|sin|cos|tan|log|ln|abs/i.test(m)) return null;
  if (!/\d/.test(m)) return null;
  const tokens = tokenize(m);
  if (!tokens || !tokens.length) return null;
  try {
    const value = parse(tokens);
    if (!Number.isFinite(value)) return null;
    return { expr: m, value };
  } catch {
    return null;
  }
}

export function formatNumber(v) {
  if (Number.isInteger(v) && Math.abs(v) < 1e15) return String(v);
  const abs = Math.abs(v);
  if (abs !== 0 && (abs < 1e-4 || abs >= 1e9)) {
    const [mant, exp] = v.toExponential(4).split('e');
    return `${parseFloat(mant)} \\times 10^{${parseInt(exp, 10)}}`;
  }
  return String(parseFloat(v.toPrecision(8)));
}
