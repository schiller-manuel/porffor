// calls through a variable: they test for the functions the program stores in it, anything else goes the general way
'use strict';
const same = (a, b, what) => { if (!Object.is(a, b)) throw new Error(`${what}: ${String(a)} instead of ${String(b)}`); };
const throws = (fn, type, what) => {
  try { fn(); } catch (e) {
    same(e instanceof type, true, what);
    return;
  }
  throw new Error(what + ': no error');
};
const hide = x => [ x ][0];

// one that changes
let f = a => a + 1;
const callF = (...a) => f(a[0], a[1]);
same(callF(1), 2, 'first');
f = (a, b) => a * b;
same(callF(3, 4), 12, 'second');
same(callF(3), NaN, 'too few');
f = hide(a => 'other ' + a);
same(callF(1), 'other 1', 'one from elsewhere');
f = parseInt;
same(callF('12', 8), 10, 'a builtin');
f = Math.max;
same(callF(3, 7), 7, 'a builtin of an object');
f = callF.bind(null, 1);
same(typeof f, 'function', 'bound');
for (const x of [ null, undefined, 5, 'text', {}, [], Symbol(), 1n ]) {
  f = x;
  throws(() => callF(1), TypeError, 'no function');
}
f = class { constructor() { this.a = 1; } };
throws(() => callF(1), TypeError, 'a class without new');
same(new f().a, 1, 'a class');

// recursion ends in whatever the variable holds by then
let fact = n => n < 2 ? 1 : n * fact(n - 1);
const first = fact;
same(first(5), 120, 'recursion');
fact = n => 100 + n;
same(first(5), 520, 'recursion through another one');

// closures with an environment each
function outer(x) {
  const add = y => x + y;
  let either = x > 1 ? y => x - y : add;
  const count = () => ++x;
  const before = [ add(10), either(1) ];
  count();
  either = either === add ? count : add;
  return [ ...before, add(10), either(1), x ].join();
}
same(outer(1), '11,2,12,3,3', 'closures 1');
same(outer(5), '15,4,16,7,6', 'closures 2');
const adders = [ 1, 2, 3 ].map(n => { const add = y => n + y; return add; });
let adder = adders[0];
const sum = () => { let s = 0; for (const x of adders) { adder = x; s = s * 10 + adder(1); } return s; };
same(sum(), 234, 'the same function with other environments');

// more than are tested for
let many = () => 0;
const all = [];
all.push(many); many = () => 1; all.push(many); many = () => 2; all.push(many); many = () => 3; all.push(many);
many = () => 4; all.push(many); many = () => 5; all.push(many); many = () => 6; all.push(many); many = () => 7; all.push(many);
let digits = '';
for (const x of all) { many = x; digits += many(); }
same(digits, '01234567', 'many');

// all kinds of parameters
let p = function () { return arguments.length + ':' + [ ...arguments ].join(); };
const callP = () => [ p(), p(1), p(1, 2, 3, 4, 5, 6) ].join(' ');
same(callP(), '0: 1:1 6:1,2,3,4,5,6', 'arguments');
p = (...rest) => rest.length;
same(callP(), '0 1 6', 'rest');
p = (a = 'a', b = a + 'b') => a + b;
same(callP(), 'aab 11b 3', 'defaults');
p = ({ length } = 'four', [ x ] = [ 9 ]) => length + x;
throws(() => p(null), TypeError, 'pattern');
same(p('abc', 'xyz'), '3x', 'patterns');
p = (a, b, c, d, e, g) => [ a, b, c, d, e, g ].map(String).join('');
same(callP(), 'undefined'.repeat(6) + ' 1' + 'undefined'.repeat(5) + ' 123456', 'six');
same(p(...[ 1, 2, 3 ], ...'abc'), '123abc', 'spread');

// this, new and new.target
let m = function (a) { return this === undefined ? 'none ' + a : this.x + a; };
same(m(1), 'none 1', 'no this');
same(m.call({ x: 1 }, 1), 2, 'call');
same(m.apply({ x: 2 }, [ 1 ]), 3, 'apply');
let Maker = function (a) { this.a = a; this.made = new.target === Maker; };
const made = new Maker(3);
same(made.a, 3, 'new');
same(made.made, true, 'new.target');
const Old = Maker;
Maker = function (a) { return { a: a * 2 }; };
same(new Maker(3).a, 6, 'new of another one');
same(made instanceof Old, true, 'the prototype');
same(new Old(1).made, false, 'new.target of another one');
Maker = a => a;
throws(() => new Maker(1), TypeError, 'an arrow function with new');
throws(() => Old(1), TypeError, 'without new and this');

// generators and async functions
let steps = function* (n) { for (let i = 0; i < n; i++) yield i; };
same([ ...steps(3) ].join(), '0,1,2', 'generator');
steps = n => [ n ];
same([ ...steps(3) ].join(), '3', 'no generator');
let later = async x => x + 1;
const promise = later(1);
same(promise instanceof Promise, true, 'async');
later = x => x;
same(later(1), 1, 'not async');
let order = '';
promise.then(x => { order += x; if (order !== '2') throw new Error('async: ' + order); });

// the same name in other scopes
const twice = x => x * 2;
{
  const twice = x => x + 'twice';
  same(twice(1), '1twice', 'inner');
}
const useTwice = twice => twice(1);
same(useTwice(x => x - 1), 0, 'a parameter');
same(twice(1), 2, 'outer');

// functions that make functions, and one of two
const make = n => () => n;
let made1 = make(1), made2 = made1;
made1 = make(2);
same(made1() * 10 + made2(), 21, 'made');
const pick = x => { const g = x ? () => 'yes' : () => 'no'; return g(); };
same(pick(1) + pick(0), 'yesno', 'one of two');
let lazy;
const useLazy = () => (lazy ||= () => 'lazy')();
same(useLazy() + useLazy(), 'lazylazy', 'made when needed');

// results known to be numbers next to others
let number = x => x * 2;
let total = 0;
for (let i = 0; i < 4; i++) {
  total += number(i);
  number = i === 1 ? x => 'x' + x : x => x * 2;
}
same(total, '2x26', 'number or string');
