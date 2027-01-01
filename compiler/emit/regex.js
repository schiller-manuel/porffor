// regular expressions as C backtracking matchers, for latin1 and utf16
// a choice is only kept when another way could still match after it
import { bail } from '../syntax/scope.js';
import { TYPES } from '../types.js';

const norm = r => {
  r = r.filter(x => x[0] <= x[1]).sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [ a, b ] of r) {
    const l = out.at(-1);
    if (l && a <= l[1] + 1) l[1] = Math.max(l[1], b); else out.push([ a, b ]);
  }
  return out;
};
const invert = (r, max = 0xffff) => {
  const out = [];
  let at = 0;
  for (const [ a, b ] of norm(r)) { if (a > at) out.push([ at, a - 1 ]); at = b + 1; }
  if (at <= max) out.push([ at, max ]);
  return out;
};
const overlaps = (x, y) => x.some(([ a, b ]) => y.some(([ c, d ]) => a <= d && c <= b));
const without = (x, y) => invert(invert(x, 0x10ffff).concat(y), 0x10ffff);
const both = (x, y) => without(x, invert(y, 0x10ffff));
const within = (x, y) => !without(x, y).length;
const ALL = [ [ 0, 0xffff ] ], LINE = [ [ 10, 10 ], [ 13, 13 ], [ 0x2028, 0x2029 ] ];
const DIGIT = [ [ 48, 57 ] ], WORD = [ [ 48, 57 ], [ 65, 90 ], [ 95, 95 ], [ 97, 122 ] ];
const SPACE = norm([ [ 9, 13 ], [ 32, 32 ], [ 160, 160 ], [ 0x1680, 0x1680 ], [ 0x2000, 0x200a ], [ 0x2028, 0x2029 ], [ 0x202f, 0x202f ], [ 0x205f, 0x205f ], [ 0x3000, 0x3000 ], [ 0xfeff, 0xfeff ] ]);
let cases = null;
const folded = new Map();
const foldCase = r => {
  const key = r.join(';');
  if (folded.has(key)) return folded.get(key);
  if (!cases) {
    const upper = new Map();
    for (let c = 0; c <= 0xffff; c++) {
      const s = String.fromCharCode(c).toUpperCase(), u = s.length === 1 && (c < 128 || s.charCodeAt(0) >= 128) ? s.charCodeAt(0) : c;
      if (upper.has(u)) upper.get(u).push(c); else upper.set(u, [ c ]);
    }
    cases = [ ...upper.values() ].filter(x => x.length > 1);
  }
  const all = norm(r.concat(cases.filter(x => x.some(c => r.some(([ a, b ]) => a <= c && c <= b))).flat().map(c => [ c, c ])));
  folded.set(key, all);
  return all;
};

// asked of the engine the compiler runs on
const properties = new Map();
const property = name => {
  let r = properties.get(name);
  if (r) return r;
  let is;
  try { is = new RegExp(`^\\p{${name}}$`, 'u'); } catch { bail('unicode property ' + name); }
  r = [];
  for (let c = 0; c <= 0x10ffff; c++) if (is.test(String.fromCodePoint(c))) { const l = r.at(-1); if (l && l[1] === c - 1) l[1] = c; else r.push([ c, c ]); }
  properties.set(name, r);
  return r;
};
// null when it varies
const catches = n => n.t === 'rep' && n.max !== 1 && n.max !== 0 && n.g1 > n.g0 || (n.list ?? [ n.b ]).some(x => x && typeof x === 'object' && !Array.isArray(x) && x.t && catches(x));
const width = n => {
  switch (n.t) {
    case 'set': return n.full ? null : 1;
    case 'seq': return n.list.reduce((w, x) => { const y = w === null ? null : width(x); return y === null ? null : w + y; }, 0);
    case 'alt': { const l = n.list.map(width); return l.every(x => x === l[0]) ? l[0] : null; }
    case 'group': return width(n.b);
    case 'rep': { const w = n.min === n.max ? width(n.b) : null; return w === null ? null : w * n.min; }
    case 'back': return null;
    case 'move': return -n.w;
  }
  return 0;
};

export const parse = (src, flags) => {
  let at = 0, groups = 0;
  if (/[vd]/.test(flags)) bail('regexp flags ' + flags);
  const ci = flags.includes('i'), unicode = flags.includes('u'), top = unicode ? 0x10ffff : 0xffff, names = new Map();
  if (ci && unicode) bail('regexp flags ' + flags);
  const not = r => invert(r, top);
  // what a character can start with in utf16 when some take two
  const make = r => {
    r = norm(r);
    const pairs = unicode && r.some(x => x[1] > 0xffff || x[0] <= 0xdfff && x[1] >= 0xd800);
    return pairs ? { t: 'set', r: norm([ ...r.filter(x => x[0] <= 0xffff).map(([ a, b ]) => [ a, Math.min(b, 0xffff) ]), [ 0xd800, 0xdbff ] ]), full: r } : { t: 'set', r };
  };
  const total = (() => { let n = 0, cls = false; for (let i = 0; i < src.length; i++) { const c = src[i]; if (c === '\\') i++; else if (c === '[') cls = true; else if (c === ']') cls = false; else if (c === '(' && !cls && (src[i + 1] !== '?' || src[i + 2] === '<' && src[i + 3] !== '=' && src[i + 3] !== '!')) n++; } return n; })();
  const set = r => make(ci ? foldCase(norm(r)) : r);
  const alt = () => {
    const list = [ seq() ];
    while (src[at] === '|') { at++; list.push(seq()); }
    return list.length === 1 ? list[0] : { t: 'alt', list };
  };
  const escape = inClass => {
    const c = src[at++];
    switch (c) {
      case 'd': return DIGIT;
      case 'D': return not(DIGIT);
      case 'w': return WORD;
      case 'W': return not(WORD);
      case 's': return SPACE;
      case 'S': return not(SPACE);
      case 'n': return 10; case 'r': return 13; case 't': return 9; case 'v': return 11; case 'f': return 12;
      case '0': if (!/\d/.test(src[at] ?? '')) return 0; bail('octal escape'); break;
      case 'x': { const m = /^[\da-fA-F]{2}/.exec(src.slice(at)); if (!m) return 120; at += 2; return parseInt(m[0], 16); }
      case 'p': case 'P': if (unicode) {
        const m = /^\{([\w=]+)\}/.exec(src.slice(at));
        if (!m) bail('unicode property');
        at += m[0].length;
        return c === 'p' ? property(m[1]) : not(property(m[1]));
      } break;
      case 'u': { const x = unicode && /^\{([\da-fA-F]+)\}/.exec(src.slice(at)); if (x) { at += x[0].length; const v = parseInt(x[1], 16); if (v >= 0xd800 && v <= 0xdfff) bail('surrogate escape'); return v; } const m = /^[\da-fA-F]{4}/.exec(src.slice(at)); if (!m) return 117; at += 4; const v = parseInt(m[0], 16); if (unicode && v >= 0xd800 && v <= 0xdfff) bail('surrogate escape'); return v; }
      case 'c': bail('control escape'); break;
      case 'b': if (inClass) return 8;
    }
    return c.charCodeAt(0);
  };
  const klass = () => {
    let neg = false;
    const r = [];
    if (src[at] === '^') { neg = true; at++; }
    const one = () => { if (src[at] === '\\') { at++; return escape(true); } const v = unicode ? src.codePointAt(at) : src.charCodeAt(at); at += v > 0xffff ? 2 : 1; return v; };
    while (src[at] !== ']') {
      if (at >= src.length) bail('regexp class');
      const a = one();
      if (src[at] === '-' && src[at + 1] !== ']') {
        at++;
        const b = one();
        if (typeof a === 'number' && typeof b === 'number') { r.push([ a, b ]); continue; }
        r.push([ 45, 45 ]);
        for (const x of [ a, b ]) if (typeof x === 'number') r.push([ x, x ]); else r.push(...x);
        continue;
      }
      if (typeof a === 'number') r.push([ a, a ]); else r.push(...a);
    }
    at++;
    let s = norm(r);
    if (ci) s = foldCase(s);
    return make(neg ? not(s) : s);
  };
  const seq = () => {
    const list = [];
    while (at < src.length && src[at] !== '|' && src[at] !== ')') {
      const c = unicode ? String.fromCodePoint(src.codePointAt(at)) : src[at], g0 = groups;
      at += c.length;
      let n;
      if (c === '^') n = { t: 'bol' };
        else if (c === '$') n = { t: 'eol', lines: flags.includes('m') };
        else if (c === '.') n = make(flags.includes('s') ? [ [ 0, top ] ] : not(LINE));
        else if (c === '[') n = klass();
        else if (c === '(') {
          if (src[at] === '?') {
            const kind = /^(?:[:=!]|<[=!]|<([\w$]+)>)/.exec(src.slice(at + 1));
            if (!kind) bail('regexp group (?' + src[at + 1]);
            at += 1 + kind[0].length;
            if (kind[1]) {
              const i = ++groups;
              if (names.has(kind[1])) bail('two groups of a name');
              names.set(kind[1], i);
              n = made[i] = { t: 'group', i, b: alt() };
            } else {
              n = alt();
              if (kind[0][0] === '<') {
                // repeats would start at another place than from the end
                if (catches(n)) bail('repeated groups looking behind');
                n = { t: 'alt', list: (n.t === 'alt' ? n.list : [ n ]).map(x => { const w = width(x); if (w === null) bail('lookbehind'); return { t: 'seq', list: [ { t: 'move', w }, x ] }; }) };
              }
              if (kind[0] !== ':') n = { t: 'look', b: n, neg: kind[0].endsWith('!'), groups: groups > g0 };
            }
          } else {
            const i = ++groups;
            n = made[i] = { t: 'group', i, b: alt() };
          }
          if (src[at++] !== ')') bail('regexp group');
        } else if (c === '\\') {
          if (src[at] === 'b') { at++; n = { t: 'word' }; }
            else if (src[at] === 'B') { at++; n = { t: 'nword' }; }
            else if (src[at] === 'k' && /\(\?<[\w$]/.test(src)) {
              const m = /^k<([\w$]+)>/.exec(src.slice(at));
              if (!m) bail('named reference');
              at += m[0].length;
              n = { t: 'back', name: m[1] };
              refs.push(n);
            } else if (/[1-9]/.test(src[at])) {
              const m = /^\d+/.exec(src.slice(at))[0];
              if (+m > total) bail('octal escape');
              at += m.length;
              n = { t: 'back', i: +m };
              refs.push(n);
            } else { const x = escape(false); n = set(typeof x === 'number' ? [ [ x, x ] ] : x); }
        } else n = set([ [ c.codePointAt(0), c.codePointAt(0) ] ]);
      const q = /^(?:([*+?])|\{(\d+)(,?)(\d*)\})(\??)/.exec(src.slice(at));
      if (q) {
        at += q[0].length;
        const min = q[1] ? q[1] === '+' ? 1 : 0 : +q[2];
        const max = q[1] ? q[1] === '?' ? 1 : Infinity : q[3] ? q[4] ? +q[4] : Infinity : min;
        n = { t: 'rep', b: n, min, max, greedy: !q[5], g0, g1: groups };
      }
      list.push(n);
    }
    return { t: 'seq', list };
  };
  const refs = [], made = [], ast = alt();
  if (at < src.length) bail('regexp');
  for (const x of refs) if (!(x.i ??= names.get(x.name))) bail('named reference');
  // n when it starts with a character of r, or of all others
  const narrow = (n, r, neg) => {
    switch (n?.t) {
      case 'set': return [ make((neg ? without : both)(n.full ?? n.r, r)) ];
      case 'group': { const b = narrow(n.b, r, neg); return b && [ { ...n, b: tidy({ t: 'seq', list: b }) } ]; }
      case 'seq': { const x = narrow(n.list[0], r, neg); return x && [ ...x, ...n.list.slice(1) ]; }
      case 'alt': { const l = n.list.map(x => narrow(x, r, neg)); return l.every(x => x) ? [ { t: 'alt', list: l.map(x => tidy({ t: 'seq', list: x })) } ] : null; }
      case 'rep': return n.min && n.b.t === 'set' ? [ ...narrow(n.b, r, neg), { ...n, min: n.min - 1, max: n.max - 1 } ] : null;
    }
    return null;
  };
  // without needless nesting, and what a look at one character says becomes part of the character after it
  const tidy = n => {
    switch (n.t) {
      case 'seq': {
        const list = n.list.map(tidy).flatMap(x => x.t === 'seq' ? x.list : [ x ]);
        for (let k = list.length - 2; k >= 0; k--) {
          const x = list[k], y = x.t === 'look' && x.b.t === 'set' && narrow(list[k + 1], x.b.full ?? x.b.r, x.neg);
          if (y) list.splice(k, 2, ...y);
        }
        return list.length === 1 ? list[0] : { t: 'seq', list };
      }
      case 'alt': {
        const list = [], seen = new Set();
        let had = [];
        // what matches like an earlier one fails like it, too
        for (const x of n.list.map(tidy).flatMap(x => x.t === 'alt' ? x.list : [ x ])) {
          if (x.t !== 'set') {
            const key = JSON.stringify(x);
            if (!seen.has(key)) list.push(x);
            seen.add(key);
            continue;
          }
          let r = without(x.full ?? x.r, had);
          if (!r.length) continue;
          had = norm([ ...had, ...r ]);
          if (list.at(-1)?.t === 'set') { const y = list.pop(); r = norm([ ...y.full ?? y.r, ...r ]); }
          list.push(make(r));
        }
        return list.length > 1 ? { t: 'alt', list } : list[0] ?? make([]);
      }
      case 'group': case 'look': return { ...n, b: tidy(n.b) };
      case 'rep': return n.min === 1 && n.max === 1 ? tidy(n.b) : { ...n, b: tidy(n.b) };
    }
    return n;
  };
  const wide = n => n.t === 'set' ? n.r.at(-1)?.[1] > 255 : (n.list ?? [ n.b ]).some(x => x?.t && wide(x));
  if (ci && refs.some(x => wide(made[x.i]))) bail('reference to letters past latin1');
  return { ast: tidy(ast), groups, multiline: flags.includes('m'), ci, unicode, names };
};

// what the next character has to be, or with end the end of the text. eps: that depends on what follows
const first = n => {
  switch (n.t) {
    case 'set': return { r: n.r, eps: false, end: false };
    case 'seq': {
      let r = [], end = false;
      for (const x of n.list) {
        if (x.t === 'move') return { r: ALL, eps: true, end: true };
        const f = first(x);
        r = r.concat(f.r);
        end ||= f.end;
        if (!f.eps) return { r: norm(r), eps: false, end };
      }
      return { r: norm(r), eps: true, end };
    }
    case 'alt': { const l = n.list.map(first); return { r: norm(l.flatMap(x => x.r)), eps: l.some(x => x.eps), end: l.some(x => x.end) }; }
    case 'group': return first(n.b);
    case 'rep': { const f = first(n.b); return { ...f, eps: f.eps || n.min === 0 }; }
    case 'back': return { r: ALL, eps: true, end: true };
    case 'eol': return { r: n.lines ? LINE : [], eps: false, end: true };
    case 'look':
      if (!n.neg) return first(n.b);
      if (n.b.t === 'set' && !n.b.full) return { r: invert(n.b.r), eps: false, end: true };
  }
  return { r: [], eps: true, end: false };
};
// it can match without using up a character
const empty = n => {
  switch (n.t) {
    case 'set': return false;
    case 'seq': return n.list.every(empty);
    case 'alt': return n.list.some(empty);
    case 'group': return empty(n.b);
    case 'rep': return n.min === 0 || empty(n.b);
  }
  return true;
};
// the characters it can end with, null when that isn't known
const last = n => {
  switch (n.t) {
    case 'set': return n.full ? null : n.r;
    case 'group': return last(n.b);
    case 'rep': return n.min ? last(n.b) : null;
    case 'alt': { const l = n.list.map(last); return l.every(x => x) ? norm(l.flat()) : null; }
    case 'seq': {
      const r = [];
      for (let k = n.list.length - 1; k >= 0; k--) {
        const x = n.list[k];
        if ([ 'look', 'word', 'nword', 'bol', 'eol' ].includes(x.t)) continue;
        const some = x.t === 'rep' && !x.min, l = last(some ? x.b : x);
        if (!l) return null;
        r.push(...l);
        if (!some) return norm(r);
      }
    }
  }
  return null;
};
// how many characters it can take
const span = n => {
  switch (n.t) {
    case 'set': return [ 1, n.full ? 2 : 1 ];
    case 'seq': return n.list.map(span).reduce(([ a, b ], [ c, d ]) => [ a + c, b + d ], [ 0, 0 ]);
    case 'alt': { const l = n.list.map(span); return [ Math.min(...l.map(x => x[0])), Math.max(...l.map(x => x[1])) ]; }
    case 'group': return span(n.b);
    case 'rep': { const [ a, b ] = span(n.b); return [ a * n.min, b && n.max ? b * n.max : 0 ]; }
    case 'back': return [ 0, Infinity ];
  }
  return [ 0, 0 ];
};
// an expression that takes runs of at least so many of some characters, or each of them (0). null for all others
const runs = ast => {
  let list = opened(ast);
  const all = x => x?.t === 'rep' && x.b.t === 'set' && x.min && x.max === Infinity && x.greedy && x;
  // all of a word ends where words do
  if (list.length > 1) {
    const x = all(list.find(y => y.t !== 'word'));
    if (x && !without(x.b.r, WORD).length && !without(WORD, x.b.r).length && list.length <= 3 && list.filter(y => y !== x).every(y => y.t === 'word') && list.indexOf(x) < 2) list = [ x ];
  }
  const [ x ] = list;
  return list.length !== 1 ? null : x.t === 'set' ? { r: x.r, least: 0 } : all(x) ? { r: x.b.r, least: x.min } : null;
};
// which characters can be at the first positions of a match
const AHEAD = 8;
const ahead = (ast, wide) => {
  const sets = Array.from({ length: AHEAD }, () => []);
  let end = AHEAD;
  const next = from => from << 1 & (1 << AHEAD + 1) - 1 | (from >> AHEAD & 1) << AHEAD;
  // from and the result: positions as bits
  const walk = (n, from) => {
    switch (n.t) {
      case 'set': {
        for (let k = 0; k < AHEAD; k++) if (from >> k & 1) sets[k].push(...n.r);
        const to = next(from);
        if (!wide || !n.full) return to;
        // the second half of a pair
        for (let k = 0; k < AHEAD; k++) if (to >> k & 1) sets[k].push([ 0xdc00, 0xdfff ]);
        return to | next(to);
      }
      case 'seq': return n.list.reduce((f, x) => walk(x, f), from);
      case 'alt': return n.list.reduce((r, x) => r | walk(x, from), 0);
      case 'group': return walk(n.b, from);
      case 'rep': {
        let at = from, out = 0;
        for (let k = 0; k < Math.min(n.min, AHEAD); k++) at = walk(n.b, at);
        out = at;
        for (let k = n.min; k < Math.min(n.max, n.min + AHEAD); k++) { at = walk(n.b, at); out |= at; }
        return out;
      }
      case 'back': { let r = from; for (let k = 0; k < AHEAD; k++) if (from >> k & 1) { sets[k].push(...ALL); r |= (1 << AHEAD + 1) - (1 << k); } return r; }
    }
    return from;
  };
  const ends = walk(ast, 1);
  for (let k = 0; k < AHEAD; k++) if (ends >> k & 1) { end = k; break; }
  return sets.slice(0, end).map(norm);
};
// a guess at how much of ordinary text is in a set
const SHARES = [ 0 ]; // of the characters before each
for (let c = 0; c < 256; c++) SHARES.push(SHARES[c] + (c === 32 ? 1200 : c >= 97 && c <= 122 ? 300 : c >= 48 && c <= 57 ? 100 : c >= 65 && c <= 90 ? 60 : c > 32 && c < 127 ? 50 : 5));
// which of the 16 characters in the vector v are among these, and how many tests that takes
const among = (r, v) => {
  const c = x => `RX_SET(${x})`, inv = invert(r).filter(x => x[0] < 256).map(([ a, b ]) => [ a, Math.min(b, 255) ]), not = inv.length < r.length;
  if (not) r = inv;
  const tests = [];
  for (const [ a, b ] of r) {
    // letters in both cases are one range with this bit set
    const twice = a >> 5 === b >> 5 && r.some(y => y[0] === (a ^ 32) && y[1] === (b ^ 32));
    if (twice && a & 32) continue;
    const [ x, from ] = twice ? [ `RX_OR(${v}, ${c(32)})`, a + 32 ] : [ v, a ];
    tests.push(a === b ? `RX_EQ(${x}, ${c(from)})` : `RX_MOST(RX_SUB(${x}, ${c(from)}), ${c(b - a)})`);
  }
  const code = tests.length ? tests.reduce((q, t) => `RX_OR(${q}, ${t})`) : c(0);
  return { code: not ? `RX_NOT(${code})` : code, cost: tests.length };
};
const share = r => Math.min(1, r.reduce((p, [ a, b ]) => a > 255 ? p : p + SHARES[Math.min(b, 255) + 1] - SHARES[a], 0) / 10000);
// n when it doesn't begin at the start of the text, null when it has to
const later = n => {
  switch (n.t) {
    case 'bol': return null;
    case 'seq': { const list = n.list.map(later); return list.every(x => x) ? { ...n, list } : null; }
    case 'alt': { const list = n.list.map(later).filter(x => x); return list.length ? { ...n, list } : null; }
    case 'group': { const b = later(n.b); return b && { ...n, b }; }
    case 'rep': { const b = later(n.b); return b ? { ...n, b } : n.min ? null : { t: 'seq', list: [] }; }
  }
  return n;
};
const opened = n => n.t === 'seq' ? n.list.flatMap(opened) : n.t === 'group' ? opened(n.b) : [ n ];
// the ways to begin, up to four
const openings = list => {
  const ways = [ list ];
  for (let k = 0; k < ways.length;) {
    const way = ways[k], at = way.findIndex(x => ![ 'set', 'bol', 'eol', 'word', 'nword', 'look' ].includes(x.t)), n = way[at];
    if (n?.t !== 'alt' || ways.length + n.list.length > 5) { k++; continue; }
    ways.splice(k, 1, ...n.list.map(x => [ ...way.slice(0, at), ...opened(x), ...way.slice(at + 1) ]));
  }
  return ways;
};
// what is at the first places of a match, and as -1 what is in front of it, there is a character
const places = (list, wide) => {
  const sets = ahead({ t: 'seq', list }, wide), at = [ -1, ...sets.keys() ].map(k => ({ k, r: sets[k] ?? ALL }));
  const limit = (k, r) => { if (at[k + 1]) at[k + 1].r = both(at[k + 1].r, r); };
  let p = 0;
  for (let k = 0; k < list.length; k++) {
    const x = list[k], y = x.t === 'look' ? opened(x.b) : [];
    if (x.t === 'set') { if (wide && x.full) break; p++; }
      else if (x.t === 'bol') limit(p - 1, LINE);
      else if (x.t === 'word') {
        const f = first({ t: 'seq', list: list.slice(k + 1) });
        if (!f.eps && !f.end && within(f.r, WORD)) limit(p - 1, invert(WORD));
          else if (within(at[p]?.r ?? ALL, WORD)) limit(p, invert(WORD));
      } else if (y.length === 2 && y[0].t === 'move' && y[0].w === 1 && y[1].t === 'set' && !y[1].full) limit(p - 1, x.neg ? invert(y[1].r) : y[1].r);
      else if (![ 'eol', 'nword', 'look' ].includes(x.t)) break;
  }
  return at;
};

export const RX_NONE = '(rx_every)0';
export class RegexCompiler {
  constructor() {
    this.sets = new Map();
    this.ranges = new Map();
    this.done = new Map();
    this.parts = new Set();
    this.runs = new Map();
    this.text = [];
    this.listed = new Map();
  }

  // for objects: the library finds the matcher by the text
  list(source, flags, text) {
    const key = flags.replace(/[dg]/g, '') + '/' + source;
    if (this.listed.has(key)) return;
    const { groups, names } = parse(source, flags);
    this.listed.set(key, `{${text}, ${this.compile(source, flags, true)}, ${this.every(source, flags)}, ${[ ...'gimsuy' ].reduce((r, x, n) => r | (x !== 'g' && flags.includes(x)) << n, 0)}, ${groups + (names.size ? 256 : 0)}}`);
  }
  groups(source, flags) { return parse(source, flags).groups + 1; }
  named(source, flags) { return parse(source, flags).names.size > 0; }

  test(r, wide, c, max = wide ? 0xffff : 0xff) {
    r = r.filter(x => x[0] <= max).map(([ a, b ]) => [ a, Math.min(b, max) ]);
    if (!r.length) return '0';
    if (r.length === 1 && r[0][0] === 0 && r[0][1] === max) return '1';
    const range = ([ a, b ]) => a === b ? `${c} == ${a}` : a === 0 ? `${c} <= ${b}` : b === max ? `${c} >= ${a}` : `(u32)${c} - ${a}u <= ${b - a}u`;
    const inv = invert(r, max).filter(x => x[0] <= max).map(([ a, b ]) => [ a, Math.min(b, max) ]);
    if (r.length === 1 || r.length === 2 && r.every(x => x[0] === x[1])) return `(${r.map(range).join(' || ')})`;
    if (inv.length === 1 || inv.length === 2 && inv.every(x => x[0] === x[1])) return `!(${inv.map(range).join(' || ')})`;
    const low = r.filter(x => x[0] < 256).map(([ a, b ]) => [ a, Math.min(b, 255) ]), high = r.filter(x => x[1] > 255).map(([ a, b ]) => [ Math.max(a, 256), b ]);
    const key = JSON.stringify(low);
    let k = this.sets.get(key);
    if (k === undefined) { k = this.sets.size; this.sets.set(key, k); }
    const t = `(rx_set${k >> 3}[(u8)${c}] & ${1 << (k & 7)})`;
    return wide ? `(${c} < 256 ? ${t} != 0 : (${high.length > 12 ? this.search(high, c) : high.map(range).join(' || ') || '0'}))` : t;
  }
  search(list, c) {
    const key = JSON.stringify(list);
    let k = this.ranges.get(key);
    if (k === undefined) { k = this.ranges.size; this.ranges.set(key, k); }
    return `rx_in(rx_ranges${k}, ${list.length}, ${c})`;
  }
  tables() {
    const out = [ ...this.ranges ].map(([ key, k ]) => `static const u32 rx_ranges${k}[][2] = {${JSON.parse(key).map(x => `{${x}}`).join(',')}};`);
    const n = Math.ceil(this.sets.size / 8), t = Array.from({ length: n }, () => new Uint8Array(256));
    for (const [ key, k ] of this.sets) for (const [ a, b ] of JSON.parse(key)) for (let c = a; c <= b; c++) t[k >> 3][c] |= 1 << (k & 7);
    t.forEach((x, i) => out.push(`static const u8 rx_set${i}[256] = {${x.join(',')}};`));
    return out.join('\n');
  }

  lookup() {
    return `typedef struct { u64 text; rx_fn match; rx_every every; u16 flags, groups; } rx_known;
static const rx_known rx_list[${this.listed.size}] = {${[ ...this.listed.values() ].join(',\n')}};
// its number from 1, and above 16 bits the groups with 256 added when there are names
static NOINLINE i32 rx_find(u64 text, u32 flags) {
  for (u32 k = 0; k < ${this.listed.size}; k++) if (rx_list[k].flags == flags && str_eq(rx_list[k].text, text)) return (i32)(k + 1 + ((u32)rx_list[k].groups << 16));
  return 0;
}
`;
  }

  // int name(u64 text, u32 from), leaves captures in rx_cap
  compile(source, flags, caps) {
    const key = `${flags.replace(/[gy]/g, '')}${flags.includes('y') ? 'y' : ''}/${caps ? 1 : 0}/${source}`;
    let name = this.done.get(key);
    if (name) return name;
    name = 'rx' + this.done.size;
    this.done.set(key, name);
    const re = parse(source, flags);
    const body = wide => new Matcher(this, re, wide, caps, flags.includes('y')).write(`${name}_${wide ? 2 : 1}`);
    this.text.push(body(false), body(true), `static NOINLINE int ${name}(u64 s, u32 from) { const u32 n = SLEN(s); return !SWIDE(s) ? ${name}_1(SCHARS(s), n, from) : ${name}_2((const u16*)SCHARS(s), n, from); }`);
    return name;
  }
  // u32 name(const u8 *s, u32 n) finds all matches in a text of bytes, 64 characters at once: when the expression takes runs of some characters or single ones
  every(source, flags) {
    const x = flags.includes('y') ? null : runs(parse(source, flags).ast);
    if (!x) return RX_NONE;
    const r = x.r.filter(y => y[0] < 256).map(([ a, b ]) => [ a, Math.min(b, 255) ]), key = JSON.stringify([ r, x.least ]);
    let name = this.runs.get(key);
    if (name) return name;
    const vector = k => among(r, `RX_V1(s + i + ${k * 16})`);
    name = vector(0).cost > 8 ? RX_NONE : 'rx_every' + this.runs.size;
    this.runs.set(key, name);
    // up to the first one 16 characters at a time: many texts are short, or have none
    if (name !== RX_NONE) this.text.push(`static NOINLINE u32 ${name}(const u8 *s, u32 n) {
u32 i = 0, k = 0;
#if RX_VECTOR
for (;; i += 16) {
if (i >= n) return 0;
const u64 m = RX_MASK(${vector(0).code});
if (m) { i += (u32)__builtin_ctzll(m) / RX_LANE; break; }
}
#endif
${x.least ? 'u64 in = 0;\n' : ''}for (; i < n; i += 64) {
#if RX_VECTOR
u64 m = RX_MASKS(${[ 0, 1, 2, 3 ].map(k => vector(k).code).join(', ')});
#else
u64 m = 0;
for (u32 j = 0; j < 64 && j < n - i; j++) m |= (u64)!!${this.test(r, false, 's[i + j]')} << j;
#endif
if (n - i < 64) m &= (1ull << (n - i)) - 1;
${x.least ? 'k = rx_put(k, i, m ^ (m << 1 | in));\nin = m >> 63;' : 'k = str_finds_put(k, i, m, 1);'}
}
return ${x.least ? `rx_runs(k, in, n, ${x.least})` : 'k'};
}`);
    return name;
  }
  // int name(u64 text, u32 at, u32 n, u32 from) sees nothing but the n units from at. from and captures count from there
  compilePart(source, flags, caps) {
    const name = this.compile(source, flags, caps), part = name + '_at';
    if (!this.parts.has(part)) {
      this.parts.add(part);
      this.text.push(`static NOINLINE int ${part}(u64 s, u32 at, u32 n, u32 from) { return !SWIDE(s) ? ${name}_1(SCHARS(s) + at, n, from) : ${name}_2((const u16*)SCHARS(s) + at, n, from); }`);
    }
    return part;
  }
}

// thrown by a way without choices that turns out to have some
const CHOICES = {};
const few = f => !f.eps && !f.end && f.r.reduce((n, [ a, b ]) => n + b - a + 1, 0) <= 4;
// those that can start with the same character together
const grouped = ways => {
  let out = [];
  for (const x of ways) {
    const same = out.filter(y => overlaps(y.r, x.first.r));
    out = out.filter(y => !same.includes(y));
    out.push({ r: norm([ ...x.first.r, ...same.flatMap(y => y.r) ]), list: [ ...same.flatMap(y => y.list), x ] });
  }
  return out;
};

class Matcher {
  constructor(rc, re, wide, caps, sticky) {
    this.rc = rc;
    this.re = re;
    this.wide = wide;
    this.sticky = sticky;
    this.out = [];
    this.labels = 0;
    this.resume = [];
    this.vars = 0;
    this.restored = new Set();
    const back = n => n.t === 'back' || (n.b && back(n.b)) || (n.list ?? []).some(back);
    this.backs = back(re.ast);
    this.caps = caps || this.backs;
    // choices so far that can be come back to
    this.pushes = 0;
    // where to go when it doesn't match
    this.fail = 'bt';
    // inside a repetition, and on every way to a match
    this.loops = 0;
    this.sure = true;
    this.always = new Set();
    this.choosing = new Set();
  }
  line(s) { this.out.push(s); }
  label() { return 'L' + this.labels++; }
  variable() { return 'g' + this.vars++; }
  entry(save) { if (this.fail !== 'bt') throw CHOICES; if (!save) this.pushes++; }
  push(pos, extra, code, cond = null) {
    this.entry();
    const id = this.resume.push(code) - 1;
    this.line(`${cond ? `if (${cond}) ` : ''}RX_PUSH(${id}, ${pos}, ${extra});`);
    return id;
  }
  keep(v) { this.entry(true); this.line(`RX_SAVE_VAR(${this.varSlot(v)});`); }
  test(r, c = 's[i]') { return this.rc.test(r, this.wide, c); }

  pairs(n) { return this.wide && !!n.full; }

  // what doesn't match in there goes to the label. false when it has choices, then nothing is written
  direct(n, to, make) {
    if (this.choosing.has(n)) return false;
    const { fail, labels, vars, restored } = this, out = this.out.length, resume = this.resume.length, loops = this.loops, sure = this.sure;
    this.restored = new Set(restored);
    this.fail = to;
    try { make(); this.fail = fail; return true; } catch (e) { if (e !== CHOICES) throw e; }
    Object.assign(this, { fail, labels, vars, restored, loops, sure });
    this.out.length = out;
    this.resume.length = resume;
    this.choosing.add(n);
    return false;
  }
  // a part that may be left out or comes again
  within(loop, make) {
    const { sure } = this;
    this.sure = false;
    if (loop) this.loops++;
    make();
    if (loop) this.loops--;
    this.sure = sure;
  }

  // in one level, repeats of a fixed number written out
  items(n) {
    switch (n.t) {
      case 'seq': return n.list.flatMap(x => this.items(x));
      case 'group': if (!this.caps) return this.items(n.b); break;
      case 'rep': if (n.min === n.max && n.g0 === n.g1) { const l = this.items(n.b); if (l.length * n.min <= 16) return Array(n.min).fill(l).flat(); }
    }
    return [ n ];
  }
  // the condition that they match from i + at on, null when that takes choices to come back to
  // w: how far it goes, null when that varies, only fine when looking. before: what is in front
  when(list, at = 0, before = null, look = false) {
    const place = k => k ? `i ${k < 0 ? '-' : '+'} ${Math.abs(k)}` : 'i', c = k => `s[${place(k)}]`, from = at;
    let low = at, high = at, p = at;
    for (const x of list) {
      if (x.t === 'set') p++; else if (x.t === 'move') p -= x.w; else if (x.t === 'alt') { const w = width(x); if (w === null) break; p += w; }
      low = Math.min(low, p);
      high = Math.max(high, p);
    }
    const tests = [];
    if (low < 0) tests.push(`i >= ${-low}`);
    if (high > from && high > 0) tests.push(high === 1 ? 'i < n' : `n - i >= ${high}`);
    const single = x => x?.t === 'set' && !x.full && x.r.length === 1 && x.r[0][0] === x.r[0][1];
    const word = (r, k, there) => r && within(r, WORD) ? '1' : r && !overlaps(r, WORD) ? '0' : `(${there ? there + ' && ' : ''}${this.test(WORD, c(k))} ? 1 : 0)`;
    for (let k = 0; k < list.length; k++) {
      const x = list[k];
      switch (x.t) {
        case 'set': {
          if (this.pairs(x)) return null;
          let m = k;
          while (single(list[m])) m++;
          if (m - k >= 2) { tests.push(...this.text(list.slice(k, m).map(y => y.r[0][0]), at)); at += m - k; k = m - 1; }
            else { tests.push(this.test(x.r, c(at))); at++; }
          before = list[k].r;
          break;
        }
        case 'move': at -= x.w; before = null; break;
        case 'bol': tests.push(this.re.multiline ? `(${place(at)} == 0 || RX_NL(${c(at - 1)}))` : `${place(at)} == 0`); break;
        case 'eol': tests.push(this.re.multiline ? `(${place(at)} == n || RX_NL(${c(at)}))` : `${place(at)} == n`); break;
        case 'word': case 'nword': {
          const y = list[k + 1];
          tests.push(`${word(before, at - 1, low < at ? '' : `${place(at)} > 0`)} ${x.t === 'word' ? '!=' : '=='} ${word(y?.t === 'set' ? y.r : null, at, high > at ? '' : `${place(at)} < n`)}`);
          break;
        }
        case 'look': {
          const y = this.caps && x.groups ? null : this.when(this.items(x.b), at, before, true);
          if (!y) return null;
          tests.push(`${x.neg ? '!' : ''}(${y.cond})`);
          break;
        }
        case 'alt': {
          const w = width(x), rest = list.slice(k + 1);
          if (w === null && (!look || rest.length > 2 || rest.some(y => y.t === 'alt'))) return null;
          const ways = x.list.map(y => ({ first: first(y), ...this.when([ ...this.items(y), ...w === null ? rest : [] ], at, before, look) }));
          if (ways.some(y => y.cond === undefined)) return null;
          tests.push(this.any(ways, c(at), `${place(at)} < n`));
          if (w === null) return { cond: tests.join(' && '), w };
          at += w;
          if (w) before = null;
          break;
        }
        default: return null;
      }
    }
    return { cond: tests.includes('0') ? '0' : tests.filter(x => x !== '1').join(' && ') || '1', w: at - from };
  }
  // several characters as numbers
  text(c, at) {
    if (!this.wide && c.some(x => x > 255)) return [ '0' ];
    const tests = [], w = this.wide ? 2 : 1;
    for (let p = 0; p < c.length;) {
      const left = (c.length - p) * w, size = left >= 8 ? 8 : left >= 4 ? 4 : left >= 2 ? 2 : 1;
      let v = 0n;
      for (let q = 0; q < size / w; q++) v |= BigInt(c[p + q]) << BigInt(q * w * 8);
      tests.push(`RX_LOAD${size}(s + i + ${at + p}) == 0x${v.toString(16)}ull`);
      p += size / w;
    }
    return tests;
  }
  // one of these conditions
  any(ways, c, inside) {
    const keyed = ways.filter(x => few(x.first)), join = l => l.map(x => `(${x.cond})`).join(' || ');
    if (keyed.length < 4) return `(${join(ways)})`;
    const open = join(ways.filter(x => !few(x.first)));
    return `(${open ? open + ' || ' : ''}(${inside} && ({ int ok = 0; switch (${c}) { ${this.cases(grouped(keyed), x => `ok = ${join(x.list)}; break;`)} } ok; })))`;
  }
  cases(groups, make) {
    return groups.map(g => {
      const list = g.r.flatMap(([ a, b ]) => Array.from({ length: b - a + 1 }, (_, k) => a + k)).filter(c => this.wide || c < 256);
      return list.length ? list.map(c => `case ${c}: `).join('') + make(g) : '';
    }).join(' ');
  }

  // next: what can come after, as first() says. done: nothing comes after
  gen(n, next) {
    switch (n.t) {
      case 'set':
        if (!this.pairs(n)) break;
        this.line(`{ if (i >= n) goto ${this.fail}; u32 c = s[i], l = 1; if ((c & 0xFC00) == 0xD800 && i + 1 < n && (s[i + 1] & 0xFC00) == 0xDC00) { c = 0x10000 + ((c - 0xD800) << 10) + (s[i + 1] - 0xDC00); l = 2; } if (!${this.rc.test(n.full, true, 'c', 0x10ffff)}) goto ${this.fail}; i += l; }`);
        return;
      case 'group': {
        if (!this.caps) break;
        const v = this.variable(), again = this.loops || !this.sure || this.backs;
        // the start is only kept once the group has matched
        if (this.loops) this.keep(v);
        this.line(`${v} = i;`);
        this.gen(n.b, next);
        if (again) { this.entry(true); this.line(`RX_SAVE(${n.i * 2}); RX_SAVE(${n.i * 2 + 1});`); } else this.always.add(n.i);
        this.line(`cap[${n.i * 2}] = ${v}; cap[${n.i * 2 + 1}] = i;`);
        return;
      }
      case 'back':
        this.line(`{ int a = cap[${n.i * 2}], l = a < 0 ? 0 : cap[${n.i * 2 + 1}] - a; if (l > (int)(n - i)) goto ${this.fail}; for (int k = 0; k < l; k++) if (${this.re.ci ? 'rx_lower(s[a + k]) != rx_lower(s[i + k])' : 's[a + k] != s[i + k]'}) goto ${this.fail}; i += l; }`);
        return;
      case 'look': if (!this.when([ n ])) return this.look(n); break;
      case 'alt': return this.alt(n, next);
      case 'rep': return this.rep(n, next);
    }
    this.seq([ n ], next);
  }
  // only once: other choices are dropped when it matched
  look(n) {
    const at = this.variable(), any = { r: [], eps: true, done: true };
    this.line(`${at} = i;`);
    if (n.neg) {
      const after = this.label(), body = () => this.within(false, () => this.gen(n.b, any));
      if (!this.direct(n, after, body)) {
        const depth = this.variable();
        this.line(`${depth} = sp - rx_stack;`);
        this.push('i', 0, `goto ${after};`);
        body();
        this.line(this.caps && n.groups ? `while (sp > rx_stack + ${depth}) { sp--; if (sp->id == 1000) cap[sp->extra] = (int)sp->pos; }` : `sp = rx_stack + ${depth};`);
      }
      this.line(`goto ${this.fail};\n${after}:; i = ${at};`);
      return;
    }
    const start = this.out.length, before = this.pushes;
    this.gen(n.b, any);
    if (this.pushes !== before) {
      const depth = this.variable();
      this.out.splice(start, 0, `${depth} = sp - rx_stack;`);
      this.line(this.caps && n.groups ? `{ struct rx_entry *e = rx_stack + ${depth}, *q = e; for (; e < sp; e++) if (e->id >= 1000) *q++ = *e; sp = q; }` : `sp = rx_stack + ${depth};`);
    }
    this.line(`i = ${at};`);
  }

  then(list, from, next) {
    if (from === list.length) return next;
    const f = first({ t: 'seq', list: list.slice(from) });
    return { ...f.eps ? { r: norm(f.r.concat(next.r)), eps: next.eps, end: f.end || next.end } : f, word: list[from].t === 'word' };
  }
  // when s[at] can't be what is asked for
  miss(f, at = 'i') { return f.eps ? '' : f.end ? `${at} < n && !${this.test(f.r, `s[${at}]`)}` : `${at} >= n || !${this.test(f.r, `s[${at}]`)}`; }
  // when to keep the way that goes on with next instead of f: null for always, false for never. there: s[at] is one of f
  either(f, next, at = 'i') {
    if (next.eps) return null;
    if (!f.eps && !overlaps(f.r, next.r) && !(f.end && next.end)) return false;
    const c = this.test(next.r, `s[${at}]`);
    return !f.eps && !f.end ? c : next.end ? `(${at} >= n || ${c})` : `(${at} < n && ${c})`;
  }
  seq(list, next) {
    list = list.flatMap(x => this.items(x));
    for (let k = 0; k < list.length;) {
      const before = last({ t: 'seq', list: list.slice(0, k) }), m = this.plain(list.slice(k));
      if (m) {
        const { cond, w } = this.when(list.slice(k, k + m), 0, before);
        if (cond !== '1') this.line(`if (!(${cond})) goto ${this.fail};`);
        if (w) this.line(`i ${w < 0 ? '-' : '+'}= ${Math.abs(w)};`);
        k += m;
        continue;
      }
      this.before = before;
      this.gen(list[k], this.then(list, k + 1, next));
      k++;
    }
  }

  // how many of them are plain conditions
  plain(list) {
    let m = 0;
    while (m < list.length && (list[m].t !== 'alt' || width(list[m]) !== null) && this.when([ list[m] ])) m++;
    return m;
  }
  alt(n, next) {
    const end = this.label(), blocks = [];
    const ways = n.list.map(x => {
      const items = this.items(x), m = this.plain(items), head = [];
      let k = 0;
      for (; k < m && items[k].t !== 'alt'; k++) if (items[k].t === 'set') head.push(items[k].r); else if (items[k].t === 'move') break;
      const f = k === m ? this.then(items, m, next) : { eps: true };
      return { x, items, m, first: this.then([ x ], 0, next), head, after: f.eps || f.end ? null : f.r, label: null };
    });
    const clear = (x, y) => x.some((r, i) => i < y.length && !overlaps(r, y[i])), all = x => x.after ? [ ...x.head, x.after ] : x.head;
    const apart = (x, y) => !x.first.eps && !y.first.eps && !overlaps(x.first.r, y.first.r) && !(x.first.end && y.first.end);
    // the next that could match where this one did. sure: looking at the character after it rules more of them out
    ways.forEach((w, k) => {
      const others = ways.slice(k + 1).filter(y => !apart(w, y));
      w.other = others.find(y => !clear(w.head, all(y)));
      const other = w.other && others.find(y => !clear(all(w), all(y)));
      if (w.other !== other) { w.other = other; w.sure = true; }
    });
    for (const w of ways) if (few(w.first) && blocks.at(-1)?.keyed) blocks.at(-1).list.push(w); else blocks.push({ keyed: few(w.first), list: [ w ] });
    for (const b of blocks) {
      b.groups = b.keyed && b.list.length >= 4 ? grouped(b.list) : [];
      // by the first character when there are enough of them
      if (b.groups.length < 3) b.groups = null; else for (const g of b.groups) for (const w of g.list) Object.assign(w, { group: g, block: b });
    }
    const go = (x, from) => (x.block && x.group !== from?.group ? x.block : x).label ??= this.label();
    this.within(false, () => blocks.forEach((b, k) => {
      const out = blocks[k + 1] ? () => go(blocks[k + 1].list[0]) : () => this.fail;
      if (!b.groups) return this.ways(b.list, next, out, go, end);
      if (b.label) this.line(`${b.label}:;`);
      this.line(`if (i >= n) goto ${out()};\nswitch (s[i]) { ${this.cases(b.groups, g => `goto ${go(g.list[0], g.list[0])};`)} default: goto ${out()}; }`);
      for (const g of b.groups) this.ways(g.list, next, out, go, end);
    }));
    this.line(`${end}:;`);
  }
  // one after the other
  ways(list, next, out, go, end) {
    list.forEach((w, k) => {
      const { x, items, m, first: f, other } = w, miss = list[k + 1] ? () => go(list[k + 1], w) : out;
      if (w.label) this.line(`${w.label}:;`);
      const { cond, w: far } = this.when(items.slice(0, m)), at = far ? `i ${far < 0 ? '-' : '+'} ${Math.abs(far)}` : 'i';
      const tests = cond === '1' ? [] : [ cond ];
      if (w.sure) tests.push(`${at} < n && ${this.test(w.after, `s[${at}]`)}`);
      if (tests.length) this.line(`if (!(${tests.join(' && ')})) goto ${miss()};`);
      if (!far && !f.eps) this.line(`if (${this.miss(f)}) goto ${miss()};`);
      const keep = pos => this.push(pos, 0, `goto ${go(other, w)};`), rest = items.slice(m), on = () => { if (far) this.line(`i = ${at};`); this.seq(rest, next); };
      if (other && rest.length) {
        const start = this.variable(), back = this.label();
        if (this.direct(x, back, () => { this.line(`${start} = i;`); on(); })) {
          keep(start);
          this.line(`goto ${end};\n${back}:; i = ${start}; goto ${miss()};`);
          return;
        }
      }
      if (other) keep('i');
      on();
      this.line(`goto ${end};`);
    });
  }

  rep(n, next) {
    const { min, max } = n;
    let { b } = n;
    while (b.t === 'group' && !this.caps) b = b.b;
    if (max === 0) return;
    if (b.t === 'set' && !this.pairs(b)) return this.repSet(b, n, next);
    const f = first(b), none = empty(b);
    if (min > 8 || max !== Infinity && (max > 8 || max > 1 && none)) return this.counted(n, next);
    const again = { r: norm(f.r.concat(next.r)), eps: next.eps || f.eps, end: next.end || f.end };
    for (let k = 0; k < min; k++) {
      if (k) this.clear(n);
      this.gen(b, k === min - 1 ? max > min ? again : next : f.eps ? { r: ALL, eps: true, end: true } : f);
    }
    if (max === min) return;
    if (max !== Infinity && max - min > 1) return this.rep({ ...n, min: 0, max: 1, b: { t: 'seq', list: [ b, { ...n, min: 0, max: max - min - 1 } ] } }, next);
    const loop = max === Infinity, top = this.label(), end = this.label();
    this.within(loop, () => {
      if (loop) this.line(`${top}:;`);
      const miss = this.miss(f), both = this.either(f, next), on = loop ? `goto ${top};` : `goto ${end};`;
      if (miss) this.line(`if (${miss}) goto ${end};`);
      if (n.greedy) {
        if (both !== false) {
          const at = this.variable(), back = this.label();
          if (this.direct(n, back, () => { this.line(`${at} = i;`); this.clear(n); this.gen(b, loop ? again : next); if (none) this.line(`if (i == ${at}) goto ${back};`); })) {
            this.push(at, 0, `goto ${end};`, this.either(f, next, at));
            this.line(`${on}\n${back}:; i = ${at};`);
            return;
          }
          this.push('i', 0, `goto ${end};`, both);
        }
      } else if (both !== false) {
        const body = this.label();
        if (both) this.line(`if (!${both}) goto ${body};`);
        this.push('i', 0, `goto ${body};`);
        this.line(`goto ${end};\n${body}:;`);
      }
      const v = none ? this.variable() : null;
      if (v) { if (this.loops) this.keep(v); this.line(`${v} = i;`); }
      this.clear(n);
      this.gen(b, loop ? again : next);
      if (v) this.line(`if (i == ${v}) goto ${this.fail};`);
      if (loop) this.line(on);
    });
    this.line(`${end}:;`);
  }
  counted(n, next) {
    const { b, min, max } = n, loop = this.label(), end = this.label(), f = first(b), again = { r: norm(f.r.concat(next.r)), eps: next.eps || f.eps, end: next.end || f.end };
    const c = this.variable(), v = empty(b) ? this.variable() : null, miss = this.miss(f);
    this.within(true, () => {
      this.keep(c);
      this.line(`${c} = 0;\n${loop}:;\nif (${c} >= ${min}) {`);
      if (max !== Infinity) this.line(`if (${c} >= ${max}) goto ${end};`);
      if (n.greedy) {
        if (miss) this.line(`if (${miss}) goto ${end};`);
        this.push('i', 0, `goto ${end};`);
        this.line('}');
      } else {
        const body = this.label();
        this.push('i', 0, `goto ${body};`);
        this.line(`goto ${end}; }\n${body}:;`);
      }
      this.keep(c);
      this.line(`${c}++;`);
      if (v) { this.keep(v); this.line(`${v} = i;`); }
      this.clear(n);
      this.gen(b, again);
      if (v) this.line(`if (${c} > ${min} && i == ${v}) goto ${this.fail};`);
      this.line(`goto ${loop};\n${end}:;`);
    });
  }
  // groups inside a repetition start each round unset
  clear(n) {
    if (this.caps) for (let g = n.g0 + 1; g <= n.g1; g++) {
      if (this.sure && !this.loops && !this.backs && this.always.has(g)) continue;
      this.entry(true);
      this.line(`if (cap[${g * 2}] >= 0) { RX_SAVE(${g * 2}); RX_SAVE(${g * 2 + 1}); cap[${g * 2}] = cap[${g * 2 + 1}] = -1; }`);
    }
  }

  repSet(set, n, next) {
    const { min, max } = n, t = this.test(set.r), after = this.label(), mark = n === this.lead?.n ? 'run = i;' : '', before = this.before;
    this.line('{ const u32 at = i;');
    if (n.greedy) {
      const limit = max === Infinity ? 'n' : `(n - i > ${max} ? i + ${max} : n)`;
      if (max === 1) this.line(`if (i < n && ${t}) i++;`);
        else this.line(`{ u32 e = ${limit}; ${t === '1' ? 'i = e;' : `while (i < e && ${t}) i++;`} }`);
      if (mark) this.line(mark);
      if (min) this.line(`if (i - at < ${min}) goto ${this.fail};`);
      // giving characters back only helps when what follows can match one, and inside a word is no \b
      const even = r => r && (within(r, WORD) || !overlaps(r, WORD));
      if (next.done || !next.eps && !overlaps(set.r, next.r) || next.word && even(set.r) && (min || even(before) && even(before.concat(set.r)))) return this.line('}');
      const back = !next.eps ? this.test(next.r, 's[i - 1]') : null, id = this.resume.length;
      this.entry();
      this.resume.push(back ? `while (i > x && !${back}) i--; if (i <= x) goto bt; i--; if (i > x) RX_PUSH(${id}, i, x); goto ${after};` : `i--; if (i > x) RX_PUSH(${id}, i, x); goto ${after};`);
      this.line(`if (i > at${min ? ` + ${min}` : ''}) RX_PUSH(${id}, i, at + ${min});`);
    } else {
      for (let k = 0; k < min; k++) this.line(`if (i >= n || !${t}) goto ${this.fail}; i++;`);
      if (max === min) return this.line('}');
      const id = this.resume.length;
      this.entry();
      if (max === Infinity && !next.eps) {
        // on to where what follows can match
        const scan = this.label();
        this.resume.push(`if (i >= n || !${t}) { ${mark} goto bt; } i++; goto ${scan};`);
        this.line(`${scan}:; while (i < n && !${this.test(next.r)}) { if (!${t}) { ${mark} goto bt; } i++; }`);
        if (!next.end) this.line(`if (i >= n) { ${mark} goto bt; }`);
        this.line(`RX_PUSH(${id}, i, 0);`);
      } else {
        this.resume.push(`if (i >= n || !${t}${max === Infinity ? '' : ` || i - x >= ${max}`}) { ${mark} goto bt; } i++; RX_PUSH(${id}, i, x); goto ${after};`);
        this.line(`RX_PUSH(${id}, i, at);`);
      }
    }
    this.line(`}\n${after}:;`);
  }
  varSlot(v) { const k = +v.slice(1); this.restored.add(k); return k; }
  // a run that all matches take from their first characters on, after at most w others: when it led to nothing, starting inside of it doesn't either
  running() {
    if (this.backs || this.sticky) return null;
    const list = [], open = n => n.t === 'seq' ? n.list.forEach(open) : n.t === 'group' ? open(n.b) : list.push(n);
    open(this.re.ast);
    const k = list.findIndex(x => x.t === 'rep' && x.max === Infinity && x.b.t === 'set' && !x.b.full), n = list[k], y = list[k - 1];
    if (!n || !n.min && !(y?.t === 'set' && !y.full && within(y.r, n.b.r))) return null;
    const [ a, w ] = span({ t: 'seq', list: list.slice(0, n.min ? k : k - 1) });
    return w - a <= 1 ? { n, w } : null;
  }

  write(name) {
    const { ast, groups } = this.re;
    // the start of the text is tried without a look at the character there when that says more about all other places
    const rest = this.re.multiline ? ast : later(ast), anchor = !rest, f = first(rest ?? ast);
    if (!anchor) this.lead = this.running();
    this.gen(ast, { r: [], eps: true, done: true });
    const body = this.out.join('\n');
    const CH = this.wide ? 'u16' : 'u8';
    const vars = [ ...Array(this.vars).keys() ].map(k => 'g' + k + ' = 0');
    let s = `static ${this.wide ? 'PORF_COLD ' : ''}int ${name}(const ${CH} *s, u32 n, u32 from) {\nu32 i, start = from; int *cap = rx_cap;${vars.length ? ` u32 ${vars.join(', ')};` : ''}\n`;
    if (this.pushes) s += 'struct rx_entry *sp = rx_stack;\n';
    if (this.lead) s += 'u32 run = 0;\n';
    const vector = !anchor && !this.sticky && !f.eps && !f.end ? this.vector(rest) : null;
    const apart = !anchor && !this.sticky && (vector?.front || JSON.stringify(rest) !== JSON.stringify(ast));
    if (vector) s += `u32 base = ${apart ? '-15' : 0}; u64 mask = 0;\n`;
    s += `${apart ? 'if (!start) goto here;\n' : ''}goto first;\n`;
    s += this.pushes ? `bt:\nif (sp != rx_stack) {\nsp--; i = sp->pos; u32 x = sp->extra;\nswitch (sp->id) {\n${this.resume.map((c, k) => `case ${k}: ${c}`).join('\n')}\n${`case 1000: cap[x] = (int)i; goto bt;\n${[ ...this.restored ].map(k => `case ${1001 + k}: g${k} = i; goto bt;`).join('\n')}\n`}}\nfull: porf_throw_text(${TYPES.rangeerror}, "Maximum call stack size exceeded");\n__builtin_unreachable();\n}\n` : 'bt:\n';
    if (this.lead) s += `if (run > start${this.lead.w ? ` + ${this.lead.w}` : ''}) { start = run + 1${this.lead.w ? ` - ${this.lead.w}` : ''}; goto first; }\n`;
    const scalar = f.eps ? '' : `while (start < n && !${this.rc.test(f.r, this.wide, 's[start]')}) start++;\n`;
    if (anchor || this.sticky) s += 'return 0;\nfirst:\n' + (anchor ? 'if (start) return 0;\n' : '');
      else if (vector) {
        // reads past the end of a string stay inside the heap
        s += `#if RX_VECTOR\nwhile (!mask) {\nif (0) { first: base = start; } else base += 16;\nif (base >= n) return 0;\nmask = RX_MASK(${vector.code});\nif (n - base < 16) mask &= (1ull << (n - base) * RX_LANE) - 1;\n}\nstart = base + __builtin_ctzll(mask) / RX_LANE; mask &= mask - 1;\n#else\nstart++;\nfirst:\n${scalar}if (start >= n) return 0;\n#endif\n`;
      } else s += `start++;\nfirst:\n${scalar}if (start ${f.eps || f.end ? '>' : '>='} n) return 0;\n`;
    s += `${apart ? 'here:\n' : ''}i = start;\n`;
    // not in the middle of a character
    if (this.wide && this.re.unicode) s += 'if (start && start < n && (s[start] & 0xFC00) == 0xDC00 && (s[start - 1] & 0xFC00) == 0xD800) goto bt;\n';
    const unset = this.caps ? Array.from({ length: groups }, (_, k) => k + 1).filter(k => !this.always.has(k)) : [];
    if (unset.length > 4) s += `for (int k = 2; k < ${groups * 2 + 2}; k++) cap[k] = -1;\n`;
      else for (const k of unset) s += `cap[${k * 2}] = cap[${k * 2 + 1}] = -1;\n`;
    s += body.replace(/RX_SAVE(_VAR)?\([^)]*\);/g, x => this.pushes ? x : '') + `\ncap[0] = start; cap[1] = i; return 1;\n}`;
    return s;
  }
  // tests 16 starts at once, null when that doesn't rule out enough. front: it looks at the character before them
  vector(ast) {
    const list = opened(ast), all = [ openings(list), [ list ] ].map(ways => {
      const x = ways.map(w => this.rare(places(w, this.wide)));
      return { p: x.reduce((p, y) => p + y.p, 0), cost: x.reduce((n, y) => n + y.cost, 0), front: x.some(y => y.front), code: x.map(y => y.code) };
    }).filter(x => x.p < 0.6);
    if (!all.length) return null;
    const best = all.reduce((x, y) => y.p + 0.004 * y.cost < x.p + 0.004 * x.cost ? y : x);
    return { front: best.front, code: best.code.reduce((q, t) => `RX_OR(${q}, ${t})`) };
  }
  // up to three places where only few characters fit
  rare(places) {
    const list = places.map(({ k, r }) => {
      const low = r.filter(x => x[0] < 256).map(([ a, b ]) => [ a, Math.min(b, 255) ]);
      // wide characters are narrowed to 0 or 255
      if (this.wide && r.some(x => x[1] > 255)) low.push([ 0, 0 ], [ 255, 255 ]);
      r = norm(low);
      const x = among(r, `RX_V${this.wide ? 2 : 1}(s + base ${k < 0 ? '-' : '+'} ${Math.abs(k)})`);
      return x.cost ? { k, p: share(r), ...x } : { p: 1 };
    }).filter(x => x.p < 0.6 && x.cost <= 4).sort((x, y) => x.p * (8 + x.cost) - y.p * (8 + y.cost));
    if (!list.length) return { p: 1, cost: 0, code: null };
    const out = [ list[0] ];
    let p = list[0].p;
    for (const x of list.slice(1)) if (out.length < 3 && p * (1 - x.p) > 0.004 * x.cost) { out.push(x); p *= x.p; }
    return { p, cost: out.reduce((n, x) => n + x.cost, 0), front: out.some(x => x.k < 0), code: out.map(x => x.code).reduce((q, t) => `RX_AND(${q}, ${t})`) };
  }
}

export const hasNames = source => /\(\?<(?![=!])/.test(source);
// the groups that take part in all of its matches
const always = n => {
  switch (n.t) {
    case 'group': return [ n.i, ...always(n.b) ];
    case 'seq': return n.list.flatMap(always);
    case 'rep': return n.min ? always(n.b) : [];
    case 'look': return n.neg ? [] : always(n.b);
  }
  return [];
};
const compilable = new Map();
// false, or its groups
export const canMatch = (source, flags) => {
  const key = flags + '/' + source;
  let r = compilable.get(key);
  if (r === undefined) {
    try {
      const re = parse(source, flags);
      new Matcher(new RegexCompiler(), re, true, true, flags.includes('y')).write('x');
      r = re.groups < 127 && { count: re.groups, names: re.names, always: new Set(always(re.ast)) };
    } catch { r = false; }
    compilable.set(key, r);
  }
  return r;
};

// what an expression without any choices looks for, null for all others. __Porffor_regex_textBlob does the same at run time
const CONTROLS = { t: '\t', n: '\n', v: '\v', f: '\f', r: '\r' };
export const textOf = (source, flags) => {
  const sign = /[uv]/.test(flags) ? '[\\^$\\\\.*+?()[\\]{}|/]' : '[!-/:-@[-^`{-~]';
  if (source.length > 1023 || flags.includes('i') && /[a-z\x80-\uffff]/i.test(source) || /[uv]/.test(flags) && /[\ud800-\udfff]/.test(source)) return null;
  // without u and v ], } and { stand for themselves, where no quantifier can begin
  const plain = /[uv]/.test(flags) ? '[^^$\\\\.*+?()[\\]{}|\\0]' : '[^^$\\\\.*+?()[{|\\0]|\\{(?!\\d)';
  if (!new RegExp(`^(?:${plain}|\\\\(?:[tnvfr]|${sign}))+$`).test(source)) return null;
  return source.replace(/\\(.)/g, (_, c) => CONTROLS[c] ?? c);
};

export const REGEX = `
struct rx_entry { u32 id, pos, extra; };
#define RX_DEPTH 2000000
static struct rx_entry rx_stack[RX_DEPTH + 8];
static int rx_cap[256];
#define RX_PUSH(k, p, e) do { if (UNLIKELY(sp >= rx_stack + RX_DEPTH)) goto full; sp->pos = (p); sp->extra = (e); sp->id = (k); sp++; } while (0)
#define RX_SAVE(k) RX_PUSH(1000, (u32)cap[k], k)
#define RX_SAVE_VAR(k) RX_PUSH(1001 + k, g##k, 0)
#define RX_NL(c) ((c) == 10 || (c) == 13 || ((c) >> 1) == 0x1014)
#if defined(__SSE2__) && !defined(__TINYC__)
#define RX_VECTOR 1
#define RX_LANE 1
#define RX_V1(p) _mm_loadu_si128((const __m128i*)(p))
#define RX_V2(p) _mm_packus_epi16(RX_V1(p), RX_V1((p) + 8))
#define RX_SET(x) _mm_set1_epi8((char)(x))
#define RX_EQ(a, b) _mm_cmpeq_epi8(a, b)
#define RX_SUB(a, b) _mm_sub_epi8(a, b)
#define RX_MOST(a, b) _mm_cmpeq_epi8(_mm_min_epu8(a, b), a)
#define RX_OR(a, b) _mm_or_si128(a, b)
#define RX_AND(a, b) _mm_and_si128(a, b)
#define RX_NOT(a) _mm_andnot_si128(a, _mm_set1_epi8(-1))
#define RX_MASK(a) (u32)_mm_movemask_epi8(a)
#define RX_MASKS(a, b, c, d) ((u64)RX_MASK(a) | (u64)RX_MASK(b) << 16 | (u64)RX_MASK(c) << 32 | (u64)RX_MASK(d) << 48)
#elif defined(__aarch64__) && !defined(__TINYC__)
#include <arm_neon.h>
#define RX_VECTOR 1
#define RX_LANE 4
#define RX_V1(p) vld1q_u8((const u8*)(p))
#define RX_V2(p) vcombine_u8(vqmovn_u16(vld1q_u16(p)), vqmovn_u16(vld1q_u16((p) + 8)))
#define RX_SET(x) vdupq_n_u8(x)
#define RX_EQ(a, b) vceqq_u8(a, b)
#define RX_SUB(a, b) vsubq_u8(a, b)
#define RX_MOST(a, b) vcleq_u8(a, b)
#define RX_OR(a, b) vorrq_u8(a, b)
#define RX_AND(a, b) vandq_u8(a, b)
#define RX_NOT(a) vmvnq_u8(a)
#define RX_MASK(a) (vget_lane_u64(vreinterpret_u64_u8(vshrn_n_u16(vreinterpretq_u16_u8(a), 4)), 0) & 0x8888888888888888ull)
static inline __attribute__((always_inline)) u64 RX_MASKS(uint8x16_t a, uint8x16_t b, uint8x16_t c, uint8x16_t d) {
  const uint8x16_t bit = { 1, 2, 4, 8, 16, 32, 64, 128, 1, 2, 4, 8, 16, 32, 64, 128 };
  a = vpaddq_u8(vpaddq_u8(vandq_u8(a, bit), vandq_u8(b, bit)), vpaddq_u8(vandq_u8(c, bit), vandq_u8(d, bit)));
  return vgetq_lane_u64(vreinterpretq_u64_u8(vpaddq_u8(a, a)), 0);
}
#endif
#define RX_LOAD1(p) (*(const u8*)(p))
#define RX_LOAD2(p) ({ u16 _v; memcpy(&_v, (p), 2); _v; })
#define RX_LOAD4(p) ({ u32 _v; memcpy(&_v, (p), 4); _v; })
#define RX_LOAD8(p) ({ u64 _v; memcpy(&_v, (p), 8); _v; })
static inline __attribute__((always_inline)) u32 rx_lower(u32 c) { return (c >= 'A' && c <= 'Z') || (c >= 0xC0 && c <= 0xDE && c != 0xD7) ? c | 32 : c; }
static int rx_in(const u32 (*r)[2], u32 n, u32 c) { if (c > r[n - 1][1]) return 0; u32 lo = 0; while (lo < n) { const u32 m = (lo + n) / 2; if (r[m][1] < c) lo = m + 1; else n = m; } return r[lo][0] <= c && r[lo][1] >= c; }
typedef int (*rx_fn)(u64 s, u32 from);
// between the halves of a pair: before it
static NOINLINE u32 rx_whole(u64 s, u32 from) { const u16 *c = (const u16*)SCHARS(s) + from; return SWIDE(s) && from && from < SLEN(s) && (c[0] & 0xFC00) == 0xDC00 && (c[-1] & 0xFC00) == 0xD800 ? from - 1 : from; }
static u64 rx_group(u64 s, int k) { return rx_cap[k * 2] < 0 ? JV_UNDEFINED_BITS : str_sub(s, rx_cap[k * 2], rx_cap[k * 2 + 1]); }
static NOINLINE u32 rx_array(u64 s, u32 cid, u32 size, u32 kind, u32 n) {
  int cap[256];
  memcpy(cap, rx_cap, n * 8);
  u32 a = arr_new(cid, size, kind, n, (n + 1) & ~1u);
  if (size > 24) { M(Any_int, a, 16) = cap[0]; M(Raw8, a, 24) = s; WB(a, 24); }
  for (u32 k = 0; k < n; k++) {
    const u64 x = cap[k * 2] < 0 ? JV_UNDEFINED_BITS : str_sub(s, cap[k * 2], cap[k * 2 + 1]);
    const u32 e = ELS(a);
    M(Raw8, e, 8 + k * 8) = x; WBA(a, e, 8 + k * 8);
  }
  return a;
}
// for expressions that take runs of some characters or single ones: finds all matches in a text of bytes
typedef u32 (*rx_every)(const u8 *s, u32 n);
// the bits of at are where they begin and end, counted from i
static inline __attribute__((always_inline)) u32 rx_put(u32 k, u32 i, u64 at) {
  if (!at) return k;
  if (k + 66 > str_spot_room) str_spots_more(k + 66);
  i32 *p = str_spots + k;
  k += (u32)__builtin_popcountll(at);
  for (; at; p += 4) for (u32 j = 0; j < 4; j++, at &= at - 1) p[j] = (i32)(i + (u32)__builtin_ctzll(at));
  return k;
}
// in: the last one goes on until the end. least: shorter ones don't count
static NOINLINE u32 rx_runs(u32 k, u64 in, u32 n, u32 least) {
  i32 *const p = str_spots;
  u32 r = 0;
  if (in) p[k++] = (i32)n;
  if (least == 1) return k / 2;
  for (u32 i = 0; i < k; i += 2) {
    const i32 from = p[i], to = p[i + 1];
    p[r] = from; p[r + 1] = to;
    r += (u32)(to - from) >= least ? 2 : 0;
  }
  return r / 2;
}
// the places of the first matches in str_spots, each with this many groups: the first is the whole match. split: only those that split takes
static NOINLINE u32 rx_spots(rx_fn f, rx_every every, u64 s, u32 from, u32 most, u32 groups, int split) {
  const u32 n = SLEN(s);
  u32 count = 0, k = 0, last = 0;
  if (every && !SWIDE(s) && !from && most == -1 && groups == 1) return every(SCHARS(s), n);
  while (count < most && from <= n && f(s, from)) {
    const u32 a = rx_cap[0], b = rx_cap[1];
    from = a == b ? b + 1 : b;
    if (split) {
      if (a >= n) break;
      if (a == b && b == last) continue;
      last = b;
    }
    if (k + groups * 2 > str_spot_room) str_spots_more(k + groups * 2);
    for (u32 end = k + groups * 2, i = 0; k < end; k++, i++) str_spots[k] = rx_cap[i];
    count++;
  }
  return count;
}
// groups: 0 when there is no $ in the text to
static NOINLINE u64 rx_replace(rx_fn f, rx_every every, u64 s, u64 to, int global, u32 groups) {
  const int refers = groups && str_has_unit(to, '$');
  if (!refers) groups = 1;
  const u32 count = rx_spots(f, every, s, 0, global ? -1 : 1, groups, 0);
  return count ? str_fill(s, to, count, groups * 2, refers) : s;
}
static NOINLINE void rx_each(rx_fn f, u64 s, int global) {
  u32 from = 0, n = SLEN(s);
  while (from <= n && f(s, from) && global) from = rx_cap[1] == rx_cap[0] ? rx_cap[1] + 1 : rx_cap[1];
}
static NOINLINE u32 rx_all(rx_fn f, rx_every every, u64 s, u32 cid, u32 size) {
  const u32 count = rx_spots(f, every, s, 0, -1, 1, 0);
  if (!count) return 0;
  const u32 a = cuts_array(cid, size, count);
  if (count * 2 + 2 > str_spot_room) str_spots_more(count * 2 + 2);
  str_parts(a, s, count, str_spots[0], str_spots + 1);
  return a;
}
static NOINLINE u32 rx_split(rx_fn f, rx_every every, u64 s, u32 cid, u32 size, u32 groups) {
  const u32 n = SLEN(s);
  if (!n && f(s, 0)) return arr_new(cid, size, ELBOX, 0, 1);
  const u32 count = n ? rx_spots(f, every, s, 0, -1, groups, 1) : 0, parts = count * groups + 1;
  if (!count) return str_alone(s, cid, size);
  if (groups == 1) {
    const u32 a = cuts_array(cid, size, parts);
    if (parts * 2 > str_spot_room) str_spots_more(parts * 2);
    str_spots[parts * 2 - 2] = (i32)n;
    str_parts(a, s, parts, 0, str_spots);
    return a;
  }
  const u32 a = arr_new(cid, size, ELBOX, 0, parts | 1), e = ELS(a);
  const i32 *p = str_spots;
  for (u32 k = 0, i = 0, at = 0; k < parts; k++) {
    const u64 x = i ? p[i * 2] < 0 ? JV_UNDEFINED_BITS : str_sub(s, p[i * 2], p[i * 2 + 1]) : str_sub(s, at, k + 1 < parts ? (u32)p[0] : n);
    M(Raw8, e, 8 + k * 8) = x; WBA(a, e, 8 + k * 8);
    if (++i == groups && k + 1 < parts) { at = p[1]; p += groups * 2; i = 0; }
  }
  LEN(a) = parts;
  return a;
}
`;
