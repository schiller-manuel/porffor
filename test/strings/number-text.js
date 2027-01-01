// numbers to text and back: written in place, joined with text, with fixed places, in other bases

let failed = 0;
const same = (actual, expected, what) => {
  if (Object.is(actual, expected)) return;
  failed++;
  console.log(`${what}: ${String(actual)}, expected ${String(expected)}`);
};

// the results of a group as one number, taken from Node
let hash = 0;
const add = text => {
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) % 1000000007;
  hash = (hash * 31 + 10) % 1000000007;
};
const group = (expected, what) => {
  same(hash, expected, what);
  hash = 0;
};

const any = [ x => x, x => x ][0];

const values = [
  0, -0, 1, -1, 9, 10, 11, 99, 100, 101, 999, 1000, 9999, 10000, 12345, 99999, 100000, 999999, 1e6, 9999999, 1e7, 99999999, 1e8, 999999999, 1e9,
  4294967295, 4294967296, 4294967297, 1e10, 1e15, 9007199254740991, 9007199254740992, 9007199254740994, 1e16, 1e17, 1e20, 123456789012345680000, 1e21, 1.5e21, 1e22, 1e300, 1.7976931348623157e308,
  0.5, 1.5, -2.25, 0.1, 0.12, 0.123, 0.1234, 0.12345, 0.123456, 0.1234567, 0.12345678, 1.000001, 1.0000001, 999999999.5, 1000000000.5, 999999999.999999, 123456.789, 0.30000000000000004,
  0.000001, 0.0000015, 0.0000001, 1.5e-7, 1e-10, 5e-324, 2.2250738585072014e-308, NaN, Infinity, -Infinity
];
for (const v of values) {
  const n = any(v), m = any(-v);
  const text = String(n);
  same(`${n}`, text, `template ${text}`);
  same(n + '', text, `${text} + ''`);
  same('' + n, text, `'' + ${text}`);
  same(n.toString(), text, `${text}.toString()`);
  same([ n ].join(), text, `[ ${text} ].join()`);
  same(`<${n}>`, '<' + text + '>', `<${text}>`);
  same(`${n}${m}`, text + String(m), `${text} twice`);
  same(`€${n}é${m}`, '€' + text + 'é' + String(m), `${text} in wide text`);
  same('€' + n, `€${text}`, `wide + ${text}`);
  same(n + '€', `${text}€`, `${text} + wide`);
  same(Number(text), n === 0 ? 0 : n, `Number(${text})`);
  same(+text, n === 0 ? 0 : n, `+${text}`);
  same(parseFloat(text), n === 0 ? 0 : n, `parseFloat(${text})`);
  let grown = 'x';
  grown += n;
  grown += m;
  same(grown, 'x' + text + String(m), `+= ${text}`);
  add(text);
}
group(296466769, 'numbers as text');

// known numbers
for (let i = -3; i < 3; i++) {
  const half = i / 2;
  add(String(i)); add(`${i}`); add(`${i}:${half}`); add(i + '' + half); add('' + i + half); add(i + half + '');
}
group(129680843, 'known numbers as text');

// the other kinds of values, all through the same places
const others = [ 'text', 'é', '€', '', true, false, null, undefined, 12n, -(2n ** 70n), [ 1, [ 2, 3 ] ], { toString: () => 'own' }, { valueOf: () => 7, toString: () => 'text' } ];
for (const v of others) {
  add(String(v)); add(`${v}`); add(`<${v}>`); add(`${v}${v}`); add(v + ''); add('' + v); add(any(v) + 'x'); add('x' + any(v)); add('' + v + '' + v + '');
  let grown = 'x';
  grown += v;
  add(grown);
}
group(537017844, 'other values as text');

const throws = (f, what) => {
  let name = 'nothing';
  try { f(); } catch (e) { name = e.name; }
  same(name, 'TypeError', what);
};
same(String(Symbol('q')), 'Symbol(q)', 'String(symbol)');
throws(() => `${any(Symbol('q'))}`, 'symbol in a template');
throws(() => any(Symbol('q')) + '', 'symbol + text');
throws(() => Number(any(Symbol('q'))), 'Number(symbol)');
throws(() => isNaN(any(5n)), 'isNaN(BigInt)');
throws(() => String.fromCharCode(any(5n)), 'fromCharCode(BigInt)');
same(Number(12n), 12, 'Number(BigInt)');
same(Number({ valueOf: () => '7' }), 7, 'Number(object)');
same(String({ toString: () => 9 }), '9', 'String(object)');
same(typeof new String('a'), 'object', 'new String');
same(new Number('12') + 1, 13, 'new Number');
same(new Boolean(false) ? 1 : 2, 1, 'new Boolean');

// more parts than fit into the short form
const parts = i => `${i}|${i / 3}|${i}|${-i / 7}|${i * 1e10}|${i / 9}|${i}|${i / 11}|${i}|${i / 13}|${i}|${i / 17}|${i}|${i / 19}|${i / 23}|${i / 29}`;
for (let i = 0; i < 40; i++) add(parts(i));
group(379648764, 'long template');

// text that isn't a plain number
for (const s of [ '12', '12.5', ' 12.5 ', '', ' ', 'x', '1e3', '-0', '+5', '--5', '0x10', '0X1f', '-0x10', '0b11', '0o17', '.5', '5.', '.', '1_000', 'Infinity', '-Infinity', 'infinity', '\n7\t', '\u00a07\ufeff', '€', '7€', '1e', '1e400', '12n' ]) {
  add(String(Number(s))); add(String(+any(s))); add(String(parseFloat(s))); add(String(isNaN(s))); add(String(isFinite(s))); add(String(s * 1));
  same(Object.is(Number(s), -0), s === '-0', `sign of Number('${s}')`);
}
group(620264414, 'text as numbers');

for (const [ s, r ] of [
  [ '123' ], [ '12px', 10 ], [ '0x1f' ], [ '0x1f', 16 ], [ '0x1f', 10 ], [ '11', 2 ], [ '11', 4294967298 ], [ '11', -4294967294 ], [ '11', NaN ], [ '11', Infinity ], [ '11', 1 ], [ '11', 37 ], [ '11', -2 ],
  [ '11', 2.9 ], [ '11', '3' ], [ '11', null ], [ '11', undefined ], [ ' 42 ' ], [ '-12' ], [ '+12' ], [ '-' ], [ '' ], [ 'zz', 36 ], [ '9007199254740993' ], [ '123456789012345678901234567890' ], [ '11', 0 ], [ '11', false ], [ '11', true ],
  [ '€' ], [ '12€' ], [ 12.9 ], [ 1e21 ], [ 1e-7 ], [ null, 36 ], [ -0.5 ]
]) add(String(parseInt(s, r)));
group(192806815, 'parseInt');
same(parseInt('-0'), -0, 'parseInt of -0');
same(parseInt('11', 4294967298), 3, 'the base wraps around');

// tests of numbers, in place
for (const v of [ 0, -0, 1.5, NaN, Infinity, -Infinity, 2 ** 53, 2 ** 53 - 1, -(2 ** 53), -(2 ** 53) + 1, 1e300, '5', '', null, undefined, true, {}, [], [ 5 ], 'x', 5n ]) {
  add([ Number.isNaN(v), Number.isFinite(v), Number.isInteger(v), Number.isSafeInteger(v), Boolean(v) ].join());
  if (typeof v !== 'bigint') add([ isNaN(v), isFinite(v), Number(v) ].join());
}
group(516717659, 'tests of numbers');

// one character
for (const c of [ 65, 255, 256, 0x20ac, 65536 + 66, -1, 1.9, NaN, Infinity, '67', null, undefined, true, 0, 2 ** 32 + 65, -(2 ** 32) + 66 ]) {
  const s = String.fromCharCode(c);
  add(`${s.length}:${s.charCodeAt(0)}`);
  add(s);
}
group(924609992, 'characters by number');

const units = s => add(`${s.length}: ${Array.from({ length: s.length }, (_, i) => s.charCodeAt(i)).join()} ${s}`);
const codes = [ 65, 0, 255, 256, 8364, 65535, 65536 + 66, -1, 1.9, NaN, '67', null, undefined, true, { valueOf: () => 68 } ];
for (const a of codes) for (const b of codes) {
  units(String.fromCharCode(a, b)); units(String.fromCharCode(a, b, a)); units(String.fromCharCode(a, 66, b, 67)); units(String.fromCharCode(a, b, 1, 2, 3));
  units(String.fromCharCode(...[ a, b ])); units(String.fromCharCode(a, ...[ b, 70 ])); units(String.fromCharCode(...[ a ], b));
}
for (const list of [ [], [ 65 ], [ 300 ], [ , 65 ], [ 65, 66, 67, 68, 69, 70, 71, 72, 73, 74 ], [ 65, 66, 67, 68, 69, 70, 71, 72, 73, 8364 ], new Uint8Array([ 200, 65, 66 ]) ]) {
  units(String.fromCharCode(...list)); units(String.fromCharCode.apply(null, list)); units(String.fromCharCode(1, 2, ...list));
}
units(String.fromCharCode());
group(378964126, 'several characters by number');

for (const c of [ 0, -0, 65, 255, 256, 8364, 0xd800, 65535, 65536, 0x1f600, 0x10ffff, '66', true, null, { valueOf: () => 67 }, -1, 1.5, 0x110000, NaN, Infinity, undefined, 'x', 5n, Symbol('q'), 2 ** 32 + 65 ]) {
  try {
    units(String.fromCodePoint(c)); units(String.fromCodePoint(c, 65)); units(String.fromCodePoint(65, c, 0x1f600));
  } catch (e) { add(e.name); }
}
units(String.fromCodePoint());
units(String.fromCodePoint(65).padEnd(4, String.fromCodePoint(233)) + String.fromCodePoint(8364));
group(450418246, 'characters by code point');

// arguments are read first, then converted in order
const order = [];
const log = (n, v) => ({ valueOf() { order.push(n); return v; } });
let late = 65;
same(String.fromCharCode(late, { valueOf() { late = 66; return 67; } }, late), 'ACA', 'a conversion that writes a variable');
String.fromCharCode(log(1, 65), log(2, 66), log(3, 300));
String.fromCodePoint(log(4, 65));
String.fromCodePoint(log(5, 0x1f600));
try { String.fromCodePoint(log(6, -1)); } catch { order.push('thrown'); }
same(order.join(), '1,2,3,4,5,6,thrown', 'order of conversions');

// other bases
for (const v of [ 0, -0, 1, 35, 36, 255, 256, 1e9, 4294967295, 4294967296, 2 ** 53 - 1, 2 ** 53, -255, 0.5, -0.1, 1e21, 123.456, NaN, -Infinity ])
  for (const r of [ undefined, 2, 3, 8, 10, 16, 32, 36 ]) add(any(v).toString(r));
group(373282729, 'other bases');

// fixed places
const digits = [ 0, 1, 2, 3, 6, 7, 10, 15, 16, 20, 50, 100 ];
for (const v of [ 0, -0, 0.5, 1.5, 2.5, 1.005, 1.045, 8.345, 0.000001, 1e-7, 1e-10, 123.456, -1.5, -0.5, -0.0000001, 1e20, 1e21, 2 ** 53, 2 ** 53 + 2, 2 ** 60, 2 ** 64, 1.7976931348623157e308, 5e-324, NaN, Infinity, 0.045, 10.235, 999.995, 0.9999999, 99.5, 999999999999.9995 ])
  for (const f of digits) add(any(v).toFixed(f));
group(964566483, 'fixed places');

// many numbers of all sizes
let seed = 12345;
const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
for (let i = 0; i < 4000; i++) {
  const v = (random() - 0.5) * 10 ** Math.floor(random() * 24 - 6);
  const w = Math.round((random() - 0.5) * 1e6) / 10 ** Math.floor(random() * 8);
  const whole = Math.floor(v);
  add(v.toFixed(Math.floor(random() * 21))); add(w.toFixed(Math.floor(random() * 8)));
  add(String(v)); add(String(w)); add(`${w}:${v}`); add(w + ''); add('' + whole);
  add(whole.toString(2 + Math.floor(random() * 35)));
  same(Number(String(v)), v, 'back from text');
  same(parseFloat(`${w}px`), w === 0 ? 0 : w, 'back from the start of a text');
}
group(754644558, 'many numbers');

if (failed > 0) throw new Error(`${failed} failed`);
console.log('ok');
