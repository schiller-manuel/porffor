// what one function's reads and writes found is used by others: each must drop it when it changes, and not use what is
// only right for the first
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const times = (n, f) => { for (let i = 0; i < n; i++) f(i); };
// the first object of a prototype isn't cached
const inherit = proto => { Object.create(proto); return Object.create(proto); };
function Known() {}

// has to come first, while nothing changed yet that caches depend on. writes to a string that looks like an object
{
  const text = '\0'.repeat(65536);
  const write = (o, v) => { o.added = v; };
  times(3, i => write(text, i + 1));
  check(text.length, 65536, 'string written to');
  check(({}).absent, undefined, 'absent after a write to a string');
}

// a key found on a prototype by one function, then by a second one, then the chain changes
{
  const far = { v: 'far', f: () => 'far' }, near = inherit(far), o = inherit(near);
  const get1 = o => o.v, get2 = o => o.v, call1 = o => o.f(), call2 = o => o.f(), in1 = o => 'v' in o, in2 = o => 'v' in o;
  times(3, () => {
    check(get1(o), 'far', 'read');
    check(call1(o), 'far', 'call');
    check(in1(o), true, 'in');
  });
  times(3, () => {
    check(get2(o), 'far', 'second read');
    check(call2(o), 'far', 'second call');
    check(in2(o), true, 'second in');
  });
  near.v = 'near';
  near.f = () => 'near';
  times(3, () => {
    check(get2(o), 'near', 'second read, nearer prototype');
    check(call2(o), 'near', 'second call, nearer prototype');
    check(get1(o), 'near', 'read, nearer prototype');
    check(call1(o), 'near', 'call, nearer prototype');
  });
  delete near.v;
  delete far.v;
  times(3, () => {
    check(in2(o), false, 'second in, deleted');
    check(in1(o), false, 'in, deleted');
    check(get2(o), undefined, 'second read, deleted');
  });
  times(3, () => check(in2(o), false, 'second in, absent'));
  far.v = 'back';
  times(3, () => {
    check(in2(o), true, 'second in, added');
    check(get2(o), 'back', 'second read, added');
  });
}

// read-only data found by one function, then read and written by others
{
  const make = () => Object.defineProperty({}, 'v', { value: 1, configurable: true });
  const get = o => o.v;
  const readWrite = (o, v) => { const was = o.v; o.v = v; return was; };
  const inWrite = (o, v) => { const was = 'v' in o; o.v = v; return was; };
  times(5, i => {
    const a = make(), b = make();
    check(get(a), 1, 'read-only');
    check(readWrite(a, 2 + i), 1, 'read-only, then written');
    check(get(a), 1, 'read-only after a read and a write');
    check(inWrite(b, 2 + i), true, 'in, then written');
    check(get(b), 1, 'read-only after in and a write');
  });
}

// functions and objects with the same keys. what they inherit differs
{
  const like = f => {
    const o = {};
    for (const k of [ 'length', 'name', 'prototype' ]) {
      const d = Object.getOwnPropertyDescriptor(f, k);
      if (d) Object.defineProperty(o, k, d);
    }
    return o;
  };
  const arrow = () => 0;
  function F() {}
  Function.prototype.m = () => 'function';
  Object.prototype.m = () => 'object';
  Function.prototype.n = 'function';
  Object.prototype.n = 'object';
  for (const f of [ arrow, F ]) {
    const o = like(f), other = { x: 1 };
    const call = x => x.m(), read1 = x => x.n, read2 = x => x.n, read3 = x => x.n;
    times(5, () => {
      check(call(f), 'function', 'call of a function\'s');
      check(call(o), 'object', 'call of an object\'s');
      check(read1(f), 'function', 'read of a function\'s');
      check(read2(other), 'object', 'read of another object\'s');
      check(read2(o), 'object', 'read of an object\'s');
      check(read3(o), 'object', 'read of an object\'s first');
      check(read3(f), 'function', 'read of a function\'s next');
    });
  }

  // a function known when compiling next to objects
  const o = like(Known), other = { x: 1 };
  const both = x => x.m() + Known.m();
  times(5, () => {
    check(both(o), 'objectfunction', 'known function');
    check(both(other), 'objectfunction', 'known function after another object');
  });
  delete Function.prototype.m;
  delete Object.prototype.m;
  delete Function.prototype.n;
  delete Object.prototype.n;

  // a function's read-only key
  const g = Object.defineProperty(() => 0, 'v', { value: 1, configurable: true });
  const readWrite = (x, v) => { const was = x.v; if (v !== undefined) x.v = v; return was; };
  const get = x => x.v;
  times(5, () => {
    const o = Object.defineProperty(like(g), 'v', { value: 1, configurable: true });
    check(readWrite(g), 1, 'read-only of a function');
    check(readWrite(o, 2), 1, 'read-only of an object like it');
    check(get(o), 1, 'read-only of an object like it, written');
  });
}

// a key added by a function that added it to others of the same shape
{
  const make = () => { const o = {}; o.a = 1; return o; };
  const add = (o, v) => { o.late = v; };
  const get = o => o.late;
  times(20, i => {
    const o = make();
    add(o, i);
    check(get(o), i, 'added');
  });

  // to a prototype, where others found it absent
  const proto = make(), o = inherit(proto);
  times(5, () => check(get(o), undefined, 'absent'));
  add(proto, 'late');
  check(get(o), 'late', 'added to a prototype');

  // to closed objects
  const closed = Object.preventExtensions(make());
  add(closed, 1);
  check(get(closed), undefined, 'added to a closed object');
  check(Object.keys(closed).join(), 'a', 'keys of a closed object');
}

// private elements added to objects without room for more
{
  class Base { constructor(o) { return o; } }
  class Stamp extends Base {
    #x = 'x';
    #y = 'y';
    static get(o) { return o.#x + o.#y; }
  }
  const all = [];
  times(200, i => all.push({ a: i, b: 'b' + i, c: i / 2 }));
  for (const o of all) new Stamp(o);
  times(200, i => {
    const o = all[i];
    check(o.a, i, 'a');
    check(o.b, 'b' + i, 'b');
    check(o.c, i / 2, 'c');
    check(Stamp.get(o), 'xy', 'private');
  });
}
