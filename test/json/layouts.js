// objects with a layout as JSON: the text is the same as in Node, whatever is in them
'use strict';

const check = (name, got, want) => {
  if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`);
};
const fails = (name, f, kind) => {
  let e = null;
  try { f(); } catch (x) { e = x; }
  if (!e || e.name !== kind) throw new Error(`${name}: got ${e}, want ${kind}`);
};
const runs = process.argv.length > 0 ? 1 : 0, yes = runs > 0, no = runs < 0; // only known at runtime

// kinds of values
const plain = { i: runs, d: runs / 4, big: runs * 1e21, tiny: runs * 1e-7, t: yes, f: no, s: 'a' + runs, n: null, u: undefined, fn() {}, sym: Symbol('x') };
check('plain', JSON.stringify(plain), '{"i":1,"d":0.25,"big":1e+21,"tiny":1e-7,"t":true,"f":false,"s":"a1","n":null}');
check('constant', JSON.stringify({ a: 1, b: [ 'x' ], c: { d: 'é', e: '漢' } }), '{"a":1,"b":["x"],"c":{"d":"é","e":"漢"}}');
const numbers = { nan: runs * NaN, inf: runs / 0, zero: runs * -0, min: -2147483648 * runs, max: 4294967295 * runs, neg: -runs, half: runs + 0.5, long: 9007199254740991 * runs };
check('numbers', JSON.stringify(numbers), '{"nan":null,"inf":null,"zero":0,"min":-2147483648,"max":4294967295,"neg":-1,"half":1.5,"long":9007199254740991}');
const either = x => ({ v: x > 0 ? 'text' + x : x < 0 ? x : x === 0 ? null : undefined, last: x });
check('mixed 1', JSON.stringify(either(runs)), '{"v":"text1","last":1}');
check('mixed 2', JSON.stringify(either(-runs)), '{"v":-1,"last":-1}');
check('mixed 3', JSON.stringify(either(runs - 1)), '{"v":null,"last":0}');
check('mixed 4', JSON.stringify(either(runs * NaN)), '{"last":null}');

// text
const texts = [ 'quote " and \\ back', 'line\nfeed\ttab\b\f\r', '\u0001\u001f\u007f', 'é ÿ', 'eight 88', 'exactly sixteen!', 'seventeen letters', '漢字 "x" \n', 'pair 😀 end', 'lone \ud83d end', 'low \ude00', '', '/' ];
const made = texts.map(x => ({ t: x + runs, u: x.slice(runs) }));
const wants = [
  '{"t":"quote \\" and \\\\ back1","u":"uote \\" and \\\\ back"}', '{"t":"line\\nfeed\\ttab\\b\\f\\r1","u":"ine\\nfeed\\ttab\\b\\f\\r"}', '{"t":"\\u0001\\u001f\u007f1","u":"\\u001f\u007f"}',
  '{"t":"é ÿ1","u":" ÿ"}', '{"t":"eight 881","u":"ight 88"}', '{"t":"exactly sixteen!1","u":"xactly sixteen!"}', '{"t":"seventeen letters1","u":"eventeen letters"}',
  '{"t":"漢字 \\"x\\" \\n1","u":"字 \\"x\\" \\n"}', '{"t":"pair 😀 end1","u":"air 😀 end"}', '{"t":"lone \\ud83d end1","u":"one \\ud83d end"}', '{"t":"low \\ude001","u":"ow \\ude00"}',
  '{"t":"1","u":""}', '{"t":"/1","u":""}'
];
made.forEach((x, i) => check('text ' + i, JSON.stringify(x), wants[i]));
check('texts', JSON.stringify(made), `[${wants.join()}]`);
for (let n = 0; n < 40; n++) for (const c of [ '"', '\n', 'é', '漢' ]) {
  const o = { s: 'x'.repeat(n) + c + 'y'.repeat(n * runs) };
  check('at ' + n, JSON.stringify(o), `{"s":"${'x'.repeat(n)}${c === '"' ? '\\"' : c === '\n' ? '\\n' : c}${'y'.repeat(n)}"}`);
}
check('keys', JSON.stringify({ 'a"b': runs, 'c\\d\n': runs, '漢': runs, é: runs, '': runs, 10: runs, 2: runs, '-1': runs }), '{"2":1,"10":1,"a\\"b":1,"c\\\\d\\n":1,"漢":1,"é":1,"":1,"-1":1}');
const large = { a: 'z'.repeat(5000 * runs), b: '"'.repeat(3000 * runs), c: '漢'.repeat(3000 * runs), d: 'end' };
check('large', JSON.stringify(large), `{"a":"${'z'.repeat(5000)}","b":"${'\\"'.repeat(3000)}","c":"${'漢'.repeat(3000)}","d":"end"}`);

// lists
check('numbers in a list', JSON.stringify({ l: [ runs, 2, 3 ], d: [ runs / 2, NaN, -0 ], e: [] }), '{"l":[1,2,3],"d":[0.5,null,0],"e":[]}');
check('list', JSON.stringify([ 'a' + runs, 'b"' ]), '["a1","b\\""]');
check('booleans', JSON.stringify([ yes, no, null ]), '[true,false,null]');
check('nothing in a list', JSON.stringify([ undefined, runs, () => 1, Symbol('y') ]), '[null,1,null,null]');
const holes = [ runs, , 3 ];
holes[5] = 6;
check('holes', JSON.stringify(holes), '[1,null,3,null,null,6]');
const mixed = [ { a: runs }, { b: 'x' + runs, c: null }, [ runs ], 'text', 5, null, undefined, { a: 2 } ];
check('different things', JSON.stringify(mixed), '[{"a":1},{"b":"x1","c":null},[1],"text",5,null,null,{"a":2}]');
const many = [];
for (let i = 0; i < 3000; i++) many.push({ id: i, name: 'n' + i, on: i % 2 === 0 });
const text = JSON.stringify(many);
check('many', text.length, 110281);
check('many, end', text.slice(-40), '},{"id":2999,"name":"n2999","on":false}]');
check('many lists', JSON.stringify(Array.from({ length: 1000 }, (_, i) => [ i, i / 2 ])).length, 10671);

// classes
class Shape {
  #secret = 1;
  kind = 'shape' + runs;
  constructor(x) { this.x = x; if (x > 1) this.more = [ x ]; }
  get area() { return this.#secret; }
  scale() { return this.x; }
}
class Round extends Shape { constructor(r) { super(r); this.r = r; } static of = 1; }
check('class', JSON.stringify(new Shape(runs)), '{"kind":"shape1","x":1}');
check('optional', JSON.stringify([ new Shape(runs), new Shape(2) ]), '[{"kind":"shape1","x":1},{"kind":"shape1","x":2,"more":[2]}]');
check('extended', JSON.stringify(new Round(runs)), '{"kind":"shape1","x":1,"r":1}');
const first = x => { const o = {}; if (x) o.a = runs; if (!x) o.b = 'b' + runs; return o; };
check('only optional', JSON.stringify([ first(yes), first(no) ]), '[{"a":1},{"b":"b1"}]');
check('only optional, spaced', JSON.stringify([ first(yes), first(no) ], null, 1), '[\n {\n  "a": 1\n },\n {\n  "b": "b1"\n }\n]');
class Bare { }
check('empty', JSON.stringify([ new Bare(), {}, { u: yes ? undefined : 1 } ]), '[{},{},{}]');
const gone = { a: runs, b: 2, c: 3 };
delete gone.b;
check('deleted', JSON.stringify(gone), '{"a":1,"c":3}');
gone.b = 5;
check('set again', JSON.stringify(gone), '{"a":1,"c":3,"b":5}');
check('hidden', JSON.stringify(Object.defineProperty({ a: runs }, 'h', { value: 1, enumerable: false })), '{"a":1}');
const extended = { a: runs, ...{ b: 'x' + runs }, a2: 2, [Symbol('s')]: 3 };
check('spread', JSON.stringify(extended), '{"a":1,"b":"x1","a2":2}');
class Reads { get v() { return runs; } }
check('getters', JSON.stringify([ new Reads(), { get w() { return 'w' + runs; } } ]), '[{},{"w":"w1"}]');

// what has its own idea of its text
class Money { constructor(x) { this.x = x; } toJSON(key) { return `${key}:${this.x}`; } }
check('toJSON', JSON.stringify({ m: new Money(runs), l: [ new Money(2), 1 ] }), '{"m":"m:1","l":["0:2",1]}');
check('toJSON of nothing', JSON.stringify({ a: { toJSON() { return undefined; }, x: runs }, b: runs, l: [ { toJSON() {} } ] }), '{"b":1,"l":[null]}');
check('toJSON of the prototype', JSON.stringify({ d: new Date(Date.UTC(2020, 1, 3) * runs) }), '{"d":"2020-02-03T00:00:00.000Z"}');
const inner = { toJSON() { return JSON.stringify({ x: runs, y: [ 'q"' ] }); } };
check('one in another', JSON.stringify({ before: 'b' + runs, inner, after: runs }), '{"before":"b1","inner":"{\\"x\\":1,\\"y\\":[\\"q\\\\\\"\\"]}","after":1}');
check('one in another, spaced', JSON.stringify({ before: 'b' + runs, inner, after: { z: runs } }, null, 2), '{\n  "before": "b1",\n  "inner": "{\\"x\\":1,\\"y\\":[\\"q\\\\\\"\\"]}",\n  "after": {\n    "z": 1\n  }\n}');
check('others', JSON.stringify({ map: new Map([ [ runs, 2 ] ]), set: new Set(), re: /x/g, err: new RangeError('no'), w: 'ü' + runs }), '{"map":{},"set":{},"re":{},"err":{},"w":"ü1"}');
const table = {};
for (let i = 0; i < 3; i++) table['k' + i * runs] = { v: i, l: [ i ] };
check('a table inside', JSON.stringify({ table, n: runs }, null, '\t'), '{\n\t"table": {\n\t\t"k0": {\n\t\t\t"v": 0,\n\t\t\t"l": [\n\t\t\t\t0\n\t\t\t]\n\t\t},\n\t\t"k1": {\n\t\t\t"v": 1,\n\t\t\t"l": [\n\t\t\t\t1\n\t\t\t]\n\t\t},\n\t\t"k2": {\n\t\t\t"v": 2,\n\t\t\t"l": [\n\t\t\t\t2\n\t\t\t]\n\t\t}\n\t},\n\t"n": 1\n}');
fails('a big integer', () => JSON.stringify({ a: BigInt(runs) }), 'TypeError');
fails('thrown', () => JSON.stringify({ a: runs, b: { toJSON() { throw new RangeError('stop'); } } }), 'RangeError');
check('after it', JSON.stringify({ a: runs }), '{"a":1}');
const shrinks = [ { toJSON() { shrinks.length = 2; return 'gone'; } }, { x: runs }, { x: 2 } ];
check('shorter meanwhile', JSON.stringify(shrinks), '["gone",{"x":1},null]');

// spaces
const nested = { a: runs, b: [ 1, { c: 'x' + runs } ], e: [], o: {}, z: null };
const spaced = s => `{\n${s}"a": 1,\n${s}"b": [\n${s}${s}1,\n${s}${s}{\n${s}${s}${s}"c": "x1"\n${s}${s}}\n${s}],\n${s}"e": [],\n${s}"o": {},\n${s}"z": null\n}`;
check('two spaces', JSON.stringify(nested, null, 2), spaced('  '));
check('a number', JSON.stringify(nested, null, 3.9 * runs), spaced('   '));
check('at most ten', JSON.stringify(nested, null, 20 * runs), spaced(' '.repeat(10)));
check('text', JSON.stringify(nested, undefined, '--' + runs), spaced('--1'));
check('long text', JSON.stringify(nested, undefined, '0123456789abc'), spaced('0123456789'));
check('wide text', JSON.stringify(nested, undefined, '漢é' + runs), spaced('漢é1'));
check('odd text', JSON.stringify(nested, undefined, '\u0002' + runs), spaced('\u00021'));
for (const s of [ 0, -5, '', null, undefined, true ]) check('no space ' + s, JSON.stringify(nested, null, s), '{"a":1,"b":[1,{"c":"x1"}],"e":[],"o":{},"z":null}');

// circles and depth
const self = { a: runs, me: null };
check('not yet', JSON.stringify(self), '{"a":1,"me":null}');
self.me = self;
fails('circle', () => JSON.stringify(self), 'TypeError');
self.me = { a: 2, me: { a: 3, me: null } };
check('no more', JSON.stringify(self), '{"a":1,"me":{"a":2,"me":{"a":3,"me":null}}}');
let chain = null;
for (let i = 0; i < 500; i++) chain = { v: i, next: chain };
check('chain', JSON.stringify(chain).length, 8394);
let end = chain;
while (end.next) end = end.next;
end.next = chain.next;
fails('long circle', () => JSON.stringify(chain), 'TypeError');
const shared = { s: runs }, twice = { a: shared, b: [ shared, shared ] };
check('twice', JSON.stringify(twice), '{"a":{"s":1},"b":[{"s":1},{"s":1}]}');
const tree = (d, v) => ({ v, kids: d ? [ tree(d - 1, v * 2), tree(d - 1, v * 2 + 1) ] : [] });
check('tree', JSON.stringify(tree(2, runs)), '{"v":1,"kids":[{"v":2,"kids":[{"v":4,"kids":[]},{"v":5,"kids":[]}]},{"v":3,"kids":[{"v":6,"kids":[]},{"v":7,"kids":[]}]}]}');

// no object
check('a function', JSON.stringify(yes ? () => 1 : { a: 1 }), undefined);
check('maybe an object', [ { a: runs }, null, undefined, 'x', 5 ].map(x => String(JSON.stringify(x))).join(), '{"a":1},null,undefined,"x",5');
const call = JSON.stringify, stringify = x => call(x);
check('by another name', stringify({ a: runs, b: 'c' + runs }), '{"a":1,"b":"c1"}');
check('through call', JSON.stringify.call(null, { a: runs, b: 'c' + runs }), '{"a":1,"b":"c1"}');
check('in a callback', [ { a: runs }, { a: 2 } ].map(x => JSON.stringify(x)).join(), '{"a":1},{"a":2}');
