// toFixed, toExponential, toPrecision and toString convert their argument
const same = (a, b, what) => { if (a !== b) throw new Error(`${what}: ${a} instead of ${b}`); };
const fails = (type, f, what) => {
  try { f(); } catch (e) {
    if (!(e instanceof type)) throw new Error(`${what}: ${e}`);
    return;
  }
  throw new Error(`${what}: no error`);
};

const n = 1234.5678;
let calls = 0;
const two = { valueOf() { calls++; return 2; } };

same(n.toFixed(), '1235', 'toFixed()');
same(n.toFixed(undefined), '1235', 'toFixed(undefined)');
same(n.toFixed(null), '1235', 'toFixed(null)');
same(n.toFixed(NaN), '1235', 'toFixed(NaN)');
same(n.toFixed('text'), '1235', 'toFixed(text)');
same(n.toFixed('1'), '1234.6', 'toFixed("1")');
same(n.toFixed('1.9'), '1234.6', 'toFixed("1.9")');
same(n.toFixed(true), '1234.6', 'toFixed(true)');
same(n.toFixed(two), '1234.57', 'toFixed(object)');
same(n.toFixed([ 3 ]), '1234.568', 'toFixed(array)');
same(n.toFixed(-0.9), '1235', 'toFixed(-0.9)');
same((5).toFixed(100.9), '5.' + '0'.repeat(100), 'toFixed(100.9)');
same(NaN.toFixed('2'), 'NaN', 'NaN');
same(Infinity.toFixed(two), 'Infinity', 'Infinity');
same(Number.prototype.toFixed('1'), '0.0', 'Number.prototype');
same(new Number(2.25).toFixed('1'), '2.3', 'a number object');

same(n.toExponential('2'), '1.23e+3', 'toExponential("2")');
same(n.toExponential(two), '1.23e+3', 'toExponential(object)');
same(n.toPrecision('2'), '1.2e+3', 'toPrecision("2")');
same(n.toPrecision(two), '1.2e+3', 'toPrecision(object)');
same((255).toString('16'), 'ff', 'toString("16")');
same((5).toString(two), '101', 'toString(object)');
same(calls, 5, 'conversions');

for (const [ x, want ] of [
  [ 0, '0 0 0 0' ], [ 4294967295, '102002022201221111210 ffffffff 3vvvvvv 1z141z3' ],
  [ 2 ** 53 - 1, '1121202011211211122211100012101111 1fffffffffffff 7vvvvvvvvvv 2gosa7pa2gv' ],
  [ 2 ** 53, '1121202011211211122211100012101112 20000000000000 80000000000 2gosa7pa2gw' ],
  [ 2 ** 58 + 64, '1220211220202001212010110220101121000 400000000000040 800000000020 26u152ugy728' ],
  [ 1e21, '100010202110111202020110202012022200000000000 3635c9adc5dea00000 r3biddonfa0000 5v1j4f4ds7c000' ]
]) for (const sign of [ 1, -1 ]) same([ 3, 16, 32, 36 ].map(r => (x * sign).toString(r)).join(' '), sign === 1 || x === 0 ? want : '-' + want.replaceAll(' ', ' -'), `toString(3, 16, 32, 36) of ${x * sign}`);
same((-255.75).toString(16) + ' ' + (1 / 3).toString(3) + ' ' + (2 ** 52 - 0.5).toString(2).slice(-4), '-ff.c 0.1 11.1', 'fractions');

// the number itself decides and not its text, what is in the middle goes up
const later = process.argv.length > 5 ? 1 : 0;
for (const [ x, f, text ] of [
  [ 0.5, 0, '1' ], [ 2.5, 0, '3' ], [ -2.5, 0, '-3' ], [ 1.005, 2, '1.00' ], [ 1.45, 1, '1.4' ], [ 8.345, 2, '8.35' ], [ 0.125, 2, '0.13' ], [ 9.995, 2, '9.99' ],
  [ 99.99, 1, '100.0' ], [ 0.05, 1, '0.1' ], [ -0.0001, 2, '-0.00' ], [ 0, 2, '0.00' ], [ 5e-324, 3, '0.000' ], [ 2 ** -64, 15, '0.000000000000000' ], [ 1e-9, 9, '0.000000001' ],
  [ 123.456, 9, '123.456000000' ], [ 3.999999999999999, 14, '4.00000000000000' ], [ 0.1, 15, '0.100000000000000' ], [ 0.1, 16, '0.1000000000000000' ], [ 0.1, 20, '0.10000000000000000555' ],
  [ 39999999.99999999, 8, '39999999.99999999' ], [ 40000000.00000001, 8, '40000000.00000001' ], [ 3999999999999999.5, 0, '4000000000000000' ], [ 4000000000000000.5, 0, '4000000000000001' ],
  [ 2 ** 53, 2, '9007199254740992.00' ], [ 123456789012345680000, 1, '123456789012345683968.0' ], [ 1e21, 2, '1e+21' ], [ -39999999999999.96, 1, '-40000000000000.0' ]
]) same((x + later).toFixed(f + later), text, `${x} with ${f} places`);
const whole = x => x.toFixed(), cents = x => x.toFixed(2), most = x => x.toFixed(100);
same(whole(later + 1e3 + 0.5) + ' ' + whole(later - 0.4) + ' ' + whole(later / later), '1001 -0 NaN', 'toFixed()');
same(cents(later - 1234.565) + ' ' + cents(later + 7) + ' ' + cents(1 / later), '-1234.57 7.00 Infinity', 'toFixed(2)');
same(most(later + 0.5), '0.5' + '0'.repeat(99), 'toFixed(100)');

for (const f of [ 'toFixed', 'toExponential', 'toPrecision', 'toString' ]) {
  fails(TypeError, () => n[f](1n), f + ' of a BigInt');
  fails(TypeError, () => n[f](Symbol('2')), f + ' of a symbol');
  fails(EvalError, () => n[f]({ valueOf() { throw new EvalError(); } }), f + ' of an object that throws');
  fails(RangeError, () => n[f](-1), f + '(-1)');
  fails(RangeError, () => n[f]('101'), f + '("101")');
  fails(RangeError, () => n[f](Infinity), f + '(Infinity)');
}

console.log('ok');
