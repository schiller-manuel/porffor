// from and of of typed arrays: what they take, and what the function given sees and changes
const P = JSON.parse('{"n":3,"half":2.5,"text":"12a9","list":[1,2.5,"7",null,true],"nothing":null,"minus":-3,"two":"2"}');
const N = P.n | 0, half = +P.half;
let wrong = 0;
const text = x => ArrayBuffer.isView(x) ? `${x.constructor.name} ${x.length}[${[ ...x ].map(v => Object.is(v, -0) ? '-0' : String(v))}]` : String(x);
const check = (name, f, want) => {
  let got;
  try { got = text(f()); } catch (e) { got = e.constructor.name; }
  if (got === want) return;
  wrong++;
  console.log(name, 'gives', got, 'not', want);
};

// lists
check('whole numbers', () => Uint8Array.from([ N, 2, 300, -1 ]), 'Uint8Array 4[3,2,44,255]');
check('numbers', () => Float32Array.from([ N, half, -0, NaN, 1e300 ]), 'Float32Array 5[3,2.5,-0,NaN,Infinity]');
check('numbers for bytes', () => Uint8Array.from([ N, half, -0, NaN, 1e300, -half ]), 'Uint8Array 6[3,2,0,0,0,254]');
check('clamped', () => Uint8ClampedArray.from([ N, half, 3.5, -7, 1e300, 255.5 ]), 'Uint8ClampedArray 6[3,2,4,0,255,255]');
check('texts', () => Int16Array.from([ String(N), 'x', '', ' 12 ', '0x10' ]), 'Int16Array 5[3,0,0,12,16]');
check('texts for doubles', () => Float64Array.from([ String(half), 'x', '' ]), 'Float64Array 3[2.5,NaN,0]');
check('holes', () => Float64Array.from([ N, , 4 ]), 'Float64Array 3[3,NaN,4]');
check('holes for bytes', () => Uint8Array.from([ N, , 4 ]), 'Uint8Array 3[3,0,4]');
check('anything', () => Int32Array.from([ N, undefined, null, true, 'x', [ 5 ], [ 1, 2 ], { valueOf: () => half } ]), 'Int32Array 8[3,0,0,1,0,5,0,2]');
check('a list nobody knows', () => Float64Array.from(P.list), 'Float64Array 5[1,2.5,7,0,1]');
check('nothing in it', () => Float64Array.from([]), 'Float64Array 0[]');
check('without a function', () => Uint8Array.from([ N, 5 ], undefined), 'Uint8Array 2[3,5]');
check('the list afterwards', () => {
  const l = [ N, 2, 300 ], r = Uint8Array.from(l);
  l.push(half);
  l[0] = 'first';
  r[1] = 77;
  return `${l} ${r} ${l.length}`;
}, 'first,2,300,2.5 3,77,44 4');
check('a bigint in it', () => Uint8Array.from([ N, 1n ]), 'TypeError');
check('a symbol in it', () => Uint8Array.from([ N, Symbol('s') ]), 'TypeError');

// with a function
check('function', () => Uint8Array.from([ N, 2, 300 ], x => x * 2), 'Uint8Array 3[6,4,88]');
check('function and index', () => Float64Array.from([ N, half ], (x, i) => x + i / 4), 'Float64Array 2[3,2.75]');
check('results of all kinds', () => Float64Array.from([ 0, 1, 2, 3, 4 ], x => x === 0 ? undefined : x === 1 ? '12' : x === 2 ? null : x === 3 ? { valueOf: () => half } : true), 'Float64Array 5[NaN,12,0,2.5,1]');
check('nothing from the function', () => Uint8Array.from([ N, 1 ], () => {}), 'Uint8Array 2[0,0]');
check('number of arguments', () => Uint8Array.from([ N, 9 ], function () { return arguments.length * 10 + arguments[1]; }), 'Uint8Array 2[20,21]');
check('this', () => Uint8Array.from([ N, 2 ], function (x) { return x * this.by; }, { by: N }), 'Uint8Array 2[9,6]');
check('no this', () => Uint8Array.from([ N ], function () { 'use strict'; return this === undefined ? 1 : 2; }), 'Uint8Array 1[1]');
check('Number', () => Float32Array.from([ '1', String(half), 'x' ], Number), 'Float32Array 3[1,2.5,NaN]');
check('parseInt', () => Float64Array.from([ '10', '10', '10', '10' ], parseInt), 'Float64Array 4[10,NaN,2,3]');
check('Math.abs', () => Uint8Array.from([ -N, half ], Math.abs), 'Uint8Array 2[3,2]');
check('bound', () => Uint8Array.from([ N, 2 ], ((a, x, i) => a + x * 10 + i).bind(null, 100)), 'Uint8Array 2[130,121]');
check('holes for a function', () => Float64Array.from([ N, , 4 ], x => x === undefined ? 50 : x), 'Float64Array 3[3,50,4]');
check('the list grows meanwhile', () => {
  const l = [ N, 2, 3 ];
  return `${Uint8Array.from(l, x => { l.push(x); l[2] = 9; return x; })} of ${l}`;
}, '3,2,3 of 3,2,9,3,2,3');
check('the list shrinks meanwhile', () => {
  const l = [ N, 2, 3 ];
  return `${Uint8Array.from(l, x => { l.length = 1; return x; })} of ${l}`;
}, '3,2,3 of 3');
check('an error in between', () => {
  const seen = [];
  try { Uint8Array.from([ N, 2, 4 ], x => { seen.push(x); if (x === 2) throw new RangeError('two'); return x; }); } catch (e) { seen.push(e.message); }
  return seen;
}, '3,2,two');
check('one function for two', () => {
  const twice = x => x + x;
  return `${Uint8Array.from([ N, 2 ], twice)} ${Float64Array.from([ half ], twice)} ${[ 'a' ].map(twice)}`;
}, '6,4 5 aa');
for (const f of [ null, N, 'x', {} ]) check(`${f} as function`, () => Uint8Array.from([ N ], f), 'TypeError');

// texts
check('digits', () => Uint8Array.from(`12${N}`), 'Uint8Array 3[1,2,3]');
check('no digits', () => Uint8Array.from(P.text), 'Uint8Array 4[1,2,0,9]');
check('characters', () => Uint8Array.from(`az${N}`, c => c.charCodeAt(0)), 'Uint8Array 3[97,122,51]');
check('characters nobody knows', () => Uint16Array.from(P.text, (c, i) => c.charCodeAt(0) + i), 'Uint16Array 4[49,51,99,60]');
check('Latin characters', () => Uint8Array.from('\xe4\xff' + N, c => c.charCodeAt(0)), 'Uint8Array 3[228,255,51]');
check('pairs of units', () => Uint32Array.from('a\u{1f600}b\u{10ffff}' + N, (c, i) => c.codePointAt(0) * 10 + i), 'Uint32Array 5[970,1285121,982,11141113,514]');
check('half a pair', () => Uint32Array.from(N + '\ud83d', c => c.codePointAt(0)), 'Uint32Array 2[51,55357]');
check('one pair', () => Uint32Array.from('\u{1f600}', c => c.length), 'Uint32Array 1[2]');
check('pairs without a function', () => Float32Array.from('1\u{1f600}2'), 'Float32Array 3[1,NaN,2]');
check('no text', () => Uint8Array.from('', () => 1), 'Uint8Array 0[]');
check('object of a text', () => Uint8Array.from(new String(`1${N}`), x => x * 2), 'Uint8Array 2[2,6]');
check('pieces', () => Uint8Array.from('48656c6c6f'.match(/../g), x => parseInt(x, 16)), 'Uint8Array 5[72,101,108,108,111]');
check('split', () => Float64Array.from('1,2.5,,x'.split(',')), 'Float64Array 4[1,2.5,0,NaN]');

// everything else that is gone over
const steps = [];
const counting = function* (n) { for (let i = 0; i < n; i++) { steps.push('give ' + i); yield i; } steps.push('end'); };
check('generator', () => Int8Array.from(counting(N)), 'Int8Array 3[0,1,2]');
steps.length = 0;
check('all is read first', () => `${Uint8Array.from(counting(N), x => { steps.push('take ' + x); return x + 1; })}: ${steps}`, '1,2,3: give 0,give 1,give 2,end,take 0,take 1,take 2');
check('set', () => Uint8Array.from(new Set([ N, 2, N, 5 ])), 'Uint8Array 3[3,2,5]');
check('set and function', () => Float64Array.from(new Set([ N, 2, N, half ]), (x, i) => x * 10 + i), 'Float64Array 3[30,21,27]');
check('values of a map', () => Uint8Array.from(new Map([ [ 'a', N ], [ 'b', 7 ] ]).values()), 'Uint8Array 2[3,7]');
check('keys of a map', () => Uint8Array.from(new Map([ [ N, 'a' ], [ 7, 'b' ] ]).keys(), x => x + 1), 'Uint8Array 2[4,8]');
check('map', () => Float64Array.from(new Map([ [ N, 'a' ] ])), 'Float64Array 1[NaN]');
check('indexes of a list', () => Uint8Array.from([ 5, 5, N ].keys()), 'Uint8Array 3[0,1,2]');
class Below { constructor(n) { this.n = n; } *[Symbol.iterator]() { for (let i = this.n; i--;) yield i; } }
check('own iterator', () => Uint8Array.from(new Below(N)), 'Uint8Array 3[2,1,0]');
check('own iterator and function', () => Uint8Array.from(new Below(N), (x, i) => x * 10 + i), 'Uint8Array 3[20,11,2]');
check('own iterator that fails', () => Uint8Array.from({ [Symbol.iterator]: () => ({ next() { throw new RangeError('no'); } }) }), 'RangeError');
check('arguments', () => (function () { return Uint8Array.from(arguments, x => x + 1); })(N, 2), 'Uint8Array 2[4,3]');

// typed arrays
check('bytes', () => Uint16Array.from(new Uint8Array([ N, 255 ])), 'Uint16Array 2[3,255]');
check('narrower', () => Uint8Array.from(new Float64Array([ -1, 300, NaN, half ])), 'Uint8Array 4[255,44,0,2]');
check('bytes and function', () => Float32Array.from(new Uint8Array([ N, 255 ]), x => x / 2), 'Float32Array 2[1.5,127.5]');
check('a part', () => Int8Array.from(new Uint8Array([ 1, N, 200, 4 ]).subarray(1, 3)), 'Int8Array 2[3,-56]');
check('no shared bytes', () => {
  const a = new Uint8Array([ N, 1 ]), b = Uint8Array.from(a);
  b[0] = 9;
  return `${a} ${b} ${b.buffer === a.buffer} ${b.buffer.byteLength} ${b.byteOffset}`;
}, '3,1 9,1 false 2 0');
check('changed meanwhile', () => {
  const a = new Uint8Array([ N, 1, 2 ]);
  return `${Uint8Array.from(a, x => { a.fill(100); return x; })} of ${a}`;
}, '3,1,2 of 100,100,100');
check('bigints', () => BigInt64Array.from([ 1n, BigInt(N) ]), 'BigInt64Array 2[1,3]');
check('bigints and function', () => BigUint64Array.from([ 1, N ], x => BigInt(x) * 2n), 'BigUint64Array 2[2,6]');
check('numbers for bigints', () => BigInt64Array.from([ N ]), 'TypeError');
check('bigints for numbers', () => Uint8Array.from(new BigInt64Array(1)), 'TypeError');
check('bigints made numbers', () => Uint8Array.from(new BigInt64Array([ 5n, BigInt(N) ]), Number), 'Uint8Array 2[5,3]');

// what only has a length
check('length', () => Float64Array.from({ length: N }), 'Float64Array 3[NaN,NaN,NaN]');
check('length for bytes', () => Uint8Array.from({ length: N }), 'Uint8Array 3[0,0,0]');
check('length and function', () => Uint8Array.from({ length: N }, (x, i) => i * i + (x === undefined ? 1 : 0)), 'Uint8Array 3[1,2,5]');
for (const [ length, want ] of [ [ 0, 'Uint8Array 0[]' ], [ -0, 'Uint8Array 0[]' ], [ NaN, 'Uint8Array 0[]' ], [ -1, 'Uint8Array 0[]' ], [ P.minus, 'Uint8Array 0[]' ], [ half, 'Uint8Array 2[1,2]' ], [ 0.9, 'Uint8Array 0[]' ], [ P.two, 'Uint8Array 2[1,2]' ], [ 'x', 'Uint8Array 0[]' ], [ P.nothing, 'Uint8Array 0[]' ], [ undefined, 'Uint8Array 0[]' ], [ true, 'Uint8Array 1[1]' ] ])
  check(`length ${length}`, () => Uint8Array.from({ length }, (_, i) => i + 1), want);
check('length less than nothing', () => Uint8Array.from({ length: -N }, () => 1), 'Uint8Array 0[]');
check('length and a half', () => Uint8Array.from({ length: N + 0.5 }, () => 1), 'Uint8Array 3[1,1,1]');
check('length of an object', () => Uint8Array.from({ length: { valueOf: () => N } }, (_, i) => i), 'Uint8Array 3[0,1,2]');
check('length and entries', () => Float64Array.from({ length: N, 0: 5, 2: '6' }), 'Float64Array 3[5,NaN,6]');
check('length and entries for a function', () => Uint8Array.from({ length: N, 0: 5, 2: '6' }, x => x === undefined ? 7 : +x), 'Uint8Array 3[5,7,6]');
check('a number', () => Uint8Array.from(N), 'Uint8Array 0[]');
check('a boolean', () => Uint8Array.from(true, () => 1), 'Uint8Array 0[]');
check('a function', () => Uint8Array.from((a, b) => a), 'Uint8Array 2[0,0]');
check('an object', () => Uint8Array.from({ a: N }), 'Uint8Array 0[]');

// this
check('nothing given', () => Uint8Array.from(), 'TypeError');
check('undefined', () => Uint8Array.from(undefined), 'TypeError');
check('null', () => Uint8Array.from(P.nothing), 'TypeError');
check('undefined with a function', () => Uint8Array.from(undefined, () => 1), 'TypeError');
check('list or nothing', () => Uint8Array.from(P.n > 2 ? [ N, 4 ] : null, x => x + 1), 'Uint8Array 2[4,5]');
check('nothing or list', () => Uint8Array.from(P.n > 3 ? [ N, 4 ] : null, x => x + 1), 'TypeError');
check('another kind', () => Uint8Array.from.call(Float32Array, [ N, half ]), 'Float32Array 2[3,2.5]');
check('another kind and function', () => Float64Array.from.call(Int8Array, [ N, half, 200 ], x => x + 1), 'Int8Array 3[4,3,-55]');
check('no this', () => (0, Uint8Array.from)([ N ]), 'TypeError');
check('Array', () => Uint8Array.from.call(Array, [ N ]), 'TypeError');
check('an object as this', () => Uint8Array.from.call({}, [ N ]), 'TypeError');
check('applied', () => Uint8Array.from.apply(Uint16Array, [ [ N, 300 ], x => x * 2 ]), 'Uint16Array 2[6,600]');
for (let i = 0; i < 3; i++) {
  const Kind = i === 0 ? Uint8Array : i === 1 ? Float32Array : Int16Array;
  check(`kind ${i}`, () => Kind.from([ N, half, 300 ]), [ 'Uint8Array 3[3,2,44]', 'Float32Array 3[3,2.5,300]', 'Int16Array 3[3,2,300]' ][i]);
  check(`kind ${i} and function`, () => Kind.from([ N, half, 300 ], (x, k) => x * 2 + k), [ 'Uint8Array 3[6,6,90]', 'Float32Array 3[6,6,602]', 'Int16Array 3[6,6,602]' ][i]);
  check(`kind ${i} of`, () => Kind.of(N, half, 300), [ 'Uint8Array 3[3,2,44]', 'Float32Array 3[3,2.5,300]', 'Int16Array 3[3,2,300]' ][i]);
}
class Bytes extends Uint8Array { get sum() { return this.reduce((a, b) => a + b, 0); } }
check('subclass', () => Bytes.from([ N, 5 ]), 'Bytes 2[3,5]');
check('subclass and function', () => { const b = Bytes.from([ N, 5 ], x => x * 2); return `${b instanceof Bytes} ${b.sum}`; }, 'true 16');
check('subclass of', () => { const b = Bytes.of(N, 5); return `${b instanceof Bytes} ${b.sum}`; }, 'true 8');

// of
check('of', () => Uint8Array.of(N, 2, 300, -1), 'Uint8Array 4[3,2,44,255]');
check('of nothing', () => Float64Array.of(), 'Float64Array 0[]');
check('of anything', () => Float64Array.of(N, '5', null, true, undefined, 'x', [ 7 ], -0), 'Float64Array 8[3,5,0,1,NaN,NaN,7,-0]');
check('of a list', () => Uint8Array.of(...[ N, 4, 5 ]), 'Uint8Array 3[3,4,5]');
check('of bigints', () => BigInt64Array.of(5n, BigInt(N)), 'BigInt64Array 2[5,3]');
check('of a bigint', () => Uint8Array.of(N, 5n), 'TypeError');
check('of for another kind', () => Uint8Array.of.call(Float64Array, half), 'Float64Array 1[2.5]');
check('of without this', () => (0, Uint8Array.of)(N), 'TypeError');
check('of in turn', () => {
  const seen = [], one = (v, name) => ({ valueOf() { seen.push(name); return v; } });
  const r = Uint8Array.of(one(N, 'a'), one(4, 'b'));
  return `${r} ${seen}`;
}, '3,4 a,b');

// many
check('many', () => {
  const l = [];
  for (let i = 0; i < 100000; i++) l.push(i * N);
  const a = Uint32Array.from(l), b = Float64Array.from(l, (x, i) => x / 2 - i), c = Int32Array.from({ length: l.length }, (_, i) => -i);
  let s = 0;
  for (let i = 0; i < l.length; i++) s += a[i] * 3 + b[i] * 5 + c[i];
  return s;
}, '52499475000');
if (wrong) throw new Error(`${wrong} wrong`);
