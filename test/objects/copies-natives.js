// copies of functions of the language, of objects of the runtime and of texts: only what the program gave them is in there
const check = (got, want, what) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};
const some = process.argv.length > 90 ? 9 : 5, keys = o => Object.keys(o).join();

const sizes = [ String, Number, { a: 1 }, undefined, class { static kept = 3; }, Math, JSON ].map(s => Object.keys(Object.assign({ z: 0 }, s)).length);
check(sizes, [ 1, 1, 2, 1, 2, 1, 1 ], 'nothing to copy');
Boolean.extra = 'x';
Boolean[Symbol('q')] = 3;
const q = { ...Boolean, c: 1 };
check([ keys(q), Object.getOwnPropertySymbols(q).length, q.extra + q.c ], [ 'extra,c', 1, 'x1' ], 'a name and a symbol');
class Keeps { set extra(v) { this.got = v; } }
const into = Object.assign(new Keeps(), Boolean);
check([ into.got, keys(into) ], [ 'x', 'got' ], 'into a setter');

// a getter is run with what has it
let calls = 0;
const lazily = on => {
  Object.defineProperty(on, 'lazy', { enumerable: true, configurable: true, get() { calls++; return [ 1, this === on ]; } });
  const r = Object.assign({ first: 1 }, on);
  check([ keys(r), r.lazy, calls ], [ 'first,lazy', [ 1, true ], 1 ], 'a getter');
  on.other = { x: 1 };
  const later = { ...on };
  later.other.x++;
  check([ on.other.x, Object.values(on).length, Object.entries(on).map(e => e[0]).join() ], [ 2, 2, 'lazy,other' ], 'the same object is in both');
};
lazily(Date);

// under a name known at run time
const name = 'k' + some;
RegExp[name] = { deep: 1 };
const t = { ...RegExp }, { ...rest } = RegExp;
check([ name in t, t[name].deep, rest[name].deep, keys(t) ], [ true, 1, 1, 'k5' ], 'an unknown name');
RegExp.other = { deep: 2 };
const u = { ...RegExp };
check([ u.other.deep, u[name].deep, Object.values(RegExp).length ], [ 2, 1, 2 ], 'beside a known one');
Array.value = { get: 1 };
let threw = false;
try { Object.defineProperties({}, Array); } catch (e) { threw = e instanceof TypeError; }
delete Array.value;
check([ threw, keys(Object.defineProperties({}, Array)) ], [ true, '' ], 'taken as descriptors');

// one of the methods of what is there
const names = [ 'toString', 'a', 'none', 'valueOf', 'constructor' ], dict = { a: { b: 1 } };
for (let i = 0; i < 12; i++) dict['x' + i] = { own: i };
const found = (o, k) => { const x = Object.assign({ own: 1 }, o[k]); return `${keys(x)} ${x.own}`; };
check([ ...names, 'x' + some ].map(n => found(dict, n)), [ 'own 1', 'own,b 1', 'own 1', 'own 1', 'own 1', 'own 5' ], 'found by name');
Object.prototype.valueOf.mark = { deep: 7 };
Object.prototype.toString['q' + some] = { deep: 8 };
const marked = (o, k) => { const x = { ...o[k] }; return `${x.mark?.deep} ${x['q' + some]?.deep}`; };
check(names.map(n => marked(dict, n)), [ 'undefined 8', 'undefined undefined', 'undefined undefined', '7 undefined', 'undefined undefined' ], 'found by name with more');
check(names.map(n => Object.entries(dict[n] ?? {}).map(([ k, v ]) => k + (v.deep ?? v)).join()), [ 'q5' + '8', 'b1', '', 'mark7', '' ], 'their entries');

// objects of the runtime
const lists = [ new Map([ [ 'a', 1 ] ]), new Set([ 1, 2 ]), [ 1, 2 ].values(), 'ab'.matchAll(/b/g), Promise.resolve(4), Object.keys.bind(null, { q: 1 }), { own: 1 } ];
check(lists.map((x, at) => { const c = Object.assign({ at }, x), d = { ...x, z: at }; return `${keys(c)}/${keys(d)}`; }).join(' '), 'at/z at/z at/z at/z at/z at/z at,own/own,z', 'without properties');
const m = new Map(), s = new Set([ 5 ]), f = parseInt.bind(null, '12'), p = Promise.resolve(1), it = [ 3 ].entries();
const extra = x => { const c = { first: 0, ...x }; return `${keys(c)} ${c.extra?.deep}`; };
check([ m, s, f, p ].map(extra), Array(4).fill('first undefined'), 'nothing given to them');
m.extra = { deep: 1 };
s['ex' + 'tra'] = { deep: 2 };
Object.defineProperty(f, 'extra', { value: { deep: 3 }, enumerable: true });
p.extra = { deep: 4 };
it['ex' + 'tra'.slice(some - 5)] = { deep: 5 };
check([ m, s, f, p, it ].map(extra), [ 1, 2, 3, 4, 5 ].map(n => 'first,extra ' + n), 'something given to them');
class Kept extends Map { constructor(x) { super(x); this.extra = { deep: 6 }; } }
check([ new Kept([ [ 1, 2 ] ]), new Date(0), new Uint8Array([ 7, 8 ]), new String('xy') ].map(extra), [ 'first,extra 6', 'first undefined', '0,1,first undefined', '0,1,first undefined' ], 'others');

// texts give their characters, numbers and the rest nothing
const mixed = x => { const c = Object.assign({ n: 1 }, x), { ...d } = x; return `${keys(c)}=${Object.values(c).join('')} ${keys({ ...x })} ${keys(d)}`; };
check([ 'ab', '', 5, true, { a: 'b' }, [ 'c' ], some > 5 ? 'x' : 'wxyz' ].map(mixed), [ '0,1,n=ab1 0,1 0,1', 'n=1  ', 'n=1  ', 'n=1  ', 'n,a=1b a a', '0,n=c1 0 0', '0,1,2,3,n=wxyz1 0,1,2,3 0,1,2,3' ], 'texts');
console.log('fine');
