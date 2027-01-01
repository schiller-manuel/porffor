// loops that find out while they run that they go over a map or set
import assert from 'node:assert';
import { AsyncLocalStorage } from 'node:async_hooks';

const one = Number(JSON.parse('1'));
const { all, pairs, first, rest, inner, defaults, until, seen } = JSON.parse('[1]').map(() => ({
  all(x) { const out = []; for (const y of x) out.push(y); return out; },
  pairs(x) { const out = []; for (const [ k, v ] of x) out.push(k, v); return out; },
  first(x) { const out = []; for (const [ k ] of x) out.push(k); return out; },
  rest(x) { const out = []; for (const [ k, ...more ] of x) out.push(k, more.length, more[0]); return out; },
  inner(x) { const out = []; for (const [ [ a, b ], [ , c ], d ] of x) out.push(a, b, c, d); return out; },
  defaults(x) { const out = []; for (const [ k = 'k', v = 'v', w = 'w' ] of x) out.push(k, v, w); return out; },
  until(x, end) { let n = 0; for (const y of x) { n++; if (y === end || y[0] === end) break; } return n; },
  seen(x, f) { const out = []; for (const [ k, v ] of x) { out.push(k); f(k, v); } return out; }
}))[0];
const same = (a, b) => assert.deepStrictEqual(a, b);
const made = list => JSON.parse('[1]').map(() => ({ map: new Map(list), set: new Set(list.map(x => x[0])) }))[0];

// what it gives
{
  let built = 'ab';
  for (let i = 0; i < 40; i++) built += String.fromCharCode(97 + i % 26 + one - 1);
  const o = { o: one }, s = Symbol('s'), values = [ 0, -0, NaN, 1.5, 2n ** 70n, 7n, 'text', 'zwei\u2603', built, s, o, null, undefined, true, [ 1, 2 ] ];
  const { map, set } = made(values.map(x => [ x, x ])), { map: turned } = made(values.map((x, i) => [ i, x ]));
  const keys = values.filter((x, i) => i !== 1);
  same(all(set), keys);
  // the last value a key was set to
  same(pairs(map), keys.flatMap((x, i) => [ x, i ? x : -0 ]));
  same(all(turned), values.map((x, i) => [ i, x ]));
  same(pairs(turned), values.flatMap((x, i) => [ i, x ]));
  same(first(turned), values.map((x, i) => i));
  same(rest(made([ [ 1, 2 ], [ 3, 4 ] ]).map), [ 1, 1, 2, 3, 1, 4 ]);
  same(inner(made([ [ [ 1, 2 ], 'xy' ], [ 'ab', [ 3, 4 ] ] ]).map), [ 1, 2, 'y', undefined, 'a', 'b', 4, undefined ]);
  same(defaults(made([ [ undefined, null ], [ 1, undefined ] ]).map), [ 'k', null, 'w', 1, 'v', 'w' ]);
  same(pairs(made([ [ 'ab' ], [ 'c' ], [ [ 5, 6, 7 ] ] ]).set), [ 'a', 'b', 'c', undefined, 5, 6 ]);
  same(pairs(made([ [ made([ [ 1, 2 ], [ 3, 4 ] ]).set ], [ made([ [ 1, 2 ], [ 3, 4 ] ]).map ] ]).set), [ 1, 3, [ 1, 2 ], [ 3, 4 ] ]);
  assert.throws(() => pairs(made([ [ 1 ] ]).set), TypeError);
  same([ all(made([]).set), pairs(made([]).map) ], [ [], [] ]);
  // every entry is an array of its own
  const entries = all(turned);
  assert(entries.every((x, i) => Array.isArray(x) && x !== all(turned)[i]));
  entries[0].push(1);
  same([ entries[0].length, entries[1].length ], [ 3, 2 ]);
}

// changes meanwhile
{
  const numbers = n => Array.from({ length: n }, (x, i) => [ i, i * 2 ]);
  for (const kind of [ 'map', 'set' ]) {
    const go = (list, f) => { const x = made(list)[kind]; return (kind === 'map' ? seen(x, k => f(x, k)) : all({ *[Symbol.iterator]() { for (const k of x) { f(x, k); yield k; } } })); };
    const put = (x, k) => kind === 'map' ? x.set(k, k) : x.add(k);
    same(go(numbers(6), (x, k) => x.delete(k)), [ 0, 1, 2, 3, 4, 5 ]);
    same(go(numbers(6), (x, k) => x.delete(k + 1)), [ 0, 2, 4 ]);
    same(go(numbers(6), (x, k) => x.delete(k - 1)), [ 0, 1, 2, 3, 4, 5 ]);
    same(go(numbers(3), (x, k) => { if (k < 40) put(x, k + 3); }), Array.from({ length: 43 }, (x, i) => i));
    same(go(numbers(3), (x, k) => { x.delete(k); if (k < 400) put(x, k + 3); }), Array.from({ length: 403 }, (x, i) => i));
    same(go(numbers(3), (x, k) => { if (k === 1) x.clear(); }), [ 0, 1 ]);
    same(go(numbers(3), (x, k) => { if (k === 1) { x.clear(); put(x, 7); put(x, 8); } }), [ 0, 1, 7, 8 ]);
    same(go(numbers(20), (x, k) => { if (k === 10) for (let i = 0; i < 300; i++) { put(x, 1000 + i); if (i % 3) x.delete(1000 + i); } if (k < 10) x.delete(k); }).length, 120);
    same(go(numbers(5), (x, k) => { if (k < 3) { x.delete(k); put(x, k + 10); } }), [ 0, 1, 2, 3, 4, 10, 11, 12 ]);
  }
  const { map } = made([ [ 1, 'a' ], [ 2, 'b' ] ]), got = [];
  seen(map, (k, v) => { got.push(v); map.set(2, 'c'); });
  same(got, [ 'a', 'c' ]);
}

// loops in loops, and ways out of them
{
  const { map, set } = made([ [ 1, 2 ], [ 3, 4 ], [ 5, 6 ] ]);
  const { nested, leave, caught } = JSON.parse('[1]').map(() => ({
    nested(a, b) { let s = ''; outer: for (const x of a) { for (const [ k, v ] of b) { if (k === 5) continue outer; s += String(x) + k + v + ' '; } } return s; },
    leave(a) { for (const x of a) for (const y of a) if (x !== y) return [ x, y ]; },
    caught(a) { const out = []; for (const x of a) { try { if (x === 3) throw x; out.push(x); } catch (e) { out.push([ e ]); } finally { out.push('-'); } } return out; }
  }))[0];
  same(nested(set, map), '112 134 312 334 512 534 ');
  same(nested(map, map), '1,212 1,234 3,412 3,434 5,612 5,634 ');
  same(leave(set), [ 1, 3 ]);
  same(caught(set), [ 1, '-', [ 3 ], '-', 5, '-' ]);
  same([ until(set, 3), until(map, 3), until(set, 9) ], [ 2, 2, 3 ]);
}

// where functions wait
{
  const { steps, waiting, late, slow } = JSON.parse('[1]').map(() => ({
    *steps(x) { for (const [ k, v ] of x) { const more = yield k; if (more) x.set(more, more); yield v; } },
    *waiting(x) { for (const [ a = yield 1, b = yield 2, c = yield 3 ] of x) yield [ a, b, c ]; },
    *late(x) { for (const y of x) { const n = yield 'next'; const [ k, v ] = y; yield [ n, k, v ]; } },
    async slow(x) { const out = []; for (const y of x) { out.push(y); await null; if (x.size < 20) x.add(y + x.size); } return out; }
  }))[0];
  const { map, set } = made([ [ 1, 'a' ], [ 2, 'b' ] ]), it = steps(map), got = [];
  for (let r = it.next(); !r.done; r = it.next(map.size < 9 && map.size + 10)) got.push(r.value);
  same(got, [ 1, 'a', 2, 'b', 12, 12, 13, 13, 14, 14, 15, 15, 16, 16, 17, 17, 18, 18 ]);
  const given = waiting(made([ [ undefined, 'b' ], [ 'a', undefined ] ]).map), answers = [];
  for (let r = given.next(), n = 0; !r.done; r = given.next('n' + n++)) answers.push(r.value);
  same(answers, [ 1, 3, [ 'n0', 'b', 'n1' ], 2, 3, [ 'a', 'n3', 'n4' ] ]);
  const parts = late(made([ [ 'a', 1 ], [ 'b', 2 ] ]).map), taken = [];
  for (let r = parts.next(), n = 0; !r.done; r = parts.next(n++)) taken.push(r.value);
  same(taken, [ 'next', [ 0, 'a', 1 ], 'next', [ 2, 'b', 2 ] ]);
  const sets = await Promise.all([ slow(set), slow(new Set([ 5 ])) ]);
  same([ sets[0].length, sets[1].length, sets[0].at(-1) === [ ...set ].at(-1) ], [ set.size, sets[1].length, true ]);
}

// a function that guesses an index is whole goes on in general code where one isn't
{
  const half = JSON.parse('0.5'), lists = at => {
    const table = [], list = [];
    for (let i = 0; i < 12; i++) { table.push(i * 3); list.push(i * one); }
    list[at] += half;
    return { table, list };
  };
  const total = (x, at) => {
    const { table, list } = lists(at);
    let n = 0, i = 0, s = '';
    for (const [ k, v ] of x) {
      n += table[list[i++]] ?? -9;
      for (const y of v) { n += table[list[i++]] ?? -7; s += String(k) + y + ' '; }
    }
    return s + n;
  };
  const halves = (x, at) => {
    const { table, list } = lists(at);
    let n = 0, i = 0;
    for (const y of x) { n += table[list[i++]] ?? -9; const [ k, v ] = y; n += table[list[i++]] ?? -5; if (k === 'e') return n; n += k.length + v; }
    return n;
  };
  const filled = (x, at) => {
    const { table, list } = lists(at);
    let i = 0, s = '';
    for (const [ k = table[list[i++]], v = table[list[i++]], w = table[list[i++]] ] of x) s += k + ',' + v + ',' + w + ' ';
    return s;
  };
  const { map, set } = JSON.parse('[1]').map(() => ({ map: new Map([ [ 'a', new Set([ 1, 2 ]) ], [ 'b', new Map([ [ 3, 4 ] ]) ], [ 'c', [ 5, 6 ] ] ]), set: new Set([ [ 'x', 'yz' ], [ 'u', [ 7 ] ] ]) }))[0];
  const all = [ 84, 'a1 a2 b3,4 c5 c6 ' ], few = [ 30, 'xy xz u7 ' ];
  for (let at = 0; at < 9; at++) {
    const lost = i => at < i ? at * 3 : 0;
    // the first of each round counts as -9, the others as -7
    const less = at => [ 0, 3, 5 ].includes(at) ? 9 : 7;
    same(total(map, at), all[1] + (all[0] - lost(8) - (at < 8 ? less(at) : 0)));
    same(total(set, at), few[1] + (few[0] - lost(5) - (at < 5 ? at % 3 ? 7 : 9 : 0)));
    const words = made([ [ 'ab', 10 ], [ 'cd', 20 ], [ 'e', 30 ] ]).map;
    same(halves(words, at), 79 - lost(6) - (at < 6 ? at % 2 ? 5 : 9 : 0));
    same(halves(new Set([ ...words ].slice(0, 2)), at), 52 - lost(4) - (at < 4 ? at % 2 ? 5 : 9 : 0));
    const given = [ 0, 3, 6, 9, 12, 15 ].map((x, i) => i === at ? undefined : x), [ a, b, c, d, e, f ] = given;
    same(filled(made([ [ undefined, undefined ], [ 'a', undefined ], [ null, 'b' ] ]).map, at), `${a},${b},${c} a,${d},${e} null,b,${f} `);
  }
}

// iterators of their own
{
  const made = JSON.parse('[1]').map(() => {
    class Odd extends Set { *[Symbol.iterator]() { for (const x of super.values()) if (x % 2) yield x; } }
    class Kept extends Map { get [Symbol.iterator]() { kept++; return super.entries; } }
    class Plain extends Map { more() { return this.size + 1; } }
    let kept = 0;
    return { odd: new Odd([ 1, 2, 3 ]), kept: new Kept([ [ 1, 2 ] ]), plain: new Plain([ [ 1, 2 ], [ 3, 4 ] ]), own: new Set([ 1, 2 ]), named: new Map([ [ 5, 6 ] ]), count: () => kept };
  })[0];
  same(all(made.odd), [ 1, 3 ]);
  same([ all(made.kept), made.count() ], [ [ [ 1, 2 ] ], 1 ]);
  same([ pairs(made.kept), made.count() ], [ [ 1, 2 ], 2 ]);
  same(pairs(made.plain), [ 1, 2, 3, 4 ]);
  made.named.name = 'x';
  same(pairs(made.named), [ 5, 6 ]);
  made.own[Symbol.iterator] = function () { return [ this.size, 'own' ].values(); };
  same([ all(made.own), all(made.named) ], [ [ 2, 'own' ], [ [ 5, 6 ] ] ]);
  made.own[Symbol.iterator] = undefined;
  assert.throws(() => all(made.own), TypeError);
  delete made.own[Symbol.iterator];
  same(all(made.own), [ 1, 2 ]);
}

// those of the language replaced: for all there are, until it's as before
{
  const { map, set } = made([ [ 1, 2 ], [ 3, 4 ] ]), before = () => { same(pairs(map), [ 1, 2, 3, 4 ]); same(all(set), [ 1, 3 ]); };
  const kinds = JSON.parse('[1]').flatMap(() => [ [ Map, map ], [ Set, set ] ]), iterators = kinds.map(([ C, x ]) => Object.getPrototypeOf(x.values()));
  before();
  const { [Symbol.iterator]: values } = Set.prototype, { [Symbol.iterator]: entries } = Map.prototype;
  Set.prototype[Symbol.iterator] = function* () { yield 'set'; };
  same([ all(set), pairs(map) ], [ [ 'set' ], [ 1, 2, 3, 4 ] ]);
  Map.prototype[Symbol.iterator] = function* () { yield [ 'map', 0 ]; };
  Set.prototype[Symbol.iterator] = values;
  same([ all(set), pairs(map) ], [ [ 1, 3 ], [ 'map', 0 ] ]);
  Map.prototype[Symbol.iterator] = entries;
  before();

  for (const [ i, steps ] of iterators.entries()) {
    const x = kinds[i][1], { next } = steps, log = [];
    steps.next = function () { const r = next.call(this); log.push(r.done); return r; };
    assert.strictEqual(all(x).length, 2);
    same(log, [ false, false, true ]);
    steps.next = next;
    before();
    assert.strictEqual(log.length, 3);
  }
  for (const [ i, steps ] of iterators.entries()) {
    const x = kinds[i][1];
    let left = 0;
    steps.return = function () { left++; return {}; };
    same([ until(x, 1), left, all(x).length, left ], [ 1, 1, 2, 1 ]);
    delete steps.return;
    same([ until(x, 1), left ], [ 1, 1 ]);
    before();
  }
  // in what all iterators have
  const top = Object.getPrototypeOf(iterators[0]);
  let left = 0;
  top.return = () => { left++; return {}; };
  same([ until(set, 1), until(map, 1), left ], [ 1, 1, 2 ]);
  delete top.return;
  same([ until(set, 1), until(map, 1), left ], [ 1, 1, 2 ]);
  before();
  const asked = [], above = Object.getPrototypeOf(top);
  Object.setPrototypeOf(top, new Proxy({}, { has(o, key) { asked.push('has', key); return false; }, get(o, key) { asked.push(key); } }));
  same([ all(set).length, all(map).length, asked ], [ 2, 2, [] ]);
  same([ until(set, 1), until(map, 1), asked ], [ 1, 1, [ 'return', 'return' ] ]);
  Object.setPrototypeOf(top, above);
  before();

  for (const [ C, x ] of kinds) {
    const own = Object.getOwnPropertyDescriptor(C.prototype, Symbol.iterator);
    let asked = 0;
    Object.defineProperty(C.prototype, Symbol.iterator, { configurable: true, get() { asked++; return own.value; } });
    same([ all(x).length, asked ], [ 2, 1 ]);
    delete C.prototype[Symbol.iterator];
    assert.throws(() => all(x), TypeError);
    Object.defineProperty(C.prototype, Symbol.iterator, own);
    before();
  }
}

// what the language goes over for the program
{
  const { map, set } = made([ [ 'a', 1 ], [ 'b', 2 ] ]), { of } = JSON.parse('[1]').map(() => ({ of: { from: x => Array.from(x), entries: x => Object.fromEntries(x), set: x => new Set(x), map: x => new Map(x), list: x => [ ...x ], max: x => Math.max(...x) } }))[0];
  same([ of.from(set), of.from(map), of.entries(map), [ ...of.set(set) ], [ ...of.set(map).keys() ][1], [ ...of.map(map) ], of.list(set), of.list(map) ],
    [ [ 'a', 'b' ], [ [ 'a', 1 ], [ 'b', 2 ] ], { a: 1, b: 2 }, [ 'a', 'b' ], [ 'b', 2 ], [ [ 'a', 1 ], [ 'b', 2 ] ], [ 'a', 'b' ], [ [ 'a', 1 ], [ 'b', 2 ] ] ]);
  assert.strictEqual(of.max(made([ [ 1 ], [ 5 ], [ 2 ] ]).set), 5);

  // its own functions go over what a collection holds, whatever the program says that is
  const held = JSON.parse('[1]').map(() => ({ set: new Set([ 1, 2, 3 ]), other: new Set([ 3, 4 ]), map: new Map([ [ 1, 'a' ] ]) }))[0], a = new AsyncLocalStorage(), b = new AsyncLocalStorage();
  const steps = [ held.set, held.map ].map(x => Object.getPrototypeOf(x.keys())), nexts = steps.map(x => x.next), ways = [ Set, Map ].map(C => C.prototype[Symbol.iterator]);
  const got = [], note = (...x) => { got.push(x.slice(0, 2).join()); }, text = x => { let s = ''; x.forEach(y => { s += y; }); return s; };
  const asked = () => { throw new Error('asked'); };
  Set.prototype[Symbol.iterator] = Map.prototype[Symbol.iterator] = asked;
  const { set: one, other: two } = held;
  got.push(text(one.union(two)), text(one.intersection(two)), text(one.difference(two)), text(one.symmetricDifference(two)), one.isSubsetOf(two), one.isSupersetOf(two), one.isDisjointFrom(two));
  got.push(a.run(1, () => b.run(2, () => a.getStore() + b.getStore())));
  for (const x of steps) x.next = asked;
  one.forEach(note);
  held.map.forEach(note);
  steps.forEach((x, i) => { x.next = nexts[i]; });
  [ Set, Map ].forEach((C, i) => { C.prototype[Symbol.iterator] = ways[i]; });
  same(got, [ '1234', '3', '12', '124', false, false, false, 3, '1,1', '2,2', '3,3', 'a,1' ]);
}

console.log('ok');
