// a part of a text that is only looked at stays where it is: the text it's from, where it starts and how long it is.
// for all other code it is a text, made once where it's needed as one
import { AV, S, U, O, NUM, NZ, NIL, BOOL, ARGS, constOf, withFlags } from '../analyze/value.js';
import { hex } from './heap.js';
import { whole } from './chars.js';

// it is a text of its own when it's as long as what it's from
const SLICES = `
static inline __attribute__((always_inline)) slice slice_of(u64 s) { return (slice){ s, 0, SLEN(s) }; }
static inline __attribute__((always_inline)) slice slice_between(u64 s, u32 from, u32 to) { return (slice){ s, from, to - from }; }
static inline __attribute__((always_inline)) slice slice_from(slice v, u32 from, u32 to) { return (slice){ v.s, v.at + from, to > from ? to - from : 0 }; }
static NOINLINE u64 slice_new(slice v) { return str_sub(v.s, v.at, v.at + v.n); }
static inline __attribute__((always_inline)) u64 slice_text(slice v) { return v.n == SLEN(v.s) ? v.s : slice_new(v); }
static inline __attribute__((always_inline)) const u8 *slice_chars(slice v) { return SCHARS(v.s) + v.at; }
static inline __attribute__((always_inline)) int slice_unit(slice v, i64 i, int none) { return LIKELY((u64)i < v.n) ? (int)str_unit(v.s, v.at + (u32)i) : none; }
static inline __attribute__((always_inline)) int slice_point(slice v, i64 i) {
  const int c = slice_unit(v, i, -1), d = (c & ~0x3ff) == 0xd800 ? slice_unit(v, i + 1, 0) : 0;
  return (d & 0xfc00) == 0xdc00 ? (c << 10) + d - 0x35fdc00 : c;
}
static inline __attribute__((always_inline)) slice slice_slice_at(slice v, i64 a, i64 b) { return slice_from(v, clampw(a < 0 ? a + v.n : a, v.n), clampw(b < 0 ? b + v.n : b, v.n)); }
static inline __attribute__((always_inline)) slice slice_substring_at(slice v, i64 a, i64 b) {
  const u32 x = clampw(a, v.n), y = clampw(b, v.n);
  return x < y ? slice_from(v, x, y) : slice_from(v, y, x);
}
static slice slice_slice(slice v, double a, double b) {
  a = a != a ? 0 : trunc(a); b = b != b ? 0 : trunc(b);
  return slice_from(v, clampi(a < 0 ? a + v.n : a, v.n), clampi(b < 0 ? b + v.n : b, v.n));
}
static slice slice_substring(slice v, double a, double b) {
  const u32 x = clampi(a, v.n), y = clampi(b, v.n);
  return x < y ? slice_from(v, x, y) : slice_from(v, y, x);
}
static slice slice_substr(slice v, double a, double l) {
  a = a != a ? 0 : trunc(a); l = l != l ? 0 : trunc(l);
  if (a < 0) a = a + v.n < 0 ? 0 : a + v.n;
  return slice_from(v, clampi(a, v.n), clampi(a + (l > 0 ? l : 0), v.n));
}
// 1 for the start, 2 for the end
static slice slice_trim(slice v, int ends) {
  u32 a = v.at, b = a + v.n;
  if (LIKELY(!SWIDE(v.s))) {
    const u8 *x = SCHARS(v.s);
    if (ends & 1) while (a < b && is_space(x[a])) a++;
    if (ends & 2) while (b > a && is_space(x[b - 1])) b--;
  } else {
    if (ends & 1) while (a < b && is_space(str_unit(v.s, a))) a++;
    if (ends & 2) while (b > a && is_space(str_unit(v.s, b - 1))) b--;
  }
  return (slice){ v.s, a, b - a };
}
static NOINLINE int slice_eq_slow(slice v, slice w) {
  const int wide = SWIDE(v.s);
  if (wide == SWIDE(w.s)) return !memcmp(SCHARS(v.s) + ((size_t)v.at << wide), SCHARS(w.s) + ((size_t)w.at << wide), (size_t)v.n << wide);
  for (u32 i = 0; i < v.n; i++) if (str_unit(v.s, v.at + i) != str_unit(w.s, w.at + i)) return 0;
  return 1;
}
static inline __attribute__((always_inline)) int slice_eq(slice v, slice w) {
  if (v.n != w.n) return 0;
  if (LIKELY(!SWIDE(v.s & w.s))) {
    if ((str_word(v.s, v.at) ^ str_word(w.s, w.at)) & (v.n < 8 ? (1ull << v.n * 8) - 1 : ~0ull)) return 0;
    if (v.n <= 8) return 1;
  }
  return slice_eq_slow(v, w);
}
static NOINLINE int slice_same(slice v, u64 x) { return ISSTR(x) && slice_eq(v, slice_of(x)); }
static NOINLINE int slice_is_wide(slice v, u64 text) {
  for (u32 i = 0; i < v.n; i++) if (str_unit(v.s, v.at + i) != (u8)(text >> i * 8)) return 0;
  return 1;
}
static inline __attribute__((always_inline)) int slice_is(slice v, u32 n, u64 text) {
  if (v.n != n) return 0;
  if (UNLIKELY(SWIDE(v.s))) return slice_is_wide(v, text);
  return ((str_word(v.s, v.at) ^ text) << (64 - n * 8)) == 0;
}
static NOINLINE double slice_num(slice v) {
  if (!SWIDE(v.s)) {
    const u8 *x = slice_chars(v);
    u32 m = 0, k = 0;
    while (k < v.n && k < 9 && (u8)(x[k] - '0') < 10) m = m * 10 + (x[k++] - '0');
    if (k == v.n) return m;
  }
  v = slice_trim(v, 3);
  double d;
  if (!SWIDE(v.s) && porf_dec(slice_chars(v), slice_chars(v) + v.n, 1, &d)) return d;
  return v.n ? str_num(slice_text(v)) : 0;
}
static inline __attribute__((always_inline)) u8 *slice_put(u8 *o, slice v) {
  memcpy(o, slice_chars(v), 16);
  if (UNLIKELY(v.n > 16)) memcpy(o + 16, slice_chars(v) + 16, v.n - 16);
  return o + v.n;
}`;

export const CUTS = /^(slice|substring|substr|trim|trimStart|trimEnd)$/;
const LOOKS_FOR = /^(exec|test|match|search)$/;
export const passes = i => i.op === 'phi' || i.op === 'refine' || i.op === 'toprim';
const GIVES = new Set([ 'callm', 'getelem', 'phi', 'refine', 'toprim' ]);
const reads = (i, x) => i.op !== 'refine' || i.a[0] === x;
export const only = (av, f) => av instanceof AV && !(av.f & ~f) && !av.o.length;

const INDEX = `
static int slice_index_unit(slice v, u32 c, u32 from) {
  const int k = str_unit_between(v.s, c, v.at + from, v.at + v.n);
  return k < 0 ? k : k - (int)v.at;
}
static int slice_index(slice v, u64 t, u32 from) {
  const u32 m = SLEN(t);
  if (m == 0) return from < v.n ? from : v.n;
  if (m == 1) return slice_index_unit(v, str_unit(t, 0), from);
  const int k = m > v.n || from > v.n - m ? -1 : str_text_between(v.s, t, v.at + from, v.at + v.n - m);
  return k < 0 ? k : k - (int)v.at;
}`;

export default (B, E) => {
  const inputs = (b, i) => i.op === 'phi' ? i.a.filter((x, n) => b.v.edges[i.b.first + n]) : [ i.a[0] ];
  // gives a part of a text
  B.cutsText = function (i) {
    return i.op === 'callm' && CUTS.test(i.x.key) && this.ofText(i, withFlags(this.av(i.a[0]), ~NIL)) && !this.isGeneral(i) && i.a.every((x, n) => !n || only(this.av(x), NUM | NZ | U));
  };
  B.mayBeSlice = function (i) {
    if (!this.cutsLater(i) || i.t || !this.used.has(i) || this.isConst(i) || !only(this.av(i), S)) return false;
    // a group of a match, see matches.js
    if (i.op === 'getelem' || this.namesGroup(i)) return !this.checked(i) && !this.isConst(i.a[0]) && !!this.hit(i.a[0]);
    if (i.op === 'getvar' || i.op === 'getprop') return !this.checked(i);
    return passes(i) || i.op === 'param' ? !this.char(i) && !this.spares.has(i) && !this.tabled.has(i) && !this.c.appends?.has(i) : this.cutsText(i);
  };
  // before mayBeSlice can tell
  B.cutsLater = function (i) { return GIVES.has(i.op) || this.namesGroup(i) || i.op === 'param' && !!this.em.cuts?.has(this.c.args[i.x]) || this.holdsPart(i); };
  // those that get to each other are all slices or none is. made: something may need them as texts
  B.sliced = function (i) {
    if (!this.cutsLater(i) || !this.spares) return null;
    const known = this.slices.get(i);
    if (known !== undefined) return known;
    const { fn } = this.c, may = x => !this.slices.has(x) && this.mayBeSlice(x);
    if (fn.async || fn.generator || this.inPieces() || !may(i)) { this.slices.set(i, null); return null; }
    const all = new Set([ i ]);
    for (const x of all) for (const y of [ ...passes(x) ? inputs(this, x) : [], ...x.uses.filter(u => passes(u) && reads(u, x)) ]) if (may(y)) all.add(y);
    // the places of a match asked for it
    if (this.slices.has(i)) return this.slices.get(i);
    if (!this.loops) this.findLoops();
    const depthOf = x => this.depths[x.b.id] ?? 0;
    const given = new Set();
    let depth = -1, looks = 0, made = false, texts = false;
    for (const x of all) if (!passes(x)) depth = Math.max(depth, depthOf(x));
    for (const x of all) for (const u of x.uses) {
      if (all.has(u) || !reads(u, x)) continue;
      const at = u.op === 'typeof' && !this.used.has(u) ? u.uses : [ u ];
      for (const y of at) if (this.used.has(y)) {
        const looked = this.looksIn(y, x);
        if (looked) looks++;
        if (looked === true) continue;
        made = true;
        // in any case, or again and again
        if (depthOf(y) > depth || (looked ? given.has(y.b) : !passes(x) && y.b === x.b)) texts = true;
        if (looked) given.add(y.b);
      }
    }
    const r = depth >= 0 && looks > 0 && !texts ? { all, made } : null;
    for (const x of all) this.slices.set(x, r);
    return r;
  };
  // it does with the part of a text x is. 'maybe': what it calls can need one as a text
  B.looksIn = function (i, x) {
    if (this.typeTest(i)) return true;
    switch (i.op) {
      case 'br': return true;
      case 'un': return i.x === '!' || i.x === '+' || i.x === '-' || i.x === '~';
      case 'getprop': return i.x === 'length';
      case 'getelem': return i.a[0] === x && i.a[1] !== x && only(this.av(i.a[1]), NUM | NZ) && !this.isGeneral(i);
      case 'callm': {
        if (LOOKS_FOR.test(i.x.key) && this.findsIn(i, x) || this.cutsIn(i, x)) return true;
        if (i.a[0] !== x) return this.givesPart(i, x);
        if (i.a.includes(x, 1) || this.isGeneral(i)) return false;
        const text = /^(startsWith|endsWith|includes|indexOf)$/.test(i.x.key);
        return this.cutsText(i) || (text || /^(char(Code)?At|codePointAt|at)$/.test(i.x.key)) && this.ofText(i, this.av(x)) && i.a.every((y, n) => !n || only(this.av(y), text && n === 1 ? S : NUM | NZ | U));
      }
      case 'call': {
        const f = this.av(i.a[0]);
        return i.a.indexOf(x) === 2 && !f.f && f.o.length === 1 && /^(Number|parseInt|parseFloat)$/.test(f.o[0].native) || this.givesPart(i, x);
      }
      case 'new': return this.givesPart(i, x);
      case 'setvar': case 'setprop': case 'object': return this.keepsPart(i, x);
      case 'bin': {
        const y = this.av(i.a[i.a[0] === x ? 1 : 0]);
        if (i.x === '+') return only(y, ~(O | ARGS)) && !(i.a[0] === x && (this.extended.has(i) || this.tabled.has(i) || this.c.appends?.has(i))) && !this.c.appends?.get(i)?.general;
        if (/^([-*/%&|^]|\*\*|<<|>>>?)$/.test(i.x)) return only(y, NUM | NZ | S | NIL | BOOL);
        return /^[!=]==$/.test(i.x) || /^[!=]=$/.test(i.x) && only(y, S | NIL);
      }
    }
    return false;
  };
  E.withSlices = function (code) {
    if (!this.extra.some(x => x.text === SLICES)) this.extra.push({ text: SLICES, slices: true });
    return code;
  };
  B.withSlices = function (code) { return this.em.withSlices(code); };
  // indexOf starts there. c: the only unit of what is looked for
  B.indexIn = function (v, c, text, from) {
    if (!this.em.extra.some(x => x.text === INDEX)) this.em.extra.push({ text: this.withSlices(INDEX) });
    return c === null ? `slice_index(${v}, ${text}, ${from})` : `slice_index_unit(${v}, ${c}, ${from})`;
  };
  B.ownText = function (x) {
    const v = 'v' + x.id, place = this.placeOf(x);
    // what changes after a setjmp isn't sure to be seen behind the longjmp
    if (this.c.ssa.ops.has('trypush')) return this.temp('const u64', place ? `part_of(${v}, ${place})` : `slice_text(${v})`);
    this.line(`if (${v}.n != SLEN(${v}.s)) ${v} = (slice){ ${place ? `part_own(${v}, ${place})` : `slice_new(${v})`}, 0, ${v}.n };`);
    return v + '.s';
  };
  // the part there is C for
  E.sliceOf = function (code) {
    if (/^slice_text\(/.test(code) && whole(code.slice(10))) return code.slice(11, -1);
    return /^part_text\(/.test(code) && whole(code.slice(9)) ? 'M' + code.slice(9) : this.withSlices(`slice_of(${code})`);
  };
  B.sliceOf = function (code) { return this.em.sliceOf(code); };
  B.compareSlices = function (op, a, b) {
    if (op[0] !== '=' && op[0] !== '!') return null;
    if (!a.slice) [ a, b ] = [ b, a ];
    const not = op[0] === '!' ? '!' : '', k = constOf(b.av)?.v;
    if (b.slice) return `${not}slice_eq(${a.slice}, ${b.slice})`;
    if (typeof k === 'string') {
      const n = k.length;
      if (!n) return `(${a.slice}.n ${op[0]}= 0)`;
      if (n > 8 || /[^\0-\xff]/.test(k)) return `${not}(${a.slice}.n == ${n} && slice_eq(${a.slice}, slice_of(${this.em.str(k)})))`;
      return `${not}slice_is(${a.slice}, ${n}, ${hex([ ...k ].reduceRight((r, c) => r << 8n | BigInt(c.charCodeAt(0)), 0n))})`;
    }
    if (op.length === 2 && !only(b.av, S | NIL)) return null;
    if (!(b.av.f & (S | O))) return not ? '1' : '0';
    const x = this.em.conv(b, 'box');
    return only(b.av, S) ? `${not}slice_eq(${a.slice}, slice_of(${x}))` : `${not}slice_same(${a.slice}, ${x})`;
  };
};
