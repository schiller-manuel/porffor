// operators on values of any type: numbers take one check for both sides, all else the way through ToNumeric
// (no BigInts in here, operators-bigint.js runs this file again in a program that has some)
const show = x => typeof x === 'string' ? `'${x}'` : Object.is(x, -0) ? '-0' : typeof x === 'object' && x ? 'object' : typeof x + ' ' + String(x);
export const same = (what, got, want) => { if (!Object.is(got, want)) throw new Error(`${what}: got ${show(got)}, want ${show(want)}`); };

// NaNs with other bits than the usual one
const bits = new Uint32Array([ 0xffffffff, 0xffffffff, 1, 0x7ff00000, 7, 0xfffff007, 0xffffffff, 0x7fffffff ]);
const nans = [ ...new Float64Array(bits.buffer), new Float32Array(bits.buffer)[0], new DataView(bits.buffer).getFloat64(0) ];

const text = [ 'a', 'bc' ].join('');
export const values = [ 0, -0, 1, -1, 2.5, 5, 4294967295, 2147483648, -2147483649, 1e300, Infinity, -Infinity, NaN, ...nans,
  true, false, null, undefined, '', '5', text, ' 7 ', { valueOf: () => 5 }, { toString: () => 'abc' }, [], [ 1 ], {} ];

const ops = {
  '-': [ (a, b) => a - b, (a, b) => Number(a) - Number(b), a => a - 5, a => 5 - a ],
  '*': [ (a, b) => a * b, (a, b) => Number(a) * Number(b), a => a * 5, a => 5 * a ],
  '/': [ (a, b) => a / b, (a, b) => Number(a) / Number(b), a => a / 5, a => 5 / a ],
  '%': [ (a, b) => a % b, (a, b) => Number(a) % Number(b), a => a % 5, a => 5 % a ],
  '**': [ (a, b) => a ** b, (a, b) => Number(a) ** Number(b), a => a ** 5, a => 5 ** a ],
  '&': [ (a, b) => a & b, (a, b) => Number(a) & Number(b), a => a & 5, a => 5 & a ],
  '|': [ (a, b) => a | b, (a, b) => Number(a) | Number(b), a => a | 5, a => 5 | a ],
  '^': [ (a, b) => a ^ b, (a, b) => Number(a) ^ Number(b), a => a ^ 5, a => 5 ^ a ],
  '<<': [ (a, b) => a << b, (a, b) => Number(a) << Number(b), a => a << 5, a => 5 << a ],
  '>>': [ (a, b) => a >> b, (a, b) => Number(a) >> Number(b), a => a >> 5, a => 5 >> a ],
  '>>>': [ (a, b) => a >>> b, (a, b) => Number(a) >>> Number(b), a => a >>> 5, a => 5 >>> a ]
};
for (const op in ops) {
  const [ general, known, right, left ] = ops[op];
  for (const a of values) {
    for (const b of values) same(`${show(a)} ${op} ${show(b)}`, general(a, b), known(a, b));
    same(`${show(a)} ${op} 5`, right(a), known(a, 5));
    same(`5 ${op} ${show(a)}`, left(a), known(5, a));
  }
}

// to the power of 0 even NaN gives 1
for (const n of values) {
  const want = Number(n) === 0 ? 1 : NaN;
  same(`NaN ** ${show(n)}`, NaN ** n, want);
  same(`undefined ** ${show(n)}`, undefined ** n, want);
}

// + joins as soon as one side is text after ToPrimitive
const add = (a, b) => a + b, primitive = x => typeof x === 'object' && x ? x.valueOf() !== x ? x.valueOf() : x.toString() : x;
const isText = x => typeof x === 'string';
for (const a of values) for (const b of values) {
  const p = primitive(a), q = primitive(b);
  const want = isText(p) || isText(q) ? `${p}${q}` : Number(p) + Number(q);
  same(`${show(a)} + ${show(b)}`, add(a, b), want);
  let x = a; x += b;
  same(`${show(a)} += ${show(b)}`, x, want);
  const o = { x: a, 1: a }, list = [ a ], dict = { __proto__: null, [text]: a };
  o.x += b; o[1] += b; list[0] += b; dict[text] += b;
  for (const got of [ o.x, o[1], list[0], dict[text] ]) same(`element ${show(a)} += ${show(b)}`, got, want);
}

// = equal and in both <= and >=, < and > as they say, ! only equal, ~ only <= and >=, . none of them
const signs = (a, b) => (a == b ? 16 : 0) + (a < b ? 8 : 0) + (a > b ? 4 : 0) + (a <= b ? 2 : 0) + (a >= b ? 1 : 0);
const names = { 19: '=', 10: '<', 5: '>', 16: '!', 3: '~', 0: '.' };
export const relations = list => list.map(a => list.map(b => names[signs(a, b)] ?? '?').join(''));
export const checkRows = (got, want) => got.forEach((row, i) => same('comparisons of value ' + i, row, want[i]));
const compared = values.filter((x, i) => i < 14 || i > 18);
checkRows(relations(compared), [
  '==<><<<<><<>..<=~.=<.<<.=<.', '==<><<<<><<>..<=~.=<.<<.=<.', '>>=><<<<><<>..=>>.><.<<.>=.', '<<<=<<<<><<>..<<<.<<.<<.<<.',
  '>>>>=<<<><<>..>>>.><.<<.>>.', '>>>>>=<<><<>..>>>.>=.<=.>>.', '>>>>>>=>><<>..>>>.>>.>>.>>.', '>>>>>><=><<>..>>>.>>.>>.>>.',
  '<<<<<<<<=<<>..<<<.<<.<<.<<.', '>>>>>>>>>=<>..>>>.>>.>>.>>.', '>>>>>>>>>>=>..>>>.>>.>>.>>.', '<<<<<<<<<<<=..<<<.<<.<<.<<.',
  '...........................', '...........................', '>>=><<<<><<>..=>>.><.<<.>=.', '==<><<<<><<>..<=~.=<.<<.=<.',
  '~~<><<<<><<>..<~=!~<.<<.~<.', '................!!.........', '==<><<<<><<>..<=~.=<<<<<=<<', '>>>>>=<<><<>..>>>.>=<>=<>><',
  '..................>>=>.=>>>', '>>>>>><<><<>..>>>.><<=><><<', '>>>>>=<<><<>..>>>.>=.<=.>>.', '..................>>=>.=>>>',
  '==<><<<<><<>..<=~.=<<<<<=<<', '>>=><<<<><<>..=>>.><<><<>=<', '..................>><>.<>>='
]);

// with a known side they give the same as without one
const eq = (a, b) => a == b, strict = (a, b) => a === b, less = (a, b) => a < b, atMost = (a, b) => a <= b, more = (a, b) => a > b, atLeast = (a, b) => a >= b;
export const checkKnown = a => {
  const what = show(a);
  same(what + ' == 5', a == 5, eq(a, 5)); same('5 == ' + what, 5 == a, eq(5, a)); same(what + ' != 0', a != 0, !eq(a, 0));
  same(what + ' === 5', a === 5, strict(a, 5)); same('5 === ' + what, 5 === a, strict(5, a)); same(what + ' !== 0', a !== 0, !strict(a, 0));
  same(what + ' === NaN', a === NaN, false); same(what + ' == NaN', a == NaN, false);
  same(what + " == 'abc'", a == 'abc', eq(a, text)); same(what + " === 'abc'", a === 'abc', strict(a, text)); same(what + " === ''", a === '', strict(a, ''));
  same(what + ' == null', a == null, eq(a, null)); same(what + ' == undefined', a == undefined, eq(a, null));
  same(what + ' === null', a === null, strict(a, null)); same(what + ' === undefined', a === undefined, strict(a, undefined));
  same(what + ' == true', a == true, eq(a, true)); same(what + ' === true', a === true, strict(a, true)); same(what + ' === false', a === false, strict(a, false));
  same(what + ' < 5', a < 5, less(a, 5)); same('5 < ' + what, 5 < a, less(5, a)); same(what + ' > 5', a > 5, more(a, 5)); same('5 > ' + what, 5 > a, more(5, a));
  same(what + ' <= 5', a <= 5, atMost(a, 5)); same('5 <= ' + what, 5 <= a, atMost(5, a)); same(what + ' >= 5', a >= 5, atLeast(a, 5)); same('5 >= ' + what, 5 >= a, atLeast(5, a));
};
values.forEach(checkKnown);

// === never converts
values.forEach((a, i) => values.forEach((b, j) => {
  const zeros = i < 2 && j < 2, nan = a !== a;
  same(`${show(a)} === ${show(b)}`, a === b, (i === j || zeros) && !nan);
  same(`${show(a)} !== ${show(b)}`, a !== b, !((i === j || zeros) && !nan));
}));
same('equal text', text === 'abc', true);
same('longer text', text === 'abcd', false);
same('two-byte text', text === 'ab\u0416', false);

// unary
export const checkUnary = a => {
  const what = show(a), n = Number(a);
  same('-' + what, -a, 0 - n === 0 ? (Object.is(n, 0) ? -0 : 0) : 0 - n);
  same('+' + what, +a, n);
  same('~' + what, ~a, n ^ -1);
  let x = a; same(what + '++', x++, n); same('after ' + what + '++', x, n + 1);
  x = a; same('++' + what, ++x, n + 1);
  x = a; same(what + '--', x--, n); same('after ' + what + '--', x, n - 1);
  x = a; x++; same('++ alone on ' + what, x, n + 1);
  x = a; x--; same('-- alone on ' + what, x, n - 1);
  const o = { x: a }; o.x++; same('property ++ on ' + what, o.x, n + 1); same('property -- on ' + what, --o.x, n + 1 - 1);
};
values.forEach(checkUnary);

// truthy or not
const falsy = x => x === 0 || x !== x || x === '' || x === null || x === undefined || x === false;
export const checkTruthy = (a, want = !falsy(a)) => {
  const what = 'truth of ' + show(a);
  same(what, a ? 1 : 2, want ? 1 : 2);
  same(what, !a, !want);
  same(what, !!a, want);
  same(what, a && 'and', want ? 'and' : a);
  same(what, a || 'or', want ? a : 'or');
  let n = 0;
  for (let x = a; x; x = null) n++;
  while (a) { n++; break; }
  if (a) n++; else n--;
  same(what, n, want ? 3 : -1);
};
values.forEach(a => checkTruthy(a));

// both sides are read before the first one converts, then left before right
let log = '', outer = 1;
const says = (name, value, then) => ({ valueOf() { log += name; then?.(); return value; } });
const order = {
  '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b, '%': (a, b) => a % b, '+': (a, b) => a + b, '&': (a, b) => a & b, '|': (a, b) => a | b,
  '^': (a, b) => a ^ b, '<<': (a, b) => a << b, '>>': (a, b) => a >> b, '>>>': (a, b) => a >>> b, '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b
};
for (const op in order) {
  log = '';
  same('result of ' + op, order[op](says('a', 12), says('b', 5)), order[op](12, 5));
  same('order of ' + op, log, 'ab');
  log = '';
  try { order[op](says('a', 1, () => { throw 'thrown'; }), says('b', 5)); } catch (e) { log += e; }
  same('throwing in ' + op, log, 'athrown');
  log = '';
  try { order[op](Symbol(), says('b', 5)); } catch (e) { log += e.name; }
  // relational operators and + get the primitives of both sides first
  same('symbol in ' + op, log, '<=>=+'.includes(op) && op !== '=' ? 'bTypeError' : 'TypeError');
}
const changes = () => { outer = 1; return says('', 12, () => { outer = 100; }); };
same('- reads first', changes() - outer, 11); same('- reads first', (outer = 1, outer - changes()), -11);
same('| reads first', changes() | outer, 13); same('| reads first', outer | changes(), 100 | 12);
same('>> reads first', changes() >> outer, 6); same('< reads first', changes() < outer, false); same('== reads first', changes() == outer, false);
same('+ reads first', changes() + outer, 13); same('* reads first', changes() * outer, 12); same('% reads first', changes() % outer, 0);
same('-x then y', -changes() + outer, 88); same('~x then y', ~changes() + outer, 87);

// chains, where a NaN of an inner operation reaches an outer one
const chain = (a, b, c, d) => a * b + c * d - (a - b) / (c - d) % 7;
for (const a of [ 1, NaN, '3', undefined, Infinity ]) for (const b of [ 2, -Infinity, null, true ]) for (const c of [ 0, '4', {} ])
  same('chain', chain(a, b, c, 5), Number(a) * Number(b) + Number(c) * 5 - (Number(a) - Number(b)) / (Number(c) - 5) % 7);

// what arithmetic leaves behind is a plain NaN, also from odd ones
for (const x of nans) for (const y of [ x + 1, x - undefined, x * 'a', 1 / x, x % x, -x, +x, Math.max(x, 1), [ x ][0], { x }.x, (() => x)() ]) {
  same('type of a NaN', typeof y, 'number');
  same('text of a NaN', String(y), 'NaN');
  same('truth of a NaN', y ? 1 : 0, 0);
  same('map key', new Map([ [ NaN, 1 ] ]).get(y), 1);
}

console.log('ok');
