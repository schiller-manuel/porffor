// getters and setters stay right wherever their object keeps them: with a shape, as a dictionary, inherited, copied, changed
'use strict';

const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};
const throws = (name, fn, type) => {
  try { fn(); } catch (e) {
    if (!(e instanceof type)) throw new Error(`${name}: threw ${e}`);
    return;
  }
  throw new Error(`${name}: didn't throw`);
};

// before the accessor stand 0 to 20 other keys, so that it gets every place
const make = (before, name) => {
  const o = {};
  for (let i = 0; i < before; i++) o['k' + i] = i;
  let kept = name;
  Object.defineProperty(o, 'acc', {
    get() { return `${kept} of ${this === o || Object.getPrototypeOf(this) === o}`; },
    set(v) { kept = v; },
    enumerable: true, configurable: true
  });
  o.after = before;
  return o;
};
const read = o => o.acc;
const write = (o, v) => { o.acc = v; };
const readKey = (o, k) => o[k];
const writeKey = (o, k, v) => { o[k] = v; };

for (let round = 0; round < 3; round++) for (let before = 0; before <= 20; before++) {
  const what = `${before} keys before`;
  // the same shape, each with functions of its own
  const a = make(before, 'a'), b = make(before, 'b');
  for (let i = 0; i < 4; i++) {
    check(what, read(a), 'a of true');
    check(what, read(b), 'b of true');
    check(what, readKey(a, 'acc'), 'a of true');
  }
  write(a, 'c'); write(b, 'd');
  check(what + ', set', `${read(a)} ${read(b)}`, 'c of true d of true');
  writeKey(a, 'acc', 'e');
  check(what + ', computed set', `${read(a)} ${read(b)}`, 'e of true d of true');
  check(what + ', next to it', a.after, before);

  const child = Object.create(a);
  for (let i = 0; i < 3; i++) check(what + ', inherited', read(child), 'e of true');
  write(child, 'f');
  check(what + ', inherited set', `${read(a)} ${Object.keys(child).length}`, 'f of true 0');

  // reading takes the value, copying the property doesn't
  check(what + ', spread', { ...b }.acc, 'd of true');
  check(what + ', assign', Object.assign({}, b).acc, 'd of true');
  check(what + ', entries', Object.entries(b).find(x => x[0] === 'acc')[1], 'd of true');
  check(what + ', values', Object.values(b)[before], 'd of true');
  check(what + ', json', JSON.parse(JSON.stringify(b)).acc, 'd of true');
  const { after, ...rest } = b;
  check(what + ', rest', rest.acc, 'd of true');
  check(what + ', rest is data', 'value' in Object.getOwnPropertyDescriptor(rest, 'acc'), true);
  const moved = Object.defineProperties({}, Object.getOwnPropertyDescriptors(b));
  check(what + ', descriptors', moved.acc, 'd of false');

  // now as dictionaries
  if (before > 0) {
    delete a.k0; delete b.k0;
    check(what + ', dictionary', `${read(a)} ${read(b)} ${readKey(b, 'acc')}`, 'f of true d of true d of true');
    write(a, 'g'); writeKey(b, 'acc', 'h');
    check(what + ', dictionary set', `${read(a)} ${read(b)}`, 'g of true h of true');
    check(what + ', dictionary inherited', read(child), 'g of true');
    check(what + ', dictionary spread', { ...b }.acc, 'h of true');
    check(what + ', dictionary json', JSON.parse(JSON.stringify(b)).acc, 'h of true');
    check(what + ', dictionary keys', Object.keys(b).join(), [ ...Array.from({ length: before - 1 }, (_, i) => 'k' + (i + 1)), 'acc', 'after' ].join());
  }
  delete a.acc;
  check(what + ', deleted', read(a), undefined);
  write(a, 'data');
  check(what + ', data again', read(a), 'data');
}

// each half on its own
const half = () => {
  const o = { x: 1, get v() { return 'get'; }, set v(n) { this.x = n; }, y: 2 };
  const once = Object.getOwnPropertyDescriptor(o, 'v');
  return { o, once };
};
const readV = o => o.v;
const writeV = (o, n) => { o.v = n; };
for (const dictionary of [ false, true ]) {
  const what = dictionary ? 'dictionary, ' : 'shape, ';
  const { o, once } = half();
  if (dictionary) delete o.y;
  for (let i = 0; i < 4; i++) { check(what + 'both', readV(o), 'get'); writeV(o, i); check(what + 'both', o.x, i); }

  Object.defineProperty(o, 'v', { get() { return 'new get'; } });
  check(what + 'new getter', readV(o), 'new get');
  writeV(o, 7); check(what + 'old setter', o.x, 7);
  let now = Object.getOwnPropertyDescriptor(o, 'v');
  check(what + 'setter stays', now.set, once.set);
  check(what + 'getter changed', now.get === once.get, false);

  Object.defineProperty(o, 'v', { set(n) { this.x = -n; } });
  writeV(o, 8); check(what + 'new setter', o.x, -8);
  check(what + 'new getter stays', readV(o), 'new get');

  Object.defineProperty(o, 'v', { set: undefined });
  throws(what + 'no setter', () => writeV(o, 9), TypeError);
  check(what + 'no setter', `${o.x} ${readV(o)}`, '-8 new get');
  Object.defineProperty(o, 'v', { get: undefined, set: once.set });
  check(what + 'no getter', readV(o), undefined);
  writeV(o, 10); check(what + 'no getter', o.x, 10);
  now = Object.getOwnPropertyDescriptor(o, 'v');
  check(what + 'descriptor', `${now.get} ${now.set === once.set} ${now.enumerable} ${now.configurable}`, 'undefined true true true');

  // accessor, data, accessor
  Object.defineProperty(o, 'v', { value: 0, writable: true });
  check(what + 'data', readV(o), 0);
  writeV(o, 'text'); check(what + 'data', readV(o), 'text');
  Object.defineProperty(o, 'v', { get() { return this.x + 1; } });
  check(what + 'accessor again', readV(o), 11);
  throws(what + 'accessor again', () => writeV(o, 1), TypeError);

  Object.freeze(o);
  check(what + 'frozen', `${Object.isFrozen(o)} ${readV(o)}`, 'true 11');
  throws(what + 'frozen', () => Object.defineProperty(o, 'v', { get() { return 1; } }), TypeError);
}

// a getter that replaces itself with its result
let made = 0;
const lazy = () => ({ before: 1, get list() { made++; const value = [ made ]; Object.defineProperty(this, 'list', { value, writable: true, enumerable: true }); return value; } });
for (let i = 1; i < 6; i++) {
  const o = lazy(), list = o => o.list;
  check('lazy', `${list(o)[0]} ${list(o)[0]} ${list(o) === o.list} ${JSON.stringify(o)}`, `${i} ${i} true {"before":1,"list":[${i}]}`);
}

// classes, private ones, statics, super, symbols and what isn't a plain object
const sym = Symbol('sym');
class Base {
  #n = 1;
  static get kind() { return this.name; }
  get #twice() { return this.#n * 2; }
  set #twice(v) { this.#n = v / 2; }
  get twice() { return this.#twice; }
  set twice(v) { this.#twice = v; }
  get [sym]() { return this.#n; }
}
class Derived extends Base {
  get twice() { return super.twice + 0.5; }
  set twice(v) { super.twice = v; }
}
for (let i = 1; i < 6; i++) {
  const b = new Base(), d = new Derived();
  b.twice = i; d.twice = i * 2;
  check('class', `${b.twice} ${b[sym]} ${d.twice} ${d[sym]} ${Base.kind} ${Derived.kind}`, `${i} ${i / 2} ${i * 2 + 0.5} ${i} Base Derived`);
}
const others = [ () => {}, [ 1 ], /x/, new Map(), new Date(0), new Error('e') ];
for (const o of others) {
  Object.defineProperty(o, 'extra', { get() { return this === o; }, configurable: true });
  check('extra getter', o.extra, true);
  check('extra getter', readKey(o, 'extra'), true);
  delete o.extra;
  check('extra getter gone', o.extra, undefined);
}
check('Reflect', Reflect.get({ get r() { return this.z; } }, 'r', { z: 5 }), 5);
const target = {};
Reflect.set({ set r(v) { this.z = v; } }, 'r', 6, target);
check('Reflect', target.z, 6);
throws('throwing getter', () => { const o = { get t() { throw new RangeError('t'); } }; return { ...o }; }, RangeError);

// only the property keeps its functions alive
const live = [];
for (let i = 0; i < 120000; i++) {
  const id = { i };
  const o = i % 3 === 0 ? { get v() { return id.i; }, i } : i % 3 === 1 ? Object.defineProperty({ i }, 'v', { get: () => id.i }) : { a: 0, i, get v() { return id.i; } };
  if (i % 6 === 2) delete o.a;
  live[i % 4000] = o;
  if (i % 4000 === 3999) for (const x of live) if (x.v !== x.i) throw new Error(`after a collection: ${x.v} instead of ${x.i}`);
}
