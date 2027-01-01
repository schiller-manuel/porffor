// toString, valueOf, Symbol.toPrimitive and tags given by getters
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const log = [];
class Named { constructor(n) { this.n = n; } get toString() { log.push('asked'); const n = this.n; return () => 'named ' + n; } }
class Valued { constructor(n) { this.n = n; } get valueOf() { return function () { return this.n * 2; }; } }
class Primitive { constructor(n) { this.n = n; } get [Symbol.toPrimitive]() { return hint => hint === 'number' ? this.n : hint + this.n; } }
class Tagged { constructor(n) { this.n = n; } get [Symbol.toStringTag]() { return 'T' + this.n; } }
class Own { constructor() { Object.defineProperty(this, 'toString', { get() { return this.how; }, configurable: true }); this.how = () => 'own'; } }
class Broken { get toString() { return 5; } get valueOf() { return null; } }
class Objects { get toString() { return () => ({}); } get valueOf() { return () => 'value'; } }
const list = [ new Named(1), new Valued(2), new Primitive(3), new Tagged(4), new Own(), new Objects(), new Date(NaN), [ 1, new Named(7) ], new TypeError('wrong'), new RangeError(), () => 1 ];
for (const x of list) if (typeof x !== 'function') say(String(x), `${x}`, x + '', '' + x, x + 1, x == 'own', [ x, x ].join('-'), 'a'.concat(x), 'x own'.includes(x));
for (const x of list) if (typeof x !== 'function') say(+x, x * 2, x > 1, Math.max(x, 0), isNaN(x), Number(x), parseInt(x), 'text'.indexOf('e', x), [ 5, 6 ].at(x));
try { say(String(new Broken())); } catch (e) { say(e.name); }
try { say(new Broken() + 1); } catch (e) { say(e.name); }
say(log.length, ({ named: 1, 'named 1': 2 })[new Named(1)], Object.prototype.toString.call(new Tagged(5)), new Tagged(6).toLocaleString());
// getters that throw or change things
let count = 0;
const once = { get toString() { count++; if (count > 2) throw new RangeError('too often'); return () => 'n' + count; } };
try { for (;;) say(`${once}`); } catch (e) { say(e.message, count); }
const other = { list: [ 1 ], get valueOf() { this.list = 'changed'; return () => 3; } };
say(other * 2, other.list);
// how errors become text can change
class Failed extends Error { constructor(m, code) { super(m); this.code = code; } get name() { return 'Failed' + this.code; } }
say(String(new Failed('it', 4)), [ new Failed('a', 1), new TypeError('b') ].join('; '), `${new SyntaxError('c')}`);
TypeError.prototype.toString = function () { return 'type ' + this.message.length; };
say(String(new TypeError('four')), [ new TypeError('x'), new RangeError('y') ] + '', `${new Failed('it', 5)}`);
try { null.x; } catch (e) { say(String(e).startsWith('type ')); }
Object.defineProperty(RangeError.prototype, 'name', { get() { return this.message ? 'R' : 'none'; } });
say(String(new RangeError('z')), [ new RangeError() ].join());

const want = [
  'named 1 named 1 named 1 named 1 named 11 false named 1-named 1 anamed 1 false',
  '[object Object] [object Object] 4 4 5 false [object Object]-[object Object] a[object Object] false',
  'string3 string3 default3 default3 default31 false string3-string3 astring3 false',
  '[object T4] [object T4] [object T4] [object T4] [object T4]1 false [object T4]-[object T4] a[object T4] false',
  'own own own own own1 true own-own aown true',
  'value value value value value1 false value-value avalue false',
  'Invalid Date Invalid Date Invalid Date Invalid Date Invalid Date1 false Invalid Date-Invalid Date aInvalid Date false',
  '1,named 7 1,named 7 1,named 7 1,named 7 1,named 71 false 1,named 7-1,named 7 a1,named 7 false',
  'TypeError: wrong TypeError: wrong TypeError: wrong TypeError: wrong TypeError: wrong1 false TypeError: wrong-TypeError: wrong aTypeError: wrong false',
  'RangeError RangeError RangeError RangeError RangeError1 false RangeError-RangeError aRangeError false',
  'NaN NaN false NaN true NaN NaN 1 5',
  '4 8 true 4 false 4 NaN -1 undefined',
  '3 6 true 3 false 3 NaN -1 undefined',
  'NaN NaN false NaN true NaN NaN 1 5',
  'NaN NaN false NaN true NaN NaN 1 5',
  'NaN NaN false NaN true NaN NaN 1 5',
  'NaN NaN false NaN true NaN NaN 1 5',
  'NaN NaN false NaN true NaN 1 1 5',
  'NaN NaN false NaN true NaN NaN 1 5',
  'NaN NaN false NaN true NaN NaN 1 5',
  'TypeError',
  'TypeError',
  '38 2 [object T5] [object T6]',
  'n1',
  'n2',
  'too often 3',
  '6 changed',
  'Failed4: it Failed1: a; TypeError: b SyntaxError: c',
  'type 4 type 1,RangeError: y Failed5: it',
  'true',
  'R: z none'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
