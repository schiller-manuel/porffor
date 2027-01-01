// names only known at runtime, put on functions, prototypes and other objects of the language
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const names = process.argv.length > 90 ? [ 'x' ] : [ 'extra', 'deep', 'max', 'length', 'call', 'from' ];
const targets = [ Array, Array.prototype, Math, Object, Object.prototype, Function.prototype, Map.prototype.get, JSON, String.prototype ];
const what = targets.map((t, i) => { const v = { from: i, text: 'given ' + i }; if (i % 2) Object.defineProperty(t, names[i % 2], { value: v, configurable: true, writable: true }); else t[names[0]] = v; return v; });
const text = v => v === undefined ? 'nothing' : v.text ?? typeof v;
const things = [ [], {}, () => 1, 'text', 5, new Map(), /x/, new Date(0), Math, Array, Math.max, JSON, new Error('e'), class {}, Symbol('s'), 5n ];
for (const n of names) say(n, things.map(t => text(t[n])).join());
for (const n of names) say(n, targets.map(t => t === String.prototype && n === 'length' ? 'other' : text(t[n]) + Object.hasOwn(t, n)).join());
// changed later, read again
targets[2][names[0]] = [ 'list' ];
say(text(Math[names[0]]), Math.extra[0].length, Math.extra.length);
delete targets[4][names[1]]; delete Object.prototype[names[0]];
say(things.map(t => text(t[names[0]])).join(), things.map(t => text(t.deep)).join());
// a function put on one is called through another
const f = names[0] + '2';
Array.prototype[f] = function (n) { return this.length + n; };
Function.prototype[f] = function (n) { return typeof this + n; };
Number.prototype[f] = function (n) { 'use strict'; return this + n; };
for (const t of [ [ 1, 2 ], () => 1, 3, Array, Math.min ]) say(t[f](4), typeof t[f]);
for (const k of [ f, names[3] ]) say([ [ 1 ], Object, {} ].map(t => typeof t[k]).join());
// functions of the language under other names and with other values
const g = names[1] + '3';
Math[g] = Math.max; Object[g] = Math.min; String.prototype[g] = Array.prototype.join;
say(Math[g](1, 7), Object[g](1, 7), 'abc'[g]('-'), Math.deep3(4, 5), Object.deep3(4, 5));
for (const t of [ Math, Object ]) say(t[g](8, 9), t[g].name);
// and what is put there by assign and defineProperty with names from elsewhere
Object.assign(Array, JSON.parse('{ "late": 1, "from": 2 }'));
say(Array.late + 1, typeof Array.from, typeof Array[names[5]]);
for (const [ k, v ] of Object.entries({ isArray: () => 'mine', deep4: 4 })) Object.defineProperty(Array, k, { value: v, configurable: true, writable: true });
say(Array.isArray([]), Array.deep4, [ 'isArray', 'deep4' ].map(k => typeof Array[k]).join());

const want = [
  'extra given 4,given 4,given 4,given 8,given 4,given 4,given 4,given 4,given 2,given 0,given 4,given 4,given 4,given 4,given 4,given 4',
  'deep given 1,nothing,given 5,nothing,nothing,nothing,nothing,nothing,nothing,given 5,given 5,given 7,nothing,given 5,nothing,nothing',
  'max nothing,nothing,nothing,nothing,nothing,nothing,nothing,nothing,function,nothing,nothing,nothing,nothing,nothing,nothing,nothing',
  'length number,nothing,number,number,nothing,nothing,nothing,nothing,nothing,number,number,nothing,nothing,number,nothing,nothing',
  'call nothing,nothing,function,nothing,nothing,nothing,nothing,nothing,nothing,function,function,nothing,nothing,function,nothing,nothing',
  'from nothing,nothing,nothing,nothing,nothing,nothing,nothing,nothing,nothing,function,nothing,nothing,nothing,nothing,nothing,nothing',
  'extra given 0true,given 4false,given 2true,given 4false,given 4true,given 4false,given 6true,given 4false,given 8true',
  'deep given 5false,given 1true,nothingfalse,given 3true,nothingfalse,given 5true,given 5false,given 7true,nothingfalse',
  'max nothingfalse,nothingfalse,functiontrue,nothingfalse,nothingfalse,nothingfalse,nothingfalse,nothingfalse,nothingfalse',
  'length numbertrue,numbertrue,nothingfalse,numbertrue,nothingfalse,numbertrue,numbertrue,nothingfalse,other',
  'call functionfalse,nothingfalse,nothingfalse,functionfalse,nothingfalse,functiontrue,functionfalse,nothingfalse,nothingfalse',
  'from functiontrue,nothingfalse,nothingfalse,nothingfalse,nothingfalse,nothingfalse,nothingfalse,nothingfalse,nothingfalse',
  'object 4 1',
  'nothing,nothing,nothing,given 8,nothing,nothing,nothing,nothing,object,given 0,nothing,nothing,nothing,nothing,nothing,nothing given 1,nothing,given 5,nothing,nothing,nothing,nothing,nothing,nothing,given 5,given 5,given 7,nothing,given 5,nothing,nothing',
  '6 function',
  'function4 function',
  '7 function',
  'function4 function',
  'function4 function',
  'function,function,undefined',
  'number,number,undefined',
  '7 1 a-b-c 5 4',
  '9 max',
  '8 min',
  '2 number number',
  'mine 4 function,number'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
