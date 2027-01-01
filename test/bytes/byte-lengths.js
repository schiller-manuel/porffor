// byteLength and byteOffset of every kind of typed array, also as the end of a loop
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };
const any = x => JSON.parse(Math.random() > 2 ? '1' : 'null') ?? x;
const n = any(6);

const bytes = new Uint8Array(n).map((_, i) => i + 1), signed = new Int8Array(n).fill(-1), clamped = new Uint8ClampedArray(n).fill(300);
const shorts = new Int16Array(n).fill(3), words = new Uint32Array(n).fill(4), singles = new Float32Array(n).fill(.5), doubles = new Float64Array(n).fill(.25);
eq([ bytes.byteLength, signed.byteLength, clamped.byteLength, shorts.byteLength, words.byteLength, singles.byteLength, doubles.byteLength ].join(), '6,6,6,12,24,24,48', 'sizes');
const part = doubles.subarray(2, 5), inner = part.subarray(1);
eq([ part.byteLength, part.byteOffset, inner.byteLength, inner.byteOffset, words.subarray(6).byteLength, words.subarray(6).byteOffset ].join(), '24,16,16,24,0,24', 'parts');

const sum = v => { let s = 0; for (let i = 0; i < v.byteLength; i++) s += v[i]; return s; };
const scaled = v => { let s = 0; for (let i = 0; i < v.byteLength / v.BYTES_PER_ELEMENT; i++) s += v[i]; return s; };
const backwards = v => { let s = ''; for (let i = v.byteLength - 1; i >= 0; i--) s += v[i]; return s; };
eq(sum(bytes), 21, 'loop over bytes');
eq(backwards(bytes), '654321', 'loop backwards');
eq([ scaled(doubles), scaled(shorts) ].join(), '1.5,18', 'loop over wider elements');
// one with the same number of bytes isn't one with the same number of elements
const over = v => { let s = 0, holes = 0; for (let i = 0; i < v.byteLength; i++) v[i] === undefined ? holes++ : s += v[i]; return s + '/' + holes; };
eq([ over(shorts), over(bytes) ].join(), '18/6,21/0', 'bytes that are no elements');
const words2 = v => { let holes = 0; for (let i = 0; i < v.byteLength; i++) if (v[i] === undefined) holes++; return holes; };
eq(words2(words), 18, 'bytes that are no elements, one kind');

// one variable for several kinds
let either = n > 5 ? doubles : bytes;
eq([ either.byteLength, either.byteOffset, either.length ].join(), '48,0,6', 'several kinds');
either = any(bytes.subarray(1));
eq([ either.byteLength, either.byteOffset, either.length ].join(), '5,1,5', 'unknown');

// sums of them stay numbers
let total = 0;
for (const v of [ bytes, signed, bytes.subarray(2) ]) total += v.byteLength;
eq(total, 16, 'sum');
eq(typeof total, 'number', 'type of the sum');

// those that follow their buffer
const buffer = new ArrayBuffer(8, { maxByteLength: 64 }), all = new Uint16Array(buffer), some = new Uint16Array(buffer, 2, 2), rest = new Uint8Array(buffer, 4);
const sizes = () => [ all.byteLength, some.byteLength, some.byteOffset, rest.byteLength, rest.byteOffset, all.length ].join();
eq(sizes(), '8,4,2,4,4,4', 'resizable');
buffer.resize(21);
eq(sizes(), '20,4,2,17,4,10', 'grown');
rest.fill(1);
eq(sum(rest), 17, 'loop over a grown one');
buffer.resize(3);
eq(sizes(), '2,0,0,0,0,1', 'shrunk');
eq(sum(rest), 0, 'loop over a shrunk one');
buffer.resize(6);
eq(sizes(), '6,4,2,2,4,3', 'grown again');

// resized while the loop runs
let seen = 0;
for (let i = 0; i < rest.byteLength; i++) { seen++; if (i === 1) buffer.resize(10); }
eq(seen, 6, 'grown in the loop');
