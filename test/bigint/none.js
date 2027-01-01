// a program without BigInts can still make a built-in function convert to one
const same = (got, expected, what) => {
  if (!Object.is(got, expected)) throw new Error(`${what}: ${String(got)}, expected ${String(expected)}`);
};
const errorOf = f => {
  try { f(); } catch (e) { return e.name; }
  return 'none';
};

const view = new DataView(new ArrayBuffer(16));
view.setBigInt64(0, '-2');
same(view.getInt32(0), -1, 'high half');
same(view.getInt32(4), -2, 'low half');
view.setBigUint64(8, '0x123456789abcdef0', true);
same(view.getUint32(8, true), 0x9abcdef0, 'low half, little endian');
same(view.getUint32(12, true), 0x12345678, 'high half, little endian');
view.setBigInt64(0, true);
same(view.getUint8(7), 1, 'true');
view.setBigInt64(0, { valueOf: () => '  77 ' });
same(view.getUint8(7), 77, 'object');
same(errorOf(() => view.setBigInt64(0, 1)), 'TypeError', 'number');
same(errorOf(() => view.setBigInt64(0, 'x')), 'SyntaxError', 'text');
same(errorOf(() => view.setBigInt64(9, '1')), 'RangeError', 'offset');
same(view.getUint8(7), 77, 'unchanged');

const shared = new Int32Array(new SharedArrayBuffer(16));
same(Atomics.wait(shared, 0, 1, 0), 'not-equal', 'wait for another value');
same(Atomics.wait(shared, 0, 0, 0), 'timed-out', 'wait');
same(errorOf(() => Atomics.wait(shared, 4, 0, 0)), 'RangeError', 'wait outside');
same(Atomics.add(shared, 1, 5), 0, 'add');
same(Atomics.load(shared, 1), 5, 'load');

const length = Object.getOwnPropertyDescriptor(BigInt.prototype.toString, 'length');
same(length.value, 0, 'length of toString');
same(length.writable, false, 'length is read-only');
same(BigInt.prototype.toLocaleString.name, 'toLocaleString', 'name of toLocaleString');
console.log('ok');
