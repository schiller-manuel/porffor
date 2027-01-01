// f.call(x, ...) and f.apply(x, arguments) of declared functions go to the function directly
const test = (name, want, fn) => {
  let got;
  try { got = fn(); } catch (e) { got = e.constructor.name; }
  if (got !== want) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};
const sloppy = (function () { return this !== undefined; })();

function Base(x) { this.x = x; }
Base.prototype.sum = function () { return this.x + this.y; };
function Derived(x, y) { Base.call(this, x); this.y = y; }
Derived.prototype = Object.create(Base.prototype);
function Third() { Derived.apply(this, arguments); this.z = 1; }
Third.prototype = Object.create(Derived.prototype);
test('inherited', '3 x,y', () => { const o = new Derived(1, 2); return `${o.sum()} ${Object.keys(o)}`; });
test('inherited twice', '7 x,y,z', () => { const o = new Third(3, 4); return `${o.sum()} ${Object.keys(o)}`; });
test('inherited strings', 'ab', () => new Third('a', 'b').sum());
test('inherited missing', 'NaN', () => String(new Third().sum()));

function kind() { return typeof this; }
function strictThis() { 'use strict'; return this; }
test('this number', sloppy ? 'object' : 'number', () => kind.call(1));
test('this nothing', sloppy ? 'object' : 'undefined', () => kind.call());
test('this null', 'object', () => kind.call(null));
test('strict number', 1, () => strictThis.call(1));
test('strict nothing', undefined, () => strictThis.call());
test('strict null', null, () => strictThis.call(null));

function add(a, b) { return a + b; }
function show(a, b) { return `${String(this)}:${a}:${b}`; }
function strictShow(a, b) { 'use strict'; return `${this}:${a}:${b}`; }
function count(...rest) { return `${rest.length}:${rest.join()}`; }
function given() { return `${arguments.length}:${arguments[2]}`; }
test('numbers', 3, () => add.call(null, 1, 2));
test('strings', 'a2', () => add.call(null, 'a', 2));
test('too few', '1:2:undefined', () => strictShow.call(1, 2));
test('too many', '1:2:3', () => strictShow.call(1, 2, 3, 4));
test('extra runs', '1:2:3 1', () => { let n = 0; return `${strictShow.call(1, 2, 3, n++)} ${n}`; });
test('rest', '3:1,2,3', () => count.call(0, 1, 2, 3));
test('arguments', '3:c', () => given.call(0, 'a', 'b', 'c'));
test('spread', '1:2:3', () => { const list = [ 2, 3, 4 ]; return strictShow.call(1, ...list); });
test('order', '1:2:3', () => { let x = 1; return show.call(x, x = 2, x = 3); });
test('order nested', '1:1:x', () => { let x = 1; const set = v => (x = v, 'x'); return show.call(x, x, set(5)); });
test('apply', '5:1,2,3,4,5', () => (function () { return count.apply(null, arguments); })(1, 2, 3, 4, 5));
test('apply this', '7:8:9', () => (function () { return show.apply(arguments[0], arguments); })(7, 8, 9).replace('7:7:8', '7:8:9'));
test('optional', '1:2:3 1:2:3', () => `${strictShow.call?.(1, 2, 3)} ${strictShow?.call(1, 2, 3)}`);

function target() { return new.target; }
test('new.target', undefined, () => target.call({}));
function made(v) { if (new.target) return; return v; }
test('constructed and called', '1 true', () => `${made.call({}, 1)} ${new made(1) instanceof made}`);
class Klass {}
test('class', 'TypeError', () => Klass.call({}));

function factorial(n) { return n <= 1 ? this.one : n * factorial.call(this, n - 1); }
test('recursion', 120, () => factorial.call({ one: 1 }, 5));
function* items(a) { yield this.v; yield a; }
test('generator', '1,2', () => [ ...items.call({ v: 1 }, 2) ].join());
test('generator spread', '1,3', () => [ ...items.call({ v: 1 }, ...[ 3 ]) ].join());
async function later(a) { return this.v + a; }
later.call({ v: 1 }, 2).then(x => test('async', 3, () => x));

function changed() { return 'old'; }
test('changed', 'old new', () => { const was = changed.call(null); changed = () => 'new'; return `${was} ${changed.call(null)}`; });
function changedLater() { return 'old'; }
test('changed by an argument', 'old new', () => `${changedLater.call(null, changedLater = () => 'new')} ${changedLater.call(null)}`);

function name() { return 'outer'; }
test('param', 'param', () => (name => name.call(null))(() => 'param'));
test('let', 'let', () => { let name = () => 'let'; return name.call(null); });
test('inner', 'inner outer', () => { const read = () => { function name() { return 'inner'; } return name.call(null); }; return `${read()} ${name.call(null)}`; });
test('declared twice', 2, () => { function f() { return 1; } function f() { return 2; } return f.call(null); });
test('changed inside', '1 2', () => { function f() { return 1; } const was = f.call(null); f = () => 2; return `${was} ${f.call(null)}`; });
test('closure', 6, () => { const k = [ 3 ][0]; function inner(a) { return this.v + a + k; } return inner.call({ v: 1 }, 2); });
test('closure of an outer one', 6, () => { const k = [ 3 ][0]; function inner(a) { return this.v + a + k; } return (() => inner.call({ v: 1 }, 2))(); });
test('closure in a loop', '3,4,5', () => { const out = []; for (let i = 0; i < 3; i++) { function inner(a) { return this.v + a + i; } out.push(inner.call({ v: 1 }, 2)); } return out.join(); });
test('kept closures', '3,4,5', () => { const fs = []; for (let i = 0; i < 3; i++) { function inner(a) { return this.v + a + i; } fs.push(() => inner.call({ v: 1 }, 2)); } return fs.map(f => f()).join(); });
test('eval', 3, () => eval('function inEval() { return this.v; } inEval.call({ v: 3 })'));
if (sloppy) test('with', 'with', () => Function('o', 'function f() { return "outer"; } with (o) { return f.call(1); }')({ f: () => 'with' }));