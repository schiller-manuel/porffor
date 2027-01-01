// sums are made at once, growing strings are extended in place
// such a string is sealed before anything else can see it
import { ARRAY_B } from './index.js';
import { AV, STRING, S, I, O, BIG, SYM, NUM, NZ, NIL, ARGS, BOOL, constOf, isTyped, lengthIn, withFlags } from '../analyze/value.js';
import { addsTo, COPIES } from '../analyze/index.js';
import { tries, isSteady } from '../analyze/build.js';
import { regexOf } from '../analyze/natives.js';
import { C, num32, piece } from './c.js';
import { hashOf } from './general.js';
import { typeOfAV } from './fallback.js';
import { dropped, unreadBy, handOn } from './unread.js';
import { onlyLooks } from './ops.js';
import { valueRep } from './layout.js';
import { TYPES } from '../types.js';

const usesOf = i => i.uses.filter(u => u.op !== 'phi' || u.uses.some(x => x !== u));
const strOnly = av => av instanceof AV && av.f === S && !av.o.length;
const sized = av => strOnly(av) ? lengthIn(av) : 0;
const boolOnly = av => (av.f & BOOL) !== 0 && !(av.f & ~BOOL) && !av.o.length;
// it can be a number and a BigInt, which throws
const isSum = (vals, i) => i.op === 'bin' && i.x === '+' && strOnly(vals[i.id]) && i.a.some(x => strOnly(vals[x.id]));
// can be of something else as well, found out as it is done
const mayGrow = av => av instanceof AV && (av.f & S) !== 0 && !(av.f & (O | BIG | SYM)) && !av.o.length;
const maybeSum = (vals, i) => i.op === 'bin' && i.x === '+' && !isSum(vals, i) && mayGrow(vals[i.id]) && mayGrow(vals[i.a[0].id]);
// this, or a variable that is only given a value once
const sameAs = (x, y) => x === y || x.op === y.op && (x.op === 'this' || x.op === 'getvar' && x.x === y.x && x.x.kind === 'const' && x.a[0] === y.a[0] || x.op === 'tdz' && sameAs(x.a[0], y.a[0]));
const folds = (vals, x, i) => x.op === 'bin' && isSum(vals, x) && x.uses.length === 1 && x.b === i.b && vals[x.id].s?.length !== 1;
// templates start with an empty text, which adds nothing to one
const opens = (vals, i) => constOf(vals[i.a[0].id])?.v === '' && strOnly(vals[i.a[1].id]);
const leftmost = (vals, i) => {
  const x = i.a[+opens(vals, i)];
  return folds(vals, x, i) ? leftmost(vals, x) : x;
};
const namesOf = x => {
  const all = [ x ];
  for (const y of all) for (const u of y.uses) if (COPIES.has(u.op) && !all.includes(u)) all.push(u);
  return all;
};
const uncopied = (x, any = false) => { while (COPIES.has(x.op) && (any || x.uses.length === 1)) x = x.a[0]; return x; };
// what starts as a number hardly becomes a text, even when what's added is unknown
const startsAsText = (vals, x, seen = new Set()) => {
  while (COPIES.has(x.op)) x = x.a[0];
  if (seen.has(x) || !(vals[x.id] instanceof AV)) return false;
  seen.add(x);
  if (x.op === 'phi') return x.a.some(y => startsAsText(vals, y, seen));
  return x.op === 'bin' && x.x === '+' && !isSum(vals, x) ? startsAsText(vals, x.a[0], seen) : (vals[x.id].f & (S | O)) !== 0;
};

const bytesOf = text => {
  let s = '';
  for (const c of text) s += /[\w <>=/.,:;!&()[\]{}|*+'#%-]/.test(c) ? c : `\\${c.charCodeAt(0).toString(8).padStart(3, '0')}`;
  return `"${s}"`;
};
// the parts of a sum are written where they belong, one after the other
const PARTS = `
struct digits { u64 text, n; };
static inline __attribute__((always_inline)) u32 two_digits(u64 v) { u16 x; memcpy(&x, (const u16*)PORF_TWO_DIGITS + v, 2); return x; }
// the length, which the next text waits for, takes few steps
static inline __attribute__((always_inline)) struct digits digits_999(i64 v) {
  const u32 a = (u32)v, h = a * 41 >> 12, n = 1 + (a > 9) + (a > 99);
  return (struct digits){ ('0' + h | two_digits(a - h * 100) << 8) >> (3 - n) * 8, n };
}
static inline __attribute__((always_inline)) struct digits digits_4(u32 v) {
  const u32 h = v * 5243 >> 19, n = 1 + (v > 9) + (v > 99) + (v > 999);
  return (struct digits){ (two_digits(h) | two_digits(v - h * 100) << 16) >> (4 - n) * 8, n };
}
static inline __attribute__((always_inline)) struct digits digits_6(u32 v) {
  const u32 top = (u32)((u64)v * 429497 >> 32), a = v - top * 10000, h = a * 5243 >> 19, five = v < 100000;
  return (struct digits){ (two_digits(top) | (u64)(two_digits(h) | two_digits(a - h * 100) << 16) << 16) >> five * 8, 6 - five };
}
static inline __attribute__((always_inline)) struct digits digits_8(u32 v) {
  const u32 seven = v < 10000000;
  return (struct digits){ __builtin_bswap64(porf_8_digits(v) | PORF_ZEROS) >> seven * 8, 8 - seven };
}
// how many characters it takes, and up to 8 as they are written
static PORF_LEAF struct digits digits_of(i64 v) {
  if ((u64)v < 100) return (struct digits){ two_digits((u64)v) >> (v < 10) * 8, 1 + (v > 9) };
  if ((u64)v < 10000) return digits_4((u32)v);
  if ((u64)v < 1000000) return digits_6((u32)v);
  if ((u64)v < 100000000) return digits_8((u32)v);
  if (v < 0 && v > -10000000) {
    const u32 a = 0 - (u32)v;
    const struct digits d = a < 10000 ? digits_4(a) : a < 1000000 ? digits_6(a) : digits_8(a);
    return (struct digits){ d.text << 8 | '-', d.n + 1 };
  }
  u64 n = 8 + (v < 0);
  for (u64 x = 100000000, all = v < 0 ? 0 - (u64)v : (u64)v; all >= x; x *= 10) n++;
  return (struct digits){ 0, n };
}
static PORF_LEAF void put_far(u8 *o, i64 v, u64 n) {
  u64 a = v < 0 ? 0 - (u64)v : (u64)v;
  for (o += n; a >= 100; a /= 100) memcpy(o -= 2, &PORF_TWO_DIGITS[a % 100 * 2], 2);
  if (a >= 10) memcpy(o -= 2, &PORF_TWO_DIGITS[a * 2], 2); else *--o = (u8)('0' + a);
  if (v < 0) *--o = '-';
}
static inline __attribute__((always_inline)) u8 *put_digits(u8 *o, struct digits d, i64 v) {
  memcpy(o, &d.text, 8);
  if (UNLIKELY(d.n > 8)) put_far(o, v, d.n);
  return o + d.n;
}
static inline __attribute__((always_inline)) u8 *put_9(u8 *o, i64 v) { *o = (u8)('0' + v); return o + 1; }
static inline __attribute__((always_inline)) u8 *put_bool(u8 *o, int x) { const u64 text = x ? 0x65757274ull : 0x65736c6166ull; memcpy(o, &text, 8); return o + 5 - x; }
static inline __attribute__((always_inline)) u8 *put_99(u8 *o, i64 v, u32 n) { memcpy(o, &PORF_TWO_DIGITS[v * 2 + 2 - n], 2); return o + n; }
static NOINLINE u8 *put_num(u8 *o, double d) {
  if (isfinite(d)) return porf_num_write(o, d);
  const u32 n = d != d ? 3 : d < 0 ? 9 : 8;
  memcpy(o, d != d ? "NaN" : d < 0 ? "-Infinity" : "Infinity", n);
  return o + n;
}`;
// a string that grows in a variable has its room next to it: how many characters fit << 32 | its length,
// or how many fit in all if they are two bytes wide. 16 more bytes are free after them.
// without room it is copied before anything is added, as what others have too must not change
const START = 128; // bytes of a text more is added to
const ROOM = `
struct roomy { u64 s, room; };
static inline __attribute__((always_inline)) u64 str_shared(u64 s, u64 *room) { *room = 0; return s; }
#if PORF_GC_ENABLED
// a small block only the variable had: the next one of its size can be the same when none came after it
static inline __attribute__((always_inline)) void str_gone(u64 s, u32 size) {
  struct porf_gc_window *w = &porf_gc_active[(size - 1) >> 4];
  const u32 p = (u32)s;
  if (p + size == w->cur && p >= w->lo) w->cur = p;
}
#else
#define str_gone(s, size) ((void)0)
#endif
static NOINLINE struct roomy str_roomy_far(u64 s, u64 room, u64 n, int wide, int last) {
  const u32 had = SLEN(s);
  const u64 len = had + n;
  u64 most = last ? len : len * 2 + 16;
  if (UNLIKELY(most > PORF_STR_MOST)) {
    if (len > PORF_STR_MOST) BAD_TEXT();
    most = PORF_STR_MOST;
  }
  const u32 size = (((u32)most << wide) + 35) & ~15u, p = porf_alloc(size, wide ? ${TYPES.string} : ${TYPES.bytestring}), fits = (size - 20) >> wide;
  if (wide) put_wide(MEM + p + 4, s); else memcpy(MEM + p + 4, SCHARS(s), had);
  if (room) porf_gc_free_last((u32)s, SWIDE(s) ? (u32)room * 2 + 20 : had + (u32)(room >> 32) + 20);
  return (struct roomy){ STR_B(p, wide), wide ? fits : (u64)(fits - had) << 32 | had };
}
// the characters of s where there is room for n more, and then for as many again. its length is still to be set.
// last: nothing is added to that
static inline __attribute__((always_inline)) struct roomy str_roomy_in(u64 s, u64 room, u64 n, int wide, int last) {
  const u32 had = SLEN(s);
  const u64 len = had + n, size = (((last ? len : len * 2 + 16) << wide) + 35) & ~15ull;
  const u32 p = LIKELY(size <= 256) ? alloc_left((u32)size, wide ? ${TYPES.string} : ${TYPES.bytestring}) : 0, fits = ((u32)size - 20) >> wide;
  if (UNLIKELY(!p)) return str_roomy_far(s, room, n, wide, last);
  if (wide) put_wide(MEM + p + 4, s); else put_chars(MEM + p + 4, SCHARS(s), had);
  if (!wide && room) str_gone(s, had + (u32)(room >> 32) + 20);
  return (struct roomy){ STR_B(p, wide), wide ? fits : (u64)(fits - had) << 32 | had };
}
static NOINLINE struct roomy str_roomy(u64 s, u64 room, u64 n) { return str_roomy_in(s, room, n, 0, 0); }
static NOINLINE struct roomy str_ends(u64 s, u64 room, u64 n) { return str_roomy_in(s, room, n, 0, 1); }
// more of which something has characters of two bytes, or nothing has any
static NOINLINE struct roomy str_more(u64 s, u64 room, u32 n, u64 *parts, int last) {
  const u32 had = SLEN(s);
  u64 len = had;
  for (u32 i = 0; i < n; i++) {
    if (UNLIKELY(!ISSTR(parts[i]))) {
      if (ISCOUNT(parts[i])) { len += porf_digits((u32)UD(parts[i])); continue; }
      parts[i] = num_str(UD(parts[i]));
    }
    len += SLEN(parts[i]);
  }
  struct roomy r = { s, room };
  if (len == had) return r;
  if (!SWIDE(s) || len > room) r = str_roomy_in(s, room, len - had, 1, last);
  u8 *o = (u8*)SCHARS(r.s) + (size_t)had * 2;
  for (u32 i = 0; i < n; i++) o = put_wide(o, parts[i]);
  SLEN(r.s) = (u32)len;
  return r;
}`;
// one that grows in a property or in memory has its room in the kind of its block, see PORF_STR_ROOM
const ADDS = `
static NOINLINE u64 str_adds(u64 s, u32 n, u64 *parts) {
  int wide = SWIDE(s);
  u64 len = 0;
  for (u32 i = 0; i < n; i++) {
    if (!ISSTR(parts[i])) {
      if (ISCOUNT(parts[i])) { len += porf_digits((u32)UD(parts[i])); continue; }
      parts[i] = num_str(UD(parts[i]));
    }
    len += SLEN(parts[i]); wide |= SWIDE(parts[i]);
  }
  if (!len) return s;
  s = porf_pack(porf_str_widen(porf_unpack(s), len, wide));
  u8 *o = (u8*)SCHARS(s) + ((size_t)SLEN(s) << wide);
  for (u32 i = 0; i < n; i++) o = put_text(o, parts[i], wide);
  SLEN(s) += (u32)len;
  return s;
}
static NOINLINE u64 str_wider_far(u64 s, u64 n) { return porf_pack(porf_str_widen(porf_unpack(s), n, 0)); }
static NOINLINE u64 str_wider(u64 s, u64 n) {
  const u32 p = porf_str_again((u32)s, n);
  return LIKELY(p) ? (SLEN(p) = SLEN(s), STR_B(p, 0)) : str_wider_far(s, n);
}`;
// a part of a text where there is no room for it. as the only thing it is a text of its own when it is all of that
const ADDS_PART = `
static NOINLINE u64 str_adds_far(u64 s, slice v) {
  const u32 from = SWIDE(v.s), wide = SWIDE(s) | from, n = SLEN(s);
  if (v.n == SLEN(v.s) || !v.n) return str_grow(s, slice_text(v));
  s = porf_pack(porf_str_widen(porf_unpack(s), v.n, wide));
  u8 *const o = (u8*)SCHARS(s) + ((size_t)n << wide);
  if (wide == from) memcpy(o, SCHARS(v.s) + ((size_t)v.at << wide), (size_t)v.n << wide);
    else for (u32 k = 0; k < v.n; k++) ((u16*)o)[k] = slice_chars(v)[k];
  SLEN(s) = n + v.n;
  return s;
}
static NOINLINE u64 str_adds_part(u64 s, slice v) {
  const u32 n = SLEN(s), narrow = (s & v.s) >> 50 & 1;
  if (narrow && !n && v.n == 1) return STR_B(porf_char_str(*slice_chars(v)), 0);
  const u32 p = narrow && (n || (v.n && v.n != SLEN(v.s))) ? porf_str_again((u32)s, v.n) : 0;
  if (UNLIKELY(!p)) return str_adds_far(s, v);
  for (u32 k = 0; k < v.n; k += 16) memcpy(MEM + p + 4 + n + k, slice_chars(v) + k, 16);
  SLEN(p) = n + v.n;
  return STR_B(p, 0);
}`;
// a text added to nothing is taken as it is
const FIRST = `
static NOINLINE struct roomy str_first(u64 s, u64 room, u64 x, int last) {
  const u32 had = SLEN(s), n = SLEN(x);
  if (!had) return (struct roomy){ x, 0 };
  if (UNLIKELY(!((s & x) >> 50 & 1 && n))) return str_more(s, room, 1, &x, last);
  struct roomy r = str_roomy_in(s, room, n, 0, last);
  put_short((u8*)SCHARS(r.s) + had, x);
  SLEN(r.s) = had + n;
  r.room += n - ((u64)n << 32);
  return r;
}`;
// up to three texts, mostly to a wide one that has room
const FEW = n => {
  const names = [ 'a', 'b', 'c' ].slice(0, n);
  return `
static NOINLINE struct roomy str_more_${n}(u64 s, u64 room, ${names.map(x => `u64 ${x}`).join(', ')}, int last) {
  const u64 had = SLEN(s), all = had + ${names.map(x => `SLEN(${x})`).join(' + ')};
  if (UNLIKELY(!SWIDE(s) || all > room)) return str_more(s, room, ${n}, (u64[]){ ${names.join(', ')} }, last);
  u8 *o = (u8*)SCHARS(s) + had * 2;
  ${names.map(x => `o = put_wide_text(o, ${x});`).join('\n  ')}
  SLEN(s) = (u32)all;
  return (struct roomy){ s, room };
}`;
};
// one character more, a negative one is the text of undefined or none
const MORE = `
static inline __attribute__((always_inline)) struct roomy chr_put_wide(u64 s, u64 room, u32 had, int c) {
  u16 *o = (u16*)SCHARS(s) + had;
  *o = (u16)chr_unit(c);
  if (UNLIKELY(c > 0xffff)) o[1] = (u16)(0xdc00 | (c & 0x3ff));
  SLEN(s) = had + 1 + (c > 0xffff);
  return (struct roomy){ s, room };
}
static NOINLINE struct roomy chr_more_wide(u64 s, u64 room, int c) {
  if (UNLIKELY(c < 0)) return str_more(s, room, 1, (u64[]){ box_str(chr_text(c)) }, 0);
  const u32 had = SLEN(s);
  const struct roomy r = str_roomy_in(s, room, 2, 1, 0);
  return chr_put_wide(r.s, r.room, had, c);
}
static NOINLINE struct roomy chr_more(u64 s, u64 room, int c) {
  const u32 had = SLEN(s);
  if (SWIDE(s) && (u64)had + 2 <= room && c >= 0) return chr_put_wide(s, room, had, c);
  if (SWIDE(s) || (u32)c > 255) return chr_more_wide(s, room, c);
  struct roomy r = { s, room };
  if (!(room >> 32)) r = str_roomy_in(s, room, 1, 0, 0);
  ((u8*)SCHARS(r.s))[had] = (u8)c;
  SLEN(r.s) = had + 1;
  r.room += 1 - (1ull << 32);
  return r;
}`;

// a sum is what handlers read from then on
const storedTo = (sum, v) => {
  for (const i of sum.b.ins.slice(sum.b.ins.indexOf(sum) + 1)) {
    if (i.op === 'setmem' ? i.x === v : !COPIES.has(i.op)) return i.op === 'setmem' && uncopied(i.a[0], true) === sum;
  }
  return false;
};

// a sum made in place has to be stored at once, reading the old text again would show it with what was added
const storedNext = (sum, set) => set.b === sum.b && sum.b.ins.slice(sum.b.ins.indexOf(sum) + 1, sum.b.ins.indexOf(set))
  .every(x => x.op === 'tdz' || /^get(var|mem)$/.test(x.op) && x.uses.every(u => u.op === 'tdz' && !u.uses.length));

// the variable a sum goes to at once, which only this function changes and knows as well: others read it
const keptIn = (c, sum) => {
  const to = sum.b.ins.slice(sum.b.ins.indexOf(sum) + 1).find(x => !COPIES.has(x.op));
  return to?.op === 'setvar' && uncopied(to.a[1], true) === sum && isSteady(to.x, c.fn) ? to : null;
};
// more is added to what it gives
const comesBack = sum => {
  const all = new Set([ sum.a[0] ]);
  for (const x of all) {
    if (x === sum) return true;
    if (x.op === 'phi') x.a.forEach(y => all.add(y)); else if (COPIES.has(x.op) || x.op === 'bin' && x.x === '+') all.add(x.a[0]);
  }
  return false;
};

// whether an accessor is read or stored to
const hasAccessor = (o, key) => {
  for (; o && isTyped(o); o = o.proto) {
    const f = o.fields.get(key);
    if (f?.accessor || f?.exists) return f.accessor;
  }
  return false;
};

// s += x, found for the whole program first as every other read has to know
export const findAppends = em => {
  const { a, layout } = em, giving = new Set(); // what gives the text as well, see unread.js
  let unread;
  for (const c of new Set(a.clones.values())) {
    const add = info => {
      if (info.given && !giving.has(c)) { giving.add(c); c.unread = { appends: [], c: null }; }
      for (const i of [ info.get, info.sum, info.set ]) if (info.given) c.unread.appends.push([ i, info ]); else (c.appends ??= new Map()).set(i, info);
    };
    if (c.ssa.ops.has('bin')) for (const i of c.ssa.instrs) {
      if (!c.reach[i.b.id] || i.op !== 'bin' || i.x !== '+') continue;
      const kept = c.vals[i.id].f & S ? keptIn(c, i) : null;
      if (kept) {
        const slot = a.varSlot(c.vals[kept.a[0].id], kept.x);
        if (!layout.isConst(slot.av) && slot.off !== undefined && /^(box|jv)$/.test(layout.repOf(layout.group(slot))) && comesBack(i)) layout.group(slot).grows = true;
      }
      const [ to, ...more ] = usesOf(i), given = more.length > 0;
      if (!to || given && !(dropped(c, more, true) && (unread ??= unreadBy(a)).has(c))) continue;
      if (!/^set(var|prop|elem)$/.test(to.op) || to.a.at(-1) !== i || !storedNext(i, to)) continue;
      const from = uncopied(leftmost(c.vals, i));
      if (from.uses.length !== 1 || from.op !== to.op.replace('set', 'get') || !sameAs(from.a[0], to.a[0])) continue;
      if (to.op === 'setelem') {
        const o = c.vals[to.a[0].id], k = c.vals[to.a[1].id];
        if (from.a[1] !== to.a[1] || !addsTo(to) || !(k.f & (S | O | NUM)) || k.o.length || o.o.some(isTyped) || !(o.f & O) && !o.o.some(x => x.loose && !x.realm) || !(c.vals[from.id].f & S) || uncopied(i.a[0]) !== from) continue;
        add({ get: from, sum: i, set: to, general: true, key: to.a[1], given });
        continue;
      }
      if (from.x !== to.x) continue;
      const info = { get: from, sum: i, set: to, general: false, given };
      if (to.op === 'setvar') {
        if (!isSum(c.vals, i) && !maybeSum(c.vals, i)) continue;
        const slot = a.varSlot(c.vals[to.a[0].id], to.x);
        if (layout.isConst(slot.av) || slot.off === undefined || layout.repOf(layout.group(slot)) !== 'box') continue;
        layout.group(slot).grows = true;
      } else {
        const o = c.vals[to.a[0].id], typed = o.o.filter(isTyped);
        if (typed.some(x => x.kind !== 'object')) continue;
        // where objects with a layout have it: as it is, as long as nothing else can be asked for it
        const groups = new Set(typed.map(x => a.field(x, to.x)).filter(f => f.stored && !layout.isConst(f.av)).map(f => layout.group(f)));
        info.own = groups.size > 0 && [ ...groups ].every(g => layout.repOf(g) === 'box') && !layout.isConst(c.vals[from.id]) && !typed.some(x => hasAccessor(x, to.x));
        if (!(o.f & ~NIL) && typed.length === o.o.length) {
          if (!info.own || !isSum(c.vals, i) && !maybeSum(c.vals, i)) continue;
        } else {
          if (!(o.f & O) && !o.o.some(x => x.loose && !x.realm) || !(c.vals[from.id].f & S) || !/^[\w$]+$/.test(to.x) || /^(__proto__|Infinity|NaN)$/.test(to.x) || uncopied(i.a[0]) !== from) continue;
          info.general = true;
        }
        if (info.own) for (const g of groups) g.grows = true;
      }
      add(info);
    }
  }
  if (giving.size) handOn(giving, unread);
};

export default (B, E) => {
  // part of a larger sum, which is made at once
  B.partial = function (i) {
    const { vals } = this.v, u = i.uses[0];
    return i.op === 'bin' && i.uses.length === 1 && this.v.reach[i.b.id] && isSum(vals, i) && !this.isConst(i) && isSum(vals, u) && !this.isConst(u) && folds(vals, i, u);
  };
  // all between it and where the larger one is made can be done again
  B.unmade = function (i) {
    let r = this.partials.get(i);
    if (r === undefined) {
      const [ u ] = i.uses;
      r = this.partial(i) && (!this.slow?.folded.has(u) || this.unmade(u));
      for (let k = i.id + 1; r && k < u.id; k++) r = this.again(this.c.ssa.instrs[k]);
      this.partials.set(i, r);
    }
    return r;
  };
  B.findFolds = function () {
    this.folded = new Set();
    this.foldKeys();
    if (!this.c.ssa.ops.has('bin') || this.c.fn.program && this.c.ssa.instrs.length > 4000) return;
    // the general version goes on from where the fast one leaves, which is before a part that can be done again
    for (const i of this.c.ssa.instrs) if (this.used.has(i) && this.partial(i) && this.used.has(i.uses[0]) && (!this.slow || this.slow.folded.has(i) || this.again(i))) this.folded.add(i);
  };
  B.summed = function (i) { return i.op === 'bin' && this.folded.has(i); };
  // s.split(x).join(y) and s.split('').reverse().join('') make no array
  B.unsplit = function (i) {
    const is = (i, name) => {
      if (i.op !== 'callm' || !name.endsWith('.' + i.x.key) || this.isGeneral(i)) return false;
      const list = this.a.methods(this.v, withFlags(this.av(i.a[0]), ~NIL), i.x.key), f = list[0]?.[1];
      return list.length === 1 && !f.f && f.o.length === 1 && f.o[0].native === name;
    };
    const [ a, to ] = i.a, back = is(a, 'Array.prototype.reverse'), x = back ? a.a[0] : a, made = back ? [ x, a ] : [ x ], { ins } = i.b;
    if (!is(i, 'Array.prototype.join') || i.a.length > 2 || !is(x, 'String.prototype.split') || x.a.length !== 2 || x.b !== i.b) return;
    if (made.some(x => x.uses.length > 1 || this.checked(x) || this.av(x).f)) return;
    // all of it happens at the join
    if (ins.slice(ins.indexOf(x) + 1, ins.indexOf(i)).some(x => !made.includes(x) && this.effect(x))) return;
    const [ s, by ] = x.a.map(x => this.av(x)), empty = av => constOf(av)?.v === '';
    if (!strOnly(withFlags(s, ~NIL)) || to && !strOnly(this.av(to)) || back && !(to && empty(this.av(to)) && empty(by))) return;
    if (!strOnly(by) && (by.f || by.o.length !== 1 || this.em.regexps.groups(regexOf(by.o[0]).source, regexOf(by.o[0]).flags) > 1)) return;
    for (const x of made) this.folded.add(x);
  };
  B.findSums = function () {
    this.extended = new Set();
    this.growing = new Set();
    this.spares = new Set();
    this.heldIn = new Map(); // see holder
    this.tried = { rooms: new Set(), same: new Map(), shared: new Set() }; // see findTried
    this.tabled = new Set();
    if (!this.c.ssa.ops.has('bin') || this.c.fn.program && this.c.ssa.instrs.length > 4000) return;
    const { vals } = this.v, sums = this.c.ssa.instrs.filter(i => this.v.reach[i.b.id] && this.used.has(i) && !this.isConst(i) && (isSum(vals, i) || this.isMaybe(i)));
    if (!sums.length) return;
    const out = this.liveOut(), chain = new Map();
    for (const i of sums) {
      if (this.folded.has(i) || this.checked(i)) continue;
      let l = i, at = +opens(vals, l);
      for (; this.summed(l.a[at]); at = +opens(vals, l)) l = l.a[at];
      const a = l.a[at], info = this.c.appends?.get(i);
      if (info && !info.general) { this.extended.add(i); continue; }
      if (this.isConst(a) || !(vals[a.id] instanceof AV) || !(vals[a.id].f & (S | O))) continue;
      let base = a;
      while (COPIES.has(base.op)) base = base.a[0];
      if (base.op !== 'phi' && base.op !== 'getmem' && !isSum(vals, base) && !this.isMaybe(base)) continue;
      const names = namesOf(base);
      // what goes into a larger sum is read when that is made, what is split at the join
      const read = u => this.folded.has(u) && (u.op === 'bin' || u.op === 'callm') ? read(u.uses[0]) : u;
      const held = this.caught(i), later = x => out[i.b.id].has(x) || held.has(x) || x.uses.some(u => this.used.has(u) && u.b === i.b && read(u) !== i && read(u).id > i.id);
      // parts are read as they are added
      const others = [], parts = x => x.a.forEach((y, n) => { if (this.summed(y)) parts(y); else if (x !== l || n !== at) others.push(y); });
      parts(i);
      if (others.some(x => names.includes(x))) continue;
      if (names.some(later)) continue;
      this.extended.add(i);
      chain.set(i, base);
    }
    // a variable only this function changes has what grows as it is, others seal what they read: up to where it gets elsewhere
    const { instrs, ops } = this.c.ssa, copied = new Set(instrs.filter(i => i.op === 'copyenv').map(i => i.x)), holders = new Set();
    if (ops.has('setvar')) for (const { op, x, a, b } of instrs) if (op === 'setvar' && this.v.reach[b.id] && isSteady(x, this.c.fn) && !copied.has(x.scope)) {
      const slot = this.a.varSlot(this.av(a[0]), x);
      if (slot.off !== undefined && this.em.layout.group(slot).grows) holders.add(x);
    }
    const holder = x => { const v = x.op === 'phi' ? x.x : chain.has(x) && keptIn(this.c, x)?.x; return holders.has(v) ? v : null; };
    if (holders.size) for (const [ i, base ] of chain) if (holder(base) && holder(base) !== holder(i) && !comesBack(i)) { this.extended.delete(i); chain.delete(i); }
    const reads = new Map(); // which reads see what is stored
    for (const [ g, l ] of this.c.ssa.sees ?? []) if (this.used.has(g)) for (const s of l) { if (reads.has(s)) reads.get(s).push(g); else reads.set(s, [ g ]); }
    // what can be the same string as x, `on` tells whether it still is after something was added
    const same = (x, on) => {
      const all = new Set(), work = [ this.ropeOf(x) ];
      while (work.length) {
        const y = work.pop();
        if (all.has(y)) continue;
        all.add(y);
        const names = [ y ];
        for (const z of names) for (const u of z.uses) if (COPIES.has(u.op)) names.push(u); else if (u.op === 'phi') work.push(u); else if (u.op === 'setmem') work.push(...reads.get(u) ?? []);
        for (const [ i, base ] of chain) if (base === y && on(i)) work.push(i);
      }
      return all;
    };
    // a handler must not find more in a variable than was stored
    for (const [ s, l ] of reads) same(s.a[0], i => {
      if (storedTo(i, s.x)) return false;
      if (!tries(this.c.ssa).get(i).some(t => l.some(g => g.b === this.catches.get(t)))) return true;
      this.extended.delete(i);
      return chain.delete(i) && false;
    });
    // room to grow only pays off when repeated
    const seen = new Map(), before = x => {
      if (!seen.has(x)) {
        const all = new Set(chain.has(x) ? [ this.ropeOf(chain.get(x)) ] : []);
        for (const y of all) if (y.op === 'phi') for (const z of y.a) all.add(this.ropeOf(z));
        seen.set(x, [ ...all ].filter(y => y !== x && chain.has(y)));
      }
      return seen.get(x);
    };
    const once = [ ...chain.keys() ].filter(x => !this.repeats(x) && !before(x).some(y => before(y).length || this.repeats(y)) && ![ ...chain.keys() ].some(y => before(y).includes(x) && (before(x).length || this.repeats(y) || [ ...chain.keys() ].some(z => before(z).includes(y)))));
    for (const x of once) { this.extended.delete(x); chain.delete(x); }
    const work = [ ...this.extended ];
    while (work.length) {
      const x = work.pop();
      if (this.growing.has(x)) continue;
      this.growing.add(x);
      for (const u of x.uses) if (u.op === 'phi' || COPIES.has(u.op)) work.push(u); else if (u.op === 'setmem') work.push(...reads.get(u) ?? []);
    }
    if (holders.size) for (const x of this.growing) if (holder(x)) { this.heldIn.set(x, holder(x)); this.tabled.add(x); }
    // one that is a value and its type is found by the table, and so is all it comes from and gets to
    const from = x => x.op === 'phi' ? x.a.map(this.ropeOf) : x.op === 'getmem' ? this.c.ssa.sees.get(x).map(s => this.ropeOf(s.a[0])) : chain.has(x) && this.extended.has(x) ? [ this.ropeOf(chain.get(x)) ] : [];
    for (const x of this.growing) if (this.wide(x)) this.tabled.add(this.ropeOf(x));
    for (let n = 0; n !== this.tabled.size;) {
      n = this.tabled.size;
      for (const x of this.growing) for (const y of from(x)) if (this.growing.has(y) && this.tabled.has(x) !== this.tabled.has(y)) this.tabled.add(x).add(y);
    }
    // only what something is added to later has room, also what it starts as
    const bases = [ ...chain.keys() ].flatMap(from);
    const starts = x => sums.includes(x) && !this.folded.has(x) && !this.checked(x) && isSum(vals, x) && this.rep(x) === 'box' && !this.c.appends?.has(x) && namesOf(x).every(y => y.uses.every(u => COPIES.has(u.op) || u.op === 'phi' || this.extended.has(u) || !this.used.has(u) || this.looks(u)));
    while (bases.length) {
      const x = bases.pop();
      if (this.spares.has(x) || this.tabled.has(x) || !this.growing.has(x) && !starts(x)) continue;
      this.spares.add(x);
      if (x.op === 'phi' || x.op === 'getmem') bases.push(...from(x));
    }
    // variables handlers read and add to have their room next to them in memory, except when something else there is the same string
    const { rooms, shared, same: names } = this.tried, lists = [];
    for (const [ s, l ] of reads) {
      const all = same(s.a[0], i => !storedTo(i, s.x));
      lists.push([ s.x, all ]);
      for (const g of l) if ([ ...this.liveIn[g.b.id] ].some(x => all.has(this.ropeOf(x))) || [ ...all ].some(x => x !== g && x.op === 'getmem' && x.b === g.b)) shared.add(g);
    }
    for (const x of this.spares) if (x.op === 'getmem' && !shared.has(x) && !this.wideMem(this.c.mem.get(x.x))) rooms.add(x.x);
    for (const [ v, all ] of lists) if (rooms.has(v)) for (const x of all) { if (names.has(x)) names.get(x).add(v); else names.set(x, new Set([ v ])); }
  };
  // a copy that is known to be something else than a string isn't kept as one, one that is a known text is that constant
  B.spareOf = function (x) { return this.rep(x) === 'box' && !this.isConst(x) && this.spares.has(x = this.ropeOf(x)) ? `spare${x.id}` : null; };
  // and all other places for it
  B.roomsOf = function (x) {
    const spare = this.spareOf(x);
    return [ ...spare ? [ spare ] : [], ...this.rep(x) === 'box' ? [ ...this.tried.same.get(this.ropeOf(x)) ?? [] ].map(v => `m${v.id}_r`) : [] ];
  };
  B.inTable = function (x) { return this.rep(x) === 'box' && this.tabled.has(this.ropeOf(x)); };
  B.isMaybe = function (i) { return maybeSum(this.v.vals, i) && this.rep(i) === 'box'; };
  B.ropeOf = i => { while (COPIES.has(i.op)) i = i.a[0]; return i; };
  B.ropeCopy = function (i) { return COPIES.has(i.op) && this.appendOf(this.ropeOf(i))?.general === true && i.uses.length === 1; };
  B.glanced = function (i) {
    const at = i.b.ins.indexOf(i), still = x => /^(const|tdz)$/.test(x.op) || onlyLooks(x) && !this.early.get(x)?.runs || /^(getvar|getmem|env|param|this|refine|getprop|typeof|un|bin|toprim)$/.test(x.op) && !this.acts(x);
    return at !== -1 && i.uses.every(u => {
      if (u.op === 'tdz') { if (u.uses.length) return false; } else if (/^(getelem|callm|rt)$/.test(u.op)) { if (!this.looks(u)) return false; } else if (u.op === 'getprop' ? u.x !== 'length' : u.op === 'bin' ? !/^[=!]==?$/.test(u.x) || !this.isConst(u.a[0]) && !this.isConst(u.a[1]) : u.op !== 'br' && u.op !== 'typeof' && !(u.op === 'un' && u.x === '!')) return false;
      const to = u.b === i.b ? i.b.ins.indexOf(u) : -1;
      return to > at && i.b.ins.slice(at + 1, to).every(still);
    });
  };
  const LOOKS = new Set([ 'un', 'typeof', 'br', 'refine', 'toprim', 'tdz' ]);
  const GIVES = /^(at|char(Code)?At|codePointAt|endsWith|includes|(lastI|i)ndexOf|slice|startsWith|substr(ing)?|to(Low|Upp)erCase|trim(Start|End)?)$/;
  const METHODS = new Set([ 'charCodeAt', 'codePointAt', 'charAt', 'at', 'indexOf', 'lastIndexOf', 'includes', 'startsWith', 'endsWith', 'localeCompare' ]);
  B.looks = function (i) {
    switch (i.op) {
      // a rope gives what is added to an empty text itself
      case 'bin': return i.x !== '+' || this.extended.has(i) || !this.c.appends?.has(i) && isSum(this.v.vals, i) && !i.a.some(x => this.av(x).o.length || this.av(x).f & (O | ARGS));
      case 'getprop': return i.x === 'length';
      case 'rt': return onlyLooks(i) && !this.early.get(i)?.rest;
      case 'setmem': return true; // see findSums
      case 'setvar': return this.heldIn.get(this.ropeOf(i.a[1])) === i.x;
      case 'callm': return METHODS.has(i.x.key) && this.ofText(i, this.av(i.a[0]));
      case 'getelem': return !(this.av(i.a[1]).f & ~(NUM | NZ)) && !this.av(i.a[1]).o.length;
    }
    return LOOKS.has(i.op);
  };
  // surely calls the method of texts, on one
  B.ofText = function (i, o) {
    if (o.f !== S || i.a.some(x => this.av(x).o.length || this.av(x).f & (O | ARGS)) || (this.c.general ?? this.c).nodes[i.id]?.outside) return false;
    const f = this.a.methods(this.v, o, i.x.key)[0][1];
    return !f.f && f.o.length === 1 && f.o[0].native === `String.prototype.${i.x.key}`;
  };
  // a call that does nothing but give a value: left out when that is known or nothing uses it
  B.onlyGives = function (i) {
    if (i.op !== 'callm' && i.op !== 'call') return false;
    if (i.a.some((x, n) => (n || i.op === 'callm') && (this.av(x).o.length || this.av(x).f & (O | ARGS | BIG | SYM)))) return false;
    if (i.op === 'callm') return GIVES.test(i.x.key) && this.ofText(i, this.av(i.a[0]));
    const f = this.av(i.a[0]);
    return !f.f && f.o.length === 1 && /^(Number|String|parseInt|parseFloat)$/.test(f.o[0].native);
  };
  B.sealed = function (x, code) {
    if (!this.at || this.looks(this.at) && (this.at.op !== 'setmem' || !this.heldIn.has(this.ropeOf(x)))) return code;
    return this.inTable(x) ? this.seal(code) : this.roomsOf(x).reduce((code, room) => `str_shared(${code}, &${room})`, code);
  };
  B.closed = function (x) { const v = this.val(x); return this.inTable(x) ? { ...v, code: this.seal(v.code) } : v; };
  B.seal = function (code) { const v = this.wideCode(code); return v ? `porf_pack(porf_str_seal(${v}))` : `str_seal(${code})`; };
  B.startsAsText = function (i) { return startsAsText(this.v.vals, i); };
  // what is added to when it turns out to be a string, and otherwise
  B.maybeAdd = function (i, other) {
    if (this.wide(i)) {
      const [ a, b ] = i.a.map(x => this.hold(this.val(x)).code);
      return this.assign(i, { av: this.av(i), rep: 'jv', code: `porf_jv_are_num(${a}, ${b}) ? porf_box_num(JUD(${a}) + JUD(${b})) : ${this.em.addOn()}(${a}, ${b})` });
    }
    const a = this.em.conv(this.val(i.a[0]), 'box');
    this.line(`if (ISSTR(${a})) {`);
    this.assign(i, this.sumOf(i));
    this.line('} else {');
    const r = other();
    if (r) this.assign(i, r);
    if (this.spares.has(i)) this.line(`spare${i.id} = 0;`);
    this.line('}');
  };
  // constant text, whole numbers, other numbers and strings, with the most characters a number takes
  B.partsOf = function (parts) {
    const out = [];
    for (let p of parts) {
      const k = constOf(p.av), last = out.at(-1), { digits } = p;
      if (digits && digits.radix === 10 && !digits.to) p = this.val(digits.of);
      if (p.index) p = this.num(p);
      if (k && typeof k.v !== 'symbol') {
        if (last?.text) last.text += String(k.v); else if (String(k.v)) out.push({ text: String(k.v) });
      } else if (p.char) out.push({ chr: p.char, box: this.str(p) });
        else if (p.slice) out.push({ str: p.slice + '.s', part: p.slice, box: this.str(p) });
        else if (p.digits) out.push(this.numeralPart(p));
        else if (boolOnly(p.av)) {
          const x = this.temp('const int', this.em.conv(p, 'b'));
          out.push({ size: `5 - ${x}`, least: 4, most: 5, box: this.str({ ...p, rep: 'b', code: x }), put: () => `put_bool(o, ${x})` });
        }
        else if (p.av.f & ~(NUM | NZ) || p.av.o.length) out.push({ str: this.temp('const u64', this.str(p)), n: sized(p.av) });
        else if (valueRep(p.av, false) === 'f64') out.push({ num: this.temp('const double', this.f64(p)), most: 25 });
        else {
          const int = this.temp('const i64', p.rep === 'i64' ? p.code : p.rep === 'i32' ? this.int32(p) : `(i64)${this.f64(p)}`), { lo, hi } = p.av, size = `1 + (${int} > 9)`;
          out.push({ int, least: lo < 0 ? 1 : String(lo).length, ...lo < 0 || hi > 99 ? { most: Math.max(String(lo).length, String(hi).length), of: lo >= 0 && hi < 1000 ? 'digits_999' : 'digits_of' } : hi < 10 ? { n: 1, put: () => `put_9(o, ${int})` } : { most: 2, size, put: (n = size) => `put_99(o, ${int}, ${n})` } });
        }
    }
    return out;
  };
  const LONG = /[^\0-\xff]/, lengthOf = p => p.part ? p.part + '.n' : `SLEN(${p.str})`;
  // whether characters fit into one byte, and there are any
  const narrow = parts => { const l = parts.filter(p => p.chr).map(p => p.chr); return l.length ? [ `(u32)${l.length > 1 ? `(${l.join(' | ')})` : l[0]} < 256` ] : []; };
  B.boxesOf = function (parts) { return `(u64[]){ ${parts.map(p => p.text ? this.em.str(p.text) : p.box ?? p.str ?? `BD(${p.num ?? `(double)${p.int}`})`).join(', ')} }`; };
  // there are 16 bytes more than they need: what is short is written without looking at its length.
  // on: o is where they end afterwards
  const upTo = n => n > 8 ? n + 15 & ~15 : n > 4 ? 8 : n > 2 ? 4 : n;
  B.putParts = function (parts, on) {
    parts.forEach((p, k) => {
      const n = p.text?.length ?? p.n, end = !on && k === parts.length - 1, moved = code => this.line(end ? `${code};` : `o = ${code};`);
      if (p.put) moved(p.put(p.n || p.len));
        else if (n === 1 || p.chr) this.line(`*o${end ? '' : '++'} = ${p.chr ? `(u8)${p.chr}` : p.text ? p.text.charCodeAt(0) : `*SCHARS(${p.str})`};`);
        else if (n) this.line(`memcpy(o, ${p.text && n <= 8 ? bytesOf(p.text.padEnd(upTo(n), '\0')) : `SCHARS(${p.str ?? this.em.str(p.text)})`}, ${upTo(n)});${end ? '' : ` o += ${n};`}`);
        else if (p.str) moved(p.part ? `slice_put(o, ${p.part})` : `put_short(o, ${p.str})`);
        else if (p.int) moved(`put_digits(o, ${p.digits ?? `${p.of}(${p.int})`}, ${p.int})`);
        else moved(p.chars ? `put_chars(o, ${p.chars}, ${p.len})` : `put_num(o, ${p.num})`);
    });
  };
  // room is found by the most it can be, a new string is as long as it has to be
  B.sizeOf = function (parts, most) {
    const known = parts.reduce((n, p) => n + (p.chr ? 1 : p.text?.length ?? (p.n || most && p.most || 0)), 0);
    if (!most) for (const p of parts) if (p.num) {
      p.chars = 'c' + this.temps++;
      this.line(`u8 ${p.chars}[32];`);
      p.len = this.temp('const u32', `(u32)(put_num(${p.chars}, ${p.num}) - ${p.chars})`);
    } else if (p.size) p.len = this.temp('const u32', p.size);
      else if (p.int && !p.n) {
        p.len = `(u32)${p.digits = this.temp('const struct digits', `${p.of}(${p.int})`)}.n`;
        this.line(`if (${p.digits}.n < ${p.least} || ${p.digits}.n > ${p.most}) __builtin_unreachable();`);
      }
    return (most && parts.filter(p => p.str && !p.n).length > 1 ? '(u64)' : '') + [ ...known ? [ known ] : [], ...parts.filter(p => !p.text && !p.chr && !p.n && !(most && p.most)).map(p => p.str ? lengthOf(p) : p.len) ].join(' + ');
  };
  // a text of several values that nothing is added to later. shared: what is done with one that can be all of it
  B.textFrom = function (i, some, shared = p => p) {
    const number = p => !(p.av.f & ~(NUM | NZ)) && !p.av.o.length;
    // what runs once or ends in an error isn't worth more code
    const seldom = !this.repeats(i) && (this.c.fn.program || this.c.fn.library || i.b.ins.at(-1).op === 'throw');
    if (some.length === 2 && (seldom || !some.some(p => p.char || p.slice || p.digits || p.index || number(p) || boolOnly(p.av) || constOf(p.av) || sized(p.av)))) return `str_cat(${some.map(x => this.str(shared(x))).join(', ')})`;
    if (seldom) return `str_join(${some.length}, (u64[]){ ${some.map(p => p.av.f & I && number(p) && !constOf(p.av) ? this.em.conv(p, 'box') : this.str(p)).join(', ')} })`;
    return this.textOfParts(this.partsOf(some));
  };
  B.textOfParts = function (parts) {
    const strs = parts.filter(p => p.str), chars = narrow(parts), any = () => `str_join(${parts.length}, ${this.boxesOf(parts)})`;
    if (parts.some(p => LONG.test(p.text))) return any();
    this.em.needs(PARTS);
    const t = 'x' + this.temps++;
    this.line(`u64 ${t};`);
    // seven of the longest texts still have a length below 2 ** 32, which str_some looks at
    const many = strs.filter(p => !p.n).length > 7, size = this.temp(many ? 'const u64' : 'const u32', (many ? '(u64)' : '') + this.sizeOf(parts, false));
    if (strs.length) chars.push(`(${strs.map(p => p.str).join(' & ')}) >> 50 & 1${parts.every(p => p.str && !p.n) ? ` && ${size}` : ''}`);
    if (many) chars.push(`${size} <= PORF_STR_MOST`);
    // it can be known how many times 16 bytes it takes
    const block = wide => {
      const [ least, most ] = [ [ 'least', 0 ], [ 'most', Infinity ] ].map(([ k, other ]) => Math.floor((parts.reduce((n, p) => n + (p.chr ? 1 : p.text?.length ?? (p.n || (p[k] ?? other))), 0) * (1 + wide) + 3) / 16));
      this.line('u8 *o;');
      this.line(`u32 p = ${least === most && most < 16 ? `str_few(${size}, ${wide}, ${most}, &o)` : `str_some(${many ? '(u32)' : ''}${size}, ${wide}, &o)`};`);
    };
    const made = wide => {
      this.line(`if (UNLIKELY(!p)) p = str_kept(${many ? '(u32)' : ''}${size}, ${wide});`);
      this.line(`${t} = STR_B(p, ${wide});`);
    };
    this.line(chars.length ? `if (LIKELY(${chars.join(' && ')})) {` : '{');
    block(0);
    this.putParts(parts, false);
    made(0);
    if (chars.length && parts.every(p => p.unit)) {
      this.line('} else {');
      block(1);
      parts.forEach((p, k) => this.line(`((u16*)o)[${k}] = (u16)${p.chr};`));
      made(1);
      this.line('}');
    } else this.line(chars.length ? `} else ${t} = ${any()};` : '}');
    return t;
  };
  B.sumOf = function (i) {
    const list = [], from = [], visit = x => { for (const y of x.a) if (this.summed(y)) visit(y); else { from.push(y); list.push(this.val(y)); } };
    visit(i);
    if (list.length > 1 && constOf(list[0].av)?.v === '' && strOnly(list[1].av)) { list.shift(); from.shift(); }
    const info = this.c.appends?.get(i), extra = text => { if (!this.em.extra.some(x => x.text === text)) this.em.extra.push({ text }); };
    // what nothing is added to later is as long as it has to be, otherwise it's made with room for that
    const grows = this.spares.has(i), added = this.extended.has(i) && (info || this.tabled.has(i) || this.isMaybe(i) || this.spareOf(from[0]) !== null);
    const some = added ? list.slice(1) : list.filter(p => !(p.av.s?.length === 1 && p.av.s[0] === '' && p.av.f === S));
    if (!added && (!grows || some.length < 2)) {
      if (grows) this.line(`spare${i.id} = 0;`);
      const shared = p => {
        const x = from[list.indexOf(p)];
        for (const room of this.roomsOf(x)) this.line(`${room} = 0;`);
        return this.inTable(x) ? { ...p, code: this.seal(p.code) } : p;
      };
      if (some.length === 1) {
        const x = shared(some[0]);
        return { ...x.av.f === S ? x : { rep: 'box' }, av: this.av(i), code: x.av.f === S ? x.code : this.str(x) };
      }
      return { av: this.av(i), rep: 'box', code: some.length ? this.textFrom(i, some, shared) : `str_cat(${list.slice(0, 2).map(x => this.str(shared(x))).join(', ')})` };
    }
    const first = added && this.str(list[0]), holder = this.heldIn.get(this.ropeOf(from[0]));
    const s = this.temp('u64', !added ? this.em.str('') : holder && holder !== this.heldIn.get(i) ? this.seal(first) : first);
    if (added && (info || this.tabled.has(i))) {
      const g = info && `g${info.get.id}`, runs = info && this.stirs(info.get, i);
      // a fast version counts it up for what it only checks as well
      if (g && (!runs || runs.length || this.entries)) this.line(`if (${g} >> 32) porf_str_held--;`);
      // it can have grown since it was read
      if (g && (!runs || runs.some(x => this.acts(x)))) this.cutBack(s, g);
      const parts = this.partsOf(some), own = { av: this.av(i), rep: 'box', code: s };
      if (!parts.length) return own;
      if (parts.length === 1 && parts[0].str && !parts[0].part) {
        // one without characters takes it over, which then can't go on growing where it comes from
        const rooms = new Set(from.slice(1).flatMap(x => this.roomsOf(x)));
        if (rooms.size) this.line(`if (!SLEN(${s})) ${[ ...rooms, 0 ].join(' = ')};`);
        this.line(`${s} = str_append(${s}, ${parts[0].str});`);
        return own;
      }
      const [ one ] = parts, single = parts.length === 1 && !!(one.part || one.chr || one.text);
      extra(PARTS);
      extra(single && one.part ? ADDS_PART : ADDS);
      if (!parts.some(p => LONG.test(p.text))) {
        const size = this.temp('const u64', this.sizeOf(parts, true)), room = this.temp('const u32', `PORF_STR_ROOM((u32)${s})`), n = this.temp('const u32', `SLEN(${s})`);
        const fits = [ ...narrow(parts), `(${[ s, ...parts.filter(p => p.str).map(p => p.str) ].join(' & ')}) >> 50 & 1` ], has = `${n} + ${size} + 20 <= 1ull << ${room}`;
        // the first thing can stay the text it is, several are put behind each other as soon as there is room
        this.line(`if (LIKELY(${[ ...single ? [ `${room} < 32`, has ] : [], ...fits ].join(' && ')})) {`);
        if (!single) this.line(`if (UNLIKELY(${room} >= 32 || !(${has}))) ${s} = str_wider(${s}, ${size});`);
        this.line(`u8 *o = (u8*)SCHARS(${s}) + ${n};`);
        this.putParts(parts, true);
        this.line(`SLEN(${s}) = ${parts.every(p => !p.most) ? `${n} + (u32)${size}` : `(u32)(o - SCHARS(${s}))`};`);
        this.line('} else');
      }
      this.line(`${s} = ${single ? one.part ? `str_adds_part(${s}, ${one.part})` : `str_grow(${s}, ${one.chr ? one.box : this.em.str(one.text)})` : `str_adds(${s}, ${parts.length}, ${this.boxesOf(parts)})`};`);
      return own;
    }
    extra(PARTS);
    extra(ROOM);
    const parts = this.partsOf(some), room = this.temp('u64', added && this.spareOf(from[0]) || '0');
    if (parts.length) {
      const strs = parts.filter(p => p.str).map(p => p.str), exact = parts.every(p => !p.most), last = grows ? 0 : 1, [ one ] = parts;
      const alone = added && parts.length === 1 && (one.chr || one.str && !one.part && !from.slice(1).some(x => this.roomsOf(x).length || this.inTable(x)));
      const get = code => { const r = this.temp('const struct roomy', code); this.line(`${s} = ${r}.s; ${room} = ${r}.room;`); };
      const call = () => {
        if (alone) extra(one.chr ? MORE : FIRST);
        const few = !alone && parts.length < 4 && parts.every(p => p.str || p.text);
        if (few) extra(FEW(parts.length));
        get(few ? `str_more_${parts.length}(${s}, ${room}, ${parts.map(p => p.text ? this.em.str(p.text) : p.box ?? p.str).join(', ')}, ${last})` : !alone ? `str_more(${s}, ${room}, ${parts.length}, ${this.boxesOf(parts)}, ${last})` : one.chr ? `chr_more(${s}, ${room}, ${one.chr})` : `str_first(${s}, ${room}, ${one.str}, ${last})`);
      };
      if (parts.some(p => LONG.test(p.text))) call();
      else {
        const size = this.temp('const u64', this.sizeOf(parts, true)), is = narrow(parts);
        // only a text of bytes has room for one more by that
        if (alone) is.push(`${room} > ${size} << 32`);
        if (added && !(alone && one.chr)) strs.unshift(s);
        if (strs.length) is.push(`(${strs.join(' & ')}) >> 50 & 1`);
        if (added && !alone && parts.every(p => p.str && !p.n)) is.push(size);
        this.line(is.length ? `if (LIKELY(${is.join(' && ')})) {` : '{');
        if (!added) this.line(`if (LIKELY(${size} <= ${START - 20})) { ${s} = STR_B(porf_alloc(${START}, ${TYPES.bytestring}), 0); ${room} = ${START - 20}ull << 32; } else {`);
          else if (!alone) this.line(`if (UNLIKELY(${room} >> 32 <= ${size})) {`);
        if (!alone) { get(`${last ? 'str_ends' : 'str_roomy'}(${s}, ${room}, ${size})`); this.line('}'); }
        this.line(`u8 *o = (u8*)SCHARS(${s}) + (u32)${room};`);
        this.putParts(parts, true);
        const n = exact ? size : this.temp('const u64', `(u64)(o - SCHARS(${s})) - (u32)${room}`);
        this.line(`${room} += ${n} - (${n} << 32);`);
        this.line(`SLEN(${s}) = (u32)${room};`);
        if (is.length) { this.line('} else {'); call(); }
        this.line('}');
      }
    }
    if (grows) this.line(`spare${i.id} = ${room};`);
    return { av: this.av(i), rep: 'box', code: s };
  };

  // a general object can hold a growing string as a rope: an element of a list, or what has a text as its key
  B.ropePlace = function (o, k) {
    const list = this.em.conv(o, 'box'), [ kind, key ] = this.anyKey(k), at = { int: key, num: `d2idx(${key})`, key: `d2idx(UD(${key}))` }[kind];
    const tests = [ typeOfAV(o.av) !== TYPES.array && `(${list} >> 43) == (${ARRAY_B} >> 43)`, kind === 'key' && `ISNUM(${key})` ].filter(x => x);
    return { text: kind === 'key' ? `ISSTR(${key})` : null, element: [ ...tests, '' ].join(' && '), at: `(u32)${list}, ${at}` };
  };
  B.ropeGet = function (i, o, k = null) {
    if (k) {
      const { text, element, at } = this.ropePlace(o, k), found = this.temp('u64', '0');
      if (text) {
        this.line(`if (${text}) {`);
        const r = this.ropeRead(o, this.arg(k), this.full(i));
        this.line(`v${i.id} = ${r.code};`);
      }
      this.line(`${text ? '} else ' : ''}if (${element}(${found} = porf_arr_writable(${at})) != 0) {`);
      this.line(`v${i.id} = porf_pack(porf_unpack(${found}));`);
      this.line('} else {');
      this.line(`v${i.id} = ${this.gen({ type: 'MemberExpression', object: this.operand(o), property: this.operand(k), computed: true, optional: false }).code};`);
      this.line('}');
      return;
    }
    this.line(`v${i.id} = ${this.ropeRead(o, i.x, this.full(i)).code};`);
  };
  // in two steps: what is there, then with something added
  B.ropeKey = function (key) {
    const hash = typeof key === 'string' ? hashOf(key) : null, k = typeof key === 'string' ? this.link.text(key, this.f) : key;
    return [ k, hash === null ? this.link.call('__Porffor_object_hash', [ k ]) : num32(hash) ];
  };
  B.ropeRead = function (o, key, av) {
    this.link.uses(TYPES.__porffor_rope);
    this.link.include('__Porffor_rope_add');
    return this.result(this.link.call('__Porffor_object_getAppend', [ this.arg(o), ...this.ropeKey(key), typeof key === 'string' && !this.once() && this.link.site(this.f) || num32(0) ]), av);
  };
  B.ropeWrite = function (o, key, v) { this.line(`${this.link.call('__Porffor_object_setAppend', [ this.arg(o), ...this.ropeKey(key), this.arg(v), num32(this.f.strict ? 1 : 0) ]).text};`); };
  // what is there stays as it is when it's a text; else it becomes a primitive, before what is added does
  B.ropePrimitive = function (i) {
    const get = this.ropeOf(i), av = this.av(get), v = 'v' + get.id, other = this.appendOf(get).sum.a[1];
    if (!av.o.length && !(av.f & O && other.op === 'toprim' && this.acts(other))) return;
    if (this.fast && this.v.checks.has(i)) return this.line(`if (UNLIKELY(ISOBJECT(${v}) && !ISROPE(${v}))) ${this.exit(i)}`);
    this.line(`if (ISOBJECT(${v}) && !ISROPE(${v})) {`);
    this.line(`${v} = ${this.em.conv(this.primitive(i, { av, rep: 'box', code: v }, i.x), 'box')};`);
    this.line('}');
  };
  B.ropeAdd = function (i, info) {
    const b = this.summed(i.a[1]) ? this.sumOf(i.a[1]) : this.val(i.a[1]), r = 'v' + i.id, a = 'v' + info.get.id, g = info.own && 'g' + info.get.id;
    if (g) this.line(`if (${g} >> 32 & 1) porf_str_held--;`);
    this.line(`if (ISSTR(${a}) || ISROPE(${a})) {`);
    if (g) {
      const s = this.temp('const u64', this.str(b));
      this.line(`if (${g} >> 33) {`);
      this.cutBack(a, g);
      this.line(`${r} = str_append(${a}, ${s});`);
      this.line(`} else ${r} = rope_add(${a}, ${s});`);
    } else this.line(`${r} = rope_add(${a}, ${this.str(b)});`);
    this.line('} else {');
    const p = this.gen({ type: 'BinaryExpression', operator: '+', left: this.operand({ av: this.av(info.get), rep: 'box', code: a }), right: this.operand(b) });
    this.line(`${r} = ${this.em.conv(p, 'box')};`);
    this.line('}');
  };
  B.ropeFlat = function (x) {
    const code = 'v' + x.id;
    this.line(`if (ISROPE(${code})) {`);
    this.line(`${code} = ${this.em.conv(this.builtin('__Porffor_rope_flat', [ { av: this.av(x), rep: 'box', code } ], STRING), 'box')};`);
    this.line('}');
  };
  // without what was added since it was read, which is what g<id> tells
  B.cutBack = function (s, g) { this.line(`if (UNLIKELY(SLEN(${s}) != (u32)${g} && (u32)${g} != 0xffffffffu)) ${s} = str_sub(${s}, 0, (u32)${g});`); };
  B.ropeSet = function (i, o, info, k = null) {
    const v = { av: this.av(info.sum), rep: 'box', code: 'v' + info.sum.id };
    this.line(`if (ISROPE(${v.code})) {`);
    if (k && k.av.f & (NUM | O)) {
      const { text, element, at } = this.ropePlace(o, k);
      this.line(`if (${element}porf_arr_writable(${at}) != 0) porf_arr_set_append(${at}, porf_unpack(${v.code}));`);
      if (text) {
        this.line(`else if (${text}) {`);
        this.ropeWrite(o, this.arg(k), v);
        this.line('}');
      }
      this.line('else {');
      this.genericSetElem(i, o, k, this.builtin('__Porffor_rope_flat', [ v ], STRING));
      this.line('}');
      this.line('} else {');
      this.genericSetElem(i, o, k, v);
      this.line('}');
      return;
    }
    this.ropeWrite(o, k ? this.arg(k) : i.x, v);
    this.line('} else {');
    if (k) this.genericSetElem(i, o, k, v); else this.genericSet(i, o, i.x, v);
    this.line('}');
  };
  E.anyStr = function () {
    return this.helper('#any_str', [ { name: '#v', type: C.u64 } ], C.u64, b => {
      b.line('if (ISSTR(tv)) return tv;');
      b.line('if (ISNUM(tv)) return num_str(UD(tv));');
      b.line(`return ${b.builtin('__ecma262_ToString', [ { av: new AV(BIG | SYM | S), rep: 'box', code: 'tv' } ]).code};`);
    });
  };
  // when they aren't both numbers
  E.addOn = function () {
    return this.helper('#add_on', [ { name: '#a', type: C.jsval }, { name: '#b', type: C.jsval } ], C.jsval, b => {
      b.line(`if (JISSTR(ta)) return porf_str_append(ta, up_obj(${this.anyStr()}(porf_pack(tb))));`);
      b.line(`return ${this.link.call('__Porffor_add', [ piece(C.jsval, 'ta'), piece(C.jsval, 'tb') ]).text};`);
    });
  };
};
