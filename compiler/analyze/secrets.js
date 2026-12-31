// Symbols only the program's own code gets to see, the way libraries know their own proxies: nothing has a property of that name,
// so x[SYMBOL] is undefined or what the trap of a proxy gives for it, and nothing unknown is equal to one.
// That ends when one is given to code nobody knows, mixed with other values or made the name of something
import { Slot } from './index.js';
import * as V from './value.js';
const { ANY, UNDEF, BOT, O, NIL, join, isBot, isSymbolName, symbolOf, symbolName } = V;

// the first operand that can be one, those after it can too
const TAKES = { phi: 0, refine: 0, tdz: 0, toprim: 0, ret: 0, typeof: 0, br: 0, setmem: 0, setvar: 1, getelem: 1, callm: 1, new: 1, call: 2 };
const takes = i => i.op === 'bin' ? /^[!=]==?$/.test(i.x) ? 0 : Infinity : i.op === 'un' ? i.x === '!' ? 0 : Infinity : TAKES[i.op] ?? Infinity;
const MOST = 8; // versions of a function for these

export class Secrets {
  constructor(a) {
    this.a = a;
    this.all = new Map();
    this.held = null;
    this.registry = this.wild = false; // unknown code can get those of Symbol.for, a proxy nobody knows is asked for them
    this.proxies = new Set(); // instructions that make known ones
    this.versions = new Map();
    this.muddled = false; // something was tried in which one would be no secret
  }
  // too late to end that
  get done() { return this.a.frozen && this.a.quiet !== 1; }
  // names and values objects have already
  found() {
    if (this.held) return this.held;
    const { it, live, realm } = this.a, held = this.held = new Set();
    const value = v => { if (typeof v === 'symbol') held.add(v); }, name = k => { if (isSymbolName(k)) held.add(symbolOf(k)); };
    for (const p of realm.globals.get('Symbol').props.values()) value(p.v);
    for (const o of it.allocated) if (o.id >= it.language && (!live || live.has(o))) {
      for (const [ k, p ] of o.props) { name(k); value(p.v); }
      for (const v of o.elems ?? []) value(v);
      for (const [ k, v ] of o.data ?? []) { value(k); value(v); }
      value(o.list?.value);
    }
    for (const [ o, keys ] of it.touched) for (const k of keys) { name(k); value(o.props.get(k)?.v); }
    return held;
  }
  at(sym) {
    let s = this.all.get(sym);
    if (!s) {
      this.all.set(sym, s = { sym, out: new Slot('seen symbol'), given: new Slot('given for a symbol'), asked: false });
      s.given.place = true;
      if (this.found().has(sym) || this.registry && this.registered(sym)) s.out.av = V.TRUE;
    }
    return s;
  }
  registered(sym) { return this.a.it.symbols.get(sym.description) === sym; }
  // null when it isn't one, the instruction is told when that changes
  of(sym) { const s = this.at(sym); return isBot(this.a.read(s.out)) ? s : null; }
  is(v) { return v.sym !== null && this.of(v.sym) !== null; }
  reveal(sym) {
    const { out } = this.at(sym);
    if (!isBot(out.av)) return;
    if (this.done) { this.muddled = true; return; }
    out.av = V.TRUE;
    for (const n of out.readers) this.a.push(n);
  }
  check(c, i) {
    const from = takes(i), { a } = i;
    for (let n = 0; n < a.length && n < from; n++) { const { sym } = c.vals[a[n].id]; if (sym) this.reveal(sym); }
    if (i.op === 'callm') if (isSymbolName(i.x.key)) this.reveal(symbolOf(i.x.key)); else this.named(c.vals[a[0].id], i.x.key);
  }
  // Symbol.for of what can be Symbol
  named(o, key) { if (key === 'for' && (o.f & O || o.o.some(x => x.some))) this.openRegistry(); }
  // null when there is nothing special about it
  read(o, key) {
    const { a } = this, s = this.of(symbolOf(key));
    if (!s) return null;
    if (o.f & NIL) a.throws('TypeError');
    if (!(o.f & ~NIL) && !o.o.length) return BOT;
    const own = x => a.chain(x).every(p => { a.asking(p); return !a.mayMove(p) && a.protosOf(p) !== null; });
    if (!(o.f & O) && o.o.every(own) && a.primitiveProto(o.f).every(own)) return UNDEF;
    a.unknown();
    if (!s.asked) {
      if (this.done) { this.muddled = true; return ANY; }
      if (this.wild) { this.reveal(s.sym); return null; }
      s.asked = true;
      for (const n of this.proxies) a.push(n);
    }
    return join(UNDEF, a.read(s.given));
  }
  differ(a, b) { return a.sym === null !== (b.sym === null) && this.is(a.sym === null ? b : a); }
  // what known proxies are asked for
  wanted() { return [ ...this.all.values() ].filter(s => s.asked && this.of(s.sym)); }
  openRegistry() {
    if (this.registry) return;
    if (this.done) { this.muddled = true; return; }
    this.registry = true;
    for (const s of this.all.keys()) if (this.registered(s)) this.reveal(s);
  }
  openProxies() {
    if (this.wild) return;
    if (this.done) { this.muddled = true; return; }
    this.wild = true;
    for (const s of this.all.values()) if (s.asked) this.reveal(s.sym);
  }
  // unknown code can use this part of the language, '' is all of it
  met(path) {
    if (!path || /^Symbol(\.for)?$/.test(path)) this.openRegistry();
    if (!path || /^Proxy(\.|$)/.test(path)) this.openProxies();
  }
  // the arguments that are one: a function gets a version for these, others never see them
  among({ fn }, args) {
    if (!args || fn.usesArguments || fn.async || fn.generator) return null;
    let list = null;
    for (let k = 0, n = Math.min(args.length, fn.rest ?? fn.params.length); k < n; k++) if (this.is(args[k])) (list ??= []).push([ k, args[k].sym ]);
    if (!list) return null;
    const key = keyOf(list);
    let seen = this.versions.get(fn);
    if (!seen) this.versions.set(fn, seen = new Map());
    if (!seen.has(key)) {
      if (seen.size >= MOST || this.done) return null;
      seen.set(key, list);
    }
    return list;
  }
  // one version is left for all
  giveUp(fn) { for (const l of this.versions.get(fn)?.values() ?? []) for (const [ , s ] of l) this.reveal(s); }
}
export const keyOf = list => list.map(([ k, s ]) => `y${k}:${symbolName(s)}`).join('');
