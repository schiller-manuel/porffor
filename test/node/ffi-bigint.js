// 64-bit values and pointers of native functions are BigInts of any size and sign
import { dlopen, getInt64, getUint64, setInt64, setUint64, toString, getUint8, setInt8 } from 'node:ffi';
const is = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${String(got)} instead of ${String(want)}`); };
const fails = (f, what) => { let e; try { f(); } catch (x) { e = x; } is(e?.constructor, TypeError, what); };
const { functions } = dlopen(process.platform === 'darwin' ? '/usr/lib/libSystem.B.dylib' : 'libc.so.6', {
  llabs: { arguments: [ 'int64' ], return: 'int64' },
  abs: { arguments: [ 'int32' ], return: 'int32' },
  strtoull: { arguments: [ 'pointer', 'pointer', 'int32' ], return: 'uint64' },
  atoll: { arguments: [ 'pointer' ], return: 'int64' },
  malloc: { arguments: [ 'uint64' ], return: 'pointer' },
  free: { arguments: [ 'pointer' ], return: 'void' },
  strlen: { arguments: [ 'pointer' ], return: 'uint64' }
});

const some = [ 0n, 5n, -5n, 2n ** 31n, 2n ** 32n - 1n, 2n ** 32n, -(2n ** 32n), 2n ** 51n - 1n, 2n ** 51n, -(2n ** 51n), 2n ** 53n + 1n, 2n ** 62n + 12345n, -(2n ** 62n) - 12345n, 2n ** 63n - 1n ];
for (const x of some) is(functions.llabs(x), x < 0n ? -x : x, `llabs(${x})`);
is(functions.llabs(1 - 2 ** 40), 2n ** 40n - 1n, 'a number');
is(functions.llabs(-(2n ** 63n)), -(2n ** 63n), 'the lowest');
for (const x of [ 2n ** 63n, -(2n ** 63n) - 1n, 2n ** 64n, -(2n ** 64n), 2n ** 100n, '5', 1.5 ]) fails(() => functions.llabs(x), `llabs(${x})`);
for (const x of [ -1n, 2n ** 64n, -1 ]) fails(() => functions.malloc(x), `malloc(${x})`);
fails(() => functions.free(-1n), 'free(-1)');
fails(() => functions.abs(5n), 'abs(5n)');
for (const x of [ 0n, 5n, 2n ** 32n - 1n, 2n ** 32n, 2n ** 51n, 2n ** 63n, 2n ** 64n - 1n ]) is(functions.strtoull(String(x), null, 10), x, `strtoull(${x})`);
for (const x of [ ...some, -(2n ** 63n) ]) is(functions.atoll(`${x}`), x, `atoll(${x})`);

const p = functions.malloc(24n);
is(typeof p, 'bigint', 'pointer');
for (const x of [ ...some, -(2n ** 63n) ]) {
  setInt64(p, 0, x);
  is(getInt64(p, 0), x, `setInt64(${x})`);
  is(getUint64(p), BigInt.asUintN(64, x), `setInt64(${x})`);
}
for (const x of [ 0n, 2n ** 32n, 2n ** 63n, 2n ** 64n - 1n ]) {
  setUint64(p, 8, x);
  is(getUint64(p, 8), x, `setUint64(${x})`);
  is(getInt64(p + 8n), BigInt.asIntN(64, x), `setUint64(${x})`);
}
fails(() => setInt64(p, 0, 2n ** 63n), 'setInt64(2 ** 63)');
fails(() => setUint64(p, 0, -1n), 'setUint64(-1)');
[ 'h', 'i', '\0' ].forEach((x, i) => setInt8(p + BigInt(i), 0, x.charCodeAt(0)));
is(getUint8(p + 1n, 0), 105, 'a byte');
is(toString(p), 'hi', 'text');
is(functions.strlen(p), 2n, 'text');
is(functions.strlen(p + 1n), 1n, 'text');
functions.free(p);
console.log('ok');
