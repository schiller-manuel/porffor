import { NoClone } from '../analyze/index.js';
import { AV, ANY, BOT, UNDEF, NIL, O, join, isBot, isTyped, withFlags } from '../analyze/value.js';
import { ownerOf, typesOf } from './general.js';

// A call reads the method and runs its getter before the arguments:
//   o.on(o.on = other)
// calls what on was. Nothing can tell when it is read for almost all calls, those read it once they are made. For the
// others the check of the receiver, which comes before the arguments, gives the method

// functions a join can still hold
const MOST = 60;
// these don't change what an object has. br and jmp are between instructions of an argument with ?:
const ELSEWHERE = /^(setvar|setmem|defprop|defmethod|br|jmp)$/;

export default B => {
  // typed: the method of objects with a layout is read there, rest: that of all others. runs: this can run code
  B.findEarly = function () {
    if (this.em.main || !this.c.ssa.ops.has('callm')) return;
    for (const i of this.c.ssa.instrs) if (i.op === 'rt' && i.x.call) {
      const e = this.earlyOf(i, i.x.call);
      if (!e) continue;
      this.early.set(i, e);
      this.v.vals[i.id] = e.av;
    }
  };
  B.earlyOf = function (i, call) {
    const { a, v } = this, { key } = call.x, o = this.av(i.a[0]);
    if (!v.reach[i.b.id] || !v.reach[call.b.id] || call.a.some(x => this.av(x) instanceof AV && isBot(this.av(x)))) return null;
    const changes = this.between(i, call, x => this.acts(x, true) && !ELSEWHERE.test(x.op)), list = o.o.filter(isTyped);
    let typed = false, runs = false, av = BOT;
    if (list.length && !list.some(x => x.gives)) {
      const gets = list.some(x => this.accessor(x, key)) && this.between(i, call, x => x.op !== 'const' && x.op !== 'jmp');
      if (changes || gets) {
        const found = this.methodsOf(withFlags(o, 0, list), key, call);
        if (found && new Set(found.flatMap(([ , f ]) => f.o)).size <= MOST) {
          runs = gets;
          typed = gets || found.some(([ x, f ]) => !this.layout.isConst(f) && this.rewritten(x.o[0], key));
          if (typed) for (const [ , f ] of found) av = join(av, f);
        }
      }
    }
    const others = withFlags(o, ~NIL, o.o.filter(x => !isTyped(x)));
    // what the language has under that name is found by the type when it is called
    const rest = changes && !isBot(others) && !this.link.prototypeFunctions(key).some(x => !this.replaced(x) && ownerOf(x) !== 'Object' && typesOf(ownerOf(x)).length > 0) &&
      ((others.f & O) !== 0 || (found => !!found && (!!found.gets || found.some(([ , f ]) => !this.layout.isConst(f))))(this.methodsOf(others, key, call)));
    if (rest) av = join(av, ANY); else if (typed && !isBot(others)) av = join(av, UNDEF);
    return typed || rest ? { typed, rest, runs: runs || rest, av } : null;
  };
  // null for a getter nothing else calls that way
  B.methodsOf = function (o, key, call) {
    try { return this.a.methods(this.v, o, key, call); } catch (e) {
      if (!(e instanceof NoClone)) throw e;
      return null;
    }
  };
  // code that runs gives c or what it inherits from another one
  B.rewritten = function (c, key, seen = new Set()) {
    if (seen.has(c)) return false;
    seen.add(c);
    const f = c.fields.get(key);
    return !!f?.written || !!c.extra?.written || !(f?.exists && !f.absent) && (this.a.protosOf(c) ?? []).some(p => this.rewritten(p, key, seen));
  };
  // whether something from one instruction to a later one does that
  B.between = function (from, to, does) {
    const { b } = from, some = (b, k, n) => { for (; k < n; k++) if (does(b.ins[k])) return true; return false; };
    if (b === to.b) return some(b, b.ins.indexOf(from) + 1, b.ins.indexOf(to));
    const seen = new Set([ b, to.b ]);
    for (const x of seen) {
      if (x === b ? some(x, x.ins.indexOf(from) + 1, x.ins.length) : some(x, 0, x === to.b ? x.ins.indexOf(to) : x.ins.length)) return true;
      if (x !== b) x.preds.forEach((p, n) => { if (this.v.edges[x.first + n]) seen.add(p); });
    }
    return false;
  };
  B.readBefore = function (i) { return i.op === 'callm' && i.x.first ? this.early.get(i.x.first) : undefined; };
  B.readEarly = function (i) {
    const { typed, rest } = this.early.get(i), { key } = i.x.call.x, o = this.receiver(i);
    if (isBot(o.av)) return;
    if (o.av.f & NIL) this.throwNil(o, i);
    const skip = !this.used.has(i) || this.isConst(i), none = () => { if (!skip) this.assign(i, this.em.constV(undefined)); };
    this.split({ ...o, av: withFlags(o.av, ~NIL) }, o => {
      if (!typed) return none();
      this.dispatch(o.av.o, o.code, c => { const held = this.a.heldBy(c, o.av.inst, key); return held ? this.constSource(held) : this.source(c, key, o.code); },
        (v, l) => this.found(i, v, l, o, v => { if (!skip) this.assign(i, v); }));
    }, o => {
      if (!rest) return none();
      // the call can need it
      if (this.link.prototypeFunctions(key).length) this.caller(key, i.x.call.a.length - 1);
      this.genericGet(i, o, key);
    });
  };
};
