// -0 given to functions that tell it from 0, called in all ways
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const zero = k => k * -0, sign = x => Object.is(x, -0) ? '-0' : String(x);

test('Object.is', 'true,false,true,false,true', () => { const is = Object.is, o = { is }; return [ is(zero(n), -0), Object.is.call(null, zero(n), 0), Object.is.apply(null, [ zero(n), -0 ]), o.is(zero(n), 0), Object['is'](zero(n), -0) ]; });
test('Math', '-Infinity,-Infinity,-Infinity,-Infinity,-3.141592653589793,-3.141592653589793', () => {
  const { sign: s, pow, atan2 } = Math;
  return [ 1 / s(zero(n)), 1 / Math.sign.call(null, zero(n)), pow(zero(n), -1), Math.pow.apply(null, [ zero(n), -1 ]), atan2(zero(n), -1), Math.atan2.call(null, zero(n), -1) ];
});
test('one of two', '-3.141592653589793', () => { const f = n > 5 ? Math.pow : Math.atan2; return f(zero(n), -1); });

function all() { return arguments; }
function more(a) { return arguments; }
function list() { return [ ...arguments ]; }
function copy(a) { return Array.from(arguments); }
function each() { let r = ''; for (const x of arguments) r += sign(x); return r; }
test('arguments without a name', '-0,-0,-0,-0-01-0', () => [ all(zero(n))[0], more(1, zero(n))[1], list(1, zero(n))[1], copy(1, zero(n))[1] ].map(sign) + each(zero(n), 1, zero(n)));
test('arguments with one', '-0,-0', () => [ more(zero(n))[0], copy(zero(n))[0] ].map(sign));

class Base { constructor(x) { this.x = 1 / x; } }
class A extends Base { constructor(x) { super(x); } }
class B extends Base {}
const derived = P => class extends P { constructor(x) { super(x); } };
test('super', '-Infinity,-Infinity,-Infinity', () => [ new A(zero(n)).x, new B(zero(n)).x, new (derived(n > 5 ? Object : Base))(zero(n)).x ]);

const pick = JSON.parse('[1]')[0] ? x => sign(x) : null;
test('an unknown function', '-0-0-0', () => pick(zero(n)) + (globalThis.whatever ?? sign)(zero(n)) + Reflect.apply(sign, null, [ zero(n) ]));

process.exit(failed ? 1 : 0);
