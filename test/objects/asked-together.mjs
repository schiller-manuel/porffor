// objects with and without a layout given to the same place
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const own = Object.prototype.hasOwnProperty, str = Object.prototype.toString;
const any = JSON.parse('{"a":1,"b":{"c":2},"list":[1,2]}');
const bag = {}; for (const k of [ 'x', 'y' ]) bag[k + Math.floor(1.5)] = k;
class P { constructor(x) { this.x = x; this.y = 2; } get z() { return 3; } m() {} }
const arr = [ 5, 6 ]; arr.extra = 1;
const list = [ { a: 1, b: 2 }, any, any.b, bag, new P(4), [ 1, 2, 3 ], any.list, arr, function f(a, b) {}, { b: 1, c: undefined, 5: 6 }, new Map([ [ 1, 2 ] ]), /x/g, new Date(0), 'abc', 5, true, Symbol('s') ];
const has = (o, k) => own.call(o, k), keys = o => Object.keys(o), values = o => Object.values(o), entries = o => Object.entries(o), names = o => Object.getOwnPropertyNames(o), tag = o => str.call(o), hasOwn = (o, k) => Object.hasOwn(o, k);
for (const o of list) {
  say(tag(o), keys(o).join(), values(o).length, entries(o).map(([ k, v ]) => k + '=' + typeof v).join(), names(o).filter(x => x !== 'arguments' && x !== 'caller').join());
  say([ 'a', 'b', 'c', 'x', 'x1', 'length', '0', 5, 'z', 'm', 'extra', 'size', 'lastIndex' ].map(k => +has(o, k) + '' + +hasOwn(o, k)).join(' '));
}
for (const o of [ null, undefined ]) for (const f of [ has, keys, values, entries, names, hasOwn ]) try { say(f(o, 'a')); } catch (e) { say(e.name); }
say(tag(null), tag(undefined));

const want = [
  '[object Object] a,b 2 a=number,b=number a,b',
  '11 11 00 00 00 00 00 00 00 00 00 00 00',
  '[object Object] a,b,list 3 a=number,b=object,list=object a,b,list',
  '11 11 00 00 00 00 00 00 00 00 00 00 00',
  '[object Object] c 1 c=number c',
  '00 00 11 00 00 00 00 00 00 00 00 00 00',
  '[object Object] x1,y1 2 x1=string,y1=string x1,y1',
  '00 00 00 00 11 00 00 00 00 00 00 00 00',
  '[object Object] x,y 2 x=number,y=number x,y',
  '00 00 00 11 00 00 00 00 00 00 00 00 00',
  '[object Array] 0,1,2 3 0=number,1=number,2=number 0,1,2,length',
  '00 00 00 00 00 11 11 00 00 00 00 00 00',
  '[object Array] 0,1 2 0=number,1=number 0,1,length',
  '00 00 00 00 00 11 11 00 00 00 00 00 00',
  '[object Array] 0,1,extra 3 0=number,1=number,extra=number 0,1,length,extra',
  '00 00 00 00 00 11 11 00 00 00 11 00 00',
  '[object Function]  0  length,name,prototype',
  '00 00 00 00 00 11 00 00 00 00 00 00 00',
  '[object Object] 5,b,c 3 5=number,b=number,c=undefined 5,b,c',
  '00 11 11 00 00 00 00 11 00 00 00 00 00',
  '[object Map]  0  ',
  '00 00 00 00 00 00 00 00 00 00 00 00 00',
  '[object RegExp]  0  lastIndex',
  '00 00 00 00 00 00 00 00 00 00 00 00 11',
  '[object Date]  0  ',
  '00 00 00 00 00 00 00 00 00 00 00 00 00',
  '[object String] 0,1,2 3 0=string,1=string,2=string 0,1,2,length',
  '00 00 00 00 00 11 11 00 00 00 00 00 00',
  '[object Number]  0  ',
  '00 00 00 00 00 00 00 00 00 00 00 00 00',
  '[object Boolean]  0  ',
  '00 00 00 00 00 00 00 00 00 00 00 00 00',
  '[object Symbol]  0  ',
  '00 00 00 00 00 00 00 00 00 00 00 00 00',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  '[object Null] [object Undefined]'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
