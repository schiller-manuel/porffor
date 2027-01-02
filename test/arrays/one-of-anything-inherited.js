// one element of something nothing is known about when the prototypes have numbers too
const said = [], say = (...a) => { said.push(a.map(String).join(' ')); };
const later = x => process.argv.length > 99 ? null : x;
Object.prototype[5] = 'object five'; String.prototype[4] = 'text four'; Array.prototype[3] = 'list three';
Object.defineProperty(String.prototype, 6, { get() { 'use strict'; return typeof this + ' six'; }, configurable: true });
const things = [ 'abc', 'abcdefgh', '', 'text put together ' + process.argv.length, [ 1, 2 ], [ 1, , 3 ], JSON.parse('[1,2,3,4,5,6,7]'), new Uint8Array(4), { 5: 'own' }, {}, 7, true, new String('ab'), () => 1 ];
let shared = null;
const at = (o, k) => o[k], half = (o, k) => o[k / 2], fifth = o => o[5], sharedAt = k => shared[k & 7], sharedHalf = k => shared[k / 2];
const all = (o, n) => { const r = []; for (let i = 0; i < n; i++) r.push(o[i]); return r.join(); };
for (const o of things) {
  shared = o;
  say(typeof o, at(o, 0), at(o, 3), at(o, 4), fifth(o), at(o, 6), at(o, 7), half(o, 10), half(o, 5), sharedAt(4), sharedAt(6), sharedHalf(8), all(o, 8));
}

const want = [
  'string a undefined text four object five string six undefined object five undefined text four string six text four a,b,c,,text four,object five,string six,',
  'string a d e f g h f undefined e g e a,b,c,d,e,f,g,h',
  'string undefined undefined text four object five string six undefined object five undefined text four string six text four ,,,,text four,object five,string six,',
  'string t t   p u t p undefined   u   t,e,x,t, ,p,u,t',
  'object 1 list three undefined object five undefined undefined object five undefined undefined undefined undefined 1,2,,list three,,object five,,',
  'object 1 list three undefined object five undefined undefined object five undefined undefined undefined undefined 1,,3,list three,,object five,,',
  'object 1 4 5 6 7 undefined 6 undefined 5 7 5 1,2,3,4,5,6,7,',
  'object 0 0 undefined undefined undefined undefined undefined undefined undefined undefined undefined 0,0,0,0,,,,',
  'object undefined undefined undefined own undefined undefined own undefined undefined undefined undefined ,,,,,own,,',
  'object undefined undefined undefined object five undefined undefined object five undefined undefined undefined undefined ,,,,,object five,,',
  'number undefined undefined undefined object five undefined undefined object five undefined undefined undefined undefined ,,,,,object five,,',
  'boolean undefined undefined undefined object five undefined undefined object five undefined undefined undefined undefined ,,,,,object five,,',
  'object a undefined text four object five object six undefined object five undefined text four object six text four a,b,,,text four,object five,object six,',
  'function undefined undefined undefined object five undefined undefined object five undefined undefined undefined undefined ,,,,,object five,,'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
