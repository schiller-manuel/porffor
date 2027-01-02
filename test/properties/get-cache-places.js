// what a read keeps of the shapes it met: own data, data of the prototype and absent keys, more shapes than it has places
// for, and what changes afterwards
const check = (got, want, what) => {
  if (!Object.is(got, want)) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
let seed = 7;
const random = n => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return Math.floor(seed / 65536) % n;
};

const names = [ 'a', 'b', 'c', 'd' ];
const reads = { a: o => o.a, b: o => o.b, c: o => o.c, d: o => o.d };
// nobody knows that these are called from a loop
const alone = JSON.parse('{}');
for (const [ name, read ] of [ [ 'a', o => o.a ], [ 'b', o => o.b ], [ 'c', o => o.c ], [ 'd', o => o.d ] ]) alone[name] = read;
// reads in a loop are looked up in place
const all = list => {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const o = list[i];
    out.push(o.a, o.b, o.c, o.d);
  }
  return out;
};

const values = [ 1, -0, NaN, 'text', '', true, false, null, undefined, 2 ** 40, Symbol.iterator, check, 10n ** 20n, [ 1 ] ];
const value = () => values[random(values.length)];

for (let round = 0; round < 3; round++) {
  const top = { d: 'top' }, protos = [];
  for (let i = 0; i < 8; i++) {
    const proto = i < 4 ? {} : Object.create(i < 6 ? top : protos[i - 4]);
    proto['p' + i] = i;
    if (i % 2) proto.a = 'a' + i;
    if (i % 3 === 0) proto.b = value();
    protos.push(proto);
  }

  const list = [];
  for (let i = 0; i < 120; i++) {
    const o = i % 11 === 0 ? {} : i % 13 === 0 ? Object.create(null) : i % 17 === 0 ? () => i : i % 19 === 0 ? [ i ] : Object.create(protos[i % 8]);
    // shapes of their own, later ones next to each other
    if (i % 5) o['k' + i] = i;
    for (const name of names) if (random(3) === 0) o[name] = value();
    list.push(o);
  }

  for (let step = 0; step < 4000; step++) {
    const o = list[random(list.length)], name = names[random(4)];
    check(reads[name](o), Reflect.get(o, name), 'read of ' + name);
    check(alone[name](o), Reflect.get(o, name), 'read of ' + name + ' alone');
    if (step % 200 === 0) {
      const got = all(list);
      for (let i = 0; i < got.length; i++) check(got[i], Reflect.get(list[i >> 2], names[i & 3]), 'read of ' + names[i & 3] + ' in a loop');
    }
    if (step % 7 !== 0) continue;

    // on the object, its prototype or further up
    const at = random(3) ? o : random(4) ? protos[random(8)] : top;
    const what = random(8);
    if (what === 0) delete at[name];
      else if (what === 1) Object.defineProperty(at, name, { get() { return this === o ? 'getter' : 'other'; }, set() {}, configurable: true });
      else if (what === 2) Object.defineProperty(at, name, { value: value(), writable: true, enumerable: true, configurable: true });
      else at[name] = value();
  }
}

// one key at another place in each object, up to far behind
{
  const get = o => o.key, list = [];
  for (let n = 0; n < 40; n++) {
    const o = {};
    for (let i = 0; i < n; i++) o['x' + (i * 7 + n)] = i;
    if (n % 4) o.key = n;
    list.push(o);
  }
  for (let i = 0; i < 400; i++) {
    const n = i < 80 ? i >> 1 : random(40);
    check(get(list[n]), n % 4 ? n : undefined, 'place ' + n);
  }
}

// own data takes the place of what was known about others
{
  const proto = { x: 'x', late: 'proto', y: 'y' }, inherited = [], absent = [], own = [];
  for (let i = 0; i < 16; i++) (inherited[i] = Object.create(proto))['m' + i] = i;
  for (let i = 0; i < 16; i++) absent.push({ ['n' + i]: i, u: 'u', v: 'v' });
  for (let i = 0; i < 16; i++) (own[i] = { late: 'own' })['o' + i] = i;
  const gets = [ o => o.late, o => o.late, o => o.late, o => o.late ];
  [ o => o.late, o => o.late, o => o.late, o => o.late ].forEach((get, i) => { alone['get' + i] = get; });
  const orders = [ [ inherited, own ], [ absent, own ], [ inherited, absent, own ], [ absent, inherited, own ] ];
  gets.forEach((get, i) => {
    for (const list of [ ...orders[i], ...orders[i], inherited, absent, own ]) for (let round = 0; round < 12; round++) for (const o of list) {
      const want = list === own ? 'own' : list === absent ? undefined : 'proto';
      check(get(o), want, 'order ' + i);
      check(alone['get' + i](o), want, 'order ' + i + ' alone');
    }
  });
}

// functions, maps and others look like objects with the same keys, but inherit something else
{
  const named = i => Object.defineProperties({}, { length: { value: 0, configurable: true }, name: { value: 'n' + i, configurable: true } });
  const kinds = [ [ () => ({}) ], [ named ], [ i => () => i, Function ], [ i => [ i ], Array ], [ () => new Map(), Map ], [ () => new Date(0), Date ] ];
  const get = o => o.last;
  alone.last = o => o.last;
  const lists = kinds.map(([ make, C ]) => {
    if (C) C.prototype.last = C.name;
    return [ Array.from({ length: 24 }, (_, i) => Object.assign(make(i), { ['q' + i]: i, r: 'r' })), C?.name ];
  });
  for (let round = 0; round < 6; round++) for (const [ list, want ] of lists) for (const o of list) {
    check(get(o), want, 'same keys');
    check(alone.last(o), want, 'same keys, alone');
  }
  for (const [ , C ] of kinds) if (C) delete C.prototype.last;
}

// prototypes come and go, some have it
{
  const get = o => o.gone, kept = [], junk = [];
  alone.gone = o => o.gone;
  for (let i = 0; i < 30000; i++) {
    // with a few prototypes from one collection to the next the same addresses come soon again
    if (i < 1200) junk[i % 3] = new Array(20000).fill(i);
    const proto = {}, has = i % (i < 1200 ? 5 : 97) === 0;
    proto.p = i;
    if (has) proto.gone = i;
    const o = Object.create(proto), want = has ? i : undefined;
    check(get(o), want, 'prototype ' + i);
    check(alone.gone(o), want, 'prototype ' + i + ' alone');
    kept[i % (i < 1200 ? 3 : 50)] = o;
  }
}

// more reads than the caches of a file have in a row
{
  const few = o => [ o.a0, o.a1, o.a2, o.a3, o.a4, o.a5, o.a6, o.a7, o.a8, o.a9, o.b0, o.b1, o.b2, o.b3, o.b4, o.b5, o.b6, o.b7, o.b8, o.b9 ];
  const parts = [
    o => [ o.a0, o.a1, o.a2, o.a3, o.a4, o.a5, o.a6, o.a7, o.a8, o.a9, o.b0, o.b1, o.b2, o.b3, o.b4, o.b5, o.b6, o.b7, o.b8, o.b9 ],
    o => [ o.a0, o.a1, o.a2, o.a3, o.a4, o.a5, o.a6, o.a7, o.a8, o.a9, o.b0, o.b1, o.b2, o.b3, o.b4, o.b5, o.b6, o.b7, o.b8, o.b9 ],
    o => [ o.a0, o.a1, o.a2, o.a3, o.a4, o.a5, o.a6, o.a7, o.a8, o.a9, o.b0, o.b1, o.b2, o.b3, o.b4, o.b5, o.b6, o.b7, o.b8, o.b9 ],
    o => [ o.a0, o.a1, o.a2, o.a3, o.a4, o.a5, o.a6, o.a7, o.a8, o.a9, o.b0, o.b1, o.b2, o.b3, o.b4, o.b5, o.b6, o.b7, o.b8, o.b9 ],
    o => [ o.a0, o.a1, o.a2, o.a3, o.a4, o.a5, o.a6, o.a7, o.a8, o.a9, o.b0, o.b1, o.b2, o.b3, o.b4, o.b5, o.b6, o.b7, o.b8, o.b9 ],
    o => [ o.a0, o.a1, o.a2, o.a3, o.a4, o.a5, o.a6, o.a7, o.a8, o.a9, o.b0, o.b1, o.b2, o.b3, o.b4, o.b5, o.b6, o.b7, o.b8, o.b9 ],
    o => [ o.a0, o.a1, o.a2, o.a3, o.a4, o.a5, o.a6, o.a7, o.a8, o.a9, o.b0, o.b1, o.b2, o.b3, o.b4, o.b5, o.b6, o.b7, o.b8, o.b9 ],
    o => [ o.a0, o.a1, o.a2, o.a3, o.a4, o.a5, o.a6, o.a7, o.a8, o.a9, o.b0, o.b1, o.b2, o.b3, o.b4, o.b5, o.b6, o.b7, o.b8, o.b9 ],
    o => [ o.a0, o.a1, o.a2, o.a3, o.a4, o.a5, o.a6, o.a7, o.a8, o.a9, o.b0, o.b1, o.b2, o.b3, o.b4, o.b5, o.b6, o.b7, o.b8, o.b9 ],
    o => [ o.a0, o.a1, o.a2, o.a3, o.a4, o.a5, o.a6, o.a7, o.a8, o.a9, o.b0, o.b1, o.b2, o.b3, o.b4, o.b5, o.b6, o.b7, o.b8, o.b9 ],
    o => [ o.a0, o.a1, o.a2, o.a3, o.a4, o.a5, o.a6, o.a7, o.a8, o.a9, o.b0, o.b1, o.b2, o.b3, o.b4, o.b5, o.b6, o.b7, o.b8, o.b9 ],
    few
  ];
  const objects = [];
  for (let n = 0; n < 30; n++) {
    const proto = {}, o = Object.create(n % 3 ? proto : null);
    for (let i = 0; i < 20; i++) {
      const name = (i < 10 ? 'a' : 'b') + i % 10;
      if ((i + n) % 3 === 0) o[name] = i + n;
      if ((i + n) % 5 === 0) proto[name] = -i;
    }
    objects.push(o);
  }
  for (let round = 0; round < 4; round++) for (const part of parts) for (let n = 0; n < objects.length; n++) {
    const got = part(objects[n]);
    for (let i = 0; i < 20; i++) check(got[i], (i + n) % 3 === 0 ? i + n : n % 3 && (i + n) % 5 === 0 ? -i : undefined, 'far site');
  }
}
console.log('ok');
