// what a replacer is called with, and what it gives
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const late = process.argv.length === 2, pick = (a, b) => late ? a : b;
const out = [], put = (...x) => out.push(x.map(String).join(' '));
class Schema { constructor(n) { this.n = n; this.run = x => x; } get double() { return this.n * 2; } toJSON(key) { return { schema: this.n, key }; } }
const big = (_, v) => typeof v === 'bigint' ? v.toString() : v;
put(JSON.stringify({ a: 1n, list: [ 2n, { deep: 3n } ], text: 't' }, big, 2));
put(JSON.stringify([ 1n, 5, null, undefined, () => 1, Symbol('s') ], big));
put(JSON.stringify(10n, big), JSON.stringify('x', big), JSON.stringify(undefined, big), JSON.stringify(() => 1, big));
// objects that only the replacer gives
const wrap = (k, v) => v instanceof Schema ? { wrapped: v.double, again: [ v.n, new Date(0) ] } : v instanceof Map ? [ ...v ] : v instanceof Set ? { set: [ ...v ] } : v;
put(JSON.stringify({ s: new Schema(1), m: new Map([ [ 'k', { v: 1 } ] ]), z: new Set([ 1, 2 ]) }, wrap));
const plain = { s: { n: 4 }, m: new Map([ [ 'k', [ new Set('ab') ] ] ]) };
put(JSON.stringify(plain, wrap));
// holders as this
const seen = [];
put(JSON.stringify({ a: { b: [ 1, { c: 2 } ] } }, function (k, v) { seen.push(k + ':' + (Array.isArray(this) ? 'list' : Object.keys(this).join('+'))); return v; }), seen.join(' '));
put(JSON.stringify({ a: 1, b: { a: 2, c: 3 } }, function (k, v) { return k === 'a' ? this.c ?? 'none' : v; }));
// changes what it goes over
put(JSON.stringify({ a: { x: 1 }, b: { x: 2 } }, function (k, v) { if (k === 'a') this.b = 'changed'; return v; }));
put(JSON.stringify({ a: { x: 1, y: 2, z: 3 } }, (k, v) => { if (k === 'x' || k === 'y') return undefined; return typeof v === 'number' ? v + 0.5 : v; }));
// toJSON first
put(JSON.stringify({ s: new Schema(3), d: new Date(0) }, (k, v) => k === 'key' ? v + '!' : v));
put(JSON.stringify({ d: new Date(0) }, function (k, v) { return k === 'd' ? typeof v + (this[k] instanceof Date) : v; }));
// under names only known at run time
const data = { [pick('id', 'x')]: 5n, list: [] };
for (const k of [ 'p', 'q' ]) data.list.push({ [k]: BigInt(k.charCodeAt(0)), k });
put(JSON.stringify(data, big));
const lookup = {}; for (const w of [ 'a', 'toString', 'constructor' ]) lookup[w] = w.length;
put(JSON.stringify(lookup, (k, v) => typeof v === 'number' && k !== 'n' ? { n: v } : v));
// lists of names
put(JSON.stringify({ a: 1, b: { a: 2, c: 3 }, 5: 6 }, [ 'b', 'a', 5 ]), JSON.stringify({ a: 1, b: 2 }, [ pick('b', 'a') ]), JSON.stringify([ { a: 1, b: 2 } ], [ 'b' ], '-'));
// gives nothing at all
put(JSON.stringify({ a: 1 }, () => undefined), JSON.stringify({ a: 1 }, (k, v) => k ? undefined : v), JSON.stringify([ 1, 2 ], (k, v) => k === '0' ? undefined : v));
// functions with a toJSON of their own
const f = () => 1; f.toJSON = () => 'a function';
put(JSON.stringify({ f, g: [ f ] }), JSON.stringify(f), JSON.stringify({ f }, (k, v) => typeof v === 'string' ? v.toUpperCase() : v));
// that throw
for (const r of [ () => { throw new RangeError('no'); }, (k, v) => k === 'b' ? 1n : v ]) try { put(JSON.stringify({ b: 1 }, r)); } catch (e) { put(e.name); }
// indents
for (const n of [ 1, '  ', 20, 'abcdefghijklmn', 0, '' ]) put(JSON.stringify({ a: [ 1n, {} ], b: [] }, big, n).length);
say(out.join('\n'));

const want = [
  "{\n  \"a\": \"1\",\n  \"list\": [\n    \"2\",\n    {\n      \"deep\": \"3\"\n    }\n  ],\n  \"text\": \"t\"\n}\n[\"1\",5,null,null,null,null]\n\"10\" \"x\" undefined undefined\n{\"s\":{\"schema\":1,\"key\":\"s\"},\"m\":[[\"k\",{\"v\":1}]],\"z\":{\"set\":[1,2]}}\n{\"s\":{\"n\":4},\"m\":[[\"k\",[{\"set\":[\"a\",\"b\"]}]]]}\n{\"a\":{\"b\":[1,{\"c\":2}]}} : a:a b:b 0:list 1:list c:c\n{\"a\":\"none\",\"b\":{\"a\":3,\"c\":3}}\n{\"a\":{\"x\":1},\"b\":\"changed\"}\n{\"a\":{\"z\":3.5}}\n{\"s\":{\"schema\":3,\"key\":\"s!\"},\"d\":\"1970-01-01T00:00:00.000Z\"}\n{\"d\":\"stringtrue\"}\n{\"id\":\"5\",\"list\":[{\"p\":\"112\",\"k\":\"p\"},{\"q\":\"113\",\"k\":\"q\"}]}\n{\"a\":{\"n\":1},\"toString\":{\"n\":8},\"constructor\":{\"n\":11}}\n{\"b\":{\"a\":2},\"a\":1,\"5\":6} {\"b\":2} [\n-{\n--\"b\": 2\n-}\n]\nundefined {} [null,2]\n{\"f\":\"a function\",\"g\":[\"a function\"]} \"a function\" {\"f\":\"A FUNCTION\"}\nRangeError\nTypeError\n36\n43\n99\n99\n21\n21"
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
