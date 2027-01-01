// a text of one character that is only looked at stays the number of that: -1 is undefined, -2 the empty text,
// above 0xffff it's a pair of units, as loops over texts give them.
// for all other code it is a text, made where it's needed as one
import { AV, S, U, NUM, NZ, NIL, constOf, toNumber, withFlags } from '../analyze/value.js';

const CHARS = `
static inline __attribute__((always_inline)) int chr_at(u64 s, i64 i, int none) { return LIKELY((u64)i < SLEN(s)) ? (int)str_unit(s, (u32)i) : none; }
static inline __attribute__((always_inline)) int chr_point(u64 s, u32 i) {
  if (LIKELY(!SWIDE(s))) return SCHARS(s)[i];
  const u16 *p = (const u16*)SCHARS(s) + i;
  return (p[0] & 0xfc00) == 0xd800 && i + 1 < SLEN(s) && (p[1] & 0xfc00) == 0xdc00 ? (p[0] << 10) + p[1] - 0x35fdc00 : p[0];
}
static inline __attribute__((always_inline)) int chr_code(u64 s, i64 i) { return LIKELY((u64)i < SLEN(s)) ? chr_point(s, (u32)i) : -1; }
static inline int chr_unit(int c) { return c > 0xffff ? 0xd7c0 + (c >> 10) : c; }
static NOINLINE u64 chr_pair(int c) {
  const u32 p = str_new(2, 1);
  ((u16*)(MEM + p + 4))[0] = (u16)chr_unit(c);
  ((u16*)(MEM + p + 4))[1] = (u16)(0xdc00 | (c & 0x3ff));
  return STR_B(p, 1);
}
static u64 chr_box(int c) { return LIKELY(c >= 0) ? str_char((u32)c) : c == -1 ? JV_UNDEFINED_BITS : EMPTY_B; }
static u64 chr_text(int c) { return LIKELY(c <= 0xffff) ? chr_box(c) : chr_pair(c); }
static int chr_cmp(u64 s, int c) { return c == -2 ? SLEN(s) != 0 : c > 0xffff ? str_cmp(s, chr_pair(c)) : str_cmp_char(s, c); }
static int chr_of(u64 x) {
  if (!ISSTR(x)) return -1;
  if (!SLEN(x)) return -2;
  const int c = chr_point(x, 0);
  return SLEN(x) == 1 + (u32)(c > 0xffff) ? c : -3;
}
// in the order of their units
static inline i64 chr_rank(int c) { return (i64)chr_unit(c) * 65536 + (c > 0xffff ? 0xdc00 | (c & 0x3ff) : 0); }`;

const HOLDS = new Set([ 'getelem', 'callm', 'phi', 'refine', 'toprim' ]);
const holds = i => HOLDS.has(i.op) || i.op === 'rt' && i.x.name === 'itervalue';
const passes = i => i.op === 'phi' || i.op === 'refine' || i.op === 'toprim';
// what a value is compared with to know more of it isn't read
const reads = (i, x) => i.op !== 'refine' || i.a[0] === x;
const only = (av, f) => av instanceof AV && !(av.f & ~f) && !av.o.length;
const numberOf = av => {
  const k = constOf(av);
  if (!k || typeof k.v !== 'string' && k.v !== undefined) return null;
  const c = k.v ? k.v.codePointAt(0) : k.v === undefined ? -1 : -2;
  return k.v?.length > 1 + (c > 0xffff) ? null : c;
};
const TURNED = { __proto__: null, '<': '>', '<=': '>=', '>': '<', '>=': '<=' };

// one pair of parentheses around everything
export const whole = code => { let n = 0; for (let i = 0; i < code.length; i++) if (code[i] === '(') n++; else if (code[i] === ')' && !--n) return i === code.length - 1; return false; };

export default B => {
  const inputs = (b, i) => i.op === 'phi' ? i.a.filter((x, n) => b.v.edges[i.b.first + n]) : [ i.a[0] ];
  B.mayBeChar = function (i) {
    if (!holds(i) || i.t || !this.used.has(i) || this.isConst(i) || this.c.appends?.has(i)) return false;
    const av = this.av(i);
    if (!only(av, S | U) || !(av.f & S)) return false;
    if (passes(i)) return true;
    if (i.op === 'rt') return this.overText(i);
    if (this.isGeneral(i)) return false;
    if (i.op === 'callm') return /^(charA|a)t$/.test(i.x.key) ? this.ofText(i, withFlags(this.av(i.a[0]), ~NIL)) : /^from(CharCode|CodePoint)$/.test(i.x.key) && i.a.length === 2 && this.givesChar(i);
    const k = this.av(i.a[1]), o = this.fast ? this.a.likely(this.av(i.a[0]), i, k) : this.av(i.a[0]);
    return only(k, NUM | NZ) && only(o, S | NIL) && (o.f & S) !== 0;
  };
  B.givesChar = function (i) {
    const [ o, k ] = i.a.map(x => this.av(x));
    if (o.f || o.o.length !== 1 || o.o[0].native !== 'String' || !only(k, NUM | NZ)) return false;
    const f = this.a.lookup(o.o[0], i.x.key);
    return !f.f && f.o.length === 1 && f.o[0].native === 'String.' + i.x.key;
  };
  // those that get to each other are all numbers or none is
  B.char = function (i) {
    if (!holds(i) || !this.used) return false;
    const known = this.chars.get(i);
    if (known !== undefined) return known;
    if (!this.mayBeChar(i)) { this.chars.set(i, false); return false; }
    const may = new Set([ i ]), near = x => [ ...passes(x) ? inputs(this, x) : [], ...x.uses.filter(u => passes(u) && reads(u, x)) ];
    for (const x of may) {
      if (this.mayBeChar(x)) { for (const y of near(x)) if (holds(y) && !this.chars.has(y)) may.add(y); } else this.chars.set(x, false);
    }
    const is = x => may.has(x) && !this.chars.has(x);
    for (let more = true; more;) {
      more = false;
      for (const x of may) if (is(x) && passes(x) && !inputs(this, x).every(y => is(y) || numberOf(this.av(y)) !== null)) { this.chars.set(x, false); more = true; }
    }
    if (!is(i)) return false;
    const all = new Set([ i ]);
    for (const x of all) for (const y of near(x)) if (is(y)) all.add(y);
    if (!this.loops) this.findLoops();
    const depthOf = x => this.depths[x.b.id] ?? 0;
    let depth = -1, looks = 0, texts = 0;
    for (const x of all) if (!passes(x)) depth = Math.max(depth, depthOf(x));
    for (const x of all) for (const u of x.uses) {
      if (all.has(u) || !reads(u, x)) continue;
      const at = u.op === 'typeof' && !this.used.has(u) ? u.uses : [ u ];
      for (const y of at) if (this.used.has(y)) { if (this.looksAt(y, x)) looks++; else texts += depthOf(y) > depth ? Infinity : 1; }
    }
    const pairs = [ ...all ].some(x => x.op === 'rt' || x.op === 'callm' && x.x.key === 'fromCodePoint' && !(toNumber(this.av(x.a[1])).hi < 65536) || passes(x) && inputs(this, x).some(y => numberOf(this.av(y)) > 0xffff));
    const r = depth >= 0 && looks > 0 && (texts < 2 || texts <= looks) && (pairs ? 'pairs' : 'units');
    for (const x of all) this.chars.set(x, r);
    return r;
  };
  // it does with the number of x
  B.looksAt = function (i, x) {
    if (this.typeTest(i)) return true;
    switch (i.op) {
      case 'br': return true;
      case 'un': return i.x === '!';
      case 'getprop': return i.x === 'length' && this.av(x).f === S;
      case 'callm': return i.a[0] === x && /^(charCode|codePoint)At$/.test(i.x.key) && this.ofText(i, this.av(x)) && (i.a.length < 2 || constOf(this.av(i.a[1]))?.v === 0) && !this.isGeneral(i);
      case 'bin': {
        const y = this.av(i.a[i.a[0] === x ? 1 : 0]);
        return i.x === '+' ? only(this.av(i), S) && i.a.some(z => only(this.av(z), S)) : /^[!=]==$/.test(i.x) || only(y, /^[!=]=$/.test(i.x) ? S | NIL : S | U) && /^([!=]=|[<>]=?)$/.test(i.x);
      }
    }
    return false;
  };
  // what needs one as a text makes it once
  B.makeTexts = function (i) {
    if (this.folded.has(i)) return;
    const need = x => {
      if (this.made.has(x)) return;
      if (this.folded.has(x)) {
        if (!this.keyPlace(x)) return x.a.forEach(need);
        if (!this.asPlace(i, x)) this.made.set(x, this.temp('const u64', this.keyText(x).code));
        return;
      }
      if (this.char(x) && !this.looksAt(i, x) && !(passes(i) && this.char(i))) this.made.set(x, this.temp('const u64', this.textOf(x)));
      if (this.sliced(x) && !this.looksIn(i, x) && !(passes(i) && this.sliced(i))) this.made.set(x, this.ownText(x));
    };
    for (const x of this.operandsOf(i)) if (reads(i, x)) need(x);
  };
  B.withChars = function (code) {
    if (!this.em.extra.some(x => x.text === CHARS)) this.em.extra.push({ text: CHARS });
    return code;
  };
  B.textOf = function (x, code = 'v' + x.id) { return this.withChars(`chr_${this.char(x) === 'pairs' ? 'text' : 'box'}(${code})`); };
  B.charAt = function (v, at, none) { return this.withChars(`chr_box(${v.slice ? `slice_unit(${v.slice}` : `chr_at(${this.str(v)}`}, ${at}, ${none}))`); };
  // the number of a text there is C for
  B.charOf = function (code) {
    const at = /^chr_(box|text)\(/.exec(code)?.[0].length;
    return at && whole(code.slice(at - 1)) ? code.slice(at, -1) : this.withChars(`chr_of(${code})`);
  };
  B.charIn = function (x, code) { const n = this.char(x) ? 'v' + x.id : numberOf(this.av(x)); return n === null ? this.charOf(code) : String(n); };
  // undefined is neither below nor above any
  B.compareChars = function (op, a, b) {
    const [ x, y ] = [ a, b ].map(v => v.char ?? numberOf(v.av)), eq = op[0] === '=' || op[0] === '!', not = op[0] === '!' ? '!' : '';
    if (x === null) return this.compareChars(eq ? op : TURNED[op], b, a);
    const may = (v, n) => v.av.f & U ? `${n} != -1 && ` : '';
    if (y !== null) {
      if (eq) return `(${x} ${op[0]}= ${y})`;
      const first = [ a, b ].some(v => v.pairs || numberOf(v.av) > 0xffff) && !(x < 0xd800 || y < 0xd800);
      const [ p, q ] = first ? [ x, y ].map(c => this.withChars(`chr_rank(${c})`)) : [ x, y ];
      return `(${may(a, x)}${may(b, y)}${p} ${op} ${q})`;
    }
    const loose = eq && op.length === 2;
    if (!eq && !only(b.av, S | U) || loose && !only(b.av, S | NIL)) return null;
    const t = this.em.conv(b, 'box');
    if (!eq) return `(${may(a, x)}${b.av.f & U ? `ISSTR(${t}) && ` : ''}${this.withChars('chr_cmp')}(${t}, ${x}) ${TURNED[op]} 0)`;
    const k = constOf(b.av);
    if (k) return k.v === null && loose ? `(${x} ${op[0]}= -1)` : not ? '1' : '0';
    this.withChars();
    return only(b.av, loose ? S | NIL : S | U) ? `(chr_of(${t}) ${op[0]}= ${x})` : `${not}(ISSTR(${t}) ? chr_of(${t}) == ${x} : ${a.av.f & U ? `${x} == -1 && ${t} == JV_UNDEFINED_BITS` : '0'})`;
  };
};
