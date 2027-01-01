// what builtins return and do to the abstract heap
import { SHARED } from '../syntax/scope.js';
import { ERRORS } from '../library/names.js';
import { canMatch, hasNames } from '../emit/regex.js';
import { Field, known, LOOKS } from './index.js';
import { canBeArray } from './tests.js';
import * as V from './value.js';
import { effects, iterator, pairs, converts, arr, CUSTOM, refuses, ownThen } from './effects.js';
import { gives, resultOf, isHost } from './returns.js';
import { proxied } from './proxies.js';
import { copies } from './inline.js';
import { ANOTHER, MUTATING } from '../library/names.js';
import { AV, ARGS, BOT, U, N, S, I, D, NAN, NZ, O, BIG, SYM, NUM, ANY, OBJECT, UNDEF, NULL, STRING, NUMBER, BOOLEAN, BIGINT, LENGTH, TIME, join, objOf, constAV, constOf, int } from './value.js';

// left to the general implementation
export const GENERAL = { general: true };
const bail = () => { throw GENERAL; };

const n = (args, i) => V.toNumber(args[i] ?? UNDEF);
const fits = x => (x.f & (I | D)) !== 0;
const rounded = fn => (a, c, i, t, args) => {
  const x = n(args, 0);
  if (!fits(x)) return x;
  if (!(x.f & D)) return x;
  return new AV(x.f & ~D | I | NZ, fn(x.lo), fn(x.hi));
};
const extreme = (most, none) => (a, c, i, t, args) => {
  if (!args.length) return constAV(none);
  let r = n(args, 0);
  for (let k = 1; k < args.length; k++) {
    const x = n(args, k);
    if (!fits(r) || !fits(x)) return join(r, x);
    r = new AV(r.f | x.f, most(r.lo, x.lo), most(r.hi, x.hi));
  }
  return r;
};

export const isDate = v => !v.f && v.o.length > 0 && v.o.every(x => x.kind === 'host' && x.type === 'Date');
const pure = {
  __proto__: null,
  'Math.floor': rounded(x => Math.floor(x)), 'Math.ceil': rounded(x => Math.ceil(x)), 'Math.round': rounded(x => Math.round(x)), 'Math.trunc': rounded(x => Math.trunc(x)),
  'Math.clz32': (a, c, i, t, args) => { const x = n(args, 0); return !(x.f & (D | NAN)) && x.lo >= 0 && x.hi < 2 ** 32 ? int(Math.clz32(x.hi), Math.clz32(x.lo)) : int(0, 32); },
  'Math.max': extreme((x, y) => Math.max(x, y), -Infinity), 'Math.min': extreme((x, y) => Math.min(x, y), Infinity),
  'Math.abs': (a, c, i, t, args) => {
    const x = n(args, 0);
    if (!fits(x)) return x;
    const m = Math.max(Math.abs(x.lo), Math.abs(x.hi));
    return new AV(x.f & ~NZ, x.lo > 0 ? x.lo : x.hi < 0 ? -x.hi : 0, m);
  },
  'Math.pow': (a, c, i, t, args) => { const x = constOf(n(args, 0)), y = constOf(n(args, 1)); return x && y && Number.isSafeInteger(x.v ** y.v) ? constAV(x.v ** y.v) : NUMBER; },
  'Math.random': () => new AV(I | D, 0, 1),
  'Math.imul': () => V.INT32,
  'Math.sin': () => new AV(I | D | NAN | NZ, -1, 1), 'Math.cos': () => new AV(I | D | NAN, -1, 1),
  'Math.sqrt': (a, c, i, t, args) => { const x = n(args, 0); return new AV(I | D | NZ | (x.f & NAN || !(x.lo >= 0) ? NAN : 0), 0, Infinity); },
  'Date.now': () => int(0, V.MAX_INT), 'performance.now': () => new AV(I | D, 0, V.MAX_INT),
  'Date.UTC': () => TIME, 'Date.parse': () => TIME,
  'String.prototype.charCodeAt': () => new AV(I | NAN, 0, 65535),
  'String.prototype.codePointAt': () => join(UNDEF, int(0, 0x10ffff)),
  'String.prototype.indexOf': () => int(-1, 2 ** 30), 'String.prototype.lastIndexOf': () => int(-1, 2 ** 30),
  'parseInt': () => new AV(I | NAN | NZ, -Infinity, Infinity), 'parseFloat': () => NUMBER,
  'Number': (a, c, i, t, args) => {
    if (!args.length) return constAV(0);
    const [ x ] = args;
    if (!V.onlyBig(x)) return x.f & (BIG | O) || x.o.length ? NUMBER : n(args, 0);
    const [ from, to ] = V.endsOf(x), lo = from === null ? -Infinity : Number(from), hi = to === null ? Infinity : Number(to);
    return new AV(lo >= -V.MAX_INT && hi <= V.MAX_INT ? I : I | D, lo, hi);
  },
  'String': (a, c, i, t, args) => args[0]?.f === S && !args[0].o.length ? args[0] : STRING,
  'Boolean': (a, c, i, t, args) => !args.length || !V.mayTrue(args[0]) ? V.FALSE : V.mayFalse(args[0]) ? BOOLEAN : V.TRUE,
  'console.log': () => UNDEF,
  'Array.prototype.join': (a, c, i, t) => {
    const e = elems(a, t);
    if (e.f & SYM) a.unknown();
    converts(a, V.withFlags(e, O, e.o.filter(x => !V.isTyped(x))), undefined, undefined, true);
    const outer = a.joining, seen = a.joining ??= new Set();
    try {
      for (const x of e.o) if (V.isTyped(x) && !seen.has(x)) {
        seen.add(x);
        x.strung = true;
        a.toPrim(c, i, x, 'string');
      }
    } finally { a.joining = outer; }
    return STRING;
  },
  'Array.prototype.indexOf': () => int(-1, 2 ** 30),
  'Object.prototype.valueOf': (a, c, i, t) => t.f ? bail() : t,
  'Function.prototype.toString': (a, c, i, t) => t.f || t.o.some(x => x.kind !== 'func') ? bail() : STRING,
  // what has a tag, as functions that wait do, says it at run time
  'Object.prototype.toString': (a, c, i, t) => {
    for (const x of t.o) if (V.isTyped(x)) {
      const tag = a.gotten(x, a.TAG) ? ANY : a.lookup(x, a.TAG);
      if (tag.f & ~U || tag.o.length) bail();
    }
    return STRING;
  }
};
for (const x of [ 'exp', 'log', 'tan', 'atan', 'atan2', 'asin', 'acos', 'sinh', 'cosh', 'tanh', 'cbrt', 'log2', 'log10', 'hypot', 'sign', 'fround' ]) pure['Math.' + x] = () => NUMBER;
for (const x of [ 'charAt', 'substring', 'substr', 'slice', 'toLowerCase', 'toUpperCase', 'trim', 'trimStart', 'trimEnd', 'concat', 'repeat', 'padStart', 'padEnd', 'replace' ]) pure['String.prototype.' + x] = () => STRING;
pure['String.prototype.at'] = () => join(UNDEF, V.CHARACTER);
pure['String.fromCharCode'] = (a, c, i, t, args) => args.length === 1 ? V.CHARACTER : STRING;
pure['String.fromCodePoint'] = (a, c, i, t, args) => {
  const points = args.map(V.toNumber);
  if (points.some(x => !isPoint(x))) a.throws('RangeError');
  return points.length === 1 && points[0].hi < 65536 ? V.CHARACTER : STRING;
};
export const isPoint = x => !(x.f & (D | NAN)) && x.lo >= 0 && x.hi <= 0x10ffff;
for (const x of [ 'Number.prototype.toString', 'Number.prototype.toFixed', 'Number.prototype.toPrecision', 'Number.prototype.toExponential', 'Boolean.prototype.toString', 'RegExp.prototype.toString', 'Array.prototype.toString' ]) pure[x] = () => STRING;
pure['Error.prototype.toString'] = (a, c, i, t) => { converts(a, t); return STRING; };
for (const x of [ 'startsWith', 'endsWith', 'includes' ]) pure['String.prototype.' + x] = () => BOOLEAN;
pure['String.prototype.localeCompare'] = () => int(-1, 1);
for (const x of [ 'isNaN', 'isFinite', 'Number.isInteger', 'Number.isNaN', 'Number.isFinite' ]) pure[x] = () => BOOLEAN;
pure['Array.isArray'] = (a, c, i, t, [ x ]) => {
  if (!x) return V.FALSE;
  const list = x.o.filter(y => y.kind === 'array');
  if (x.f & O || x.o.some(y => y.kind !== 'array' && canBeArray(y))) return BOOLEAN;
  for (const y of x.o) if (y.kind === 'object') a.asking(y);
  return !list.length ? V.FALSE : !(x.f & ~ARGS) && list.length === x.o.length && !x.f ? V.TRUE : BOOLEAN;
};
pure['Array.prototype.toString'] = pure['Array.prototype.join'];
for (const [ x, lo, hi ] of [ [ 'FullYear', -271821, 275760 ], [ 'Month', 0, 11 ], [ 'Date', 1, 31 ], [ 'Day', 0, 6 ], [ 'Hours', 0, 23 ], [ 'Minutes', 0, 59 ], [ 'Seconds', 0, 59 ], [ 'Milliseconds', 0, 999 ] ]) for (const utc of [ '', 'UTC' ]) {
  pure[`Date.prototype.get${utc}${x}`] = () => new AV(I | NAN, lo, hi);
  if (x !== 'Day') pure[`Date.prototype.set${utc}${x}`] = () => TIME;
}
for (const x of [ 'getTime', 'valueOf', 'setTime' ]) pure['Date.prototype.' + x] = () => TIME;
pure['Date.prototype.getTimezoneOffset'] = () => new AV(I | NAN, -1440, 1440);
for (const x of [ 'toString', 'toDateString', 'toTimeString', 'toUTCString', 'toGMTString' ]) pure['Date.prototype.' + x] = () => STRING;
pure['Date.prototype.toISOString'] = a => { a.throws('RangeError'); return STRING; };
for (const [ x, f ] of [ [ 'String.prototype.toString', S ], [ 'String.prototype.valueOf', S ], [ 'Number.prototype.valueOf', NUM | NZ ], [ 'Boolean.prototype.valueOf', V.BOOL ] ]) pure[x] = (a, c, i, t) => t.o.length || t.f & ~f ? bail() : t;
// of these nothing else is called
const bigs = {
  __proto__: null,
  'BigInt': (t, [ x ]) => {
    if (!x || x.f & ~(NUM | NZ | V.BOOL | S | BIG) || x.o.length) return null;
    if (V.onlyBig(x)) return x;
    if (x.f & (S | BIG)) return BIGINT;
    const { f, lo, hi } = V.toNumber(x);
    return f & (I | D) && Math.ceil(lo) <= Math.floor(hi) ? V.bigint(Number.isFinite(lo) ? BigInt(Math.ceil(lo)) : null, Number.isFinite(hi) ? BigInt(Math.floor(hi)) : null) : BIGINT;
  },
  'BigInt.prototype.toString': (t, [ radix ]) => V.onlyBig(t) && (!radix || !(radix.f & ~(NUM | NZ | U)) && !radix.o.length) ? STRING : null,
  'BigInt.prototype.valueOf': t => V.onlyBig(t) ? t : null
};
// what x is with that many bits, x can be anything
const wrapped = (signed, bits, x) => {
  if (bits.f & ~(NUM | NZ) || bits.o.length) return signed ? BIGINT : V.bigint(0n, null);
  const k = bits.f & (I | D) ? Math.floor(Math.max(bits.hi, 0)) : 0, [ from, to ] = V.onlyBig(x) ? V.endsOf(x) : [ null, null ], up = from !== null && from >= 0n;
  if (k > 128) return signed ? BIGINT : V.bigint(0n, up ? to : null);
  const lo = signed && k ? -(2n ** BigInt(k - 1)) : 0n, hi = 2n ** BigInt(signed && k ? k - 1 : k) - 1n;
  if (constOf(bits) && from !== null && to !== null && from >= lo && to <= hi) return x;
  return V.bigint(lo, !signed && up && to !== null && to < hi ? to : hi);
};
for (const signed of [ true, false ]) bigs[`BigInt.as${signed ? 'Int' : 'Uint'}N`] = (t, [ bits, x ]) => !x || !V.onlyBig(x) || bits.f & ~(NUM | NZ) || bits.o.length ? null : wrapped(signed, bits, x);

const arrays = t => t.f & ~V.NIL || t.o.some(x => x.kind !== 'array') ? bail('array method on something else') : t.o;
const elems = (a, t) => {
  let e = BOT;
  for (const x of arrays(t)) e = join(e, a.read(x.elem));
  return e;
};
const groupsOf = v => v.o.map(o => { const { source, flags } = regexOf(o); return canMatch(source, flags) || bail('an expression without code'); });
// whether a group takes part in every match
export const takesPart = (v, k) => v.o.every(o => { const { source, flags } = o.single ?? o, all = canMatch(source, flags); return all && all.always.has(k); });
// the object with the groups that have a name, for each list of names
export const groupsAt = (a, i, names) => {
  const c = a.siteCls('object', i.x.node, a.realm.ObjectPrototype, 'groups ' + [ ...names ].map(([ k, n ]) => n + k).join());
  c.proto = null;
  c.names = names;
  c.keys ??= [ ...names.keys() ];
  return c;
};
const matchArray = (a, i, v) => {
  if (v.o.some(o => regexOf(o).flags.includes('d'))) bail('where groups are');
  const c = a.arrayAt(i.x.node, 'match'), all = groupsOf(v), n = Math.max(...all.map(x => x.count));
  if (all.some(x => x.names.has('__proto__'))) bail('a group that would be the prototype');
  c.match = true;
  c.groups ??= new Field('groups', c);
  for (const { names, always } of all) {
    if (!names.size) { a.write(c.groups, UNDEF); continue; }
    const g = groupsAt(a, i, names);
    a.asking(g);
    if (g.loose) a.expose(c);
    for (const [ k, n ] of names) a.writeField(a.field(g, k), always.has(n) ? STRING : join(STRING, UNDEF), true);
    a.write(c.groups, objOf(g));
  }
  if (all.some(x => x.count < n)) a.mix(c);
  return a.madeOf(c, [ STRING, ...Array.from({ length: n }, (_, k) => takesPart(v, k + 1) ? STRING : join(STRING, UNDEF)) ]);
};

export const regexOf = o => {
  const r = o.single ?? o;
  return o.kind === 'regexp' && r.source !== undefined ? r : bail('a regular expression method on something else');
};
// reads: asks where to start, which has to be kept unless it's the same for all. moves: writes it
const matching = (a, v, reads, moves = true) => {
  if (v.f & ~V.NIL || !v.o.length) bail('a regular expression method on something else');
  for (const o of v.o) {
    const f = a.lookup(o, 'exec');
    if (f.f || f.o.length !== 1 || f.o[0].native !== 'RegExp.prototype.exec') { a.loosen(o); bail(); }
  }
  if (v.o.some(o => /[gy]/.test(regexOf(o).flags) !== /[gy]/.test(regexOf(v.o[0]).flags))) bail('expressions with and without g');
  for (const o of v.o) {
    const at = a.read(a.field(o, 'lastIndex'));
    if (at.o.length || at.f & (O | SYM | BIG)) { a.loosen(o); bail('something else for where to start'); }
    if (moves && /[gy]/.test(regexOf(o).flags)) a.writeField(a.field(o, 'lastIndex'), LENGTH);
  }
  if (reads && /[gy]/.test(regexOf(v.o[0]).flags) && !constOf(v.o.reduce((r, o) => join(r, a.read(a.field(o, 'lastIndex'))), BOT))) for (const o of v.o) a.lastIndexes.add(o);
};

export const searches = (a, v) => {
  try { matching(a, v, false); return true; } catch (e) {
    if (e !== GENERAL) throw e;
    return false;
  }
};

const owning = (a, o, k = UNDEF) => {
  // the program's variables are not on the global object yet
  if (a.watched && o.o.includes(a.watched)) { const n = constOf(k); if (!n || a.it.watched.has(String(n.v))) throw SHARED; }
  if (!o.o.length || o.f & ~V.NIL || k.o.length || k.f & (O | SYM | BIG) || o.o.some(x => x.realm || x.kind !== 'object' && x.kind !== 'array')) bail('hasOwnProperty');
  if (o.f) a.throws('TypeError');
  const name = constOf(k);
  let yes = false, no = false;
  for (const x of o.o) {
    const r = name ? a.ownsAlways(x, String(name.v)) : null;
    if (r !== false) yes = true;
    if (r !== true) no = true;
    if (r !== null) continue;
    if (a.alters(x, name ? String(name.v) : null, k)) bail();
    if (a.now && !a.frozen) (x.enumerated ??= new Set()).add(a.now);
    a.anyKey(x);
    for (const p of x.insts) for (const n of p.props.keys()) a.field(x, n);
    // a layout can't tell what was never set
    for (const f of x.fields.values()) if (f.exists && f.absent && (!name || String(name.v) === f.name)) { a.expose(x); bail(); }
  }
  return yes && no ? BOOLEAN : yes ? V.TRUE : V.FALSE;
};
const stores = t => t.f || t.o.some(x => x.type !== '__Porffor_AsyncLocalStorage') ? bail('AsyncLocalStorage method') : t.o;
// what objects with a layout have, field by field
const lists = (own, item) => (a, c, i, t, [ v ]) => {
  if (!v || v.f & ~V.NIL || !v.o.length) bail();
  const from = a.ownNames(v, own) ?? bail(), r = a.arrayAt(i.x.node, 'listed');
  if (a.now && !a.frozen) a.now.lists = v;
  if (v.f) a.throws('TypeError');
  for (const [ x, names ] of from) for (const k of names) a.write(r.elem, item(a, i, constAV(k), () => a.ownValue(c, i, v, x, k)));
  return objOf(r);
};
// the objects copied from have a layout, the one copied to can be any
const assign = (a, c, i, [ to = UNDEF, ...from ]) => {
  if (to.f & ~(V.NIL | O) || !(to.f & O) && !to.o.length || to.o.some(x => x.kind === 'array')) bail();
  const lists = from.map(v => a.copied(v) ?? bail());
  if (to.o.some(x => x.kind !== 'object') && lists.some(l => l.some(([ , names ]) => names.some(k => /^(length|name|prototype)$/.test(k))))) bail();
  for (const v of [ to, ...from ]) for (const x of v.o) if (!x.realm) a.asking(x);
  if (to.f & V.NIL) a.throws('TypeError');
  if (a.now && !a.frozen) a.now.assigns = from;
  const own = V.withFlags(to, ~V.NIL);
  from.forEach((v, n) => { for (const [ x, names ] of lists[n]) for (const k of names) a.setProp(c, i, own, k, a.ownValue(c, i, v, x, k)); });
  return own;
};
export const heap = {
  __proto__: null,
  'Object.keys': lists(true, (a, i, k) => k),
  'Object.getOwnPropertyNames': lists('all', (a, i, k) => k),
  'Object.values': lists(true, (a, i, k, value) => value()),
  'Object.entries': lists(true, (a, i, k, value) => a.pairAt(i.x.node, k, value())),
  'Object.hasOwn': (a, c, i, t, args) => owning(a, args[0] ?? UNDEF, args[1]),
  'Object.prototype.hasOwnProperty': (a, c, i, t, args) => owning(a, t, args[0]),
  // run is in inline.js
  __Porffor_AsyncLocalStorage: (a, c, i, t, args, isNew) => {
    if (!isNew || args.length && (args[0].f !== U || args[0].o.length)) bail('with options');
    return objOf(a.collection(i.x.node, '__Porffor_AsyncLocalStorage'));
  },
  '__Porffor_AsyncLocalStorage.prototype.getStore': (a, c, i, t) => stores(t).reduce((r, x) => join(r, a.read(x.kept)), UNDEF),
  '__Porffor_AsyncLocalStorage.prototype.enterWith': (a, c, i, t, args) => { for (const x of stores(t)) a.write(x.kept, args[0] ?? UNDEF); return UNDEF; },
  '__Porffor_AsyncLocalStorage.prototype.disable': (a, c, i, t) => { for (const x of stores(t)) a.write(x.kept, UNDEF); return UNDEF; },
  'Array': (a, c, i, t, args) => {
    const r = a.arrayAt(i.x.node);
    if (args.length === 1) {
      if (args[0].f & NUM) a.write(r.elem, UNDEF);
      if (args[0].f & ~NUM || args[0].o.length) a.write(r.elem, V.without(args[0], NUM | NZ));
    } else for (const x of args) a.write(r.elem, x);
    return objOf(r);
  },
  'Object': (a, c, i, t, args) => {
    if (args.length && (args[0].f & ~(U | N))) bail('Object(primitive)');
    let r = args[0]?.o.length ? V.withFlags(args[0], 0) : BOT;
    if (!args.length || args[0].f) {
      const cls = a.siteCls('object', i.x.node, a.realm.ObjectPrototype);
      cls.keys ??= [];
      if (a.now && !a.frozen) a.empties.add(a.now);
      r = join(r, objOf(cls));
    }
    return r;
  },
  'Object.create': (a, c, i, t, args, isNew) => {
    const p = args[0] ?? UNDEF;
    if (isNew || p.f & N || !p.o.length || p.o.length > 8 || args.length > 1 && (args[1].f !== U || args[1].o.length)) bail('Object.create');
    if (p.f) a.throws('TypeError');
    if (a.now && !a.frozen) a.empties.add(a.now);
    return p.o.reduce((r, x) => join(r, objOf(a.heirAt(i.x.node, x) ?? bail('an object of its own class'))), BOT);
  },
  'Array.prototype.push': (a, c, i, t, args) => {
    for (const x of arrays(t)) for (const v of args) a.write(x.elem, v);
    return LENGTH;
  },
  'Array.prototype.unshift': (a, c, i, t, args) => heap['Array.prototype.push'](a, c, i, t, args),
  'Array.prototype.pop': (a, c, i, t) => join(elems(a, t), UNDEF),
  'Array.prototype.shift': (a, c, i, t) => heap['Array.prototype.pop'](a, c, i, t),
  'Array.prototype.reverse': (a, c, i, t) => t,
  'Array.prototype.slice': (a, c, i, t) => {
    if (!a.makesArrays(t)) bail();
    const r = a.arrayAt(i.x.node, 'slice');
    a.write(r.elem, elems(a, t));
    // they are taken over as they are
    for (const x of t.o) if (x.kind === 'array') (r.copied ??= new Set()).add(x);
    return objOf(r);
  },
  'Array.prototype.concat': (a, c, i, t, args) => {
    if ([ t, ...args ].some(x => a.spreads(x)) || !a.makesArrays(t)) bail();
    const r = a.arrayAt(i.x.node, 'concat');
    a.write(r.elem, elems(a, t));
    for (const x of args) {
      if (x.f) a.write(r.elem, V.withFlags(x, -1, []));
      for (const o of x.o) a.write(r.elem, o.kind === 'array' ? a.read(o.elem) : objOf(o));
    }
    return objOf(r);
  },
  'Array.prototype.sort': (a, c, i, t, args) => {
    if (args.length) bail();
    return t;
  },
  'String.prototype.split': (a, c, i, t, args) => {
    if (args.length > 1) bail('split with a limit');
    const r = a.arrayAt(i.x.node, 'split');
    if (args[0]?.o.length) {
      matching(a, args[0]);
      if (groupsOf(args[0]).some(x => x.always.size < x.count)) a.write(r.elem, UNDEF);
    }
    a.write(r.elem, args.length && constOf(args[0])?.v === '' ? V.CHARACTER : STRING);
    return objOf(r);
  },
  'String.prototype.match': (a, c, i, t, args) => {
    if (!args[0]?.o.length || args[0].o.some(o => /y/.test(regexOf(o).flags))) bail('match');
    matching(a, args[0]);
    // all matches with g, else the first. undefined has no flags
    if (args[0].f && args[0].o.some(o => regexOf(o).flags.includes('g'))) bail('match');
    if (args[0].o.some(o => regexOf(o).flags.includes('g'))) {
      const c = a.arrayAt(i.x.node, 'matches');
      a.write(c.elem, STRING);
      return join(NULL, objOf(c));
    }
    const r = matchArray(a, i, args[0]);
    if (args[0].f) a.write(r.o[0].groups, UNDEF);
    return join(NULL, r);
  },
  // the loop over it looks for one match after the other
  'String.prototype.matchAll': (a, c, i, t, args) => {
    const [ v ] = args;
    if (i.op !== 'callm' || c.vals[i.a[0].id].o.length || !v || v.f || !a.onlyWalked(c, i, false)) bail('matchAll');
    // after the empty text the next place isn't the next character with y and u
    if (v.o.some(o => { const { flags } = regexOf(o); return !flags.includes('g') || flags.includes('y') && flags.includes('u'); })) bail('flags of matchAll');
    matching(a, v, true, false);
    const r = iterator(a, i, matchArray(a, i, v));
    r.o[0].finds = true;
    return r;
  },
  'String.prototype.replace': (a, c, i, t, args) => {
    if (args[0]?.o.some(o => /y/.test(regexOf(o).flags))) bail('sticky');
    if (args[0]?.o.length) matching(a, args[0]);
    return STRING;
  },
  'String.prototype.replaceAll': (a, c, i, t, args) => {
    if (args[0]?.o.some(o => !regexOf(o).flags.includes('g'))) bail('one that finds only the first');
    return heap['String.prototype.replace'](a, c, i, t, args);
  },
  'String.prototype.search': (a, c, i, t, args) => { if (!args[0]?.o.length) bail('search'); matching(a, args[0]); return int(-1, 2 ** 30); },
  'RegExp.prototype.exec': (a, c, i, t) => { matching(a, t, true); return join(NULL, matchArray(a, i, t)); },
  'RegExp.prototype.test': (a, c, i, t) => { matching(a, t, true); return BOOLEAN; },
  'Date': (a, c, i, t, args, isNew) => { if (args.length !== 1 || !isDate(args[0])) for (const y of args) a.escape(y); return isNew ? objOf(a.host('Date')) : STRING; }
};
for (const type of [ 'Map', 'Set', 'WeakMap', 'WeakSet' ]) {
  const map = type.endsWith('Map'), held = t => { if (t.f || t.o.some(x => x.kind !== 'host' || x.type !== type)) bail(type + ' method'); return t.o; };
  const get = (a, t) => held(t).reduce((r, x) => join(r, a.read(x.kept)), UNDEF);
  const put = (a, t, k = UNDEF, v = UNDEF) => {
    for (const x of held(t)) { a.write(x.held, k); a.write(x.kept, v); }
  };
  const all = [
    [ type, (a, c, i, t, args, isNew) => {
      const from = args[0] ?? UNDEF, copy = isNew && copies(a, type, from);
      if (!isNew || !copy && (from.f !== U || from.o.length)) bail('from something');
      const made = a.collection(i.x.node, type);
      for (const x of copy ? from.o : []) { a.asking(x); a.write(made.held, a.read(x.held)); a.write(made.kept, a.read(x.kept)); }
      return objOf(made);
    } ],
    [ type + '.prototype.has', (a, c, i, t) => { held(t); return BOOLEAN; } ],
    [ type + '.prototype.delete', (a, c, i, t) => { held(t); return BOOLEAN; } ],
    [ type + (map ? '.prototype.set' : '.prototype.add'), (a, c, i, t, args) => { put(a, t, args[0], args[map ? 1 : 0]); return t; } ]
  ];
  if (map) all.push([ type + '.prototype.get', (a, c, i, t) => get(a, t) ],
    [ type + '.prototype.getOrInsert', (a, c, i, t, args) => { put(a, t, args[0], args[1]); return get(a, t); } ],
    [ type + '.prototype.getOrInsertComputed', (a, c, i, t, args) => {
      if (args.length < 2) bail();
      put(a, t, args[0], a.callBack(args[1], UNDEF, [ args[0] ]));
      a.unknown();
      return get(a, t);
    } ]);
  if (!type.startsWith('Weak')) {
    const keys = (a, t) => held(t).reduce((r, x) => join(r, a.read(x.held)), BOT), values = (a, t) => held(t).reduce((r, x) => join(r, a.read(x.kept)), BOT);
    all.push([ type + '.prototype.clear', (a, c, i, t) => { held(t); return UNDEF; } ],
      [ type + '.prototype.forEach', (a, c, i, t, args) => { if (!args.length) bail(); a.callBack(args[0], args[1] ?? UNDEF, [ values(a, t), keys(a, t), t ]); a.unknown(); return UNDEF; } ],
      [ type + '.prototype.keys', (a, c, i, t) => iterator(a, i, keys(a, t)) ], [ type + '.prototype.values', (a, c, i, t) => iterator(a, i, values(a, t)) ], [ type + '.prototype.entries', (a, c, i, t) => iterator(a, i, pairs(a, i.x.node, keys(a, t), values(a, t))) ]);
  }
  for (const [ name, f ] of all) heap[name] = f;
}
for (const x of ERRORS) heap[x] = (a, c, i, t, args) => effects(a, c, i, x, t, args);
// of a list, others are left to the library
for (const x of V.TYPED) heap[x] = (a, c, i, t, args, isNew) => {
  if (!isNew || !(x in V.ELEMENTS) || args.length !== 1 || args[0].f || !args[0].o.length || args[0].o.some(y => y.kind !== 'array' || a.goneOver(y))) bail();
  const e = elems(a, args[0]);
  if (e.f & (V.holdsBigs(x) ? ~BIG : O | BIG | SYM) || e.o.length || a.above.length) bail();
  if (x[0] === 'F') a.sees();
  return a.sized(objOf(a.host(x)), elementsOf(a, args));
};
// a new typed array has at least
export const elementsOf = (a, [ x, ...more ]) => {
  if (!x || more.length) return 0;
  if (!x.o.length) return x.f & ~(V.I | V.D | V.NZ) ? 0 : Math.min(Math.max(Math.floor(x.lo), 0), V.LENGTH.hi);
  if (!x.f && x.o.every(y => y.at?.length)) return Math.min(...x.o.map(y => { a.read(y.at[0]); return y.at.length; }));
  return !x.f && V.buffers(x) ? x.least : 0;
};
// a part of one
const partOf = ({ least }, [ from = V.constAV(0), to = V.constAV(Infinity) ]) =>
  from.f & ~(I | NZ) || from.o.length || from.lo < 0 || to.f & ~(I | D | NZ) || to.o.length ? 0 : Math.max(Math.min(Math.floor(to.lo), least) - Math.min(from.hi, least), 0);

export const hintOf = (name, k) => /^Number\.is/.test(name) ? null : k > 0 && /^(String|Array)\.prototype\.(indexOf|lastIndexOf|includes|startsWith|endsWith|fill)$/.test(name) ? 'number' : /^Math\.|^Number|charCodeAt|charAt|substr|String.prototype.(slice|at$|repeat)|isNaN|isFinite|fromCharCode|fromCodePoint|^Date\.(UTC|prototype\.set)/.test(name) ? 'number' :
  /^Array\.prototype\.(slice|splice|flat|with|at)$/.test(name) && k < (/slice?$/.test(name) ? 2 : 1) || k === 0 && /^String\.prototype\.pad/.test(name) ? 'number' : name === 'Array.prototype.join' && k === 0 ||
  name === 'String' || name === 'parseFloat' || name === 'parseInt' && k === 0 || name === 'Object.hasOwn' && k === 1 || k === 0 && /^Date\.parse$|^Object\.prototype\.hasOwnProperty$|^RegExp\.prototype\.(test|exec)$|^String\.prototype\.(startsWith|endsWith|includes|lastIndexOf)$/.test(name) || /indexOf|String.prototype.concat/.test(name) && !name.startsWith('Array') ? 'string' : null;

export const SPREADS = new Set([ 'Array.prototype.push', 'Array.prototype.unshift', 'Math.max', 'Math.min', 'String.fromCharCode' ]);

// more than their annotations say
const RETURNS = [
  [ /^Array\.(of|from)$/, (a, name, thisv) => thisv.f || thisv.o.some(x => x.native !== 'Array') ? ANY : null ],
  [ /^Array\.prototype\./, (a, name, thisv) => ANOTHER.test(name.slice(16)) && !a.makesArrays(thisv) ? OBJECT : null ],
  [ /^\w+Array\.(of|from)$/, (a, name, thisv) => { const x = name.slice(0, name.indexOf('.')); return isHost(x) && !thisv.f && thisv.o.every(o => o.native === x) ? objOf(a.host(x)) : null; } ],
  [ /^DataView\.prototype\.getBig(Int|Uint)64$/, (a, name) => V.ELEMENTS[name.slice(22) + 'Array']?.av ],
  [ /^BigInt\.as(Int|Uint)N$/, (a, name, thisv, [ bits = UNDEF, x = UNDEF ]) => wrapped(name === 'BigInt.asIntN', bits, x) ],
  [ /^Promise\.resolve$/, () => OBJECT ], // promises are given back
  [ /^Promise\.prototype\.(then|catch|finally)$/, (a, name, thisv) => a.customizes(thisv, 'species') || !name.endsWith('then') && ownThen(a, thisv) ? ANY : null ],
  [ /^\w+Array\.prototype\.(subarray|slice|map|filter|with|toReversed|toSorted)$/, (a, name, thisv, args) => {
    if (/(subarray|slice|map|filter)$/.test(name) && thisv.o.some(o => { const k = a.lookup(o, 'constructor'); return !V.isStatic(k) || k.o[0]?.native !== o.type; })) return ANY;
    const kinds = V.buffers(V.withFlags(thisv, O)); return kinds && a.sized(kinds.reduce((r, x) => join(r, objOf(a.host(x))), BOT), /filter$/.test(name) ? 0 : /(subarray|slice)$/.test(name) ? partOf(thisv, args) : thisv.least); } ],
  // these are in runtime/
  [ /^console\.(table|profile|profileEnd|timeStamp)$/, () => UNDEF ]
];
const moved = (a, name, thisv) => {
  if (name.startsWith('Array.prototype.') && MUTATING.has(name.slice(16))) for (const x of thisv.o) if (x.kind === 'array') {
    a.mix(x);
    if (!a.frozen) {
      if (!name.endsWith('.push')) x.rewritten = true;
      if (/(push|unshift|splice)$/.test(name)) x.grows = true;
      if (/\.(pop|shift|splice)$/.test(name)) a.shortens(x);
    }
  }
};
// what maps and sets hold is known when general code calls their methods, null when it can be anything's
const holding = (a, c, i, name, t, args) => {
  const m = /^((?:Weak)?(?:Map|Set))\.prototype\.(\w+)$/.exec(name);
  if (!m || !heap[name] || t.f & O) return null;
  const its = t.o.filter(x => x.kind === 'host' && x.type === m[1]);
  if (t.o.some(x => its.includes(x) ? !x.held : x.kind !== 'host' && !known(x))) return null;
  // without the function they call
  const lacks = args.length < (m[2] === 'forEach' ? 1 : m[2] === 'getOrInsertComputed' ? 2 : 0);
  if (t.f || its.length < t.o.length || lacks) a.throws('TypeError');
  return its.length && !lacks ? heap[name](a, c, i, V.withFlags(t, 0, its), args, false) : BOT;
};
// objects can get another prototype by setting __proto__, or from who has its setter
const reparents = (a, name, args) => {
  const set = name === 'Reflect.set', k = set || /^\w+\.getOwnPropertyDescriptor$/.test(name) ? args[1] : name === 'Object.prototype.__lookupSetter__' ? args[0] : name === 'Object.getOwnPropertyDescriptors' ? V.STRING : null;
  if (!k || !args.length || !(k.f & ~V.SYM || k.o.length) || !V.canBe(V.keyFacts(k), '__proto__')) return;
  if (set) for (const x of (args[3] ?? args[0]).o) a.moved(x);
  if (set ? (args[3] ?? args[0]).f & O : k === args[0] || args[0].f & O || args[0].o.includes(a.ObjectPrototype)) a.write(a.strays, V.ANY);
};
// the language does more with symbols than comparing them, and what it makes itself goes over things
const shown = (a, thisv, args) => {
  for (const v of [ thisv, ...args ]) {
    if (a.secrets !== null && v?.sym) a.secrets.reveal(v.sym);
    if (v) for (const x of v.o) if (x.iter !== null) a.withdraw(x.iter);
  }
};
const ROOMY = { __proto__: null, Map: 1, Set: 1, WeakMap: 1, WeakSet: 1 };
const LENGTHS = /\.prototype\.(push|unshift|\w*[iI]ndex(Of)?|search)$/;
// these ignore their receiver
const STATIC = /^(Object|Reflect|JSON|Math|Number|String|Symbol)\.\w+$/;
export const generalCall = (a, c, i, name, thisv, args, isNew) => {
  moved(a, name, thisv);
  if (name !== 'Function.prototype.call') shown(a, thisv, args);
  // classes extending these make their own
  if (!isNew && /^(\w*Array\.(from|of)|Promise\.\w+)$/.test(name) && thisv.o.some(x => x.kind === 'func')) { a.callUnknown([ thisv, ...args ]); return OBJECT; }
  if (!isNew && name === 'Function.prototype.call') return a.callBack(thisv, args[0] ?? UNDEF, args.slice(1));
  if (!isNew) reparents(a, name, args);
  const proxy = isNew && name === 'Proxy' ? proxied(a, args) : null;
  if (proxy) return proxy;
  if (/^Proxy(\.|$)/.test(name)) a.secrets?.openProxies();
  // what isn't an ordinary object can get any prototype this way
  if (name === 'Reflect.construct' && args.length > 2 && (args[0].f & O || args[0].o.some(x => x.kind !== 'func' || x.fn.kind === 'derived'))) a.strayed = true;
  const known = !isNew && name === 'Function.prototype.apply' ? a.applyBack(c, i, thisv, args[0] ?? UNDEF, args[1] ?? UNDEF) : !isNew && name === 'Reflect.apply' && args.length > 2 ? a.applyBack(c, i, ...args) :
    !isNew || name === 'RegExp' || name === 'Array' || name === 'Object' || name === 'Promise' || name in V.ELEMENTS || ERRORS.includes(name) ? (isNew ? null : holding(a, c, i, name, thisv, args)) ?? effects(a, c, i, name, thisv, args, isNew) : null;
  if (known) return known;
  const given = STATIC.test(name) ? args : [ thisv, ...args ];
  // the first argument of setPrototypeOf isn't only looked at
  const sets = /^(Object|Reflect)\.setPrototypeOf$/.test(name);
  a.callUnknown(!isNew && (sets || LOOKS.test(name)) ? given.map((v, k) => sets && !k ? v : a.lend(v, sets || name === 'Object.create')) : given);
  if (/^Proxy(\.revocable)?$/.test(name)) a.answersAll();
  if (/^(Object\.(defineProperty|fromEntries)|Reflect\.(defineProperty|set)|Proxy)$/.test(name)) a.renamed(args.length > 1 && name !== 'Proxy' ? args[1] : STRING, args[2] ?? ANY);
  if (name === 'Reflect.deleteProperty' && args.length > 1) { const k = args[1].sym ? V.symbolName(args[1].sym) : constOf(args[1])?.v; for (const x of args[0].o) a.removes(x, k == null ? null : String(k)); if (args[0].f & O && k != null) a.overlay(String(k), UNDEF); }
  if (/^(Object\.definePropert(y|ies)|Reflect\.(define|delete)Property)$/.test(name) && args.length) a.renamesFn(args[0], name.endsWith('ies') ? null : args[1]);
  const half = /^Object\.prototype\.__define[GS]etter__$/.test(name);
  if (half) a.strew(args[0] ?? V.STRING, V.ANY);
  if ((half || /^(Object\.(defineProperty|defineProperties|assign)|Reflect\.(defineProperty|set))$/.test(name)) && args.length > 1) {
    const [ to, at ] = half ? [ thisv, args[0] ] : [ name === 'Reflect.set' && args[3] || args[0], args[1] ], own = to.o.filter(x => x.realm), k = /ies$|assign$/.test(name) ? null : at.sym ? { v: V.symbolName(at.sym) } : constOf(at);
    const unknown = to.f & O || to.o.some(x => x.kind !== 'object' && !x.realm);
    if (at.sym) a.defines(V.symbolName(at.sym));
    if (unknown) {
      if (typeof k?.v === 'string') a.writeName(k.v, V.ANY); else a.strew(k ? at : V.ANY, V.ANY);
      if (!/assign$|set$/.test(name) || args.length > 3) a.overlay(typeof k?.v === 'string' ? k.v : null, V.ANY);
    }
    if (typeof k?.v === 'string' || typeof k?.v === 'number') {
      const d = args[2], live = half || d && (d.f & O || d.o.some(c => c.fields.has('get') || c.fields.has('set')));
      for (const x of own) {
        const f = a.field(x, String(k.v));
        if (live) { a.accessor(f); a.write(f.getter, V.ANY); a.write(f.setter, V.ANY); }
        a.writeField(f, V.ANY);
      }
    } else for (const x of own) a.nameAny(x, V.ANY);
  }
  if (isNew) return isHost(name) ? objOf(a.host(name)) : OBJECT;
  if (args.length && name.startsWith('String.') && CUSTOM[name.slice(17)] && a.customizes(args[0], CUSTOM[name.slice(17)])) return ANY;
  const result = resultOf(a, name), r = RETURNS.find(x => x[0].test(name))?.[1](a, name, thisv, args) ?? (result ? gives(a, i, result, thisv, args) : ANY);
  // of what is in memory
  const fits = LENGTHS.test(name) && r.f & I && (name.startsWith('String') || !(thisv.f & (O | S)) && thisv.o.every(x => x.kind === 'array' || x.kind === 'host'));
  return fits ? new AV(r.f, Math.max(r.lo, -1), Math.min(r.hi, a.read(a.lengths).hi), r.s, r.o) : r;
};

// converted before the call, null when the runtime would do more
export const turns = (name, k, thisv, args) => !early(name, k, thisv, args) ? null : k === (name === 'Object.hasOwn' ? 1 : 0) && KEYS.test(name) ? 'string' : heap[name] || pure[name] ? hintOf(name, k) : null;
// not when something converted earlier can throw
const early = (name, k, thisv, args) => {
  if (args.slice(0, k).some(x => x.f & (O | SYM | BIG)) || k && name === 'String.fromCodePoint' || name.startsWith('Date.prototype.')) return false; // the time is read first
  if (name === 'Object.hasOwn' && k > 0 && args[0].f & V.NIL) return false; // refused before that
  if (name.startsWith('String.prototype.')) return !thisv.o.length && !(thisv.f & ~S);
  if (name.startsWith('Number.prototype.')) return !thisv.o.length && !(thisv.f & ~(NUM | NZ));
  if (name.startsWith('Array.prototype.')) return !thisv.f && thisv.o.every(x => x.kind === 'array') && !(k > 0 && /(indexOf|lastIndexOf|includes)$/.test(name));
  return true;
};
const turned = (a, c, i, name, thisv, args) => args.map((x, k) => {
  const typed = x.o.filter(V.isTyped), hint = typed.length && turns(name, k, thisv, args);
  if (!hint || refuses(a, name, k, x)) return x;
  if (a.now && !a.frozen) for (const o of typed) (o.askers ??= new Set()).add(a.now);
  return typed.reduce((r, o) => join(r, a.toPrim(c, i, o, hint)), V.withFlags(x, -1, x.o.filter(o => !V.isTyped(o))));
});
// what a value inherits from
export const above = (a, v) => {
  let r = BOT;
  if (v.f & (U | N)) a.throws('TypeError');
  for (const p of a.primitiveProto(v.f)) r = join(r, objOf(p, p.single));
  const other = () => join(V.withFlags(ANY, O | N, []), a.read(a.parents));
  if (v.f & O) { a.unknown(); r = join(r, other()); }
  for (const x of v.o) {
    a.asking(x);
    // iterators don't say what they inherit from
    const l = !x.proto && x.kind !== 'object' || x.fn?.async || x.fn?.generator || x.single?.under || a.mayMove(x) || a.mayStray(x) ? null : a.protosOf(x);
    if (!l) { if (V.isTyped(x)) a.expose(x); r = join(r, other()); continue; }
    for (const p of l) r = join(r, objOf(p, p.single));
    if (x.protoSlot ? a.read(x.protoSlot).f & N : !l.length) r = join(r, NULL);
  }
  return r;
};
export const nativeCall = (a, c, i, name, thisv, args, isNew) => {
  moved(a, name, thisv);
  // the second is only for the room a map or set gets
  shown(a, thisv, isNew && name in ROOMY ? args.slice(0, 1) : args);
  // once general it stays so
  const node = a.now, general = () => generalCall(a, c, i, name, thisv, isNew ? args : turned(a, c, i, name, thisv, args), isNew);
  if (node && !a.frozen) if (PRINTS.test(name)) node.prints = args; else if (SIGNS.has(name)) node.signs = true;
  if (node?.general) return general();
  const parts = !!node && !isNew && name in ASKS && args.length > ASKS[name], apart = () => {
    const can = y => V.isTyped(y) && (name === 'Object.prototype.toString' || y.kind === 'object' || y.kind === 'array' && KEYS.test(name));
    const [ typed, rest ] = [ true, false ].map(t => asked(name, thisv, args, x => V.withFlags(x, t ? 0 : -1, x.o.filter(y => can(y) === t))));
    const r = V.isBot(typed.x) ? BOT : modelled(a, c, i, name, typed.thisv, typed.args, false);
    if (V.isBot(rest.x)) return r;
    // one sort of list for both
    for (const x of r.o) { a.expose(x); if (name === 'Object.entries') for (const y of a.read(x.elem).o) a.expose(y); }
    return join(r, generalCall(a, c, i, name, rest.thisv, turned(a, c, i, name, rest.thisv, rest.args), false));
  };
  try {
    if (!node?.apart || !parts) {
      const r = modelled(a, c, i, name, thisv, args, isNew);
      if (!MAKES.test(name)) return r;
      const makes = r.o[0]?.finds ? a.read(r.o[0].gives).o : r.o;
      if (node) node.makes = makes;
      return makes.some(x => x.loose && !x.realm) ? bail() : r;
    }
  } catch (e) {
    if (e !== GENERAL) throw e;
    if (parts) { node.apart = true; a.push(node); }
  }
  // each time one of them can have lost its layout
  if (parts) for (let left = -1, now; ; left = now) try { return apart(); } catch (e) {
    if (e !== GENERAL) throw e;
    now = asked(name, thisv, args, x => x).x.o.filter(V.isTyped).length;
    if (now === left) break;
  }
  if (node && !node.general) { node.general = true; a.push(node); }
  return general();
};
// these ask one object something, an argument or this (-1): those with a layout and others are asked apart from each other
export const ASKS = { __proto__: null, 'Object.keys': 0, 'Object.values': 0, 'Object.entries': 0, 'Object.getOwnPropertyNames': 0, 'Object.hasOwn': 0, 'Object.prototype.hasOwnProperty': -1, 'Object.prototype.toString': -1 };
export const asked = (name, thisv, args, of) => {
  const k = ASKS[name], x = of(k < 0 ? thisv : args[k]);
  return k < 0 ? { x, thisv: x, args } : { x, thisv, args: [ ...args.slice(0, k), x, ...args.slice(k + 1) ] };
};
const UNTYPED = new Set([ 'unshift', 'reverse', 'concat', 'sort', 'indexOf' ].map(x => 'Array.prototype.' + x));
const loose = x => (x.f & (O | BIG | SYM)) !== 0 || x.o.some(c => c.loose && !c.realm);
const READS = new Set([ 'Array.prototype.join', 'Array.prototype.toString', 'Array.isArray', 'Boolean', 'Object.prototype.valueOf', 'Object.prototype.toString', 'Function.prototype.toString' ]);
const MAKES = /^((Weak)?(Map|Set)|__Porffor_AsyncLocalStorage|Array|Object(\.create)?|Array\.prototype\.slice|String\.prototype\.(split|match(All)?)|RegExp\.prototype\.exec)$/;
const STORES = /^((Weak)?(Map|Set)\.prototype\.\w+|__Porffor_AsyncLocalStorage\.prototype\.\w+|Array|Boolean|Array\.isArray|Array\.prototype\.(push|unshift))$/;
// printing gets copies of typed objects
export const PRINTS = /^console\.(log|error|warn|info|debug)$/;
// tell the zeros apart
const SIGNS = new Set([ 'Math.pow', 'Math.atan2', 'Math.sign', 'Object.is' ]);
const REPLACES = /^String\.prototype\.replace(All)?$/;
const KEYS = /^Object\.(hasOwn|prototype\.(hasOwnProperty|propertyIsEnumerable))$/;
// objects with a layout are written from it (emit/json.js), only others can run something
const stringify = (a, c, i, v = UNDEF, by = UNDEF, space = UNDEF) => {
  if (a.now && !a.frozen) a.now.json = v;
  if ((by.f | space.f) & O || by.o.length || space.o.length || v.f & ARGS || a.above.length) bail();
  return written(a, c, i, v, null);
};
export const callable = x => x.kind === 'func' || x.kind === 'native' || !!x.bound;
const calls = t => (t.f & O) !== 0 || t.o.some(callable);
// functions have no text unless something gave them a toJSON
export const silent = (a, x) => callable(x) && !x.leaked && !calls(a.lookup(x, 'toJSON'));
// what giving the text of v does. by: the replacer general code calls, null when typed code goes over v
export const written = (a, c, i, v, by) => {
  let all = v, on = BOT, big = false;
  const seen = new Map(), named = f => !V.isPrivate(f.name) && !V.isSymbolName(f.name);
  // whether it can have no text
  const look = v => {
    if (v.f & ARGS) bail();
    // the replacer gets what is in there as well
    if (v.f & O && by) { v = join(v, ANY); on = join(on, OBJECT); }
    if (v.f & (O | BIG)) a.unknown();
    let none = (v.f & (U | SYM | O | BIG)) !== 0;
    all = join(all, v);
    if (v.f & BIG && !big) { big = true; for (const p of a.primitiveProto(BIG)) none = asked(BIGINT, a.lookup(p, 'toJSON')) || none; }
    for (const y of v.o) {
      if (!seen.has(y)) { seen.set(y, true); seen.set(y, one(y)); }
      none = seen.get(y) || none;
    }
    return none;
  };
  const made = v => { for (const y of v.o) if (y.kind !== 'host') a.open(y); return look(v); };
  const asked = (x, t) => {
    const able = t.f & O ? t : V.withFlags(t, 0, t.o.filter(callable));
    return !V.isBot(able) && made(a.callBack(able, x, [ STRING ]));
  };
  const members = y => {
    on = join(on, objOf(y, y.single));
    a.ownFields(y);
    for (const f of [ ...y.fields.values() ]) if (f.exists && named(f)) made(f.accessor ? a.lookup(y, f.name, c, i) : a.read(f));
    for (const s of [ y.elem, y.extra ]) if (s) made(a.read(s));
  };
  // when what a date or something wrapped is turned into is what the language makes of it
  const plainly = y => [ 'toJSON', 'toISOString', 'valueOf', 'toString' ].every(k => {
    const t = a.lookup(y, k);
    return !(t.f & O) && t.o.every(x => !callable(x) || x.kind === 'native' && (/^to(JSON|ISO)/.test(k) ? x.native === 'Date.prototype.' + k : !x.some));
  });
  const one = y => {
    if (y.realm && !silent(a, y) && (!by || !callable(y))) {
      if (by || callable(y) || y.leaked || !plainly(y)) bail();
      look(a.anyProp(y, null, true));
      return false;
    }
    if (!y.realm && a.now && !a.frozen) for (const k of [ 'enumerated', 'askers' ]) (y[k] ??= new Set()).add(a.now);
    if (callable(y)) {
      if (silent(a, y)) return true;
      if (y.kind === 'func') a.open(y); else if (!y.realm) a.loosen(y);
      asked(objOf(y, y.single), a.lookup(y, 'toJSON', c, i));
      return true;
    }
    if (y.kind === 'host') {
      if (y.leaked || !plainly(y)) a.loosen(y);
        else {
          members(y);
          if (by && y.type === 'Date') made(join(STRING, NULL));
          if (by && /Array$/.test(y.type)) made(V.ELEMENTS[y.type]?.av ?? BIGINT);
          return false;
        }
    } else if (V.isTyped(y) && !by) {
      const t = a.lookup(y, 'toJSON');
      if (V.isBot(t)) return false;
      a.ownFields(y);
      const shown = [ ...y.fields.values() ].filter(f => f.exists && f.e && named(f));
      // what an absent one gives is in its place
      const inherits = f => f.absent && (a.protosOf(y) ?? []).some(p => { const d = a.find(y, p, f.name); return (d.f & ~U) !== 0 || !d.o.every(callable); });
      if (t.f !== U || t.o.length || y.accessors || y.extra && !V.isBot(a.read(y.extra)) || y.kind === 'regexp' && shown.some(f => f.name !== 'lastIndex') || shown.some(inherits)) a.open(y);
        else {
          if (y.kind === 'object') for (const f of shown) look(a.read(f));
          if (y.elem) look(a.read(y.elem));
          return false;
        }
    }
    a.open(y);
    if (y.leaked || y.anyAccess) {
      a.loosen(y);
      look(ANY);
      return true;
    }
    members(y);
    if (y.kind === 'array') made(UNDEF); // gaps
    return asked(objOf(y, y.single), a.lookup(y, 'toJSON', c, i));
  };
  let none = by ? made(v) : look(v);
  if (by && (by.o.length || by.f & O)) {
    const top = a.siteCls('object', i.x.node, a.realm.ObjectPrototype, 'json');
    a.expose(top);
    on = join(on, objOf(top));
    // it is asked about what it gave as well
    for (let was = null; was !== all;) {
      was = all;
      a.writeField(a.field(top, ''), all, true);
      none = made(a.callBack(by, on, [ STRING, all ])) || none;
      if (join(was, all) === was) break;
    }
  }
  if (v.o.length || v.f & (O | BIG)) a.throws('TypeError');
  return none ? join(STRING, UNDEF) : STRING;
};
const modelled = (a, c, i, name, thisv, args, isNew) => {
  if (PRINTS.test(name)) {
    const seen = new Set(), look = v => {
      for (const y of v.o) if (!y.realm && !seen.has(y)) {
        seen.add(y);
        if (!V.isTyped(y)) { a.open(y); continue; }
        if (y.match) { y.asked = y.input = y.grouped = true; look(a.read(y.groups)); }
        if (y.accessors) { a.loosen(y); continue; }
        if (a.now && !a.frozen) (y.enumerated ??= new Set()).add(a.now);
        if (y.ctor || y.heir) for (let p = y.proto; p && !p.realm; p = y.heir && p.proto) {
          // its name is printed
          const { o } = a.read(a.field(p, 'constructor'));
          if (y.ctor && o.some(x => x.fn && !V.isBot(a.read(a.field(x, 'name'))))) a.link(y, p);
        }
        a.ownFields(y);
        for (const f of y.fields.values()) look(a.read(f));
        for (const s of [ y.elem, y.extra ]) if (s) look(a.read(s));
      }
    };
    args.forEach(look);
    return UNDEF;
  }
  if (name === 'JSON.stringify' && !isNew) return stringify(a, c, i, ...args);
  if (name === 'Object.assign' && !isNew) return args.some(V.isBot) ? BOT : assign(a, c, i, args);
  if (/^(Object|Reflect)\.getPrototypeOf$/.test(name) && !isNew && args.length && (name[0] === 'O' || !(args[0].f & ~O))) {
    if (V.isBot(args[0])) return BOT;
    if (a.now && !a.frozen) a.now.above = args[0].o;
    return above(a, args[0]);
  }
  if (bigs[name] && !isNew) return args.some(V.isBot) ? BOT : folded(a, name, thisv, args) ?? bigs[name](thisv, args) ?? bail();
  // these read or set the time and nothing else
  const dates = name.startsWith('Date.prototype.');
  if ((dates ? !isDate(thisv) : loose(thisv)) || !heap[name] && !pure[name]) bail('native ' + name);
  if (isNew && /^(Number|String|Boolean)$/.test(name)) bail('new ' + name);
  if ((thisv.o.length || thisv.f & V.NIL) && name.startsWith('String.prototype.')) bail();
  if (args.length && CUSTOM[name.slice(17)] && name.startsWith('String.') && a.customizes(args[0], CUSTOM[name.slice(17)])) bail();
  if (REPLACES.test(name) && args[0]?.o.some(o => o.kind === 'regexp' && hasNames(regexOf(o).source))) { const k = constOf(args[1] ?? UNDEF); if (!k || String(k.v).includes('$')) bail(); }
  if (args.length && refuses(a, name, 0, args[0])) bail();
  // it refuses one before it converts the next
  if (name === 'String.fromCodePoint' && args.slice(1).some(x => x.f & ~(NUM | NZ) || x.o.length)) bail();
  if (args.some((x, k) => x.o.length && hintOf(name, k) && !early(name, k, thisv, args))) bail();
  if (name.startsWith('Array.prototype.') && (thisv.f & ~V.NIL || !thisv.o.length || thisv.o.some(x => x.kind !== 'array'))) bail();
  if (!STORES.test(name)) args = args.map((x, k) => {
    if (!loose(x) || V.onlyBig(x) && (name === 'String' || name === 'Number') || isNew && name === 'Date' && args.length === 1 && isDate(x)) return x;
    const hint = hintOf(name, k);
    if (!hint || KEYS.test(name) && (x.f & (O | SYM) || x.o.some(y => !V.isTyped(y) && a.primOf(y).f & SYM))) bail();
    converts(a, V.withFlags(x, -1, x.o.filter(y => !V.isTyped(y))));
    a.unknown();
    return join(hint === 'string' ? STRING : NUMBER, V.withFlags(x, 0, x.o.filter(V.isTyped)));
  });
  if (a.now && !a.frozen) for (const x of [ thisv, ...args ]) for (const o of x.o) if (!o.realm) (o.askers ??= new Set()).add(a.now);
  args = args.map((x, k) => {
    const hint = x.o.length && hintOf(name, k);
    if (!hint) return x;
    let r = V.withFlags(x, -1, []);
    for (const o of x.o) r = join(r, a.toPrim(c, i, o, hint));
    return r;
  });
  if (args.some(V.isBot)) return BOT;
  if (REPLACES.test(name) && args[1]?.o.length || name.startsWith('Array.prototype.') && thisv.o.some(x => x.loose)) bail('replace with a function');
  if (name === 'RegExp') bail('RegExp at runtime');
  if (thisv.o.length && UNTYPED.has(name)) bail();
  const f = heap[name];
  if (f) return f(a, c, i, thisv, args, isNew);
  const p = pure[name];
  // constant arguments are folded
  if (!READS.has(name) && (thisv.o.some(V.isTyped) || args.some(x => x.o.some(V.isTyped)))) bail();
  return (isNew || /^(Object|Array|console|Error|RegExp)/.test(name) ? null : folded(a, name, thisv, args)) ?? p(a, c, i, thisv, args, isNew);
};
const folded = (a, name, thisv, args) => {
  const impl = a.realm.natives[name], k = args.map(constOf), kt = V.isBot(thisv) ? null : constOf(thisv);
  if (impl && kt && k.every(x => x)) try {
    const v = impl(a.it, kt.v, k.map(x => x.v), undefined);
    if (v === null || typeof v !== 'object') return constAV(v);
  } catch { /* left to runtime */ }
  return null;
};
