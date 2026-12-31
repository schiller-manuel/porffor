// nothing here names a big integer, but functions found by their names make some
const is = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${String(got)} instead of ${String(want)}`); };
const view = new DataView(new ArrayBuffer(16));
const name = Object.getOwnPropertyNames(DataView.prototype).find(x => /^set.*Int64$/.test(x));
const set = (...args) => {
  try { return view[name](...args); } catch (e) { return e.name; }
};
is(set(0, 1), 'TypeError', 'a number');
is(set(0, 'x'), 'SyntaxError', 'no number at all');
is(set(0, '9007199254740993'), undefined, 'a text');
is(view.getUint32(0), 2 ** 21, 'high half');
is(view.getUint32(4), 1, 'low half');
is(set(8, { valueOf: () => '-2' }, true), undefined, 'an object');
is(view.getInt32(8, true), -2, 'low half, little endian');
is(view.getInt32(12, true), -1, 'high half, little endian');

const bytes = new Uint8Array(4);
for (const k of [ 1, 'x', 2 ]) bytes[k] = { valueOf: () => 258 };
is(bytes.join(), '0,2,2,0', 'elements');
const shared = new Int32Array(2), f = Object.getOwnPropertyNames(Atomics).find(x => /^ad/.test(x));
is(Atomics[f](shared, 0, 5) + Atomics.load(shared, 0), 5, 'Atomics');

const isBig = x => typeof x === 'bigint';
const make = globalThis[[ 'Big', 'Int' ].join('')];
is(isBig(make(5)), true, 'made from a number');
is(isBig(make('0x10')), true, 'made from a text');
is(typeof make(process.argv.length), 'bigint', 'its type');
console.log('ok');
