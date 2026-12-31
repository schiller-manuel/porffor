// reads on functions nobody gave properties, from places that see many kinds of them
const run = process.argv.length > 0;
let count = 0;
const is = (what, got, want) => {
  count++;
  if (!Object.is(got, want)) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
class Base { static made() { return 'made by ' + this.name; } method(a, b) {} get got() { return 1; } static #hidden() {} }
class Derived extends Base { constructor(a, b, c) { super(); } }
const make = [
  [ 'plain', 2, i => function plain(a, b) { return i; } ],
  [ 'arrow', 1, i => { const arrow = a => i; return arrow; }, 'no prototype' ],
  [ '', 0, i => (() => () => i)(), 'no prototype' ],
  [ 'method', 1, i => ({ method(a) { return i; } }).method, 'no prototype' ],
  [ 'Local', 3, i => class Local { constructor(a, b, c) { this.i = i; } } ],
  [ 'waits', 0, i => async function waits() { return i; }, 'no prototype' ],
  [ 'steps', 1, i => function* steps(a) { yield i; } ],
  [ 'both', 1, i => async function* both(a) { yield i; } ],
  [ 'bound plain', 1, i => function plain(a, b) { return i; }.bind(null, i), 'no prototype' ],
  [ 'Base', 0, () => Base ],
  [ 'Derived', 3, () => Derived ],
  [ 'max', 2, () => Math.max, 'no prototype' ],
  [ 'Map', 0, () => Map ]
];
// one place each, for all of them
const then = f => f.then, name = f => f.name, length = f => f.length, prototype = f => f.prototype, call = f => f.call, own = f => f.own, made = f => f.made,
  constructor = f => f.constructor, toString = f => f.toString, up = f => f.__proto__, has = f => f.hasOwnProperty, late = f => f.late, tag = f => f[Symbol.toStringTag], other = f => f.other;
const steps = Object.getPrototypeOf(function* () {}), both = Object.getPrototypeOf(async function* () {}), waits = Object.getPrototypeOf(async () => {});
const each = (what, check) => {
  for (let round = 0; round < 4; round++) for (const [ n, l, f, none ] of make) for (let i = 0; i < 3; i++) check(what + ' of ' + (n || 'no name') + ', round ' + round, run ? f(i) : make, n, l, none);
};

each('absent', (what, f) => { is(what, then(f), undefined); is(what, own(f), undefined); is(what, late(f), undefined); });
each('name', (what, f, n) => is(what, name(f), n));
each('length', (what, f, n, l) => is(what, length(f), l));
each('prototype', (what, f, n, l, none) => {
  const p = prototype(f), kind = up(f);
  if (none) return is(what, p, undefined);
  if (kind === steps || kind === both) is(what, Object.getPrototypeOf(p), kind.prototype);
    else is(what, p.constructor, f);
  is(what + ' again', prototype(f), p);
});
each('inherited', (what, f, n) => {
  is(what, call(f), Function.prototype.call);
  is(what, has(f), Object.prototype.hasOwnProperty);
  is(what, toString(f), Function.prototype.toString);
  is(what, made(f), n === 'Base' || n === 'Derived' ? Base.made : undefined);
  is(what, constructor(f), n === 'steps' ? steps.constructor : n === 'both' ? both.constructor : n === 'waits' ? waits.constructor : Function);
  is(what, tag(f), n === 'steps' ? 'GeneratorFunction' : n === 'both' ? 'AsyncGeneratorFunction' : n === 'waits' ? tag(waits) : undefined);
});
each('own after a read', (what, f, n, l) => {
  is(what, own(f), undefined);
  f.own = what;
  is(what, own(f), what);
  is(what, then(f), undefined);
  is(what, name(f) + length(f), n + l);
  is(what, delete f.own, true);
  is(what, own(f), undefined);
  if (delete f.name) is(what, name(f), n === 'Derived' ? 'Base' : '');
  if (n === 'Base' || n === 'Derived' || n === 'max' || n === 'Map') Object.defineProperty(f, 'name', { value: n, configurable: true });
});
each('a covered name', (what, f, n) => {
  if (n === 'Base' || n === 'Derived' || n === 'max' || n === 'Map') return;
  Object.defineProperty(f, 'name', { value: 7 });
  Object.defineProperty(f, 'length', { get() { return this === f; } });
  is(what, name(f), 7);
  is(what, length(f), true);
});

// what comes later and further up
Function.prototype.late = 'all';
each('late', (what, f) => is(what, late(f), 'all'));
Object.defineProperty(Function.prototype, 'late', { get() { return typeof this + this.length; }, configurable: true });
each('a getter', (what, f, n, l) => is(what, late(f), 'function' + l));
Object.defineProperty(steps, 'late', { value: 'steps', configurable: true });
each('closer', (what, f, n, l) => is(what, late(f), n === 'steps' ? 'steps' : 'function' + l));
delete steps.late;
delete Function.prototype.late;
each('gone', (what, f) => is(what, late(f), undefined));
Object.prototype.late = 'everything';
each('further up', (what, f) => is(what, late(f), 'everything'));
delete Object.prototype.late;
each('gone again', (what, f) => is(what, late(f), undefined));
each('another prototype', (what, f, n) => {
  if (n === 'Base' || n === 'Derived' || n === 'max' || n === 'Map') return;
  is(what, other(f), undefined);
  Object.setPrototypeOf(f, { other: n });
  is(what, other(f), n);
  is(what, call(f), undefined);
  Object.setPrototypeOf(f, null);
  is(what, other(f), undefined);
  is(what, has(f), undefined);
});
const before = Object.getPrototypeOf(Function.prototype);
Object.setPrototypeOf(Function.prototype, { other: 'between', __proto__: before });
each('between', (what, f) => is(what, other(f), 'between'));
Object.setPrototypeOf(Function.prototype, before);
each('as before', (what, f) => is(what, other(f), undefined));
if (count < 4000) throw new Error('only ' + count);
