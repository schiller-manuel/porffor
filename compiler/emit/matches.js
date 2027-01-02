// what exec and match find stays in the text while nothing keeps the array: the text and the places of the groups that are asked for.
// no text for null, 1 for undefined. so do the parts split makes
import { AV, S, U, N, NIL, UNDEF, STRING, LENGTH, join, constOf, isTyped, withFlags } from '../analyze/value.js';
import { regexOf } from '../analyze/natives.js';
import { regex, byPoint, groupsAsked, foundArray } from './natives.js';

const GROUP = `
static inline __attribute__((always_inline)) u64 hit_text(u64 s, i32 from, i32 to) { return from < 0 ? JV_UNDEFINED_BITS : str_sub(s, from, to); }`;
// where matchAll is
const WALK = `
struct rx_walk { u64 s; u32 at, code; };
static inline __attribute__((always_inline)) int rx_next(struct rx_walk *g, rx_fn f) {
  if (g->at > SLEN(g->s) || !f(g->s, g->at)) return 1;
  g->at = rx_cap[1] + (rx_cap[1] == rx_cap[0]);
  return 0;
}`;

// where the first n parts are, -1 for those that aren't there. gives how many there are, it looks for no more than `most`
const PARTS = `
static inline __attribute__((always_inline)) u32 cut_parts_in(u64 s, u32 from, u32 to, u64 by, i32 *at, u32 n, u32 most, int wide) {
  const u32 m = SLEN(by), c = str_unit(by, 0), d = m > 1 ? str_unit(by, 1) : 0, step = wide ? 4 : BYTES;
  u32 k = 0;
  if (wide || (c | d) < 256) for (u32 i = from, none = 0; i < to; i += step) {
    const u8 *p = SCHARS(s) + ((size_t)i << wide);
    u64 x = wide ? unit_marks(p, c, 1) : byte_marks(p, c) & FIRSTS;
    if (m > 1) x &= wide ? unit_marks(p + 2, d, 1) : byte_marks(p + 1, d);
    if (x) none = 0; else if (++none == 4) i = str_skip(s, i, to, c) - step;
    for (; x; x &= x - 1) {
      const u32 a = i + (u32)__builtin_ctzll(x) / (64 / step);
      if (a >= to) break;
      if (m > 1 && (a < from || a + m > to || !str_has(s, by, a))) continue;
      if (k < n) { at[k * 2] = from; at[k * 2 + 1] = a; }
      from = a + m;
      if (++k == most) return k;
    }
  }
  if (k < n) { at[k * 2] = from; at[k * 2 + 1] = to; }
  for (u32 i = ++k; i < n; i++) at[i * 2] = -1;
  return k;
}
static NOINLINE u32 cut_parts(u64 s, u32 from, u32 to, u64 by, i32 *at, u32 n, u32 most) {
  if (SLEN(by)) return SWIDE(s) ? cut_parts_in(s, from, to, by, at, n, most, 1) : cut_parts_in(s, from, to, by, at, n, most, 0);
  for (u32 k = 0; k < n; k++) { at[k * 2] = k < to - from ? (i32)(from + k) : -1; at[k * 2 + 1] = from + k + 1; }
  return to - from;
}`;
// only how many there are, the text between them is the unit c
const COUNT = `
static NOINLINE u32 count_parts(u64 s, u32 from, u32 to, u32 c) {
  const u32 wide = SWIDE(s);
  const u8 *const x = SCHARS(s);
  u32 k = 1;
  if (wide || c < 256) for (u32 i = from; i < to; i += 64) {
    u64 at = wide ? far_marks(x + (size_t)i * 2, c, 1) : far_marks(x + i, c, 0);
    if (to - i < 64) at &= (1ull << (to - i)) - 1;
    k += (u32)__builtin_popcountll(at);
  }
  return k;
}`;
const RX_PARTS = `
static NOINLINE u32 rx_parts(rx_fn f, u64 s, i32 *at, u32 n, u32 most) {
  const u32 to = SLEN(s);
  u32 k = 0, from = 0;
  if (to || !f(s, 0)) {
    for (u32 i = 0; i < to && f(s, i);) {
      const u32 a = rx_cap[0], b = rx_cap[1];
      i = a == b ? b + 1 : b;
      if (a >= to) break;
      if (a == b && b == from) continue;
      if (k < n) { at[k * 2] = from; at[k * 2 + 1] = a; }
      from = b;
      if (++k == most) return k;
    }
    if (k < n) { at[k * 2] = from; at[k * 2 + 1] = to; }
    k++;
  }
  for (u32 i = k; i < n; i++) at[i * 2] = -1;
  return k;
}`;

const passes = i => i.op === 'phi' || i.op === 'refine';
const isNil = av => av instanceof AV && !(av.f & ~NIL) && !av.o.length;
const GIVES = /^(exec|match)$/;
// the object with the groups that have a name. it is where the match is
const areGroups = av => av instanceof AV && av.o.length > 0 && av.o.every(o => o.names && isTyped(o));
const takesGroups = i => i.op === 'getprop' && i.x === 'groups';
// the group a name stands for, undefined when that depends on the expression
const numberOf = (av, name) => { const l = new Set(av.o.map(o => o.names.get(name))); return l.size === 1 ? [ ...l ][0] : undefined; };
// what gives one match after the other
const isNext = i => i.op === 'rt' && i.x.name === 'itervalue';
const isSplit = i => i.op === 'callm' && i.x.key === 'split';
const textOnly = av => av instanceof AV && av.f === S && !av.o.length;
// what a call looks for a match in
const subject = i => i.a[/^(exec|test)$/.test(i.x.key) ? 1 : 0];

export default B => {
  // the expressions of a call that surely finds one match at a time
  const finds = (b, i) => {
    const { key } = i.x, exec = key === 'exec' || key === 'test';
    if (!exec && key !== 'match' && key !== 'search' || i.a.length < 2 || b.isGeneral(i) || (b.c.general ?? b.c).nodes[i.id]?.outside) return null;
    const re = b.av(i.a[exec ? 0 : 1]), on = withFlags(b.av(i.a[0]), ~NIL);
    if (re.f & ~NIL || !re.o.length || !re.o.every(o => o.kind === 'regexp' && isTyped(o) && (o.single ?? o).source !== undefined) || !exec && (on.f !== S || on.o.length)) return null;
    const list = re.o.map(regexOf), goOn = list.filter(r => /[gy]/.test(r.flags)).length;
    if (goOn && (!exec || goOn < list.length)) return null;
    const native = `${exec ? 'RegExp' : 'String'}.prototype.${key}`;
    return b.a.methods(b.v, on, key).every(([ , f ]) => !f.f && f.o.length === 1 && f.o[0].native === native) ? list : null;
  };
  // whether a call of split surely cuts a text, at a text or where an expression without groups matches
  const cuts = (b, i) => {
    if (!isSplit(i) || i.a.length !== 2 || b.isGeneral(i) || (b.c.general ?? b.c).nodes[i.id]?.outside) return false;
    const on = withFlags(b.av(i.a[0]), ~NIL), by = b.av(i.a[1]);
    if (!textOnly(on) || !textOnly(by) && (by.f || !by.o.length || !by.o.every(o => o.kind === 'regexp' && isTyped(o) && (o.single ?? o).source !== undefined && b.em.regexps.groups(regexOf(o).source, regexOf(o).flags) === 1))) return false;
    return b.a.methods(b.v, on, 'split').every(([ , f ]) => !f.f && f.o.length === 1 && f.o[0].native === 'String.prototype.split');
  };
  // whether an array pattern does nothing but take the elements
  const onlyTakes = (g, most) => g.x.name === 'getiter' && g.uses.every(y => y.op === 'rt' && (y.x.name === 'iterclose' || y.x.name === 'iternext' && y.x.at < most));
  // the group or part a use asks for, null when it asks for none, undefined when it does something else
  const asks = (b, u, x, split, most) => {
    const k = u.op === 'getelem' && constOf(b.av(u.a[1]))?.v;
    switch (u.op) {
      case 'br': return null;
      case 'un': return u.x === '!' ? null : undefined;
      case 'bin': {
        if (b.typeTest(u)) return null;
        const y = b.av(u.a[u.a[0] === x ? 1 : 0]);
        return /^[!=]==?$/.test(u.x) && isNil(y) && (u.x.length === 2 || constOf(y)) ? null : undefined;
      }
      case 'getprop':
        if (b.isGeneral(u)) return undefined;
        if (areGroups(b.av(x))) return numberOf(b.av(x), u.x);
        return u.x === 'length' ? null : split ? undefined : u.x === 'index' ? 0 : u.x === 'input' ? null : undefined;
      case 'getelem': return u.a[0] === x && !areGroups(b.av(x)) && !b.isGeneral(u) && !b.appendOf(u) && Number.isInteger(k) && k >= 0 && k < most ? k : undefined;
    }
  };
  const decide = (b, i) => {
    const { fn, ssa } = b.c, both = b.slow ? [ b, b.slow ] : [ b ], all = new Set([ i ]), read = new Map(), made = [], props = new Set();
    const reads = (k, u) => read.set(k, (read.get(k) ?? new Set()).add(u));
    const refuse = () => { for (const x of all) b.hits.set(x, null); return null; };
    if (fn.async || fn.generator || b.inPieces()) return refuse();
    // the general version goes on with what the fast one has
    for (const x of all) for (const v of both) {
      if (b.hits.get(x) === null) return refuse();
      if (!v.v.reach[x.b.id] || !v.used.has(x) || v.isConst(x)) continue;
      const av = v.av(x), groups = areGroups(av), split = !groups && av instanceof AV && av.o.length > 0 && !av.o[0].match, most = split ? 16 : 100;
      if (!(av instanceof AV) || x.t || v.checked(x) || av.f & ~NIL || !groups && !av.o.every(o => o.match === av.o[0].match && isTyped(o))) return refuse();
      if (x.op === 'callm') {
        if (split ? !cuts(v, x) : !GIVES.test(x.x.key) || !finds(v, x)) return refuse();
        made.push(x);
      } else if (isNext(x)) {
        if (!v.findsAll(x.a[0].a[0])) return refuse();
        made.push(x);
      } else if (passes(x)) {
        for (const y of x.op === 'phi' ? x.a.filter((y, n) => v.v.edges[x.b.first + n]) : [ x.a[0] ]) if (!v.isConst(y)) all.add(y); else if (!isNil(v.av(y))) return refuse();
      } else if (takesGroups(x)) {
        if (!groups || av.f || v.isGeneral(x) || v.isConst(x.a[0])) return refuse();
        all.add(x.a[0]);
      } else return refuse();
      for (const u of x.uses) {
        if (!v.v.reach[u.b.id] || !v.used.has(u) || u.op === 'refine' && u.a[0] !== x) continue;
        if (passes(u) || !groups && takesGroups(u)) { if (!v.isConst(u)) all.add(u); continue; }
        if (u.op === 'rt' && !groups && onlyTakes(u, most)) {
          for (const y of u.uses) if (y.x.name === 'iternext' && v.used.has(y)) reads(y.x.at, y);
          continue;
        }
        const k = asks(v, u, x, split, most);
        if (k === undefined) return refuse();
        if (u.op === 'getprop' && !groups) props.add(u.x);
        if (k !== null) reads(k, u);
      }
    }
    if (!made.length) return refuse();
    if (!b.loops) b.findLoops();
    const depth = x => b.depths[x.b.id] ?? 0, least = Math.min(...made.map(depth));
    // of parts there are places for all up to the last one asked for
    const groups = made.some(isSplit) ? Array.from({ length: Math.max(-1, ...read.keys()) + 1 }, (_, k) => k) : [ ...read.keys() ].sort((x, y) => x - y);
    const r = { groups, input: props.has('input'), count: props.has('length'), part: false, again: null, type: null, settle: null };
    // when all else about the function is known
    r.settle = () => {
      r.settle = null;
      const isText = u => both.some(v => v.spares && v.used.has(u) && !v.sliced(u) && (u.op === 'getelem' || u.op === 'rt' || v.namesGroup(u)));
      // a text made more than once is kept. what changes after a setjmp isn't sure to be seen behind the longjmp
      r.again = ssa.ops.has('trypush') ? [] : [ ...read ].filter(([ , l ]) => { const texts = [ ...l ].filter(isText); return texts.length > 1 || texts.some(u => depth(u) > least); }).map(([ k ]) => k);
      // the places are those in the whole text, index isn't
      r.part = props.has('index') && made.some(x => x.op === 'callm' && both.some(v => v.spares ? v.sliced(subject(x)) : v.cutsLater(subject(x))));
      r.type = `struct hit${groups.length}${r.again.length ? '_' + r.again.length : ''}${r.part ? '_at' : ''}${r.count ? '_n' : ''}`;
      const text = `${r.type} { u64 s;${groups.length ? ` i32 at[${groups.length * 2}];` : ''}${r.again.length ? ` u64 texts[${r.again.length}];` : ''}${r.part ? ' i32 start;' : ''}${r.count ? ' i32 count;' : ''} };`;
      if (!b.em.extra.some(x => x.text === text)) b.em.extra.push({ text });
    };
    for (const x of all) b.hits.set(x, r);
    return r;
  };
  // those that get to each other are all places or none is
  const found = (b, i) => {
    if (i.op !== 'callm' && !passes(i) && !takesGroups(i) && !isNext(i) || !b.used) return null;
    const known = b.hits.get(i);
    return known === undefined ? decide(b, i) : known;
  };
  B.hit = function (i) {
    const r = found(this, i);
    if (r?.settle && this.spares) r.settle();
    return r;
  };
  // the text it was found in is asked for
  B.keepsInput = function (i) {
    const r = found(this, i);
    return r ? r.input : this.av(i).o.some(o => o.input);
  };
  B.hitAt = x => { while (takesGroups(x)) x = x.a[0]; return 'v' + x.id; };
  // in C, also for what is known to be nothing here
  B.hitOf = function (x, type) { return this.isConst(x) ? `(${type}){ ${this.av(x).f === N ? 0 : 1} }` : this.hitAt(x); };
  // asks for a group by its name
  B.namesGroup = function (i) { return i.op === 'getprop' && areGroups(this.av(i.a[0])); };
  // looks for a match in x and needs no text of its own for that
  B.findsIn = function (i, x) {
    const list = subject(i) === x ? finds(this, i) : null;
    return !!list && !list.some(r => /[gy]/.test(r.flags) && r.flags.includes('u')) && !(GIVES.test(i.x.key) && this.used.has(i) && this.keepsInput(i));
  };
  B.madeHit = function (i, ok, { s, slice }, re) {
    const { groups, again, part, count } = this.hit(i), v = 'v' + i.id, counts = re.counts, least = Math.min(...counts), start = slice ? slice + '.at' : '0';
    this.line(`${v}.s = ${ok} ? ${slice ? slice + '.s' : s} : 0;`);
    if (part) this.line(`${v}.start = ${start};`);
    groups.forEach((k, n) => {
      const [ from, to ] = [ 0, 1 ].map(x => `rx_cap[${k * 2 + x}]`), at = x => `${v}.at[${n * 2 + x}]`;
      const there = !slice ? from : k ? `(${from} < 0 ? -1 : (i32)${start} + ${from})` : `(i32)${start} + ${from}`;
      this.line(k < Math.max(...counts) ? `${at(0)} = ${k < least ? there : `${k} < ${re.groups} ? ${there} : -1`}; ${at(1)} = ${slice ? `(i32)${start} + ` : ''}${to};` : `${at(0)} = -1;`);
    });
    if (count) this.line(`${v}.count = ${re.groups};`);
    again.forEach((k, n) => this.line(`${v}.texts[${n}] = 0;`));
    return { av: this.av(i), rep: 'ref', code: '0u', hit: v };
  };
  // where the parts of the text t are
  B.madeParts = function (i, t, by) {
    const { groups: { length: n }, again, count } = this.hit(i), v = 'v' + i.id, re = by.av.o.length ? regex(this, by, false, null, true) : null, part = t.slice, finds = re && !re.text;
    const s = part ? part + '.s' : this.temp('u64', this.str(t)), on = `${s}, ${part ? `${part}.at, ${part}.at + ${part}.n` : `0, SLEN(${s})`}`, at = `${n ? v + '.at' : '0'}, ${n}, ${count ? '-1' : n}`;
    const add = text => { if (!this.em.extra.some(x => x.text === text)) this.em.extra.push({ text }); };
    const cut = () => {
      const sep = re ? re.text : by, k = constOf(sep.av)?.v, known = typeof k === 'string', x = n || known ? this.str(sep) : this.temp('u64', this.str(sep));
      if (n || known && k.length !== 1) { add(PARTS); return `cut_parts(${on}, ${x}, ${at})`; }
      add(COUNT);
      if (known) return `count_parts(${on}, ${k.charCodeAt(0)})`;
      add(PARTS);
      return `SLEN(${x}) == 1 ? count_parts(${on}, str_unit(${x}, 0)) : cut_parts(${on}, ${x}, ${at})`;
    };
    if (finds) add(RX_PARTS);
    this.line(`${v}.s = ${s};`);
    if (n || count) this.line(`${count ? v + '.count = ' : ''}${finds ? `rx_parts(${re.fn}, ${s}, ${at})` : cut()};`);
    again.forEach((k, n) => this.line(`${v}.texts[${n}] = 0;`));
    return { av: this.av(i), rep: 'ref', code: '0u', hit: v };
  };
  // cuts x and needs no text of its own for that
  B.cutsIn = function (i, x) { return isSplit(i) && i.a[0] === x && textOnly(this.av(i.a[1])) && !!found(this, i); };
  // a call of matchAll whose matches are looked for one by one where they are used
  B.findsAll = function (i) {
    const av = this.av(i);
    return i.op === 'callm' && av instanceof AV && !av.f && !!av.o[0]?.finds && !this.isGeneral(i);
  };
  // the variables it has for that, see placed()
  B.findingAt = function (i) {
    const later = this.neededLater(), inside = !!this.c.steps && (later.has(i) || later.has(i.uses[0]));
    if (!this.em.extra.some(x => x.text === WALK)) this.em.extra.push({ text: WALK });
    return { finds: i, name: `${inside ? 'tF->' : ''}G${i.id}`, type: 'struct rx_walk', inside, whole: false, kept: false, steps: { states: 0, order: -1 } };
  };
  const walk = (b, i) => {
    const p = b.placed(i);
    if (!p?.finds) throw new Error('nothing goes over what matchAll finds');
    return p.inside ? p.name : b.variableOf(p.type, p.name);
  };
  const lookedFor = (b, i, caps) => regex(b, { av: b.av(i.a[1]), rep: 'ref', code: walk(b, i) + '.code' }, caps);
  B.startFinding = function (i, t, v) {
    const g = walk(this, i), re = regex(this, v, false), s = this.temp('u64', this.str(t));
    // at 0 where nothing else is ever stored
    const at = constOf(v.av.o.map(o => this.a.field(o, 'lastIndex').av).reduce((r, x) => join(r, x))) ? '0' : byPoint(re) ? `rx_whole(${s}, ${re.last()})` : re.last();
    this.line(`${g}.s = ${s}; ${g}.at = ${at}; ${g}.code = ${re.code};`);
    return { av: this.av(i), rep: 'x', code: '' };
  };
  // whether there is none any more
  B.findNext = function (i) {
    const [ u ] = i.uses, only = u.op === 'rt' && u.x.name === 'getiter' && u.uses.every(x => /^iter(step|value|close)$/.test(x.x.name));
    // the general version goes on with what the fast one found
    const caps = only ? u.uses.some(x => x.x.name === 'itervalue' && (groupsAsked(this, x) || this.slow && groupsAsked(this.slow, x))) : true;
    return `rx_next(&${walk(this, i)}, ${lookedFor(this, i, caps).fn})`;
  };
  // value: the instruction that takes it, if it is one
  B.foundOne = function (i, value = null) {
    const re = lookedFor(this, i, true), s = walk(this, i) + '.s';
    if (value && this.hit(value)) return this.madeHit(value, '1', { s }, re);
    return foundArray(this, i, this.av(i).o[0].gives.av, re, rest => `rx_array(${s}, ${rest})`);
  };
  // the match an array pattern takes groups of
  B.hitTaken = function (g) {
    const [ x ] = g.a;
    return !this.isConst(x) && this.hit(x) ? x : null;
  };
  B.ofHit = function (i, of = i.a[0]) {
    const { groups, again, part } = this.hit(of), v = this.hitAt(of), named = this.namesGroup(i);
    if (i.op !== 'rt') this.receiver(i);
    // a comparison asks for the type itself, and the general version may need it where the fast one ends
    const reads = u => this.used.has(u) || u.op === 'typeof' && u.uses.some(reads);
    if (this.known(i) || !this.checked(i) && !this.handed.has(i) && !i.uses.some(reads)) return;
    if (i.op === 'getprop' && !named) {
      if (i.x === 'groups') return;
      if (i.x === 'input') return this.assign(i, { av: STRING, rep: 'box', code: v + '.s' });
      if (i.x === 'length') return this.assign(i, { av: LENGTH, rep: 'i32', code: v + '.count' });
      const at = `${v}.at[${groups.indexOf(0) * 2}]`;
      return this.assign(i, { av: LENGTH, rep: 'i32', code: part ? `(${at} - ${v}.start)` : at });
    }
    const k = named ? numberOf(this.av(of), i.x) : i.op === 'rt' ? i.x.at : constOf(this.av(i.a[1])).v, n = groups.indexOf(k), at = `${v}.at[${n * 2}]`;
    if (this.sliced(i)) return this.assign(i, { av: STRING, rep: 'box', code: this.withSlices(`slice_text(slice_between(${v}.s, ${at}, ${v}.at[${n * 2 + 1}]))`) });
    const sure = !(this.av(i).f & U) && !this.checked(i), code = `${sure ? 'str_sub' : 'hit_text'}(${v}.s, ${at}, ${v}.at[${n * 2 + 1}])`, kept = again.includes(k) && `${v}.texts[${again.indexOf(k)}]`;
    if (!sure && !this.em.extra.some(x => x.text === GROUP)) this.em.extra.push({ text: GROUP });
    if (kept) this.line(`if (!${kept}) ${kept} = ${code};`);
    this.assign(i, { av: sure ? STRING : join(STRING, UNDEF), rep: 'box', code: kept || code });
  };
};
