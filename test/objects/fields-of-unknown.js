// fields and private names of classes only known when the program runs, where several of them next to each other are written at once
const hidden = JSON.parse('{}');
const some = x => { hidden[process.argv[1]] = x; return hidden[process.argv[1]]; };
let failed = 0;
const is = (what, got, want) => { if (!Object.is(got, want)) { failed++; console.log(`${what}: ${String(got)} instead of ${String(want)}`); } };
const throws = (what, f, type = TypeError) => {
  try { f(); } catch (e) { is(what, e instanceof type, true); return; }
  failed++; console.log(what + ' does not throw');
};
const keys = o => Reflect.ownKeys(o).map(String).join();
// more than one round: what the first one learns the others use
const often = f => { for (let i = 0; i < 40; i++) f(i); };

// each kind of value
{
  const sign = Symbol('sign');
  class All { a = 1; b = -0; c = NaN; d = 'text'; e = 'tëxt→'; f = null; g; h = true; i = { x: 1 }; j = [ 1, 2 ]; k = () => this.a; l = 12n; m = sign; n = 1.5; o = 2 ** 40; p = /x/g; q = undefined; }
  const C = some(All);
  often(n => {
    const o = new C();
    is('order', keys(o), 'a,b,c,d,e,f,g,h,i,j,k,l,m,n,o,p,q');
    is('zero', o.b, -0); is('nan', o.c, NaN); is('text', o.d, 'text'); is('wide', o.e, 'tëxt→'); is('null', o.f, null); is('none', o.g, undefined);
    is('object', o.i.x, 1); is('list', o.j.length, 2); is('function', o.k(), 1); is('bigint', o.l, 12n); is('symbol', o.m, sign); is('half', o.n, 1.5);
    is('large', o.o, 1099511627776); is('regexp', o.p.source, 'x'); is('undefined', 'q' in o, true);
    o.i.x = n; is('own object', new C().i.x, 1);
  });
}

// the order things happen in
{
  const log = [], note = x => { log.push(x); return x; };
  class Base { constructor() { note('base'); } }
  class Steps extends Base { a = note('a'); #b = note('b'); c = note('c' + this.a + this.#b); static s = note('static'); [note('key')] = note('value'); constructor() { note('before'); super(); note('after' + this.c); } }
  const C = some(Steps);
  log.length = 0;
  often(() => { new C(); is('steps', log.splice(0).join(), 'before,base,a,b,cab,value,aftercab'); });
}

// fields are defined: what stands above isn't asked
{
  const log = [];
  class Base { set a(x) { log.push(x); } get b() { return 'above'; } }
  class Over extends Base { a = 1; b = 2; }
  const C = some(Over);
  often(() => { const o = new C(); is('over a setter', keys(o), 'a,b'); is('over a getter', o.b, 2); });
  is('setter', log.length, 0);
  const proto = some(class { a = 1; b = 2; });
  Object.defineProperty(proto.prototype, 'a', { value: 7, writable: false });
  often(() => is('over a constant', new proto().a, 1));
}

// what the base returned
{
  let give;
  class Base { constructor() { return give(); } }
  class Adds extends Base { a = 1; b = 'x'; #p = 3; #q = 4; sum() { return this.#p + this.#q; } static sum(o) { return o.#p + o.#q; } static has(o) { return #q in o; } set(x) { this.#p = x; this.#q = x; } static set(o, x) { o.#p = x; o.#q = x + 1; } }
  const C = some(Adds);
  const check = (what, o, want = 'a,b') => {
    give = () => o;
    is(what + ': same', new C(), o);
    is(what + ': a', o.a, 1); is(what + ': b', o.b, 'x'); is(what + ': private', C.sum(o), 7); is(what + ': in', C.has(o), true);
    C.set(o, 5); is(what + ': private written', C.sum(o), 11);
    if (want) is(what + ': keys', keys(o), want);
    throws(what + ': twice', () => new C());
  };
  often(() => {
    check('plain', {}); check('others', { z: 1 }, 'z,a,b'); check('same names', { b: 9, a: 8 }, 'b,a'); check('one name', { b: 9 }, 'b,a');
    check('no prototype', Object.create(null)); check('list', [ 1 ], '0,length,a,b'); check('function', () => 1, null); check('map', new Map()); check('date', new Date(0)); check('bytes', new Uint8Array(2), '0,1,a,b');
    check('regexp', /x/, 'lastIndex,a,b'); check('own class', new (class { q = 1; })(), 'q,a,b'); check('frozen value', Object.defineProperty({}, 'c', { value: 1 }), 'c,a,b');
  });
  // what stays as it is
  often(() => {
    const o = Object.defineProperty({}, 'a', { value: 3, writable: false, enumerable: false, configurable: true });
    give = () => o; new C();
    const d = Object.getOwnPropertyDescriptor(o, 'a');
    is('defined again', [ d.value, d.writable, d.enumerable, d.configurable ].join(), '1,true,true,true');
    const u = Object.defineProperty({}, 'a', { get() { return 5; }, configurable: true });
    give = () => u; new C();
    is('accessor becomes data', Object.getOwnPropertyDescriptor(u, 'a').value, 1);
  });
  for (const make of [ () => Object.freeze({ b: 1 }), () => Object.preventExtensions({}), () => Object.defineProperty({}, 'b', { value: 1 }), () => Object.freeze([]), () => Object.freeze(() => 1) ]) often(() => { give = make; throws('closed', () => new C()); });
  const log = [];
  give = () => new Proxy({}, { defineProperty(t, k, d) { log.push(k); return Reflect.defineProperty(t, k, d); }, set() { log.push('set'); return true; }, has() { log.push('has'); return true; }, get(t, k) { log.push('get'); return t[k]; } });
  often(() => { const p = new C(); is('proxy', log.splice(0).join(), 'a,b'); is('private of a proxy', C.sum(p), 7); C.set(p, 1); is('written through no proxy', C.sum(p) + log.length, 3); is('in', C.has(p), true); });
}

// defined twice, names like numbers, symbols and texts that are no names
{
  const key = Symbol('k');
  class Twice { a = 1; a = 2; b = this.a; 7 = 'seven'; 'x y' = 3; [key] = 4; ['c' + String(Date.now()).slice(99)] = 5; 'ü' = 6; '__proto__' = 7; 'constructor2' = 8; d = this.c + this[key]; length = 9; name = 'n'; }
  const C = some(Twice);
  often(() => {
    const o = new C();
    is('twice', keys(o), '7,a,b,x y,c,ü,__proto__,constructor2,d,length,name,Symbol(k)');
    is('values', [ o.a, o.b, o[7], o['x y'], o[key], o.c, o['ü'], Object.getOwnPropertyDescriptor(o, '__proto__').value, o.constructor2, o.d, o.length, o.name ].join(), '2,2,seven,3,4,5,6,7,8,9,9,n');
    is('prototype', Object.getPrototypeOf(o), C.prototype);
  });
}

// private names: read, written, counted, asked for
{
  class Box {
    #a = 1; #b; #c = 'c'; static #made = 0; #list = []; z = 0;
    constructor(b) { this.#b = b; this.#a = b; this.#c += b; Box.#made++; }
    add(x) { this.#a += x; this.#b++; this.#list.push(x); return this.#a + this.#b + this.#list.length; }
    or(x) { this.#c ||= x; this.#c &&= x; this.#b ??= x; return this.#c; }
    get half() { return this.#a / 2; } set half(x) { this.#a = x * 2; }
    #hidden() { return this.#a; } get #view() { return this.#c; } set #view(x) { this.#c = x + '!'; } get #only() { return 1; }
    use() { this.#view = 'v'; return this.#view + this.#hidden(); }
    wrong() { this.#only = 2; } method() { this.#hidden = 1; }
    static same(x, y) { return x.#a === y.#a; } static is(x) { return #a in x; } static made() { return Box.#made; }
    static peek(x) { return x?.#a; } static poke(x, v) { x.#a = v; } static count(x) { return x.#a++; } static take(x) { ({ a: x.#a, b: x.#b } = { a: 5, b: 6 }); return x.#a + x.#b; } static drop(x) { return [ ...[ x.#a, x.#b ] ].join(); }
    static call(x) { return x.#hidden(); } static look(x) { return x.#view; }
  }
  const C = some(Box), none = some({ a: 1 });
  often(n => {
    const o = new C(n), p = new C(n);
    is('count', o.add(3), 2 * n + 5); is('same', C.same(o, p), false); is('same after', C.same(p, new C(n)), true);
    is('logical', o.or('w'), 'w'); is('accessor', (o.half = n, o.half), n); is('methods', o.use(), 'v!' + 2 * n);
    is('in', C.is(o), true); is('not in', C.is(none), false); is('keys', keys(o), 'z'); is('json', JSON.stringify(o), '{"z":0}');
    throws('no setter', () => o.wrong()); throws('a method', () => o.method());
    is('optional', C.peek(null), undefined); is('optional value', C.peek(p), n); C.poke(p, 'text'); is('poked', C.peek(p), 'text'); is('taken', C.take(p), 11); is('list', C.drop(p), '5,6'); is('before', C.count(p), 5); is('after', C.peek(p), 6);
    for (const x of [ none, Object.create(o), [], () => 1, new Map(), 1, 'text', true, 1n, Symbol(), new Proxy(o, {}) ]) {
      const what = typeof x;
      throws('read ' + what, () => C.peek(x)); throws('write ' + what, () => C.poke(x, 1)); throws('count ' + what, () => C.count(x)); throws('call ' + what, () => C.call(x)); throws('look ' + what, () => C.look(x));
      if (what === 'object' || what === 'function') is('has ' + what, C.is(x), false); else throws('in ' + what, () => C.is(x));
    }
    throws('of undefined', () => C.poke(undefined, 1)); throws('of null', () => C.drop(null));
    is('frozen', (C.poke(Object.freeze(p), 8), C.peek(p)), 8);
  });
  is('made', C.made(), 120);
  // another class with the same names
  class Other { #a = 'other'; static peek(x) { return x.#a; } }
  const D = some(Other);
  often(() => { is('other', D.peek(new D()), 'other'); throws('of another class', () => D.peek(new C(1))); throws('the other way', () => C.peek(new D())); });
}

// each evaluation of a class has names of its own
{
  const make = () => class { #x = 1; static get(o) { return o.#x; } static has(o) { return #x in o; } };
  const A = some(make()), B = some(make());
  often(() => { is('own', A.get(new A()), 1); is('has', B.has(new A()), false); throws('the other', () => B.get(new A())); });
}

// what wasn't there yet when it was asked for
{
  class Early { a = this.read(); #p = 1; b = this.read(); read() { try { return this.#p; } catch { return 'not yet'; } } }
  const C = some(Early);
  often(() => { const o = new C(); is('early', o.a, 'not yet'); is('late', o.b, 1); });
  class Write { a = this.write(); #p = 1; write() { try { this.#p = 2; return 'written'; } catch { return 'not yet'; } } get p() { return this.#p; } }
  const D = some(Write);
  often(() => { const o = new D(); is('early write', o.a, 'not yet'); is('value', o.p, 1); });
}

// objects that take in others first
{
  const spread = (x, v) => ({ ...x, a: v, b: 2, c: 'c' }), over = (x, v) => ({ ...x, a: v, get b() { return v; }, c: 1 }), plain = some({ z: 1 }), same = some({ a: 7, b: 8, c: 9 });
  const methods = (x, v) => ({ ...x, a: v, m() { return this.a; }, b: 2, *n() { yield this.a; }, own() { return typeof super.toString === 'function' ? 'object' : 'none'; } });
  const back = some({ c: 1, b: 2, a: 3 }), part = some({ b: 5 }), getter = some({ get a() { return 1; }, b: 4 }), long = some(Object.fromEntries(Array.from({ length: 300 }, (_, i) => [ 'k' + i, i ])));
  often(n => {
    for (const x of [ plain, same, back, part, getter, null, undefined, 'xy', [ 1 ] ]) {
      const o = spread(x, n), before = x == null ? [] : Object.keys(x);
      is('spread', keys(o), [ ...before, ...[ 'a', 'b', 'c' ].filter(k => !before.includes(k)) ].join());
      is('spread values', o.a + o.b + o.c, n + 2 + 'c');
      const q = over(x, n); is('spread getter', q.b, n); is('spread after', q.c, 1);
    }
    for (const x of [ plain, same, back, null ]) {
      const o = methods(x, n);
      is('methods', o.m() + o.n().next().value + o.b + o.own(), n * 2 + 2 + 'object'); is('method name', o.m.name + o.n.name, 'mn'); is('their order', keys(methods(null, 1)), 'a,m,b,n,own');
    }
    const l = spread(long, n); is('many', Object.keys(l).length, 303); is('many value', l.a + l.k299, n + 299);
  });
}

// fields of fields and many of them
{
  class Many { a0 = 0; a1 = 1; a2 = 2; a3 = 3; a4 = 4; a5 = 5; a6 = 6; a7 = 7; a8 = 8; a9 = 9; b0 = 0; b1 = 1; b2 = 2; b3 = 3; b4 = 4; b5 = 5; b6 = 6; b7 = 7; b8 = 8; b9 = 9; c0 = 0; c1 = 1; c2 = 2; c3 = 3; c4 = 4; c5 = 5; c6 = 6; c7 = 7; c8 = 8; c9 = 9; d0 = [ 1 ]; d1 = { a: 1 }; d2 = 'end'; #e0 = [ 2 ]; #e1 = { a: 2 }; get all() { return this.#e0[0] + this.#e1.a + this.d0[0] + this.d1.a; } }
  const C = some(Many), kept = [];
  for (let i = 0; i < 20000; i++) { const o = new C(); if (i % 50 === 0) kept.push(o); }
  for (const o of kept) { is('many fields', Object.keys(o).length, 33); is('their values', Object.values(o).slice(0, 30).join(''), '012345678901234567890123456789'); is('their objects', o.all, 6); }
}

// a prototype that changes in between
{
  class Moves { a = 1; b = 2; #p = 3; get p() { return this.#p; } }
  const C = some(Moves);
  often(n => {
    if (n === 20) Object.defineProperty(C.prototype, 'a', { set() { throw new Error('asked'); }, configurable: true });
    if (n === 30) Object.setPrototypeOf(C.prototype, { get b() { return 9; } });
    const o = new C();
    is('moved', o.a + o.b + o.p, 6);
    Object.setPrototypeOf(o, { p: 1 }); is('another prototype', o.p, 1);
  });
}

if (failed) throw new Error(failed + ' wrong');
console.log('ok');
