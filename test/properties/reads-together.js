// several reads of one object in a row look at its shape once: what they find, and what a getter in between changes for the next ones
const check = (got, want, what) => {
  if (!Object.is(got, want)) throw new Error(`${what}: got ${String(got)}, want ${String(want)}`);
};
const same = (got, want, what) => {
  check(got.length, want.length, what);
  for (let i = 0; i < want.length; i++) check(got[i], want[i], `${what}, ${i}`);
};
const hidden = JSON.parse('{}');
const sym = Symbol('key');
const wide = (o, n) => {
  for (let i = 0; i < n; i++) o['w' + i] = i;
  return o;
};

// objects nobody knows anything about, in turns
{
  const proto = { b: 'proto b', [sym]: 'proto symbol' };
  const make = {
    own: () => ({ a: 1, b: 2, c: 3, [sym]: 4 }),
    swapped: () => ({ c: 'c', b: 'b', a: 'a' }),
    lacks: () => ({ b: 'only b' }),
    inherited: () => Object.assign(Object.create(proto), { a: -0, c: NaN }),
    further: () => Object.assign(Object.create(Object.create(proto)), { a: 5 }),
    bare: () => Object.assign(Object.create(null), { c: null }),
    getters: () => ({ get a() { return this.c + 1; }, b: undefined, c: 3 }),
    above: () => Object.assign(Object.create({ get b() { return this.a; }, get [sym]() { return this.c; } }), { a: 'up', c: 1n }),
    many: () => Object.assign(wide({}, 90), { b: 'behind' }),
    proxy: () => new Proxy({ a: 1, b: 2 }, { get: (target, key) => `trap ${String(key)}` }),
    arrow: () => Object.assign(() => 1, { a: 'function' }),
    list: () => Object.assign([ 1, 2 ], { b: 'list' }),
    map: () => Object.assign(new Map(), { c: 'map' }),
    text: () => 'text', number: () => 0, yes: () => true, symbol: () => sym, big: () => 7n, bytes: () => new Uint8Array(4)
  };
  const one = o => [ o.a, o.b, o.c, o.a, o[sym], o.b ];
  const two = (o, p) => [ o.a, p.a, o.b, p.c, o.c, p.b, o[sym], p.a ];
  const parts = o => {
    const { a, b, c } = o;
    return [ a, b, c, o[sym] ];
  };
  const optional = o => [ o?.a, o?.b, o?.c, o?.[sym] ];
  function own() {
    'use strict';
    return [ this.a, this.b, this.c, this[sym] ];
  }
  const loops = o => {
    const out = [];
    for (let i = 0; i < 2; i++) out.push(o.a, o.b, o.c, o[sym]);
    return out;
  };
  Object.assign(hidden, { one, two, parts, optional, own, loops });

  const values = Object.keys(make).map(name => [ name, make[name]() ]);
  const get = (o, key) => typeof o === 'symbol' || typeof o === 'bigint' ? undefined : Reflect.get(Object(o), key, o);
  const of = (o, ...keys) => keys.map(key => get(o, key));
  for (let round = 0; round < 3; round++) for (const [ name, o ] of values) {
    const four = of(o, 'a', 'b', 'c', sym);
    same(hidden.one(o), of(o, 'a', 'b', 'c', 'a', sym, 'b'), `one ${name}`);
    same(hidden.parts(o), four, `parts ${name}`);
    same(hidden.optional(o), four, `optional ${name}`);
    same(hidden.own.call(o), four, `this ${name}`);
    same(hidden.loops(o), [ ...four, ...four ], `loops ${name}`);
    for (const [ other, p ] of values) {
      const want = [ get(o, 'a'), get(p, 'a'), get(o, 'b'), get(p, 'c'), get(o, 'c'), get(p, 'b'), get(o, sym), get(p, 'a') ];
      same(hidden.two(o, p), want, `two ${name} ${other}`);
    }
  }

  const fails = f => {
    try {
      return f();
    } catch (e) {
      return e instanceof TypeError;
    }
  };
  for (const nothing of [ null, undefined ]) {
    for (const f of [ hidden.one, hidden.parts, hidden.loops, o => hidden.own.call(o), o => hidden.two(values[0][1], o), o => hidden.two(o, values[0][1]) ]) check(fails(() => f(nothing)), true, 'nothing');
    same(hidden.optional(nothing), [ undefined, undefined, undefined, undefined ], 'optional nothing');
  }
}

// a getter between them changes the object or another one
{
  const kept = [];
  const changes = {
    nothing: () => {},
    writes: o => { o.b = 'written'; },
    // its values are somewhere else then
    grows: o => { wide(o, 20).a = 'moved a'; o.b = 'moved b'; },
    adds: o => { o.late = 'late'; },
    removes: o => { delete o.b; },
    empties: o => { for (const key of Object.keys(o)) if (key !== 'run' && key !== 'size') delete o[key]; },
    replaces: o => { Object.defineProperty(o, 'b', { get: () => 'getter', configurable: true }); },
    litters: o => { for (let i = 0; i < 3000; i++) kept[i % 50] = { a: i, b: [ i ], late: 'x' + i }; o.c = kept.length; },
    fails: o => { o.a = 'before'; throw o; },
    inherits: o => { Object.setPrototypeOf(o, { late: 'from above', e: 'from above' }); },
    above: o => { const up = Object.getPrototypeOf(o); up.late = 'late above'; up.e = 'e above'; }
  };
  const ran = o => {
    o.change(o.on ?? o);
    return 'ran';
  };
  const up = { e: 'e', get run() { return ran(this); }, get size() { return ran(this); } };
  const undo = () => {
    for (const o of [ up, Object.prototype ]) {
      delete o.late;
      delete o.e;
    }
    up.e = 'e';
  };
  const build = {
    own: (change, on) => ({ a: 1, b: 2, c: 3, change, on, get run() { return ran(this); }, get size() { return ran(this); } }),
    above: (change, on) => Object.assign(Object.create(up), { a: 1, b: 2, c: 3, change, on }),
    trap: (change, on) => new Proxy(Object.assign(Object.create(up), { a: 1, b: 2, c: 3, change, on }), { get: (o, key, self) => Reflect.get(o, key, self) })
  };
  const attempt = f => {
    try {
      return f();
    } catch (e) {
      return 'thrown';
    }
  };
  // alone, and where that of another object runs
  const reads = {
    run: [ [ 'a', 'b' ], 'run', [ 'a', 'b', 'c' ], o => [ o.a, o.b, o.run, o.a, o.b, o.c ], (o, p) => [ p.a, o.a, p.b, o.run, p.a, p.b, o.c, p.c ] ],
    size: [ [ 'a', 'b' ], 'size', [ 'a', 'b', 'c' ], o => [ o.a, o.b, o.size, o.a, o.b, o.c ], (o, p) => [ p.a, o.a, p.b, o.size, p.a, p.b, o.c, p.c ] ],
    more: [ [ 'late', 'e' ], 'run', [ 'late', 'e', 'b' ], o => [ o.late, o.e, o.run, o.late, o.e, o.b ], (o, p) => [ p.late, o.a, p.e, o.run, p.late, p.e, o.c, p.b ] ]
  };
  for (const name in reads) hidden[name] = { one: reads[name][3], two: reads[name][4] };

  for (let round = 0; round < 3; round++) for (const name in changes) for (const kind in build) for (const way in reads) {
    const change = changes[name], what = `${kind} ${name} ${way}`, after = build[kind](change), before = reads[way][0].map(key => after[key]);
    const result = attempt(() => { change(after); return 'ran'; }), want = reads[way][2].map(key => after[key]), c = after.c;
    if (name === 'above') undo();

    for (let time = 0; time < 3; time++) {
      const o = build[kind](change), got = attempt(() => hidden[way].one(o));
      if (name === 'above') undo();
      const p = build[kind](changes.nothing), both = attempt(() => hidden[way].two(build[kind](change, p), p));
      if (name === 'above') undo();
      const self = build[kind](change), twice = attempt(() => hidden[way].two(self, self));
      if (name === 'above') undo();
      if (name === 'fails') {
        for (const x of [ got, both, twice ]) check(x, 'thrown', what);
        check(o.a + p.a + self.a, 'beforebeforebefore', what);
      } else {
        same(got, [ ...before, result, ...want ], what);
        same(both, [ before[0], 1, before[1], result, want[0], want[1], 3, want[2] ], `${what}, another`);
        same(twice, [ before[0], 1, before[1], result, want[0], want[1], c, want[2] ], `${what}, itself`);
      }
    }
  }
}

// names that built-in types have of their own
{
  hidden.names = o => [ o.a, o.name, o.size, o.a, o.message, o.byteLength, o.b, o.constructor, o.a, o.length, o.b ];
  const mark = o => Object.assign(o, { b: 'b', a: 'a' });
  const list = [
    [ mark(new Map([ [ 1, 2 ] ])), undefined, 1, undefined, undefined, Map, undefined ],
    [ mark(new Error('text')), 'Error', undefined, 'text', undefined, Error, undefined ],
    [ mark(function named(x) {}), 'named', undefined, undefined, undefined, Function, 1 ],
    [ mark(new ArrayBuffer(8)), undefined, undefined, undefined, 8, ArrayBuffer, undefined ],
    [ mark([ 1, 2, 3 ]), undefined, undefined, undefined, undefined, Array, 3 ],
    [ mark({ name: 'own', size: 7, message: 'm', byteLength: -1, length: 'long' }), 'own', 7, 'm', -1, Object, 'long' ],
    [ mark(Object.create({ name: 'up', size: 8 })), 'up', 8, undefined, undefined, Object, undefined ],
    [ mark(Object.create(null)), undefined, undefined, undefined, undefined, undefined, undefined ]
  ];
  for (let round = 0; round < 3; round++) for (const [ o, name, size, message, bytes, made, length ] of list)
    same(hidden.names(o), [ 'a', name, size, 'a', message, bytes, 'b', made, 'a', length, 'b' ], `names ${made?.name}`);

  // one of a function changes another object
  hidden.sized = (o, f) => [ o.a, o.b, f.size, o.a, o.b ];
  for (let round = 0; round < 3; round++) {
    const o = JSON.parse('{ "a": 1, "b": 2 }'), f = Object.defineProperty(() => 1, 'size', { get: () => wide(o, 20).a = 'moved' });
    same(hidden.sized(o, () => 1), [ 1, 2, undefined, 1, 2 ], 'size');
    same(hidden.sized(o, new Map()), [ 1, 2, 0, 1, 2 ], 'size of a map');
    same(hidden.sized(o, f), [ 1, 2, 'moved', 'moved', 2 ], 'size that runs');
  }
}

// variables that other functions change
{
  const box = (() => {
    let o = null, p = null;
    return {
      set: v => { o = v; },
      other: v => { p = v; },
      three: () => [ o.a, o.b, o.a ],
      swap: v => { const a = o.a; o = v; return [ a, o.a, o.b ]; },
      call: f => [ o.a, o.b, f(), o.a, o.b ],
      late: f => { const old = o; f(); return [ old.a, o.a, old.b, o.b ]; },
      read: on => { const old = o, r = on.run; return [ r, old.a, o.a, old.b, o.b ]; },
      between: on => [ o.a, on.run, o.a, o.b, on.a, o.a ],
      both: () => [ o.a, p.a, o.b, p.b ]
    };
  })();
  hidden.box = box;
  const x = JSON.parse('{ "a": 1, "b": 2 }'), alike = JSON.parse('{ "a": 4, "b": 3 }'), turned = JSON.parse('{ "b": 3, "a": 4 }');
  const sets = v => ({ a: 'p', get run() { hidden.box.set(v); return 'ran'; } });
  for (let round = 0; round < 3; round++) for (const y of [ alike, turned ]) {
    const { set, other, three, swap, call, late, read, between, both } = hidden.box;
    set(x);
    other(y);
    same(three(), [ 1, 2, 1 ], 'captured');
    same(both(), [ 1, 4, 2, 3 ], 'two captured');
    same(swap(y), [ 1, 4, 3 ], 'captured and set');
    same(call(() => set(x)), [ 4, 3, undefined, 1, 2 ], 'captured and set elsewhere');
    same(call(() => { x.b = round; }), [ 1, 2, undefined, 1, round ], 'captured and written elsewhere');
    x.b = 2;
    same(late(() => set(y)), [ 1, 4, 2, 3 ], 'captured, kept and set elsewhere');
    same(read(sets(x)), [ 'ran', 4, 1, 3, 2 ], 'captured, kept and set by a getter');
    same(between(sets(y)), [ 1, 'ran', 4, 3, 'p', 4 ], 'captured and set by a getter');
    same(between(sets(y)), [ 4, 'ran', 4, 3, 'p', 4 ], 'captured and set to the same by a getter');
  }
}

// one variable holds objects of a class and others
{
  class Point {
    constructor(a, b) { this.a = a; this.b = b; }
    sum(o) { return [ this.a, o.a, this.b, o.b, o.c ]; }
  }
  const list = [ new Point(1, 2), JSON.parse('{ "b": 20, "a": 10 }'), new Point('x', 'y'), JSON.parse('{ "c": 5 }') ];
  const point = new Point('p', 'q'), out = [];
  for (let round = 0; round < 3; round++) for (const o of list) out.push(o.a, o.b, o.c, o.a, ...point.sum(o));
  const want = [ 1, 2, undefined, 1, 'p', 1, 'q', 2, undefined, 10, 20, undefined, 10, 'p', 10, 'q', 20, undefined, 'x', 'y', undefined, 'x', 'p', 'x', 'q', 'y', undefined, undefined, undefined, 5, undefined, 'p', undefined, 'q', undefined, 5 ];
  same(out, [ ...want, ...want, ...want ], 'class and others');
}

// functions that stop in between
{
  function* steps(o) { const a = o.a, b = o.b; yield [ a, b ]; yield [ o.a, o.b, o.c ]; }
  hidden.steps = steps;
  for (let round = 0; round < 3; round++) {
    const o = JSON.parse('{ "a": 1, "b": 2 }'), it = hidden.steps(o);
    same(it.next().value, [ 1, 2 ], 'first step');
    wide(o, 10).b = 3;
    o.c = 4;
    same(it.next().value, [ 1, 3, 4 ], 'second step');
  }
}
console.log('ok');
