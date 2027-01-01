// Math functions run in place where their arguments are listed: conversions, their order and special numbers

let failed = 0;
const same = (actual, expected, what) => {
  if (Object.is(actual, expected)) return;
  failed++;
  console.log(`${what}: ${String(actual)}, expected ${String(expected)}`);
};
const throws = (fn, type, what) => {
  try { fn(); } catch (e) {
    if (!(e instanceof type)) { failed++; console.log(`${what}: threw ${e}`); }
    return;
  }
  failed++;
  console.log(`${what}: did not throw`);
};
// hides a value's type from the compiler
const any = x => [ x, 'x', null, undefined, true, {} ][0];

// max and min
same(Math.max(1, 2), 2, 'max');
same(Math.max(2, 1), 2, 'max');
same(Math.min(1, 2), 1, 'min');
same(Math.min(2, 1), 1, 'min');
same(Math.max(any(-0), any(0)), 0, 'max(-0, 0)');
same(Math.max(any(0), any(-0)), 0, 'max(0, -0)');
same(Math.max(any(-0), any(-0)), -0, 'max(-0, -0)');
same(Math.min(any(-0), any(0)), -0, 'min(-0, 0)');
same(Math.min(any(0), any(-0)), -0, 'min(0, -0)');
same(Math.max(any(NaN), any(1)), NaN, 'max(NaN, 1)');
same(Math.max(any(1), any(NaN)), NaN, 'max(1, NaN)');
same(Math.min(any(NaN), any(1)), NaN, 'min(NaN, 1)');
same(Math.min(any(1), any(NaN), any(-1)), NaN, 'min(1, NaN, -1)');
same(Math.max(any(undefined), any(1)), NaN, 'max(undefined, 1)');
same(Math.max(any(null), any(-1)), 0, 'max(null, -1)');
same(Math.max(any('7'), any(3)), 7, "max('7', 3)");
same(Math.max(any(true), any(false)), 1, 'max(true, false)');
same(Math.max(any([ 4 ]), any(3)), 4, 'max([4], 3)');
same(Math.max(any('x'), any(3)), NaN, "max('x', 3)");
same(Math.max(any(3)), 3, 'max(3)');
// pairs nobody knows before, also a NaN with bits of its own
const special = new Float64Array([ 0, -0, 1, -1, Infinity, -Infinity, 5e-324, NaN, 0 ]), kept = [ 'x' ];
new Uint32Array(special.buffer).set([ 5, 0xfffc4000 ], 16);
const most = (a, b) => a !== a || b !== b ? NaN : a > b || a === b && !Object.is(a, -0) ? a : b;
for (const a of special) for (const b of special) {
  kept.push(Math.max(a, b), Math.min(a, b));
  same(kept.pop(), -most(-a, -b), `min(${a}, ${b})`);
  same(kept.pop(), most(a, b), `max(${a}, ${b})`);
  same(Math.max(a, 0, b), most(most(a, 0), b), `max(${a}, 0, ${b})`);
  same(Math.min(-0, a, b), -most(0, most(-a, -b)), `min(-0, ${a}, ${b})`);
}
same(Math.max(any('3')), 3, "max('3')");
same(Math.min(any(-0)), -0, 'min(-0)');
same(Math.max(), -Infinity, 'max()');
same(Math.min(), Infinity, 'min()');
same(Math.max(1, 5, 3, 4), 5, 'max of 4');
same(Math.min(4, 5, 3, 4, 9, 8, 7, 6, 2, 3), 2, 'min of 10');
same(Math.max(...[ 1, 5, '7', 3 ]), 7, 'max of a spread');
same(Math.max(9, ...[ 1, 5 ]), 9, 'max of a number and a spread');
same(Math.max(...[]), -Infinity, 'max of nothing');
same(Math.max(...[ 1, , 3 ]), NaN, 'max of a hole');
same(Math.min(...[ 0, -0 ]), -0, 'min of a spread with -0');
same(Math.max.apply(null, [ 1, 5, NaN, 7 ]), NaN, 'max.apply with NaN');
same(Math.max.apply(null, [ -0, 0, -0 ]), 0, 'max.apply with zeros');
same(Math.min.apply(null, [ '3', 5 ]), 3, 'min.apply');
same([ 3, 9, 4 ].reduce((a, b) => Math.max(a, b)), 9, 'max in reduce');
same(any(Math.max)(3, '4'), 4, 'max as a value');
same(Math.max.length, 2, 'max.length');

// hypot
same(Math.hypot(), 0, 'hypot()');
same(Math.hypot(any(-3)), 3, 'hypot(-3)');
same(Math.hypot(any(-0)), 0, 'hypot(-0)');
same(Math.hypot(3, 4), 5, 'hypot(3, 4)');
same(Math.hypot(any('3'), any(4)), 5, "hypot('3', 4)");
same(Math.hypot(any(NaN), any(Infinity)), Infinity, 'hypot(NaN, Infinity)');
same(Math.hypot(any(NaN), any(1), any(-Infinity)), Infinity, 'hypot(NaN, 1, -Infinity)');
same(Math.hypot(any(NaN), any(1)), NaN, 'hypot(NaN, 1)');
// to the last digit: parts of the largest, added with what adding lost before
const digits = (...list) => {
  const most = Math.max(...list.map(x => Math.abs(x)));
  let sum = 0, rest = 0;
  for (const x of list) {
    const part = Math.abs(x) / most, more = part * part - rest, next = sum + more;
    rest = next - sum - more;
    sum = next;
  }
  return Math.sqrt(sum) * most;
};
const sizes = JSON.parse('[ 5e-324, 1e-310, 1e-9, 0.1, 0.7, 1.1, 3, 12345.678, 1e10, 1e154, 1e300, 1.7e308 ]');
for (const x of sizes) for (const y of sizes) {
  same(Math.hypot(x, -y), digits(x, y), `hypot(${x}, -${y})`);
  same(Math.hypot(-x, y, 0.3), digits(x, y, 0.3), `hypot(-${x}, ${y}, 0.3)`);
  same(Math.hypot(0.3, x, y, 7), digits(0.3, x, y, 7), `hypot(0.3, ${x}, ${y}, 7)`);
  same(any(Math.hypot)(x, y), digits(x, y), `hypot(${x}, ${y}) as a value`);
  same(Math.hypot(...[ x, y, 0.3, 11 ].slice(0, 4)), digits(x, y, 0.3, 11), `hypot of a list with ${x}, ${y}`);
}
for (let i = JSON.parse('200'); i > 0; i--) {
  const x = i / 7, y = i % 13, z = 100 / i;
  same(Math.hypot(x, y, z), digits(x, y, z), `hypot of ${i}`);
  same(any(Math.hypot)(y, z, x), digits(y, z, x), `hypot of ${i} as a value`);
}
for (const x of JSON.parse('[ 0, -0.0, 1, null ]')) for (const y of [ 0, -0, Infinity, -Infinity, NaN ]) {
  const most = Math.max(Math.abs(x), Math.abs(y));
  same(Math.hypot(x, y), most, `hypot(${x}, ${y})`);
  same(any(Math.hypot)(y, x), most, `hypot(${y}, ${x}) as a value`);
  if (y === 0 || x === 1) continue;
  same(Math.hypot(y, x, x), most, `hypot(${y}, ${x}, ${x})`);
  same(any(Math.hypot)(y, x, x), most, `hypot(${y}, ${x}, ${x}) as a value`);
}

const list = JSON.parse('[ -3, "4" ]');
same(Math.hypot(...list) + Math.hypot.apply(null, list), 10, 'hypot of a list');
same(list.map(x => typeof x + x).join(), 'number-3,string4', 'the list stays as it was');

// conversions run in order, after all arguments, and only once
let log = [];
const noisy = (name, value) => { log.push(name); return { valueOf() { log.push('to ' + name); return value; } }; };
same(Math.max(noisy('a', 1), noisy('b', 5), noisy('c', 3)), 5, 'max of objects');
same(log.join(), 'a,b,c,to a,to b,to c', 'order in max');
log = [];
same(Math.pow(noisy('a', 2), noisy('b', 5)), 32, 'pow of objects');
same(log.join(), 'a,b,to a,to b', 'order in pow');
log = [];
same(Math.atan2(noisy('a', 0), noisy('b', 1)), 0, 'atan2 of objects');
same(log.join(), 'a,b,to a,to b', 'order in atan2');
log = [];
Math.floor(noisy('a', 1));
Math.min(noisy('b', 1), 2);
same(log.join(), 'a,to a,b,to b', 'unused results still convert');

// a conversion that writes a later argument's variable
let later = 1;
const writer = { valueOf() { later = 100; return 0; } };
same(Math.max(writer, later), 1, 'a later global keeps its value');
const inFunction = () => {
  let x = 1;
  const w = { valueOf() { x = 100; return 0; } };
  return Math.max(w, x) + Math.hypot(w, x) * 1000;
};
same(inFunction(), 100001, 'a later captured variable keeps its value');

// what can't be converted
throws(() => Math.max(any(1n), any(2)), TypeError, 'max(1n, 2)');
throws(() => Math.max(BigInt(process.argv.length), { valueOf: () => 9 }), TypeError, 'max of a BigInt and an object');
throws(() => Math.min(any(1), { valueOf: () => BigInt(process.argv.length) }, 2), TypeError, 'min of an object that is a BigInt');
throws(() => Math.max(any(2), any(Symbol())), TypeError, 'max(2, Symbol())');
throws(() => Math.floor(any(1n)), TypeError, 'floor(1n)');
throws(() => Math.max(any(Object.create(null)), 1), TypeError, 'max of an object without valueOf');
throws(() => new Math.max(1, 2), TypeError, 'new Math.max');
let reached = false;
throws(() => Math.max(any(1n), { valueOf() { reached = true; return 1; } }), TypeError, 'max stops at the first error');
same(reached, false, 'max stops at the first error');

// one argument
same(Math.floor(any('1.7')), 1, "floor('1.7')");
same(Math.floor(any(-0)), -0, 'floor(-0)');
same(Math.ceil(any(-0.5)), -0, 'ceil(-0.5)');
same(Math.round(any(-0.5)), -0, 'round(-0.5)');
same(Math.round(any(2.5)), 3, 'round(2.5)');
same(Math.round(any(0.49999999999999994)), 0, 'round(0.49999999999999994)');
same(Math.trunc(any(-1.9)), -1, 'trunc(-1.9)');
same(Math.abs(any(-0)), 0, 'abs(-0)');
same(Math.abs(any(null)), 0, 'abs(null)');
same(Math.sqrt(any('16')), 4, "sqrt('16')");
same(Math.sqrt(any(-1)), NaN, 'sqrt(-1)');
same(Math.sign(any(-0)), -0, 'sign(-0)');
same(Math.sign(any(-3)), -1, 'sign(-3)');
same(Math.sign(any(NaN)), NaN, 'sign(NaN)');
same(Math.sign(any('5')), 1, "sign('5')");
same(Math.fround(any(5.5)), 5.5, 'fround(5.5)');
same(Math.fround(any(5.05)), 5.050000190734863, 'fround(5.05)');
same(Math.fround(any(1e40)), Infinity, 'fround(1e40)');
same(Math.clz32(any(0)), 32, 'clz32(0)');
same(Math.clz32(any(-1)), 0, 'clz32(-1)');
same(Math.clz32(any(1)), 31, 'clz32(1)');
same(Math.clz32(any(4294967297.5)), 31, 'clz32(2 ** 32 + 1.5)');
same(Math.clz32(any(NaN)), 32, 'clz32(NaN)');
same(Math.clz32(any(-Infinity)), 32, 'clz32(-Infinity)');
same(Math.clz32(any('8')), 28, "clz32('8')");
same(Math.sin(any(-0)), -0, 'sin(-0)');
same(Math.exp(any(0)), 1, 'exp(0)');
same(Math.log(any(-1)), NaN, 'log(-1)');

// two arguments
same(Math.pow(any(1), any(Infinity)), NaN, 'pow(1, Infinity)');
same(Math.pow(any(-1), any(-Infinity)), NaN, 'pow(-1, -Infinity)');
same(Math.pow(any(1), any(NaN)), NaN, 'pow(1, NaN)');
same(Math.pow(any(NaN), any(0)), 1, 'pow(NaN, 0)');
same(any(1) ** any(Infinity), NaN, '1 ** Infinity');
same(any(NaN) ** any(0), 1, 'NaN ** 0');
same(any(2) ** any('3'), 8, "2 ** '3'");
same(any(2n) ** any(3n), 8n, '2n ** 3n');
const base = 3, squared = base ** 2;
same(squared, 9, '3 ** 2');
for (const x of [ 0, -0, NaN, Infinity, -Infinity, 0.1, -3, 1e200, -1e-200, 2 ** 53 - 1 ]) {
  same(any(x) ** any(2), x * x, `${x} ** 2`);
  same(Math.pow(any(x), any(2)), x * x, `pow(${x}, 2)`);
}
same(Math.imul(any(0xffffffff), any(5)), -5, 'imul(2 ** 32 - 1, 5)');
same(Math.imul(any('3'), any(4)), 12, "imul('3', 4)");
same(Math.atan2(any(0), any(-0)), Math.PI, 'atan2(0, -0)');

// too few or too many arguments
same(Math.floor(), NaN, 'floor()');
same(Math.pow(2), NaN, 'pow(2)');
same(Math.imul(2), 0, 'imul(2)');
let evaluated = 0;
same(Math.floor(1.5, evaluated++), 1, 'floor with one more argument');
same(evaluated, 1, 'one more argument is evaluated');

// the results are ordinary numbers
const o = { max: Math.max(any(1), any('2')), list: [ Math.min(any(1), 2) ] };
same(typeof o.max, 'number', 'typeof');
same(o.max + o.list[0], 3, 'results in an object');
same(`${Math.max(any(1), 2)}`, '2', 'result as text');
let sum = 0;
for (let i = 0; i < 100; i++) sum += Math.max(i, any(50)) - Math.min(i, any('50'));
same(sum, 2500, 'in a loop');

// Math shadowed or changed
const shadowed = Math => Math.max(1, 2);
same(shadowed({ max: () => 'mine' }), 'mine', 'a parameter called Math');

console.log(failed === 0 ? 'ok' : `${failed} failed`);
