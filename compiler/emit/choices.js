// which of several texts a value is: a switch, else if after else if, x === 'a' || x === 'b'. Asking for one after the
// other takes longer the more there are. Where the first is asked for, the number of the one it is gets found at once, by
// its length and its first eight characters, and everything that is asked later compares numbers
import { AV, S, NIL, constOf } from '../analyze/value.js';
import { hex } from './heap.js';
import { isIter } from './ops.js';

// with fewer questions, and longer texts, it's no shorter
const FEW = 3, LONG = 64;
// how far it looks back
const FAR = 200;
const GIVEN = new Set([ 'const', 'param', 'this', 'self', 'env' ]), READS = new Set([ 'getvar', 'getprop', 'getelem' ]);

const WORDS = `
static inline __attribute__((always_inline)) u64 word_at(const u8 *p) { u64 x; memcpy(&x, p, 8); return x; }
static PORF_RARE int str_narrow(u64 s, u32 at, u32 n, u8 *t) {
  for (u32 i = 0; i < n; i++) {
    const u32 c = str_unit(s, at + i);
    if (c > 0xff) return 0;
    t[i] = (u8)c;
  }
  return 1;
}
static PORF_RARE int str_goes_on(u64 s, u32 at, u64 t) {
  for (u32 i = 0; i < SLEN(t); i++) if (str_unit(s, at + i) != str_unit(t, i)) return 0;
  return 1;
}`;

const isText = av => av.f === S && !av.o.length, isWide = s => /[^\0-\xff]/.test(s);
// eight of its characters as they are in memory
const word = (s, at) => hex([ ...s.slice(at, at + 8) ].reduceRight((r, c) => r << 8n | BigInt(c.charCodeAt(0)), 0n));
// without what was only looked at
const source = x => { while (x.op === 'refine' || x.op === 'tdz') x = x.a[0]; return x; };

export default (B, E) => {
  // C for the number of a text among texts, from 1, when it is one of them or of all there can be
  E.whichOf = function (texts, all = null) {
    const key = JSON.stringify([ texts, all ]), made = this.extra.filter(x => x.which);
    let f = made.find(x => x.which === key);
    if (f) return f.name;
    this.needs(WORDS);
    const name = `which${made.length}`, sizes = new Map(), narrow = texts.filter(t => !isWide(t)), most = Math.max(0, ...narrow.map(t => t.length));
    for (const t of narrow) { if (!sizes.has(t.length)) sizes.set(t.length, []); sizes.get(t.length).push(t); }
    const number = t => texts.indexOf(t) + 1;
    // what is behind its first eight
    const rest = t => {
      const l = [];
      for (let k = 8; k < t.length; k += 8) { const at = Math.min(k, t.length - 8); l.push(`(word_at(p + ${at}) ^ ${word(t, at)})`); }
      return l.length ? `if ((${l.join(' | ')}) == 0) ` : '';
    };
    const ways = [ ...sizes ].sort(([ a ], [ b ]) => a - b).map(([ n, list ]) => {
      if (!n || all && all.every(t => t.length !== n || t === list[0])) return `case ${n}: return ${number(list[0])};`;
      const first = new Map();
      for (const t of list) { const k = word(t, 0); first.set(k, (first.get(k) ?? '') + `${rest(t)}return ${number(t)}; `); }
      return `case ${n}: switch (${n === 1 ? 'p[0]' : n < 8 ? `word_at(p) & ${hex((1n << BigInt(n * 8)) - 1n)}` : 'word_at(p)'}) { ${[ ...first ].map(([ k, s ]) => `case ${k}: ${s}${s.startsWith('if') ? 'break; ' : ''}`).join('')}} break;`;
    });
    const far = texts.filter(isWide).map(t => `  if (n == ${t.length} && str_goes_on(s, at, ${this.str(t)})) return ${number(t)};\n`).join('');
    this.extra.push({ which: key, name, text: `static inline __attribute__((always_inline)) u32 ${name}(const u8 *p, u32 n) {\n  switch (n) {\n    ${ways.join('\n    ')}\n  }\n  return 0;\n}
static PORF_RARE u32 ${name}_wide(u64 s, u32 at, u32 n) {\n  u8 t[${most + 8}] = { 0 };\n${far}  return n <= ${most} && str_narrow(s, at, n, t) ? ${name}(t, n) : 0;\n}` });
    return name;
  };
  // the value and the text i compares
  B.comparesText = function (i) {
    if (i.op !== 'bin' || !/^[!=]==?$/.test(i.x) || !this.used.has(i) || this.isConst(i) || this.typeTest(i)) return null;
    const [ a, b ] = i.a.map(x => constOf(this.av(x))?.v), x = i.a[typeof a === 'string' ? 1 : 0], text = typeof a === 'string' ? a : b, av = this.av(x);
    if (typeof text !== 'string' || text.length > LONG || !(av instanceof AV) || !(av.f & S) || constOf(av) || i.x.length === 2 && (av.f & ~(S | NIL) || av.o.length)) return null;
    // those that are no text in memory are compared as what they are
    return this.char(x) || this.hit(x) || this.growing.has(x) || this.appendOf(this.ropeOf(x)) ? null : { i, x, text };
  };
  B.findChoices = function () {
    const all = this.choices = new Map(), { c } = this;
    if (!c.ssa.ops.has('bin')) return;
    const entries = this.entries ?? [], before = new Set(entries.filter(e => !e.after).map(e => e.i)), behind = new Set(entries.filter(e => e.after).map(e => e.i));
    // whether a variable is still there later
    const stays = !entries.length && !c.fn.async && !c.fn.generator;
    // whether from comes before to on the only way there, and nothing is changed in between
    const near = (from, to) => {
      if (before.has(to)) return false;
      let { b } = to, k = b.ins.indexOf(to);
      for (let n = 0; n < FAR; n++) {
        while (--k < 0) {
          const ways = b.preds.filter((_, n) => this.v.edges[b.first + n]);
          if (ways.length !== 1 || ways[0].id >= b.id) return false;
          [ b ] = ways;
          k = b.ins.length;
        }
        const i = b.ins[k];
        if (behind.has(i)) return false;
        if (i === from) return true;
        if (before.has(i) || !(isIter(i) ? this.iterQuiet(i) : this.again(i))) return false;
      }
      return false;
    };
    // whether both are the same, also when it was read again
    const same = (x, y) => {
      x = source(x); y = source(y);
      if (x === y) return true;
      if (x.op !== y.op || x.x !== y.x || x.a.length !== y.a.length) return false;
      return GIVEN.has(x.op) || READS.has(x.op) && !this.acts(x, true) && near(x, y) && x.a.every((z, n) => same(z, y.a[n]));
    };
    const open = new Map(), key = x => { x = source(x); return !READS.has(x.op) ? x : typeof x.x === 'object' ? x.x : x.op + x.x; };
    for (const b of c.ssa.blocks) if (this.v.reach[b.id]) for (const i of b.ins) {
      const t = this.comparesText(i);
      if (!t) continue;
      const k = key(t.x), groups = open.get(k) ?? [];
      let g = groups.slice(0, 4).find(g => same(g.at(-1).x, t.x) && (stays ? this.dominates(g[0].i.b, b) : near(g.at(-1).i, i)));
      if (!g) { groups.unshift(g = []); open.set(k, groups); }
      g.push(t);
    }
    for (const groups of open.values()) for (const list of groups) if (list.length >= FEW) {
      const g = { first: list[0].i, name: `nth${list[0].i.id}`, texts: [ ...new Set(list.map(t => t.text)) ] };
      for (const t of list) all.set(t.i, { g, text: t.text });
    }
  };
  B.choose = function (i) {
    const t = this.choices.get(i);
    if (!t) return null;
    const { first, name, texts } = t.g;
    if (i === first) {
      const v = this.val(i.a.find(x => typeof constOf(this.av(x))?.v !== 'string')), which = this.em.whichOf(texts, v.av.s), part = v.slice;
      const x = part ? null : this.em.conv(v, 'box'), w = part ? null : this.wideCode(x), s = part ? `${part}.s` : w ? `pk_obj(${w})` : x;
      const [ from, at, n ] = part ? [ `slice_chars(${part})`, `${part}.at`, `${part}.n` ] : [ `SCHARS(${s})`, '0', `SLEN(${s})` ];
      const code = `${part || isText(v.av) ? '' : `!ISSTR(${x}) ? 0 : `}LIKELY(!SWIDE(${s})) ? ${which}(${from}, ${n}) : ${which}_wide(${s}, ${at}, ${n})`;
      this.line(`${this.variableOf('u32', name)} = ${code};`);
    }
    return { av: this.av(i), rep: 'b', code: `(${name} ${i.x[0]}= ${texts.indexOf(t.text) + 1})` };
  };
};
