// a program that changes what all arrays inherit: rest parameters are arrays, arguments objects have an iterator of their own
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const all = (...a) => { let q = ''; for (let i = 0; i < a.length; i++) q += (i ? ' ' : '') + a[i]; return q; };

const values = Array.prototype[Symbol.iterator];
Array.prototype[Symbol.iterator] = function* () { for (let i = this.length - 1; i >= 0; i--) yield this[i]; };

const over = (...a) => { let q = ''; for (const x of a) q += x + ' '; return q; }, over2 = function () { let q = ''; for (const x of arguments) q += x + ' '; return q; };
test('gone over', '3 2 1 | 1 2 3 | ', () => over(n, 2, 3) + '| ' + over2(n, 2, 3) + '| ' + over() + over2());
const handed = (...a) => all(...a), handed2 = function () { return all(...arguments); }, led = (...a) => all(0, ...a), led2 = function () { return all(0, ...arguments); };
test('handed on', '3 2 1,1 2 3,0 5 1,0 1 5', () => [ handed(n, 2, 3), handed2(n, 2, 3), led(n, 5), led2(n, 5) ].join());
const parts = (...a) => { const [ x, ...r ] = a; return x + '/' + r.join('-'); }, parts2 = function () { const [ x, ...r ] = arguments; return x + '/' + r.join('-'); };
test('taken apart', '3/2-1 1/2-3 undefined/undefined/', () => parts(n, 2, 3) + ' ' + parts2(n, 2, 3) + ' ' + parts() + parts2());
class Base { constructor(...a) { this.text = all(...a); } }
class Plain extends Base {}
class Derived extends Base { constructor() { super(...arguments); } }
test('constructors', '3 2 1,3 2 1,3 2 1', () => [ new Base(n, 2, 3).text, new Plain(n, 2, 3).text, new Derived(n, 2, 3).text ].join());
const apply = (...a) => all.apply(null, a), apply2 = function () { return all.apply(null, arguments); };
test('apply', '1 2 3,1 2 3', () => apply(n, 2, 3) + ',' + apply2(n, 2, 3));

Array.prototype[Symbol.iterator] = values;
Array.prototype[2] = 'up';
const at = (k, ...a) => a[k], third = (...a) => a[2], count = (...a) => { let q = ''; for (let i = 0; i < 4; i++) q += a[i] + ' '; return q; };
test('inherited', 'up 7 up 3 1 undefined up undefined  1 2 3 4 ', () => all(at(n + 1, 5, 6), at(2, 5, 6, 7), third(n), third(n, 2, 3), count(n), count(n, 2, 3, 4)));

process.exit(failed ? 1 : 0);
