// what a write keeps of the shapes it met: where they have the key, or what they become with it. each object has a twin that
// is written through Reflect
const check = (got, want, what) => {
  if (!Object.is(got, want)) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
let seed = 11;
const random = n => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return Math.floor(seed / 65536) % n;
};
const values = [ 1, -0, NaN, 'text', '', true, false, null, undefined, 2 ** 40, Symbol.iterator, check, 10n ** 20n, [ 1 ] ];
const value = () => values[random(values.length)];

const names = [ 'a', 'b', 'c', 'd' ];
const sloppy = [ (o, v) => { o.a = v; }, (o, v) => { o.b = v; }, (o, v) => { o.c = v; }, (o, v) => { o.d = v; } ];
const strict = [
  (o, v) => { 'use strict'; o.a = v; }, (o, v) => { 'use strict'; o.b = v; },
  (o, v) => { 'use strict'; o.c = v; }, (o, v) => { 'use strict'; o.d = v; }
];
const throws = (f, o, v) => {
  try { f(o, v); } catch (e) {
    check(e instanceof TypeError, true, 'type of the error');
    return true;
  }
  return false;
};

const same = (o, twin, what) => {
  const keys = Reflect.ownKeys(o), others = Reflect.ownKeys(twin);
  check(keys.map(String).join(), others.map(String).join(), 'keys ' + what);
  for (const key of keys) {
    const d = Reflect.getOwnPropertyDescriptor(o, key), e = Reflect.getOwnPropertyDescriptor(twin, key);
    check(typeof d.set + d.writable + d.enumerable + d.configurable, typeof e.set + e.writable + e.enumerable + e.configurable, 'flags of ' + String(key) + ' ' + what);
    if (!d.set && key !== 'prototype') check(o[key], twin[key], String(key) + ' ' + what);
  }
};

for (let round = 0; round < 3; round++) {
  // [ prototype, its twin ]
  const tops = [ {}, {} ], protos = [];
  const both = (pair, f) => { f(pair[0], 0); f(pair[1], 1); };
  for (let i = 0; i < 8; i++) {
    const pair = [ 0, 1 ].map(w => i < 4 ? {} : Object.create(i < 6 ? tops[w] : protos[i - 4][w]));
    both(pair, o => { o['p' + i] = i; if (i % 3 === 0) o.a = 'a'; });
    protos.push(pair);
  }

  const fresh = i => {
    const own = names.map(() => random(12) === 0), v = value();
    return [ 0, 1 ].map(w => {
      const o = i % 11 === 0 ? {} : i % 13 === 0 ? Object.create(null) : i % 17 === 0 ? () => i : i % 19 === 0 ? [ i ] : Object.create(protos[i % 8][w]);
      if (i % 7 === 0) o['k' + i] = i;
      own.forEach((has, n) => { if (has) o[names[n]] = v; });
      return o;
    });
  };
  const list = [];
  for (let i = 0; i < 120; i++) list.push(fresh(i));

  for (let step = 0; step < 12000; step++) {
    const i = random(list.length), [ o, twin ] = list[i], n = random(4), name = names[n], v = value();
    const done = Reflect.set(twin, name, v);
    if (random(2)) check(throws(strict[n], o, v), !done, 'strict write of ' + name);
      else sloppy[n](o, v);
    if (step % 200 === 0) list.forEach((pair, i) => same(pair[0], pair[1], 'of ' + i));
    if (step % 3) list[i] = fresh(random(random(120) + 1));
    // what prototypes have changes seldom, or nothing would be remembered
    const at = step % 400 === 0 ? random(4) ? protos[random(8)] : tops : list[random(list.length)], w = value(), other = protos[random(4)];
    if (step % 16) continue;
    const what = random(12);
    both(at, (o, k) => {
      if (what < 3) delete o[name];
        else if (what === 3) Reflect.defineProperty(o, name, { set(v) { this['got' + name] = v; }, configurable: true });
        else if (what === 4) Reflect.defineProperty(o, name, { value: w, configurable: true });
        else if (what === 5) Reflect.defineProperty(o, name, { value: w, writable: true, enumerable: true, configurable: true });
        else if (what === 6 && at !== tops && !protos.includes(at)) Object.preventExtensions(o);
        else if (what === 7 && at !== tops && !protos.includes(at)) Object.freeze(o);
        else if (what === 8 && at !== tops && !protos.includes(at)) Reflect.setPrototypeOf(o, other[k]);
        else Reflect.set(o, name, w);
    });
  }
  list.forEach((pair, i) => same(pair[0], pair[1], 'of ' + i + ' at the end'));
}

// what prototypes get later counts for shapes that are known by then
{
  const set = [ (o, v) => { o.late = v; }, (o, v) => { 'use strict'; o.late = v; } ];
  const own = value => ({ value, writable: true, enumerable: true, configurable: true });
  const changes = [
    p => { p.late = 'data'; },
    p => { Object.freeze(p); },
    p => { Object.defineProperty(p, 'late', { value: 'read-only', configurable: true }); },
    p => { Object.defineProperty(p, 'late', { get() { return 'getter'; }, configurable: true }); },
    p => { Object.defineProperty(p, 'late', { set(v) { this.got = v; }, configurable: true }); },
    p => { Object.setPrototypeOf(p, { set late(v) { this.got = v; } }); },
    p => { Object.setPrototypeOf(p, Object.freeze({ late: 'read-only' })); },
    p => { Object.setPrototypeOf(p, new Proxy({}, { set: (t, key, v, o) => Reflect.defineProperty(o, 'trap', own(v)) })); }
  ];
  for (let round = 0; round < 3; round++) changes.forEach((change, c) => {
    for (let depth = 0; depth < 3; depth++) for (let known = 0; known < 3; known++) {
      const top = {};
      let proto = top;
      for (let d = 0; d < depth; d++) proto = Object.create(proto);
      const make = () => { const o = Object.create(proto); o.first = 1; return o; };
      for (let i = 0; i < known; i++) for (const f of set) {
        const o = make();
        f(o, i);
        same(o, Object.defineProperty(make(), 'late', own(i)), 'before change ' + c);
      }
      change(top);
      set.forEach((f, strict) => {
        const o = make(), twin = make(), done = Reflect.set(twin, 'late', 5);
        check(throws(f, o, 5), strict === 1 && !done, 'refuses after change ' + c);
        same(o, twin, 'after change ' + c);
      });
    }
  });
}

// objects that have the key and others that get it take turns
{
  const make = i => {
    const o = {};
    if (i % 2) o.v = 0;
    for (let n = 0; n <= i >> 1; n++) o['m' + n] = n;
    return o;
  };
  const set = (o, v) => { o.v = v; };
  for (let round = 0; round < 40; round++) for (let i = 0; i < 48; i++) {
    const o = make(i), keys = Object.keys(o).length;
    set(o, i);
    set(o, i + round);
    check(o.v, i + round, 'in turns');
    check(o['m' + (i >> 1)], i >> 1, 'neighbour');
    check(Object.keys(o).length, keys + (i % 2 ? 0 : 1), 'number of keys');
  }
}

// functions, maps and others look like objects with the same keys
{
  const named = i => Object.defineProperties({}, { length: { value: 0, configurable: true }, name: { value: 'n' + i, configurable: true } });
  const kinds = [ [ () => ({}) ], [ named ], [ i => () => i, Function ], [ i => [ i ], Array ], [ () => new Map(), Map ], [ () => new Date(0), Date ] ];
  const set = (o, v) => { o.last = v; };
  for (let round = 0; round < 4; round++) for (let i = 0; i < 24; i++) for (const [ make ] of kinds) {
    const o = make(i);
    o['q' + i] = i;
    o.r = 'r';
    for (let v = 0; v < 3; v++) {
      set(o, v);
      check([ o.last, o['q' + i], o.r ].join(), [ v, i, 'r' ].join(), 'same keys');
    }
    check(Object.keys(o).slice(-3).join(), [ 'q' + i, 'r', 'last' ].join(), 'same keys');
  }
}

// objects without room for one more stand next to each other
{
  const add = (o, v) => { o.more = v; };
  for (const n of [ 3, 4, 5, 7, 8, 9, 15, 16, 17 ]) for (let round = 0; round < 3; round++) {
    const list = [];
    for (let i = 0; i < 40; i++) {
      const o = {};
      for (let k = 0; k < n; k++) o['w' + k] = k % 2 ? i : 'w' + i;
      list.push(o);
    }
    list.forEach((o, i) => add(o, i % 3 ? i : 'more' + i));
    list.forEach((o, i) => {
      for (let k = 0; k < n; k++) check(o['w' + k], k % 2 ? i : 'w' + i, n + ' keys, ' + k + ' of ' + i);
      check(o.more, i % 3 ? i : 'more' + i, n + ' keys, the new one of ' + i);
    });
  }
}

// far behind other keys
{
  const add = (o, v) => { o.far = v; };
  for (let round = 0; round < 3; round++) for (let n = 110; n < 240; n += n < 130 ? 1 : 7) {
    const o = {};
    // as methods of classes, others make a dictionary of it
    for (let i = 0; i < n; i++) Object.defineProperty(o, 'x' + i, { value: i, writable: true, configurable: true });
    for (const v of [ 1, 'text', o, 2, undefined, true, 'far' ]) {
      add(o, v);
      check(o.far, v, 'far');
      for (let i = 0; i < n; i++) check(o['x' + i], i, 'behind it, ' + i);
    }
    o.after = 'after';
    const keys = Reflect.ownKeys(o);
    check(keys.length + ':' + keys[n] + ':' + o['x' + (n - 1)] + o.after, n + 2 + ':far:' + (n - 1) + 'after', 'keys next to it');
  }
}

// prototypes come and go, some mind
{
  let calls = 0;
  const minds = { set(v) { calls++; }, configurable: true };
  const set = (o, v) => { o.v = v; };
  let want = 0;
  const kept = [], junk = [];
  for (let i = 0; i < 12000; i++) {
    // with a few prototypes from one collection to the next the same addresses come soon again
    if (i < 1200) junk[i % 3] = new Array(20000).fill(i);
    const proto = {}, mind = i % (i < 1200 ? 5 : 97) === 0;
    proto.p = i;
    if (mind) { Object.defineProperty(proto, 'v', minds); want++; }
    const o = Object.create(proto);
    set(o, i);
    check(Object.keys(o).length, mind ? 0 : 1, 'prototype ' + i);
    kept[i % (i < 1200 ? 3 : 50)] = o;
  }
  check(calls, want, 'calls of setters');
}

// setters that define the key on what they are called for
{
  let calls = 0;
  const proto = {};
  Object.defineProperty(proto, 'lazy', {
    set(value) { calls++; Object.defineProperty(this, 'lazy', { value, writable: true, enumerable: true, configurable: true }); },
    configurable: true
  });
  const set = (o, v) => { o.lazy = v; };
  for (let i = 0; i < 40; i++) {
    const o = Object.create(proto);
    o['y' + i % 3] = i;
    for (let k = 0; k < 3; k++) {
      set(o, i + k);
      check(o.lazy + ':' + calls, i + k + ':' + (i + 1), 'lazy');
    }
  }
}

// what old objects get is new
{
  const ballast = 'x'.repeat(12000000); // collections that only look at what is new start above 8 MB
  const waste = () => {
    let last;
    for (let i = 0; i < 60000; i++) last = { i, list: [ i, i ], text: 'waste ' + i };
    return last;
  };
  const over = (o, v) => { o.v = v; }, add = (o, v) => { o.w = v; };
  const old = [];
  for (let i = 0; i < 900; i++) {
    const o = i % 2 ? { v: null } : { u: i, v: 0 };
    o['z' + i % 5] = i;
    old.push(o);
  }
  for (let round = 0; round < 4; round++) {
    for (let i = 0; i < 5; i++) waste();
    old.forEach((o, i) => { if (i % 4 === round) add(o, [ i ]); });
    old.forEach((o, i) => { if (i % 3 === round % 3) over(o, { i }); });
    waste();
    old.forEach((o, i) => {
      if (i % 4 <= round) check(o.w[0], i, 'added to old ones, ' + i);
      if (i % 3 <= round) check(o.v.i, i, 'written to old ones, ' + i);
    });
  }
  check(ballast.length, 12000000, 'ballast');
}
console.log('ok');
