const check = (got, want, what) => { if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want)); };
const throws = (fn, type, what) => {
  try { fn(); } catch (e) { check(e.constructor, type, what); return; }
  throw new Error(what + ': did not throw');
};
const same = (got, want, what) => check(JSON.stringify(got), JSON.stringify(want), what);

class Point {
  #x; #y; #log = [];
  z = 3;
  constructor(x, y) { this.#x = x; this.#y = y; }
  static x(o) { return o.#x; }
  static setX(o, v) { o.#x = v; }
  static has(o) { return #x in o; }
  static addX(o, v) { o.#x += v; o.#y++; return o.#y--; }
  get x() { return this.#x; }
  get y() { return this.#y; }
  log(v) { this.#log.push(v); return this.#log.length; }
}

// nothing that lists or copies properties sees them
{
  const p = new Point(1, 2);
  for (let i = 0; i < 20; i++) {
    same(Object.keys(p), [ 'z' ], 'keys');
    same(Object.entries(p), [ [ 'z', 3 ] ], 'entries');
    same(Object.getOwnPropertyNames(p), [ 'z' ], 'own names');
    check(Object.getOwnPropertySymbols(p).length, 0, 'own symbols');
    check(Reflect.ownKeys(p).length, 1, 'ownKeys');
    same(Object.getOwnPropertyDescriptors(p), { z: { value: 3, writable: true, enumerable: true, configurable: true } }, 'descriptors');
    same(p, { z: 3 }, 'JSON');
    let names = '';
    for (const name in p) names += name;
    check(names, 'z', 'for in');
    check(Point.has({ ...p }), false, 'spread');
    check(Point.has(Object.assign({}, p)), false, 'assign');
    check(Point.has(structuredClone(p)), false, 'structuredClone');
    check('#x' in p, false, 'by name');
    check(p['#x'], undefined, 'get by name');
  }
  p['#x'] = 'public';
  check(p['#x'] + Point.x(p), 'public1', 'public key with the same name');
}

// objects that are not instances
{
  const p = new Point(1, 2), child = Object.create(p), proxy = new Proxy(p, {});
  for (let i = 0; i < 20; i++) {
    for (const o of [ child, proxy, {}, [], () => {}, Point, Object.create(null), { x: 1 } ]) {
      check(Point.has(o), false, 'has');
      throws(() => Point.x(o), TypeError, 'get');
      throws(() => Point.setX(o, 1), TypeError, 'set');
    }
    for (const o of [ null, undefined, 1, 'a', true, Symbol() ]) {
      throws(() => Point.has(o), TypeError, 'has of a primitive');
      throws(() => Point.x(o), TypeError, 'get of a primitive');
      throws(() => Point.setX(o, 1), TypeError, 'set of a primitive');
    }
    check(Point.x(p), 1, 'the instance');
    check(child.z, 3, 'inherited');
  }
}

// reads and writes of objects with other keys, more than there are places for
{
  const points = [];
  for (let i = 0; i < 300; i++) {
    const p = new Point(i, -i);
    p['k' + i % 60] = 1;
    if (i % 3 === 0) p.more = i;
    if (i % 7 === 0) delete p.z;
    points.push(p);
  }
  for (let round = 0; round < 5; round++) for (let i = 0; i < points.length; i++) {
    const p = points[i];
    check(p.x, i + round * 2, 'x');
    check(Point.addX(p, 1), 1 - i, 'y after ++');
    check(p.y, -i, 'y');
    Point.setX(p, p.x + 1);
    check(p.log(i), round + 1, 'log');
    check(p['k' + i % 60], 1, 'ordinary key');
    check(p.more, i % 3 === 0 ? i : undefined, 'more');
    check(p.z, i % 7 === 0 ? undefined : 3, 'z');
    check(Point.has(p), true, 'has');
  }
}

// frozen, sealed and inextensible instances, prototypes that are instances
{
  for (const change of [ Object.freeze, Object.seal, Object.preventExtensions, o => Object.create(o) && o ]) {
    const p = change(new Point(1, 2));
    for (let i = 0; i < 10; i++) {
      check(p.x, 1 + i, 'before');
      Point.setX(p, 2 + i);
      check(p.x, 2 + i, 'after');
      check(p.log(i), i + 1, 'log');
    }
  }
}

// every evaluation of a class has its own names
{
  const make = i => class { #v = i; #w = 'w' + i; static v(o) { return o.#v; } w() { return this.#w; } };
  const classes = [];
  for (let i = 0; i < 40; i++) classes.push(make(i));
  for (let i = 0; i < 40; i++) {
    const C = classes[i], o = new C();
    for (let j = 0; j < 3; j++) check(C.v(o) + o.w(), i + 'w' + i, 'own class');
    throws(() => classes[(i + 1) % 40].v(o), TypeError, 'another evaluation');
    throws(() => classes[(i + 1) % 40].prototype.w.call(o), TypeError, 'method of another evaluation');
  }
}

// subclasses, each with elements of the same name
{
  class A { #v = 'a'; #n = 0; a() { this.#n++; return this.#v + this.#n; } }
  class B extends A { #v = 'b'; k = 1; b() { return this.#v + this.a(); } }
  class C extends B { #v = 'c'; #w = 'w'; c() { return this.#v + this.#w + this.b(); } }
  const objects = [ new A(), new B(), new C(), new (class extends C { #v = 1; own = 2; })() ];
  for (let i = 1; i < 20; i++) for (let j = 0; j < objects.length; j++) {
    check(objects[j].a(), 'a' + (i * 3 - 2 > 0 ? (j === 0 ? i : j === 1 ? i * 2 - 1 : i * 3 - 2) : 0), 'a');
    if (j > 0) check(objects[j].b(), 'ba' + (j === 1 ? i * 2 : i * 3 - 1), 'b');
    if (j > 1) check(objects[j].c(), 'cwba' + i * 3, 'c');
  }
}

// builtin classes keep them elsewhere
{
  class List extends Array { #n = 0; #m = 1; add(v) { this.push(v); return ++this.#n + this.#m; } }
  class Dict extends Map { #n = 0; #m = 1; put(k, v) { this.set(k, v); this.#n += 2; return this.#n + this.#m; } }
  class Failure extends Error { #code; #extra = 'e'; constructor(message, code) { super(message); this.#code = code; } get code() { return this.#code + this.#extra; } }
  const list = new List(), dict = new Dict(), error = new Failure('m', 5);
  for (let i = 0; i < 20; i++) {
    check(list.add(i), i + 2, 'array');
    check(dict.put(i, i), i * 2 + 3, 'map');
    check(error.code + error.message, '5em', 'error');
  }
  check(list.length + dict.size, 40, 'sizes');
}

// static elements, methods and accessors
{
  class S {
    static #count = 0; static #step = 2; static label = 'S';
    static next() { S.#count += S.#step; return S.#count; }
    static #hidden(v) { return this.label + v; }
    static hidden(v) { return this.#hidden(v); }
    static get #both() { return S.#count; }
    static set #both(v) { S.#count = v; }
    static reset() { const before = S.#both; S.#both = 0; return before; }
  }
  for (let i = 1; i < 20; i++) check(S.next(), i * 2, 'static');
  for (let i = 0; i < 5; i++) check(S.hidden(i), 'S' + i, 'static method');
  check(S.reset(), 38, 'static accessor');
  check(S.next(), 2, 'after the setter');
  throws(() => S.hidden.call(class extends S {}), TypeError, 'a subclass has no static elements of its parent');
}
{
  class M {
    #v = 1; #w = 2;
    #twice(v) { return v * 2 + this.#v; }
    get #sum() { return this.#v + this.#w; }
    set #sum(v) { this.#v = v; }
    get #only() { return 1; }
    set #set(v) {}
    run(v) { this.#sum = v; return this.#twice(v) + this.#sum; }
    static writeMethod(o) { o.#twice = 1; }
    static writeGetter(o) { o.#only = 1; }
    static readSetter(o) { return o.#set; }
    static has(o) { return [ #v in o, #twice in o, #sum in o ].join(); }
    static method(o) { return o.#twice; }
  }
  const m = new M(), other = new M();
  for (let i = 0; i < 20; i++) check(m.run(i), i * 4 + 2, 'method and accessor');
  check(M.has(m) + M.has({}), 'true,true,truefalse,false,false', 'has');
  check(M.method(m), M.method(other), 'one function');
  throws(() => M.writeMethod(m), TypeError, 'method written');
  throws(() => M.writeGetter(m), TypeError, 'getter written');
  throws(() => M.readSetter(m), TypeError, 'setter read');
}

// elements added to any object, once
{
  class Base { constructor(o) { return o; } }
  class Stamp extends Base { #a = 1; #b = 2; static sum(o) { return o.#a + o.#b; } static bump(o) { return o.#a++ + ++o.#b; } }
  const targets = [ {}, { x: 1 }, [], () => {}, new Map(), class {}, Object.create({ y: 1 }), Object.create(null), new Point(1, 2) ];
  for (const o of targets) {
    new Stamp(o);
    check(Stamp.sum(o), 3, 'stamped');
    check(Stamp.bump(o), 4, 'bumped');
    check(Stamp.sum(o), 5, 'after');
    throws(() => new Stamp(o), TypeError, 'twice');
    check(Stamp.sum(o), 5, 'after the second try');
    check(Reflect.ownKeys(o).filter(k => typeof k === 'symbol').length, 0, 'no symbols');
  }
  check(targets[1].x + targets[6].y, 2, 'ordinary properties');
  for (let i = 0; i < 20; i++) {
    const o = { x: i, y: i };
    new Stamp(o);
    check(Stamp.sum(o) + o.x + o.y, 3 + i * 2, 'plain object');
  }
}

// many elements and keys, past what shapes hold
{
  class Big {
    #a = 1; #b = 2; #c = 3; #d = 4; #e = 5; #f = 6; #g = 7; #h = 8; #i = 9; #j = 10; #k = 11; #l = 12; #m = 13;
    sum() { return this.#a + this.#b + this.#c + this.#d + this.#e + this.#f + this.#g + this.#h + this.#i + this.#j + this.#k + this.#l + this.#m; }
    next() { this.#a++; this.#m++; this.#h--; }
  }
  const o = new Big();
  for (let i = 0; i < 100; i++) {
    check(o.sum(), 91 + i, 'sum');
    o.next();
    o['key' + i] = i;
    check(o['key' + (i >> 1)], i >> 1, 'key');
  }
  check(Object.keys(o).length, 100, 'keys');
}

// values that only they reference stay alive
{
  const old = [];
  for (let i = 0; i < 50; i++) old.push(new Point([ i ], { i }));
  for (let round = 0; round < 30; round++) {
    let garbage = [];
    for (let i = 0; i < 20000; i++) garbage.push({ i });
    for (let i = 0; i < old.length; i++) {
      check(old[i].x[0] + old[i].y.i, i * 2 + round, 'kept');
      Point.setX(old[i], [ i + round + 1 ]);
    }
  }
}

// several symbols as ordinary keys
{
  const a = Symbol('a'), b = Symbol('b'), c = Symbol('c');
  const list = o => Reflect.ownKeys(o).map(String).join();
  for (let i = 0; i < 20; i++) {
    const o = { x: i, [a]: 1, [b]: 2, y: i };
    check(o[a] + o[b] + o.x + o.y, 3 + i * 2, 'read');
    check(o[c], undefined, 'absent');
    check(a in o && b in o && !(c in o), true, 'in');
    o[c] = 3;
    o[a] = 4;
    check(list(o), 'x,y,Symbol(a),Symbol(b),Symbol(c)', 'own keys');
    check(list({ ...o }), 'x,y,Symbol(a),Symbol(b),Symbol(c)', 'spread');
    const copy = Object.assign({ z: 1 }, o);
    check(copy[a] + copy[b] + copy[c] + copy.x, 9 + i, 'assign');
    delete o[b];
    check(o[b], undefined, 'deleted');
    check(o[a] + o[c], 7, 'others');
    Object.defineProperty(copy, b, { enumerable: false });
    check(list({ ...copy }), 'z,x,y,Symbol(a),Symbol(c)', 'not enumerable');
    let names = '';
    for (const name in copy) names += name;
    check(names, 'zxy', 'for in');
    check(JSON.stringify(copy), '{"z":1,"x":' + i + ',"y":' + i + '}', 'JSON');
    check(list(Object.freeze({ [a]: 1, [b]: 2 })), 'Symbol(a),Symbol(b)', 'frozen');
  }

  class Range {
    constructor(n) { this.n = n; }
    *[Symbol.iterator]() { for (let i = 0; i < this.n; i++) yield i; }
    get [Symbol.toStringTag]() { return 'Range' + this.n; }
    [Symbol.toPrimitive](hint) { return hint === 'number' ? this.n : 'range'; }
    twice() { return this.n * 2; }
  }
  for (let i = 0; i < 20; i++) {
    const r = new Range(i);
    check([ ...r ].length + r.twice() + +r, i * 4, 'range');
    check(Object.prototype.toString.call(r) + `${r}`, '[object Range' + i + ']range', 'tag');
  }
}

// names made in memory that held other values
{
  const view = new DataView(new ArrayBuffer(8)), numbers = [];
  for (let i = 1; i < 200; i++) {
    view.setUint32(0, i * 65536 + 32771);
    view.setUint32(4, 1000);
    numbers.push(view.getFloat64(0));
  }
  const make = i => class {
    #a = i;
    #b = i + 1;
    sum() { return this.#a + this.#b; }
    set(v) { this.#a = v; }
  };
  for (let round = 0; round < 80; round++) {
    let garbage = [];
    for (let i = 0; i < 4000; i++) {
      const n = j => numbers[(i + j) % numbers.length];
      garbage.push({ a: n(0), b: n(1), c: n(2), d: n(3), e: n(4), f: n(5), g: n(6), h: n(7) });
    }
    garbage = null;
    for (let i = 0; i < 30; i++) {
      const C = make(i), o = new C(), other = new C();
      check(o.sum(), i * 2 + 1, 'private fields of a new class');
      o.set(5);
      check(o.sum() + ' ' + other.sum(), i + 6 + ' ' + (i * 2 + 1), 'private field after a write');
    }
  }
}
