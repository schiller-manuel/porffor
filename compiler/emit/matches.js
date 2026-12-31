// what exec and match find stays in the text while nothing keeps the array: the text and the places of the groups that are asked for.
// no text for null, 1 for undefined
import { AV, S, U, N, NIL, UNDEF, STRING, LENGTH, join, constOf, isTyped, withFlags } from '../analyze/value.js';
import { regexOf } from '../analyze/natives.js';

const GROUP = `
static inline __attribute__((always_inline)) u64 hit_text(u64 s, i32 from, i32 to) { return from < 0 ? JV_UNDEFINED_BITS : str_sub(s, from, to); }`;

const passes = i => i.op === 'phi' || i.op === 'refine';
const isNil = av => av instanceof AV && !(av.f & ~NIL) && !av.o.length;
const GIVES = /^(exec|match)$/;
// the object with the groups that have a name. it is where the match is
const areGroups = av => av instanceof AV && av.o.length > 0 && av.o.every(o => o.names && isTyped(o));
const takesGroups = i => i.op === 'getprop' && i.x === 'groups';
// the group a name stands for, undefined when that depends on the expression
const numberOf = (av, name) => { const l = new Set(av.o.map(o => o.names.get(name))); return l.size === 1 ? [ ...l ][0] : undefined; };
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
  // the group a use asks for, null when it only asks whether there is a match, undefined when it does something else
  const asks = (b, u, x) => {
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
        return u.x === 'index' ? 0 : u.x === 'input' ? null : undefined;
      case 'getelem': return u.a[0] === x && !areGroups(b.av(x)) && !b.isGeneral(u) && !b.appendOf(u) && Number.isInteger(k) && k >= 0 && k < 100 ? k : undefined;
    }
  };
  const decide = (b, i) => {
    const { fn, ssa } = b.c, both = b.slow ? [ b, b.slow ] : [ b ], all = new Set([ i ]), read = new Map(), made = [], props = new Set();
    const refuse = () => { for (const x of all) b.hits.set(x, null); return null; };
    if (fn.async || fn.generator || b.inPieces()) return refuse();
    // the general version goes on with what the fast one has
    for (const x of all) for (const v of both) {
      if (b.hits.get(x) === null) return refuse();
      if (!v.v.reach[x.b.id] || !v.used.has(x) || v.isConst(x)) continue;
      const av = v.av(x), groups = areGroups(av);
      if (!(av instanceof AV) || x.t || v.checked(x) || av.f & ~NIL || !groups && !av.o.every(o => o.match && isTyped(o))) return refuse();
      if (x.op === 'callm') {
        if (!GIVES.test(x.x.key) || !finds(v, x)) return refuse();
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
        const k = asks(v, u, x);
        if (k === undefined) return refuse();
        if (u.op === 'getprop' && !groups) props.add(u.x);
        if (k !== null) read.set(k, (read.get(k) ?? new Set()).add(u));
      }
    }
    if (!made.length) return refuse();
    if (!b.loops) b.findLoops();
    const depth = x => b.depths[x.b.id] ?? 0, least = Math.min(...made.map(depth));
    const groups = [ ...read.keys() ].sort((x, y) => x - y), r = { groups, input: props.has('input'), part: false, again: null, type: null, settle: null };
    // when all else about the function is known
    r.settle = () => {
      r.settle = null;
      const isText = u => both.some(v => v.spares && v.used.has(u) && !v.sliced(u) && (u.op === 'getelem' || v.namesGroup(u)));
      // a text made more than once is kept. what changes after a setjmp isn't sure to be seen behind the longjmp
      r.again = ssa.ops.has('trypush') ? [] : [ ...read ].filter(([ , l ]) => { const texts = [ ...l ].filter(isText); return texts.length > 1 || texts.some(u => depth(u) > least); }).map(([ k ]) => k);
      // the places are those in the whole text, index isn't
      r.part = props.has('index') && made.some(x => both.some(v => v.spares ? v.sliced(subject(x)) : v.cutsLater(subject(x))));
      r.type = `struct hit${groups.length}${r.again.length ? '_' + r.again.length : ''}${r.part ? '_at' : ''}`;
      const text = `${r.type} { u64 s;${groups.length ? ` i32 at[${groups.length * 2}];` : ''}${r.again.length ? ` u64 texts[${r.again.length}];` : ''}${r.part ? ' i32 start;' : ''} };`;
      if (!b.em.extra.some(x => x.text === text)) b.em.extra.push({ text });
    };
    for (const x of all) b.hits.set(x, r);
    return r;
  };
  // those that get to each other are all places or none is
  const found = (b, i) => {
    if (i.op !== 'callm' && !passes(i) && !takesGroups(i) || !b.used) return null;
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
    const { groups, again, part } = this.hit(i), v = 'v' + i.id, counts = re.counts, least = Math.min(...counts), start = slice ? slice + '.at' : '0';
    this.line(`${v}.s = ${ok} ? ${slice ? slice + '.s' : s} : 0;`);
    if (part) this.line(`${v}.start = ${start};`);
    groups.forEach((k, n) => {
      const [ from, to ] = [ 0, 1 ].map(x => `rx_cap[${k * 2 + x}]`), at = x => `${v}.at[${n * 2 + x}]`;
      const there = !slice ? from : k ? `(${from} < 0 ? -1 : (i32)${start} + ${from})` : `(i32)${start} + ${from}`;
      this.line(k < Math.max(...counts) ? `${at(0)} = ${k < least ? there : `${k} < ${re.groups} ? ${there} : -1`}; ${at(1)} = ${slice ? `(i32)${start} + ` : ''}${to};` : `${at(0)} = -1;`);
    });
    again.forEach((k, n) => this.line(`${v}.texts[${n}] = 0;`));
    return { av: this.av(i), rep: 'ref', code: '0u', hit: v };
  };
  B.ofHit = function (i) {
    const { groups, again, part } = this.hit(i.a[0]), v = this.hitAt(i.a[0]), named = this.namesGroup(i);
    this.receiver(i);
    // a comparison asks for the type itself, and the general version may need it where the fast one ends
    const reads = u => this.used.has(u) || u.op === 'typeof' && u.uses.some(reads);
    if (this.known(i) || !this.checked(i) && !this.handed.has(i) && !i.uses.some(reads)) return;
    if (i.op === 'getprop' && !named) {
      if (i.x === 'groups') return;
      if (i.x === 'input') return this.assign(i, { av: STRING, rep: 'box', code: v + '.s' });
      const at = `${v}.at[${groups.indexOf(0) * 2}]`;
      return this.assign(i, { av: LENGTH, rep: 'i32', code: part ? `(${at} - ${v}.start)` : at });
    }
    const k = named ? numberOf(this.av(i.a[0]), i.x) : constOf(this.av(i.a[1])).v, n = groups.indexOf(k), at = `${v}.at[${n * 2}]`;
    if (this.sliced(i)) return this.assign(i, { av: STRING, rep: 'box', code: this.withSlices(`slice_text(slice_between(${v}.s, ${at}, ${v}.at[${n * 2 + 1}]))`) });
    const sure = !(this.av(i).f & U) && !this.checked(i), code = `${sure ? 'str_sub' : 'hit_text'}(${v}.s, ${at}, ${v}.at[${n * 2 + 1}])`, kept = again.includes(k) && `${v}.texts[${again.indexOf(k)}]`;
    if (!sure && !this.em.extra.some(x => x.text === GROUP)) this.em.extra.push({ text: GROUP });
    if (kept) this.line(`if (!${kept}) ${kept} = ${code};`);
    this.assign(i, { av: sure ? STRING : join(STRING, UNDEF), rep: 'box', code: kept || code });
  };
};
