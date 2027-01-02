// Object.create remembers the prototypes it was called with, by address
let checks = 0;
const same = (got, want, what) => {
  checks++;
  if (!Object.is(got, want)) throw new Error(`${what}: got ${String(got)}, want ${String(want)}`);
};
const many = process.argv.length < 9 ? 1 : 0;
const hidden = x => { const o = JSON.parse('{}'); o['k' + many] = x; return o['k' + many]; };
const create = hidden((p, d) => d === undefined ? Object.create(p) : Object.create(p, d));
const churn = n => { let l = []; for (let i = 0; i < n; i++) l.push({ a: i, b: [ i ] }); return l.length; };

// what it remembers stays its own
{
  const kept = [], text = i => `{${[ ...'abcdefgh' ].slice(0, i % 8 + 1).map(k => `"${k}":"${k}${i}"`).join()}}`;
  const first = create(null);
  same(first.a, undefined, 'first'); first.a = 1; first.b = 2;
  same(JSON.stringify(first), '{"a":1,"b":2}', 'first');
  for (let i = 0; i < 400; i++) {
    kept.push(JSON.parse(text(i)));
    if (i % 4 === 0) churn(20);
    if (i > 200) same(create({ i }).i, i, 'inherited');
  }
  kept.forEach((o, i) => { same(JSON.stringify(o), text(i), 'untouched'); same(o.toString === Object.prototype.toString, true, 'untouched'); });
}

// null
const bare = [];
for (let i = 0; i < 40; i++) {
  const o = create(null);
  same(Object.getPrototypeOf(o), null, 'prototype');
  same(o.toString, undefined, 'nothing inherited');
  same('toString' in o, false, 'nothing in it');
  for (let j = 0; j < i % 13; j++) o['key' + j] = i * 100 + j;
  o.constructor = i;
  o.__proto__ = 'own';
  same(Object.getPrototypeOf(o), null, 'prototype stays');
  bare.push(o);
}
bare.forEach((o, i) => {
  same(Object.keys(o).length, i % 13 + 2, 'keys');
  same(o.constructor, i, 'constructor');
  same(o.__proto__, 'own', '__proto__');
  for (let j = 0; j < i % 13; j++) same(o['key' + j], i * 100 + j, 'value');
});

// more of them than it remembers, again and again
const protos = [];
for (let i = 0; i < 30; i++) {
  const p = i % 3 === 0 ? create(protos[i - 1] ?? null) : i % 3 === 1 ? { base: i } : hidden(class { get base() { return i; } }).prototype;
  p['own' + i] = i;
  protos.push(p);
}
for (let round = 0; round < 5; round++) for (let i = 0; i < 30; i++) {
  const o = create(protos[i]);
  same(Object.getPrototypeOf(o), protos[i], 'prototype');
  same(Object.keys(o).length, 0, 'empty');
  same(o['own' + i], i, 'inherited');
  same(o['own' + (i + 1) % 30], undefined, 'not inherited');
  o.x = round; o['own' + i] = 'mine';
  same(o.x, round, 'x');
  same(o['own' + i], 'mine', 'covered');
  same(protos[i]['own' + i], i, 'prototype unchanged');
  same(protos[i].isPrototypeOf?.(o) ?? true, true, 'isPrototypeOf');
}

// prototypes that die, others stand where they were
const read = o => o.name;
let kept = [];
for (let i = 0; i < 400; i++) {
  const p = i % 2 ? { name: 'n' + i, rest: i } : { rest: i, name: 'n' + i };
  const a = create(p), b = create(p);
  a.own = i;
  same(read(a), 'n' + i, 'name of a');
  same(read(b), 'n' + i, 'name of b');
  same(a.rest, i, 'rest');
  p.name = 'changed';
  same(read(a), 'changed', 'changed');
  same(read(b), 'changed', 'changed');
  p.late = i;
  same(b.late, i, 'added late');
  delete p.rest;
  same(a.rest, undefined, 'deleted');
  same('rest' in b, false, 'deleted');
  if (i % 50 === 0) kept.push([ i, p, a, b ]);
  if (i % 40 === 0) churn(500);
}
for (const [ i, p, a, b ] of kept) {
  same(Object.getPrototypeOf(a), p, 'kept prototype');
  same(Object.getPrototypeOf(b), p, 'kept prototype');
  same(a.own, i, 'kept value');
  same(read(b), 'changed', 'kept name');
  same(a.late, i, 'kept late');
}

// objects of several prototypes in turn, read at one place
const others = [];
for (let i = 0; i < 24; i++) {
  const p = i % 4 === 0 ? { name: 'p' + i } : i % 4 === 1 ? { x: 0, name: 'p' + i } : i % 4 === 2 ? { x: 0, y: 0, name: 'p' + i } : { x: 0, y: 0, z: 0 };
  others.push([ p, create(p), i % 4 === 3 ? undefined : 'p' + i ]);
}
for (let round = 0; round < 6; round++) for (const x of others) {
  same(read(x[1]), x[2], 'in turn');
  const o = create(x[0]);
  same(read(o), x[2], 'in turn, new');
  if (round > 3) x[1] = o;
}

// what stands where something else was before
const filled = [];
for (let i = 0; i < 600; i++) {
  const p = { name: 'q' + i }, o = create(p), l = [ i, i + 1 ], a = create(l);
  same(read(o), 'q' + i, 'object');
  same(a.length, 2, 'list'); same(a[1], i + 1, 'list'); same(Object.getPrototypeOf(a), l, 'list');
  const eight = [ p, p, p, p, p, p, p, p ], grown = [];
  for (let j = 0; j < 8; j++) grown.push(p);
  same(read(create(p)), 'q' + i, 'again');
  if (i % 3 === 0) filled.push([ p, eight, grown, 'some text of sixty letters'.padEnd(60, String(i)) ]);
  if (filled.length > 60) filled.shift();
}
filled.forEach(([ p, eight, grown, text ]) => {
  same(eight.every(x => x === p), true, 'eight'); same(grown.every(x => x === p), true, 'grown');
  same(text.length, 60, 'text'); same(text.startsWith('some text of sixty letters'), true, 'text');
});

// what isn't a plain object
const list = [ 1, 2, 3 ], fn = hidden(function named(a, b) {}), text = new String('abc'), log = [];
const proxy = new Proxy({ seen: 1 }, { get(t, k) { log.push(String(k)); return t[k]; } });
for (let i = 0; i < 6; i++) {
  const a = create(list), f = create(fn), s = create(text), x = create(proxy), o = create(Object.prototype), l = create(Array.prototype);
  same(a.length, 3, 'length of a list'); same(a[1], 2, 'element of a list'); same(Array.isArray(a), false, 'no list');
  same(f.name, 'named', 'name of a function'); same(f.length, 2, 'length of a function'); same(typeof f, 'object', 'no function');
  same(s.length, 3, 'length of a text'); same(s[2], 'c', 'letter');
  same(x.seen, 1, 'through a proxy');
  same(o.hasOwnProperty('a'), false, 'plain'); o.a = 1; same(o.hasOwnProperty('a'), true, 'plain'); same(JSON.stringify(o), '{"a":1}', 'plain');
  same(l.length, 0, 'length of Array.prototype'); l.push(i, 7); same(l.length, 2, 'push'); same(l[1], 7, 'pushed');
  same(Object.getPrototypeOf(a), list, 'list'); same(Object.getPrototypeOf(f), fn, 'function'); same(Object.getPrototypeOf(x), proxy, 'proxy');
}
same(log.filter(k => k === 'seen').length, 6, 'asked the proxy');

// setters, read-only values and indexes of prototypes
const stored = [];
const strict = { set v(x) { stored.push(x); }, get v() { return 'got'; }, 5: 'five' };
Object.defineProperty(strict, 'fixed', { value: 1 });
for (let i = 0; i < 6; i++) {
  const o = create(strict);
  o.v = i;
  same(o.v, 'got', 'getter'); same(Object.keys(o).length, 0, 'setter called'); same(o[5], 'five', 'index');
  let failed = false;
  try { (function () { 'use strict'; o.fixed = 2; })(); } catch (e) { failed = e instanceof TypeError; }
  same(failed, true, 'read-only'); same(o.fixed, 1, 'read-only');
}
same(stored.join(), '0,1,2,3,4,5', 'stored');

// with properties, and what can't be a prototype
for (let i = 0; i < 6; i++) {
  const o = create(protos[i], { p: { value: i, enumerable: true }, q: { get() { return this.p * 2; } } });
  same(o.p, i, 'p'); same(o.q, i * 2, 'q'); same(Object.keys(o).join(), 'p', 'enumerable');
  same(Object.getPrototypeOf(o), protos[i], 'prototype');
}
for (const x of [ undefined, 1, 'a', true, Symbol('s'), 1n ]) {
  let failed = false;
  try { create(x); } catch (e) { failed = e instanceof TypeError; }
  same(failed, true, 'not a prototype');
}

// more prototypes than there are shapes for them
let sum = 0;
for (let i = 0; i < 3000; i++) {
  const o = create({ up: i });
  o.a = 1; o.b = o.up;
  sum += o.a + o.b + (create(null).up === undefined);
}
same(sum, 3000 * 2999 / 2 + 6000, 'many');
const last = create({ up: 'last' });
same(last.up, 'last', 'after many');
console.log(checks > 5000 ? 'fine' : checks);
