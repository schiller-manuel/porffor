
// new asks for the prototype once, whoever makes the object, and what a constructor returns keeps its own
const never = () => Math.random() > 2;
const check = (name, got, want) => {
  if (got !== want) throw new Error(`${name}: ${got} instead of ${want}`);
};
const told = f => {
  try { return f(); } catch (e) { return e.constructor.name; }
};
const log = [];
const seen = target => new Proxy(target, {
  get(t, k, r) { log.push(String(k)); return Reflect.get(t, k, r); },
  getPrototypeOf(t) { log.push('getPrototypeOf'); return Reflect.getPrototypeOf(t); },
});
const asked = (name, f, questions, want) => {
  log.length = 0;
  const got = told(f);
  check(name + ', asked', log.join(), questions);
  check(name, String(got), String(want));
};

function Old(a) { this.a = a; }
Old.prototype.where = 'old';
class Base { constructor(a) { this.a = a; } get where() { return 'base'; } }
class Sub extends Base { constructor(a) { super(a); this.b = 1; } get where() { return 'sub ' + super.where; } }
const POld = seen(Old), PBase = seen(Base), PSub = seen(Sub);
asked('function', () => new POld(1).where + new POld(2).a, 'prototype,prototype', 'old2');
asked('class', () => new PBase(1).where, 'prototype', 'base');
asked('subclass', () => new PSub(1).where, 'prototype', 'sub base');
asked('Reflect.construct', () => Reflect.construct(POld, [ 1 ]).where, 'prototype', 'old');
asked('with another new.target', () => Reflect.construct(Old, [ 1 ], PBase).where, 'prototype', 'base');
asked('two proxies', () => Reflect.construct(POld, [ 1 ], PBase).where, 'prototype', 'base');
asked('bound', () => new (seen(Old.bind(null, 3)))().a, 'prototype', 3);
{
  const B = POld.bind(null, 3);
  asked('bound from a proxy', () => new B().a, 'prototype', 3);
}
asked('a proxy of a proxy', () => new (seen(POld))(1).where, 'prototype,prototype', 'old');
{
  const PArray = seen(Array), PPromise = seen(Promise);
  asked('Array.from', () => Array.from.call(PArray, [ 1, 2 ]).join(), 'prototype', '1,2');
  asked('Array.of', () => Array.of.call(PArray, 1, 2).join(), 'prototype', '1,2');
  asked('Promise.resolve', () => Promise.resolve.call(PPromise, 1) instanceof Promise, 'prototype', true);
  const list = [ 1, 2, 3 ];
  list.constructor = { [Symbol.species]: PArray };
  asked('species', () => list.map(x => x + 1).join(), 'prototype', '2,3,4');
}
{
  class Over extends PBase { constructor() { super(5); } get where() { return 'over ' + super.where; } }
  asked('super', () => new Over().where, '', 'over base');
  const P = new Proxy(Old, {
    construct(t, args, n) { log.push('construct ' + (n === P)); return Reflect.construct(t, args, n); },
    get(t, k, r) { log.push(String(k)); return Reflect.get(t, k, r); },
  });
  asked('with a trap', () => new P(1).where, 'construct true,prototype', 'old');
}

const all = {
  Object, Array, Map, Set, WeakMap, WeakSet, Date, RegExp, Promise, Error, TypeError, AggregateError, String, Number, Boolean,
  ArrayBuffer, DataView, Uint8Array, Float64Array, BigInt64Array, WeakRef, FinalizationRegistry, URL, URLSearchParams
};
const given = {
  Promise: [ () => {} ], DataView: [ new ArrayBuffer(8) ], WeakRef: [ {} ], FinalizationRegistry: [ () => {} ], AggregateError: [ [] ],
  URL: [ 'http://a.b/' ], Map: [ [ [ 1, 2 ] ] ], Set: [ [ 1 ] ]
};
for (const name of Object.keys(all)) {
  for (const args of [ given[name] ?? [], ...(name === 'Map' || name === 'Set' ? [ [] ] : []) ]) {
    const C = never() ? null : all[name];
    const P = seen(C);
    asked(name, () => Object.getPrototypeOf(new P(...args)) === C.prototype, 'prototype', true);
    class X extends C {}
    const x = new X(...args);
    check(name + ', extended', [ x instanceof X, x instanceof C, Object.getPrototypeOf(x) === X.prototype ].join(), 'true,true,true');
    function Y() {}
    Y.prototype = Object.create(C.prototype);
    check(name + ', Reflect', Object.getPrototypeOf(Reflect.construct(C, args, Y)) === Y.prototype, true);
    Y.prototype = 3;
    if (!name.startsWith('URL')) check(name + ', no prototype', Object.getPrototypeOf(Reflect.construct(C, args, Y)) === C.prototype, true);
  }
}
{
  function Y() {}
  const I = never() ? null : Iterator;
  check('Iterator', Object.getPrototypeOf(Reflect.construct(I, [], Y)) === Y.prototype, true);
  Y.prototype = null;
  check('Iterator, no prototype', Object.getPrototypeOf(Reflect.construct(I, [], Y)) === Iterator.prototype, true);
  asked('Proxy', () => typeof Reflect.construct(never() ? null : Proxy, [ {}, {
    getPrototypeOf() { log.push('getPrototypeOf'); return null; },
    setPrototypeOf() { log.push('setPrototypeOf'); return true; }
  } ], function () {}), '', 'object');
}

// what is returned keeps its prototype
const other = { other: 1 };
function F(a) { if (a) return other; this.b = 2; }
function G() { return Object.create(G.prototype); }
function Z() {}
{
  const f = never() ? null : F, b = never() ? null : F.bind(null), g = never() ? null : G;
  for (const [ name, C ] of [ [ 'function', f ], [ 'bound', b ] ]) {
    check(name + ', another', Reflect.construct(C, [ 1 ], Z), other);
    check(name + ', another as before', Object.getPrototypeOf(other), Object.prototype);
    check(name + ', its own', Object.getPrototypeOf(Reflect.construct(C, [], Z)), Z.prototype);
  }
  const x = Reflect.construct(g, [], Z);
  check('instance of itself', x instanceof G && !(x instanceof Z), true);
  class X extends g {}
  const y = new X();
  check('instance of itself, super', y instanceof G && !(y instanceof X), true);
}
{
  class T { t() { return 1; } }
  const P = new Proxy(T, { construct: (t, args) => new t(...args) });
  class X extends P { x() {} }
  const x = new X();
  check('made by a trap', [ x instanceof T, x instanceof X, typeof x.x, x.t() ].join(), 'true,false,undefined,1');
}
{
  const added = [];
  class M extends Map { set(k, v) { added.push(k); return super.set(k, v); } }
  const m = Reflect.construct(never() ? null : Map, [ [ [ 1, 2 ], [ 3, 4 ] ] ], M);
  check('adder of new.target', added.join() + m.size, '1,32');
}

console.log('fine');
