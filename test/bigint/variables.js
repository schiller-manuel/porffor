// variables, parameters and results which hold BigInts always, sometimes or only at first
let failed = 0;
const check = (name, got, want) => {
  if (got === want || (got !== got && want !== want)) return;
  if (++failed < 20) console.log(`${name}: got ${String(got)}, expected ${String(want)}`);
};
const throws = (name, f, type) => {
  let got = 'nothing';
  try { got = String(f()); } catch (e) { got = e.constructor.name; }
  check(name, got, type);
};

// always
const sum = n => { let s = 0n; for (let i = 0n; i < n; i++) s += i; return s; };
const fibonacci = n => { let a = 0n, b = 1n; for (let i = 0; i < n; i++) { const t = a + b; a = b; b = t; } return a; };
const power = (base, exponent, mod) => {
  let result = 1n;
  base %= mod;
  while (exponent > 0n) {
    if (exponent & 1n) result = result * base % mod;
    base = base * base % mod;
    exponent >>= 1n;
  }
  return result;
};
const gcd = (a, b) => b === 0n ? a : gcd(b, a % b);
const root = n => { if (n < 2n) return n; let x = n, y = (x + 1n) / 2n; while (y < x) { x = y; y = (x + n / x) / 2n; } return x; };
check('sum', sum(100n), 4950n);
check('fibonacci', fibonacci(200), 280571172992510140037611932413038677189525n);
check('power', power(3n, 2n ** 70n, 2n ** 89n - 1n), 41178497626242977627746810n);
check('gcd', gcd(2n ** 90n - 1n, 2n ** 60n - 1n), 2n ** 30n - 1n);
check('root', root(10n ** 60n), 10n ** 30n);
check('root of 0n', root(0n), 0n);

// sometimes
const either = (x, big) => { let s = big ? 1n : 1; for (let i = 0; i < 3; i++) s = s * x + s; return s; };
check('number', either(2, false), 27);
check('BigInt', either(2n, true), 27n);
const later = x => { let s = 0; s += x; if (x > 5) s = BigInt(s); s = s + s; return s; };
check('later a number', later(4), 8);
check('later a BigInt', later(6), 12n);
const text = x => { let s = 0n; s += x; return s; };
check('0n + text', text('a'), '0a');
check('0n + 5n', text(5n), 5n);
const twice = x => x + x;
check('twice, number', twice(2), 4);
check('twice, BigInt', twice(2n ** 63n), 2n ** 64n);
check('twice, text', twice('a'), 'aa');
const id = x => x;
let mixed = id(3n);
mixed += 1n;
check('mixed', mixed, 4n);
mixed = 5;
check('mixed, number', mixed + 1, 6);

// not there yet
const undef = f => { let x; if (f) x = 5n; return x; };
check('undefined', undef(false), undefined);
check('defined', undef(true), 5n);
throws('undefined + 1n', () => undef(false) + 1n, 'TypeError');
throws('undefined * 2n', () => { let x; for (let i = 0; i < 2; i++) { if (i === 1) return x * 2n; if (i > 5) x = 1n; } }, 'TypeError');
const hoisted = f => { if (f) { var h = 7n; } return typeof h + String(h); };
check('var, not run', hoisted(false), 'undefinedundefined');
check('var', hoisted(true), 'bigint7');
const missing = (a, b) => typeof b === 'undefined' ? a : a + b;
check('argument missing', missing(1n), 1n);
check('argument there', missing(1n, 2n), 3n);
const defaults = (a, b = a * 2n) => a + b;
check('default', defaults(3n) + defaults(3n, 1n), 13n);
const destructured = ({ a, b = 5n }, [ c, d = 6n ]) => a * b + c * d;
check('destructured', destructured({ a: 2n }, [ 3n ]), 28n);
const rest = (...xs) => { let s = 0n; for (const x of xs) s += x; return s; };
check('rest', rest(1n, 2n, 3n), 6n);

// closures
const counter = () => { let n = 0n; return { add(x) { n += x; return n; }, get: () => n, set(x) { n = x; } }; };
const c = counter();
c.add(5n);
c.add(2n ** 64n);
check('closure', c.get(), 2n ** 64n + 5n);
c.set('x');
check('closure, text', c.add(1n), 'x1');
const makers = [];
for (let i = 0n; i < 3n; i++) makers.push(() => i++);
check('per iteration', makers.map(f => f() + f()).join(), '1,3,5');
let shared = 1n;
const change = x => { shared = x; };
change(2n);
check('changed by a function', shared + 1n, 3n);
change(2);
check('changed to a number', shared + 1, 3);

// results
const sign = n => n < 0n ? -1n : n > 0n ? 1n : 0n;
const abs = n => n < 0n ? -n : n;
const noResult = n => { if (n > 0n) return n; };
check('sign', sign(-5n) + sign(2n ** 70n) + sign(0n), 0n);
check('abs', abs(-(2n ** 70n)) - abs(2n ** 70n), 0n);
check('no result', noResult(0n), undefined);
check('result', noResult(4n) + 1n, 5n);
function recursive(n) { return n === 0n ? 1n : n * recursive(n - 1n); }
check('recursive', recursive(25n), 15511210043330985984000000n);
check('new', typeof new (function () { return 5n; })(), 'object');
function* generate() { let a = 1n; while (true) { const x = yield a; a = a * 3n + (x ?? 0n); } }
const g = generate();
check('generator', [ g.next().value, g.next(5n).value, g.next().value ].join(), '1,8,24');

// operators that give the old or the new value
let v = 10n;
check('v++', v++ + v, 21n);
check('--v', --v * 2n, 20n);
check('v **= 3n', v **= 3n, 1000n);
check('v <<= 70n', v <<= 70n, 1000n << 70n);
check('v &&= 5n', v &&= 5n, 5n);
v = 0n;
check('v ||= 6n', v ||= 6n, 6n);
check('v ??= 7n', v ??= 7n, 6n);
check('v = v + 1n', (v = v + 1n) + v, 14n);
check('order', (v = 2n) * (v = 3n) + v, 9n);
const o = { x: 3n, y: { z: 2n ** 65n } };
o.x += 2n;
o.x++;
o.y.z--;
o.y.z >>= 1n;
check('o.x', o.x, 6n);
check('o.y.z', o.y.z, 2n ** 64n - 1n);
const list = [ 1n, 2n ** 70n, -5n ];
list[0] -= 3n;
list[1] /= 2n ** 60n;
list[2]--;
++list[2];
check('list', list.join(), '-2,1024,-5');
check('reduce', list.reduce((a, b) => a + b), 1017n);
check('map', list.map(x => x * x).join(), '4,1048576,25');
class Money {
  #cents = 0n;
  static total = 0n;
  add(x) { this.#cents += x; Money.total += x; return this; }
  get cents() { return this.#cents; }
}
const money = new Money().add(5n).add(10n ** 20n);
check('class', money.cents + Money.total, 2n * (10n ** 20n + 5n));

// code only known at run time
check('Function()', new Function('a', 'let s = 1n; for (let i = 0n; i < 5n; i++) s *= a; return s;')(3n), 243n);

if (failed > 0) throw new Error(failed + ' failed');
console.log('ok');
