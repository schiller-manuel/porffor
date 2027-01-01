// accessors reached by names only known at runtime
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const keys = JSON.parse('["both","a","twice","none","static","set only","later","0","flags","size"]');
let calls = 0;
class Point {
  constructor(a, b) { this.a = a; this.b = b; }
  get both() { calls++; return this.a + this.b; }
  set both(v) { this.a = v; this.b = { was: this.b }; }
  get twice() { return [ this.a, this.a ]; }
  set ['set only'](v) { this.only = v; }
  static get static() { return this.name; }
}
class Deep extends Point { constructor() { super(1, 'x'); this.c = 3; } get a2() { return this.twice.length; } }
const show = x => x === undefined ? 'undefined' : typeof x === 'object' ? JSON.stringify(x) : typeof x === 'function' ? 'function' : typeof x + ' ' + String(x);
const p = new Point(1, 2.5), d = new Deep();
for (const k of keys) say(k, '|', show(p[k]), '|', show(d[k]), '|', show(Point[k]), '|', show(Deep[k]));
say(calls);
// writing
for (const k of keys.slice(0, 7)) {
  const q = new Point('q', 'r'), e = new Deep();
  let threw = '';
  try { (function () { 'use strict'; q[k] = 7; e[k] = 'seven'; }()); } catch (x) { threw = x.name; }
  say(k, threw, show(q), show(e), q.only, e.only);
}
// in place
p[keys[0]] += 5; say(show(p));
const o = { get x() { return this.y * 2; }, set x(v) { this.y = v; }, y: 4 };
for (const k in o) { o[k] = o[k] + 1; say(k, o[k], o.y); }
// through objects made with it as prototype, and moved later
const child = Object.create(o); child[keys[1]] = 'own'; child['x'.slice(0)] = 50;
say(show(child), child.x, Object.keys(child).join(), o.y);
const other = { z: 1 }; Object.setPrototypeOf(other, p);
for (const k of keys.slice(0, 3)) say(show(other[k]));
// put there later, on known names and unknown ones
Object.defineProperty(p, keys[6], { get() { return 'late ' + this.a; }, configurable: true, enumerable: true });
Object.defineProperty(Point.prototype, 'none', { get() { return [ 'none', this === p ]; }, configurable: true });
for (const k of keys) say(k, show(p[k]), show(d[k]));
let sum = 0; for (const k in p) { const v = p[k]; sum += typeof v === 'number' ? v : 100; } say(sum);
// getters giving objects of a class, changed through what comes out
class Box { constructor(v) { this.v = v; } }
const holder = { inner: new Box(1), get box() { return this.inner; } };
const got = holder['bo' + keys[1].replace('a', 'x')]; got.v = 'changed'; say(holder.inner.v, got === holder.inner);
// setters keeping what they get
const kept = { list: [], set add(v) { this.list.push(v); }, get last() { return this.list[this.list.length - 1]; } };
for (const k of JSON.parse('["add","add"]')) kept[k] = new Box(k); kept.list[0].v = 9;
say(show(kept.list), show(kept[JSON.parse('"last"')]));
// of the language's own
for (const x of [ /a/gi, new Map([ [ 1, 2 ] ]), new Uint8Array(3) ]) for (const k of [ 'flags', 'size', 'length', 'source' ]) { const v = x[k + '']; say(k, show(v)); }
const rx = /b/y; for (const k of keys.slice(8)) say(show(rx[k]));
// has, own, and going through
for (const k of keys.slice(0, 3)) say(k in p, k in d, Object.hasOwn(p, k), Object.hasOwn(Point.prototype, k), p.hasOwnProperty(k));
delete p[keys[6]]; say(show(p[keys[6]]), keys[6] in p);
// throwing ones
const bad = { get no() { throw new RangeError('no'); }, set no(v) { throw new TypeError('no ' + v); } };
for (const k of JSON.parse('["no"]')) { try { bad[k]; } catch (e) { say(e.name); } try { bad[k] = 1; } catch (e) { say(e.name, e.message); } }

const want = [
  'both | number 3.5 | string 1x | undefined | undefined',
  'a | number 1 | number 1 | undefined | undefined',
  'twice | [1,1] | [1,1] | undefined | undefined',
  'none | undefined | undefined | undefined | undefined',
  'static | undefined | undefined | string Point | string Deep',
  'set only | undefined | undefined | undefined | undefined',
  'later | undefined | undefined | undefined | undefined',
  '0 | undefined | undefined | undefined | undefined',
  'flags | undefined | undefined | undefined | undefined',
  'size | undefined | undefined | undefined | undefined',
  '2',
  'both  {"a":7,"b":{"was":"r"}} {"a":"seven","b":{"was":"x"},"c":3} undefined undefined',
  'a  {"a":7,"b":"r"} {"a":"seven","b":"x","c":3} undefined undefined',
  'twice TypeError {"a":"q","b":"r"} {"a":1,"b":"x","c":3} undefined undefined',
  'none  {"a":"q","b":"r","none":7} {"a":1,"b":"x","c":3,"none":"seven"} undefined undefined',
  'static  {"a":"q","b":"r","static":7} {"a":1,"b":"x","c":3,"static":"seven"} undefined undefined',
  'set only  {"a":"q","b":"r","only":7} {"a":1,"b":"x","c":3,"only":"seven"} 7 seven',
  'later  {"a":"q","b":"r","later":7} {"a":1,"b":"x","c":3,"later":"seven"} undefined undefined',
  '{"a":8.5,"b":{"was":2.5}}',
  'x 18 9',
  'y 10 10',
  '{"a":"own","y":50} 100 a,y 10',
  'string 8.5[object Object]',
  'number 8.5',
  '[8.5,8.5]',
  'both string 8.5[object Object] string 1x',
  'a number 8.5 number 1',
  'twice [8.5,8.5] [1,1]',
  'none ["none",true] ["none",false]',
  'static undefined undefined',
  'set only undefined undefined',
  'later string late 8.5 undefined',
  '0 undefined undefined',
  'flags undefined undefined',
  'size undefined undefined',
  '208.5',
  'changed true',
  '[{"v":9},{"v":"add"}] {"v":"add"}',
  'flags string gi',
  'size undefined',
  'length undefined',
  'source string a',
  'flags undefined',
  'size number 1',
  'length undefined',
  'source undefined',
  'flags undefined',
  'size undefined',
  'length number 3',
  'source undefined',
  'string y',
  'undefined',
  'true true false true false',
  'true true true false true',
  'true true false true false',
  'undefined false',
  'RangeError',
  'TypeError no 1'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
