// asking objects nobody knows for their own properties
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const late = process.argv.length > 100, out = [];
class A { constructor() { this.x = 1; } get y() { return 2; } static s() {} }
class Own { hasOwnProperty(k) { return 'mine ' + String(k); } }
const symbol = Symbol('s'), other = Symbol.for('other');
const many = {};
for (let k = 0; k < 40; k++) many['k' + k] = k;
delete many.k3;
const holes = [ 1, , 3 ];
holes.extra = undefined;
const list = [
  JSON.parse('{"a":1,"b":{"c":null},"7":7,"":0,"length":3}'), many, Object.create({ inherited: 1 }, { own: { value: 1 }, hidden: { value: 2, enumerable: false } }), Object.create(null, { a: { value: 1 } }),
  holes, JSON.parse('[1,2,3]'), new Uint8Array(3), 'text', Object('text'), 5, true, function f(a) {}, (a, b) => a, A, new A(), new Own(), new Map([ [ 'a', 1 ] ]), /a/g, new Error('m'), new Date(0), Symbol.iterator,
  { [symbol]: undefined, a: undefined }, { get a() { throw new Error('read'); } }, Object.freeze({ a: 1 }), { __proto__: { a: 1 } }, new Proxy({ a: 1 }, {}), new Proxy({}, { getOwnPropertyDescriptor(t, k) { return k === 'a' ? { value: 1, configurable: true } : undefined; } }),
  { hasOwnProperty: 5 }, { hasOwnProperty: k => 'given ' + String(k) }, { get hasOwnProperty() { return () => 'read'; } }, null, undefined, late ? { a: 1 } : { b: 1 }
];
const keys = [ 'a', 'x', 'y', 's', 'b', 'k3', 'k4', 'length', 'name', 'prototype', 'own', 'hidden', 'inherited', 'extra', 'lastIndex', 'message', 'hasOwnProperty', '', '0', '1', '2', '7', '-0', '01', 0, 1, 1.5, -1, 7, NaN, null, undefined, true, symbol, other, Symbol.iterator, [ 'a' ], [], { toString: () => 'a' }, 'proto' + (late ? '' : 'type'), 4294967295, 2n ];
const shown = f => { try { const r = f(); return r === true ? '1' : r === false ? '0' : `(${String(r)})`; } catch (e) { return e.constructor === TypeError ? 'T' : 'E'; } };
const has = Object.prototype.hasOwnProperty;
for (const o of list) {
  let a = '', b = '', c = '', d = '';
  for (const k of keys) {
    a += shown(() => o.hasOwnProperty(k));
    b += shown(() => has.call(o, k));
    c += shown(() => Object.hasOwn(o, k));
    d += shown(() => Object.prototype.hasOwnProperty.call(o, k) ? true : false);
  }
  out.push(a === b && b === c && c === d ? a : [ a, b, c, d ].join(' '));
}
// the key is made into one only once, and also when there's nothing to ask
let made = 0;
const key = { toString() { made++; return 'a'; } };
for (const o of [ list[0], many, null, 5 ]) out.push(shown(() => has.call(o, key)) + made);
// nothing asks for the answer
const none = o => { o.hasOwnProperty('a'); has.call(o, 'a'); Object.hasOwn(o, 'a'); return 'done'; };
out.push(shown(() => none(list[0])), shown(() => none(list[late ? 0 : 30])));
// in conditions and loops
let n = 0;
for (const o of list) if (o != null && typeof o === 'object') for (const k of keys) if (has.call(o, k) && !(k in o) || Object.hasOwn(o, k) !== has.call(o, k)) n++;
out.push(n);
// one of the program's own instead
const kept = Object.prototype.hasOwnProperty;
const count = (o, k) => { let n = 0; for (let i = 0; i < 3; i++) if (o.hasOwnProperty(k)) n++; return n; };
out.push(count(list[0], 'a'), count(list[0], 'z'));
Object.prototype.hasOwnProperty = function (k) { return k === 'z'; };
out.push(count(list[0], 'a'), count(list[0], 'z'), has.call(list[0], 'a'));
Object.prototype.hasOwnProperty = kept;
out.push(count(list[0], 'a'), count(list[0], 'z'));
for (const x of out) say(x);

const want = [
  '100010010000000001000100000010000000111000',
  '000000100000000000000000000000000000000000',
  '000000000011000000000000000000000000000000',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT 100000000000000000000000000000000000101000 100000000000000000000000000000000000101000 100000000000000000000000000000000000101000',
  '000000010000010000101000100000000000000001',
  '000000010000000000111000110000000000000001',
  '000000000000000000111000110000000000000001',
  '000000010000000000111000110000000000000001',
  '000000010000000000111000110000000000000001',
  '000000000000000000000000000000000000000000',
  '000000000000000000000000000000000000000000',
  '000000011100000000000000000000000000000100',
  '000000011000000000000000000000000000000000',
  '000100011100000000000000000000000000000100',
  '010000000000000000000000000000000000000000',
  '(mine a)(mine x)(mine y)(mine s)(mine b)(mine k3)(mine k4)(mine length)(mine name)(mine prototype)(mine own)(mine hidden)(mine inherited)(mine extra)(mine lastIndex)(mine message)(mine hasOwnProperty)(mine )(mine 0)(mine 1)(mine 2)(mine 7)(mine -0)(mine 01)(mine 0)(mine 1)(mine 1.5)(mine -1)(mine 7)(mine NaN)(mine null)(mine undefined)(mine true)(mine Symbol(s))(mine Symbol(other))(mine Symbol(Symbol.iterator))(mine a)(mine )(mine a)(mine prototype)(mine 4294967295)(mine 2) 000000000000000000000000000000000000000000 000000000000000000000000000000000000000000 000000000000000000000000000000000000000000',
  '000000000000000000000000000000000000000000',
  '000000000000001000000000000000000000000000',
  '000000000000000100000000000000000000000000',
  '000000000000000000000000000000000000000000',
  '000000000000000000000000000000000000000000',
  '100000000000000000000000000000000100101000',
  '100000000000000000000000000000000000101000',
  '100000000000000000000000000000000000101000',
  '000000000000000000000000000000000000000000',
  '100000000000000000000000000000000000101000',
  '100000000000000000000000000000000000101000',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT 000000000000000010000000000000000000000000 000000000000000010000000000000000000000000 000000000000000010000000000000000000000000',
  '(given a)(given x)(given y)(given s)(given b)(given k3)(given k4)(given length)(given name)(given prototype)(given own)(given hidden)(given inherited)(given extra)(given lastIndex)(given message)(given hasOwnProperty)(given )(given 0)(given 1)(given 2)(given 7)(given -0)(given 01)(given 0)(given 1)(given 1.5)(given -1)(given 7)(given NaN)(given null)(given undefined)(given true)(given Symbol(s))(given Symbol(other))(given Symbol(Symbol.iterator))(given a)(given )(given a)(given prototype)(given 4294967295)(given 2) 000000000000000010000000000000000000000000 000000000000000010000000000000000000000000 000000000000000010000000000000000000000000',
  '(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read)(read) 000000000000000010000000000000000000000000 000000000000000010000000000000000000000000 000000000000000010000000000000000000000000',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  '000010000000000000000000000000000000000000',
  '11',
  '02',
  'T3',
  '04',
  '(done)',
  'T',
  '3',
  '3',
  '0',
  '0',
  '3',
  'true',
  '3',
  '0'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
