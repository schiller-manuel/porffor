// set and subarray of typed arrays whose kind is known: what is copied in place, and what has to be asked first
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };
const kind = f => { try { return String(f()); } catch (e) { return e.constructor.name; } };
const any = x => JSON.parse(Math.random() > 2 ? '1' : 'null') ?? x;
const n = any(6);
const fill = v => { for (let i = 0; i < v.length; i++) v[i] = i + 1; return v; };

// every length around the ones copied by hand, over itself as well
const big = new Uint8Array(n * 20);
for (let length = 0; length <= 40; length++) for (const [ from, to ] of [ [ 0, 0 ], [ 0, 1 ], [ 1, 0 ], [ 3, 11 ], [ 11, 3 ], [ 0, 50 ], [ 60, 2 ] ]) {
  const before = [ ...fill(big) ];
  big.set(big.subarray(from, from + length), to);
  for (let i = 0; i < big.length; i++) eq(big[i], i >= to && i < to + length ? before[i - to + from] : before[i], `${length} from ${from} to ${to}, byte ${i}`);
}
const wide = fill(new Float64Array(n)), words = fill(new Uint16Array(n)), singles = fill(new Float32Array(n)), clamped = fill(new Uint8ClampedArray(n));
wide.set(wide.subarray(0, 4), 2); words.set(words.subarray(3), 1); singles.set(singles.subarray(1, 3)); clamped.set(clamped.subarray(4, 6), 3);
eq([ wide.join(), words.join(), singles.join(), clamped.join() ].join(' '), '1,2,1,2,3,4 1,4,5,6,5,6 2,3,3,4,5,6 1,2,3,5,6,6', 'wider elements');
const large = new BigInt64Array(n), unsigned = new BigUint64Array(n);
for (let i = 0; i < n; i++) { large[i] = -BigInt(i); unsigned[i] = 2n ** 64n - BigInt(i); }
large.set(large.subarray(1, 4), 2); unsigned.set(unsigned.subarray(4));
eq([ large.join(), unsigned.map(x => x - 2n ** 63n).join() ].join(' '), '0,-1,-1,-2,-3,-5 9223372036854775804,9223372036854775803,9223372036854775806,9223372036854775805,9223372036854775804,9223372036854775803', 'big integers');
large.set(unsigned.subarray(0, 5), 1);
eq(large.join(), '0,-4,-5,-2,-3,-4', 'big integers of the other kind');

// where it starts
const three = fill(new Uint8Array(n / 2));
const at = (to, k) => kind(() => { to.set(three, k); return to.join(); });
const near = k => at(new Uint8Array(n), k);
eq([ near(0), near(1.9), near(-0), near(-.9), near(NaN), near(3), near(3.5) ].join(' '), '1,2,3,0,0,0 0,1,2,3,0,0 1,2,3,0,0,0 1,2,3,0,0,0 1,2,3,0,0,0 0,0,0,1,2,3 0,0,0,1,2,3', 'places');
eq([ near(-1), near(4), near(1e12), near(Infinity), near(-Infinity) ].join(), 'RangeError,RangeError,RangeError,RangeError,RangeError', 'places outside');
const whole = new Uint8Array(n);
eq(whole.set(three), undefined, 'result');
whole.set(three, undefined);
eq(whole.join(), '1,2,3,0,0,0', 'without a place');
whole.set(three, { valueOf: () => 2 });
eq(whole.join(), '1,2,1,2,3,0', 'an object as place');

// what is no typed array of that kind
const from = list => kind(() => { const to = new Uint8Array(n); to.set(list, 2); return to.join(); });
eq([ from([ 7, '8', 265 ]), from('12'), from({ length: 2, 0: 5, 1: 6 }), from(new Uint16Array([ 258, 3 ])), from(new Int8Array([ -1 ])), from(new Uint8ClampedArray([ 300 ])) ].join(' '),
  '0,0,7,8,9,0 0,0,1,2,0,0 0,0,5,6,0,0 0,0,2,3,0,0 0,0,255,0,0,0 0,0,255,0,0,0', 'other lists');
eq([ from(null), from(undefined), from(5), from(new BigInt64Array(1)), from(new Uint8Array(5)) ].join(), 'TypeError,TypeError,0,0,0,0,0,0,TypeError,RangeError', 'no lists');
const maybe = x => { const to = new Uint8Array(n); to.set(any(x), 1); return to.join(); };
eq([ maybe(three), maybe([ 4, 5 ]), maybe(new Uint16Array([ 260 ])) ].join(' '), '0,1,2,3,0,0 0,4,5,0,0,0 0,4,0,0,0,0', 'unknown lists');

// parts
const six = fill(new Uint8Array(n));
const part = (a, b) => { const p = six.subarray(a, b); return `${p.join('')}@${p.byteOffset}`; };
eq([ part(0, 6), part(2, 4), part(1.9, 3.9), part(-2, 6), part(0, -1), part(4, 2), part(3, 99), part(99, 100), part(NaN, 2), part(6, 6), part(-99, 1) ].join(' '),
  '123456@0 34@2 23@1 56@4 12345@0 @4 456@3 @6 12@0 @6 1@0', 'parts');
eq([ six.subarray().join(''), six.subarray(4).join(''), six.subarray(undefined, 2).join(''), six.subarray(1, undefined).join('') ].join(), '123456,56,12,23456', 'without an end');
const inner = six.subarray(1, 5).subarray(1, 3);
inner[0] = 30;
eq([ six.join(), inner.length, inner.byteOffset, inner.buffer === six.buffer, inner.constructor === Uint8Array, Object.getPrototypeOf(inner) === Uint8Array.prototype ].join(), '1,2,30,4,5,6,2,2,true,true,true', 'a part of a part');
const halves = wide.subarray(1, 4);
halves[0] = .5;
eq([ wide[1], halves.length, halves.byteOffset, halves.byteLength ].join(), '0.5,3,8,24', 'parts of doubles');

// buffers that change
const growing = new ArrayBuffer(n, { maxByteLength: n * 2 }), tracking = fill(new Uint8Array(growing)), fixed = new Uint8Array(growing, 2, 3);
tracking.set(three, 3);
fixed.set(tracking.subarray(0, 2), 1);
eq([ tracking.join(''), fixed.join(''), tracking.subarray(4).length ].join(), '123123,312,2', 'a buffer that can change');
growing.resize(8);
eq([ tracking.subarray(4).length, tracking.subarray(6, 8).join('') ].join(), '4,00', 'longer');
growing.resize(4);
eq([ kind(() => fixed.set(three)), kind(() => tracking.set(fixed)), kind(() => tracking.set(three, 1)), tracking.join('') ].join(), 'TypeError,TypeError,undefined,1123', 'shorter');

// what one of them has for itself
const own = new Uint8Array(n), seen = [];
own.set = (list, k) => { seen.push('set ' + list.length + ' ' + k); };
own.subarray = function (a, b) { seen.push('subarray ' + a + ' ' + b); return this; };
own.set(three, 2);
eq(own.subarray(1, 2) === own, true, 'own subarray');
eq([ seen.join(), own.join('') ].join(), 'set 3 2,subarray 1 2,000000', 'own methods');
class Counted extends Uint8Array {
  set(list, k) { seen.push('counted'); super.set(list, k + 1); }
}
const counted = new Counted(n);
counted.set(three, 1);
const short = counted.subarray(2, 4);
eq([ seen.at(-1), counted.join(''), short instanceof Counted, short.join('') ].join(), 'counted,001230,true,12', 'a class of its own');
