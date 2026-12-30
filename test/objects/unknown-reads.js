// o.x at a place that sees many objects: shapes that change, getters, prototypes, dictionaries, what isn't an object
let failed = 0;
const is = (what, got, want) => { if (got !== want) { failed++; console.log(`${what}: ${got} instead of ${want}`); } };
const show = x => typeof x === 'string' ? `'${x}'` : Object.is(x, -0) ? '-0' : typeof x === 'symbol' ? x.toString() : typeof x === 'bigint' ? x + 'n' : Array.isArray(x) ? `[${x.map(show).join(' ')}]` : typeof x === 'object' && x ? `{${Object.keys(x)}}` : String(x);
const people = JSON.parse('[{"name":"Ann","age":30},{"name":"Bob","age":25,"tags":["x"]},{"age":41,"name":"Cyd"},{"name":"Dan","age":19}]');

// the same reads in a loop, a callback and over an iterator
const reads = {
  loop: a => { const r = []; for (let i = 0; i < a.length; i++) { const o = a[i]; r.push(o.x); } return r; },
  twice: a => { const r = []; for (let i = 0; i < a.length; i++) { const o = a[i]; r.push([ o.x, o.y, o.x ]); } return r; },
  inner: a => { const r = []; for (let i = 0; i < a.length; i++) r.push(a[i].x); return r; },
  callback: a => a.map(o => o.x),
  destructured: a => { const r = []; for (const { x } of a) r.push(x); return r; },
  each: a => { const r = []; for (const o of a) r.push(o.x); return r; },
  optional: a => a.map(o => o?.x),
  checked: a => { const r = []; for (const o of a) { if (o === undefined || o === null) continue; r.push(o.x); } return r; },
};
const all = (a, skip = '') => {
  const got = {};
  for (const name of Object.keys(reads)) {
    if (skip.includes(name)) continue;
    let r;
    try { r = show(reads[name](a)); } catch (e) { r = e.constructor.name; }
    (got[r] ??= []).push(name);
  }
  return Object.entries(got).map(([ k, v ]) => `${v.join('+')}: ${k}`).join(' | ');
};
const both = (what, a, want) => {
  for (let i = 0; i < 3; i++) is(what, all(a, 'twice'), `loop+inner+callback+destructured+each+optional+checked: ${show(want)}`);
};

both('values of every type', [ { x: 1 }, { x: -0 }, { x: NaN }, { x: 'text' }, { x: 'é' }, { x: 'тест' }, { x: true }, { x: null }, { x: undefined }, { x: 10n }, { x: 2n ** 70n }, { x: Symbol.iterator }, { x: [ 1 ] } ],
  [ 1, -0, NaN, 'text', 'é', 'тест', true, null, undefined, 10n, 2n ** 70n, Symbol.iterator, [ 1 ] ]);
both('missing', [ {}, { y: 1 }, { x: 1 }, Object.create(null), JSON.parse('{}') ], [ undefined, undefined, 1, undefined, undefined ]);
const shapes = Array.from({ length: 40 }, (_, i) => { const o = {}; for (let j = 0; j < i; j++) o['k' + j] = j; o.x = i; o.after = -i; return o; });
both('forty shapes', shapes, shapes.map((_, i) => i));
const wide = Array.from({ length: 6 }, (_, i) => { const o = {}; for (let j = 0; j < 55 + i * 3; j++) o['w' + j] = j; o.x = 'wide' + i; return o; });
both('more than 64 properties', wide, wide.map((_, i) => 'wide' + i));
const hidden = value => ({ value, writable: true, configurable: true });
const some = i => i % 3 === 0 ? {} : i % 3 === 1 ? () => i : [ i ];
const many = Array.from({ length: 24 }, (_, i) => {
  const o = some(i);
  for (let j = 0; j < 54 + i; j++) Object.defineProperty(o, 'm' + j, hidden(j));
  return Object.defineProperty(o, 'x', hidden('many' + i));
});
both('more than 64 properties, as in classes', many, many.map((_, i) => 'many' + i));
both('two of those', [ many[3], many[18], many[3], many[21] ], [ 'many3', 'many18', 'many3', 'many21' ]);
// a place has no room for where they are from the 228th on
const far = Array.from({ length: 48 }, (_, i) => {
  const o = some(i);
  for (let j = 0; j < 216 + (i >> 1); j++) Object.defineProperty(o, 'm' + j, hidden(j));
  return Object.defineProperty(o, 'x', i % 7 === 6 ? { get: () => 'far' + i } : hidden('far' + i));
});
both('more than 227 properties', far, far.map((_, i) => 'far' + i));
for (let i = 0; i < 47; i++) both('next to each other', [ far[i], far[i + 1], many[i % 24], far[i] ], [ 'far' + i, 'far' + (i + 1), 'many' + i % 24, 'far' + i ]);
// so many other reads that the cache all places share forgets them, but not the place itself
const letters = o => [ o.a, o.b, o.c, o.d, o.e, o.f, o.g, o.h, o.i, o.j, o.k, o.l, o.m, o.n, o.o, o.p, o.q, o.r, o.s, o.t, o.u, o.v, o.w ].filter(x => x !== undefined).length;
const alone = [ many[10], many[11], far[47] ];
for (let round = 0; round < 3; round++) {
  both('shared cache full', alone, [ 'many10', 'many11', 'far47' ]);
  let found = 0;
  for (let i = 0; i < 400; i++) found += letters({ ['only' + i]: i, w: 1 });
  is('letters', found, 400);
}
const words = Array.from({ length: 3 }, (_, i) => { const o = some(i); for (let j = 0; j < 100; j++) o[`word${j * 7 % 100}`] = j; o.x = i; return o; });
both('dictionaries', words, [ 0, 1, 2 ]);
const without = [ { x: 1, y: 2 }, { x: 1, y: 2 }, { y: 2, x: 3 } ];
delete without[0].x; delete without[2].y;
both('deleted', without, [ undefined, 1, 3 ]);

class A { get x() { return this.v * 2; } constructor(v) { this.v = v; } }
class B extends A { }
class C extends B { get x() { return super.x + 1; } }
both('getters', [ new A(1), new B(2), new C(3), { get x() { return 'own'; } }, { x: 5 } ], [ 2, 4, 7, 'own', 5 ]);
const base = { x: 'base' }, middle = Object.create(base), low = Object.create(middle);
both('inherited', [ base, middle, low, { __proto__: base, x: 'own' } ], [ 'base', 'base', 'base', 'own' ]);
middle.x = 'middle';
both('inherited, then hidden', [ base, middle, low ], [ 'base', 'middle', 'middle' ]);
delete middle.x;
both('and visible again', [ base, middle, low ], [ 'base', 'base', 'base' ]);
Object.prototype.x = 'everywhere';
both('in Object.prototype', [ {}, { x: 1 }, Object.create(null), 5, 'text', [], () => 1 ], [ 'everywhere', 1, undefined, 'everywhere', 'everywhere', 'everywhere', 'everywhere' ]);
delete Object.prototype.x;
both('gone from Object.prototype', [ {}, { x: 1 }, 5, 'text', [], () => 1 ], [ undefined, 1, undefined, undefined, undefined, undefined ]);
const fn = () => 1, list = [ 1, 2 ];
fn.x = 'function'; list.x = 'array';
both('what isn\'t a plain object', [ fn, list, new Map(), /a/, new Date(0), new Proxy({}, { get: (_, k) => 'proxy ' + k }), new Proxy({ x: 'through' }, {}), true, Symbol.iterator, 5n, Object('boxed') ],
  [ 'function', 'array', undefined, undefined, undefined, 'proxy x', 'through', undefined, undefined, undefined, undefined ]);
for (const nothing of [ null, undefined ]) {
  is('nothing', all([ { x: 1 }, nothing, { x: 2 } ]), 'loop+twice+inner+callback+destructured+each: TypeError | optional: [1 undefined 2] | checked: [1 2]');
}
const text = f => { try { return f(); } catch (e) { return e.message; } };
is('which property', text(() => [ null ].map(o => o.name)).includes('name') + '', 'true');
const frozen = [ Object.freeze({ x: 1 }), Object.seal({ x: 2 }), Object.preventExtensions({ x: 3 }), Object.defineProperty({}, 'x', { value: 4 }) ];
both('frozen', frozen, [ 1, 2, 3, 4 ]);

// objects that change between two reads at the same place
const seen = [];
for (let r = 0; r < 4; r++) {
  const o = JSON.parse('{"a":1,"b":2}');
  for (let i = 0; i < 6; i++) {
    seen.push(o.b);
    if (i === 0) o.b = 'text'; else if (i === 1) o.c = 1; else if (i === 2) delete o.a; else if (i === 3) Object.defineProperty(o, 'b', { get() { return this.c + 10; } }); else delete o.b;
  }
}
is('changing', seen.map(show).join(), Array(4).fill("2,'text','text','text',11,undefined").join());
const changed = JSON.parse('[{"x":1},{"x":1},{"x":1}]').map((o, i, a) => { if (i < 2) a[i + 1].x = o.x + 'y'; return o.x; });
is('changed by the callback', show(changed), "[1 '1y' '1yy']");
const order = [];
people.map(({ name, age }) => { order.push(name, age); });
people.forEach(p => { p.more = p.name + p.age; delete p.age; });
is('after new ones', people.map(p => `${p.more} ${p.age}`).join() + order.length, 'Ann30 undefined,Bob25 undefined,Cyd41 undefined,Dan19 undefined8');

// first use of the place with something else than later
const place = o => { let s = 0; for (let i = 0; i < 3; i++) s = o.x; return s; };
is('one place', show([ 1, { x: 1 }, { x: 2, y: 1 }, [], { y: 1, x: 3 }, { get x() { return 4; } }, { x: 5 } ].map(place)), '[undefined 1 2 undefined 3 4 5]');
is('compared', people.filter(p => p === people[1] || p.name === 'Dan').map(p => p.name).join(), 'Bob,Dan');
const kept = [];
for (const p of people) { kept.push(p); if (p.name === 'Bob') kept.unshift(p); }
is('kept', kept.map(p => p.name).join(), 'Bob,Ann,Bob,Cyd,Dan');
const swap = JSON.parse('[{"x":3},{"x":1},{"x":2}]');
for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) if (swap[j].x > swap[j + 1].x) { const t = swap[j]; swap[j] = swap[j + 1]; swap[j + 1] = t; }
is('swapped', show(swap.map(o => o.x)), '[1 2 3]');
// more shapes than there are numbers for. The last ones come first, to a place that knows none yet
const last = Array.from({ length: 36000 }, (_, i) => { const o = { ['only this' + i]: 0 }; o.x = i; return o; }).reverse();
is('out of shapes', last.map(o => o.x).findIndex((x, i) => x !== 35999 - i), -1);
if (failed) throw new Error(`${failed} wrong`);
