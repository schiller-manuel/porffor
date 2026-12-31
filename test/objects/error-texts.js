// errors thrown by what programs are built from say what is wrong
const later = x => process.argv.length > 99 ? null : x;
let wrong = 0;
const check = (name, type, text, f) => {
  let got = 'no error';
  try { f(); } catch (e) { got = e.name + ': ' + e.message; }
  if (!got.startsWith(type + ': ') || !text.test(got)) { wrong++; console.log(`${name}: ${got}, expected ${text}`); }
};
const LENGTH = /Invalid array length$/, CALL = /is not a function$/, NEW = /is not a constructor$/, name = 'len' + later('gth');

for (const n of [ -1, 1.5, NaN, 2 ** 32 ]) {
  check('length', 'RangeError', LENGTH, () => { const a = [ 1, 2 ]; a.length = later(n); });
  check('length of texts', 'RangeError', LENGTH, () => { const a = [ 'a', 'b' ]; a.length = later(n); });
  check('length under a name', 'RangeError', LENGTH, () => { const a = [ 1 ]; a[name] = n; });
  check('new Array', 'RangeError', LENGTH, () => new Array(later(n)));
  check('Array', 'RangeError', LENGTH, () => Array(later(n)).length);
}
check('BigInt', 'TypeError', /Cannot convert a BigInt value to a number$/, () => Math.sqrt(later(4n)));
check('Symbol', 'TypeError', /Cannot convert a Symbol value to a number$/, () => Math.sqrt(later(Symbol('s'))));
const long = 'y'.repeat(2 ** 14);
check('text', 'RangeError', /Invalid string length$/, () => later('x'.repeat(2 ** 15)).replaceAll('x', () => long).length);

// what isn't known before
const any = JSON.parse('{"a":{},"none":null,"x":1,"s":"text","l":[1]}');
for (const k of [ 'none', 'x', 's', 'l', 'a' ]) check(k, 'TypeError', CALL, () => any[k](1));
check('no method', 'TypeError', CALL, () => any.a.f());
check('no method of a list', 'TypeError', CALL, () => any.l.f(1, 2, 3, 4, 5, 6));
check('spread', 'TypeError', CALL, () => any.a.f(...any.l));
check('callback', 'TypeError', CALL, () => later((f, x) => f(x))(any.a.f, 1));
check('getter', 'TypeError', CALL, () => ({ get x() { return any.a.f(); } }).x);
check('new', 'TypeError', NEW, () => new any.a.f());
const kinds = { arrow: () => 1, method() {}, async a() {}, *g() {} };
for (const k of later([ 'arrow', 'method', 'a', 'g' ])) check('new ' + k, 'TypeError', NEW, () => new kinds[k]());
check('generator', 'TypeError', /Generator is already running$/, () => { const it = (function* () { it.next(); yield 1; })(); it.next(); });
if (wrong) throw new Error(wrong + ' wrong');
