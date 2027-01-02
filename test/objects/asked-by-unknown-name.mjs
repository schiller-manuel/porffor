// a table asked with a name from outside
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const name = process.argv[2] ?? 'one';
class Point { constructor(x, y) { this.x = x; this.y = y; } get sum() { return this.x + this.y; } }
const table = { one: (p, q) => p.a + (q ?? 1), two: p => p.b, three(p) { return this === undefined ? 'none' : p.a * 2; } };
const names = [ 'one', 'two', 'three', name, 'toString', 'hasOwnProperty', 'isPrototypeOf', 'propertyIsEnumerable', 'valueOf', 'constructor', 'toLocaleString', '__defineGetter__', '__defineSetter__', '__lookupGetter__', '__lookupSetter__', 'nothing', '__proto__' ];
const show = v => typeof v === 'object' && v ? v instanceof Point ? `point ${v.x} ${v.y} ${v.sum}` : 'a' in v ? `props ${v.a} ${v.b}` : Object.keys(v).join() : String(v);
const run = f => { try { return show(f()); } catch (e) { return e instanceof TypeError ? 'TypeError' : 'other ' + e; } };
let total = 0;
for (let k = 0; k < 3; k++) for (const n of names) {
  const props = { a: k, b: 'b' + k }, f = table[n];
  const r = run(() => f(props, undefined)), s = run(() => table[n](props)), t = run(() => f.call(props, new Point(k, 2))), u = run(() => f({ a: 7, b: 8, c: k }, k));
  total += props.a;
  say(n, '|', r, '|', s, '|', t, '|', u);
}
say(total);
for (const n of [ 'constructor', 'one', name ]) { const o = { a: 5, b: 6 }; const r = table[n](o); if (typeof r === 'object') { r.a = 10; say(n, o.a, r === o); } else say(n, r); }
const o = { a: 1, b: 2 }, same = Object(o), p = new Point(3, 4), q = new Object(p);
same.a = 9; q.x = 10; say(o.a, p.x, same === o, q === p, q.sum, typeof Object(name), Object(null) instanceof Object, Object(name.length).valueOf());

const want = [
  'one | 1 | 1 | NaN | 7',
  'two | b0 | b0 | undefined | 8',
  'three | none | 0 | NaN | none',
  'one | 1 | 1 | NaN | 7',
  'toString | [object Undefined] | [object Object] | [object Object] | [object Undefined]',
  'hasOwnProperty | TypeError | false | false | TypeError',
  'isPrototypeOf | TypeError | false | false | TypeError',
  'propertyIsEnumerable | TypeError | false | false | TypeError',
  'valueOf | TypeError | one,two,three | props 0 b0 | TypeError',
  'constructor | props 0 b0 | props 0 b0 | point 0 2 2 | props 7 8',
  'toLocaleString | TypeError | [object Object] | [object Object] | TypeError',
  '__defineGetter__ | TypeError | TypeError | TypeError | TypeError',
  '__defineSetter__ | TypeError | TypeError | TypeError | TypeError',
  '__lookupGetter__ | TypeError | undefined | undefined | TypeError',
  '__lookupSetter__ | TypeError | undefined | undefined | TypeError',
  'nothing | TypeError | TypeError | TypeError | TypeError',
  '__proto__ | TypeError | TypeError | TypeError | TypeError',
  'one | 2 | 2 | NaN | 8',
  'two | b1 | b1 | undefined | 8',
  'three | none | 2 | NaN | none',
  'one | 2 | 2 | NaN | 8',
  'toString | [object Undefined] | [object Object] | [object Object] | [object Undefined]',
  'hasOwnProperty | TypeError | false | false | TypeError',
  'isPrototypeOf | TypeError | false | false | TypeError',
  'propertyIsEnumerable | TypeError | false | false | TypeError',
  'valueOf | TypeError | one,two,three | props 1 b1 | TypeError',
  'constructor | props 1 b1 | props 1 b1 | point 1 2 3 | props 7 8',
  'toLocaleString | TypeError | [object Object] | [object Object] | TypeError',
  '__defineGetter__ | TypeError | TypeError | TypeError | TypeError',
  '__defineSetter__ | TypeError | TypeError | TypeError | TypeError',
  '__lookupGetter__ | TypeError | undefined | undefined | TypeError',
  '__lookupSetter__ | TypeError | undefined | undefined | TypeError',
  'nothing | TypeError | TypeError | TypeError | TypeError',
  '__proto__ | TypeError | TypeError | TypeError | TypeError',
  'one | 3 | 3 | NaN | 9',
  'two | b2 | b2 | undefined | 8',
  'three | none | 4 | NaN | none',
  'one | 3 | 3 | NaN | 9',
  'toString | [object Undefined] | [object Object] | [object Object] | [object Undefined]',
  'hasOwnProperty | TypeError | false | false | TypeError',
  'isPrototypeOf | TypeError | false | false | TypeError',
  'propertyIsEnumerable | TypeError | false | false | TypeError',
  'valueOf | TypeError | one,two,three | props 2 b2 | TypeError',
  'constructor | props 2 b2 | props 2 b2 | point 2 2 4 | props 7 8',
  'toLocaleString | TypeError | [object Object] | [object Object] | TypeError',
  '__defineGetter__ | TypeError | TypeError | TypeError | TypeError',
  '__defineSetter__ | TypeError | TypeError | TypeError | TypeError',
  '__lookupGetter__ | TypeError | undefined | undefined | TypeError',
  '__lookupSetter__ | TypeError | undefined | undefined | TypeError',
  'nothing | TypeError | TypeError | TypeError | TypeError',
  '__proto__ | TypeError | TypeError | TypeError | TypeError',
  '51',
  'constructor 10 true',
  'one 6',
  'one 6',
  '9 10 true true 14 object true 3'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
