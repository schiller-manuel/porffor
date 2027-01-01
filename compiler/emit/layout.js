// how values are kept in C variables and in memory
import { Field, goesOver } from '../analyze/index.js';
import { later } from '../analyze/proxies.js';
import { tellUndefined } from './told.js';
import { findGiven } from './parts.js';
import { findEaten } from './eaten.js';
import { AV, U, N, T, F, S, I, D, NAN, NZ, ARGS, O, BIG, SYM, TDZ, BOOL, NUM, BOT, UNDEF, OBJECT, MAX_INT, join, objOf, isStatic, isTyped, isBot, isPrivate, isSymbolName, symbolName, constAV, constOf, onlyBig, unsigned, LENGTH, endsOf } from '../analyze/value.js';

const OTHER = U | N | T | F | S | ARGS | O | BIG | SYM | TDZ;
export const isWord = rep => rep === 'bi' || rep === 'bu';
// b: 0 or 1. ref: null 0, undefined 1 or the address of a typed object. box: any value, NaN-boxed
// f64 can also be undefined, as a NaN no arithmetic makes. big: a big integer, see bigint.js. bi, bu: one that fits 64 bits,
// see words.js. x: never happens
const bigRep = av => {
  const [ lo, hi ] = endsOf(av);
  if (lo === null || hi === null) return 'big';
  return BigInt.asIntN(64, lo) === lo && BigInt.asIntN(64, hi) === hi ? 'bi' : lo >= 0n && BigInt.asUintN(64, hi) === hi ? 'bu' : 'big';
};
export const valueRep = (av, nz = true) => {
  if (isBot(av)) return 'x';
  const num = av.f & NUM;
  if (!num) {
    if (!av.o.length && (av.f & ~BOOL) === 0) return 'b';
    if (onlyBig(av)) return bigRep(av);
    return (av.f & ~(U | N | ARGS)) === 0 && av.o.every(isTyped) ? 'ref' : 'box';
  }
  if (av.o.length || av.f & OTHER & ~U) return 'box';
  if (av.f & (U | D | NAN) || nz && av.f & NZ) return 'f64';
  if (av.lo >= -(2 ** 31) && av.hi <= 2 ** 31 - 1) return 'i32';
  return av.lo >= -MAX_INT && av.hi <= MAX_INT ? 'i64' : 'f64';
};
// sometimes undefined or another number: tagged for a cheap check
export const argRep = (av, nz = true) => {
  const r = valueRep(av, nz);
  return r === 'f64' && av.f & I && !(av.f & D) && !(nz && av.f & NZ) && !unsigned(av) ? 'ti' : r;
};
// in the heap, where the collector has to know what is an address
export const slotRep = (av, nz = true) => {
  const r = argRep(av, nz);
  return r === 'big' ? 'box' : r;
};
export const SIZE = { __proto__: null, b: 4, ref: 4, i32: 4, i64: 8, f64: 8, ti: 8, big: 8, bi: 8, bu: 8, box: 8, jv: 8, slice: 16 };
// in a list a boolean takes one byte, also when it can be undefined: 2 stands for undefined, 3 for an index that was never set
export const EACH = { ...SIZE, __proto__: null, b: 1, tb: 1 };
export const CTYPE = { __proto__: null, b: 'int', tb: 'int', ref: 'u32', i32: 'int', i64: 'i64', f64: 'double', ti: 'u64', big: 'u64', bi: 'i64', bu: 'u64', box: 'u64', jv: 'jsval', slice: 'slice' };

// what is read from a list, in the form it has elsewhere
export const fromList = (av, rep, code) => rep === 'tb' ? { av, rep: 'box', code: `TB(${code})` } : { av, rep, code };

// a proxy can be in what is printed, then its target is too
const shows = (a, av) => a.targets.size > 0 && ((av.f & O) !== 0 || av.o.some(x => !isTyped(x) && x.kind !== 'native'));

// whether the sign of a zero can be seen
const PUTS = new Set([ 'setprop', 'setelem', 'defprop', 'defmethod' ]), CALLS = new Set([ 'call', 'callm', 'new', 'super', 'callspread', 'newspread', 'superspread' ]), LEAVES = new Set([ 'throw', 'await', 'yield', 'yieldstar' ]);
export const signedZeros = a => {
  const where = [], work = []; // versions and their instructions
  for (const c of a.clones.values()) c.sees = null;
  const instr = (c, i) => {
    c.nz ??= new Uint8Array(c.ssa.instrs.length);
    if (c.nz[i.id] || !(c.vals[i.id].f & NZ)) return;
    c.nz[i.id] = 1;
    where.push(c);
    work.push(i);
  };
  const slot = s => {
    if (s.nz) return;
    s.nz = true;
    if (s.part) slot(s.part);
    for (const w of s.writers ?? []) if (w.i.op === 'makeenv') instr(w.c, w.i.a[w.i.x.env.indexOf(s.binding) + 2]); else from(w.c, w.i);
  };
  const from = (c, i) => {
    c.sees ??= new Uint8Array(c.ssa.instrs.length);
    if (c.sees[i.id]) return;
    c.sees[i.id] = 1;
    for (const x of i.a) if (c.vals[x.id].f !== undefined) instr(c, x);
    // what is known of the first read is taken over
    const first = c.ssa.again?.get(i)?.of;
    if (first) instr(c, first);
  };
  const seen = new Set(), printed = av => {
    if (av.f !== undefined && shows(a, av)) for (const x of a.targets) if (isTyped(x) && !seen.has(x)) printed(objOf(x));
    for (const x of av.o ?? []) {
      if (!isTyped(x) || seen.has(x)) continue;
      seen.add(x);
      for (const f of x.fields.values()) if (f.exists) { slot(f); printed(f.av); }
      for (const s of [ x.elem, x.extra ]) if (s) { slot(s); printed(s.av); }
    }
  };
  const general = v => v?.f !== undefined && ((v.f & O) !== 0 || v.o.some(x => !isTyped(x) && x.kind !== 'native'));
  // give the same for both zeros, or keep the sign
  const EVEN = /^Math\.(abs|imul|clz32|cos|cosh|exp|hypot|log|log2|log10|floor|ceil|round|trunc|max|min)$/;
  const even = (c, i) => i.op === 'callm' && a.methods(c, c.vals[i.a[0].id], i.x.key).every(([ , f ]) => !f.f && f.o.length > 0 && f.o.every(x => EVEN.test(x.native)));
  for (const c of a.clones.values()) if (c.fn.usesArguments) for (const s of c.args) slot(s);
  for (const c of a.clones.values()) for (const i of c.ssa.instrs) {
    if (!c.reach[i.b.id]) continue;
    if (i.op === 'bin' && (i.x === '/' || i.x === '**')) instr(c, i.a[i.x === '/' ? 1 : 0]);
    if ((i.op === 'array' || i.op === 'object') && c.vals[i.id].o?.some(x => !isTyped(x))) from(c, i);
    if (PUTS.has(i.op) && general(c.vals[i.a[0].id])) from(c, i);
    if (CALLS.has(i.op) && general(c.vals[i.a[0].id]) && !even(c, i) || i.op === 'ret' && (c.generic || c.cls?.loose || c.fn.async || c.fn.generator) || LEAVES.has(i.op)) from(c, i);
    if (i.op === 'rt' && (general(c.vals[i.id]) || i.a.some(x => general(c.vals[x.id])))) from(c, i);
    const n = c.nodes[i.id], r = c.vals[i.id];
    if (n?.general || n?.apart || n?.signs || n?.prints || n?.assigns && general(r) || n?.lists && r.o.some(x => general(x.elem?.av))) from(c, i);
    n?.prints?.forEach(printed);
  }
  for (let more = true; more;) {
    while (work.length) from(where.pop(), work.pop());
    more = false;
    for (const s of a.slots) if (!s.nz) for (const r of s.readers) if (r.c.sees?.[r.i.id]) { slot(s); more = true; break; }
  }
};

// whole numbers that are only added up, compared and shown are doubles from the start: nothing to check or convert, no limit
const READS = new Set([ 'getprop', 'getelem', 'getvar', 'getmem', 'param' ]), THROUGH = /^Math\.(abs|floor|ceil|round|trunc|max|min)$/;
const DOUBLE = /^(Math\.(a?(sin|cos|tan)h?|atan2|sqrt|cbrt|hypot|pow|exp|expm1|log(2|10|1p)?|fround)|Number\.prototype\.to(Fixed|Precision|Exponential)|Function\.prototype\.(call|apply|bind))$/;
const asDoubles = (a, layout) => {
  const all = new Map(), writes = new Map(), reads = new Map(), work = [];
  const add = (s, result = false) => {
    const g = s.group ? layout.group(s) : s, { av } = g;
    if (all.has(g) || slotRep(av, !!g.nz) !== 'ti' || av.lo >= -(2 ** 31) && av.hi < 2 ** 31) return;
    const x = { slots: g.slots ?? [ s ], g, result, from: [], tests: 0, int: false }, note = (to, n) => { const l = to.get(n); if (!l) to.set(n, [ x ]); else if (!l.includes(x)) l.push(x); };
    all.set(g, x);
    for (const s of x.slots) { for (const n of s.writers ?? []) note(writes, n); for (const n of s.readers) note(reads, n); }
  };
  for (const c of new Set(a.clones.values())) {
    if (!c.generic && !c.fn.async && !c.fn.generator) { add(c.ret, true); if (!c.fn.usesArguments) for (const s of c.args) add(s); }
    for (const s of c.mem.values()) add(s);
  }
  for (const e of new Set(a.newEnvs.map(e => a.rootEnv(e)))) for (const s of e.vars.values()) add(s);
  for (const c of a.classes) if (isTyped(c) && c.kind !== 'array') for (const f of c.fields.values()) if (f.exists && f.stored && !f.accessor) add(f);
  const whole = x => { if (!x.int) { x.int = true; work.push(x); } };
  // x is one where t is
  const like = (x, t) => { if (t.int || t === x && x.result) whole(x); else if (t !== x) t.from.push(x); };
  const natives = (c, i) => (i.op === 'callm' ? a.methods(c, c.vals[i.a[0].id], i.x.key).flatMap(([ , f ]) => f.o) : c.vals[i.a[0].id].o).filter(x => x.kind === 'native').map(x => x.native);
  // what becomes of the value of an instruction
  const follow = (x, c, i) => {
    const list = [ i ], seen = new Set(list), on = u => { if (!seen.has(u)) { seen.add(u); list.push(u); } }, av = i => c.vals[i.id];
    const from = i => { while (/^(refine|tdz|toprim)$/.test(i.op)) [ i ] = i.a; return i; };
    const into = n => { for (const t of writes.get(n) ?? []) like(x, t); };
    while (list.length && !x.int) {
      const i = list.pop();
      for (const u of i.uses) {
        if (!c.reach[u.b.id]) continue;
        switch (u.op) {
          case 'br': case 'typeof': case 'throw': break;
          case 'toprim': case 'tdz': on(u); break;
          case 'phi': if (seen.has(u) && from(i).op === 'bin' && isStatic(av(from(i).a[1]))) whole(x); else on(u); break; // counts rounds
          case 'refine': if (u.a[0] === i) on(u); break;
          case 'un': if (u.x === '~') whole(x); else if (u.x !== '!') on(u); break;
          case 'bin': {
            if (/^[-+*]$/.test(u.x)) { if (av(u).f & NUM) on(u); break; }
            if (/^(\/|\*\*)$/.test(u.x)) break;
            const y = u.a[u.a[0] === i ? 1 : 0];
            // a chain of tests is a switch then
            if (/^(%|&|\||\^|<<|>>>?)$/.test(u.x) || /^i/.test(valueRep(av(y))) && (!isStatic(av(y)) || av(y).lo !== 0 && ++x.tests > 1)) whole(x);
            for (const t of reads.get(c.nodes[from(y).id]) ?? []) like(x, t);
            break;
          }
          case 'setprop': case 'defprop': if (u.x === 'length') { whole(x); break; } // falls through
          case 'setvar': case 'setmem': case 'ret': case 'object': into(c.nodes[u.id]); break;
          case 'makeenv': for (const t of writes.get(c.nodes[u.id]) ?? []) if (t.slots.some(s => u.a[u.x.env.indexOf(s.binding) + 2] === i)) like(x, t); break;
          case 'call': case 'callm': case 'new': case 'super': {
            const names = natives(c, u);
            if (names.length && names.every(n => THROUGH.test(n))) on(u);
              else if (!c.nodes[u.id].prints && !names.every(n => DOUBLE.test(n))) whole(x);
            into(c.nodes[u.id]);
            break;
          }
          default: whole(x);
        }
      }
    }
  };
  for (const x of all.values()) for (const s of x.slots) for (const n of s.readers) {
    if (x.int) break;
    const { c, i } = n;
    if (c.dropped || !c.reach[i.b.id] || i.op === 'setprop' || i.op === 'defprop') continue;
    if (READS.has(i.op) || CALLS.has(i.op) && !natives(c, i).length) follow(x, c, i);
      else if (i.op === 'rt' && (i.x.name === 'objspread' || i.x.name === 'objrest')) for (const t of writes.get(n) ?? []) like(x, t);
      else if (!n.prints) whole(x);
  }
  while (work.length) work.pop().from.forEach(whole);
  for (const { g, slots, int } of all.values()) if (!int) for (const s of [ g, ...slots ]) s.av = join(s.av, new AV(D, s.av.lo, s.av.hi));
};

class Group {
  constructor(slot) {
    this.id = 0;
    this.slots = [ slot ];
    this.av = slot.av;
    this.nz = !!slot.nz;
    this.told = slot.told;
    this.up = null;
    this.off = 0;
    this.rep = this.grows = undefined;
  }
}

export class Layout {
  // base: the layout of a program this one is part of
  constructor(a, base = null) {
    this.a = a;
    this.groups = [];
    this.base = base;
    this.first = base ? 1000000 : 0;
    if (!base) { signedZeros(a); tellUndefined(a); }
    this.collect();
    if (!base) asDoubles(a, this);
    this.eaten = base ? null : findEaten(a, this);
    this.given = base ? null : findGiven(a, this);
    a.forgetFlow();
    this.place();
  }

  group(slot) {
    let g = slot.group;
    if (!g) {
      g = slot.group = new Group(slot);
      if (this.placed) g.id = this.first + this.groups.length; // of something never kept in memory
      if (this.base) g.nz = g.told = true;
      this.groups.push(g);
      if (slot.absent) {
        const d = this.defaultOf(slot);
        g.av = join(g.av, d);
      }
    }
    while (g.up) g = g.up;
    return g;
  }
  defaultOf(f) {
    if (f.def) return f.def;
    const { cls, name } = f;
    if (cls.kind === 'func' && (name === 'name' || name === 'length')) return f.def = constAV(name === 'name' ? cls.fn.jsName : cls.fn.length ?? 0);
    const d = cls.proto ? this.a.find(cls, cls.proto, name) : UNDEF;
    if (!isStatic(d)) throw new Error(`${name} over a changing default`);
    return f.def = d;
  }
  union(x, y) {
    x = this.group(x); y = this.group(y);
    if (x === y) return x;
    y.up = x;
    x.slots.push(...y.slots);
    x.av = join(x.av, y.av);
    x.nz ||= y.nz;
    x.told ||= y.told;
    return x;
  }

  isConst(av) { return isStatic(av); }
  whole(av) {
    for (const c of av.o) {
      if (!isTyped(c) || c.whole) continue;
      c.whole = true;
      for (const f of c.fields.values()) if (f.exists) { f.stored = true; if (c.printed) this.whole(f.av); }
      if (c.elem && c.printed) this.whole(c.elem.av);
    }
  }
  printed(av) {
    if (!this.shown && shows(this.a, av)) { this.shown = true; for (const x of this.a.targets) this.printed(objOf(x)); }
    for (const c of av.o) {
      if (!isTyped(c) || c.printed) continue;
      c.printed = c.whole = true;
      for (const f of c.fields.values()) if (f.exists) { f.stored = true; this.printed(f.av); }
      if (c.elem) this.printed(c.elem.av);
      for (const s of [ c.extra, c.groups ]) if (s) this.printed(s.av);
    }
  }
  // what JSON.stringify reads
  written(av) {
    for (const c of av.o) {
      if (!isTyped(c) || c.written) continue;
      c.written = true;
      if (c.kind === 'object') for (const f of [ ...c.fields.values() ]) if (f.exists && f.e && !isPrivate(f.name) && !isSymbolName(f.name)) {
        const v = this.a.lookup(c, f.name);
        this.written(v);
        if (this.isConst(v)) continue;
        f.stored = true;
        if (f.absent) this.group(f);
      }
      if (c.elem) this.written(c.elem.av);
    }
  }
  holder(c, key) {
    for (let p = c; p; p = p.proto) {
      const f = this.a.field(p, key);
      if (f.exists) return f;
    }
    return null;
  }

  collect() {
    const { a } = this;
    const readField = (classes, key, av) => {
      if (this.isConst(av)) return;
      let own = null;
      for (const c of classes) {
        if (!isTyped(c) || key === 'length' && c.kind === 'array') continue;
        const f = this.holder(c, key);
        if (f?.cls.kind === 'array' || f && !isTyped(f.cls) || f?.accessor) continue;
        if (!f || (f.cls !== c && this.isConst(f.av) && !f.absent)) continue;
        f.stored = true;
        if (f.absent) this.group(f);
        if (f.cls === c) {
          if (own) this.union(own, f); else own = f;
        } else this.group(f);
      }
    };
    // the same values are in many places
    const united = new Map();
    const elems = av => {
      if (av.o.length === 0) return undefined;
      if (united.has(av)) return united.get(av);
      const l = av.o.filter(x => x.kind === 'array' && isTyped(x));
      united.set(av, l[0]?.elem);
      for (const x of l) this.union(l[0].elem, x.elem);
      return l[0]?.elem;
    };
    // every own field gets read
    const readAll = (v, but = []) => {
      for (const x of v.o) if (isTyped(x) && x.kind === 'object') for (const k of a.keysOf(x, [], true) ?? []) if (!but.includes(k)) readField([ x ], k, a.lookup(x, k));
    };
    for (const o of a.classes) if (o.copied && isTyped(o)) for (const x of o.copied) if (isTyped(x)) this.union(x.elem, o.elem);
    for (const o of a.lastIndexes) { const f = a.field(o, 'lastIndex'); f.stored = true; this.group(f); }
    for (const c of new Set(a.clones.values())) for (const i of c.ssa.instrs) {
      if (!c.reach[i.b.id]) continue;
      const v = n => c.vals[i.a[n].id], r = c.vals[i.id], n = c.nodes[i.id];
      if (n?.json) this.written(n.json);
      if (n?.lists) readAll(n.lists);
      n?.assigns?.forEach(x => readAll(x));
      for (const x of n?.prints ?? []) this.printed(x);
      const from = goesOver(i), over = from && a.overOf(c, i, c.vals[from.id]);
      if (from && a.opens(c, i, over)) for (const [ x, f ] of a.methods(c, over, a.ITERATOR)) if (!this.isConst(f)) readField(x.o, a.ITERATOR, f);
      switch (i.op) {
        case 'getprop': readField(i.x === 'length' ? v(0).o : [ ...v(0).o, ...a.primitiveProto(v(0).f) ], i.x, r); break;
        case 'getelem':
          if (c.vals[i.a[1].id].sym) { const k = symbolName(c.vals[i.a[1].id].sym); readField([ ...v(0).o, ...a.primitiveProto(v(0).f) ], k, r); break; }
          elems(v(0));
          for (const x of v(0).o) if (x.kind !== 'array' && isTyped(x)) {
            const names = a.namesOf(x, v(1));
            if (names && names.length <= 8) for (const k of names) readField([ x ], k, BOT); else for (let p = x; p && isTyped(p); p = p.proto) this.whole(objOf(p));
          }
          break;
        case 'instanceof': readField(v(1).o.filter(x => x.kind === 'func' && !this.isConst(a.lookup(x, 'prototype'))), 'prototype', BOT); break;
        case 'protoof': readField(v(0).o, 'prototype', BOT); break;
        case 'class': for (const x of i.a) readField(c.vals[x.id].o.filter(x => x.kind === 'func'), 'prototype', BOT); break;
        case 'new': case 'newspread': readField(v(0).o.filter(x => x.kind === 'func' && x.fn.constructs && a.constructed(x, c, i).linked), 'prototype', BOT); break;
        case 'setelem': elems(v(0)); break;
        case 'callm': {
          for (const [ recv, f ] of a.methods(c, v(0), i.x.key)) {
            if (!this.isConst(f)) readField(recv.o.length ? recv.o : a.primitiveProto(recv.f), i.x.key, f);
            for (const x of f.o) {
              if (x.kind === 'native' && x.native.startsWith('Array.prototype.')) elems(v(0));
              if (x.kind === 'native' && x.native === 'Function.prototype.apply') elems(c.vals[i.a[2]?.id] ?? UNDEF);
            }
          }
          break;
        }
        case 'rt':
          if (i.x.name === 'superget' && constOf(v(2))) readField(v(0).o.flatMap(x => a.protosOf(x) ?? []), String(constOf(v(2)).v), r);
          if (i.x.name === 'objspread') readAll(v(1));
          if (i.x.name === 'objrest') readAll(v(0), i.a.slice(1).map(k => String(constOf(c.vals[k.id])?.v)));
          break;
        case 'toprim': case 'forinkeys': break;
      }
      // values that hold several array classes are read alike
      if (r?.o?.length > 1) elems(r);
    }
    let up = null;
    for (const c of a.classes) {
      if (!isTyped(c)) continue;
      if (c.kind === 'array') this.group(c.elem);
      if (c.accessors) for (const f of c.fields.values()) if (f.accessor) for (const s of [ f.getter, f.setter ]) if (!isBot(s.av) && !this.isConst(s.av)) {
        s.cls = c;
        s.exists = s.stored = true;
        (c.live ??= []).push(s);
        this.group(s);
      }
      if (c.grouped && !isBot(c.groups.av) && !this.isConst(c.groups.av)) {
        const f = c.groups;
        f.exists = f.stored = c.asked = true;
        // undefined, as in all new arrays, until it is set
        this.group(f).rep = 'box';
        (c.live ??= []).push(f);
      }
      if (c.kind === 'func' && c.protoSlot) {
        const f = c.up = new Field('#up', c);
        f.exists = f.stored = f.absent = true;
        f.av = join(c.protoSlot.av, UNDEF);
        f.def = UNDEF;
        this.group(f);
      }
      if (c.linked) {
        const f = c.up = new Field('#up', c);
        f.exists = f.stored = true;
        f.absent = c.late;
        f.av = c.late ? join(objOf(c.proto), UNDEF) : objOf(c.proto);
        f.def = UNDEF;
        if (!isTyped(c.proto)) this.group(f);
        else if (up) this.union(up, f); else this.group(up = f).rep = 'ref';
      }
      // which of the names added later it has, a bit for each
      const names = a.targets.has(c) ? later(c) : [];
      if (names.length) {
        const f = c.marks = new Field('#names', c);
        f.exists = f.stored = f.absent = true;
        f.names = names;
        f.av = LENGTH;
        f.def = constAV(0);
        this.group(f);
      }
      if (!c.extra || isBot(c.extra.av)) continue;
      const f = c.more = new Field('#more', c);
      f.exists = f.stored = f.absent = true;
      f.av = join(OBJECT, UNDEF);
      f.def = UNDEF;
      this.group(f);
    }
  }

  place() {
    this.cid = this.base?.cid ?? 1;
    this.types = this.a.classes.filter(isTyped);
    for (const c of this.numbered()) c.cid = this.cid++;
    for (const c of this.types) {
      c.header = c.match && c.asked ? 32 : { array: 16, func: 8, object: 4, regexp: 4 }[c.kind];
      c.taken = [];
    }
    // the same offset in all their classes, wide ones first, then as the program makes them
    const groups = new Map();
    for (const c of this.types) for (const f of this.inOrder(c)) {
      const g = this.group(f);
      if (!groups.has(g)) groups.set(g, new Set());
      groups.get(g).add(c);
    }
    const order = [];
    for (const [ g, classes ] of groups) order.push({ g, classes });
    order.sort((x, y) => SIZE[this.repOf(y.g)] - SIZE[this.repOf(x.g)] || y.classes.size - x.classes.size);
    for (const { g, classes } of order) {
      const n = SIZE[this.repOf(g)] / 4;
      let at = 1;
      find: for (;; at += n > 1 ? 2 : 1) {
        if (n > 1 && at & 1) at++;
        for (const c of classes) for (let k = 0; k < n; k++) if (at + k < c.header / 4 || c.taken[at + k]) continue find;
        break;
      }
      g.off = at * 4;
      for (const c of classes) for (let k = 0; k < n; k++) c.taken[at + k] = g;
    }
    for (const c of this.types) c.size = Math.max(c.header, c.taken.length * 4) + 7 & ~7;

    // parent, then captured variables
    this.envs = [];
    this.environments();
    this.groups = this.groups.filter(g => !g.up);
    this.groups.forEach((g, i) => { g.id = this.first + i; });
    this.placed = true;
  }
  // one kind after the other and what inherits from something right behind it: what programs ask for is mostly one range then
  numbered() {
    const all = new Set(this.types), heirs = new Map(), work = [ null ], order = [], kinds = [ 'regexp', 'array', 'func' ];
    for (const c of all) {
      const p = all.has(c.proto) ? c.proto : null, l = heirs.get(p);
      if (l) l.push(c); else heirs.set(p, [ c ]);
    }
    while (work.length) {
      const c = work.pop(), l = heirs.get(c) ?? [];
      if (c) order.push(c);
      for (const last of [ true, false ]) for (let k = l.length; k--;) if (heirs.has(l[k]) === last) work.push(l[k]);
    }
    return order.sort((x, y) => kinds.indexOf(y.kind) - kinds.indexOf(x.kind));
  }
  environments() {
    for (const e of new Set(this.a.newEnvs.splice(0).map(e => this.a.rootEnv(e)))) {
      if (e.slots) continue;
      const dynamic = this.dynamic(e);
      let at = dynamic ? 8 : 0;
      if (dynamic) { e.cid = this.cid++; this.envs.push(e); }
      e.slots = [];
      const vars = [ ...e.vars.values() ].filter(s => !this.isConst(s.av) && !isBot(s.av));
      for (const s of vars) {
        const g = this.group(s);
        if (this.repOf(g) === 'box' && s.av.f & (O | BIG | SYM) && !g.grows) g.rep = 'jv';
      }
      for (const s of vars.sort((x, y) => SIZE[this.repOf(y.group)] - SIZE[this.repOf(x.group)])) {
        const n = SIZE[this.repOf(s.group)];
        s.off = at;
        at += n;
        e.slots.push(s);
      }
      e.size = at + 7 & ~7;
    }
  }

  dynamic(e) { e = this.a.rootEnv(e); return !!e && (!e.env || !!e.shared); }
  // neighbours are used together, the analysis can have met them in another order
  inOrder(c) {
    const at = new Map();
    for (const k of [ ...c.insts[0]?.props.keys() ?? [], ...c.keys ?? [] ]) if (!at.has(k)) at.set(k, at.size);
    const place = f => at.get(f.name) ?? at.size;
    return this.fieldsOf(c).sort((x, y) => place(x) - place(y));
  }
  fieldsOf(c) {
    const out = [];
    if (c.kind !== 'array') for (const f of c.fields.values()) if (f.exists && f.stored) out.push(f);
    if (c.live) out.push(...c.live);
    if (c.more) out.push(c.more);
    if (c.marks) out.push(c.marks);
    if (c.up) out.push(c.up);
    return out;
  }

  inLists({ slots: [ s ] }) { return s === s.cls?.elem; }
  repOf(g) {
    if (g.rep) return g.rep;
    const rep = isBot(g.av) ? 'ref' : slotRep(g.av, g.nz);
    return g.rep = rep === 'box' && !(g.av.f & ~(BOOL | U)) && !g.av.o.length && this.inLists(g) ? 'tb' : rep;
  }
  ctypeOf(g) { const rep = this.repOf(g); return EACH[rep] === 1 && this.inLists(g) ? rep === 'b' ? '_Bool' : 'u8' : CTYPE[rep]; }
}
