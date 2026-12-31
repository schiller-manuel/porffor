// elements of things nothing is known about: lists, texts, bytes and whatever else answers to numbers
const said = [], say = (...a) => { said.push(a.map(String).join(' ')); };
const later = x => process.argv.length > 99 ? null : x;
const long = 'text put together ' + process.argv.length, gap = [ 1, , 3 ], odd = [ 0, -0, NaN, 2.5 ];
const far = []; far[40] = 4;
const own = Object.assign([ 1, 2 ], { '-1': 'below', '1.5': 'between' });
class Second extends Array { get 5() { return 'five'; } }
const things = [ [ 1, 2, 3 ], gap, odd, far, own, Second.of(6, 7), [ 'a', long, long + '!' ], [ [ 1 ], { a: 1 }, null, undefined, true ], 'plain', long, 'zwölf Ωmega', '', new Uint8Array([ 9, 8 ]), new Float64Array([ .5, -0 ]),
  new Int32Array(3), { 0: 'zero', 1: 1, length: 2 }, new String('abc'), function (a, b) {}, 5, true, (function () { return arguments; })(1, 'two'), ...[ 1, 2, 4, 5, 8, 16 ].map(n => JSON.parse('[' + '1,'.repeat(n) + '7]')) ].map(later);
const indexes = [ 0, 1, 2, 5, -1, 1.5, 40, 4294967295 ];

const pick = (o, at) => { const r = []; for (let i = 0; i < at.length; i++) { const x = o[at[i]]; r.push(typeof x === 'object' ? x && x.length : Object.is(x, -0) ? '-0' : x); } return r.join(); };
const total = (o, n) => { let s = 0; for (let i = 0; i < n; i++) s += o[i] * 2; return s; };
const bits = (o, n) => { let s = 0; for (let i = 0; i < n; i++) s = s * 5 ^ o[i]; return s; };
const missing = (o, n) => { let s = 0; for (let i = 0; i < n; i++) if (Number.isNaN(o[i] - 1)) s++; return s; };
const deep = (o, n) => { let s = ''; for (let i = 0; i < n; i++) { const x = o[i]; s += x === undefined || x === null ? '.' : x[0]; } return s; };
const codes = (o, n) => { let s = 0; for (let i = 0; i < n; i++) { const c = o[i]; if (typeof c === 'string') s += c.charCodeAt(0); } return s; };
for (const o of things) {
  say(typeof o, pick(o, indexes)); say(total(o, 1), total(o, 3), bits(o, 3), bits(o, 60), codes(o, 4)); say(deep(o, 3), missing(o, 60));
}
for (const o of [ null, undefined ].map(later)) for (const f of [ total, bits, deep, codes ]) { let r; try { r = f(o, 2); } catch (e) { r = e.name; } say(r); }

// the list changes what it is while it's read
const turns = [ JSON.parse('[1,2,3]'), 'abc', new Uint8Array([ 4, 5, 6 ]), JSON.parse('{"0":7,"1":8}') ];
let t = turns[0], s = '';
for (let i = 0; i < 12; i++) { s += t[i % 3] + ' '; t = turns[(i >> 1) % 4]; }
say(s);

// from a variable every function sees
let shared = null;
const share = o => { shared = o; };
const sharedTotal = n => { let s = 0; for (let i = 0; i < n; i++) s += shared[i] * 2; return s; };
const sharedKinds = n => { let s = ''; for (let i = 0; i < n; i++) { const x = shared[i]; s += typeof x === 'object' ? '- ' : x + ' '; } return s; };
const sharedCount = () => { let n = 0; for (let i = 0; i < shared.length; i++) { if (shared[i] !== undefined) n++; if (i > 50) break; } return n; };
for (const o of things) { share(o); say(sharedTotal(3), sharedKinds(4), sharedCount()); }

const want = [
  'object 1,2,3,,,,,',
  '2 12 32 -1381485408 0',
  'undefinedundefinedundefined 57',
  'object 1,,3,,,,,',
  '2 NaN 26 -854021438 0',
  'undefined.undefined 58',
  'object 0,-0,NaN,,,,,',
  '0 NaN 0 -1466820030 0',
  'undefinedundefinedundefined 57',
  'object ,,,,,,4,',
  'NaN NaN 0 -1853733644 0',
  '... 59',
  'object 1,2,,,below,between,,',
  '2 NaN 35 502266255 0',
  'undefinedundefined. 58',
  'object 6,7,,five,,,,',
  '12 NaN 125 1180241297 0',
  'undefinedundefined. 58',
  'object a,text put together 2,text put together 2!,,,,,',
  'NaN NaN 0 0 329',
  'att 60',
  'object 1,,,,,,,',
  '2 NaN 25 -1335256656 0',
  '1undefined. 57',
  'string p,l,a,,,,,',
  'NaN NaN 0 0 422',
  'pla 60',
  'string t,e,x,p,,,,',
  'NaN NaN 0 -1253861942 453',
  'tex 56',
  'string z,w,ö, ,,,,',
  'NaN NaN 0 0 595',
  'zwö 59',
  'string ,,,,,,,',
  'NaN NaN 0 0 0',
  '... 60',
  'object 9,8,,,,,,',
  '18 NaN 185 200568893 0',
  'undefinedundefined. 58',
  'object 0.5,-0,,,,,,',
  '1 NaN 0 0 0',
  'undefinedundefined. 58',
  'object 0,0,0,,,,,',
  '0 0 0 0 0',
  'undefinedundefinedundefined 57',
  'object zero,1,,,,,,',
  'NaN NaN 5 -1155381191 122',
  'zundefined. 59',
  'object a,b,c,,,,,',
  'NaN NaN 0 0 294',
  'abc 60',
  'function ,,,,,,,',
  'NaN NaN 0 0 0',
  '... 60',
  'number ,,,,,,,',
  'NaN NaN 0 0 0',
  '... 60',
  'boolean ,,,,,,,',
  'NaN NaN 0 0 0',
  '... 60',
  'object 1,two,,,,,,',
  '2 NaN 25 -1481938659 116',
  'undefinedt. 59',
  'object 1,7,,,,,,',
  '2 NaN 10 1984204914 0',
  'undefinedundefined. 58',
  'object 1,1,7,,,,,',
  '2 18 19 -954474689 0',
  'undefinedundefinedundefined 57',
  'object 1,1,1,,,,,',
  '2 6 21 7995747 0',
  'undefinedundefinedundefined 55',
  'object 1,1,1,7,,,,',
  '2 6 21 1835090426 0',
  'undefinedundefinedundefined 54',
  'object 1,1,1,1,,,,',
  '2 6 21 1502075003 0',
  'undefinedundefinedundefined 51',
  'object 1,1,1,1,,,,',
  '2 6 21 539526955 0',
  'undefinedundefinedundefined 43',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  '1 2 3 a b 6 4 8 undefined 1 2 c ',
  '12 1 2 3 undefined  3',
  'NaN 1 undefined 3 undefined  2',
  'NaN 0 0 NaN 2.5  4',
  'NaN undefined undefined undefined undefined  1',
  'NaN 1 2 undefined undefined  2',
  'NaN 6 7 undefined undefined  2',
  'NaN a text put together 2 text put together 2! undefined  3',
  'NaN - - - undefined  4',
  'NaN p l a i  5',
  'NaN t e x t  19',
  'NaN z w ö l  11',
  'NaN undefined undefined undefined undefined  0',
  'NaN 9 8 undefined undefined  2',
  'NaN 0.5 0 undefined undefined  2',
  '0 0 0 0 undefined  3',
  'NaN zero 1 undefined undefined  2',
  'NaN a b c undefined  3',
  'NaN undefined undefined undefined undefined  0',
  'NaN undefined undefined undefined undefined  0',
  'NaN undefined undefined undefined undefined  0',
  'NaN 1 two undefined undefined  2',
  'NaN 1 7 undefined undefined  2',
  '18 1 1 7 undefined  3',
  '6 1 1 1 1  5',
  '6 1 1 1 1  6',
  '6 1 1 1 1  9',
  '6 1 1 1 1  17'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
