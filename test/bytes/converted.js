// typed arrays made of ones of another kind
const P = JSON.parse('{"n":3,"list":[1.5,-1.5,2.5,300,-300,255.5,254.5,-0,0.5,-0.5,4294967297,2147483648,-2147483649,1e300,5e-324,16777217]}');
const N = P.n | 0;
let wrong = 0;
const text = x => ArrayBuffer.isView(x) ? `${x.constructor.name} ${x.length}[${[ ...x ].map(v => Object.is(v, -0) ? '-0' : String(v))}]` : String(x);
const check = (name, f, want) => {
  let got;
  try { got = text(f()); } catch (e) { got = e.constructor.name; }
  if (got === want) return;
  wrong++;
  console.log(name, 'gives', got, 'not', want);
};

const doubles = new Float64Array([ ...P.list, NaN, Infinity, -Infinity ]);
check('doubles as Int8', () => new Int8Array(doubles), 'Int8Array 19[1,-1,2,44,-44,-1,-2,0,0,0,1,0,-1,0,0,1,0,0,0]');
check('doubles as Uint8', () => new Uint8Array(doubles), 'Uint8Array 19[1,255,2,44,212,255,254,0,0,0,1,0,255,0,0,1,0,0,0]');
check('doubles as clamped', () => new Uint8ClampedArray(doubles), 'Uint8ClampedArray 19[2,0,2,255,0,255,254,0,0,0,255,255,0,255,0,255,0,255,0]');
check('doubles as Int16', () => new Int16Array(doubles), 'Int16Array 19[1,-1,2,300,-300,255,254,0,0,0,1,0,-1,0,0,1,0,0,0]');
check('doubles as Uint16', () => new Uint16Array(doubles), 'Uint16Array 19[1,65535,2,300,65236,255,254,0,0,0,1,0,65535,0,0,1,0,0,0]');
check('doubles as Int32', () => new Int32Array(doubles), 'Int32Array 19[1,-1,2,300,-300,255,254,0,0,0,1,-2147483648,2147483647,0,0,16777217,0,0,0]');
check('doubles as Uint32', () => new Uint32Array(doubles), 'Uint32Array 19[1,4294967295,2,300,4294966996,255,254,0,0,0,1,2147483648,2147483647,0,0,16777217,0,0,0]');
check('doubles as Float32', () => new Float32Array(doubles), 'Float32Array 19[1.5,-1.5,2.5,300,-300,255.5,254.5,-0,0.5,-0.5,4294967296,2147483648,-2147483648,Infinity,0,16777216,NaN,Infinity,-Infinity]');
check('doubles as doubles', () => new Float64Array(doubles), 'Float64Array 19[1.5,-1.5,2.5,300,-300,255.5,254.5,-0,0.5,-0.5,4294967297,2147483648,-2147483649,1e+300,5e-324,16777217,NaN,Infinity,-Infinity]');
check('from doubles', () => [ Int8Array.from(doubles), Uint8ClampedArray.from(doubles), Uint32Array.from(doubles), Float32Array.from(doubles) ].map(text).join(), 'Int8Array 19[1,-1,2,44,-44,-1,-2,0,0,0,1,0,-1,0,0,1,0,0,0],Uint8ClampedArray 19[2,0,2,255,0,255,254,0,0,0,255,255,0,255,0,255,0,255,0],Uint32Array 19[1,4294967295,2,300,4294966996,255,254,0,0,0,1,2147483648,2147483647,0,0,16777217,0,0,0],Float32Array 19[1.5,-1.5,2.5,300,-300,255.5,254.5,-0,0.5,-0.5,4294967296,2147483648,-2147483648,Infinity,0,16777216,NaN,Infinity,-Infinity]');

const wide = new Uint32Array([ N, 4294967295, 2147483648, 65535, 256, 0 ]);
check('Uint32 as Int32', () => new Int32Array(wide), 'Int32Array 6[3,-1,-2147483648,65535,256,0]');
check('Uint32 as Uint16', () => new Uint16Array(wide), 'Uint16Array 6[3,65535,0,65535,256,0]');
check('Uint32 as clamped', () => new Uint8ClampedArray(wide), 'Uint8ClampedArray 6[3,255,255,255,255,0]');
check('Uint32 as Float32', () => new Float32Array(wide), 'Float32Array 6[3,4294967296,2147483648,65535,256,0]');
check('Uint32 as doubles', () => new Float64Array(wide), 'Float64Array 6[3,4294967295,2147483648,65535,256,0]');
const signed = new Int8Array([ N, -1, -128, 127 ]);
check('Int8 as Uint8', () => new Uint8Array(signed), 'Uint8Array 4[3,255,128,127]');
check('Int8 as clamped', () => new Uint8ClampedArray(signed), 'Uint8ClampedArray 4[3,0,0,127]');
check('Int8 as Uint16', () => new Uint16Array(signed), 'Uint16Array 4[3,65535,65408,127]');
check('Int8 as Uint32', () => new Uint32Array(signed), 'Uint32Array 4[3,4294967295,4294967168,127]');
check('Int8 as Float32', () => new Float32Array(signed), 'Float32Array 4[3,-1,-128,127]');
const floats = new Float32Array([ 0.1, -0, NaN, 1e30, N + 0.5 ]);
check('Float32 as doubles', () => new Float64Array(floats), 'Float64Array 5[0.10000000149011612,-0,NaN,1.0000000150474662e+30,3.5]');
check('Float32 as Int32', () => new Int32Array(floats), 'Int32Array 5[0,0,0,0,3]');
check('Float32 as Uint8', () => new Uint8Array(floats), 'Uint8Array 5[0,0,0,0,3]');
check('clamped as Int8', () => new Int8Array(new Uint8ClampedArray([ N, 300, 200, -5 ])), 'Int8Array 4[3,-1,-56,0]');
check('Uint16 as Int16', () => new Int16Array(new Uint16Array([ N, 65535, 32768 ])), 'Int16Array 3[3,-1,-32768]');
check('Int16 as Uint8', () => new Uint8Array(new Int16Array([ N, -1, 256 ])), 'Uint8Array 3[3,255,0]');

// what they share, and what they are
check('bytes of its own', () => {
  const a = new Uint8Array([ N, 1, 2 ]), b = new Uint16Array(a);
  b[0] = 900;
  a[1] = 77;
  return `${a} ${b} ${b.buffer === a.buffer} ${b.buffer.byteLength} ${b.byteOffset} ${b.byteLength}`;
}, '3,77,2 900,1,2 false 6 0 6');
check('a part', () => new Float64Array(new Uint8Array([ 1, N, 200, 4 ]).subarray(1, 3)), 'Float64Array 2[3,200]');
check('a part between', () => new Uint8Array(new Uint16Array(new Uint8Array([ 1, 2, N, 4, 5, 6, 7, 8 ]).buffer, 2, 2)), 'Uint8Array 2[3,5]');
check('empty', () => new Float32Array(new Uint8Array(0)), 'Float32Array 0[]');
check('empty part', () => new Float32Array(new Uint8Array(4).subarray(4)), 'Float32Array 0[]');
check('one of two kinds', () => new Uint16Array(N > 2 ? new Uint8Array([ N ]) : new Float64Array([ 1.5 ])), 'Uint16Array 1[3]');
check('the other of two kinds', () => new Uint16Array(N > 3 ? new Uint8Array([ N ]) : new Float64Array([ 1.5, 70000 ])), 'Uint16Array 2[1,4464]');
check('the same or another kind', () => new Uint16Array(N > 3 ? new Uint8Array([ N ]) : new Uint16Array([ 7, N ])), 'Uint16Array 2[7,3]');
class Words extends Uint16Array { get sum() { return this.reduce((a, b) => a + b, 0); } }
check('subclass', () => { const w = new Words(new Uint8Array([ N, 255 ])); return `${w instanceof Words} ${w.constructor.name} ${w.sum} ${w.BYTES_PER_ELEMENT}`; }, 'true Words 258 2');
check('of a subclass', () => { const w = new Uint8Array(new Words([ N, 258 ])); return `${w instanceof Words} ${w}`; }, 'false 3,2');
check('Reflect.construct', () => { const w = Reflect.construct(Uint16Array, [ new Uint8Array([ N, 255 ]) ]); return `${w instanceof Words} ${text(w)}`; }, 'false Uint16Array 2[3,255]');
check('Reflect.construct for a subclass', () => { const w = Reflect.construct(Uint16Array, [ new Uint8Array([ N, 255 ]) ], Words); return `${w instanceof Words} ${w}`; }, 'true 3,255');
check('called', () => Uint16Array(new Uint8Array([ N ])), 'TypeError');
check('bigints', () => new BigInt64Array(new Uint8Array([ N ])), 'TypeError');
check('of bigints', () => new Uint8Array(new BigInt64Array([ 5n ])), 'TypeError');
check('of other bigints', () => new BigUint64Array(new BigInt64Array([ -1n, 5n ])), 'BigUint64Array 2[18446744073709551615,5]');
check('arguments that aren\'t looked at', () => { let s = 0; const r = new Uint16Array(new Uint8Array([ N, 4 ]), (s++, 1), (s++, 1)); return `${text(r)} ${s}`; }, 'Uint16Array 2[3,4] 2');
const Kept = Uint16Array;
check('under another name', () => {
  globalThis.Uint16Array = class { constructor() { throw new Error('another'); } };
  try { return `${text(new Kept(new Uint8Array([ N, 9 ])))} ${text(Kept.from(new Uint8Array([ N ])))}`; } finally { globalThis.Uint16Array = Kept; }
}, 'Uint16Array 2[3,9] Uint16Array 1[3]');

// a length of the program's own doesn't count
check('own length', () => { const a = new Uint8Array([ N, 1, 2 ]); Object.defineProperty(a, 'length', { value: 1 }); return `${new Uint16Array(a)} ${Uint16Array.from(a)} ${Uint16Array.from(a, x => x + 1)}`; }, '3,1,2 3,1,2 4,2,3');
class Odd extends Uint8Array { get length() { return 2; } }
check('length of a subclass', () => { const a = new Odd([ N, 1, 2 ]); return `${new Uint16Array(a)} ${Uint16Array.from(a)} ${Uint16Array.from(a, x => x + 1)}`; }, '3,1,2 3,1,2 4,2,3');

// memory that is gone or too small
check('detached', () => { const a = new Uint8Array([ N, 1 ]); structuredClone(a.buffer, { transfer: [ a.buffer ] }); return new Uint16Array(a); }, 'TypeError');
check('from detached', () => { const a = new Uint8Array([ N, 1 ]); structuredClone(a.buffer, { transfer: [ a.buffer ] }); return Uint16Array.from(a); }, 'TypeError');
check('out of bounds', () => { const b = new ArrayBuffer(8, { maxByteLength: 16 }), a = new Uint8Array(b, 4, 4); b.resize(6); return new Uint16Array(a); }, 'TypeError');
check('shrunk', () => { const b = new ArrayBuffer(8, { maxByteLength: 16 }), a = new Uint8Array(b); a.fill(N); b.resize(5); return new Uint16Array(a); }, 'Uint16Array 5[3,3,3,3,3]');
check('grown', () => { const b = new ArrayBuffer(2, { maxByteLength: 16 }), a = new Uint8Array(b, 1); a.fill(N); b.resize(5); return new Float32Array(a); }, 'Float32Array 4[3,0,0,0]');

// in loops, sums of all kinds
check('many', () => {
  const a = new Uint8Array(100003), sums = [];
  for (let i = 0; i < a.length; i++) a[i] = i * N;
  const kinds = [ new Int8Array(a), new Uint8ClampedArray(a), new Int16Array(a), new Uint16Array(a), new Int32Array(a), new Uint32Array(a), new Float32Array(a), new Float64Array(a) ];
  for (const k of kinds) { let s = 0; for (let i = 0; i < k.length; i++) s += k[i] * (i & 7); sums.push(s); }
  return sums;
}, '50495,44847167,44847167,44847167,44847167,44847167,44847167,44847167');
check('again and again', () => {
  let s = 0;
  for (let i = 0; i < 20000; i++) {
    const a = new Uint8Array(i & 15);
    if (a.length > 2) a[2] = i;
    const b = new Float64Array(a);
    s += b.length + (b[2] || 0) / 2;
  }
  return s;
}, '1196669');
if (wrong) throw new Error(`${wrong} wrong`);
