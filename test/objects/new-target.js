// constructors that create their object with its first fields, reached in all ways: the prototype comes from new.target
const same = (actual, expected, what) => {
  if (actual !== expected) throw new Error(`${what}: ${String(actual)} instead of ${String(expected)}`);
};
const throws = (fn, what) => {
  try { fn(); } catch (e) {
    if (!(e instanceof TypeError)) throw new Error(`${what}: threw ${e}`);
    return;
  }
  throw new Error(`${what}: did not throw`);
};

class Base { constructor(a) { this.a = a; this.b = 2; } }
class Derived extends Base { constructor(a) { super(a); this.c = 3; } }
class Late extends Base { constructor(a) { const f = () => super(a); f(); this.c = 3; } }
function Plain(a) { this.a = a; this.b = 2; }
class OfPlain extends Plain { constructor(a) { super(a); this.c = 3; } }

class Other { get mark() { return 'other'; } }
function OtherF() {}
OtherF.prototype.mark = 'otherF';
class ReadOnly {}
Object.defineProperty(ReadOnly.prototype, 'b', { value: 1 });
const proxied = new Proxy(Other, {}), bound = Other.bind(null);

const all = [ Base, Derived, Late, Plain, OfPlain ];
for (let i = 0; i < 40; i++) for (const C of all) {
  const made = [
    [ new C(i), C ], [ new (new Proxy(C, {}))(i), C ], [ new (C.bind(null, i))(), C ],
    [ Reflect.construct(C, [ i ]), C ], [ Reflect.construct(C, [ i ], Other), Other ], [ Reflect.construct(C, [ i ], OtherF), OtherF ],
    [ Reflect.construct(C, [ i ], proxied), Other ], [ Reflect.construct(C, [ i ], bound), null ]
  ];
  for (const Parent of [ C, new Proxy(C, {}) ]) {
    const Sub = class extends Parent {};
    made.push([ new Sub(i), Sub ]);
  }
  made.forEach(([ o, F ], k) => {
    const what = `${C.name}, way ${k}, round ${i}`;
    same(Object.getPrototypeOf(o), F ? F.prototype : Object.prototype, what + ', prototype');
    same(o.mark, F === Other ? 'other' : F === OtherF ? 'otherF' : undefined, what + ', inherited');
    same(JSON.stringify(o), `{"a":${i},"b":2${C === Base || C === Plain ? '' : ',"c":3'}}`, what + ', fields');
  });
  // sloppy functions ignore that they can't write it
  const readOnly = () => Reflect.construct(C, [ i ], ReadOnly);
  if (C === Plain || C === OfPlain) same(readOnly().b, 1, C.name + ', read-only in new.target');
    else throws(readOnly, C.name + ', read-only in new.target');
}

// functions are also called without new, with nothing or with an object that exists
const strict = (() => {
  'use strict';
  function Strict(a) { this.a = a; this.b = 2; }
  return Strict;
})();
const taken = { b: 1 };
for (let i = 0; i < 40; i++) {
  same(JSON.stringify(new strict(i)), `{"a":${i},"b":2}`, 'strict function');
  throws(() => strict(i), 'strict function without new');
  throws(() => strict.call(undefined, i), 'strict function on undefined');
  throws(() => strict.call(null, i), 'strict function on null');
  const o = i & 1 ? {} : { b: 1 };
  strict.call(o, i);
  same(JSON.stringify(o), i & 1 ? `{"a":${i},"b":2}` : `{"b":2,"a":${i}}`, 'strict function on an object');
  strict.call(taken, i);
  same(taken.a, i, 'strict function on the same object');
}
same(JSON.stringify(taken), '{"b":2,"a":39}', 'object used by all calls');

// a field that is set twice, and class fields. many objects are alive, so the memory for each kind is used up again and again
class Twice { constructor(v, i) { this.a = i; this.b = v; this.c = i; this.a = [ i ]; } }
class Fields { a = [ this.i ]; b = {}; constructor(v, i) { this.c = i; this.b = v; this.a = [ i ]; } }
class OnlyFields { a = [ 1 ]; b = { i: 0 }; c = 0; }
function TwiceF(v, i) { this.b = i; this.a = [ i ]; this.b = v; this.c = i; }
const LIVE = 12000;
for (const F of [ Twice, Fields, OnlyFields, TwiceF ]) {
  const live = [], none = F === OnlyFields;
  for (let i = 0; i < LIVE * 6; i++) {
    live[i % LIVE] = new F({ i }, i);
    if (i % LIVE === LIVE - 1) for (let k = 0; k < LIVE; k++) {
      const o = live[k], of = i - LIVE + 1 + k;
      same(o.a[0], none ? 1 : of, F.name + ', a');
      same(o.b.i, none ? 0 : of, F.name + ', b');
      same(o.c, none ? 0 : of, F.name + ', c');
      same(Object.keys(o).length, 3, F.name + ', number of keys');
    }
  }
}
