// bitwise operators on values that aren't numbers: objects, functions, texts, null and undefined

let failed = 0;
const same = (actual, expected, what) => {
  if (Object.is(actual, expected)) return;
  failed++;
  console.log(`${what}: ${String(actual)}, expected ${String(expected)}`);
};
const list = (...values) => values.map(String).join(' ');

same(list({} | function () { return 1; }, function () { return 1; } | {}, {} | {}, {} & {}, {} ^ {}, {} << {}, {} >> {}, {} >>> {}), '0 0 0 0 0 0 0 0', 'objects');
same(list([ 5 ] | 0, [ 5 ] ^ [ 1 ], [ 1, 2 ] | 1, [] << 3, [ 9 ] >>> 1, /a/ | 2, class {} ^ 3, Symbol | 4), '5 4 1 0 4 2 3 4', 'arrays, classes and builtins');
same(list('12' | 0, '0x10' & 255, 'x' ^ 1, '' << 2, ' 7 ' >> 1, '-1' >>> 28), '12 16 1 0 3 15', 'texts');
same(list(null | 5, undefined | 5, true | 4, true << 3, null >>> 0, undefined ^ undefined, false & 1), '5 5 5 8 0 0 0', 'null, undefined and booleans');
same(list(~{}, ~function () {}, ~[ 6 ], ~'3', ~null, ~undefined, ~true), '-1 -1 -7 -4 -1 -1 -2', 'not');
same(list(1.9 | {}, -1.9 | [], 4294967297 ^ {}, 2 ** 53 | {}, NaN | {}, Infinity | [ 3 ], -5 >>> {}), '1 -1 1 0 0 3 4294967291', 'numbers and objects');

const object = {}, fn = function () { return 1; }, valued = { valueOf: () => 6 }, primitive = { [Symbol.toPrimitive]: hint => hint === 'number' ? 9 : 0 };
same(list(object | fn, fn | object, object ^ fn, object << fn, object >> fn, object >>> fn, ~object, ~fn), '0 0 0 0 0 0 -1 -1', 'variables');
same(list(valued | 1, 1 | valued, valued & primitive, primitive ^ valued, valued << 1, primitive >> 1, 96 >>> valued), '7 7 0 15 12 4 1', 'valueOf and toPrimitive');
let x = {}; x |= 3; let y = fn; y ^= 1; let z = 'a'; z >>>= 0; let w = null; w <<= 2; let v = [ 12 ]; v &= 10; let u; u >>= 1;
same(list(x, y, z, w, v, u), '3 1 0 0 8 0', 'assignments');

const throws = fn => { try { fn(); return 'nothing'; } catch (e) { return e.name; } };
same(list(throws(() => Symbol() | 1), throws(() => 1n | 1), throws(() => ({}) << 1n), throws(() => 1n >>> 1n)), 'TypeError TypeError TypeError TypeError', 'wrong types');
same(list(5n | { valueOf: () => 2n }, { valueOf: () => 6n } & 3n, 1n << { valueOf: () => 4n }), '7 2 16', 'objects that give BigInts');
const big = value => ({ valueOf: () => value });
same(list(~big(1n), -big(5n), big(6n) * big(7n), 7n - big(6n), big(6n) ** 2n, big(6n) + big(7n)), '-2 -5 42 1 36 13', 'operators on objects that give BigInts');
same(list(throws(() => big(1n) ^ 1), throws(() => big(1n) * 1), throws(() => 1 + big(1n)), throws(() => +big(1n)), throws(() => big(1n) >>> 1n)), 'TypeError TypeError TypeError TypeError TypeError', 'mixed with numbers');

if (failed) throw new Error(failed + ' failed');
console.log('ok');
