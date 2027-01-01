// what builtins done by the runtime give and do with general objects, others can do anything
import { hasNames } from '../emit/regex.js';
import { NUMBERS, Slot, known, listable } from './index.js';
import { above, callable, elementsOf, written, GENERAL } from './natives.js';
import { ERRORS } from '../library/names.js';
import { ANOTHER, CALLING, MUTATING } from '../library/names.js';
import { takes } from '../library/index.js';
import * as V from './value.js';
import { ARGS, isBot, isPrivate, isTyped, OBJECT, symbolName, constAV, SYMBOL, AV, BOT, U, S, I, NAN, O, TDZ, NIL, N, ANY, UNDEF, NULL, STRING, NUMBER, BOOLEAN, LENGTH, join, objOf, constOf, int, withFlags } from './value.js';

const MAYBE_STRING = join(STRING, UNDEF), INDEX = int(-1, 2 ** 30);
export const expose = (a, ...list) => { for (const v of list) if (v) for (const x of v.o) if (!x.realm) a.expose(x); };
const all = (v, kind) => !(v.f & ~NIL) && v.o.length > 0 && v.o.every(x => known(x) && x.kind === kind);

export const list = (a, i, e, name = 'made') => {
  const c = a.siteCls('array', i.x.node, a.realm.ArrayPrototype, name);
  a.expose(c);
  a.write(c.elem, e);
  return objOf(c);
};
export const arr = (a, i, depth = 0) => { const c = a.siteCls('array', i.x.node, a.realm.ArrayPrototype, 'made' + (depth || '')); a.loosen(c); return objOf(c); };
// methods of lists take anything, and go by its length and numbers
const lists = (x, key) => known(x) || x.realm && x.kind === 'native' && !MUTATING.has(key);
const INDEXES = V.textOf(V.DIGITS);
const asksLength = (a, x) => converts(a, a.lookup(x, 'length'));
const numbered = (a, x) => {
  if (x.kind === 'array') return a.read(x.elem);
  asksLength(a, x);
  return a.anyProp(x, INDEXES);
};
const elements = (a, v) => v.o.reduce((r, x) => join(r, numbered(a, x)), a.gapOf());
// what isn't an array gets these, moves: what it has changes its place or goes
export const rearranged = (a, c, i, x, given, moves = true) => {
  if (moves) given = join(given, numbered(a, x)); else asksLength(a, x);
  if (!isBot(given)) a.setAny(x, given, LENGTH);
  a.setProp(c, i, objOf(x), 'length', NUMBER); // more than arrays can have
  if (!moves) return;
  a.removed(x, NUMBERS);
  for (const y of x.digits ?? []) if (y.exists) a.maybeGone(y);
};
// lists in there become what they hold, what is only known to be an object can be one
const spread = (a, v) => {
  if (v.f & O) { a.unknown(); return ANY; }
  return v.o.reduce((r, x) => {
    if (x.kind !== 'array') return join(r, objOf(x));
    a.expose(x);
    return join(r, a.read(x.elem));
  }, withFlags(v, -1, []));
};
export const pairs = (a, node, key, value) => {
  const c = a.arrayAt(node, 'entry');
  a.expose(c);
  c.elem.of = c;
  if (!c.changed) c.at ??= [ 'key', 'value' ].map(x => { const s = new Slot(x); s.part = c.elem; return s; });
  a.write(c.elem, join(key, value), true);
  if (c.at) { a.write(c.at[0], key); a.write(c.at[1], value); }
  return objOf(c);
};
// whether expressions have a flag, null when only some have it or it isn't known
const flagged = (a, v, flag) => {
  let r = v.f ? v.f & O ? null : false : undefined;
  for (const x of v.o) {
    const { flags } = x.single ?? x, has = x.kind === 'regexp' && typeof flags === 'string' ? flags.includes(flag) : null;
    a.asking(x);
    r = r === undefined || r === has ? has : null;
  }
  return r ?? null;
};
// those of an expression made at runtime, null when they aren't always the same
const withFlagsOf = (a, x, [ from = UNDEF, v = UNDEF ]) => {
  if (V.isBot(v) || x.flags === null) return;
  const k = constOf(v), flags = !k || k.v === undefined && (from.f & O || from.o.length) ? null : String(k.v ?? '');
  if (x.flags === flags) return;
  x.flags = x.flags === undefined ? flags : null;
  for (const n of x.askers ?? []) a.push(n);
};
// some: with g it is a list of all matches, which has nothing else
export const matched = (a, i, by, some = false) => {
  const r = list(a, i, MAYBE_STRING, 'match'), [ c ] = r.o, groups = a.siteCls('object', i.x.node, a.realm.ObjectPrototype, 'groups');
  c.match = true;
  groups.proto = null;
  a.expose(groups);
  a.setAny(groups, MAYBE_STRING, STRING);
  for (const [ k, v ] of [ [ 'index', LENGTH ], [ 'input', STRING ], [ 'groups', join(objOf(groups), UNDEF) ], [ 'indices', by && flagged(a, by, 'd') === false ? UNDEF : ANY ] ]) {
    a.writeField(a.field(c, k), v, true);
    if (some) a.lacks(a.field(c, k));
  }
  return join(r, NULL);
};
export const moves = (a, x) => { a.expose(x); if (x.single?.source === undefined || /[gy]/.test(x.single.flags)) a.writeField(a.field(x, 'lastIndex'), LENGTH); };
export const iterator = (a, i, e) => {
  const x = a.keyed(`iterator ${i.x.node._site ??= a.site()}${a.within()}`, () => a.newCls('host', null, 'iterator'));
  x.type = 'iterator';
  x.alloc = true;
  a.write(x.gives ??= new Slot('iterator'), e);
  return objOf(x);
};
export const taken = (name, args) => args.length > takes(name) ? args.slice(0, takes(name)) : args;
// what these do with one more argument they do with any number
const ALIKE = { __proto__: null, 'Array.prototype.concat': 1, 'Array.prototype.splice': 3, 'Array.prototype.toSpliced': 3 };
// all that can be given when any number of e follow, null when that isn't known
export const given = (name, lead, e) => {
  const most = name in ALIKE ? Math.max(ALIKE[name], lead.length + 1) : takes(name);
  if (most === Infinity) return null;
  const r = [ taken(name, lead) ];
  while (!isBot(e) && r.at(-1).length < most) r.push([ ...r.at(-1), e ]);
  // these throw without a function, after asking for the same
  if (!lead.length && r.length > 1 && CALLING.has(name.slice(16))) r.shift();
  return r;
};

// nothing of the program runs when it becomes a primitive
export const quiet = (a, x, seen = new Set(), good = null) => {
  if (x.realm || seen.has(x) || good?.has(x)) return true;
  seen.add(x);
  if (x.leaked) return true; // nothing new sees it
  if (!known(x) && !(x.kind === 'host' && (x.held || x.value || x.bound)) || a.has(x, a.TO_PRIMITIVE) || a.gotten(x, a.TAG)) return false;
  for (const m of [ 'toString', 'valueOf' ]) { if (a.gotten(x, m)) return false; const f = a.lookup(x, m); if (f.f & O || f.o.some(y => y.kind === 'func' || y.bound)) return false; }
  // errors are made text from what these give
  if (a.lookup(x, 'toString').o.some(y => y.native === 'Error.prototype.toString')) for (const k of [ 'name', 'message' ]) if (a.gotten(x, k) || a.lookup(x, k).o.some(y => !quiet(a, y, seen, good))) return false;
  return x.kind !== 'array' || a.read(x.elem).o.every(y => quiet(a, y, seen, good));
};
// its own methods making it a primitive run, false when there is more to it
const runs = (a, x, seen, good) => {
  a.expose(x);
  if (!known(x)) return false;
  if (a.gotten(x, a.TAG)) a.lookup(x, a.TAG);
  const all = [ 'toString', 'valueOf', a.TO_PRIMITIVE ].map(m => m !== a.TO_PRIMITIVE || a.has(x, m) ? a.lookup(x, m) : UNDEF);
  if (all.some(f => f.f & O)) return false;
  all.forEach((f, k) => a.callBack(withFlags(f, 0, f.o.filter(y => y.kind === 'func' || y.bound)), objOf(x), k > 1 ? [ STRING ] : []));
  // errors are made text from what these give
  if (all[0].o.some(y => y.native === 'Error.prototype.toString')) for (const k of [ 'name', 'message' ]) converts(a, a.lookup(x, k), seen, good);
  return true;
};
// it becomes the text all objects have, whatever else is in it
const bland = (a, x) => {
  if (!isTyped(x) || x.kind !== 'object' || a.has(x, a.TO_PRIMITIVE) || a.gotten(x, a.TAG)) return false;
  const tag = a.lookup(x, a.TAG);
  if (tag.f & ~U || tag.o.length) return false;
  for (const m of [ 'toString', 'valueOf' ]) { const f = a.lookup(x, m); if (a.gotten(x, m) || f.f || f.o.length !== 1 || f.o[0].native !== 'Object.prototype.' + m) return false; }
  return a.bland = true;
};
// good: ones already found to. inside: what is in a list, only its text matters
export const converts = (a, v, seen = new Set(), good = new Set(), inside = false) => {
  if (v.o.length || v.f & O) a.unknown();
  for (const y of v.o) if (!y.realm && !seen.has(y) && !(inside && bland(a, y))) {
    seen.add(y);
    const all = new Set();
    if (quiet(a, y, all, good)) for (const x of all) good.add(x);
    else if (!runs(a, y, seen, good)) { a.loosen(y); continue; }
    a.expose(y);
    if (y.kind === 'array' && known(y)) converts(a, a.read(y.elem), seen, good, true);
  }
};
export const plain = (a, args, but = -1) => args.forEach((x, k) => {
  if (k === but) return;
  for (const y of x.o) if (y.kind === 'regexp' && known(y) && quiet(a, y)) moves(a, y); else converts(a, objOf(y));
});
const text = r => (a, c, i, t, args) => { plain(a, args); return r; }, texts = make => (a, c, i, t, args) => { plain(a, args); return make(a, i); };
export const replace = (a, c, i, t, args) => {
  const f = args[1], calls = f?.o.some(x => x.kind === 'func');
  plain(a, args, calls ? 1 : -1);
  const named = args[0].f & O || args[0].o.some(x => x.kind !== 'regexp' || hasNames((x.single ?? x).source ?? '(?<'));
  if (calls) { converts(a, a.callBack(withFlags(f, 0), UNDEF, Array(12).fill(join(join(MAYBE_STRING, LENGTH), f.f & O ? ANY : named ? OBJECT : BOT)))); a.unknown(); }
  return STRING;
};
const TEXT = {
  __proto__: null,
  charAt: text(STRING), charCodeAt: text(new AV(I | NAN, 0, 65535)), codePointAt: text(join(UNDEF, int(0, 0x10ffff))), substring: text(STRING), substr: text(STRING),
  trim: text(STRING), trimStart: text(STRING), trimEnd: text(STRING), toLowerCase: text(STRING), toUpperCase: text(STRING), toLocaleLowerCase: text(STRING), toLocaleUpperCase: text(STRING),
  padStart: text(STRING), padEnd: text(STRING), repeat: text(STRING), normalize: text(STRING), localeCompare: text(INDEX), startsWith: text(BOOLEAN), endsWith: text(BOOLEAN),
  split: texts((a, i) => list(a, i, MAYBE_STRING)), search: text(INDEX), match: (a, c, i, t, [ by = UNDEF, ...more ]) => { plain(a, [ by, ...more ]); const all = flagged(a, by, 'g'); return all ? join(list(a, i, STRING), NULL) : matched(a, i, by, all === null); }, matchAll: texts((a, i) => { const m = matched(a, i, null); return iterator(a, i, withFlags(m, 0)); }), replace, replaceAll: replace
};
const compared = r => (a, c, i, t, args) => {
  if (t.f || t.o.some(x => x.kind !== 'array' && !lists(x))) plain(a, args); else { elements(a, t); expose(a, args[0]); plain(a, args.slice(1)); }
  return r;
};
const LOOKS = { __proto__: null, indexOf: compared(INDEX), lastIndexOf: compared(INDEX), includes: compared(BOOLEAN) };
const REGEX = {
  __proto__: null,
  test: (a, c, i, t, args) => { plain(a, args); for (const x of t.o) moves(a, x); return BOOLEAN; },
  exec: (a, c, i, t, args) => { plain(a, args); for (const x of t.o) moves(a, x); return matched(a, i, t); }
};

const calls = (a, f, t, args) => a.callBack(f, t ?? UNDEF, args);
// others can say they have any number
const places = t => t.o.some(x => x.kind !== 'array') ? NUMBER : LENGTH;
const goes = give => (a, c, i, t, args) => {
  const e = elements(a, t), r = calls(a, args[0], args[1], [ e, places(t), t ]);
  return give(a, i, r, e, t);
};
const reduce = (a, c, i, t, args) => {
  const e = elements(a, t), acc = a.node(c, i).acc ??= new Slot('so far'), was = acc.av;
  acc.av = join(acc.av, args.length > 1 ? args[1] : e);
  acc.av = join(acc.av, calls(a, args[0], UNDEF, [ acc.av, e, places(t), t ]));
  if (acc.av !== was) a.push(a.node(c, i));
  return acc.av;
};
// moves: what is there already changes its place
const stores = (a, c, i, t, args, moves = false) => {
  for (const x of t.o) if (x.kind === 'array') for (const v of args) a.write(x.elem, v);
    else rearranged(a, c, i, x, args.reduce((r, v) => join(r, v), BOT), moves);
};
const ARRAY = {
  __proto__: null, ...LOOKS,
  push: (a, c, i, t, args) => { stores(a, c, i, t, args); return a.read(a.lengths); },
  unshift: (a, c, i, t, args) => { stores(a, c, i, t, args, true); return a.read(a.lengths); },
  pop: (a, c, i, t) => { stores(a, c, i, t, [], true); return elements(a, t); },
  shift: (a, c, i, t) => { stores(a, c, i, t, [], true); return elements(a, t); },
  at: (a, c, i, t, args) => { plain(a, args); return elements(a, t); },
  slice: (a, c, i, t, args) => { plain(a, args); return list(a, i, elements(a, t)); },
  reverse: (a, c, i, t) => { stores(a, c, i, t, [], true); return withFlags(t, 0); },
  toReversed: (a, c, i, t) => list(a, i, elements(a, t)),
  splice: (a, c, i, t, args) => { plain(a, args.slice(0, 2)); stores(a, c, i, t, args.slice(2), true); return list(a, i, elements(a, t)); },
  concat: (a, c, i, t, args) => {
    if ([ t, ...args ].some(x => a.spreads(x)) || args.some(x => x.f & O) && a.customizes(ANY, 'isConcatSpreadable')) return null;
    return list(a, i, args.reduce((r, x) => join(r, spread(a, x)), join(spread(a, withFlags(t, 0)), a.gapOf())));
  },
  // what others are asked while one runs isn't followed
  keys: (a, c, i, t) => all(t, 'array') ? iterator(a, i, LENGTH) : null, values: (a, c, i, t) => all(t, 'array') ? iterator(a, i, elements(a, t)) : null,
  entries: (a, c, i, t) => all(t, 'array') ? iterator(a, i, pairs(a, i.x.node, LENGTH, elements(a, t))) : null,
  toString: (a, c, i, t) => t.o.reduce((r, x) => {
    if (x.kind === 'array') { converts(a, objOf(x)); return r; }
    // that of all objects when it has no join
    const f = a.lookup(x, 'join'), on = withFlags(f, O, f.o.filter(y => y.kind !== 'object' && y.kind !== 'array'));
    if (f.f & ~O || on.o.length < f.o.length) a.lookup(x, a.TAG);
    return join(r, a.callBack(on, objOf(x), []));
  }, STRING),
  join: (a, c, i, t, args) => { plain(a, args); converts(a, elements(a, t), undefined, undefined, true); return STRING; },
  fill: (a, c, i, t, args) => { plain(a, args.slice(1)); stores(a, c, i, t, args.length ? args.slice(0, 1) : [ UNDEF ]); return withFlags(t, 0); },
  map: goes((a, i, r) => list(a, i, r)), filter: goes((a, i, r, e) => list(a, i, e)), forEach: goes(() => UNDEF), some: goes(() => BOOLEAN), every: goes(() => BOOLEAN),
  find: goes((a, i, r, e) => e), findLast: goes((a, i, r, e) => e), findIndex: goes(() => INDEX), findLastIndex: goes(() => INDEX),
  flatMap: goes((a, i, r) => expose(a, r) ?? list(a, i, spread(a, r))),
  flat: (a, c, i, t, args) => { if (args.length) return null; const e = elements(a, t); expose(a, e); return list(a, i, spread(a, e)); },
  reduce, reduceRight: reduce,
  sort: (a, c, i, t, args) => { const e = elements(a, t); if (args.length && (args[0].f !== U || args[0].o.length)) converts(a, calls(a, args[0], UNDEF, [ e, e ])); else converts(a, e, undefined, undefined, true); stores(a, c, i, t, [], true); return withFlags(t, 0); },
  toSorted: (a, c, i, t, args) => { if (!args.length) return null; const e = elements(a, t); converts(a, calls(a, args[0], UNDEF, [ e, e ])); return list(a, i, e); }
};

// all it has, null when that is not known
const own = (a, v) => {
  if (!v.o.every(listable)) return null;
  let r = v.f & O ? ANY : v.f & S ? STRING : BOT;
  for (const x of v.o) a.listed(x, (k, v) => { r = join(r, v); });
  return r;
};
// what they have of their own without a field saying so
const UNLISTED = { __proto__: null, func: [ 'name', 'length', 'prototype' ], array: [ 'length' ], regexp: [ 'lastIndex' ], error: [ 'message', 'stack', 'cause', 'errors' ] };
// names it may have of its own, asked for again when there are more
const ownNames = (a, x) => {
  if (a.now) (x.enumerated ??= new Set()).add(a.now);
  a.asking(x);
  a.ownFields(x);
  const r = [ ...x.fields.values() ].filter(f => (f.exists || f.accessor) && !isPrivate(f.name)).map(f => f.name);
  return UNLISTED[x.kind] ? [ ...new Set([ ...r, ...UNLISTED[x.kind] ]) ] : r;
};
// what property descriptors tell about k of these, or about all they have, null when that can be anything
const described = (a, i, o, k) => {
  const keys = k && (k.sym ? [ symbolName(k.sym) ] : a.keyStrings(k)), sure = keys?.every(x => !/^\d/.test(x));
  if (o.f & O || !o.o.every(x => known(x) ? !x.wraps : sure && x.some && x.native !== '*' && (a.isMethod(x) || !k.sym && x.maker && x.native !== 'RegExp.prototype.*'))) return null;
  if (o.f & NIL) a.throws('TypeError');
  const d = a.siteCls('object', i.x.node, a.realm.ObjectPrototype, 'descriptor'), put = (k, v) => a.writeField(a.field(d, k), v, true);
  const data = v => { if (!isBot(v)) { put('value', v); put('writable', BOOLEAN); } };
  a.expose(d);
  if (o.f & S) { if (!sure || keys.includes('length')) data(LENGTH); if (!sure) data(STRING); }
  for (const x of o.o) {
    if (!known(x)) {
      for (const n of keys) { const v = a.lookup(x, n); data(v); if (v.f & O) for (const y of [ 'get', 'set' ]) put(y, ANY); }
      continue;
    }
    a.expose(x);
    for (const n of sure ? keys : ownNames(a, x)) {
      if (n === 'length' && x.kind === 'array') { data(LENGTH); continue; }
      const f = a.field(x, n), v = a.read(f);
      if (f.accessor) for (const [ n, s ] of [ [ 'get', f.getter ], [ 'set', f.setter ] ]) { const v = join(withFlags(a.read(s), O), UNDEF); expose(a, v); put(n, v); }
      data(x.kind !== 'array' && UNLISTED[x.kind]?.includes(n) ? a.lookup(x, n) : v);
    }
    if (sure && !x.anyName && !x.anyText) continue;
    for (const s of [ x.elem, x.extra ]) if (s) data(a.read(s));
    if (x.anyAccess) for (const [ n, s ] of [ [ 'get', x.anyAccess.getter ], [ 'set', x.anyAccess.setter ] ]) { const v = join(withFlags(a.read(s), O), UNDEF); expose(a, v); put(n, v); }
  }
  for (const k of [ 'enumerable', 'configurable' ]) put(k, BOOLEAN);
  return objOf(d);
};
// the promise made here
const promise = (a, i, v = BOT, why = BOT) => {
  const p = a.keyed(`promise at ${i.x.node._site ??= a.site()}${a.within()}`, () => a.promiseCls());
  a.write(p.value, v);
  a.write(p.reason, why);
  a.promised(p);
  return p;
};
// null when not known to be a promise
const settled = (a, t) => t.f || !t.o.length || !t.o.every(x => x.type === 'Promise') || a.customizes(t, 'species') ? null : t.o.reduce((r, x) => join(r, x.value && !x.leaked ? a.settle(a.read(x.value)) : ANY), BOT);
// whether catch and finally call a then of the program
export const ownThen = (a, t) => t.o.some(x => x.type === 'Promise' && a.follows(x));
// run by a promise, what it throws rejects p
const later = (a, p, f, args) => {
  const was = a.rejecting;
  a.rejecting = p.reason;
  try { return calls(a, f, UNDEF, args); } finally { a.rejecting = was; }
};
// whether then goes on with what it got
const passes = f => !f || f.f || f.o.some(x => x.kind !== 'func' && x.kind !== 'native' && !x.callable);
// resolve or reject: a function that puts what it gets where takes is
const settler = (a, i, how, takes) => {
  const x = a.keyed(`${how} at ${i.x.node._site ??= a.site()}${a.within()}`, () => a.newCls('host', a.clsOf(a.realm.FunctionPrototype), 'bound'));
  x.type = 'bound';
  x.callable = x.alloc = true;
  x.bound ??= { f: new Slot('settles'), self: new Slot('settles'), args: [], takes, settles: how === 'resolve' };
  return objOf(x);
};
const settlers = (a, i, p) => [ settler(a, i, 'resolve', p.value), settler(a, i, 'reject', p.reason) ];
// what a list given to Promise.all and the like holds, null when it isn't known
const listed = (a, t, args) => !args.length || args[0].f || !args[0].o.length || !args[0].o.every(x => x.kind === 'array' && known(x) && !a.goneOver(x)) || !isPromise(t) ? null : args[0].o.map(x => { a.expose(x); a.asking(x); return x; });
const isPromise = t => !t.f && t.o.every(x => x.native === 'Promise');
const inside = (a, from) => from.reduce((r, x) => join(r, a.read(x.elem)), BOT);
const same = (a, c, i, t, [ x ]) => { expose(a, x); return x; };
const asks = (a, c, i, t, args) => { expose(a, t.f === undefined ? null : t, ...args); return BOOLEAN; };
export const OTHERS = {
  __proto__: null,
  // callbacks run later
  'Promise.prototype.then': (a, c, i, t, [ f, g ]) => {
    const v = settled(a, t);
    if (!v) return null;
    const p = promise(a, i), why = a.whys(t);
    if (!V.isBot(v)) {
      if (passes(f)) a.write(p.value, v);
      if (f) a.write(p.value, later(a, p, f, [ v ]));
    }
    if (passes(g)) a.write(p.reason, why);
    if (g && g.f !== U) a.write(p.value, later(a, p, g, [ join(why, a.read(a.thrown)) ]));
    return objOf(p);
  },
  'Promise.prototype.catch': (a, c, i, t, [ g ]) => ownThen(a, t) ? null : OTHERS['Promise.prototype.then'](a, c, i, t, [ UNDEF, g ?? UNDEF ]),
  'Promise.prototype.finally': (a, c, i, t, [ f ]) => {
    const v = ownThen(a, t) ? null : settled(a, t);
    if (!v) return null;
    const p = promise(a, i, v, a.whys(t)), r = f ? later(a, p, f, []) : BOT;
    a.settle(r);
    a.write(p.reason, a.whys(r));
    return objOf(p);
  },
  'Promise.all': (a, c, i, t, args) => {
    const from = listed(a, t, args);
    if (!from) return null;
    const all = a.arrayAt(i.x.node, 'made'), one = from.length === 1 ? from[0] : null, v = inside(a, from);
    a.expose(all);
    all.elem.of = all;
    a.write(all.elem, a.settle(v), true);
    if (one?.at) {
      if (!all.changed) all.at ??= one.at.map((_, k) => { const s = new Slot('of ' + k); s.part = all.elem; return s; });
      if (all.at) for (let k = 0; k < one.at.length; k++) a.write(all.at[k], a.settle(a.read(one.at[k])));
    } else a.mix(all);
    return objOf(promise(a, i, objOf(all), a.whys(v)));
  },
  'Promise.race': (a, c, i, t, args) => {
    const from = listed(a, t, args);
    if (!from) return null;
    const v = inside(a, from);
    return objOf(promise(a, i, a.settle(v), a.whys(v)));
  },
  'Promise.allSettled': (a, c, i, t, args) => {
    const from = listed(a, t, args);
    if (!from) return null;
    const x = a.siteCls('object', i.x.node, a.realm.ObjectPrototype, 'settled'), l = list(a, i, objOf(x)), v = inside(a, from);
    a.expose(x);
    a.writeField(a.field(x, 'status'), V.strings([ 'fulfilled', 'rejected' ]), true);
    a.writeField(a.field(x, 'value'), a.settle(v), true);
    a.writeField(a.field(x, 'reason'), join(a.whys(v), a.read(a.thrown)), true);
    for (const k of [ 'value', 'reason' ]) a.lacks(a.field(x, k));
    return objOf(promise(a, i, l));
  },
  'Promise.resolve': (a, c, i, t, [ v = UNDEF ]) => {
    if (!isPromise(t) || a.customizes(v, 'species')) return null;
    // promises are given back
    const own = v.o.filter(x => x.type === 'Promise'), rest = V.withFlags(v, -1, v.o.filter(x => !own.includes(x)));
    if (rest.f & O) a.unknown();
    a.settle(rest);
    let r = V.withFlags(v, rest.f & O, own);
    // with a constructor of its own it isn't
    for (const x of own) { a.asking(x); if (x.leaked) r = join(objOf(x), r); }
    return V.isBot(rest) ? r : join(r, objOf(promise(a, i, rest)));
  },
  'Promise.reject': (a, c, i, t, [ why = UNDEF ]) => isPromise(t) ? objOf(promise(a, i, BOT, why)) : null,
  'Promise.try': (a, c, i, t, [ f, ...args ]) => {
    if (!f || !isPromise(t)) return null;
    const p = promise(a, i);
    a.write(p.value, later(a, p, f, args));
    return objOf(p);
  },
  'Promise.withResolvers': (a, c, i, t) => {
    if (!isPromise(t)) return null;
    const x = a.siteCls('object', i.x.node, a.realm.ObjectPrototype, 'resolvers'), p = promise(a, i);
    a.expose(x);
    [ objOf(p), ...settlers(a, i, p) ].forEach((v, k) => a.writeField(a.field(x, [ 'promise', 'resolve', 'reject' ][k]), v, true));
    return objOf(x);
  },
  Promise: (a, c, i, t, [ f ], isNew) => {
    if (!isNew || !f) return null;
    const p = promise(a, i);
    later(a, p, f, settlers(a, i, p));
    return objOf(p);
  },
  'Object.assign': (a, c, i, t, args) => {
    let [ to ] = args;
    if (to.f & NIL) { a.throws('TypeError'); to = withFlags(to, ~NIL); }
    if (isBot(to)) return BOT;
    if (args.some((x, n) => n > 0 && (x.f & O || x.o.some(y => !known(y) || y.extra)))) { for (const x of to.o) a.stray(x, STRING); a.write(a.strayKeys, ANY); }
    if (to.f && args.length < 2) return join(withFlags(to, to.f & O), a.wrapped(to));
    if (to.f) return null;
    // setters run
    const sets = x => { a.asking(x); for (let p = x; p && !p.realm; p = p.proto) if (p.accessors || p.protoSlot) return true; return false; };
    const own = withFlags(to, 0, to.o.filter(x => x.realm || sets(x) || x.kind !== 'object' && known(x))), rest = withFlags(to, 0, to.o.filter(x => !own.o.includes(x)));
    for (const x of own.o) if (!x.realm) a.expose(x);
    for (const from of args.slice(1)) {
      if (own.o.length) {
        if (from.f & O || !from.o.every(listable)) return null;
        let some = false;
        const put = (k, v, any = constAV(k)) => {
          if (k !== null && !(/^\d/.test(k) && own.o.some(x => x.kind === 'array'))) { a.setProp(c, i, own, k, v); return; }
          // under a name only known at runtime a function can take the place of a method of lists
          if (own.o.some(x => !known(x) || x.kind === 'func' || x.kind === 'array' && k === null && (v.f & O || v.o.some(callable)))) { some = true; return; }
          for (const x of own.o) {
            if (k !== null) a.stretch(x, constAV(Number(k)));
            a.setAny(x, v, any);
            if (x.kind === 'array') x.stored = true;
          }
        };
        if (from.f & S) put(null, STRING, V.textOf(V.DIGITS));
        for (const y of from.o) a.listed(y, put);
        if (some) return null;
      }
      if (rest.o.length && !a.copyAll(rest, from)) return null;
    }
    return to;
  },
  'Object.keys': (a, c, i, t, [ x ]) => { expose(a, x); return list(a, i, a.namesIn(x)); },
  'Object.values': (a, c, i, t, [ x ]) => { const e = own(a, x); return e && list(a, i, e); },
  'Object.entries': (a, c, i, t, [ x ]) => { const e = own(a, x); return e && list(a, i, pairs(a, i.x.node, a.namesIn(x), e)); },
  'Object.freeze': same, 'Object.seal': same, 'Object.preventExtensions': same,
  'Object.isFrozen': asks, 'Object.isSealed': asks, 'Object.isExtensible': asks, 'Object.is': asks, 'Array.isArray': asks, 'Object.prototype.isPrototypeOf': asks,
  'Function.prototype.Symbol.hasInstance': (a, c, i, t, args) => {
    if (t.f & O) a.unknown();
    a.answers(t);
    for (const x of t.o ?? []) a.lookup(x, 'prototype', c, i);
    a.throws('TypeError');
    return asks(a, c, i, t, args);
  },
  'Object.create': (a, c, i, t, args) => {
    let [ p ] = args;
    if (args.length > 1 && args[1].f !== U || p.f & O || p.f & N && p.o.length || p.o.some(x => !known(x) && !x.realm)) return null;
    if (p.f & ~N) { a.throws('TypeError'); p = withFlags(p, N); }
    if (isBot(p)) return BOT;
    const x = a.siteCls('object', i.x.node, a.realm.ObjectPrototype, 'created');
    if (!x.loose) for (const y of a.classes) if (y.heir === i.x.node) a.expose(y);
    if (a.loops(x, p.o)) { a.loosen(x); a.escape(p); return objOf(x); }
    if (!p.o.length) x.proto = null; else { x.protoSlot ??= new Slot('created from'); a.write(x.protoSlot, withFlags(p, 0)); }
    a.expose(x);
    return objOf(x);
  },
  'Object.setPrototypeOf': (a, c, i, t, args) => {
    if (args.length < 2) { a.throws('TypeError'); return BOT; }
    if (!a.reparent(args[0], args[1])) {
      for (const x of args[0]?.o ?? []) a.moved(x, args[1]);
      if (args[0]?.f & O) { a.write(a.strays, args[1]); for (const p of a.primitiveProto(-1)) if (p.leaked) a.moved(p); }
      return null;
    }
    a.throws('TypeError');
    return args[0];
  },
  'Object.getPrototypeOf': (a, c, i, t, [ x = UNDEF ]) => {
    const r = above(a, x);
    expose(a, x, r);
    return r;
  },
  'Array.from': (a, c, i, t, args) => {
    if (t.f & O || t.o.some(x => x !== a.clsOf(a.realm.globals.get('Array')))) return null;
    if (!args.length || args[0].o.some(x => x.kind !== 'array' || !known(x)) || args[0].f & ~S) return null;
    expose(a, args[0]);
    const e = a.iterated(args[0]);
    return list(a, i, args.length > 1 ? calls(a, args[1], args[2], [ e, LENGTH ]) : e);
  },
  'Object.defineProperty': (a, c, i, t, [ o, k = UNDEF, d ]) => {
    if (o.f & ~O) { a.throws('TypeError'); o = withFlags(o, O); }
    if (isBot(o)) return BOT;
    if (!d || d.f & ~O) { plain(a, [ k ]); a.throws('TypeError'); d = d ? withFlags(d, O) : BOT; if (isBot(d)) return BOT; }
    if (!o.o.every(x => known(x) || x.realm) || d.f & O || !d.o.every(x => known(x) && x.kind === 'object' && !x.accessors && !x.protoSlot && (!x.proto || x.proto.realm))) return null;
    // descriptors inherit these too
    if ([ 'value', 'get', 'set', 'writable', 'enumerable', 'configurable' ].some(x => { const f = a.field(a.ObjectPrototype, x); a.read(f); return f.exists; })) return null;
    const has = key => d.o.some(x => { const f = a.field(x, key); a.read(f); return f.exists; }), at = key => d.o.reduce((r, x) => join(r, a.lookup(x, key)), BOT);
    const key = k.sym ? symbolName(k.sym) : constOf(k)?.v, live = has('get') || has('set'), v = has('value') ? at('value') : UNDEF;
    if (live && (at('get').f | at('set').f) & O) return null;
    // elements of arrays have no accessors as far as the analysis goes
    const element = !k.sym && (typeof key !== 'string' || /^\d/.test(key));
    if (key === 'length') for (const x of o.o) if (x.kind === 'array') a.stretch(x, v);
    if ((live && element || key === 'length') && o.o.some(x => x.kind === 'array') || live && key === 'prototype' && o.o.some(x => x.kind === 'func')) return null;
    if (o.f) { // some unknown object gets it as well
      a.unknown();
      for (const x of live ? [ at('get'), at('set') ] : [ v ]) a.escape(x);
      if (typeof key === 'string') a.writeName(key, live ? ANY : v); else { a.renamed(k, live ? ANY : v); a.strew(k, live ? ANY : v); }
      a.overlay(typeof key === 'string' ? key : null, live ? ANY : v);
      a.renamesFn(o, k);
    }
    if (typeof key !== 'string') {
      if (o.o.some(x => x.realm)) return null;
      if (live) {
        a.renamed(k, ANY);
        plain(a, [ k ]);
        for (const x of o.o) {
          a.anyAccessor(x, k, has('get') ? withFlags(at('get'), 0) : BOT, has('set') ? withFlags(at('set'), 0) : BOT);
          if (has('value')) a.setAny(x, v, k, true);
        }
        expose(a, d);
        a.throws('TypeError');
        return o;
      }
      a.renamed(k, v);
      plain(a, [ k ]);
      for (const x of o.o) { a.expose(x); a.setAny(x, v, k, true); }
    } else for (const x of o.o) {
      if (element && x.kind === 'array') { a.expose(x); a.stretch(x, constAV(Number(key))); a.setAny(x, v, k); continue; }
      const f = a.field(x, key);
      if (x.realm && (live || x.kind === 'native' && !has('value'))) return null;
      const fixed = () => { if (!f.ro && (has('writable') ? V.mayFalse(at('writable')) : !f.exists)) { f.ro = f.redefined = true; for (const n of f.readers) a.push(n); } };
      if (x.realm) {
        if (f.accessor) { a.setProp(c, i, objOf(x), key, v); continue; }
        fixed();
        a.putOn(x, key, v);
        a.writeField(f, v);
        continue;
      }
      if (!f.exists && x.kind === 'func' && (key === 'name' || key === 'length')) f.late = true;
      a.shows(f, has('enumerable') && V.mayTrue(at('enumerable')));
      if (live) {
        const without = f.exists && f.accessor && isBot(a.read(f.getter));
        a.accessor(f);
        if (!f.exists) { a.there(f); f.absent = true; for (const n of f.readers) a.push(n); } // before this call
        for (const [ name, s ] of [ [ 'get', f.getter ], [ 'set', f.setter ] ]) if (has(name)) a.write(s, withFlags(at(name), 0));
        // as long as it has no getter
        if (without || !has('get') || at('get').f & U) a.write(f, UNDEF);
      }
      if (!live || has('value')) {
        fixed();
        // without a value it can be one stored under a name only known at runtime
        a.writeField(f, x.kind === 'array' && !has('value') ? join(v, a.read(x.extra)) : v, x.kind === 'object');
      }
      a.expose(x);
    }
    expose(a, d);
    a.throws('TypeError');
    return o;
  },
  'Object.defineProperties': (a, c, i, t, [ o, d = UNDEF ]) => {
    if (d.f & (S | O) || !d.o.every(listable)) return null;
    if (d.f & NIL) a.throws('TypeError');
    let all = true;
    for (const x of d.o) a.listed(x, (k, v, any) => { all &&= OTHERS['Object.defineProperty'](a, c, i, t, [ o, k === null ? any : constAV(k), v ]) !== null; });
    return all ? o : null;
  },
  'Object.getOwnPropertyDescriptor': (a, c, i, t, [ o, k = UNDEF ]) => {
    const x = described(a, i, o, k);
    if (!x) return null;
    plain(a, [ k ]);
    return join(x, UNDEF);
  },
  'Object.getOwnPropertyDescriptors': (a, c, i, t, [ o ]) => {
    const x = described(a, i, o, null);
    if (!x) return null;
    const all = a.siteCls('object', i.x.node, a.realm.ObjectPrototype, 'descriptors');
    a.expose(all);
    for (const y of o.o) {
      for (const k of ownNames(a, y)) a.writeField(a.field(all, k), x);
      if (y.extra || y.elem) a.setAny(all, x, y.anySymbol ? ANY : STRING);
    }
    return objOf(all);
  },
  'Object.fromEntries': (a, c, i, t, [ x = UNDEF ]) => {
    if (x.f & ~NIL || !x.o.every(y => y.kind === 'array' ? known(y) : y.kind === 'host' && !y.leaked)) return null;
    const e = a.iterated(x);
    if (e.f & O || !e.o.every(y => y.kind === 'array' && known(y))) return null;
    if (e.f) a.throws('TypeError');
    const made = a.siteCls('object', i.x.node, a.realm.ObjectPrototype, 'entries');
    a.expose(made);
    for (const y of e.o) {
      const [ k, v ] = [ 0, 1 ].map(n => a.nth(y, constAV(n)) ?? join(a.read(y.elem), a.gapOf()));
      plain(a, [ k ]);
      a.setAny(made, v, k);
    }
    expose(a, x, e);
    return objOf(made);
  },
  Boolean: asks, String: text(STRING), Number: text(NUMBER), parseInt: text(NUMBER), parseFloat: text(NUMBER), isNaN: text(BOOLEAN), isFinite: text(BOOLEAN),
  'Function.prototype.bind': (a, c, i, t, args) => {
    if (t.f || !t.o.length || t.o.some(x => x.kind !== 'func' && x.kind !== 'native' || x.accessors)) return null;
    const x = a.keyed(`bound ${a.place(c, i)} ${c.fn.id}${a.within(c)}`, () => a.newCls('host', a.clsOf(a.realm.FunctionPrototype), 'bound'));
    x.type = 'bound';
    x.callable = x.alloc = true;
    x.bound ??= { f: new Slot('bound function'), self: new Slot('bound this'), args: args.slice(1).map((_, k) => new Slot('bound ' + k)) };
    a.write(x.bound.f, t);
    a.write(x.bound.self, args[0] ?? UNDEF);
    args.slice(1).forEach((v, k) => a.write(x.bound.args[k], v));
    expose(a, t);
    return objOf(x);
  },
  'Symbol.for': (a, c, i, t, args) => {
    plain(a, args);
    const k = args.length ? constOf(args[0]) : null;
    if (!k) a.secrets?.openRegistry();
    return k ? constAV(a.realm.natives['Symbol.for'](a.it, undefined, [ k.v ])) : SYMBOL;
  },
  'Error.captureStackTrace': (a, c, i, t, args) => {
    if (!args.length || args[0].f || !args[0].o.every(known)) return null;
    for (const x of args[0].o) { a.expose(x); a.writeField(a.field(x, 'stack'), STRING); }
    expose(a, args[1]);
    return UNDEF;
  },
  RegExp: (a, c, i, t, args, isNew) => {
    if (args.length && (!isNew && args[0].f & O || a.customizes(args[0], 'match'))) return null;
    plain(a, args);
    const x = a.siteCls('regexp', i.x.node, a.realm.RegExpPrototype);
    moves(a, x);
    withFlagsOf(a, x, args);
    return isNew || !args.length || args.length > 1 && !(args[1].f & U) ? objOf(x) : join(objOf(x), withFlags(args[0], 0, args[0].o.filter(y => y.kind === 'regexp')));
  },
  'JSON.stringify': (a, c, i, t, [ v = UNDEF, by = UNDEF, space = UNDEF ]) => {
    const f = by.o.filter(x => x.kind === 'func' || x.kind === 'native' || x.bound), names = by.o.filter(x => !f.includes(x));
    // wrapped texts and numbers have methods of their own
    if (by.f & O || (v.f | by.f) & ARGS || space.o.length || space.f & O || names.some(x => !known(x)) || v.o.some(x => x.realm && x.kind !== 'native')) return null;
    for (const x of names) { a.open(x); if (x.elem && a.read(x.elem).o.length) return null; }
    try { return written(a, c, i, v, withFlags(by, 0, f)); } catch (e) { if (e !== GENERAL) throw e; return null; }
  },
  'JSON.parse': (a, c, i, t, args) => {
    if (args.length > 1) return null;
    plain(a, args);
    a.unknown();
    const list = a.arrayAt(i.x.node, 'json'), record = a.siteCls('object', i.x.node, a.realm.ObjectPrototype, 'json');
    const v = [ NULL, BOOLEAN, NUMBER, STRING, objOf(list), objOf(record) ].reduce(join);
    a.expose(list);
    a.expose(record);
    a.write(list.elem, v);
    a.setAny(record, v, STRING);
    return v;
  }
};
// the ones of Reflect tell whether it worked, and take nothing but objects
for (const [ x, gives ] of [ [ 'getOwnPropertyDescriptor' ], [ 'getPrototypeOf' ], [ 'defineProperty', BOOLEAN ], [ 'setPrototypeOf', BOOLEAN ] ]) OTHERS['Reflect.' + x] = (a, c, i, t, args) => {
  if (args[0]?.f & ~O) a.throws('TypeError');
  const r = OTHERS['Object.' + x](a, c, i, t, args.length ? [ withFlags(args[0], x === 'setPrototypeOf' ? O | NIL : O), ...args.slice(1) ] : args);
  return r && (gives ?? r);
};
const about = give => (a, c, i, t, [ x = UNDEF, ...args ]) => {
  if (x.f & O) a.unknown(); // traps of proxies
  if (x.f & ~O) a.throws('TypeError');
  plain(a, args);
  expose(a, x);
  return give(a, i, x);
};
for (const x of [ 'has', 'isExtensible', 'preventExtensions' ]) OTHERS['Reflect.' + x] = about(() => BOOLEAN);
// traps of proxies
OTHERS['Object.getOwnPropertyNames'] = (a, c, i, t, [ x ]) => { if (x.f & O) a.unknown(); if (x.f & NIL) a.throws('TypeError'); expose(a, x); return list(a, i, a.namesIn(x, true, true)); };
OTHERS['Object.getOwnPropertySymbols'] = about((a, i, x) => list(a, i, a.someSymbol(x) ? SYMBOL : BOT));
OTHERS['Reflect.ownKeys'] = about((a, i, x) => list(a, i, join(a.namesIn(x, true, true), a.someSymbol(x) ? SYMBOL : BOT)));
OTHERS['Object.prototype.valueOf'] = (a, c, i, t) => { if (t.f & NIL) a.throws('TypeError'); expose(a, t); return join(withFlags(t, t.f & O), a.wrapped(t)); };
// a tag can be found by running something
OTHERS['Object.prototype.toString'] = (a, c, i, t) => { if (t.f & O) a.unknown(); expose(a, t); for (const x of t.o) if (known(x) && a.has(x, a.TAG)) a.lookup(x, a.TAG, c, i); return STRING; };
for (const [ x, parts ] of [ [ 'Error', [ 'name', 'message' ] ], [ 'RegExp', [ 'source', 'flags' ] ], [ 'Function', [] ] ]) OTHERS[x + '.prototype.toString'] = (a, c, i, t) => {
  if (t.f & O) a.unknown();
  if (t.f & ~O || !parts.length) a.throws('TypeError');
  expose(a, t);
  for (const y of t.o) for (const k of parts) if (y.kind !== x.toLowerCase() || known(y)) converts(a, a.lookup(y, k));
  return STRING;
};
for (const x of [ 'hasOwnProperty', 'propertyIsEnumerable' ]) OTHERS['Object.prototype.' + x] = (a, c, i, t, args) => { plain(a, args); expose(a, t); return BOOLEAN; };
// what a wrapper holds, or an error
for (const [ x, gives ] of [ [ 'String', STRING ], [ 'Number', NUMBER ], [ 'Boolean', BOOLEAN ] ]) for (const k of [ 'valueOf', 'toString' ]) OTHERS[`${x}.prototype.${k}`] = (a, c, i, t, args) => {
  a.throws('TypeError');
  if (x === 'Number') { a.throws('RangeError'); plain(a, args); }
  return k === 'toString' ? STRING : gives;
};
// lists of what f puts together
for (const kind of [ 'Object', 'Map' ]) OTHERS[kind + '.groupBy'] = (a, c, i, t, [ x = UNDEF, f = UNDEF ]) => {
  a.throws('TypeError');
  expose(a, x);
  const e = a.iterated(x), key = calls(a, withFlags(f, O), UNDEF, [ e, LENGTH ]), group = list(a, i, e, 'group');
  if (kind === 'Map') { const m = a.collection(i.x.node, 'Map'); a.write(m.held, key); a.write(m.kept, group); return objOf(m); }
  converts(a, key);
  const made = a.siteCls('object', i.x.node, a.realm.ObjectPrototype, 'groups');
  made.proto = null;
  a.expose(made);
  a.setAny(made, group, key);
  return objOf(made);
};
// objects are given back
const asObject = (a, i, x = UNDEF) => {
  let r = join(withFlags(x, x.f & O), a.wrapped(x));
  if (x.f & NIL) { const made = a.siteCls('object', i.x.node, a.realm.ObjectPrototype, 'empty'); a.expose(made); r = join(r, objOf(made)); }
  return r;
};
OTHERS.Object = (a, c, i, t, [ x ]) => { expose(a, x && withFlags(x, x.f, x.o.filter(y => !isTyped(y)))); return asObject(a, i, x); };
// any of the methods all objects have
OTHERS['Object.prototype.*'] = (a, c, i, t, args) => {
  const [ x, f ] = args;
  // __defineGetter__ and __defineSetter__
  if (t.f & O || f && (f.f & O || f.o.some(y => y.kind !== 'object' && y.kind !== 'array'))) return null;
  let r = join(join(BOOLEAN, MAYBE_STRING), withFlags(t, 0));
  // constructor
  r = join(r, asObject(a, i, x));
  r = join(r, a.wrapped(t));
  // __lookupGetter__ and __lookupSetter__
  if (x?.f & S && !x.s) for (const k of [ 'get', 'set' ]) r = join(r, objOf(a.someNative(k)));
  // made text or given back, and asked what it inherits from
  const looked = x && withFlags(x, x.f, x.o.filter(y => !bland(a, y) || a.chain(y).some(p => t.o.includes(p))));
  if (looked) plain(a, [ looked ]);
  expose(a, t, looked);
  // a getter can give the tag
  for (const y of t.o) if (known(y) && a.has(y, a.TAG)) a.lookup(y, a.TAG, c, i);
  for (const y of t.o) {
    for (const s of a.getters(y)) { const g = withFlags(a.read(s), 0); expose(a, g); r = join(r, g); }
    // toLocaleString
    if (!known(y)) continue;
    const by = a.lookup(y, 'toString');
    r = join(r, by.f & O ? a.callUnknown([ objOf(y) ]) : a.callBack(withFlags(by, 0, by.o.filter(z => z.kind === 'func' || z.bound)), objOf(y), []));
  }
  a.throws('TypeError');
  return r;
};
// the accessors the language has, asked about anything
OTHERS['get.*'] = (a, c, i, t, args) => {
  if (t.f & O || t.o.some(y => a.getters(y).length || y.kind === 'host' && !/^(Weak)?(Map|Set)$/.test(y.type))) return null;
  a.throws('TypeError');
  plain(a, args);
  const r = join(above(a, t), t);
  expose(a, t, r);
  return join(r, join(join(NUMBER, STRING), join(BOOLEAN, UNDEF)));
};
OTHERS['set.*'] = (a, c, i, t, [ to = UNDEF ]) => { a.throws('TypeError'); return OTHERS['Object.setPrototypeOf'](a, c, i, UNDEF, [ t, to ]) && UNDEF; };
OTHERS['Object.hasOwn'] = (a, c, i, t, args) => { plain(a, args.slice(1)); expose(a, args[0]); return BOOLEAN; };

export const fails = (a, args) => {
  plain(a, args.slice(0, 1));
  const more = args[1];
  if (!more || !(more.f & O) && !more.o.length) return UNDEF;
  if (more.f & O || more.o.some(x => !known(x) || x.accessors)) { a.escape(more); return ANY; }
  expose(a, more);
  return more.o.reduce((r, x) => join(r, a.lookup(x, 'cause')), UNDEF);
};
for (const x of ERRORS) OTHERS[x] = (a, c, i, t, args) => {
  const e = a.errorCls(x, i.x.node), cause = fails(a, args);
  if (args.length > 1) a.writeField(a.field(e, 'cause'), cause);
  return objOf(e);
};

export const CUSTOM = { __proto__: null, split: 'split', search: 'search', match: 'match', matchAll: 'matchAll', replace: 'replace', replaceAll: 'replace' };
export const refuses = (a, name, k, v) => k === 0 && /^String\.prototype\.(includes|startsWith|endsWith)$/.test(name) && v.o.some(x => x.kind === 'regexp' || a.customizes(objOf(x), 'match'));
// null for the ones nothing is said about
export const effects = (a, c, i, name, thisv, args, isNew = false) => {
  for (const x of [ thisv, ...args ]) for (const o of x?.o ?? []) if (known(o)) a.asking(o);
  args = args.map(x => withFlags(x, ~TDZ)); // checked before
  if (!args.length && /^(Object|Reflect)\.\w+$/.test(name)) args = [ UNDEF ];
  const m = /^(String|Array|RegExp)\.prototype\.(\w+)$/.exec(name);
  if (!m || OTHERS[name]) return OTHERS[name]?.(a, c, i, thisv, args, isNew) ?? null;
  const [ , kind, key ] = m;
  if (CUSTOM[key] && args.length && a.customizes(args[0], CUSTOM[key]) || args.length && refuses(a, name, 0, args[0])) return null;
  if (kind === 'String') return thisv.o.length || thisv.f & ~S ? null : (TEXT[key] ?? LOOKS[key])?.(a, c, i, thisv, args) ?? null;
  if (kind === 'RegExp') return all(thisv, 'regexp') ? REGEX[key]?.(a, c, i, thisv, args) ?? null : null;
  if (!ARRAY[key] || thisv.f & ~NIL || !thisv.o.length || !thisv.o.every(x => lists(x, key)) || ANOTHER.test(key) && !a.makesArrays(thisv)) return null;
  if (CALLING.has(key)) {
    const [ f = UNDEF, ...more ] = args;
    if (f.f & ~O) a.throws('TypeError');
    args = [ withFlags(f, O), ...more ];
    // the length is read before
    if (isBot(args[0])) return thisv.o.every(x => x.kind === 'array') ? BOT : null;
  }
  expose(a, thisv);
  const r = ARRAY[key](a, c, i, thisv, args);
  return r && r.f & I && thisv.o.some(x => x.kind !== 'array') ? join(r, NUMBER) : r;
};

OTHERS['String.prototype.Symbol.iterator'] = (a, c, i, t) => t.o.length || t.f & ~S ? null : iterator(a, i, STRING);
// a length, or what is in it
OTHERS.Array = (a, c, i, t, args) => {
  const [ x ] = args;
  return list(a, i, args.length === 1 ? join(x.f & (V.NUM | O) ? UNDEF : BOT, withFlags(x, ~(V.NUM | V.NZ))) : args.reduce((r, y) => join(r, y), UNDEF), 'made');
};
// a length, numbers from a list or from another one, the bytes of a buffer
for (const x of V.TYPED) OTHERS[x] = (a, c, i, t, args, isNew) => {
  const [ v = UNDEF, ...more ] = args, lists = withFlags(v, 0, v.o.filter(y => y.kind === 'array'));
  if (!isNew || !(x in V.ELEMENTS) || !lists.o.every(y => known(y) && !a.goneOver(y)) || !v.o.every(y => y.kind === 'array' || y.kind === 'host' && (y.type in V.ELEMENTS || /^(Shared)?ArrayBuffer$/.test(y.type)))) return null;
  if (v.f & O) a.unknown();
  if (v.f & ~NIL || v.o.length > lists.o.length) { a.throws('RangeError'); a.throws('TypeError'); }
  if (v.f & O || v.o.length > lists.o.length) plain(a, more);
  if (lists.o.length) {
    const e = elements(a, lists);
    a.sees();
    if (e.f & (V.holdsBigs(x) ? ~V.BIG : V.BIG | V.SYM)) a.throws('TypeError');
    if (V.holdsBigs(x) && e.f & V.S) a.throws('SyntaxError');
    expose(a, lists);
    converts(a, e);
  }
  return a.sized(objOf(a.host(x)), elementsOf(a, args));
};
// these only look at what kind of value they get
for (const k of [ 'Number.isInteger', 'Number.isSafeInteger', 'Number.isFinite', 'Number.isNaN', 'Object.is' ]) OTHERS[k] = () => BOOLEAN;

// on: what it can be of
const METHODS = { __proto__: null };
for (const k in TEXT) METHODS[k] = { on: /^String\.prototype\./, does: TEXT[k] };
for (const k in LOOKS) METHODS[k] = { on: /^(String|(\w+)?Array)\.prototype\./, does: LOOKS[k] };
for (const k in REGEX) METHODS[k] = { on: /^RegExp\.prototype\./, does: REGEX[k] };
METHODS.join = { on: /^(\w+)?Array\.prototype\./, does: (a, c, i, t, args) => { plain(a, args); return STRING; } };
for (const x of [ ...V.TYPED, 'Float16Array' ]) if (x !== 'Uint8ClampedArray') for (const way of [ 'get', 'set' ]) METHODS[way + x.slice(0, -5)] = { on: /^DataView\.prototype\./, does: (a, c, i, t, args) => {
  plain(a, args);
  a.throws('RangeError');
  return way === 'set' ? UNDEF : x in V.ELEMENTS ? V.ELEMENTS[x].av : V.holdsBigs(x) ? null : NUMBER;
} };
export const methodOfAny = (a, c, i, key, args) => {
  const m = METHODS[key];
  return !m || !a.onlyLanguage(key, m.on) || CUSTOM[key] && args.length && a.customizes(args[0], CUSTOM[key]) ? null : m.does(a, c, i, ANY, args);
};
