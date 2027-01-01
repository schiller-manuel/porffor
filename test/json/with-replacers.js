const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
class Money { constructor(n, unit) { this.n = n; this.unit = unit; } toJSON(key) { return `${key}=${this.n}${this.unit}`; } }
class Plain { constructor(a, b) { this.a = a; this.b = b; } get sum() { return this.a + this.b; } }
class Holder { constructor() { this.inner = new Plain(1, 'two'); this.list = [ new Plain(3, null), 4n, undefined, () => 1 ]; this.when = new Date(0); } }
const big = (_, value) => typeof value === 'bigint' ? value.toString() + 'n' : value;
say(JSON.stringify({ code: 'too_big', limit: 5n, path: [ 'a', 0 ], inner: { deep: 7n } }, big, 2));
say(JSON.stringify(new Holder(), big));
say(JSON.stringify([ 1n, new Money(3, '$'), { m: new Money(4n, '€') } ], big));
const log = [];
const seen = function (key, value) { log.push(key + ':' + typeof value + ':' + (this === undefined ? 'none' : Array.isArray(this) ? 'list' + this.length : Object.keys(this).join('+'))); return value; };
say(JSON.stringify({ x: 1, y: [ true, null ], z: { w: 'text' } }, seen), log.join(' '));
// other things than it was given
const made = JSON.stringify({ one: 1, two: 2, c: 3 }, (k, v) => k === 'one' ? new Plain(8, { q: [ 9 ] }) : k === 'two' ? undefined : k === 'q' ? 'was ' + v.length : v);
say(made);
say(JSON.stringify({ a: 1 }, () => undefined), JSON.stringify({ a: 1 }, () => 5), JSON.stringify({ a: 1 }, k => k === '' ? { b: 1 } : k === 'b' ? [ k ] : k + '!'));
const grown = JSON.stringify({ n: 3 }, (k, v) => k === 'n' && v > 0 ? { n: v - 1, p: new Plain(v, v) } : v);
say(grown);
// changing what it is given
const objects = [ new Plain(1, 2), new Plain(3, 4) ];
say(JSON.stringify(objects, (k, v) => { if (v instanceof Plain) { v.a = 'set'; v.extra = [ k ]; } return v; }), objects[1].a, objects[0].extra.length, objects[0].sum);
const h = new Holder();
JSON.stringify(h, function (k, v) { if (k === 'inner') { this.inner = { late: 1 }; this.list = 'gone'; } return typeof v === 'bigint' ? 0 : v; });
say(h.inner.late, h.list, h.inner.a);
// names
say(JSON.stringify({ a: 1, b: { a: 2, c: 3 }, c: [ { a: 4, d: 5 } ], 7: 8 }, [ 'a', 'c', 7 ]), JSON.stringify(new Holder(), [ 'inner', 'b' ]), JSON.stringify([ new Plain(1, 2) ], [ 'b', 'sum', new String('a') ]));
say(JSON.stringify({ a: [ 1, { b: 2 } ] }, null, '--'), JSON.stringify({ a: 1 }, undefined, new Number(1)), JSON.stringify({ a: 1 }, 'text', 1), JSON.stringify({ a: 1 }, { a: 1 }));
class Bound { constructor(p) { this.p = p; } change(k, v) { return typeof v === 'number' ? v * this.p : v; } }
const b = new Bound(10);
say(JSON.stringify({ a: 1, b: [ 2, 3 ] }, b.change.bind(b)));
try { JSON.stringify({ a: 1 }, () => { throw new RangeError('from it'); }); } catch (e) { say(e.name, e.message); }
const round = { name: 'round' }; round.self = round;
try { JSON.stringify(round, (k, v) => v); } catch (e) { say(e.name); }
say(JSON.stringify(round, (k, v) => k === 'self' ? 'again' : v), JSON.stringify({ f: big, s: Symbol('x'), m: new Map([ [ 1, 2 ] ]), d: new Date(5) }, (k, v) => typeof v === 'function' ? 'fn' : typeof v === 'symbol' ? 'sym' : v instanceof Map ? [ ...v ] : v));
const chosen = [ null, big, [ 'a' ], (k, v) => k === 'b' ? { a: v } : v ];
for (const c of chosen) say(JSON.stringify({ a: 1, b: 2 }, c), JSON.stringify(new Plain('x', 'y'), c));
say(typeof JSON.stringify(undefined, (k, v) => v), JSON.stringify(undefined, () => 'v'), JSON.stringify(1n, big), JSON.stringify('t', (k, v) => v + v));

const want = [
  "{\n  \"code\": \"too_big\",\n  \"limit\": \"5n\",\n  \"path\": [\n    \"a\",\n    0\n  ],\n  \"inner\": {\n    \"deep\": \"7n\"\n  }\n}",
  '{"inner":{"a":1,"b":"two"},"list":[{"a":3,"b":null},"4n",null,null],"when":"1970-01-01T00:00:00.000Z"}',
  "[\"1n\",\"1=3$\",{\"m\":\"m=4€\"}]",
  '{"x":1,"y":[true,null],"z":{"w":"text"}} :object: x:number:x+y+z y:object:x+y+z 0:boolean:list2 1:object:list2 z:object:x+y+z w:string:w',
  '{"one":{"a":8,"b":{"q":"was 1"}},"c":3}',
  'undefined 5 {"b":["0!"]}',
  '{"n":{"n":{"n":{"n":0,"p":{"a":1,"b":1}},"p":{"a":2,"b":2}},"p":{"a":3,"b":3}}}',
  '[{"a":"set","b":2,"extra":["0"]},{"a":"set","b":4,"extra":["1"]}] set 1 set2',
  '1 gone undefined',
  '{"a":1,"c":[{"a":4}],"7":8} {"inner":{"b":"two"}} [{"b":2,"sum":3,"a":1}]',
  "{\n--\"a\": [\n----1,\n----{\n------\"b\": 2\n----}\n--]\n} {\n \"a\": 1\n} {\n \"a\": 1\n} {\"a\":1}",
  '{"a":10,"b":[20,30]}',
  'RangeError from it',
  'TypeError',
  '{"name":"round","self":"again"} {"f":"fn","s":"sym","m":[[1,2]],"d":"1970-01-01T00:00:00.005Z"}',
  '{"a":1,"b":2} {"a":"x","b":"y"}',
  '{"a":1,"b":2} {"a":"x","b":"y"}',
  '{"a":1} {"a":"x"}',
  '{"a":1,"b":{"a":2}} {"a":"x","b":{"a":"y"}}',
  'undefined "v" "1n" "tt"'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
