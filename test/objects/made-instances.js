// what instanceof says about a value of unknown type when unknown code can or can't have made instances
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const some = text => JSON.parse(text);
const caught = x => { try { throw x; } catch (e) { return e; } };
class A { constructor(v) { this.v = v; } }
class B { constructor(v) { this.v = v; } get w() { return this.v * 2; } }
class A2 extends A { constructor(v) { super(v); this.u = v + 1; } }
test('never leaves', '3 7 7 none none none', () => [ new A(n), new A2(n * 3), new B(4), some('{"v":9}'), null, 'v' ].map(x => { const e = caught(x); return e instanceof A2 ? e.v + e.u : e instanceof A ? e.v * 3 : e instanceof B ? e.w - 1 : 'none'; }).join(' '));
class C { constructor(v) { this.v = v; } }
test('setPrototypeOf', '5 undefined', () => { const x = Object.setPrototypeOf(some('{"v":5}'), C.prototype), e = caught(x); return e instanceof C ? e.v + ' ' + e.w : 'no'; });
class D { constructor(v) { this.v = v; } }
test('__proto__', '6', () => { const x = some('{"v":6}'); x.__proto__ = D.prototype; const e = caught(x); return e instanceof D ? e.v : 'no'; });
class E { constructor(v) { this.v = v; } }
test('Object.create', '7', () => { const x = Object.create(E.prototype, some('{"v":{"value":7}}')), e = caught(x); return e instanceof E ? e.v : 'no'; });
class F { constructor(v) { this.v = v; } }
test('Reflect.construct', '8', () => { const x = Reflect.construct(some('0') ? F : Date, [ 0 ], F); x.v = 8; const e = caught(x); return e instanceof F ? e.v : 'no'; });
class G { constructor(v) { this.v = v; } }
test('literal', '9', () => { const e = caught({ __proto__: G.prototype, v: 9 }); return e instanceof G ? e.v : 'no'; });
const Base = some('[0]').concat(class { constructor(v) { this.v = v; } })[1];
class H extends Base { }
test('of an unknown class', '10', () => { const e = caught(new H(10)); return e instanceof H ? e.v : 'no'; });
function I(v) { this.v = v; }
test('another prototype', 'no 12', () => { const x = new I(11); I.prototype = some('{"k":1}'); const e = caught(x), y = caught(Object.setPrototypeOf(some('{"v":12}'), I.prototype)); return (e instanceof I ? e.v : 'no') + ' ' + (y instanceof I ? y.v : 'no'); });
class J { constructor(v) { this.v = v; } }
test('by symbol', '13', () => { Object.defineProperty(J, Symbol.hasInstance, { value: x => x.v === 13 }); const e = caught(some('{"v":13}')); return e instanceof J ? e.v : 'no'; });
class K { constructor(v) { this.v = v; } }
test('given away later', '14 14', () => {
  const f = x => { const e = caught(x); return e instanceof K ? e.v : 'no'; };
  const r = f(new K(14)), x = some('{"v":14}');
  Object.setPrototypeOf(x, some('{"p":null}').p ?? K.prototype);
  return r + ' ' + f(x);
});
class L { constructor(v) { this.v = v; } }
test('proxy', '15 no', () => { const e = caught(new Proxy(new L(15), {})), g = caught(new Proxy(some('{"v":1}'), {})); return (e instanceof L ? e.v : 'no') + ' ' + (g instanceof L ? g.v : 'no'); });
class M { constructor(v) { this.v = v; } }
test('trap', '16', () => { const e = caught(new Proxy(some('{"v":16}'), { getPrototypeOf: () => M.prototype })); return e instanceof M ? e.v : 'no'; });
const N = class { constructor(v) { this.v = v; } }, made = [ N, A ];
test('one of two', '17 18 no', () => [ new N(17), new A(18), some('{"v":19}') ].map((x, k) => { const e = caught(x); return e instanceof made[k % 2] ? e.v : 'no'; }).join(' '));
class P { static of(v) { const p = Object.create(this.prototype); p.v = v; return p; } }
class Q extends P { }
test('static maker', '20 21 no', () => [ P.of(20), Q.of(21), some('{}') ].map(x => { const e = caught(x); return e instanceof Q ? e.v : e instanceof P ? e.v : 'no'; }).join(' '));
class R { constructor(v) { this.v = v; } }
test('changed prototype', '22 23', () => { const x = new A(22), e = () => { const e = caught(x); return e instanceof R ? e.v + 1 : e instanceof A ? e.v : 'no'; }, r = e(); Object.setPrototypeOf(x, R.prototype); return r + ' ' + e(); });
process.exit(failed ? 1 : 0);
