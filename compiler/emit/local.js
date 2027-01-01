// objects that can't outlive the function that makes them are variables of C and not on the heap. functions that are given one
// have a version that takes a pointer to it, and ones that return a new one a version that is told where to put it
import { NoClone, litOf } from '../analyze/index.js';
import { U, N, TDZ, ARGS, O, ANY, constOf, isBot, isTyped, objOf, withFlags } from '../analyze/value.js';
import { CTYPE } from './layout.js';
import { dropped } from './unread.js';
import { onlyLooks } from './ops.js';
import { takes as asks } from '../library/index.js';

// bytes of one, and of all in a function
const LARGEST = 256, ROOM = 512;
// instructions of functions that are given one or return it, and of ones that make some
const TAKES = 300, MAKES = 1500;
// where a function gets one: `this`, the number of a parameter, or the place for what it returns
const OUT = 'r', NAMES = { this: 'tt', [OUT]: 'tr' };

// stands where others have their address until line() makes it a pointer
export const localOf = v => /^LOCAL\((\w+)\)$/.exec(v.code)?.[1] ?? null;

export default (Body, Emitter) => {
  const E = Emitter.prototype, B = Body.prototype;

  const fits = c => {
    if (!isTyped(c) || c.kind !== 'object' || c.extra !== null || !(c.size <= LARGEST)) return false;
    while (c && !c.realm) c = c.proto;
    return c?.single?.native !== 'RegExp';
  };
  const sizeOf = av => Math.max(...av.o.map(c => c.size));
  const lends = (l, t, k) => l.takes && (k === OUT ? l.gives === OUT : !l.keeps.has(k) && (k === 'this' || l.plain && k < (t.fn.rest ?? Infinity)));
  // the version of x a call goes to
  const version = (a, x, thisv, args, argc = args.length) => {
    try { return a.cloneFor(x, thisv, argc, args.map(y => y.lit ?? null), false, args.map(y => y.av)); } catch (e) {
      if (!(e instanceof NoClone)) throw e;
      return null;
    }
  };

  // what becomes of the objects c is given and makes: which ones it may keep, which one it returns, where its own are
  E.localsOf = function (c) {
    if (c.locals) return c.locals;
    const { a, layout } = this, { fn, ssa, reach, edges } = c, r = c.locals = { takes: false, keeps: new Set(), gives: null, names: new Map(), homes: new Map(), out: new Map() }; // while it is looked at
    if (this.main || c.generic || fn.async || fn.generator || ssa.instrs.length >= MAKES || ssa.ops.has('trypush')) return r;
    const av = i => c.vals[i.id], instrs = ssa.instrs.filter(i => reach[i.b.id]), takes = ssa.instrs.length <= TAKES;
    const uses = x => x.uses.filter(u => reach[u.b.id]), sources = p => p.a.filter((_, n) => edges[p.b.first + n]);
    const read = (i, seen = new Set()) => !seen.has(i) && !!seen.add(i) && uses(i).some(u => u.op !== 'phi' || read(u, seen));

    // the versions u calls, null when something else can be called
    const list = n => u => u.a.slice(n).map(x => ({ av: av(x), lit: litOf(x) })), own = () => c.list.map(s => ({ av: s.av }));
    const isArguments = x => av(x).f === ARGS && !av(x).o.length;
    const through = u => u.op === 'callm' && (u.x.key === 'call' || u.x.key === 'apply') && u.a.length > 1 && !av(u.a[0]).f && av(u.a[0]).o.every(x => {
      const { f, o } = x.kind === 'func' ? a.lookup(x, u.x.key) : ANY;
      return !f && o.length === 1 && o[0].native === `Function.prototype.${u.x.key}`;
    });
    const accessor = (x, key) => B.accessor.call({ a }, x, key);
    const find = u => {
      const all = [], isNew = u.op === 'new' || u.op === 'super' || u.op === 'superspread', o = av(u.a[0]), ignored = (u.op === 'call' || u.op === 'callm') && dropped(c, u.uses);
      const to = (f, thisv, args) => !a.callsAny(f) && f.o.every(x => {
        // what of the language is written out for this call
        if (x.kind === 'native' && !isNew && !args.of && x.native !== 'Function.prototype.bind') {
          const given = args.slice(0, asks(x.native)), own = a.library(c, u, x.native, thisv, given.map(y => y.av));
          return own !== null && to(objOf(own), a.maker(x.native, false) ?? thisv, given);
        }
        if (x.kind !== 'func') return false;
        if (isNew ? !x.fn.constructs : x.fn.cls && (x.fn.kind === 'constructor' || x.fn.kind === 'derived')) return !isNew;
        const t = args.of ? version(a, x, thisv, args.of(x.fn), null) : version(a, x, f === o ? a.calledOn(u, x, thisv) : thisv, args);
        if (t) all.push(ignored ? this.mute(t) : t);
        return t !== null;
      });
      const each = f => !(o.f & ~(U | N | TDZ)) && o.o.every(x => isTyped(x) && f(x, objOf(x, o.inst)));
      // it is where the layout has it
      const plain = (x, key) => {
        if (key === a.SPECIES) return false;
        if (layout.isConst(a.lookup(x, key)) || layout.holder(x, key)) return true;
        while (x && !x.realm) x = x.proto;
        return !x?.single?.unknown?.has(key) && !x?.anyName && !(x && a.adrift(x)) && !x?.proto?.anyName;
      };
      const ok = () => {
        switch (u.op) {
          case 'call': return to(o, av(u.a[1]), list(2)(u));
          case 'callm':
            if (through(u)) return u.x.key === 'call' ? to(o, av(u.a[1]), list(2)(u)) : u.a.length === 3 && isArguments(u.a[2]) && !c.argcs && to(o, av(u.a[1]), own());
            // what maps and sets have is of the language
            if (!(o.f & ~(U | N | TDZ)) && o.o.every(x => x.kind === 'host')) return a.methods(c, withFlags(o, 0), u.x.key).every(([ self, f ]) => !f.f && f.o.every(x => x.kind === 'native') && to(f, self, list(1)(u)));
            return each((x, self) => !accessor(x, u.x.key) && plain(x, u.x.key) && to(a.heldBy(x, o.inst, u.x.key) ?? a.lookup(x, u.x.key), self, list(1)(u)));
          case 'getprop': return each((x, self) => {
            const get = accessor(x, u.x);
            return get ? to(get.getter.av, self, []) : plain(x, u.x);
          });
          case 'setprop': return each((x, self) => {
            const f = a.field(x, u.x), set = f.accessor ? f : !f.exists || f.absent ? accessor(x, u.x) : null;
            return !set || to(set.setter.av, self, [ { av: av(u.a[1]) } ]);
          });
          case 'new': {
            const cls = !o.f && o.o.length === 1 && o.o[0].kind === 'func' && o.o[0].fn.constructs ? a.constructed(o.o[0], c, u) : null;
            return cls !== null && isTyped(cls) && to(o, objOf(cls), list(1)(u));
          }
          case 'super': return to(o, withFlags(c.thisv.av, 0), list(2)(u));
          case 'superspread': {
            const l = a.passed(c, u), given = ({ args, lits }) => args.map((av, n) => ({ av, lit: lits[n] }));
            return l !== null && to(o, withFlags(c.thisv.av, 0), l.of ? { of: fn => given(l.of(fn)) } : given(l));
          }
        }
        return false;
      };
      return ok() ? all : null;
    };
    const found = new Map();
    const calls = u => { if (!found.has(u)) found.set(u, find(u)); return found.get(u); };
    const operands = u => {
      const from = n => u.a.slice(n).map((x, k) => [ k, x ]);
      switch (u.op) {
        case 'call': return [ [ 'this', u.a[1] ], ...from(2) ];
        case 'callm': return through(u) ? [ [ 'this', u.a[1] ], ...u.x.key === 'call' ? from(2) : [] ] : [ [ 'this', u.a[0] ], ...from(1) ];
        case 'getprop': case 'setprop': return [ [ 'this', u.a[0] ] ];
        case 'new': return from(1);
        case 'super': return from(2);
      }
      return [];
    };
    // t only fills in what it is called for
    const fills = t => { const l = this.localsOf(t); return l.takes && !l.keeps.has('this') && (l.gives === 'this' || !t.ret.av.o.length && !(t.ret.av.f & O)); };

    // one for each object, with the values that are it
    const of = new Map(), all = new Set(), keys = new Map(), kept = new Set(), links = [];
    const start = (i, key = null, ...more) => {
      const g = { root: i, key, names: new Set([ i ]), joins: new Set(), size: Math.max(sizeOf(av(i)), ...more.map(sizeOf)) };
      all.add(g);
      of.set(i, g);
      return g;
    };
    const add = (g, i) => { if (g) { g.names.add(i); of.set(i, g); } };
    const given = (key, i, ok) => {
      if (keys.has(key)) add(keys.get(key), i); else keys.set(key, start(i, key));
      if (!ok) kept.add(keys.get(key));
    };
    const some = !c.all && !(fn.usesArguments && instrs.some(i => av(i)?.f & ARGS));
    for (const i of instrs) {
      const v = av(i), [ x ] = i.a;
      if (!v?.o?.length) continue;
      const ok = !(v.f & ~(U | N | TDZ)) && v.o.every(fits);
      switch (i.op) {
        case 'this': case 'super': case 'superspread': if (takes) given('this', i, ok); break;
        case 'param': if (takes) given(i.x, i, ok && some && i.x < (fn.rest ?? Infinity)); break;
        case 'phi': if (ok && read(i)) start(i); break;
        case 'refine': case 'tdz': links.push([ i, x ]); break;
        case 'rt': if (i.x.name === 'ctorret') links.push([ i, i.a[1] ]); break;
        case 'object': if (ok && !v.f && v.o.length === 1 && !layout.isConst(v)) start(i); break;
        case 'new': if (ok && !v.f && v.o.length === 1 && !layout.isConst(v) && calls(i)?.length === 1 && a.constructed(av(x).o[0], c, i) === v.o[0] && fills(calls(i)[0])) start(i); break;
        case 'call': case 'callm': case 'getprop': {
          if (!ok) break;
          const ts = calls(i);
          if (!ts?.length || i.op === 'getprop' && ts.length < av(x).o.length) break;
          const [ how ] = ts.map(t => this.localsOf(t).gives);
          if (how === null || ts.some(t => this.localsOf(t).gives !== how)) break;
          if (how !== OUT) links.push([ i, operands(i).find(([ k ]) => k === how)?.[1] ]);
            else if (!v.f && !layout.isConst(v) && ts.every(t => t.ret.av.o.every(fits))) start(i, null, ...ts.map(t => t.ret.av));
        }
      }
    }
    for (let more = true; more;) {
      more = false;
      for (const [ i, x ] of links) if (!of.has(i) && of.has(x)) { add(of.get(x), i); more = true; }
    }
    // where only one object can come from it is that
    for (let more = true; more;) {
      more = false;
      for (const g of all) if (g.root.op === 'phi') {
        const from = new Set(sources(g.root).map(x => of.get(x)));
        from.delete(g);
        if (from.size !== 1 || from.has(undefined)) continue;
        for (const x of g.names) add([ ...from ][0], x);
        all.delete(g);
        more = true;
      }
    }

    const livesAt = (x, b) => {
      const seen = new Set(), work = [], at = b => { if (b !== x.b && reach[b.id] && !seen.has(b)) { seen.add(b); work.push(b); } };
      for (const u of uses(x)) if (u.op !== 'phi') at(u.b); else u.a.forEach((y, n) => { if (y === x && edges[u.b.first + n]) at(u.b.preds[n]); });
      for (const b of work) b.preds.forEach((p, n) => { if (edges[b.first + n]) at(p); });
      return seen.has(b);
    };
    const passes = (u, g) => {
      const at = operands(u).filter(([ , x ]) => of.get(x) === g).map(([ k ]) => k), ts = calls(u);
      if (g.key === 'this' && (u.op === 'super' || u.op === 'superspread')) at.push('this');
      return ts !== null && at.length === 1 && ts.every(t => { const l = this.localsOf(t); return lends(l, t, at[0]) && (l.gives !== at[0] || of.get(u) === g || !uses(u).length); });
    };
    const keeps = (u, x, g) => {
      switch (u.op) {
        case 'br': case 'typeof': case 'ret': return false;
        case 'refine': case 'tdz': return av(u).o.length > 0 && of.get(u) !== g;
        case 'un': return u.x !== '!';
        case 'phi': {
          const h = of.get(u);
          if (h === g || !read(u)) return false;
          if (!h) return true;
          h.joins.add(g); g.joins.add(h);
          // it is a copy from there on, so nothing can use both
          return g.key !== null || [ ...g.names ].some(y => livesAt(y, u.b)) || u.b.phis.some(p => p !== u && read(p) && p.a.some((y, n) => edges[u.b.first + n] && of.get(y) === g && of.get(u.a[n]) === g));
        }
        case 'bin': {
          if (/^[!=]==$/.test(u.x)) return false;
          const o = av(u.a[u.a[0] === x ? 1 : 0]);
          return !/^[!=]=$/.test(u.x) || (o.f & ~(U | N)) !== 0 || !o.o.every(isTyped);
        }
        case 'in': return u.a[0] === x || !av(u.a[0]).sym && !constOf(av(u.a[0]));
        case 'instanceof': {
          const f = av(u.a[1]);
          return u.a[1] === x || f.f !== 0 || !f.o.every(y => y.kind === 'func' && !a.has(y, a.HAS_INSTANCE));
        }
        case 'rt': return !onlyLooks(u) && !(u.x.name === 'getiter' && a.tellsOwn(u) && isBot(av(u))) && !(u.x.name === 'ctorret' && u.a[0] !== x && !(av(u.a[0]).f & ~U) && !av(u.a[0]).o.length && of.get(u) === g);
        case 'defprop': case 'defmethod': return of.get(u.a[1]) === g;
        case 'getprop': case 'setprop': return !!c.appends?.has(u) || of.get(u.a[1]) === g || !passes(u, g);
        case 'call': case 'callm': case 'new': case 'super': return !!c.appends?.has(u) || u.op !== 'callm' && u.a[0] === x || through(u) && u.a[0] === x || !passes(u, g);
      }
      return true;
    };
    for (const g of all) {
      if (g.root.op === 'phi' && (av(g.root).f || sources(g.root).some(x => !of.has(x)))) kept.add(g);
      for (const x of g.names) for (const u of uses(x)) if (keeps(u, x, g)) kept.add(g);
    }
    for (const u of instrs) if ((u.op === 'super' || u.op === 'superspread') && of.has(u) && !(passes(u, of.get(u)) && calls(u).every(fills))) kept.add(of.get(u));

    // what it returns
    const back = new Set(instrs.filter(i => i.op === 'ret').map(i => of.get(i.a[0]))), [ first ] = back;
    let fresh = false;
    if (back.size === 1 && first && first.key !== null) r.gives = first.key;
      else if (back.size && !back.has(undefined) && [ ...back ].every(g => g.key === null)) fresh = takes;
      else for (const g of back) if (g) kept.add(g);
    // what goes on as something that is kept is so too
    const spread = () => { for (const g of kept) for (const h of g.joins) kept.add(h); };
    const place = (to, one) => {
      let room = ROOM;
      for (const g of all) if (g.key === null && !kept.has(g) && (room -= g.size) < 0) kept.add(g);
      spread();
      for (const g of all) {
        if (g.key !== null || kept.has(g)) continue;
        const h = { root: g.root, code: g === one ? NAMES[OUT] : 'b' + g.root.id, size: g.size, given: g === one };
        for (const x of g.names) to.set(x, h);
      }
    };
    spread();
    if (fresh && ![ ...back ].some(g => kept.has(g))) {
      place(r.out, back.size === 1 && first.root.op !== 'phi' && first.size <= sizeOf(c.ret.av) ? first : null);
      if (![ ...back ].some(g => kept.has(g))) r.gives = OUT;
    }
    if (r.gives === null || r.gives === OUT) for (const g of back) if (g) kept.add(g);
    spread();
    place(r.homes, null);
    for (const [ k, g ] of keys) if (kept.has(g)) { r.keeps.add(k); if (r.gives === k) r.gives = null; } else r.names.set(k, g.names);
    r.takes = takes;
    r.plain = some;
    return r;
  };
  E.homesOf = function (c) {
    const l = this.localsOf(c.whole ?? c), all = new Map(c.lent?.includes(OUT) ? l.out : l.homes);
    for (const k of c.lent ?? []) {
      const h = { root: null, code: NAMES[k] ?? 'ta' + k, given: true };
      for (const i of l.names.get(k) ?? []) all.set(i, h);
    }
    return all.size ? all : null;
  };

  // the version of t that gets pointers there
  E.lent = function (t, keys) {
    keys = keys.filter(k => k === OUT || (k === 'this' ? t.fn.usesThis || t.fn.kind === 'derived' : k < (t.fn.rest ?? t.args.length)));
    if (!keys.length) return t;
    const all = t.lents ??= new Map(), name = keys.join('_'), l = this.localsOf(t);
    let c = all.get(name);
    if (c) return c;
    if (!keys.every(k => lends(l, t, k))) throw new Error(`${t.fn.name || 'a function'} can keep what it is lent`);
    const bare = s => Object.assign(Object.create(Object.getPrototypeOf(s)), s, { av: withFlags(s.av, 0) });
    all.set(name, c = Object.assign(Object.create(Object.getPrototypeOf(t)), t, { whole: t, lent: keys, filled: keys.includes(l.gives), vals: t.vals.slice(), args: t.args.map((s, n) => keys.includes(n) ? bare(s) : s), sig: undefined, slowFunc: undefined, given: undefined, adds: undefined }));
    if (keys.includes('this')) c.thisv = bare(t.thisv);
    for (const k of keys) for (const i of l.names.get(k) ?? []) c.vals[i.id] = withFlags(c.vals[i.id], 0);
    return c;
  };
  // where the object goes that i gets from a function
  B.placeFor = function (i) {
    const h = this.homes?.get(i);
    return h && h.root === i && (i.op === 'call' || i.op === 'callm' || i.op === 'getprop') ? h.code : null;
  };
  B.versionOf = function (x, thisv, args, i, argc = args.length, ignored = false) {
    const place = this.placeFor(i), keys = [ ...localOf(thisv) ? [ 'this' ] : [], ...args.flatMap((y, n) => localOf(y) ? [ n ] : []), ...place ? [ OUT ] : [] ];
    const version = t => ignored && !place ? this.em.mute(t) : t;
    if (!keys.length) {
      const t = version(this.a.cloneFor(x, thisv.av, argc, args.map(y => y.lit ?? null), false, args.map(y => y.av)));
      return this.fast || this.c.kinds ? this.em.narrowed(t, args) : t;
    }
    // what the fast version knows better can't matter here
    const { vals } = this.c.whole ?? this.c, av = y => y.all ?? (y.i ? vals[y.i.id] : y.av);
    return this.em.lent(version(this.a.cloneFor(x, av(thisv), argc, args.map(y => y.lit ?? null), false, args.map(av))), keys);
  };

  B.makeLocal = function (home, cls) {
    const o = `LOCAL(${home.code})`;
    this.line(`M(Hdr, ${o}, 0) = ${cls.cid};${this.em.starting(cls, o)}`);
    return { av: objOf(cls), rep: 'ref', code: o };
  };
  B.pointers = function (s) {
    s = s.replace(/\bM\((\w+), LOCAL\((\w+)\), /g, 'ML($1, $2, ').replace(/\bCID\(LOCAL\((\w+)\)\)/g, 'ML(Hdr, $1, 0)');
    if (s.includes('LOCAL(')) throw new Error(`${this.c.fn.name || 'a function'} needs the address of a local object: ${s.slice(0, 200)}`);
    if (s.includes('ML(') && !this.em.extra.some(x => x.local)) this.em.extra.push({ local: true, text: '#define ML(T, p, off) (((struct T*)((char*)(p) + (off)))->v)' });
    return s;
  };
  // where ways meet they go on as another one
  B.joined = function (b, n) {
    if (!this.homes) return '';
    const moves = b.phis.flatMap(p => { const h = this.homes.get(p), x = this.homes.get(p.a[n]); return h && h.root === p && x !== h ? [ [ h.code, x.code, Math.min(h.size, x.size) ] ] : []; });
    if (!moves.some(([ to ]) => moves.some(([ , from ]) => from === to))) return moves.map(([ to, from, size ]) => `memcpy(${to}, ${from}, ${size}); `).join('');
    return moves.map(([ to, from, size ]) => `u64 p${to}[${size / 8}]; memcpy(p${to}, ${from}, ${size}); `).join('') + moves.map(([ to, , size ]) => `memcpy(${to}, p${to}, ${size}); `).join('');
  };
  B.returnFilled = function (i) {
    const h = this.c.lent.includes(OUT) ? this.homes.get(i.a[0]) : null;
    this.line(h && !h.given ? `memcpy(${NAMES[OUT]}, ${h.code}, ${Math.min(h.size, sizeOf(this.c.ret.av))}); return;` : 'return;');
  };

  const madeIn = (b, e) => new Set(e.live.map(x => b.homes?.get(x)).filter(h => h && !h.given));
  // the general version goes on with copies, so what this one has can stay in registers
  B.leaveFor = function (n, e, slots) {
    const { sig } = this.c, back = [], call = `\x01F${this.em.slowOf(this.c).index}\x01(${n}, (u64)(uintptr_t)L);`;
    let s = '';
    const copy = (name, size) => { s += `u64 c${name}[${size / 8}]; memcpy(c${name}, ${name}, ${size}); `; return `(u64)(uintptr_t)c${name}`; };
    sig.params.forEach((p, k) => {
      if (!p.local) return;
      const [ size, ...more ] = new Set(p.slot.av.o.map(c => c.size));
      if (more.length) { slots[k] = `(u64)(uintptr_t)${p.code}`; return; }
      slots[k] = copy(p.code, size);
      back.push(`memcpy(${p.code}, c${p.code}, ${size});`);
    });
    for (const h of madeIn(this, e)) slots.push(copy(h.code, h.size));
    const inside = this.triesAt(e.i), list = `u64 L[] = {${slots.join(', ') || '0'}};${inside.map(n => ` porf_try_depth = tf${n};`).reverse().join('')}`;
    if (!back.length) return this.line(`Lx${n}: { ${s}${list} ${sig.ret ? 'return ' : ''}${call} ${sig.ret ? '' : 'return;'} }`);
    this.line(`Lx${n}: { ${s}${list} ${sig.ret ? `const ${sig.wide ? 'jsval' : CTYPE[sig.ret]} r = ` : ''}${call} ${back.join(' ')} return${sig.ret ? ' r' : ''}; }`);
  };
  B.arriveWith = function (e, at) { return [ ...madeIn(this, e) ].map(h => ` memcpy(${h.code}, (const void*)(uintptr_t)L[${at++}], ${h.size});`).join(''); };
};
