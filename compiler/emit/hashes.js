import { AV, I, NIL, NUM, NZ, S, constOf } from '../analyze/value.js';

// for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0
// Each round waits for the one before. Only the low 32 bits of h count though, so 16 characters can be added in any order:
// h * 31 ** 16 + s[i] * 31 ** 15 + s[i + 1] * 31 ** 14 + … + s[i + 15]
// A function that does this is called where the loop is entered. The loop stays for short texts and everything unusual.
// Without `| 0` h is a whole number that grows with each round. That is a double in the loop, which is turned into an int
// and back each time, so the function also does short texts then, in i64

// by: what each of 16 characters, the hash before and 1 are multiplied with
const FACTORS = `
#ifdef __TINYC__
#define HASH_FACTORS(x)
#else
#define HASH_FACTORS(x) __asm__("" : "+r"(x)); // a compiler that knows them doesn't make one product of vectors of it
#endif`;
const RUN = `
static PORF_LEAF u32 hash_run(const u8 *p, u32 n, u32 h, const u32 *by) {
  HASH_FACTORS(by)
  do {
    h = h * by[16] + by[17];
    for (u32 i = 0; i < 16; i++) h += p[i] * by[i];
    p += 16;
  } while (--n);
  return h;
}
static PORF_LEAF u32 hash_run_wide(const u16 *p, u32 n, u32 h, const u32 *by) {
  HASH_FACTORS(by)
  do {
    h = h * by[16] + by[17];
    for (u32 i = 0; i < 16; i++) h += p[i] * by[i];
    p += 16;
  } while (--n);
  return h;
}
static inline __attribute__((always_inline)) u32 hash_blocks(u64 s, u32 i, u32 n, u32 h, const u32 *by) {
  return SWIDE(s) ? hash_run_wide((const u16*)SCHARS(s) + i, n, h, by) : hash_run(SCHARS(s) + i, n, h, by);
}`;
// the same for h % of, where a product needs more than 32 bits
const RESTS = `
static PORF_LEAF u64 hash_rest(const u8 *p, u32 n, u64 h, const u32 *by, u32 of) {
  HASH_FACTORS(by)
  do {
    h = h * by[16] + by[17];
    for (u32 i = 0; i < 16; i++) h += (u64)p[i] * by[i];
    h %= of;
    p += 16;
  } while (--n);
  return h;
}
static PORF_LEAF u64 hash_rest_wide(const u16 *p, u32 n, u64 h, const u32 *by, u32 of) {
  HASH_FACTORS(by)
  do {
    h = h * by[16] + by[17];
    for (u32 i = 0; i < 16; i++) h += (u64)p[i] * by[i];
    h %= of;
    p += 16;
  } while (--n);
  return h;
}
static inline __attribute__((always_inline)) u64 hash_rests(u64 s, u32 i, u32 n, u64 h, const u32 *by, u32 of) {
  return SWIDE(s) ? hash_rest_wide((const u16*)SCHARS(s) + i, n, h, by, of) : hash_rest(SCHARS(s) + i, n, h, by, of);
}`;
// a whole number that isn't too large to be added up
const WHOLE = `
static inline __attribute__((always_inline)) int hash_whole(double d, double most) { return fabs(d) <= most && (double)(i64)d == d; }`;

const BOTH = 2 ** 32, EXACT = 2 ** 53;
// what h is at most when it starts to grow, and grows by in all rounds together: it stays exact
const FAR = 2 ** 51, GROWN = 2 ** 52;
const LONGEST = 8; // blocks of such a loop
const number = av => av instanceof AV && (av.f & NUM) !== 0 && !(av.f & ~(NUM | NZ)) && !av.o.length;
const copies = i => i.op === 'toprim' || i.op === 'refine';
const low = n => Number(BigInt.asUintN(32, BigInt(n)));
const times = (a, b) => Math.imul(a, b) >>> 0;

export default B => {
  // the loop that starts with h, if all it does is such a sum
  B.hashOf = function (h) {
    this.hashes ??= new Map();
    let r = this.hashes.get(h);
    if (r === undefined) this.hashes.set(h, r = find(this, h));
    return r;
  };

  const find = (b, head) => {
    const { fn } = b.c, set = b.loops.get(head), seen = new Set();
    if (b.entries || fn.async || fn.generator || set.size > LONGEST) return null;
    const ways = x => x.preds.filter((_, n) => b.v.edges[x.first + n]);
    // one block after the other
    const last = head.ins.at(-1);
    if (last?.op !== 'br' || !set.has(head.succs[0]) || set.has(head.succs[1])) return null;
    let end = head.succs[0], n = 1;
    for (; ; end = end.succs[0]) {
      if (!set.has(end) || end === head || ways(end).length !== 1 || end.succs.length !== 1 || end.phis.some(p => b.used.has(p))) return null;
      n++;
      if (end.succs[0] === head) break;
    }
    if (n !== set.size) return null;
    const back = head.preds.indexOf(end), phis = head.phis.filter(p => b.used.has(p) && !b.isConst(p));
    if (phis.length !== 2 || phis.some(p => b.homes?.has(p) || !number(b.av(p)) || !/^(i32|i64|f64)$/.test(b.rep(p)))) return null;
    // what was there before the loop
    const outside = x => b.isConst(x) || !set.has(x.b);
    const plain = x => { for (; set.has(x.b) && (copies(x) || x.op === 'un' && x.x === '+') && number(b.av(x.a[0])); x = x.a[0]) seen.add(x); return x; };
    const value = x => { const k = number(b.av(x)) ? constOf(b.av(x)) : null; return k && Number.isInteger(k.v) && Math.abs(k.v) <= EXACT ? k.v : null; };

    // i goes up by one
    const steps = p => { const x = plain(p.a[back]); if (x.op !== 'bin' || x.x !== '+' || !set.has(x.b) || plain(x.a[0]) !== p || value(x.a[1]) !== 1) return false; seen.add(x); return true; };
    const i = phis.find(p => b.rep(p) !== 'f64' && steps(p)), sum = phis.find(p => p !== i);
    if (!i) return null;
    // the text, which is read again in each round if it's a variable
    let text = null, narrow = false;
    const source = (x, at) => { for (; set.has(x.b) && (x.op === 'refine' || x.op === 'tdz'); x = x.a[0]) seen.add(x); if (set.has(x.b)) seen.add(x); return b.viewBase(x, at); };
    const known = x => { const k = b.isConst(x) ? constOf(b.av(x)) : null; return typeof k?.v === 'string' ? k.v : null; };
    const isText = (x, at) => {
      const av = b.av(x);
      if (!(av instanceof AV) || av.o.length || !(av.f & S) || av.f & ~(S | NIL)) return false;
      const base = source(x, at);
      if (text && base !== text && !(known(text) !== null && known(base) === known(text)) || !b.steady(base, set)) return false;
      text ??= base;
      return true;
    };
    const ofText = (x, name) => x.op === 'callm' && x.x.key === name && !b.isGeneral(x) && b.ofText(x, new AV(S));
    const isFirst = x => x.a.length < 2 || value(x.a[1]) === 0;
    const spot = (x, at) => x.a.length === 2 && plain(x.a[1]) === i && isText(x.a[0], at);
    const reads = x => {
      if (!set.has(x.b)) return false;
      if (ofText(x, 'codePointAt')) {
        // where a character can't be half of one
        if (!spot(x, x)) return false;
        narrow = true;
      } else if (ofText(x, 'charCodeAt') && !isFirst(x)) { if (!spot(x, x)) return false; } else {
        if (!ofText(x, 'charCodeAt')) return false;
        let c = x.a[0];
        for (; set.has(c.b) && copies(c); c = c.a[0]) seen.add(c);
        if (!set.has(c.b) || !(c.op === 'getelem' ? spot(c, c) : ofText(c, 'charAt') && spot(c, c))) return false;
        seen.add(c);
      }
      seen.add(x);
      return true;
    };
    // as long as i is below the length, or a number
    const test = last.a[0];
    if (test.op !== 'bin' || test.x !== '<' && test.x !== '>' || test.b !== head || plain(test.a[test.x === '<' ? 0 : 1]) !== i) return null;
    seen.add(test);
    let limit = plain(test.a[test.x === '<' ? 1 : 0]);
    if (limit.op === 'getprop' && limit.x === 'length' && set.has(limit.b)) {
      if (!isText(limit.a[0], limit)) return null;
      seen.add(limit);
      limit = null;
    } else if (!outside(limit) || !/^i(32|64)$/.test(b.rep(limit))) return null;

    // x as own * h + lo … hi (never -0 unless `zero`).
    // low: that its low 32 bits are those of h * h + c * the character + k. cut: that x is made of these alone.
    // raw: x isn't the same for another h with the same low 32 bits. line: as low, but for x itself.
    // last: what to do with many rounds when nothing follows. code: x in i64
    const form = x => {
      x = plain(x);
      const k = value(x);
      if (k !== null) return { own: 0, lo: k, hi: k, zero: Object.is(k, -0), low: { h: 0, c: 0, k: low(k) }, line: { h: 0, c: 0, k }, is: k, code: `${k}ll` };
      if (x === sum) return first;
      if (!set.has(x.b)) return null;
      if (reads(x)) return { own: 0, lo: 0, hi: 65535, low: { h: 0, c: 1, k: 0 }, line: { h: 0, c: 1, k: 0 }, code: 'c' };
      const r = x.op === 'bin' ? joined(x.x, x.a[0], x.a[1]) : isImul(x) ? joined('imul', x.a[1], x.a[2]) : null;
      if (r) seen.add(x);
      return r;
    };
    const isImul = x => x.op === 'callm' && x.x.key === 'imul' && x.a.length === 3 && b.a.methods(b.v, b.av(x.a[0]), 'imul').every(([ , f ]) => !f.f && f.o.length === 1 && f.o[0].native === 'Math.imul');
    const each = (x, y, f) => x && y && { h: f(x.h, y.h), c: f(x.c, y.c), k: f(x.k, y.k) };
    const scaled = (x, by) => x.low && { h: times(x.low.h + x.own, by), c: times(x.low.c, by), k: times(x.low.k, by) };
    const range = (x, by) => x.own ? [ -Infinity, Infinity ] : [ x.lo * by, x.hi * by ].sort((a, b) => a - b);
    // the low 32 bits of x * by as an int, or for a start of 0 as one without a sign
    const wrapped = (x, by, code, start = -(2 ** 31)) => {
      const [ lo, hi ] = range(x, by), same = lo >= start && hi < start + BOTH, cut = start ? '(int)' : '(u32)';
      return { own: 0, lo: same ? lo : start, hi: same ? hi : start + BOTH - 1, low: scaled(x, by), cut, line: same && each(x.line, x.line, a => a * by), last: same && by === 1 ? x.last : null, code: `(i64)${cut}${code}` };
    };
    const some = (lo, hi, code) => ({ own: 0, lo, hi, low: null, line: null, code });
    const joined = (op, x, y) => {
      if (!number(b.av(x)) || !number(b.av(y))) return null;
      const same = plain(x) === plain(y);
      x = form(x); y = form(y);
      if (!x || !y) return null;
      if (x.is !== undefined && (op === '*' || op === 'imul' || op === '|' || op === '&' || op === '^')) [ x, y ] = [ y, x ];
      const k = y.is, int = -(2 ** 31), both = `((u32)${x.code} ${op === 'imul' ? '*' : op} (u32)${y.code})`;
      switch (op) {
        case '+': case '-': {
          const f = op === '+' ? (a, b) => a + b : (a, b) => a - b, own = f(x.own, y.own), lo = op === '+' ? x.lo + y.lo : x.lo - y.hi, hi = op === '+' ? x.hi + y.hi : x.hi - y.lo;
          return Math.abs(own) > 1 || lo < -EXACT || hi > EXACT ? null : { own, lo, hi, zero: x.zero && (op === '+' ? y.zero : y.lo <= 0 && y.hi >= 0), raw: x.raw || y.raw, low: each(x.low, y.low, (a, b) => f(a, b) >>> 0), line: each(x.line, y.line, f), code: `(${x.code} ${op} ${y.code})` };
        }
        case '*': {
          if (k === undefined || x.own) return null;
          const [ lo, hi ] = range(x, k);
          return lo < -EXACT || hi > EXACT ? null : { own: 0, lo, hi, zero: k > 0 ? x.zero : k === 0 || x.lo <= 0 && x.hi >= 0, raw: x.raw, low: scaled(x, low(k)), line: each(x.line, x.line, a => a * k), code: `(${x.code} * ${y.code})` };
        }
        case 'imul': return k === undefined ? some(int, -int - 1, `(i64)(int)${both}`) : wrapped(x, low(k) | 0, both);
        case '<<': return k === undefined ? null : wrapped(x, 2 ** (k & 31), `((u32)${x.code} << ${k & 31})`);
        case '>>': return k === undefined ? null : k & 31 ? some(int, -int - 1, `((i64)(int)${x.code} >> ${k & 31})`) : wrapped(x, 1, x.code);
        case '>>>': return k === undefined ? null : k & 31 ? some(0, BOTH - 1, `(i64)((u32)${x.code} >> ${k & 31})`) : wrapped(x, 1, x.code, 0);
        case '|': case '^': return (op === '|' && same) || k !== undefined && low(k) === 0 ? wrapped(x, 1, x.code) : some(int, -int - 1, `(i64)(int)${both}`);
        case '&': {
          const bits = k === undefined ? 0 : low(k);
          if (same || bits === BOTH - 1) return wrapped(x, 1, x.code);
          if (!bits || bits >= -int) return some(int, -int - 1, `(i64)(int)${both}`);
          return { ...some(0, bits, `(i64)${both}`), last: bits & bits + 1 || !x.low ? null : { ...scaled(x, 1), cut: `${bits}u & ` } };
        }
        case '%': {
          if (!(k > 0) || x.own || x.lo < 0) return null;
          if (x.hi < k) return x;
          if (k === BOTH && !x.zero) return wrapped(x, 1, x.code, 0);
          const { h, c, k: more } = x.line ?? { h: -1 };
          return { ...some(0, k - 1, `(${x.code} % ${k}ll)`), zero: x.zero, last: k <= -int && h >= 0 && c >= 0 && more >= 0 ? { h, c, k: more, of: k } : null };
        }
      }
      return null;
    };

    // h is within 32 bits after each round, perhaps never negative, or it grows
    let first, next, grows = false;
    for (const lo of [ -BOTH, 0 ]) {
      first = { own: 0, lo, hi: BOTH, zero: true, raw: true, low: { h: 1, c: 0, k: 0 }, line: { h: 1, c: 0, k: 0 }, code: 'h' };
      next = form(sum.a[back]);
      if (next && (next.zero || next.lo < lo || next.hi > BOTH)) next = null;
      if (next) break;
    }
    if (!next) {
      first = { own: 1, lo: 0, hi: 0, zero: true, raw: true, low: { h: 0, c: 0, k: 0 }, line: null, code: 'h' };
      next = form(sum.a[back]);
      if (!next || next.zero) return null;
      grows = true;
    }
    if (!text || !text.variable && (b.char(text) || b.sliced(text))) return null;
    // and nothing else
    for (const x of set) for (const y of [ ...x.phis, ...x.ins ]) if (!seen.has(y) && y !== i && y !== sum && y !== last && y.op !== 'jmp' && (b.effect(y) || b.used.has(y) && !b.isConst(y))) return null;
    const out = head.succs[1], live = u => b.used.has(u) || b.slow?.used.has(u);
    // whether what comes after the loop needs nothing else of it
    const past = head.ins.every(x => x.uses.every(u => set.has(u.b) || !live(u))) ? out : null;
    const by = !grows && next.last ? next.last : next.low && (grows ? lowAfter(b, sum, set) : next.cut || !next.raw) ? { ...next.low, h: low(next.low.h + next.own), cut: next.cut } : null;
    return by || b.rep(sum) === 'f64' ? { i, sum, text, limit, narrow, grows, from: first.lo, next, past, by } : null;
  };
  // whether only the low 32 bits of h count after the loop. Not when it's added to again and again: that gets too large to be exact
  const lowAfter = (b, h, set) => {
    const both = b.slow ?? b, seen = new Set();
    const bounded = x => { const av = both.av(x); return number(av) && !(av.f & (NUM & ~I)) && av.lo >= -(2 ** 40) && av.hi <= 2 ** 40; };
    const only = x => seen.has(x) || (seen.add(x), x.uses.every(u => {
      if (!b.used.has(u) && !b.slow?.used.has(u)) return true;
      if (set.has(u.b)) return x === h || copies(u) && only(u);
      if (copies(u) || u.op === 'phi' && !b.loops.has(u.b)) return number(both.av(u)) && only(u);
      if (u.op === 'un') return u.x === '~';
      if (u.op !== 'bin') return false;
      const y = u.a[u.a[0] === x ? 1 : 0];
      return /^([&|^]|<<|>>>?)$/.test(u.x) ? number(both.av(y)) : (u.x === '+' || u.x === '-') && bounded(y) && only(u);
    }));
    return only(h);
  };

  // whether b is entered around the loop that starts with h
  B.skips = function (h, b) { return !!this.loops?.has(h) && this.hashOf(h)?.past === b; };

  // what each of 16 characters, h before them and 1 are multiplied with
  const factors = ({ h, c, k, of = BOTH }) => {
    const [ m, by, one, more ] = [ of, h, c, k ].map(BigInt), t = [];
    let p = 1n, sum = 0n;
    for (let j = 15; j >= 0; j--) { t[j] = p * one % m; sum = (sum + p * more) % m; p = p * by % m; }
    return [ ...t, p, sum ];
  };

  // to do before the loop that starts with h
  B.hashed = function (h) {
    const r = this.hashOf(h);
    if (!r) return '';
    const { em } = this, { i, sum, text, limit, narrow, grows, from, next, past, by } = r, v = text.variable ? this.baseVal(text) : this.val(text);
    const s = em.conv(v, 'box'), at = `v${i.id}`, all = `v${sum.id}`, double = this.rep(sum) === 'f64', { lo, hi } = this.av(sum);
    let blocks = '';
    if (by) {
      const table = `hash_${by.h}_${by.c}_${by.k}${by.of ? '_' + by.of : ''}`;
      em.needs(FACTORS);
      em.needs(by.of ? RESTS : RUN);
      em.needs(`
static const u32 ${table}[18] = { ${factors(by).map(x => `${x}u`).join(', ')} };`);
      // the last round gives h as it is if that isn't clear from its low 32 bits
      blocks = `
  const u32 blocks = (n - i${by.cut || by.of || grows ? '' : ' - 1'}) >> 4;
  if (blocks) { h = ${by.of ? `hash_rests(s, i, blocks, h, ${table}, ${by.of}u)` : `${by.cut || '(int)'}hash_blocks(s, i, blocks, (u32)h, ${table})`}; i += blocks << 4; }`;
    }
    const each = `i < n; i++) { const i64 c = p[i]; h = ${next.code}; }`, body = `(u64 s, u32 i, u32 n, i64 h) {${blocks}
  ${narrow ? '' : `if (SWIDE(s)) for (const u16 *p = (const u16*)SCHARS(s); ${each}
    else `}for (const u8 *p = SCHARS(s); ${each}
  return h;
}`;
    let f = em.extra.find(x => x.hash === body)?.name;
    if (!f) em.extra.push({ hash: body, name: f = `hash_text${em.extra.filter(x => x.hash).length}`, text: `
static PORF_LEAF i64 ${f}${body}` });
    // the length is looked at first, as most texts are short. There is something to read at the place of undefined as well
    const fits = [ double ? `n > ${at}` : `UNLIKELY(n - ${at} >= 16)`, `${at} >= 0` ];
    if (v.av.f !== S) fits.push(`!ISNIL(${s})`);
    if (limit) fits.push(`n <= SLEN(${s})`);
    if (narrow) fits.push(`!SWIDE(${s})`);
    if (double) { em.needs(WHOLE); fits.push(`hash_whole(${all}, ${grows ? FAR : BOTH}.0)`); }
    if (grows) {
      if (!double && (lo < -FAR || hi > FAR)) fits.push(`(u64)(${all} + ${FAR}ll) <= ${2 * FAR}ull`);
      fits.push(`n - ${at} <= ${Math.floor(GROWN / Math.max(1, -next.lo, next.hi))}ll`);
    } else {
      if (!double && hi > BOTH) fits.push(`${all} <= ${BOTH}ll`);
      if (double ? from === 0 : lo < from) fits.push(`${all} >= ${from}${double ? '.0' : 'll'}`);
    }
    return `{ i64 n = ${limit ? this.as(limit, 'i64') : `SLEN(${s})`}; if (${fits.join(' && ')}) { ${all} = ${f}(${s}, (u32)${at}, (u32)n, (i64)${all}); ${at} = n; ${past ? this.jump(h, past) + ' ' : ''}} } `;
  };
};
