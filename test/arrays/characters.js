// for...of over strings, s[i] and comparisons with one-character literals happen without records or new strings
const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};

// callers with changing types, so that nothing is known about the values
const each = x => {
  const out = [];
  for (const c of x) out.push(typeof c === 'string' ? c.length + c : String(c));
  return out.join();
};
const at = (x, i) => x[i];
const atInLoop = (x, i) => {
  let out;
  for (let k = 0; k < 2; k++) out = x[i];
  return out;
};

for (const [ name, x, want ] of [
  [ 'one byte', 'aé\0', '1a,1é,1\0' ], [ 'empty', '', '' ], [ 'two bytes', 'aж€', '1a,1ж,1€' ],
  [ 'pairs', 'a😀b😀', '1a,2😀,1b,2😀' ], [ 'lead at the end', 'a\ud83d', '1a,1\ud83d' ], [ 'lead before a letter', '\ud83da', '1\ud83d,1a' ],
  [ 'trail alone', '\ude00a', '1\ude00,1a' ], [ 'trail first', '\ude00\ud83d', '1\ude00,1\ud83d' ], [ 'two leads', '\ud83d\ud83d\ude00', '1\ud83d,2😀' ],
  [ 'string object', new String('xy'), '1x,1y' ], [ 'array', [ 'x', 1, , null ], '1x,1,undefined,null' ], [ 'typed array', new Uint8Array([ 1, 2 ]), '1,2' ],
  [ 'set', new Set([ 'a', 2 ]), '1a,2' ], [ 'map', new Map([ [ 'a', 1 ] ]), 'a,1' ], [ 'map keys', new Map([ [ 'a', 1 ], [ 'b', 2 ] ]).keys(), '1a,1b' ],
  [ 'generator', (function* () { yield 'a'; yield 2; return 3; })(), '1a,2' ], [ 'no steps', new Set(), '' ],
  [ 'own iterator', { [Symbol.iterator]: () => ({ i: 0, next() { return { value: this.i, done: this.i++ > 2 }; } }) }, '0,1,2' ]
]) check(name, each(x), want);

for (const x of [ 5, null, undefined, {}, true ]) {
  let got = 'nothing';
  try { each(x); } catch (e) { got = e.name; }
  check(`for...of over ${String(x)}`, got, 'TypeError');
}

// loops in loops and steps after a break or continue keep their own place
const pairs = (a, b) => {
  let out = '';
  outer: for (const x of a) {
    for (const y of b) {
      if (y === '-') continue outer;
      if (x === '!') break outer;
      out += x + y;
    }
    out += ';';
  }
  return out;
};
check('nested strings', pairs('ab', 'xyz'), 'axayaz;bxbybz;');
check('nested with continue', pairs('a😀c', 'x-z'), 'ax😀xcx');
check('nested with break', pairs('ab!c', 'жy'), 'aжay;bжby;');
check('nested kinds', pairs([ 1, 2 ], 'xy'), '1x1y;2x2y;');
check('nested sets', pairs(new Set('ab'), new Set('xy')), 'axay;bxby;');
check('nested same', pairs('ab', 'ab'), 'aaab;babb;');

let closed = 0;
const closing = { [Symbol.iterator]() { return { next: () => ({ value: '!', done: false }), return() { closed++; return {}; } }; } };
check('break', pairs(closing, 'a'), '');
check('break closes', closed, 1);
check('strings are not changed by a longer variable', (s => { let out = ''; for (const c of s) { s += c; out += c; } return out + s; })('ab'), 'ababab');

for (const get of [ at, atInLoop ]) {
  for (const [ x, i, want ] of [
    [ 'aéc', 0, 'a' ], [ 'aéc', 1, 'é' ], [ 'aéc', 2, 'c' ], [ 'aéc', 3, undefined ], [ 'aéc', -1, undefined ], [ 'aéc', 0.5, undefined ],
    [ 'aéc', -0, 'a' ], [ 'aéc', NaN, undefined ], [ 'aéc', Infinity, undefined ], [ 'aéc', 2 ** 32, undefined ], [ 'aéc', '1', 'é' ], [ 'aéc', '01', undefined ],
    [ 'aéc', 'length', 3 ], [ 'aéc', true, undefined ], [ '', 0, undefined ], [ 'aжé', 0, 'a' ], [ 'aжé', 1, 'ж' ], [ 'aжé', 2, 'é' ], [ 'aжé', 3, undefined ],
    [ 'aжé', 1.5, undefined ], [ '😀', 0, '\ud83d' ], [ '😀', 1, '\ude00' ], [ new String('ab'), 1, 'b' ], [ new String('ab'), 2, undefined ],
    [ [ 1, 'x' ], 1, 'x' ], [ [ 1, , 2 ], 1, undefined ], [ { 1: 'one' }, 1, 'one' ], [ new Float64Array([ 1.5 ]), 0, 1.5 ], [ new Uint8Array(2), 2, undefined ]
  ]) check(`${String(x)}[${String(i)}]`, get(x, i), want);
}
Object.prototype[7] = 'inherited';
check('past the end', at('abc', 7), 'inherited');
check('past the end in a loop', atInLoop('abc', 7), 'inherited');
delete Object.prototype[7];

// characters read from two-byte strings are the same value as others
const wide = 'aжé';
check('wide character', at(wide, 0) === 'a' && at(wide, 2) === 'é' && at(wide, 1) === 'ж', true);
check('as a key', { a: 1, é: 2 }[at(wide, 0)] + { a: 1, é: 2 }[at(wide, 2)], 3);
check('in a map', new Map([ [ 'a', 1 ], [ 'ж', 2 ] ]).get(at(wide, 1)), 2);
check('joined', [ ...wide ].join('') === wide, true);

const flags = (...x) => x.map(b => b ? 1 : 0).join('');
const equal = v => flags(v === 'a', 'a' === v, v !== 'a', v == 'a', v != 'a');
const order = v => flags(v < 'a', v > 'a', v <= 'a', v >= 'a', 'a' < v, 'a' > v, 'a' <= v, 'a' >= v);
for (const [ v, wantEqual, wantOrder ] of [
  [ 'a', '11010', '00110011' ], [ 'b', '00101', '01011010' ], [ 'A', '00101', '10100101' ], [ '', '00101', '10100101' ], [ 'ab', '00101', '01011010' ],
  [ 'a\0', '00101', '01011010' ], [ '\0', '00101', '10100101' ], [ 'é', '00101', '01011010' ], [ 'ж', '00101', '01011010' ], [ 'aж', '00101', '01011010' ],
  [ 'aж'.slice(0, 1), '11010', '00110011' ], [ 'Aж'.slice(0, 1), '00101', '10100101' ], [ 'ж'.slice(1), '00101', '10100101' ],
  [ '\u0161', '00101', '01011010' ], [ '\u6100', '00101', '01011010' ], [ 97, '00101', '00000000' ], [ NaN, '00101', '00000000' ],
  [ null, '00101', '00000000' ], [ undefined, '00101', '00000000' ], [ true, '00101', '00000000' ], [ 97n, '00101', '00000000' ],
  [ [ 'a' ], '00110', '00110011' ], [ new String('a'), '00110', '00110011' ], [ {}, '00101', '10100101' ], [ { valueOf: () => 'b' }, '00101', '01011010' ]
]) {
  check(`${String(v)} equal to a`, equal(v), wantEqual);
  check(`${String(v)} next to a`, order(v), wantOrder);
}

const digit = v => flags(v < '5', v > '5', v <= '5', v >= '5', '5' < v, '5' > v, '5' <= v, '5' >= v, v === '5', v == '5');
check('number below', digit(4), '1010010100');
check('number equal', digit(5), '0011001101');
check('number above', digit(6), '0101101000');
check('bigint', digit(6n), '0101101000');
check('null as a number', digit(null), '1010010100');
let got = 'nothing';
try { order(Symbol()); } catch (e) { got = e.name; }
check('symbol', got, 'TypeError');

let calls = '';
const traced = { valueOf() { calls += 'v'; return 'b'; }, toString() { calls += 's'; return 'a'; } };
check('converted once', flags(traced > 'a', 'c' > traced, traced === 'b'), '110');
check('conversions', calls, 'vv');
