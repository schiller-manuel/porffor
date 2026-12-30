// objects read and asked by names only known at runtime
const outside = process.argv[5] ?? '', names = l => l.concat(outside).split(','), said = [], say = (...a) => { said.push(a.join(' ')); };
const all = names('a,b,c,m,get,1,20,-1,x,length,,toString,constructor,hasOwnProperty,__proto__');
const kind = v => v === null ? 'null' : typeof v === 'function' ? v.name || 'f' : typeof v === 'object' ? 'object' : String(v);
const got = f => { try { return kind(f()); } catch (e) { return e.constructor.name; } };
// + when it has the property itself, - when it is inherited. One function for each object, else they'd all be alike
const row = (what, read, own, has) => say(what, all.map(k => kind(read(k)) + (own(k) ? '+' : has(k) ? '-' : '')).join(' '));

const plain = { a: 1, b: 'two', c: null }, numbered = { 1: 'x', 20: 'y', c: undefined }, nested = { a: { b: 1 }, x: { m: [ 1 ] } }, empty = {}, list = [ 5, , 7 ];
class A { constructor(a) { this.a = a; } m() { return this.a; } static s() {} }
class B extends A { constructor(a) { super(a); this.b = a; } x() { return 2; } }
class C { constructor(a) { this.a = a; } m() { return this.a; } }
class G extends C { constructor(a) { super(a); this.b = a; } get get() { return 'got ' + this.a; } }
const a = new A(1), b = new B(2), g = new G(3);
row('plain', k => plain[k], k => plain.hasOwnProperty(k), k => k in plain);
row('numbered', k => numbered[k], k => Object.hasOwn(numbered, k), k => k in numbered);
row('nested', k => nested[k], k => nested.hasOwnProperty(k), k => k in nested);
row('inside', k => nested.x[k], k => nested.x.hasOwnProperty(k), k => k in nested.x);
row('empty', k => empty[k], k => empty.hasOwnProperty(k), k => k in empty);
row('A', k => a[k], k => a.hasOwnProperty(k), k => k in a);
row('B', k => b[k], k => Object.prototype.hasOwnProperty.call(b, k), k => k in b);
row('getter', k => g[k], k => g.hasOwnProperty(k), k => k in g);
row('prototype', k => C.prototype[k], k => C.prototype.hasOwnProperty(k), k => k in C.prototype);
row('list', k => list[k], k => list.hasOwnProperty(k), k => k in list);
const live = { a: 1, m() { return this.a; }, get get() { return this.a + 1; }, set x(v) { this.a = v; } }, ice = Object.freeze({ a: 1, b: 2 });
row('accessors', k => live[k], k => live.hasOwnProperty(k), k => k in live);
row('frozen', k => ice[k], k => ice.hasOwnProperty(k), k => k in ice);
// made at runtime
const make = i => ({ a: i, x: 'x' + i, b: i > 1 ? { a: i } : null }), read = (o, k) => o[k], own = (o, k) => o.hasOwnProperty(k), has = (o, k) => k in o;
for (let i = 0; i < 3; i++) { const o = make(i); row('made', k => read(o, k), k => own(o, k), k => has(o, k)); }
// two kinds at one place
const either = k => k.length > 1 ? plain : b;
row('either', k => either(k)[k], k => Object.hasOwn(either(k), k), k => k in either(k));

// classes made several times
const mixin = (Base, tag) => class extends Base { constructor() { super(); this[tag + 'x'] = tag; this.a = tag; } m() { return tag; } get get() { return 'got ' + tag; } };
class Root { constructor() { this.b = 0; } x() { return 1; } }
const plainer = (Base, tag) => class extends Base { constructor() { super(); this.a = tag; } m() { return tag; } };
class Low { constructor() { this.b = 0; } x() { return 1; } }
const Four = plainer(Low, 1), four = new Four(), five = new (plainer(Four, 2))();
row('plain mixin', k => four[k], k => four.hasOwnProperty(k), k => k in four);
row('plain mixins', k => five[k], k => five.hasOwnProperty(k), k => k in five);
const One = mixin(Root, 'p'), one = new One(), two = new (mixin(One, 'q'))(), three = new (mixin(Root, ''))();
row('mixin', k => one[k], k => one.hasOwnProperty(k), k => k in one);
row('mixins', k => two[k], k => two.hasOwnProperty(k), k => k in two);
row('no tag', k => three[k], k => three.hasOwnProperty(k), k => k in three);
const local = v => { class Local { constructor() { this.a = v; } m() { return v; } } return new Local(); };
for (const o of [ local(1), local('two') ]) row('local', k => o[k], k => o.hasOwnProperty(k), k => k in o);

// changed between the questions
const moved = { a: 1 }, ask = () => row('moved', k => moved[k], k => moved.hasOwnProperty(k), k => k in moved);
ask(); Object.setPrototypeOf(moved, { b: 'inherited' }); ask();
class Late { constructor() { this.a = 1; } }
const late = new Late(), asked = () => row('late', k => late[k], k => late.hasOwnProperty(k), k => k in late);
asked(); Late.prototype.m = function m2() {}; asked(); Late.prototype.c = 'late'; asked();
const w = { a: 1, b: undefined, c: null }, written = () => row('written', k => w[k], k => w.hasOwnProperty(k), k => k in w);
written(); w.a = 'x'; w.b = 5; written();
const v = { a: 1, b: undefined, c: null }, byName = () => row('by name', k => v[k], k => v.hasOwnProperty(k), k => k in v);
byName(); for (const k of names('a,b')) v[k] = 'k'; byName(); for (const k of names('a,x')) v[k] = k; byName();
for (let i = 0; i < 2; i++) {
  const o = { a: i, x: i }, p = { a: i, b: 3 };
  for (let j = 0; j < 2; j++) { say('deleted', all.map(k => `${o.hasOwnProperty(k)} ${k in p}`).join(' ')); if (outside === '') { delete o.x; delete p.a; } }
}

// only read, below several objects of one kind or below one whose fields nobody names when they change
const closed = v => class { constructor() { this.x = v; } m() { return v; } }, kinds = [];
for (let i = 0; i < 3; i++) kinds.push(closed(i + outside));
for (const K of kinds) { const o = new K(); say('kinds', all.map(k => kind(o[k])).join(' '), all.map(k => { const m = o[k]; return k === 'm' ? m() : ''; }).join('')); }
const above = { a: 2, b: 5 };
function Below() { this.x = 1; }
Below.prototype = above;
const below = new Below();
say('below', all.map(k => kind(below[k])).join(' '));
if (outside === '') above.b = said.length;
say('below', all.map(k => kind(below[k])).join(' '));

// texts put together or cut out anew, and one that grows after it was used
for (let round = 0; round < 3; round++) for (const k of all.slice(0, 7)) { const t = (k + '!').slice(0, -1), r = 'zz' + k; say(plain[t], t in plain, plain.hasOwnProperty(t), numbered[r.slice(2)], r in plain, plain[r], kind(a[t]), t in b); }
let key = 'a'.concat(outside);
for (let i = 0; i < 4; i++) { say(key, key in plain, plain[key], plain.hasOwnProperty(key)); key += 'b'; say(key, key in plain, plain[key], plain.hasOwnProperty(key)); }

// keys that are no texts
const sym = Symbol('q'), odd = [ sym, Symbol.iterator, 1, 20, -0, 1.5, NaN, 1n, 20n, null, undefined, true, [ 'b' ], { toString() { return 'a'; } }, { toString() { return 20n; } }, { [Symbol.toPrimitive]() { return sym; } } ];
const marked = { [sym]: 1, a: 2, null: 3, true: 4, NaN: 5, 0: 6, '1.5': 7 }, byNumber = new (class { constructor() { this[1] = 'x'; this.a = 2; } })();
const other = { a: 1, b: 'two', c: null }, digits = { 1: 'x', 20: 'y', c: undefined };
for (const k of odd) say(marked[k], k in marked, Object.hasOwn(marked, k), digits[k], k in digits, other[k], k in other, got(() => byNumber[k]), k in byNumber, typeof list[k] === 'function' || list[k]);
say(got(() => odd[0] in 'text'), got(() => names('a')[0] in 5), got(() => names('a')[0] in undefined), new B(1)[names('m')[0]] === A.prototype.m, plain[names('toString')[0]].call([]));

// put where everything inherits it
const small = { c: 4 }, everywhere = () => row('small', k => small[k], k => small.hasOwnProperty(k), k => k in small);
everywhere(); Object.prototype.b = 'everywhere'; everywhere(); say(all.map(k => kind(empty[k]) + (k in empty)).join(' ')); delete Object.prototype.b; everywhere();

const want = [
  'plain 1+ two+ null+ undefined undefined undefined undefined undefined undefined undefined undefined toString- Object- hasOwnProperty- object-',
  'numbered undefined undefined undefined+ undefined undefined x+ y+ undefined undefined undefined undefined toString- Object- hasOwnProperty- object-',
  'nested object+ undefined undefined undefined undefined undefined undefined undefined object+ undefined undefined toString- Object- hasOwnProperty- object-',
  'inside undefined undefined undefined object+ undefined undefined undefined undefined undefined undefined undefined toString- Object- hasOwnProperty- object-',
  'empty undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined toString- Object- hasOwnProperty- object-',
  'A 1+ undefined undefined m- undefined undefined undefined undefined undefined undefined undefined toString- A- hasOwnProperty- object-',
  'B 2+ 2+ undefined m- undefined undefined undefined undefined x- undefined undefined toString- B- hasOwnProperty- object-',
  'getter 3+ 3+ undefined m- got 3- undefined undefined undefined undefined undefined undefined toString- G- hasOwnProperty- object-',
  'prototype undefined undefined undefined m+ undefined undefined undefined undefined undefined undefined undefined toString- C+ hasOwnProperty- object-',
  'list undefined undefined undefined undefined undefined undefined undefined undefined undefined 3+ undefined toString- Array- hasOwnProperty- object-',
  'accessors 1+ undefined undefined m+ 2+ undefined undefined undefined undefined+ undefined undefined toString- Object- hasOwnProperty- object-',
  'frozen 1+ 2+ undefined undefined undefined undefined undefined undefined undefined undefined undefined toString- Object- hasOwnProperty- object-',
  'made 0+ null+ undefined undefined undefined undefined undefined undefined x0+ undefined undefined toString- Object- hasOwnProperty- object-',
  'made 1+ null+ undefined undefined undefined undefined undefined undefined x1+ undefined undefined toString- Object- hasOwnProperty- object-',
  'made 2+ object+ undefined undefined undefined undefined undefined undefined x2+ undefined undefined toString- Object- hasOwnProperty- object-',
  'either 2+ 2+ undefined m- undefined undefined undefined undefined x- undefined undefined toString- Object- hasOwnProperty- object-',
  'plain mixin 1+ 0+ undefined m- undefined undefined undefined undefined x- undefined undefined toString- f- hasOwnProperty- object-',
  'plain mixins 2+ 0+ undefined m- undefined undefined undefined undefined x- undefined undefined toString- f- hasOwnProperty- object-',
  'mixin p+ 0+ undefined m- got p- undefined undefined undefined x- undefined undefined toString- f- hasOwnProperty- object-',
  'mixins q+ 0+ undefined m- got q- undefined undefined undefined x- undefined undefined toString- f- hasOwnProperty- object-',
  'no tag + 0+ undefined m- got - undefined undefined undefined + undefined undefined toString- f- hasOwnProperty- object-',
  'local 1+ undefined undefined m- undefined undefined undefined undefined undefined undefined undefined toString- Local- hasOwnProperty- object-',
  'local two+ undefined undefined m- undefined undefined undefined undefined undefined undefined undefined toString- Local- hasOwnProperty- object-',
  'moved 1+ undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined toString- Object- hasOwnProperty- object-',
  'moved 1+ inherited- undefined undefined undefined undefined undefined undefined undefined undefined undefined toString- Object- hasOwnProperty- object-',
  'late 1+ undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined toString- Late- hasOwnProperty- object-',
  'late 1+ undefined undefined m2- undefined undefined undefined undefined undefined undefined undefined toString- Late- hasOwnProperty- object-',
  'late 1+ undefined late- m2- undefined undefined undefined undefined undefined undefined undefined toString- Late- hasOwnProperty- object-',
  'written 1+ undefined+ null+ undefined undefined undefined undefined undefined undefined undefined undefined toString- Object- hasOwnProperty- object-',
  'written x+ 5+ null+ undefined undefined undefined undefined undefined undefined undefined undefined toString- Object- hasOwnProperty- object-',
  'by name 1+ undefined+ null+ undefined undefined undefined undefined undefined undefined undefined undefined toString- Object- hasOwnProperty- object-',
  'by name k+ k+ null+ undefined undefined undefined undefined undefined undefined undefined undefined toString- Object- hasOwnProperty- object-',
  'by name a+ k+ null+ undefined undefined undefined undefined undefined x+ undefined undefined toString- Object- hasOwnProperty- object-',
  'deleted true true false true false false false false false false false false false false false false true false false false false false false true false true false true false true',
  'deleted true false false true false false false false false false false false false false false false false false false false false false false true false true false true false true',
  'deleted true true false true false false false false false false false false false false false false true false false false false false false true false true false true false true',
  'deleted true false false true false false false false false false false false false false false false false false false false false false false true false true false true false true',
  'kinds undefined undefined undefined m undefined undefined undefined undefined 0 undefined undefined toString f hasOwnProperty object 0',
  'kinds undefined undefined undefined m undefined undefined undefined undefined 1 undefined undefined toString f hasOwnProperty object 1',
  'kinds undefined undefined undefined m undefined undefined undefined undefined 2 undefined undefined toString f hasOwnProperty object 2',
  'below 2 5 undefined undefined undefined undefined undefined undefined 1 undefined undefined toString Object hasOwnProperty object',
  'below 2 41 undefined undefined undefined undefined undefined undefined 1 undefined undefined toString Object hasOwnProperty object',
  '1 true true  false  1 true',
  'two true true  false  undefined true',
  ' true true  false  undefined false',
  ' false false  false  m true',
  ' false false  false  undefined false',
  ' false false x false  undefined false',
  ' false false y false  undefined false',
  '1 true true  false  1 true',
  'two true true  false  undefined true',
  ' true true  false  undefined false',
  ' false false  false  m true',
  ' false false  false  undefined false',
  ' false false x false  undefined false',
  ' false false y false  undefined false',
  '1 true true  false  1 true',
  'two true true  false  undefined true',
  ' true true  false  undefined false',
  ' false false  false  m true',
  ' false false  false  undefined false',
  ' false false x false  undefined false',
  ' false false y false  undefined false',
  'a true 1 true',
  'ab false  false',
  'ab false  false',
  'abb false  false',
  'abb false  false',
  'abbb false  false',
  'abbb false  false',
  'abbbb false  false',
  '1 true true  false  false undefined false ',
  ' false false  false  false undefined false true',
  ' false false x true  false x true ',
  ' false false y true  false undefined false ',
  '6 true true  false  false undefined false 5',
  '7 true true  false  false undefined false ',
  '5 true true  false  false undefined false ',
  ' false false x true  false x true ',
  ' false false y true  false undefined false ',
  '3 true true  false  false undefined false ',
  ' false false  false  false undefined false ',
  '4 true true  false  false undefined false ',
  ' false false  false two true undefined false ',
  '2 true true  false 1 true 2 true ',
  ' false false y true  false undefined false ',
  '1 true true  false  false undefined false ',
  'TypeError TypeError TypeError true [object Array]',
  'small undefined undefined 4+ undefined undefined undefined undefined undefined undefined undefined undefined toString- Object- hasOwnProperty- object-',
  'small undefined everywhere- 4+ undefined undefined undefined undefined undefined undefined undefined undefined toString- Object- hasOwnProperty- object-',
  'undefinedfalse everywheretrue undefinedfalse undefinedfalse undefinedfalse undefinedfalse undefinedfalse undefinedfalse undefinedfalse undefinedfalse undefinedfalse toStringtrue Objecttrue hasOwnPropertytrue objecttrue',
  'small undefined undefined 4+ undefined undefined undefined undefined undefined undefined undefined undefined toString- Object- hasOwnProperty- object-'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
