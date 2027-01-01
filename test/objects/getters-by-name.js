// accessors with names only known at runtime, reached by such names
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const keys = JSON.parse('["one","two","three","0"]'), more = JSON.parse('["two","none","own"]');
const show = x => x === undefined ? 'undefined' : typeof x === 'object' ? JSON.stringify(x) : typeof x + ' ' + String(x);
const o = { own: 1 };
for (const k of keys) Object.defineProperty(o, k, { get() { return [ k, this.own ]; }, set(v) { this.own = v; }, enumerable: k !== 'three', configurable: true });
for (const k of keys) say(show(o[k]), o[k][0].length);
for (const k of more) { o[k] = k + '!'; say(k, show(o[k]), show(o.own)); }
const child = Object.create(o, { own: { value: 'child', writable: true } });
for (const k of keys) say(show(child[k]));
child[keys[1]] = { deep: 1 }; say(child.own.deep, child[keys[0]][1].deep, show(o.own));
say(Object.keys(o).join(), Object.entries(o).map(x => show(x[1])).join(' '), show({ ...o }));
class K { constructor() { this.v = 1; } }
for (const k of keys.slice(0, 2)) Object.defineProperty(K.prototype, k, { get() { return this; }, configurable: true });
const x = new K(); say(x[keys[0]] === x, x[keys[1]].v, x[more[1]]);
x[keys[0]].v = 'through'; say(x.v);
try { (function () { 'use strict'; x[keys[0]] = 1; }()); } catch (e) { say(e.name); }
const to = Object.assign({}, o); say(show(to));
for (const k in o) say(k, show(o[k]));

const want = [
  '["one",1] 3',
  '["two",1] 3',
  '["three",1] 5',
  '["0",1] 1',
  'two ["two","two!"] string two!',
  'none string none! string two!',
  'own string own! string own!',
  '["one","child"]',
  '["two","child"]',
  '["three","child"]',
  '["0","child"]',
  '1 1 string own!',
  '0,own,one,two,none ["0","own!"] string own! ["one","own!"] ["two","own!"] string none! {"0":["0","own!"],"own":"own!","one":["one","own!"],"two":["two","own!"],"none":"none!"}',
  'true 1 undefined',
  'through',
  'TypeError',
  '{"0":["0","own!"],"own":"own!","one":["one","own!"],"two":["two","own!"],"none":"none!"}',
  '0 ["0","own!"]',
  'own string own!',
  'one ["one","own!"]',
  'two ["two","own!"]',
  'none string none!'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
