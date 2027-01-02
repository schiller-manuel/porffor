// a proxy of a function on the right of instanceof is asked for Symbol.hasInstance and the prototype, like the function itself
const n = process.argv.length, log = [];
const check = (name, got, want) => {
  if (String(got) !== String(want)) throw new Error(`${name}: got ${got}, want ${want}`);
};
const result = f => { try { return String(f()); } catch (e) { return e.constructor.name; } };

class A { constructor(x) { this.x = x; } }
class B extends A {}
const P = new Proxy(A, { get(t, k, r) { log.push(String(k)); return Reflect.get(t, k, r); } });
const list = [ new A(n), new B(n), {}, null, 5, new P(n), Object.create(A.prototype) ];
log.length = 0;
check('traced', list.map(x => x instanceof P), 'true,true,false,false,false,true,true');
check('what is read', log.slice(0, 4), 'Symbol(Symbol.hasInstance),prototype,Symbol(Symbol.hasInstance),prototype');
check('no prototype for primitives', log.filter(k => k === 'prototype').length, 5);

const Q = new Proxy(P, {});
check('two of them', list.map(x => x instanceof Q), 'true,true,false,false,false,true,true');
class C extends Q { constructor() { super(3); this.y = 1; } }
check('extended', [ new C() instanceof Q, new C() instanceof C, new C() instanceof A, C.prototype instanceof P ], 'true,true,true,true');
check('called by name', [ P, Q, new Proxy({}, {}), A ].map(f => Function.prototype[Symbol.hasInstance].call(f, new A(n))), 'true,true,false,true');

const own = new Proxy({ [Symbol.hasInstance]: x => x === n }, {}), odd = new Proxy(function () {}, { get: (t, k) => k === Symbol.hasInstance ? null : B[k] });
check('its own method', [ n instanceof own, 'n' instanceof own ], 'true,false');
check('without the method', [ new A(1) instanceof odd, new B(1) instanceof odd ], 'false,true');
check('no function', [ {}, [], new Proxy({}, {}) ].map(t => result(() => list[0] instanceof new Proxy(t, {}))), 'TypeError,TypeError,TypeError');
check('no prototype', [ () => 1, A.bind(null, 1) ].map(t => result(() => list[0] instanceof new Proxy(t, {}))), 'TypeError,TypeError');
check('no prototype, primitive', result(() => 5 instanceof new Proxy(() => 1, {})), 'false');
console.log('fine');
