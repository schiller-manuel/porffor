// String.prototype.replace with regular expressions: callbacks, templates and lastIndex
const check = (value, expected) => {
  if (value !== expected) throw new Error('expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(value));
};

check('some_snake_case'.replace(/_([a-z])/g, (m, c) => c.toUpperCase()), 'someSnakeCase');
check('aXbXc'.replace(/x/i, (...a) => a.length + ':' + a.join('/')), 'a3:X/1/aXbXcbXc');
check('aXbXc'.replace(/x/gi, (...a) => a.length + ':' + a.join('/')), 'a3:X/1/aXbXcb3:X/3/aXbXcc');
check('2024-05-06'.replace(/(\d+)-(\d+)-(\d+)/, (m, a, b, c, i, s) => [ c, b, a, i, s ].join('.')), '06.05.2024.0.2024-05-06');
check('2024-05-06'.replace(/(?<y>\d+)-(?<m>\d+)-(\d+)/, (m, a, b, c, i, s, g) => [ c, b, a, i, s, JSON.stringify(g) ].join('.')), '06.05.2024.0.2024-05-06.{"y":"2024","m":"05"}');
check('a1b2'.replace(/(?<n>\d)/g, (m, a, i, s, g) => g.n + Object.getPrototypeOf(g) + i), 'a1null1b2null3');
check('abc'.replace(/(x)?b/, (m, a) => typeof a), 'aundefinedc');
check('abc'.replace(/b/, function () { return arguments.length + typeof this; }), 'a3objectc');

// empty matches
check('abc'.replace(/(?:)/g, '-'), '-a-b-c-');
check('abc'.replace(/(?:)/g, (m, i) => i), '0a1b2c3');
check('a\u{1F600}b'.replace(/(?:)/gu, '-'), '-a-\ud83d\ude00-b-');
check('a\u{1F600}b'.replace(/(?:)/gu, (m, i) => i), '0a1\ud83d\ude003b4');
check(''.replace(/(?:)/g, () => 'x'), 'x');

// templates
check('some_snake_case'.replace(/_([a-z])/g, '[$1|$&|$`|$\'|$$|$2|$0|$01|$10|$00|$]'), 'some[s|_s|some|nake_case|$|$2|$0|s|s0|$00|$]nake[c|_c|some_snake|ase|$|$2|$0|c|c0|$00|$]ase');
check('some_snake_case'.replace(/_(?<l>[a-z])/g, '<$<l>|$<x>|$<l|$1>'), 'some<s||nake<c||ase');
check('some_snake_case'.replace(/_([a-z])/g, '<$<l>|$1>'), 'some<$<l>|s>nake<$<l>|c>ase');
check('abc'.replace(/(x)?b/g, '[$1]'), 'a[]c');
check('abcdefghijkl'.replace(/(a)(b)(c)(d)(e)(f)(g)(h)(i)(j)(k)/, '$11$10$1$12$011$99'), 'kjaa2a1i9l');
check('abc'.replace(/b/, '$'), 'a$c');
check('abc'.replace(/b/, '$$'), 'a$c');
check('abc'.replace(/b/, ''), 'ac');
check('2024-05-06'.replace(/(\d+)-(\d+)-(\d+)/, '$3.$2.$1'), '06.05.2024');

// two-byte strings on either side
check('abc'.replace(/b/, () => '\u{1F600}'), 'a\ud83d\ude00c');
check('abcabc'.replace(/b/g, (m, i) => i > 2 ? 'x' : '\u{1F600}'), 'a\ud83d\ude00caxc');
check('\u1234abc\u1234'.replace(/b/g, m => m + m), '\u1234abbc\u1234');
check('\u1234abc\u1234'.replace(/(b)/g, '$1$1$`'), '\u1234abb\u1234ac\u1234');
check('abc'.replace(/(b)/, '\u{1F600}$1'), 'a\ud83d\ude00bc');

// nothing to replace, and results that aren't strings
check('abc'.replace(/z/, () => 1), 'abc');
check('abc'.replace(/b/, () => {}), 'aundefinedc');
check('abc'.replace(/b/, () => 12.5), 'a12.5c');
check('abc'.replace(/b/, () => ({ toString: () => 'obj' })), 'aobjc');

// pieces cut out, and empty matches that change nothing
check('  a b  '.replace(/^\s*|\s*$/g, ''), 'a b');
check('a b'.replace(/^\s*|\s*$/g, ''), 'a b');
check(' a\u1234 '.replace(/^\s*|\s*$/g, ''), 'a\u1234');
check('a\u1234'.replace(/^\s*|\s*$/g, ''), 'a\u1234');
check('abxxbaxb'.replace(/x*/g, ''), 'abbab');
check('\u1234bxxbaxb'.replace(/x*/g, ''), '\u1234bbab');
check('abxxba'.replace(/x*/g, '[$&$`]'), '[]a[a]b[xxab][abxx]b[abxxb]a[abxxba]');
check('a\u{1F600}xb'.replace(/x*/gu, ''), 'a\ud83d\ude00b');
check('xxx'.replace(/x/g, '') + 'xxx'.replace(/x*/g, '') + ''.replace(/x*/g, ''), '');
check('axxb'.replace(/x*/, '') + 'xxb'.replace(/x*/, ''), 'axxbb');

// output much longer than the input
check('x'.repeat(40).replace(/x/g, (m, i) => i % 10 ? '' : 'a longer piece of text ' + i), 'a longer piece of text 0a longer piece of text 10a longer piece of text 20a longer piece of text 30');
check('x'.repeat(100).replace(/x/g, '$&$`').length, 5050);
check('abcabc'.replace(/b/g, m => 'bb'.replace(/b/g, n => m + n + 'aba'.replace(/a/g, '$&$&'))), 'abbaabaabbaabaacabbaabaabbaabaac');

// sticky starts at lastIndex, global at 0
const y = /a/y;
y.lastIndex = 1;
check('aabaa'.replace(y, 'x') + y.lastIndex, 'axbaa2');
check('aabaa'.replace(y, 'x') + y.lastIndex, 'aabaa0');
check('aabaa'.replace(y, () => y.lastIndex) + y.lastIndex, '1abaa1');
y.lastIndex = 1e9;
check('aaaa'.replace(y, 'x') + y.lastIndex, 'aaaa0');
const gy = /a/gy;
gy.lastIndex = 1;
check('aabaa'.replace(gy, 'x') + gy.lastIndex, 'xxbaa0');
check('aabaa'.replace(gy, () => 'y' + gy.lastIndex) + gy.lastIndex, 'y0y0baa0');
const empty = /x*/g;
empty.lastIndex = 2;
check('axb'.replace(empty, '') + empty.lastIndex, 'ab0');
empty.lastIndex = 2;
check('axb'.replace(empty, () => '') + empty.lastIndex, 'ab0');
const emptyY = /x*/y;
emptyY.lastIndex = 1;
check('axxb'.replace(emptyY, '') + emptyY.lastIndex, 'ab3');
check('axxb'.replace(emptyY, '') + emptyY.lastIndex, 'axxb3');

// a callback can't change what is replaced
const g = /a(.)/g;
g.lastIndex = 3;
check('abacad'.replace(g, (m, c) => {
  g.compile('b(x)(y)');
  g.lastIndex = 2;
  return c;
}) + g.lastIndex, 'bcd2');

// but one that throws ends it
let calls = 0;
try {
  'aaa'.replace(/a/g, () => {
    if (++calls === 2) throw 'stop';
  });
} catch (e) {
  check(e, 'stop');
}
check(calls, 2);

// own properties and a replaced exec are used
const own = /a/;
own.exec = () => ({ 0: 'bc', index: 1, length: 2, 1: 'cap', groups: { n: 'name' } });
check('abcd'.replace(own, '[$&$1$<n>]'), 'a[bccapname]d');
check('abcd'.replace(own, (...a) => a.length), 'a5d');
const { exec } = RegExp.prototype;
let execs = 0;
Object.defineProperty(RegExp.prototype, 'exec', { value: function (s) { execs++; return exec.call(this, s); }, configurable: true, writable: true });
check('aba'.replace(/a/g, 'x') + execs, 'xbx3');
