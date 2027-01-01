// methods are called directly while the receiver's property is the expected function
'use strict';
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const throws = (fn, what) => {
  try { fn(); } catch (e) {
    if (e instanceof TypeError) return;
    throw new Error(what + ': threw ' + e);
  }
  throw new Error(what + ': did not throw');
};

class A {
  foo(a, b) { return [ 'A', this.n, a, b, arguments.length ].join(); }
  bar(x) { return x === undefined ? 'none' : x; }
}
class B extends A {
  foo(a, b, c) { return 'B' + super.foo(a, b) + c; }
}
const a = new A(), b = new B();
a.n = 1;
b.n = 2;

// missing and extra arguments, overridden and inherited methods from one place
const calls = o => [ o.foo(1), o.foo(1, 2), o.foo(1, 2, 3), o.foo(1, 2, 3, 4, 5, 6), o.bar(), o.bar(7, 8) ].join(' ');
for (let i = 0; i < 3; i++) {
  check(calls(a), 'A,1,1,,1 A,1,1,2,2 A,1,1,2,3 A,1,1,2,6 none 7', 'A');
  check(calls(b), 'BA,2,1,,2undefined BA,2,1,2,2undefined BA,2,1,2,23 BA,2,1,2,23 none 7', 'B');
}

// replaced on the prototype, then on the object, with other kinds of functions
A.prototype.foo = function (z) { return 'new' + z + this.n; };
check(calls(a), 'new11 new11 new11 new11 none 7', 'replaced on A');
check(calls(b), 'Bnew12undefined Bnew12undefined Bnew123 Bnew123 none 7', 'replaced for super');
a.foo = (...rest) => 'own' + rest.length;
check(calls(a), 'own1 own2 own3 own6 none 7', 'arrow with rest');
a.foo = Math.max;
check(calls(a), '1 2 3 6 none 7', 'builtin');
a.foo = calls.bind(null, { foo: () => 'x', bar: () => 'y' });
check(calls(a), 'x x x x y y x x x x y y x x x x y y x x x x y y none 7', 'bound');
a.foo = new Proxy(function (x) { return this === a && x; }, {});
check(calls(a), '1 1 1 1 none 7', 'proxy');
for (const value of [ 5, 'text', undefined, null, {}, Symbol('s') ]) {
  a.foo = value;
  throws(() => a.foo(1), 'not a function');
}
delete a.foo;
check(a.foo(3), 'new31', 'own property deleted');
throws(() => ({}).missing(1), 'missing method');

// one function expression, many closures
const counter = n => ({ up() { return ++n; }, get() { return n; } });
const c1 = counter(10), c2 = counter(20);
for (let i = 0; i < 3; i++) {
  c1.up();
  c2.up();
  c2.up();
}
check(c1.get(), 13, 'first closure');
check(c2.get(), 26, 'second closure');

// the method is read before the arguments run
let order = '';
const arg = x => { order += 'arg' + x + ' '; return x; };
const o = { get sum() { order += 'get '; return function (x, y) { order += 'call'; return x + y; }; } };
check(o.sum(arg(1), arg(2)), 3, 'getter');
check(order, 'get arg1 arg2 call', 'order');
const swap = { m() { return 'old'; } };
const change = () => { swap.m = () => 'new'; };
check(swap.m(change()), 'old', 'replaced by an argument');
check(swap.m(), 'new', 'replaced before the call');

// new.target, generators, async functions, parameters that are not plain names, more than four
function F() {
  if (!new.target) return 'plain';
  this.x = 1;
}
const kinds = {
  k: 5, F,
  *gen(x) { yield x; yield this.k; },
  async twice(x) { return x * 2; },
  five(p, q, r, s, { t }) { return p + q + r + s + t; },
  six(p, q, r, s, t, u) { return [ p, q, r, s, t, u ].join(''); },
  defaults(p, q = p + this.k, ...rest) { return p + q + rest.length; },
};
for (let i = 0; i < 3; i++) {
  check(kinds.F(), 'plain', 'constructor called as a method');
  check(new kinds.F().x, 1, 'method called as a constructor');
  check([ ...kinds.gen(4) ].join(), '4,5', 'generator');
  check(kinds.twice(21) instanceof Promise, true, 'async');
  check(kinds.five(1, 2, 3, 4, { t: 5 }), 15, 'destructured fifth');
  check(kinds.five.apply(null, [ 1, 2, 3, 4, { t: 5 } ]), 15, 'destructured fifth with apply');
  check(kinds.six(1, 2, 3, 4, 5, 6) + kinds.six(1) + kinds.six(1, 2, 3, 4, 5, 6, 7), '1234561123456', 'six');
  check(kinds.defaults(1) + kinds.defaults(1, 2, 3, 4), 12, 'defaults');
}

// names that builtin prototypes have too
class Bag {
  constructor() { this.items = []; }
  push(x) { this.items.push(x); return this; }
  at(i) { return 'bag' + this.items.at(i); }
  concat(x) { return this.items.concat(x).length; }
}
const at = (x, i) => x.at(i);
for (let i = 0; i < 3; i++) {
  check(at(new Bag().push(1).push(2), 1), 'bag2', 'own at');
  check(at([ 3, 4 ], 1), 4, 'array at');
  check(at('xyz', 1), 'y', 'string at');
  check(at({ at: i => i * 2 }, 4), 8, 'own at of a plain object');
  throws(() => at({}, 1), 'no at');
  throws(() => at(undefined, 1), 'at of undefined');
}
check(new Bag().push(1).concat([ 2, 3 ]), 3, 'own concat');

// methods of primitives
Number.prototype.half = function () { return this / 2; };
String.prototype.half = function () { return this.slice(0, this.length / 2); };
const half = x => x.half();
for (let i = 0; i < 3; i++) {
  check(half(8), 4, 'number');
  check(half('abcd'), 'ab', 'string');
  check(half({ half() { return this.v; }, v: 'mine' }), 'mine', 'object');
}
throws(() => half(null), 'method of null');
throws(() => half(undefined), 'method of undefined');

// small methods that get back to themselves, directly or through another
class Leaf {
  sum() { return this.v; }
}
class Pair {
  constructor(l, r) { this.l = l; this.r = r; }
  sum() { return this.l.sum() + this.r.sum(); }
}
const leaf = v => Object.assign(new Leaf(), { v });
check(new Pair(new Pair(leaf(1), leaf(2)), new Pair(leaf(3), new Pair(leaf(4), leaf(5)))).sum(), 15, 'tree');
const steps = {
  even(n) { return n === 0 ? 'even' : this.odd(n - 1); },
  odd(n) { return n === 0 ? 'odd' : this.even(n - 1); }
};
for (let i = 0; i < 5; i++) check(steps.even(i), i % 2 ? 'odd' : 'even', 'even and odd');

// small methods that write their params, their this and what the caller holds, and throw half way
const box = {
  n: 0,
  add(x) { x += 1; this.n += x; return x; },
  addTo(o, x) { o.n += x; o = this; o.n++; if (x > 2) throw new RangeError('over ' + this.n); return o; }
};
let x = 5;
check(box.add(x) + x, 11, 'param written');
const seen = [];
for (let i = 1; i < 5; i++) {
  let state = 'start' + i;
  try {
    state = 'in';
    box.addTo(box, i).add(i);
    state = 'out';
  } catch (e) { state += e.message; } finally { seen.push(state, box.n); }
}
check(seen.join(), 'out,10,out,16,inover 20,20,inover 25,25', 'thrown from a small method');