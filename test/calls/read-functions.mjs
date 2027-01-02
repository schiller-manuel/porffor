// functions read out of other objects, mostly the exports of CommonJS files: the one stored under that name is called behind a test,
// anything else that is there has to be called as well
import math from './modules/read-functions/math.cjs';
import again from './modules/read-functions/again.cjs';

let failed = 0;
const test = (what, want, run) => {
  let got;
  try { got = String(run()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${what}: ${got}, not ${want}`); }
};

var add = math.add, scale = math.scale, plus = again.plus;
const { next, all: list, Point: Dot, missing = (a, b) => a + '?' + b, loose = add } = math;
test('variables', '3,8,12,7', () => [ add(1, 2), scale(4), scale(4, 3), plus(3, 4) ]);
test('members', '3,8,7,10', () => [ math.add(1, 2), math.scale(4), again.plus(3, 4), again.scale(5) ]);
test('patterns', '1,2,a+b,,5,1?2,3', () => [ next(), next(), list('a', 'b'), list(), new Dot(5).x, missing(1, 2), loose(1, 2) ]);
test('too few and too many', 'NaN,3,NaN', () => [ add(1), add(1, 2, 3), scale() ]);
test('as values', '3,function,add,true', () => [ [ 1, 2 ].reduce(add), typeof add, add.name, add === plus ]);

const scope = math.scope, holder = { scope: math.scope };
test('this', 'undefined,exports,object,object', () => [ scope(), math.scope(), holder.scope(), (0, holder).scope() ]);

// the parameters of a function
const use = ({ add, scale: times = add }, a, b) => [ add(a, b), times(a, b) ];
test('parameters', '5,6,5,5,-1,6', () => [ use(math, 2, 3), use({ add }, 2, 3), use({ add: (a, b) => a - b, scale }, 2, 3) ]);
function first({ either }) { return either(1, 2); }
test('two files', 'math 12,again 12,other', () => [ first(math), first(again.own), first({ either: () => 'other' }) ]);

// one of two
const pick = more => { const f = more ? math.add : math.scale; return f(5, 6); };
test('one of two', '11,30', () => [ pick(true), pick(false) ]);
let either = math.add;
const out = [];
for (const f of [ math.scale, x => 'arrow ' + x, String, math.add ]) { out.push(either(2, 3)); either = f; }
test('a variable that changes', '5,6,arrow 2,2', () => out);
test('a variable that changes, then', '5', () => either(2, 3));

// what is there isn't what was stored
const wrong = (object, ...args) => { const { add } = object; return add(...args) + ' ' + object.add(...args); };
test('another function', '-1 -1', () => wrong({ add: (a, b) => a - b }, 2, 3));
test('the same in a proxy', '5 5', () => wrong(new Proxy(math, {}), 2, 3));
test('a getter', '6 6', () => wrong({ get add() { return (a, b) => a * b; } }, 2, 3));
test('no function', 'TypeError', () => wrong({ add: 5 }, 2, 3));
test('nothing', 'TypeError', () => wrong({}, 2, 3));
test('a class', 'TypeError', () => wrong({ add: class {} }, 2, 3));
test('bound', '12 12', () => wrong({ add: add.bind(null, 10) }, 2));
test('a builtin', '3 3', () => wrong({ add: Math.max }, 2, 3));
test('by a computed name', '6 6', () => { const o = {}; o[[ 'ad', 'd' ].join('')] = scale; return wrong(o, 2, 3); });

// closures: the same function with other variables
const five = math.counter(5), ten = math.counter(10), step = math.step;
test('captured', '6,11,12,7', () => [ five(), step(), math.step(), five() ]);

class Sub extends Dot { twice() { return super.twice() + 1; } }
class Sub2 extends again.Point { twice() { return super.twice() + 2; } }
test('classes', '7,8,6,true,TypeError', () => [ new Sub(3).twice(), new Sub2(3).twice(), new again.Point(3).twice(), new Sub(1) instanceof math.Point, (() => { try { Dot(1); } catch (e) { return e.constructor.name; } })() ]);

// replaced after it was read
math.replace((a, b) => 'replaced ' + a + b);
const later = math.add;
test('replaced', '3,replaced 12,replaced 12,3,replaced 12,3', () => [ add(1, 2), math.add(1, 2), later(1, 2), plus(1, 2), again.late()(1, 2), again.own.add(1, 2) ]);

// a property that hands on itself, and a ring of them
const ring = { a: x => x + 1 };
ring.b = ring.a; ring.a = ring.b; ring.c = ring.c ?? ring.b;
const { a: b, b: a } = ring;
test('ring', '2,3,4', () => [ a(1), b(2), ring.c(3) ]);
if (failed > 0) throw new Error(failed + ' failed');
