// Array.prototype.join and what uses it
let checks = 0;
const same = (got, want, what) => {
  checks++;
  if (got !== want) throw new Error(what + ': ' + JSON.stringify(got) + ' instead of ' + JSON.stringify(want));
};

// numbers
same([ 1, 2, 3 ].join(), '1,2,3', 'default separator');
same([ 1, 2, 3 ].join(undefined), '1,2,3', 'undefined as separator');
same([ 1, 2, 3 ].join(null), '1null2null3', 'null as separator');
same([ 1, 2, 3 ].join(0), '10203', 'number as separator');
same([ 0, -0, 7, -7, 10, 99, 100, 999, 1000, 9999, 10000, 12345, 99999 ].join(' '), '0 0 7 -7 10 99 100 999 1000 9999 10000 12345 99999', 'digits');
same([ 123456789, 1234567890, 4294967295, 4294967296, 9007199254740991, 9007199254740992, -9007199254740991, -9007199254740992 ].join('|'),
  '123456789|1234567890|4294967295|4294967296|9007199254740991|9007199254740992|-9007199254740991|-9007199254740992', 'large integers');
same([ 0.5, -0.25, 1.1, 3.141592653589793, 1e21, -1e21, 1e-7, 123456789012345680000, 5e-324, -1.7976931348623157e308 ].join(','),
  '0.5,-0.25,1.1,3.141592653589793,1e+21,-1e+21,1e-7,123456789012345680000,5e-324,-1.7976931348623157e+308', 'fractions and exponents');
same([ NaN, Infinity, -Infinity, 1 ].join(' '), 'NaN Infinity -Infinity 1', 'not finite');
let power = 1;
const powers = [];
let powersText = '';
for (let i = 0; i < 23; i++) {
  powers.push(power);
  powersText += (i ? ';' : '') + power;
  power *= 10;
}
same(powers.join(';'), powersText, 'powers of ten');

// more fractions than fit into the buffer on the stack
for (const count of [ 77, 78, 79, 80, 200, 3000 ]) {
  const list = [];
  let text = '';
  for (let i = 0; i < count; i++) {
    const v = i % 5 === 4 ? i : (i - 40) / 7;
    list.push(v);
    text += (i ? ', ' : '') + v;
  }
  same(list.join(', '), text, count + ' fractions');
}

// other values
same([ true, false, null, undefined, 'x', '', 12 ].join('-'), 'true-false---x--12', 'mixed');
same([ null ].join('x'), '', 'only null');
same([ undefined, undefined ].join(), ',', 'only undefined');
same([ '' ].join('x'), '', 'only an empty string');
same([].join('x'), '', 'empty array');
same([ 'one' ].join('x'), 'one', 'one string');
same([ 5 ].join('x'), '5', 'one number');
same([ 1n, 2n ** 70n, -3n ].join(), '1,1180591620717411303424,-3', 'BigInts');
same([ { toString: () => 'object' }, 'and', { valueOf: () => 1 } ].join(' '), 'object and [object Object]', 'objects');
same([ [ 1, 2 ], [ 3, [ 4, null ] ], [] ].join(';'), '1,2;3,4,;', 'nested arrays');
same([ 1, new String('two'), new Number(3) ].join(), '1,two,3', 'wrapped');

// holes
same([ , ].join('x'), '', 'one hole');
same([ 1, , 3 ].join('x'), '1xx3', 'hole');
same([ , , , ].join('ab'), 'abab', 'only holes');
same(Array(4).join('='), '===', 'repeat with one character');
same(Array(4).join('=-'), '=-=-=-', 'repeat with two characters');
same(Array(4).join(''), '', 'repeat nothing');
same(Array(4).join('\u2028'), '\u2028\u2028\u2028', 'repeat a two-byte character');
same(Array(3).join('ab\u2028'), 'ab\u2028ab\u2028', 'repeat two-byte text');
const grown = [ 'a', 'b' ];
grown.length = 5;
same(grown.join('.'), 'a.b...', 'length raised');
grown.length = 1;
same(grown.join('.'), 'a', 'length lowered');

// separators of all sizes, with text lengths around the short copies
for (let s = 0; s < 20; s++) {
  const sep = 'abcdefghijklmnopqrstuvwxyz'.slice(0, s);
  const list = [];
  let text = '';
  for (let i = 0; i < 40; i++) {
    const part = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ+*!?'.slice(0, i);
    list.push(part);
    text += (i ? sep : '') + part;
  }
  same(list.join(sep), text, 'separator of ' + s);
}

// two-byte text
same([ 'a', '\u20ac', 'b' ].join(','), 'a,\u20ac,b', 'two-byte entry');
same([ 'a', 'b' ].join('\u20ac'), 'a\u20acb', 'two-byte separator');
same([ 1, -2.5, true, null, NaN, '\u20ac\u20ac', 'xyz', -Infinity, 0 ].join(' / '), '1 / -2.5 / true /  / NaN / \u20ac\u20ac / xyz / -Infinity / 0', 'two-byte mixed');
same([ 1, -2.5, '\u20ac', 1e21 ].join('\u2028\u2029'), '1\u2028\u2029-2.5\u2028\u2029\u20ac\u2028\u20291e+21', 'two-byte entries and separator');
same([ '\u00e4', '\u00ff' ].join('\u00fc'), '\u00e4\u00fc\u00ff', 'upper half of one byte');

// program code that runs in between
const changing = [ 1, 2, 3, 4 ];
same(changing.join({ toString() { changing.length = 2; return '+'; } }), '1+2++', 'separator shortens the array');
const replaced = [ 1, 2 ];
same(replaced.join({ toString() { replaced[1] = 'new'; replaced.push(9); return '+'; } }), '1+new', 'separator changes the array');
let thrown = '';
try { [ 1, Symbol('s') ].join(); } catch (e) { thrown = e.constructor.name; }
same(thrown, 'TypeError', 'symbol as an entry');
thrown = '';
try { [ 1 ].join(Symbol('s')); } catch (e) { thrown = e.constructor.name; }
same(thrown, 'TypeError', 'symbol as separator');
const order = [];
[ { toString: () => order.push('a') }, 5, { toString: () => order.push('b') } ].join({ toString: () => (order.push('sep'), '') });
same(order.join(), 'sep,a,b', 'order of conversions');

// other receivers
same(Array.prototype.join.call({ length: 3, 0: 'x', 2: 'z' }, '-'), 'x--z', 'object');
same(Array.prototype.join.call('text', '.'), 't.e.x.t', 'string');
same(new Uint8Array([ 1, 2, 255 ]).join('-'), '1-2-255', 'typed array');
same(new Float64Array([ 1.5, -0, NaN ]).join(' '), '1.5 0 NaN', 'typed array with fractions');

// what uses it
same(String([ 1, [ 2, 3 ], 'x' ]), '1,2,3,x', 'String');
same([ 1, 2 ] + '', '1,2', 'added to a string');
same(`${[ 1.5, null ]}`, '1.5,', 'template');
same([ 3, 1 ].toString(), '3,1', 'toString');
same('a-b-c'.split('-').join('+'), 'a+b+c', 'split and join');
same([ 1, 2, 3 ].map(x => x * x).join(' '), '1 4 9', 'map and join');

// text made while joining many times
let total = 0;
for (let i = 0; i < 3000; i++) {
  const line = [ i, i / 8, 'item ' + i, i % 3 === 0, null ].join('\t');
  total += line.length;
  if (i % 1000 === 7) same(line, i + '\t' + i / 8 + '\titem ' + i + '\t' + (i % 3 === 0) + '\t', 'line ' + i);
}
same(total, 79900, 'length of all lines');

// holes and values on the prototype
const sparse = [ 1, , 3 ];
Array.prototype[1] = 'below';
same(sparse.join(), '1,below,3', 'hole with a value on the prototype');
same([ 1, , 3 ].join(), '1,below,3', 'new array with a value on the prototype');
delete Array.prototype[1];
same(sparse.join(), '1,,3', 'hole again');

console.log('ok');
