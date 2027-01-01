// built-in functions kept in properties do what they do anywhere else. some make what they are called on
const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};
const hidden = JSON.parse('{}');
const attempt = f => {
  try {
    return f();
  } catch (e) {
    return e.name;
  }
};

const shared = {
  isArray: Array.isArray, isInteger: Number.isInteger, keys: Object.keys, assign: Object.assign, parse: JSON.parse, max: Math.max, code: String.fromCharCode,
  from: Array.from, of: Array.of, resolve: Promise.resolve, bytes: Uint8Array.from
};
class Tools {
  static from = Array.from;
  static of = Array.of;
  static resolve = Promise.resolve;
  static isArray = Array.isArray;
  constructor(n) { this.given = n; }
}
class Later extends Promise {
  static make = Promise.resolve;
}
const nested = { deep: { isArray: Array.isArray } };
hidden.shared = { isArray: Array.isArray, from: Array.from };

const tests = {
  direct: x => Array.isArray(x), property: x => shared.isArray(x), static: x => Tools.isArray(x), nested: x => nested.deep.isArray(x), unknown: x => hidden.shared.isArray(x),
  condition: x => { if (shared.isArray(x)) return true; return false; }, negated: x => !(!Array.isArray(x)), optional: x => shared?.isArray?.(x), computed: x => shared['is' + 'Array'](x),
  both: x => Array.isArray(x) && shared.isArray(x), callback: x => [ x ].every(Array.isArray), loop: x => { let n = 0; for (let i = 0; i < 3; i++) n += Array.isArray(x); return n === 3 ? true : n === 0 ? false : n; }
};
const revoked = Proxy.revocable([], {});
revoked.revoke();
class List extends Array {}
const handler = { get() { throw new Error('asked'); }, getPrototypeOf() { throw new Error('asked'); } };
const values = [
  [ [], true ], [ [ 1, 2 ], true ], [ new Array(5), true ], [ new List(3), true ], [ 'text'.split(''), true ], [ /a(b)/.exec('ab'), true ], [ Object.entries({ a: 1 }), true ], [ JSON.parse('[1]'), true ],
  [ Array.prototype, true ], [ new Proxy([], handler), true ], [ new Proxy(new Proxy([ 1 ], {}), handler), true ], [ Object.setPrototypeOf([], null), true ],
  [ revoked.proxy, 'TypeError' ], [ new Proxy({}, handler), false ], [ new Proxy(() => {}, {}), false ], [ Object.create(Array.prototype), false ], [ Object.prototype, false ], [ List.prototype, false ],
  [ { length: 0 }, false ], [ {}, false ], [ new Uint8Array(2), false ], [ new Float64Array(2), false ], [ new Map(), false ], [ new Date(0), false ], [ () => {}, false ], [ Array, false ],
  [ 'text', false ], [ '\u1234', false ], [ '', false ], [ 0, false ], [ -0, false ], [ 1.5, false ], [ NaN, false ], [ 5n, false ], [ Symbol(), false ], [ true, false ], [ false, false ], [ null, false ], [ undefined, false ]
];
for (let round = 0; round < 2; round++) for (const name in tests) values.forEach(([ x, want ], n) => check(`${name} of value ${n}`, attempt(() => tests[name](x)), want));
check('without a value', Array.isArray() || shared.isArray(), false);
check('with more values', shared.isArray([], 1, 2), true);

// what stays on both sides of the question
const sides = x => Array.isArray(x) ? x.length : typeof x === 'string' ? x.length * 10 : x?.length ?? -1;
check('sides', [ [ 1, 2, 3 ], 'abcd', { length: 7 }, null, 5, new List(2) ].map(sides).join(), '3,40,7,-1,-1,2');

hidden.five = 5;
check('integer', shared.isInteger(hidden.five) && !shared.isInteger('5') && !shared.isInteger(5.5), true);
check('keys', shared.keys(hidden.shared).join(), 'isArray,from');
check('assign', shared.assign({ a: 1 }, { b: hidden.five }).b, 5);
check('parse', shared.parse('{"a":[1]}').a[0], 1);
check('max', shared.max(1, hidden.five, 3), 5);
check('code', shared.code(65, 66), 'AB');

// those that look at what they are called on
const kind = r => `${Array.isArray(r)} ${r.constructor.name} ${r.length} ${r.given}`;
check('from of an object', kind(shared.from('ab')), 'true Array 2 undefined');
check('of of an object', kind(shared.of(1, 2)), 'true Array 2 undefined');
check('from of a class', kind(Tools.from([ 1, 2 ])), 'false Tools 2 undefined');
check('of of a class', kind(Tools.of(1, 2)), 'false Tools 2 2');
check('unknown from', kind(hidden.shared.from('ab')), 'true Array 2 undefined');
check('resolve of an object', attempt(() => shared.resolve(1)), 'TypeError');
check('resolve of a class', attempt(() => Tools.resolve(1)), 'TypeError');
check('resolve of a promise class', Later.make(1) instanceof Later, true);
check('bytes of an object', attempt(() => shared.bytes([ 1 ])), 'TypeError');

// replaced ones
const other = { isArray: Array.isArray };
const asks = x => other.isArray(x);
check('before', asks([]), true);
other.isArray = () => 'mine';
check('replaced in the object', asks([]), 'mine');
console.log('ok');
