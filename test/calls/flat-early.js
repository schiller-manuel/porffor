// what an object's properties are before the object is there
const failed = [];
const same = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};
const thrown = fn => {
  try { return fn(); } catch (e) { return e.name; }
};

// var: there is no object yet
same('var', [ thrown(() => Early.a), thrown(readEarly), typeof Early ], [ 'TypeError', 'TypeError', 'undefined' ]);
function readEarly() { return Early.a; }
var Early = { a: 1 };
Early.b = 2;
same('var later', [ readEarly(), Early.b ], [ 1, 2 ]);

// let and const: the name has no value yet
same('const', [ thrown(() => Constant.a), thrown(readConstant), thrown(() => { Constant.b = 1; }), thrown(callConstant) ], [ 'ReferenceError', 'ReferenceError', 'ReferenceError', 'ReferenceError' ]);
function readConstant() { return Constant.a; }
function callConstant() { return Constant.f(); }
const Constant = { a: 1, b: 2, f() { return this.a + this.b; } };
same('const later', [ readConstant(), callConstant() ], [ 1, 3 ]);
same('let', [ thrown(() => Variable.a++), thrown(() => typeof Variable.a) ], [ 'ReferenceError', 'ReferenceError' ]);
let Variable = { a: 1 };
Variable.a++;
same('let later', Variable.a, 2);

// while the object is made
const Self = { a: 1, b: thrown(() => Self.a), c: () => Self.a };
same('itself', [ Self.b, Self.c() ], [ 'ReferenceError', 1 ]);
var Own = { a: 1, b: thrown(() => Own.a) };
same('its own var', [ Own.a, Own.b ], [ 1, 'TypeError' ]);

// a property that comes later: undefined until then, a call of it throws
const Later = {};
const readLater = () => [ Later.a === undefined, thrown(() => Later.f()) ];
same('before', readLater(), [ true, 'TypeError' ]);
Later.a = 1;
Later.f = () => 'f';
same('after', readLater(), [ false, 'f' ]);
const Between = {};
Between.a = Between.b === undefined;
Between.b = 5;
Between.c = Between.b + 1;
same('in between', [ Between.a, Between.b, Between.c ], [ true, 5, 6 ]);
Between.d = Between.d === undefined ? 'first' : 'again';
same('in its own value', Between.d, 'first');

// only made on some way
if (failed.length === 0) var Sometimes = { a: 1 };
same('in a block', Sometimes.a, 1);
if (failed.length < 0) var Never = { a: 1 };
same('never', thrown(() => Never.a), 'TypeError');
const Options = {};
if (failed.length === 0) Options.fast = true;
if (failed.length < 0) Options.slow = true;
same('some of them', [ Options.fast, Options.slow === undefined ], [ true, true ]);
var guarded = guarded || { n: 0 };
guarded.n++;
var guarded = guarded || { n: 10 };
if (typeof guarded === 'undefined') var guarded = { n: 20 };
same('guards', guarded.n, 1);

// functions that run before the object is there use it after
const queue = [];
const start = () => queue.push(() => Service.state);
start();
const Service = { state: 'on', stop() { Service.state = 'off'; } };
same('later calls', queue[0](), 'on');
Service.stop();
same('later calls', queue[0](), 'off');
class Uses { static at = thrown(() => After.a); read() { return After.a; } }
const After = { a: 1 };
same('classes', [ Uses.at, new Uses().read() ], [ 'ReferenceError', 1 ]);
const order = [];
const Order = { a: order.push('a'), b: order.push('b'), get: order.push('get') };
Order.c = order.push('c');
same('order', [ order, Order.a, Order.c ], [ [ 'a', 'b', 'get', 'c' ], 1, 4 ]);

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
