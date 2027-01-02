// one element of something nothing is known about, outside of loops: by a constant, a whole number and any number
const said = [], say = (...a) => { said.push(a.map(String).join(' ')); };
const later = x => process.argv.length > 99 ? null : x;
const long = 'text put together ' + process.argv.length, gap = [ 1, , 3 ];
class Second extends Array { get 5() { return 'five'; } }
const things = [ [ 1, 2, 3 ], gap, [ -0, NaN, 2.5 ], Object.assign([ 1, 2 ], { '-1': 'below', '1.5': 'between', NaN: 'none' }), Second.of(6, 7), [ 'a', long, long + '!' ], [ [ 1 ], { a: 1 }, null, undefined, true, () => 1 ],
  'plain', long, 'zwölf Ωmega', '', new Uint8Array([ 9, 8 ]), new Float64Array([ .5, -0, NaN ]), new Uint8Array(new ArrayBuffer(8, { maxByteLength: 16 }), 2), JSON.parse('[4,"b",[5]]'), { 0: 'zero', 1: 1, '1.5': 'half', NaN: 'nan' },
  new String('abc'), function (a, b) {}, 5, 5n, true, Symbol.iterator, (function () { return arguments; })(1, 'two'), new Map([ [ 0, 1 ] ]), new Proxy([ 7, 8 ], { get: (o, k) => typeof k === 'string' ? k + '=' + o[k] : o[k] }) ];

const name = x => typeof x === 'object' && x ? 'object ' + x.length : typeof x === 'function' ? 'function' : Object.is(x, -0) ? '-0' : x;
let shared = null;
const first = o => o[0], third = o => o[2], at = (o, k) => o[k], after = (o, k) => o[k + 1], half = (o, k) => o[k / 2], low = (o, k) => o[k | 0];
const sharedFirst = () => shared[0], sharedAt = k => shared[k & 7], sharedHalf = k => shared[k / 2];
const added = (o, k) => o[k] + 1, twice = (o, k) => o[k] * 2, code = o => typeof o[1] === 'string' ? o[1].charCodeAt(0) : -1, there = (o, k) => o[k] !== undefined, inner = o => o[0]?.[0];
const said2 = f => { try { return name(f()); } catch (e) { return e.name; } };
for (const o of things) {
  shared = o;
  say(typeof o, said2(() => first(o)), said2(() => third(o)), said2(() => at(o, 1)), said2(() => at(o, 5)), said2(() => at(o, -1)), said2(() => at(o, 1.5)), said2(() => at(o, NaN)), said2(() => at(o, 4294967295)));
  say(said2(() => after(o, 0)), said2(() => after(o, -1)), said2(() => half(o, 2)), said2(() => half(o, 3)), said2(() => low(o, 1.7)), said2(() => low(o, 4294967296)), said2(() => at(o, '1')), said2(() => at(o, 'length')));
  say(said2(sharedFirst), said2(() => sharedAt(9)), said2(() => sharedAt(5)), said2(() => sharedHalf(4)), said2(() => sharedHalf(3)));
  say(said2(() => typeof added(o, 0)), said2(() => twice(o, 1)), said2(() => code(o)), there(o, 2), there(o, 9), said2(() => inner(o)));
}
for (const o of [ null, undefined ].map(later)) { shared = o; say(said2(() => first(o)), said2(() => at(o, 1)), said2(() => half(o, 1)), said2(sharedFirst), said2(() => sharedHalf(1))); }

// functions the program puts under numbers of objects of the language
for (let i = 0; i < 3; i++) Math[30 + i] = () => 'under ' + (30 + i);
Reflect[1 / 2] = () => 'under a half';
const own = k => Math[k], ownHalf = k => Reflect[k / 2];
say(typeof own(later(30)), own(later(31))(), typeof own(later(33)), typeof own(later(1)), ownHalf(later(1))(), typeof ownHalf(later(2)), at(later(Math), 32)(), typeof at(later(Math), 34));

const want = [
  'object 1 3 2 undefined undefined undefined undefined undefined',
  '2 1 2 undefined 2 1 2 3',
  '1 2 undefined 3 undefined',
  'number 4 -1 true false undefined',
  'object 1 3 undefined undefined undefined undefined undefined undefined',
  'undefined 1 undefined undefined undefined 1 undefined 3',
  '1 undefined undefined 3 undefined',
  'number NaN -1 true false undefined',
  'object -0 2.5 NaN undefined undefined undefined undefined undefined',
  'NaN -0 NaN undefined NaN -0 NaN 3',
  '-0 NaN undefined 2.5 undefined',
  'number NaN -1 true false undefined',
  'object 1 undefined 2 undefined below between none undefined',
  '2 1 2 between 2 1 2 2',
  '1 2 undefined undefined between',
  'number 4 -1 false false undefined',
  'object 6 undefined 7 five undefined undefined undefined undefined',
  '7 6 7 undefined 7 6 7 2',
  '6 7 five undefined undefined',
  'number 14 -1 false false undefined',
  'object a text put together 2! text put together 2 undefined undefined undefined undefined undefined',
  'text put together 2 a text put together 2 undefined text put together 2 a text put together 2 3',
  'a text put together 2 undefined text put together 2! undefined',
  'string NaN 116 true false a',
  'object object 1 null object undefined function undefined undefined undefined undefined',
  'object undefined object 1 object undefined undefined object undefined object 1 object undefined 6',
  'object 1 object undefined function null undefined',
  'string NaN -1 true false 1',
  'string p a l undefined undefined undefined undefined undefined',
  'l p l undefined l p l 5',
  'p l undefined a undefined',
  'string NaN 108 true false p',
  'string t x e p undefined undefined undefined undefined',
  'e t e undefined e t e 19',
  't e p x undefined',
  'string NaN 101 true true t',
  'string z ö w   undefined undefined undefined undefined',
  'w z w undefined w z w 11',
  'z w   ö undefined',
  'string NaN 119 true true z',
  'string undefined undefined undefined undefined undefined undefined undefined undefined',
  'undefined undefined undefined undefined undefined undefined undefined 0',
  'undefined undefined undefined undefined undefined',
  'number NaN -1 false false undefined',
  'object 9 undefined 8 undefined undefined undefined undefined undefined',
  '8 9 8 undefined 8 9 8 2',
  '9 8 undefined undefined undefined',
  'number 16 -1 false false undefined',
  'object 0.5 NaN -0 undefined undefined undefined undefined undefined',
  '-0 0.5 -0 undefined -0 0.5 -0 3',
  '0.5 -0 undefined NaN undefined',
  'number -0 -1 true false undefined',
  'object 0 0 0 0 undefined undefined undefined undefined',
  '0 0 0 undefined 0 0 0 6',
  '0 0 0 0 undefined',
  'number 0 -1 true false undefined',
  'object 4 object 1 b undefined undefined undefined undefined undefined',
  'b 4 b undefined b 4 b 3',
  '4 b undefined object 1 undefined',
  'number NaN 98 true false undefined',
  'object zero undefined 1 undefined undefined half nan undefined',
  '1 zero 1 half 1 zero 1 undefined',
  'zero 1 undefined undefined half',
  'string 2 -1 false false z',
  'object a c b undefined undefined undefined undefined undefined',
  'b a b undefined b a b 3',
  'a b undefined c undefined',
  'string NaN 98 true false a',
  'function undefined undefined undefined undefined undefined undefined undefined undefined',
  'undefined undefined undefined undefined undefined undefined undefined 2',
  'undefined undefined undefined undefined undefined',
  'number NaN -1 false false undefined',
  'number undefined undefined undefined undefined undefined undefined undefined undefined',
  'undefined undefined undefined undefined undefined undefined undefined undefined',
  'undefined undefined undefined undefined undefined',
  'number NaN -1 false false undefined',
  'bigint undefined undefined undefined undefined undefined undefined undefined undefined',
  'undefined undefined undefined undefined undefined undefined undefined undefined',
  'undefined undefined undefined undefined undefined',
  'number NaN -1 false false undefined',
  'boolean undefined undefined undefined undefined undefined undefined undefined undefined',
  'undefined undefined undefined undefined undefined undefined undefined undefined',
  'undefined undefined undefined undefined undefined',
  'number NaN -1 false false undefined',
  'symbol undefined undefined undefined undefined undefined undefined undefined undefined',
  'undefined undefined undefined undefined undefined undefined undefined undefined',
  'undefined undefined undefined undefined undefined',
  'number NaN -1 false false undefined',
  'object 1 undefined two undefined undefined undefined undefined undefined',
  'two 1 two undefined two 1 two 2',
  '1 two undefined undefined undefined',
  'number NaN 116 false false undefined',
  'object undefined undefined undefined undefined undefined undefined undefined undefined',
  'undefined undefined undefined undefined undefined undefined undefined undefined',
  'undefined undefined undefined undefined undefined',
  'number NaN -1 false false undefined',
  'object 0=7 2=undefined 1=8 5=undefined -1=undefined 1.5=undefined NaN=undefined 4294967295=undefined',
  '1=8 0=7 1=8 1.5=undefined 1=8 0=7 1=8 length=2',
  '0=7 1=8 5=undefined 2=undefined 1.5=undefined',
  'string NaN 49 true true 0',
  'TypeError TypeError TypeError TypeError TypeError',
  'TypeError TypeError TypeError TypeError TypeError',
  'function under 31 undefined undefined under a half undefined under 32 undefined'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
