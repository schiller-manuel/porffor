// what calling a method of the language does when its name is only known at runtime: all that those of one object do
import { Slot, known } from './index.js';
import { heap } from './natives.js';
import { ERRORS, MEMBERS } from '../library/names.js';
import { CUSTOM, OTHERS, converts, effects, expose, iterator, list, matched, moves, pairs, plain, rearranged, replace } from './effects.js';
import * as V from './value.js';
import { ANY, AV, BIGINT, BOOLEAN, BOT, D, I, LENGTH, NAN, NULL, NUMBER, O, OBJECT, S, STRING, SYMBOL, UNDEF, int, join, objOf, withFlags } from './value.js';

const PLACE = int(-1, 2 ** 30), MAYBE_STRING = join(STRING, UNDEF), CODE = new AV(I | D | NAN, 0, 0x10ffff);
const joined = (...list) => list.reduce((r, x) => join(r, x), BOT);
// null when it can be something unknown that is called
const functions = v => v.f & O || v.o.some(x => x.bound && x.leaked) ? null : withFlags(v, 0, v.o.filter(x => x.kind === 'func' || x.kind === 'native' || x.bound));
// nothing is said about calls on these
const other = v => v.f & O || v.o.some(x => x.realm && x.kind !== 'native');

// what these hold as lists
const held = (a, c, i, v) => {
  let r = v.f & S ? STRING : BOT;
  for (const x of v.o) {
    if (x.kind === 'array') { a.asking(x); r = join(r, a.read(x.elem)); continue; }
    if (x.kind === 'host' && x.type in V.ELEMENTS) { r = join(r, V.ELEMENTS[x.type].av); continue; }
    if (x.kind === 'host' || x.realm) continue;
    if (!known(x)) { a.unknown(); return ANY; }
    converts(a, a.getProp(c, i, objOf(x), 'length'));
    r = join(r, a.getElem(c, i, objOf(x), LENGTH));
  }
  return join(r, a.gapOf());
};
// and in the lists in there
const within = (a, v, all = new Set(), r = BOT) => {
  if (v.f & O) { a.unknown(); return ANY; }
  for (const x of v.o) if (x.kind === 'array' && !all.has(x)) {
    all.add(x);
    a.expose(x);
    r = within(a, a.read(x.elem), all, join(r, a.read(x.elem)));
  }
  return r;
};

OTHERS['Array.prototype.*'] = (a, c, i, t, args) => {
  const f = args.length ? functions(args[0]) : BOT;
  if (!f || other(t)) return null;
  a.throws('TypeError');
  a.throws('RangeError');
  expose(a, t, ...args);
  const e = held(a, c, i, t), given = args.length ? joined(...args) : UNDEF, size = t.o.every(x => x.kind === 'array') ? LENGTH : NUMBER, node = a.node(c, i), acc = node.acc ??= new Slot('so far'), was = acc.av;
  plain(a, args);
  converts(a, e);
  acc.av = joined(acc.av, e, given);
  // concat also takes what looks like a list, or puts itself in
  for (const x of args) if (a.spreads(x)) acc.av = join(acc.av, held(a, c, i, withFlags(x, 0))); else if (x.f & O && a.customizes(ANY, 'isConcatSpreadable')) { a.unknown(); acc.av = join(acc.av, ANY); }
  if (t.f || t.o.some(x => x.kind !== 'array') || a.spreads(t)) acc.av = join(acc.av, a.wrapped(t));
  if (f.o.length) {
    acc.av = join(acc.av, a.callBack(f, join(args[1] ?? UNDEF, UNDEF), [ acc.av, join(size, e), joined(t, size, UNDEF), join(t, UNDEF) ]));
    a.unknown();
  }
  if (acc.av !== was) a.push(node);
  for (const x of t.o) {
    if (x.kind === 'array') {
      a.mix(x);
      if (!a.frozen) x.rewritten = true;
      a.write(x.elem, given);
    } else if (known(x)) {
      rearranged(a, c, i, x, given);
    } else if (!x.realm) a.escape(given);
  }
  const all = join(acc.av, within(a, acc.av)), made = list(a, i, all);
  return joined(withFlags(t, 0), a.wrapped(t), all, made, PLACE, size, BOOLEAN, MAYBE_STRING, iterator(a, i, joined(e, size, pairs(a, i.x.node, size, e))));
};

OTHERS['String.prototype.*'] = (a, c, i, t, args) => {
  const f = args.length > 1 ? functions(args[1]) : BOT;
  if (!f || args.length && Object.values(CUSTOM).some(x => a.customizes(args[0], x))) return null;
  for (const x of [ 'TypeError', 'RangeError', 'SyntaxError' ]) a.throws(x);
  converts(a, t);
  if (args.length > 1) replace(a, c, i, t, args);
  plain(a, args);
  for (const x of args[0]?.o ?? []) if (x.kind === 'regexp') moves(a, x);
  return joined(STRING, CODE, PLACE, BOOLEAN, UNDEF, NULL, list(a, i, MAYBE_STRING, 'texts'), matched(a, i), iterator(a, i, withFlags(matched(a, i), 0)));
};

let depth = 0;
OTHERS['Function.prototype.*'] = (a, c, i, t, args) => {
  const f = functions(t), [ self = UNDEF, more = UNDEF ] = args;
  if (!f || other(more) || depth > 3) return null;
  a.throws('TypeError');
  a.throws('SyntaxError');
  if (!f.o.length) return BOT;
  depth++;
  try {
    const bound = OTHERS['Function.prototype.bind'](a, c, i, f, args), lists = withFlags(more, 0, more.o.filter(x => x.kind === 'array')), others = withFlags(more, 0, more.o.filter(x => x.kind !== 'array'));
    const applied = bound && a.applyBack(c, i, f, self, join(lists, NULL));
    if (!applied) return null;
    let r = joined(STRING, bound, applied, a.callBack(f, self, args.slice(1)), args.length ? BOT : OBJECT);
    if (others.o.length) { expose(a, f, others); r = join(r, a.callMany(c, i, f, self, a.many(held(a, c, i, others)), true)); }
    return r;
  } finally { depth--; }
};

// these need one of their kind
const kinds = { __proto__: null, Number: join(STRING, NUMBER), Boolean: join(STRING, BOOLEAN), Symbol: joined(STRING, SYMBOL), BigInt: join(STRING, BIGINT) };
for (const k in kinds) OTHERS[k + '.prototype.*'] = (a, c, i, t, args) => {
  for (const x of [ 'TypeError', 'RangeError', 'SyntaxError' ]) a.throws(x);
  plain(a, args);
  return kinds[k];
};
OTHERS['Math.*'] = (a, c, i, t, args) => { a.throws('TypeError'); plain(a, args); return NUMBER; };
OTHERS['Date.prototype.*'] = (a, c, i, t, args) => {
  // toJSON
  if (other(t) || t.o.some(x => known(x) && a.has(x, 'toISOString'))) return null;
  for (const x of [ 'TypeError', 'RangeError' ]) a.throws(x);
  plain(a, args);
  converts(a, withFlags(t, 0, t.o.filter(x => x.type !== 'Date')));
  return joined(NUMBER, STRING, NULL);
};
OTHERS['RegExp.prototype.*'] = (a, c, i, t, args) => {
  const its = t.o.filter(x => x.kind === 'regexp');
  if (other(t) || t.o.some(x => x.leaked || !its.includes(x) && known(x) && a.has(x, 'exec')) || a.customizes(t, 'match') || !(args.length > 1 ? functions(args[1]) : BOT)) return null;
  for (const x of [ 'TypeError', 'SyntaxError' ]) a.throws(x);
  if (args.length > 1) replace(a, c, i, STRING, [ withFlags(t, 0), args[1] ]); else plain(a, args);
  for (const x of its) moves(a, x);
  for (const x of t.o) if (!its.includes(x) && known(x)) for (const k of [ 'source', 'flags' ]) converts(a, a.lookup(x, k));
  const made = OTHERS.RegExp(a, c, i, UNDEF, args, false);
  return made && joined(made, BOOLEAN, MAYBE_STRING, PLACE, NULL, withFlags(t, 0), list(a, i, MAYBE_STRING, 'texts'), matched(a, i), iterator(a, i, withFlags(matched(a, i), 0)));
};
for (const k of [ 'Map', 'Set', 'WeakMap', 'WeakSet' ]) OTHERS[k + '.prototype.*'] = (a, c, i, t, args) => {
  const its = t.o.filter(x => x.kind === 'host' && x.type === k), on = withFlags(t, 0, its), f = args.length ? functions(args[0]) : BOT;
  if (other(t) || !f || its.some(x => !x.held)) return null;
  a.throws('TypeError');
  if (!its.length) return BOT;
  // the ones making new ones from two
  if (k === 'Set' && args[0]?.o.some(x => x.kind === 'host' && x.type !== k || known(x) && a.has(x, 'has'))) return null;
  let r = BOT;
  for (const x of MEMBERS[k + '.prototype'][0].split(' ')) {
    const name = `${k}.prototype.${x}`;
    if (heap[name] && (x !== 'forEach' || f.o.length)) r = join(r, heap[name](a, c, i, on, x === 'forEach' ? [ f, ...args.slice(1) ] : args, false));
  }
  if (k === 'Set' && args[0]?.o.some(x => x.type === k)) {
    const made = a.collection(i.x.node, k);
    for (const x of [ ...its, ...args[0].o.filter(x => x.type === k) ]) { const v = x.held && !x.leaked ? a.read(x.held) : ANY; a.write(made.held, v); a.write(made.kept, v); }
    r = join(r, objOf(made));
  }
  return join(r, BOOLEAN);
};
OTHERS['Promise.prototype.*'] = (a, c, i, t, args) => {
  const its = t.o.filter(x => x.type === 'Promise');
  if (other(t) || t.o.some(x => !its.includes(x) && (x.leaked || known(x) && a.has(x, 'then')))) return null;
  a.throws('TypeError');
  let r = BOT;
  if (its.length) for (const x of [ 'then', 'catch', 'finally' ]) { const one = OTHERS['Promise.prototype.' + x](a, c, i, withFlags(t, 0, its), args); if (!one) return null; r = join(r, one); }
  return r;
};

// constructor makes another one, only Error's has a toString
for (const k of ERRORS) OTHERS[k + '.prototype.*'] = (a, c, i, t, args) => {
  const made = other(t) ? null : effects(a, c, i, k, t, args, false);
  if (!made || k !== 'Error') return made;
  const text = OTHERS['Error.prototype.toString'](a, c, i, t, args);
  return text && join(made, text);
};

OTHERS['Array.of'] ??= (a, c, i, t, args) => t.f & O || t.o.some(x => x !== a.clsOf(a.realm.globals.get('Array'))) ? null : list(a, i, joined(...args));
for (const k of [ 'String.fromCharCode', 'String.fromCodePoint', 'Number.parseInt', 'Number.parseFloat' ]) OTHERS[k] ??= (a, c, i, t, args) => { a.throws('TypeError'); a.throws('RangeError'); plain(a, args); return k[0] === 'S' ? STRING : NUMBER; };
// what the constructors have themselves: all of those that are there
for (const k in MEMBERS) if (/^[A-Z]/.test(k) && !k.includes('.') && !OTHERS[k + '.*']) OTHERS[k + '.*'] = (a, c, i, t, args) => {
  if (depth > 3 || t.o.some(x => x.kind === 'func')) return null;
  a.throws('TypeError');
  depth++;
  try {
    let r = BOT;
    for (const { v } of a.realm.globals.get(k)?.props.values() ?? []) if (v?.kind === 'function' && v.native && v !== a.realm.FunctionPrototype) {
      const one = effects(a, c, i, v.native, t, args);
      if (!one) return null;
      r = join(r, one);
    }
    return r;
  } finally { depth--; }
};
