// what Array.isArray lets through, and what is left when it says no
const check = (got, want, what) => {
  if (got !== want) throw new Error(`${what}: got ${got}, want ${want}`);
};
const tools = { isArray: Array.isArray, some: x => tools.isArray(x) && x.length > 0 };
class List extends Array { constructor(...a) { super(...a); this.tag = 'list'; } }
class Deep extends List { first() { return this[0]; } }
class Own { constructor(l) { return l ? [ l ] : undefined; } }
class Made extends Own { constructor(l) { super(l); this.mark = 'made'; } }
const dict = { none: 0 };
for (let i = 0; i < 9; i++) dict['k' + i] = i;
const values = [
  [ 1, 2 ], { a: 1, length: 9 }, new List(3, 4, 5), new Deep(6, 7), new Made('m'), new Made(), dict, Object.create([ 1 ]), new Proxy([ 8 ], {}), new Proxy({ x: 1 }, {}),
  'text', 5, null, undefined, () => {}, new Map([ [ 1, 2 ] ]), Object.setPrototypeOf({ b: 2 }, Array.prototype), new Uint8Array(2), /x/
];
const show = f => values.map(x => { const r = f(x); return typeof r === 'object' && r ? Object.keys(r).join('+') : String(typeof r === 'function' ? 'f' : r); }).join('|');
check(show(x => Array.isArray(x) ? 'array ' + x.length + (x.tag ?? x.mark ?? '') : 'no ' + typeof x + (x?.a ?? x?.b ?? x?.mark ?? '')),
  'array 2|no object1|array 3list|array 2list|array 1made|no objectmade|no object|no object|array 1|no object|no string|no number|no object|no undefined|no function|no object|no object2|no object|no object', 'asked directly');
check(show(x => tools.isArray(x) ? x.reduce((n, y) => { n[y] = null; return n; }, {}) : x),
  '1+2|a+length|3+4+5|6+7|m|mark|none+k0+k1+k2+k3+k4+k5+k6+k7+k8||8|x|text|5|null|undefined|f||b|0+1|', 'kept in an object');
check(show(x => tools.some(x) ? x.concat([ 0 ]).length : -1), '3|-1|4|3|2|-1|-1|-1|2|-1|-1|-1|-1|-1|-1|-1|-1|-1|-1', 'asked by a function');
check(show(x => !tools.isArray(x) && x ? Object.keys(x).length : 'skip'), 'skip|2|skip|skip|skip|1|10|0|skip|1|4|0|skip|skip|0|0|1|2|0', 'what is left');
check(values.filter(Array.isArray).length, 5, 'given as a function');

// found by a name known at run time
const names = [ 'k1', 'toString', 'missing' ], find = n => { const v = dict[n]; return tools.isArray(v) ? v.map(x => x + 1).join() : String(typeof v); };
dict[names[2] + 1] = [ 4, 5 ]; dict[names[2] + 2] = new List(7, 8);
check([ ...names, 'missing1', 'missing2' ].map(find).join(), 'number,function,undefined,5,6,8,9', 'in a dictionary');
const holder = {};
holder['li' + 'st'] = values[2]; holder['obj' + names.length] = values[1];
let seen = '';
for (const k in holder) { const v = holder[k]; seen += `${k} ${Array.isArray(v)} ${Array.isArray(v) ? v.push(1) : v.length};`; }
check(seen, 'list true 4;obj3 false 9;', 'in an object');

// asked about something that changes what it is asked for
const both = process.argv.length > 90 ? { length: 1 } : [ { deep: 1 } ];
if (Array.isArray(both)) { both[0].deep++; both.extra = 'x'; } else both.length = 7;
check(both[0].deep + both.extra + both.length, '2x1', 'one of the two');
console.log('fine');
