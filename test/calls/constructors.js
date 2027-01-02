// new hands the instance to functions that never look at new.target, and keeps it for its own result
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};

const box = {};
const other = { other: true };

// each of these returns something else, called with new and without
const makers = {
  nothing: function (x) { this.x = x; },
  empty: function (x) { this.x = x; return; },
  undef: function (x) { this.x = x; return undefined; },
  voided: function (x) { this.x = x; return void 0; },
  self: function (x) { this.x = x; return this; },
  number: function (x) { this.x = x; return 5; },
  string: function (x) { this.x = x; return 'a'; },
  wide: function (x) { this.x = x; return '\u1234'; },
  bool: function (x) { this.x = x; return true; },
  nul: function (x) { this.x = x; return null; },
  symbol: function (x) { this.x = x; return Symbol.iterator; },
  bigint: function (x) { this.x = x; return 5n; },
  object: function (x) { this.x = x; return other; },
  func: function (x) { this.x = x; return check; },
  array: function (x) { this.x = x; return [ x ]; },
  boxed: function (x) { this.x = x; return new String('a'); },
  either: function (x) { this.x = x; if (x) return other; },
  finals: function (x) { this.x = x; try { return 5; } finally { this.y = x; } },
  finalsObject: function (x) { this.x = x; try { return other; } finally { this.y = x; } },
  finalsWins: function (x) { this.x = x; try { return other; } finally { return 1; } },
  arrow: function (x) { this.x = x; const f = () => { return other; }; f(); },
  nested: function (x) { this.x = x; const f = function () { return other; }; f(); }
};
const results = {};
for (const name of Object.keys(makers)) {
  const F = makers[name];
  const made = new F(name), viaObject = new makers[name](name), plain = F.call(box, name);
  results[name] = [
    made === other ? 'other' : made === check ? 'check' : Array.isArray(made) ? 'array' : made instanceof String ? 'boxed' : made instanceof F && made.x === name ? 'instance' : 'bad',
    viaObject === made || (viaObject instanceof F && viaObject.x === name) || (Array.isArray(viaObject) && Array.isArray(made)) || (viaObject instanceof String && made instanceof String),
    plain === box ? 'this' : typeof plain
  ].join();
}
check(JSON.stringify(results), JSON.stringify({
  nothing: 'instance,true,undefined', empty: 'instance,true,undefined', undef: 'instance,true,undefined', voided: 'instance,true,undefined',
  self: 'instance,true,this', number: 'instance,true,number', string: 'instance,true,string', wide: 'instance,true,string', bool: 'instance,true,boolean',
  nul: 'instance,true,object', symbol: 'instance,true,symbol', bigint: 'instance,true,bigint', object: 'other,true,object', func: 'check,true,function',
  array: 'array,true,object', boxed: 'boxed,true,object', either: 'other,true,object', finals: 'instance,true,number', finalsObject: 'other,true,object',
  finalsWins: 'instance,true,number', arrow: 'instance,true,undefined', nested: 'instance,true,undefined'
}), 'results');

// the same for functions called by name
function Nothing(x) { this.x = x; }
function Num(x) { this.x = x; return 5; }
function Obj(x) { this.x = x; return other; }
function Either(x) { this.x = x; if (x) return other; }
function Self(x) { if (x === 0) { this.x = 'end'; return; } this.x = new Self(x - 1); return x; }
check(new Nothing(1).x + new Num(2).x, 3, 'by name');
check(new Obj(1), other, 'object by name');
check(new Either(1), other, 'object once');
check(new Either(0).x, 0, 'instance once');
check(new Self(3).x.x.x.x, 'end', 'recursive');
check([ new Nothing(1).x, new Nothing(2).x, new Num(new Nothing(3).x).x ].join(), '1,2,3', 'several');
function Named(undefined) { return undefined; }
check(new Named(other), other, 'parameter named undefined');
check(typeof Num.call({}, 1), 'number', 'number by name');

// new.target itself, through arrows and eval, with and without new
function Target() { this.t = new.target; }
function Arrow() { this.t = (() => () => new.target)()(); }
function Evals() { this.t = eval('new.target'); }
function EvalArrow() { this.t = (() => eval('new.target'))(); }
function Inner() { this.t = new.target; this.u = (function () { return new.target; })(); }
function Default(x = new.target) { this.t = x; }
function Guard() { if (!new.target) return new Guard(); this.t = Guard; }
for (const F of [ Target, Arrow, Evals, EvalArrow, Inner, Default, Guard ]) {
  check(new F().t, F, F.name + ' with new');
  if (F !== Guard) check((F.call(box), box.t), undefined, F.name + ' without');
  check(Reflect.construct(F, []).t, F, F.name + ' reflect');
}
check(Guard().t, Guard, 'guard');
check(new Inner().u, undefined, 'inner function');
check(new Target().t, Target, 'by name');
check(Reflect.construct(Target, [], Nothing).t, Nothing, 'other new.target');
check(Reflect.construct(Nothing, [ 1 ], Target) instanceof Target, true, 'prototype of new.target');
check(Reflect.construct(Obj, [ 1 ], Target), other, 'object with other new.target');
check(Reflect.construct(Num, [ 4 ], Target).x, 4, 'number with other new.target');

// 0 to 6 arguments, a list, and what is left over
function Args(a, b, c, d, e, f) { this.s = [ a, b, c, d, e, f, arguments.length ].join(); }
function Rest(a, ...r) { this.s = a + ':' + r.length + ':' + r.join(); }
const lib = { Args, Rest };
check(new lib.Args().s, ',,,,,,0', '0');
check(new lib.Args(1).s, '1,,,,,,1', '1');
check(new lib.Args(1, 2).s, '1,2,,,,,2', '2');
check(new lib.Args(1, 2, 3).s, '1,2,3,,,,3', '3');
check(new lib.Args(1, 2, 3, 4).s, '1,2,3,4,,,4', '4');
check(new lib.Args(1, 2, 3, 4, 5).s, '1,2,3,4,5,,5', '5');
check(new lib.Args(1, 2, 3, 4, 5, 6, 7).s, '1,2,3,4,5,6,7', '7');
for (const list of [ [], [ 1 ], [ 1, 2, 3, 4 ], [ 1, 2, 3, 4, 5 ] ]) {
  check(new lib.Args(...list).s, [ ...list, ...Array(6 - list.length), list.length ].join(), 'list of ' + list.length);
  check(new lib.Rest(0, ...list).s, '0:' + list.length + ':' + list.join(), 'rest of ' + list.length);
  check(new Args(...list).s, [ ...list, ...Array(6 - list.length), list.length ].join(), 'named list of ' + list.length);
}
check(new lib.Rest(1, 2).s + new Rest(1, 2, 3).s, '1:1:21:2:2,3', 'rest');

// classes on top of plain functions
class FromNothing extends Nothing { constructor(x) { super(x); this.y = x; } }
class FromObject extends Obj { constructor(x) { super(x); this.seen = x; } }
class FromNumber extends Num {}
class FromTarget extends Target {}
class FromArgs extends Args { constructor(...a) { super(...a); } }
class FromMany extends Args { constructor() { super(1, 2, 3, 4, 5); } }
const made = new FromNothing(3);
check([ made.x, made.y, made instanceof FromNothing, made instanceof Nothing ].join(), '3,3,true,true', 'from nothing');
check(new FromObject(6), other, 'from object');
check(other.seen, 6, 'from object this');
check(new FromNumber(4).x, 4, 'from number');
check(new FromTarget().t, FromTarget, 'from target');
check(new FromArgs(1, 2, 3).s, '1,2,3,,,,3', 'from args');
check(new FromMany().s, '1,2,3,4,5,,5', 'from many');
let threw = null;
try { FromNothing(1); } catch (e) { threw = e; }
check(threw instanceof TypeError, true, 'class without new');

// bound functions, proxies and builtins
const Bound = Nothing.bind(null, 8), BoundTarget = Target.bind(null), BoundObject = Obj.bind(null, 1);
check(new Bound().x, 8, 'bound');
check(new Bound() instanceof Nothing, true, 'bound instance');
check(new BoundTarget().t, Target, 'bound target');
check(new BoundObject(), other, 'bound object');
check(Reflect.construct(BoundTarget, [], Nothing).t, Nothing, 'bound with other new.target');
const Proxied = new Proxy(Target, {}), Trapped = new Proxy(Nothing, { construct: (t, a, n) => ({ x: a[0] * 2, own: n === Trapped }) });
check(new Proxied().t, Proxied, 'proxy');
check(new Trapped(4).x + ':' + new Trapped(4).own, '8:true', 'proxy trap');
const builtins = { Map, Array, Date, Error, Object, String, Uint8Array };
check(new builtins.Map([ [ 1, 2 ] ]).get(1), 2, 'Map');
check(new builtins.Array(1, 2, 3, 4, 5).length, 5, 'Array');
check(new builtins.Date(5).getTime(), 5, 'Date');
check(new builtins.Error('m').message, 'm', 'Error');
check(typeof new builtins.Object(1), 'object', 'Object');
check(new builtins.String('abc').length, 3, 'String');
check(new builtins.Uint8Array(3).length, 3, 'Uint8Array');
class Stack extends Array { top() { return this[this.length - 1]; } }
check(new Stack(1, 2, 3).top(), 3, 'from Array');

// what is not a constructor stays one that throws, after its arguments ran
let ran = 0;
const refused = { arrow: () => {}, method() {}, async: async function () {}, gen: function* () {}, number: 1, undef: undefined, parse: JSON.parse };
for (const name of Object.keys(refused)) {
  threw = null;
  try { new refused[name](ran++); } catch (e) { threw = e; }
  check(threw instanceof TypeError, true, name);
}
check(ran, Object.keys(refused).length, 'arguments ran');

// the instance is made after the arguments and is there when the constructor throws
const order = [];
function Late() { order.push(Object.getPrototypeOf(this) === Late.prototype); }
new Late(order.push('arg'), Late.prototype = { late: true });
check(order.join(), 'arg,true', 'order');
function Throws(x) { this.x = x; box.kept = this; throw x; }
threw = null;
try { new Throws(12); } catch (e) { threw = e; }
check(threw + ':' + box.kept.x, '12:12', 'throws');

// sloppy this without new
function Sloppy() { return this; }
check(Sloppy(), globalThis, 'sloppy this');
check(typeof Sloppy.call(1), 'object', 'sloppy primitive');
check(new Sloppy() instanceof Sloppy, true, 'sloppy new');

// new x.Name() looks for the functions stored as Name first
{
  const Class = { create() { return function () { this.init.apply(this, arguments); }; } };
  const make = value => function () { this.value = value; };
  const lib = {};
  lib.Point = Class.create();
  lib.Point.prototype = { init(x, y) { this.x = x; this.y = y; this.count = arguments.length; } };
  lib.Size = Class.create();
  lib.Size.prototype = { init(w) { this.w = w; } };
  lib.One = make(1);
  lib.Two = make(2);
  lib.Three = (function () { return function (x) { this.value = 3 + x; }; })();
  lib.Undef = function (x) { this.x = x; return undefined; };
  lib.Number = function (x) { this.x = x; return 5; };
  lib.Object = function (x) { this.x = x; return other; };
  lib.Either = function (x) { this.x = x; if (x) return other; };
  lib.Target = function () { this.target = new.target; };
  lib.Maybe = function (x) { this.x = x; this.made = new.target !== undefined; return x; };
  lib.Many = function (a, b, c, d, e, f) { this.text = [ a, b, c, d, e, f ].join(); };
  lib.Args = function () { this.text = arguments.length + ':' + [ ...arguments ].join(); };
  lib.Rest = function (a, ...rest) { this.text = a + ':' + rest.length + ':' + rest.join(); };
  lib.Late = function () { this.late = false; };
  for (let i = 0; i < 3; i++) {
    const p = new lib.Point(1, 2), q = new lib.Point(1), r = new lib.Point(1, 2, 3, 4, 5, 6), s = new lib.Size(7);
    check([ p.x, p.y, p.count, q.x, q.y, q.count, r.y, r.count, s.w ].join(), '1,2,2,1,,1,2,6,7', 'factory');
    check(p instanceof lib.Point && !(p instanceof lib.Size) && s instanceof lib.Size, true, 'factory prototype');
    check(new lib.One().value + ',' + new lib.Two().value + ',' + new lib.Three(1).value, '1,2,4', 'closures');
    check(new lib.One() instanceof lib.One && !(new lib.One() instanceof lib.Two), true, 'closure prototype');
    check(new lib.Undef(1).x + new lib.Number(2).x + new lib.Either(0).x, 3, 'kept');
    check(new lib.Object(1), other, 'object');
    check(new lib.Either(1), other, 'either');
    check(new lib.Target().target, lib.Target, 'new.target');
    check(new lib.Maybe(1).made && new lib.Maybe(other) === other && lib.Maybe.call({}, 1) === 1, true, 'maybe');
    check(new lib.Many(1, 2, 3, 4, 5, 6).text, '1,2,3,4,5,6', 'many');
    check(new lib.Many(1, 2).text, '1,2,,,,', 'few');
    check([ new lib.Args(), new lib.Args(1), new lib.Args(1, 2, 3, 4), new lib.Args(1, 2, 3, 4, 5) ].map(x => x.text).join(' '), '0: 1:1 4:1,2,3,4 5:1,2,3,4,5', 'arguments');
    check([ new lib.Rest(), new lib.Rest(1), new lib.Rest(1, 2), new lib.Rest(1, 2, 3, 4, 5, 6) ].map(x => x.text).join(' '), 'undefined:0: 1:0: 1:1:2 1:5:2,3,4,5,6', 'rest');
  }

  // whatever is there when it runs counts
  const late = () => new lib.Late(1, 2);
  check(late().late, false, 'first');
  const first = lib.Late;
  lib.Late = class { constructor() { this.late = 'class' + arguments.length; } };
  check(late().late, 'class2', 'class');
  lib.Late = class extends first { constructor(...args) { super(...args); this.late += args.length; } };
  check(late().late + ',' + (late() instanceof first), '2,true', 'derived');
  lib.Late = first.bind(null, 1);
  check(late().late + ',' + (late() instanceof first), 'false,true', 'bound');
  lib.Late = new Proxy(first, {});
  check(late().late + ',' + (late() instanceof first), 'false,true', 'proxy');
  lib.Late = new Proxy(first, { construct: (target, args, newTarget) => ({ late: args.length + ',' + (newTarget === lib.Late) }) });
  check(late().late, '2,true', 'proxy trap');
  lib.Late = Map;
  check((() => { try { return late(); } catch (e) { return e.constructor; } })(), TypeError, 'builtin');
  for (const bad of [ undefined, null, 1, 'a', {}, () => {}, { m() {} }.m, async function () {}, function* () {}, Math.max, new Proxy(() => {}, {}) ]) {
    lib.Late = bad;
    check((() => { try { return late(); } catch (e) { return e.constructor; } })(), TypeError, 'not a constructor');
  }

  // callee, then arguments, then the check
  const log = [];
  const from = { get Ordered() { log.push('callee'); return undefined; } };
  try { new from.Ordered(log.push('argument')); } catch (e) { log.push(e.constructor === TypeError); }
  check(log.join(), 'callee,argument,true', 'order');
  lib.Swap = function () { this.swapped = false; };
  check(new lib.Swap(lib.Swap = null).swapped, false, 'read before the arguments');
  lib.Proto = function () { this.is = Object.getPrototypeOf(this); };
  lib.Proto.prototype = other;
  check(new lib.Proto().is, other, 'prototype');
  lib.Proto.prototype = 5;
  check(new lib.Proto().is, Object.prototype, 'no prototype');
}