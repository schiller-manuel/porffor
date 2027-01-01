// functions bound in place: methods bound in constructors, several targets, bound again and again, renamed ones
let failed = 0;
const n = process.argv.length > 99 ? 2 : 1;
const test = (name, want, fn) => {
  const out = [];
  const log = v => { out.push(typeof v === 'function' ? 'function' : typeof v === 'object' && v ? `{${Object.keys(v).join(' ')}}` : String(v)); };
  try { log(fn(log)); } catch (e) { out.push('! ' + e.name); }
  if (out.join() !== want) { failed++; console.log(`${name}: got ${out.join()}, want ${want}`); }
};
const about = f => `${f.name} ${f.length}`;

test('method bound in the constructor', '3,5,3,true,true,bound on 1', log => { class A { constructor() { this.n = 0; this.on = this.on.bind(this); } on(x) { return this.n += x; } } const a = new A(), b = new A(), { on } = a; on(n); log(on(2)); log(b.on(5)); log(a.n); log(Object.hasOwn(a, 'on')); log(a.on === on); return about(on); });
test('with a value', '15,25bound on 1', log => { class A { constructor() { this.n = 10 * n; this.on = this.on.bind(this, 5); } on(x, y) { return this.n += x * y; } } const { on } = new A(); log(on(1)); return on(2, 7) + about(on); });
test('in a derived class', '5,50,5,bound on 1bound bound on 1', log => {
  class A { constructor() { this.n = n; this.on = this.on.bind(this); } on(x) { return this.n + x; } }
  class B extends A { on(x) { return super.on(x) * 10; } }
  class C extends A { constructor() { super(); this.on = this.on.bind({ n: 100 }); } }
  const a = new A().on, b = new B().on, c = new C().on;
  log(a(4)); log(b(4)); log(c(4)); return about(b) + about(c);
});
test('several targets', '0 0 8,bound a 1,1 1 8 9,bound b 1,2 2 2 8 9,bound c 0,3 3 8 9,bound d 0,m 1 /m 1  7/m 1 0/m 1', log => {
  function a(x, y) { return [ this.k, x, y ].join(' '); }
  function b(x, y, z = 7) { return [ this.k, x, y, z ].join(' '); }
  function c(x, ...r) { return [ this.k, x, r.length, ...r ].join(' '); }
  function d() { return [ this.k, ...arguments ].join(' '); }
  const l = [ a, b, c, d ];
  for (let i = 0; i < l.length; i++) { const f = l[i].bind({ k: i }, i * n); log(f(8, 9)); log(about(f)); }
  return l.map(f => f.bind({ k: 'm' }, 1)()).join('/');
});
test('one of two', '9bound  1', log => { const f = (n > 1 ? function (x) { return this.a + x; } : function (x, y) { return this.b + x + y; }).bind({ a: 1, b: 2 }, 3); return f(4) + about(f); });
test('this of every kind', 'numbertrue,objectfalse,stringtrue,objectfalse,objecttrue,objectfalse,undefinedtrue,objectfalse,booleantrue,objectfalse,objecttrue,objecttrue,object', log => {
  function s() { 'use strict'; return this; }
  function t() { return this; }
  for (const x of [ 5 * n, `a${n}`, null, undefined, true, { n } ]) { const f = s.bind(x), g = t.bind(x); log(typeof f() + (f() === x)); log(typeof g() + (g() === x)); }
  return (() => typeof this).bind(5)();
});
test('bound again', 'bound a 3,bound bound a 2,1 5 6 7,bound bound bound a 1', log => { function a(x, y, z) { return [ this.k, x, y, z ].join(' '); } let f = a.bind({ k: n }); log(about(f)); f = f.bind({ k: 2 }, 5); log(about(f)); f = f.bind({ k: 3 }, 6); log(f(7)); return about(f); });
test('bound in a loop', '1 0 1 2,bound bound bound bound bound bound a 0', log => { function a(x, y, z) { return [ this.k, x, y, z ].join(' '); } let f = a.bind({ k: n }); for (let i = 0; i < 5; i++) f = f.bind(null, i); log(f(7)); return about(f); });
test('init called again', 'bound on 1,4,bound bound bound bound bound on 1', log => { class A { constructor() { this.v = n; } init() { this.on = this.on.bind(this); return this; } on(x) { return this.v += x; } } const a = new A().init(); log(about(a.on)); for (let i = 0; i < 4; i++) a.init(); log(a.on(3)); return about(a.on); });

test('constructor', '{a b t},6,true,5,true,undefined,false,{0 1},bound bound P 0', log => {
  function P(a, b) { this.a = a; this.b = b; this.t = new.target === P; }
  P.prototype.sum = function () { return this.a + this.b; };
  const Q = P.bind({ a: 'other' }, n), R = Q.bind(null, 4);
  const q = new Q(5), r = new R();
  log(q); log(q.sum()); log(q.t); log(r.sum()); log(r instanceof P); log(Q.prototype); log(Object.hasOwn(Q, 'prototype')); log(Object.getOwnPropertyNames(Q));
  return about(R);
});
test('class', '8,bound K 0,! TypeError', log => { class K { constructor(x) { this.x = x; } get y() { return this.x * 2; } } const Q = K.bind(null, n + 3); log(new Q().y); log(about(Q)); return Q(); });
test('constructor returning an object', '{},{mine}', log => { function P(x) { if (x > 1) return { mine: x }; } const Q = P.bind(null); log(new Q(1)); return new Q(2 * n); });
test('Reflect.construct', 'true,true,true', log => { function P(x) { this.x = x; this.t = new.target; } class O {} const Q = P.bind(null, n), o = Reflect.construct(Q, [], O); log(o instanceof O); log(o.t === O); return new Q().t === P; });
test('no constructors', 'TypeError,TypeError,TypeError,TypeError,4', log => { const bad = [ ((a, b) => a), ({ m() {} }).m, async function () {}, function* () {} ]; for (const f of bad) { const g = f.bind(null, n); try { log(new g()); } catch (e) { log(e.name); } } return bad.length; });
test('generator and async', '1 3,2,true', log => { const f = (function* (x, y) { yield this.k; yield x + y; }).bind({ k: n }, 1), g = (async function (x) { log(x + this.k); }).bind({ k: n }, 1); log([ ...f(2) ].join(' ')); return g() instanceof Promise; });
test('getter', '1bound get y 0', log => { class K { get y() { return this.x; } } const f = Object.getOwnPropertyDescriptor(K.prototype, 'y').get.bind({ x: n }); return f() + about(f); });
test('call and apply', '1 1 ,1 1 2', log => { function a(x, y) { return [ this.k, x, y ].join(' '); } const f = a.bind({ k: n }); log(f.call({ k: 6 }, 1)); return f.apply({ k: 7 }, [ 1, 2 ]); });
test('as a callback', '{0 1 2},16 17 18', log => { const o = { k: 10 * n, add(x, i) { return this.k + x + i; } }; log([ 1, 2, 3 ].map(o.add.bind(o))); return [ 1, 2, 3 ].map(o.add.bind(o, 5)).join(' '); });
test('kept by others', '82 3', log => { const m = new Map(); function a(x) { return this.k + x; } for (let i = 0; i < 3; i++) m.set(i, a.bind({ k: i * n }, 1)); let r = 0; for (const [ k, f ] of m) r += k * f(); const l = JSON.parse('[ 1, 2 ]'); return r + l.map(a.bind({ k: 1 })).join(' '); });
test('bind of others', '6,mine,! TypeError', log => { const o = { k: n, bind(x) { return this.k + x; } }; log(o.bind(5)); const f = function () { return this; }; f.bind = () => 'mine'; log(f.bind(o)); return ({ bind: Function.prototype.bind }).bind(null); });
test('text', 'function () { [native code] },true,{0},6', log => { function a() { return n; } const f = a.bind(null), g = f.bind(null); log(String(f)); log(String(g) === String(f)); f.extra = 5; log(Object.keys(f)); return f.extra + g(); });

test('renamed', 'bound b1 1', log => { function a(x, y) { return x + y; } Object.defineProperty(a, 'name', { value: `b${n}` }); return about(a.bind(null, 1)); });
test('another length', 'bound a 6,bound a 0,bound a 0', log => { function a(x, y) { return x + y; } Object.defineProperty(a, 'length', { value: 7 * n }); log(about(a.bind(null, 1))); Object.defineProperty(a, 'length', { value: 'x' }); log(about(a.bind(null))); Object.defineProperty(a, 'length', { value: -Infinity }); return about(a.bind(null)); });
test('name deleted', 'bound ,0', log => { function a(x, y) { return x + y; } delete a.name; log(a.bind(null, 1).name); delete a.length; return a.bind(null).length; });
test('static name', 'bound s1,bound ', log => { class K { static name = `s${n}`; } class L { static name() {} } log(K.bind(null).name); return L.bind(null).name; });
const any = [];
const given = change => log => { const a = (x, y) => x + y; any.length = 0; any.push(a, { a }); JSON.stringify(any); if (any[n - 1]) change(any[n - 1]); const b = a.bind(null, n); log(a.name); log(a.length); log(b(4)); log(b.name); return b.length; };
test('renamed elsewhere', 'given,2,5,bound given,1', given(f => { Object.defineProperty(f, 'name', { value: 'given' }); }));
test('length changed elsewhere', 'a,5,5,bound a,4', given(f => { Object.defineProperty(f, 'length', { value: 5 }); }));
test('both changed elsewhere', 'q,9,5,bound q,8', given(f => { Object.defineProperties(f, { name: { value: 'q' }, length: { value: 9 } }); }));
test('changed through Reflect', 'r,0,5,bound r,0', given(f => { Reflect.defineProperty(f, 'name', { value: 'r' }); Reflect.deleteProperty(f, 'length'); }));
test('deleted elsewhere', ',0,5,bound ,0', given(f => { delete f.name; delete f[[ 'x', 'length' ][n]]; }));

process.exit(failed ? 1 : 0);
