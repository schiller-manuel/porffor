// what ToIndex makes of an index: small whole numbers have a short way, all others the one of the specification
const hidden = JSON.parse('{}');
const unknown = x => { hidden[process.argv[1]] = x; return hidden[process.argv[1]]; };
const same = (what, got, want) => { if (!Object.is(got, want)) throw new Error(`${what}: ${String(got)}, not ${String(want)}`); };
const nameOf = f => { try { f(); } catch (e) { return e.name; } return 'none'; };

const view = unknown(new DataView(new ArrayBuffer(64)));
const places = [ [ 0, 0 ], [ -0, 0 ], [ 1, 1 ], [ 7.9, 7 ], [ '3', 3 ], [ undefined, 0 ], [ null, 0 ], [ true, 1 ], [ -0.5, 0 ], [ NaN, 0 ], [ [ 5 ], 5 ], [ 63, 63 ] ];
let count = 0;
for (const [ index, place ] of places) {
  count++;
  view.setUint8(unknown(index), count);
  same(`byte ${place}`, view.getUint8(unknown(index)), count);
  same(`byte ${place} by its place`, new Uint8Array(view.buffer)[place], count);
}

for (const index of [ -1, 64, 2 ** 32, 2 ** 32 + 1, 2 ** 53, Infinity, -Infinity, -1e9, 4294967296.5 ]) {
  same(`write at ${index}`, nameOf(() => view.setUint8(unknown(index), 1)), 'RangeError');
  same(`read at ${index}`, nameOf(() => view.getUint8(unknown(index))), 'RangeError');
}

for (const [ size, length ] of [ [ 0, 0 ], [ -0, 0 ], [ 3.7, 3 ], [ '5', 5 ], [ -0.9, 0 ] ]) same(`buffer of ${size}`, new ArrayBuffer(unknown(size)).byteLength, length);
for (const size of [ -1, 2 ** 53 ]) same(`buffer of ${size}`, nameOf(() => new ArrayBuffer(unknown(size))), 'RangeError');

same('bits', BigInt.asUintN(unknown(4), 255n), 15n);
same('bits of a text', BigInt.asUintN(unknown('4'), 255n), 15n);
same('no bits', BigInt.asUintN(unknown(-0), 255n), 0n);
same('many bits', BigInt.asUintN(unknown(2 ** 32 + 8), 255n), 255n);
same('too few bits', nameOf(() => BigInt.asIntN(unknown(-1), 1n)), 'RangeError');

// what an index is converted with runs once, before anything is written
let asked = 0;
view.setUint8({ valueOf() { asked++; return 9; } }, 77);
same('asked', asked, 1);
same('byte 9', view.getUint8(9), 77);
