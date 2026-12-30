// what descriptors tell, with keys only known at runtime, accessors and later changes
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const list = JSON.parse('["a","b","both","name","0","length","none","prototype","twice"]');
const show = d => d === undefined ? 'nothing' : [ 'value' in d ? 'value ' + (typeof d.value === 'function' ? 'f' : typeof d.value === 'object' ? 'o' : String(d.value)) : '', d.get ? 'get ' + d.get.name : '', d.set ? 'set ' + d.set.name : '', d.writable, d.enumerable, d.configurable ].join(' ');
class Point { constructor(a, b) { this.a = a; this.b = b; } get both() { return this.a + this.b; } set both(v) { this.a = v; } get twice() { return 2 * this.a; } static name2 = 5; static get kind() { return 'point'; } }
const p = new Point(1, 2.5), o = { a: 'text', get both() { return this.a; }, name: null }, f = function named(x, y) {}, l = [ 7, { deep: 1 } ];
for (const k of list) say(k, show(Object.getOwnPropertyDescriptor(p, k)), '|', show(Object.getOwnPropertyDescriptor(Point.prototype, k)), '|', show(Object.getOwnPropertyDescriptor(o, k)), '|', show(Object.getOwnPropertyDescriptor(f, k)), '|', show(Object.getOwnPropertyDescriptor(l, k)), '|', show(Object.getOwnPropertyDescriptor(Point, k)));
// copies like bundlers make
const copyProps = (to, from, except) => { for (const key of Object.getOwnPropertyNames(from)) if (!Object.prototype.hasOwnProperty.call(to, key) && key !== except) { const desc = Object.getOwnPropertyDescriptor(from, key); Object.defineProperty(to, key, { get: () => from[key], enumerable: !desc || desc.enumerable }); } return to; };
const made = copyProps({}, { x: 1, get y() { return p.a; }, z: () => 3 }, 'none');
say(made.x, made.y, made.z(), Object.keys(made).join());
p.both = 10; say(made.y, p.both);
// moving accessors to another class
class Plain { constructor() { this.a = 5; this.b = 6; } }
for (const k of [ 'both', 'twice' ]) Object.defineProperty(Plain.prototype, k, Object.getOwnPropertyDescriptor(Point.prototype, k));
const q = new Plain(); say(q.both, q.twice); q.both = 8; say(q.a, q.twice, Object.keys(q).join());
class Third {} Object.defineProperties(Third.prototype, Object.getOwnPropertyDescriptors(Point.prototype));
const t = new Third(); t.a = 3; t.b = 4; say(t.both, t.twice, t.constructor === Point); t.both = 1; say(t.a);
const statics = Object.getOwnPropertyDescriptors(Point); say(Object.keys(statics).join(), show(statics.name2), show(statics.kind));
const all = Object.getOwnPropertyDescriptors({ m: 1, [Symbol.for('s')]: 2, get n() { return 3; } }); say(Object.keys(all).join(), all[Symbol.for('s')].value, all.n.get());
// changed through what comes out
const d = Object.getOwnPropertyDescriptor(o, 'a'); d.value = 'other'; say(o.a, d.value); d.enumerable = false; Object.defineProperty(o, 'a', d); say(o.a, Object.keys(o).join());
const g = Object.getOwnPropertyDescriptor(Point.prototype, list[2]).get; say(g.call({ a: 'x', b: 'y' }), g.call(p));
// added later, by names only known then
o[list[1]] = 'late'; Object.defineProperty(o, list[8], { get() { return 'got'; }, configurable: true });
for (const k of [ 'b', 'twice' ]) say(show(Object.getOwnPropertyDescriptor(o, k)), show(Reflect.getOwnPropertyDescriptor(o, k)));
say(show(Object.getOwnPropertyDescriptor('abc', 'length')), show(Object.getOwnPropertyDescriptor('abc', list[4])), show(Object.getOwnPropertyDescriptor(5, 'a')));
for (const x of [ null, undefined ]) try { Object.getOwnPropertyDescriptor(x, 'a'); } catch (e) { say(e.name); }
const frozen = Object.freeze({ a: 1, b: { c: 2 } }); say(show(Object.getOwnPropertyDescriptor(frozen, 'a')), Object.getOwnPropertyDescriptor(frozen, list[1]).value.c);
Object.setPrototypeOf(frozen.b, p); say(show(Object.getOwnPropertyDescriptor(frozen.b, 'a')), frozen.b.a);

const want = [
  'a value 1   true true true | nothing | value text   true true true | nothing | nothing | nothing',
  'b value 2.5   true true true | nothing | nothing | nothing | nothing | nothing',
  'both nothing |  get get both set set both  false true |  get get both   true true | nothing | nothing | nothing',
  'name nothing | nothing | value o   true true true | value named   false false true | nothing | value Point   false false true',
  '0 nothing | nothing | nothing | nothing | value 7   true true true | nothing',
  'length nothing | nothing | nothing | value 2   false false true | value 2   true false false | value 2   false false true',
  'none nothing | nothing | nothing | nothing | nothing | nothing',
  'prototype nothing | nothing | nothing | value o   true false false | nothing | value o   false false false',
  'twice nothing |  get get twice   false true | nothing | nothing | nothing | nothing',
  '1 1 3 x,y,z',
  '10 12.5',
  '11 10',
  '8 16 a,b',
  '7 6 true',
  '1',
  'length,name,prototype,kind,name2 value 5   true true true  get get kind   false true',
  'm,n 2 3',
  'text other',
  'other both,name',
  'xy 12.5',
  'value late   true true true value late   true true true',
  ' get get   false true  get get   false true',
  'value 3   false false false value a   false true false nothing',
  'TypeError',
  'TypeError',
  'value 1   false true false 2',
  'nothing 10'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
