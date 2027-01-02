// Array(…) in functions nobody knows the callers of
const P = JSON.parse('{"three":3,"zero":0,"minus":-1,"half":1.5,"text":"3","list":[1,2],"yes":true,"no":null,"most":4294967295,"over":4294967296,"big":1e300,"o":{"a":1},"tiny":5e-324}');
let wrong = 0;
const text = x => Array.isArray(x) ? `${x.length}[${JSON.stringify(x.slice(0, 5))} ${0 in x} ${Object.keys(x)}]` : String(x);
const check = (name, f, want) => {
  let got;
  try { got = text(f()); } catch (e) { got = `${e.name}: ${e.message} ${e instanceof RangeError}`; }
  if (got === want) return;
  wrong++;
  console.log(name, 'gives', got, 'not', want);
};

P.of = n => Array(n);
P.made = n => new Array(n);
P.none = () => Array();
P.madeNone = () => new Array();
P.two = (a, b) => Array(a, b);
P.first = function () { return Array(arguments[0]); };
P.all = function () { return Array(arguments); };
P.some = function (n) { return Array(n ? n : arguments); };
P.spread = list => Array(...list);
P.applied = list => Array.apply(null, list);
P.called = n => Array.call(P, n);
P.bigint = n => Array(BigInt(n));
P.sure = n => Array(n | 0);
P.sum = n => Array(n * 2);
P.word = n => Array('n' + n);
P.record = n => Array({ n });

for (const name of [ 'of', 'made', 'first', 'called' ]) {
  const f = P[name];
  check(name + ' three', () => f(P.three), '3[[null,null,null] false ]');
  check(name + ' zero', () => f(P.zero), '0[[] false ]');
  check(name + ' minus zero', () => f(-P.zero), '0[[] false ]');
  check(name + ' minus', () => f(P.minus), 'RangeError: Invalid array length true');
  check(name + ' half', () => f(P.half), 'RangeError: Invalid array length true');
  check(name + ' tiny', () => f(P.tiny), 'RangeError: Invalid array length true');
  check(name + ' NaN', () => f(P.o.b * 1), 'RangeError: Invalid array length true');
  check(name + ' Infinity', () => f(P.big * P.big), 'RangeError: Invalid array length true');
  check(name + ' big', () => f(P.big), 'RangeError: Invalid array length true');
  check(name + ' most', () => f(P.most).length, '4294967295');
  check(name + ' over', () => f(P.over), 'RangeError: Invalid array length true');
  check(name + ' text', () => f(P.text), '1[["3"] true 0]');
  check(name + ' list', () => f(P.list), '1[[[1,2]] true 0]');
  check(name + ' true', () => f(P.yes), '1[[true] true 0]');
  check(name + ' null', () => f(P.no), '1[[null] true 0]');
  check(name + ' undefined', () => f(P.o.b), '1[[null] true 0]');
  check(name + ' object', () => f(P.o), '1[[{"a":1}] true 0]');
  check(name + ' Number', () => f(Object(P.three)), '1[[3] true 0]');
  check(name + ' function', () => typeof f(P.of)[0], 'function');
}
check('none', () => P.none(), '0[[] false ]');
check('made none', () => P.madeNone(), '0[[] false ]');
check('two', () => P.two(P.three, P.text), '2[[3,"3"] true 0,1]');
check('two numbers', () => P.two(P.three, P.minus), '2[[3,-1] true 0,1]');
check('all', () => P.all(P.three).length + ' ' + P.all(P.three)[0].length, '1 1');
check('some 3', () => P.some(P.three), '3[[null,null,null] false ]');
check('some arguments', () => P.some(P.zero).length + ' ' + P.some(P.zero, 1)[0].length, '1 2');
check('spread', () => P.spread(P.list), '2[[1,2] true 0,1]');
check('spread one', () => P.spread([ P.three ]), '3[[null,null,null] false ]');
check('spread wrong', () => P.spread([ P.minus ]), 'RangeError: Invalid array length true');
check('applied', () => P.applied(P.list), '2[[1,2] true 0,1]');
check('applied one', () => P.applied([ P.three ]), '3[[null,null,null] false ]');
check('bigint', () => String(P.bigint(P.three)[0]) + typeof P.bigint(P.three)[0], '3bigint');
check('sure', () => P.sure(P.half), '1[[null] false ]');
check('sure minus', () => P.sure(P.minus), 'RangeError: Invalid array length true');
check('sum', () => P.sum(P.half), '3[[null,null,null] false ]');
check('sum half', () => P.sum(P.half / 2), 'RangeError: Invalid array length true');
check('word', () => P.word(P.three), '1[["n3"] true 0]');
check('record', () => P.record(P.three), '1[[{"n":3}] true 0]');

// filled later, past what there was room for
P.fill = (n, f) => {
  const out = Array(n);
  for (let i = 0; i < n; i++) out[i] = f(i);
  out[n + 9] = 'end';
  return out;
};
check('fill', () => P.fill(P.three, x => x * x), '13[[0,1,4,null,null] true 0,1,2,12]');
check('fill many', () => P.fill(P.three * 40, x => 'x' + x).join('').length, '373');
check('fill none', () => P.fill(P.zero, x => x), '10[[null,null,null,null,null] false 9]');
check('push', () => { const a = P.of(P.three); a.push(1); a.unshift(2); return a; }, '5[[2,null,null,null,1] true 0,4]');
check('fill()', () => P.of(P.three).fill(P.text), '3[["3","3","3"] true 0,1,2]');
check('longest', () => { const a = P.of(P.most); a.length = 2; a[1] = 1; return a; }, '2[[null,1] false 1]');

// classes that go on from it keep what they are
class List extends Array {
  constructor(n) { super(n); this.own = 1; }
  sum() { return this.length + this.own; }
}
P.List = List;
P.construct = n => new P.List(n);
P.reflect = n => Reflect.construct(Array, [ n ], P.List);
check('List', () => { const a = P.construct(P.three); return a.sum() + ' ' + (a instanceof List) + a.length; }, '4 true3');
check('List of a text', () => { const a = P.construct(P.text); return a.sum() + ' ' + (a instanceof List) + a[0]; }, '2 true3');
check('List minus', () => P.construct(P.minus), 'RangeError: Invalid array length true');
check('reflect', () => { const a = P.reflect(P.three); return (a instanceof List) + ' ' + a.length; }, 'true 3');
check('prototype', () => Object.getPrototypeOf(P.of(P.three)) === Array.prototype && Object.getPrototypeOf(P.made(P.three)) === Array.prototype, 'true');

if (wrong) process.exit(1);
