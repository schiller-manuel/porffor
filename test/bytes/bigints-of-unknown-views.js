// what getBigInt64 and getBigUint64 of an object nothing is known about give
const { view } = new Proxy({ view: new DataView(new ArrayBuffer(16)) }, {});
const eq = (a, b) => { if (a !== b) throw new Error(`${String(a)} instead of ${String(b)}`); };
view.setBigInt64(8, -77n);
eq(view.getBigInt64(8), -77n);
eq(view.getBigUint64(8), 2n ** 64n - 77n);
eq(typeof view.getBigInt64(0), 'bigint');
const sum = (v, n) => { let all = 0n; for (let i = 0; i < n; i++) all += v.getBigInt64(8) + v.getBigUint64(0, true); return all; };
eq(sum(view, 1000), -77000n);
let why = '';
try { eq(view.getBigInt64(9), 0n); } catch (e) { why = e.name; }
eq(why, 'RangeError');
console.log('ok');
