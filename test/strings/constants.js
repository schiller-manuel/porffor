// === with a constant string, for texts from every place that has some in the binary and for ones made at run time
import { kind, names, text, isText } from './constants-module.js';
const check = (got, want, what) => { if (!Object.is(got, want)) throw new Error(what + ': got ' + String(got) + ', want ' + String(want)); };
const made = s => { let r = ''; for (const c of s) r += c; return r; };
const message = f => { try { f(); } catch (e) { return e; } };
function both() {}
class Named { static method() {} get x() { return 1; } }
const wide = ('\u0100' + 'abcdefghijklm').slice(1), wideText = '\u0100bc';

for (let i = 0; i < 3; i++) {
  for (const s of [ '', 'a', 'abc', 'abcd', 'abcde', 'abcdefgh', 'abcdefghijkl', 'abcdefghijklm', 'abcdefghijklmnopqrstu' ]) {
    check(kind(s), s.length, s);
    check(kind(made(s)), s.length, 'made ' + s);
    check(kind(('\u0100' + s).slice(1)), s.length, 'cut ' + s);
    check(s === 'abcde', s.length === 5, 'here ' + s);
    check(made(s) !== 'abcde', s.length !== 5, 'made here ' + s);
  }
  // one character apart: first, in the middle, last, and only the length
  for (const s of [ 'b', 'ab', 'abd', 'bbc', 'abce', 'abcdf', 'abcdefgi', 'abcdefghijkm', 'abcdefghixklm', 'abcdefghijklmnopqrsu', 'abcdefghijklxnopqrstu', 'abcdefghijklmnopqrstv', 'abcdefghijklmnopqrstuv', 'abc\0' ]) {
    check(kind(s), -1, s);
    check(kind(made(s)), -1, 'made ' + s);
    check(kind(s + '\u0100'), -1, 'wide ' + s);
  }

  // empty ones, also at other addresses
  check(kind('abc'.slice(3)), 0, 'slice');
  check('abc'.substring(1, 1) === '', true, 'substring');
  check(wide.slice(4, 4) === '', true, 'of a wide string');
  check('a,'.split(',')[1] === '', true, 'split');
  check([ undefined, null, 0, -0, NaN, false, 0n, [], {}, Symbol('') ].some(x => x === ''), false, 'not a string');
  check([ undefined, null, 1, true, 5n, Symbol('abc'), { a: 'abc' }, [ 'abc' ], () => 'abc' ].some(x => x === 'abc'), false, 'not a string');

  const none = [ 'abc'.slice(3), wide.slice(5, 5), '', String(), String.fromCharCode(), [].join(), 'a'.repeat(0), ' \n '.trim(), 'a'.replace('a', ''), 'a'.replace(/a/, ''),
    ''.concat(''), 'x'.split('x')[0], 'x'.split(/x/)[1], ''.toUpperCase(), ''.padStart(0), JSON.parse('""'), String([]), decodeURIComponent(''), `${''}`, new Error().message,
    (() => {}).name, Symbol('').description, /x/.flags, /()/.exec('a')[0], /()/.exec('a')[1], /b(x?)/.exec('abc')[1], /(?<n>x*)b/.exec('abc').groups.n, /(x*)/.exec(wideText)[1],
    'a,,\u0100'.split(',')[1], JSON.parse('["","\u0100"]')[0], JSON.parse('{"a":""}').a, 'aa'.replaceAll('a', ''), '\u0100'.replace('\u0100', ''),
    'abc'.match(undefined)[0], 'abc'.match(/x*/g)[1], [ ...'ab'.matchAll(undefined) ][1][0], 'abc'.replace(/b(x*)/, (_, x) => x === '' ? 'yes' : 'no') === 'ayesc' ? '' : 'no' ];
  for (let k = 0; k < none.length; k++) {
    check(none[k] === '', true, 'empty ' + k);
    for (const other of none) check(none[k] === other, true, 'empty ' + k);
  }
  check(/(x)?b/.exec('abc')[1], undefined, 'no match');
  check(/(b)(c?)/.exec('ab').slice(1).join('-') === 'b-', true, 'groups');
  check(/b/.exec('abc')[0] === 'abc'[1] && /b/.exec('abc')[0] === 'b', true, 'one character');

  // two-byte strings
  check(wide === 'abcdefghijklm', true, 'wide');
  check(wide === 'abcdefghijkln', false, 'wide');
  check(wideText === '\u0100bc', true, 'wide constant');
  check(wideText === 'abc', false, 'wide constant');
  check('\0bc' === wideText, false, 'wide constant');

  // single characters are kept in a table
  check('xyz'[1] === 'y', true, 'char');
  check('xyz'.charAt(2) === 'z', true, 'charAt');
  check(String.fromCharCode(120) === 'x', true, 'fromCharCode');
  check(made('y') === 'y' && 'y' === 'xyz'[1], true, 'made char');
  check('é' === 'caf\xe9'[3], true, 'Latin-1');
  check(('xyz'[0] === 'y') || ('xyz'[0] === 'xy'), false, 'char');

  // names of functions, error names and messages, numbers and types as text
  check(both.name === 'both', true, 'function');
  check(names[0] === 'both' && names[0] === both.name, true, 'function there');
  check(names[1] === 'there', true, 'function there');
  check(Named.name === 'Named' && Named.method.name === 'method', true, 'class');
  check(Object.keys.name === 'keys' && Math.max.name === 'max', true, 'builtin');
  check(message(() => { throw new RangeError('one text in both modules'); }).message === text, true, 'message');
  check(message(() => new Array(-i - 1)).message === 'Invalid array length', true, 'builtin message');
  check(message(() => null.x).name === 'TypeError', true, 'error name');
  check(message(() => null.x).constructor.name === 'TypeError', true, 'error class');
  check(String(12) === '12' && 12 + '' === '12' && '12' === `${12}`, true, 'number');
  check(String(true) === 'true' && String(null) === 'null' && String(undefined) === 'undefined', true, 'text of a value');
  check(Object.keys({ both: 1, x: 2 })[0] === 'both', true, 'key');
  check(JSON.parse('{"kind":"abcde"}').kind === 'abcde', true, 'JSON');
  check(isText(text) && text === 'one text in both modules' && isText(made(text)), true, 'other module');
  check(isText('one text in both module'), false, 'other module');
  check([ typeof i, typeof text ].join() === 'number,string', true, 'typeof');
  switch (made('two')) {
    case 'one': check(1, 2, 'switch'); break;
    case 'two': break;
    default: check(0, 2, 'switch');
  }
}

console.log('ok');
