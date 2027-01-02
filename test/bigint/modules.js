// BigInts of another module: constants, functions, live variables, classes
import Field, { BITS, MASK, P, state, calls, next, setState, mul, low } from './modules/field.js';
import * as field from './modules/field.js';
const is = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${String(got)} instead of ${String(want)}`); };

is(MASK, 0xffffffffffffffffn, 'constant');
is(P, 18446744069414584321n, 'constant');
is(BITS + 1n, 65n, 'constant');
is(state, 1n, 'before');
is(next(), 7806831264735756412n, 'first');
is(state, 7806831264735756412n, 'live');
is(((state ^ next()) & MASK) === (7806831264735756412n ^ state), true, 'read before the call');
is(calls, 2, 'calls');
is((state >> 33n ^ next()) & 0xffn, (9396908728118811419n >> 33n ^ 11960119808228829710n) & 0xffn, 'read before the call');
is(field.state, state, 'namespace');
setState(-3n);
is(state, -3n, 'negative');
is(state & MASK, MASK - 2n, 'negative');
is(low(state * 5n), MASK - 14n, 'negative');
is(BigInt.asUintN(8, state), 253n, 'negative');
setState('text');
is(state, 'text', 'text');
let error;
try { next(); } catch (e) { error = e; }
is(error?.constructor, TypeError, 'text and a BigInt');
is(mul(P - 1n, P - 1n), 1n, 'product');
is(mul(-2n, 3n), -6n, 'product');
error = undefined;
try { mul(2, 3); } catch (e) { error = e; }
is(error?.constructor, TypeError, 'a number and a BigInt');
const three = new Field(3n);
is(String(three.power(P - 1n)), '0x0000000000000001', 'power');
is(String(three.power(MASK)), String(three.power(P - 1n).times(three.power(MASK - P + 1n))), 'power');
is(new Field(-1n).add(new Field(1n)).value, 0n, 'sum');
is(`${new Field(-1n)}`, '0xffffffff00000000', 'negative');
console.log('ok');
