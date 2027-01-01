// array methods on something that may be an array: arrays run the loop in place, everything else keeps its call
const failed = [];
const same = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};
const errorOf = fn => {
  try { fn(); } catch (e) { return e.constructor.name; }
  return 'none';
};

const all = (list, k) => {
  let sum = '';
  const nothing = list.forEach(x => { sum += x; });
  return [
    nothing, sum, list.map(x => x + k), list.filter((x, i) => x !== 2 && i < 9), list.reduce((a, x) => a + x, ''), list.reduce((a, x) => a + x),
    list.some(x => x > 2), list.every(x => x > 2), list.find(x => x > 1), list.findIndex(x => x > 1)
  ];
};
same('array', all([ 1, 2, 3 ], 1), [ undefined, '123', [ 2, 3, 4 ], [ 1, 3 ], '123', 6, true, false, 2, 1 ]);
same('holes', all([ 1, , 3 ], 1), [ undefined, '13', [ 2, , 4 ], [ 1, 3 ], '13', 4, true, false, 3, 2 ]);
same('typed array', all(new Uint8Array([ 1, 2, 3 ]), 1).map(x => typeof x === 'object' ? Array.from(x) : x), [ undefined, '123', [ 2, 3, 4 ], [ 1, 3 ], '123', 6, true, false, 2, 1 ]);

// lists with methods of their own
const own = [ 1, 2, 3 ];
own.map = () => 'own map';
own.reduce = function (cb, first) { return this.length + ',' + cb.length + ',' + first; };
same('own methods', all(own, 1), [ undefined, '123', 'own map', [ 1, 3 ], '3,2,', '3,2,undefined', true, false, 2, 1 ]);
class List extends Array {
  map(cb) { return 'List' + super.map(cb).length; }
  some(cb, that) { return [ this.length, cb.length, that ]; }
}
same('subclass', all(List.of(1, 2, 3), 1), [ undefined, '123', 'List3', [ 1, 3 ], '123', 6, [ 3, 1, null ], false, 2, 1 ]);
same('subclass filter', [ (x => x.filter(y => y > 1))(List.of(1, 2)) ].map(x => [ x instanceof List, x.length ]), [ [ true, 1 ] ]);
class Items {
  constructor(...items) { this.items = items; }
  forEach(cb) { for (const x of this.items) cb.call(this, x); return 'did'; }
  map(cb, that) { return new Items(...this.items.map(cb, that)); }
}
const doubled = list => { const out = []; const did = list.forEach(x => { out.push(x); }); return [ did, out, list.map(x => x * 2) ]; };
same('class with the names', doubled(new Items(1, 2)), [ 'did', [ 1, 2 ], { items: [ 2, 4 ] } ]);
same('the array after it', doubled([ 1, 2 ]), [ undefined, [ 1, 2 ], [ 2, 4 ] ]);
const later = [ 1, 2 ];
same('own method given later', [ doubled(later)[2], (later.map = () => 5, doubled(later)[2]), (delete later.map, doubled(later)[2]) ], [ [ 2, 4 ], 5, [ 2, 4 ] ]);
const other = [ 1, 2 ];
Object.setPrototypeOf(other, { map: () => 'other', forEach: () => 'each' });
same('other prototype', doubled(other), [ 'each', [], 'other' ]);
same('null prototype', errorOf(() => doubled(Object.setPrototypeOf([ 1 ], null))), 'TypeError');

const entries = (list, that) => { const out = []; list.forEach((v, k) => { out.push(k, v); }); list.forEach(function (v) { out.push(this.t, v); }, that); return out; };
same('Map', entries(new Map([ [ 1, 2 ], [ 3, 4 ] ]), { t: 7 }), [ 1, 2, 3, 4, 7, 2, 7, 4 ]);
same('Set', entries(new Set([ 5 ]), { t: 8 }), [ 5, 5, 8, 5 ]);
same('array with that', entries([ 5, 6 ], { t: 9 }), [ 0, 5, 1, 6, 9, 5, 9, 6 ]);
same('arguments', (function () { return [ errorOf(() => 0), Array.prototype.map.call(arguments, x => x + 1) ]; })(1, 2), [ 'none', [ 2, 3 ] ]);
same('no list', [ null, undefined, 1, 'abc', {}, { forEach: 1 }, () => 1 ].map(x => errorOf(() => doubled(x))), Array(7).fill('TypeError'));
same('nothing to start with', [ errorOf(() => all([], 1)), (x => x.reduce((a, b) => a + b, 4))([]) ], [ 'TypeError', 4 ]);

// what the callback sees
const sees = list => [
  list.map(function () { return arguments.length; }), list.map((...x) => x.length), list.map((x, i, l) => l === list && i), list.map(() => 1),
  list.map((x, i = 9, l = 0, more = 'm') => i + more), list.map(({ v = 'none' }) => v), list.reduce(function () { return arguments.length; }, 0),
  list.reduce((...x) => x.length, 0), list.map(function me(x) { return typeof me + me.length; }), list.map(function () { return typeof this; }, 'that')
];
same('arguments of the callback', sees([ 'a', { v: 1 } ]), [ [ 3, 3 ], [ 3, 3 ], [ 0, 1 ], [ 1, 1 ], [ '0m', '1m' ], [ 'none', 1 ], 4, 4, [ 'function1', 'function1' ], [ 'object', 'object' ] ]);
const names = [];
const asks = { map(cb) { names.push(cb.name, cb.length, typeof cb.prototype); return this; } };
const plus = list => { list.map((a, b) => a + b); list.map(function named(a) { return a; }); list.map(async x => x); };
plus(asks);
plus([ 1 ]);
same('what a method sees of the callback', names, [ '', 2, 'undefined', 'named', 1, 'object', '', 1, 'undefined' ]);
class Holder {
  constructor() { this.k = 10; }
  arrows(list) { return list.map(x => x + this.k); }
  functions(list) { return list.map(function (x) { return x + this.k; }, this); }
  literal(list) { return list.map(function (x) { return x + this.k; }, { k: 20 }); }
  deep(list) { return list.map(function (x) { return [ x ].map(y => y + this.k); }, this); }
}
same('this', [ 'arrows', 'functions', 'literal', 'deep' ].map(x => new Holder()[x]([ 1 ])), [ [ 11 ], [ 11 ], [ 21 ], [ [ 11 ] ] ]);
const groups = list => list.reduce((map, x) => map.set(x % 2, (map.get(x % 2) ?? 0) + x), new Map());
same('start value', [ ...groups([ 1, 2, 3 ]) ], [ [ 1, 4 ], [ 0, 2 ] ]);
same('start values of literals', [ (x => x.reduce((o, y) => { o[y] = 1; return o; }, {})), x => x.reduce((o, y) => { o.push(y, y); return o; }, []), x => x.reduce((o, y) => o + y, `n`), x => x.reduce((o, y) => o + y, -1) ].map(f => f([ 1, 2 ])), [ { 1: 1, 2: 1 }, [ 1, 1, 2, 2 ], 'n12', 2 ]);
const order = [];
const step = (x, y) => { order.push(x); return y; };
const ordered = f => { order.length = 0; f(); return [ ...order ]; };
same('order', [ ordered(() => step('list', [ 3, 4 ]).map(x => step(x, x), step('that', 1))), ordered(() => step('list', new Items(3)).map(x => step(x, x), step('that', 1))) ], [ [ 'list', 'that', 3, 4 ], [ 'list', 'that', 3 ] ]);

// lists that change, loops that end early, loops in loops
const grows = list => { const seen = []; list.forEach((x, i) => { seen.push(x); if (i < 3) list.push(x * 2); }); return seen; };
same('list grows', grows([ 1, 2 ]), [ 1, 2 ]);
const shrinks = list => { const seen = []; list.forEach(x => { seen.push(x); list.pop(); }); return seen; };
same('list shrinks', shrinks([ 1, 2, 3, 4 ]), [ 1, 2 ]);
const changes = list => list.map((x, i) => { if (i === 0) list.map = () => 'too late'; return x; });
same('gets a method while it runs', [ changes([ 1, 2 ]), changes([ 3 ]) ], [ [ 1, 2 ], [ 3 ] ]);
const stops = list => { let seen = 0; try { list.forEach(x => { seen++; if (x === 2) throw new RangeError('stop'); }); } catch (e) { return [ seen, e.message ]; } return seen; };
same('throws', [ stops([ 1, 2, 3 ]), stops([ 1, 3 ]) ], [ [ 2, 'stop' ], 2 ]);
const returns = list => { for (const x of list) { const found = x.find(y => { for (const z of y) if (z === 3) return true; }); if (found) return found; } };
same('returns', returns([ [ [ 1 ], [ 2 ] ], [ [ 4 ], [ 5, 3 ] ] ]), [ 5, 3 ]);
const table = rows => rows.map((row, y) => row.map((cell, x) => cell + x * y)).filter(row => row.some(x => x > 5)).map(row => row.reduce((a, b) => a + b));
same('nested', table([ [ 1, 2 ], [ 5, 6 ], [ 3, 4 ] ]), [ 12, 9 ]);
const chain = o => o.a.b.map(x => x.c).filter(x => x).length + (o.a?.b.map(x => x).length ?? 0);
same('chains', chain({ a: { b: [ { c: 1 }, { c: 0 } ] } }), 3);
const closures = list => { const out = []; list.forEach((x, i) => { out.push(() => x + i); }); return out.map(f => f()); };
same('closures', closures([ 1, 2, 3 ]), [ 1, 3, 5 ]);
const conditional = (list, k) => k ? list.map(x => x + k) : list && list.filter(x => x);
same('in conditions', [ conditional([ 1, 0 ], 2), conditional([ 1, 0 ], 0), conditional(null, 0) ], [ [ 3, 2 ], [ 1 ], null ]);

(async () => {
  const wait = list => Promise.all(list.map(async (x, i) => { await null; return x * i; }));
  same('async', [ await wait([ 1, 2, 3 ]), (await wait([])).length ], [ [ 0, 2, 6 ], 0 ]);
  const inAsync = async list => { let k = 1; const a = list.map(x => x + k); k = await 5; return [ a, list.map(x => x + k) ]; };
  same('in an async function', await inAsync([ 1 ]), [ [ 2 ], [ 6 ] ]);
  const gen = function* (list) { yield* list.map(x => x + 1); yield list.some(x => x === 1); };
  same('in a generator', [ ...gen([ 1, 2 ]) ], [ 2, 3, true ]);
  const generators = list => list.map(function* (x) { yield x; yield x + 1; }).map(x => [ ...x ]);
  same('generator as the callback', generators([ 1, 5 ]), [ [ 1, 2 ], [ 5, 6 ] ]);

  // at the end, it counts for all lists after it
  const species = class extends Array {};
  Array.prototype.constructor = species;
  const made = (list => list.map(x => x + 1))([ 1, 2 ]), kept = (list => list.filter(x => x > 1))([ 1, 2 ]);
  delete Array.prototype.constructor;
  Array.prototype.constructor = Array;
  same('another constructor for all arrays', [ made instanceof species, kept instanceof species, made.length, kept.length ], [ true, true, 2, 1 ]);

  if (failed.length > 0) throw new Error(failed.join('\n'));
})();
