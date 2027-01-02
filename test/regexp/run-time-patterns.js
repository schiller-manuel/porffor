// patterns only known at run time: the matcher reads the code that is made of them, in texts of bytes and in wider ones
const check = (got, want, what) => { if (got !== want) throw new Error(what + ': got ' + got + ', want ' + want); };
const cut = String(Date.now()).slice(99);
const show = m => m === null ? 'none' : m.index + ' ' + [ ...m ].map(x => x === undefined ? '-' : x.length < 30 ? `<${x}>` : `<${x.length}>`).join('');

// source, flags, text, where it matches and what the groups took
const cases = [
  // runs of one character or class, greedy and lazy, with and without something that ends them
  [ 'a+b', '', 'aac aaab', '4 <aaab>' ],
  [ 'a{2,3}', '', 'a aaaa', '2 <aaa>' ],
  [ 'a{2,3}?b', '', 'ab aaaab', '4 <aaab>' ],
  [ '[a-c]+c', '', 'abcabca', '0 <abcabc>' ],
  [ '[a-c]{2,}?c', '', 'abcabca', '0 <abc>' ],
  [ '(.*)(c+)', '', 'a\nabccabc\nc', '2 <abccabc><abccab><c>' ],
  [ '(.*?)(c+)$', '', 'abccabcc', '0 <abccabcc><abccab><cc>' ],
  [ '([^]*)c', '', 'abc\nc\n', '0 <abc\nc><abc\n>' ],
  [ '[^;]*;', '', 'ab;cd;', '0 <ab;>' ],
  [ '([^;]+?)(;+)$', '', 'ab;cd;;', '3 <cd;;><cd><;;>' ],
  [ '"[^"]{0,2}"', '', '"abc"de"', '4 <"de">' ],
  [ 'a*a*(a*)b', '', 'aaaacaab', '5 <aab><>' ],
  [ '[^x\\u0100]+x', '', 'ab\u0100cdx', '3 <cdx>' ],
  [ '([\\u0100-\\u0110b]*)\\u0105', '', 'ab\u0101\u0105\u0105b', '1 <b\u0101\u0105\u0105><b\u0101\u0105>' ],
  [ '(\\u0105{2,}?)(\\u0105*)', '', '\u0105b\u0105\u0105\u0105', '2 <\u0105\u0105\u0105><\u0105\u0105><\u0105>' ],
  [ '-[ab][^x]', '', '-\u0130c -bc', '4 <-bc>' ],
  // runs that have to give characters back, and some that don't
  [ 'a+(?!b)', '', 'aab', '0 <a>' ],
  [ 'a+b*a', '', 'caaa', '1 <aaa>' ],
  [ 'a*^a', '', 'aab', '0 <a>' ],
  [ '(?:a+){9}', '', 'a'.repeat(12), '0 <aaaaaaaaaaaa>' ],
  [ 'a+(?:ab|ac){4}', '', 'aabacabac', '0 <aabacabac>' ],
  [ '\\w+\\B', '', 'ab', '0 <a>' ],
  [ '[a-]+\\b', '', 'a--', '0 <a>' ],
  [ '[a\\u0101]+\\b', '', 'a\u0101', '0 <a>' ],
  [ '[^]+^', 'm', 'a\nb', '0 <a\n>' ],
  [ '(.+)(.)', 'u', 'a\u{1F600}\u{1F602}', '0 <a\ud83d\ude00\ud83d\ude02><a\ud83d\ude00><\ud83d\ude02>' ],
  [ '([\\u{1F600}-\\u{1F602}]+)\\u{1F602}', 'u', '\u{1F600}\u{1F602}\u{1F602}a', '0 <\ud83d\ude00\ud83d\ude02\ud83d\ude02><\ud83d\ude00\ud83d\ude02>' ],
  // words and choices, decided by the next character or not
  [ '(\\w+)@example\\.com', '', 'me@exampl.com you@example.com', '14 <you@example.com><you>' ],
  [ 'x(?:foo|bar|baz|qux)y', '', 'xfooxbazy', '4 <xbazy>' ],
  [ '(?:one|two|three|four)+!', '', 'onetwothre threefour!', '11 <threefour!>' ],
  [ '(?:a|b)*c', '', 'abdbac', '3 <bac>' ],
  [ '(ab|ac|a)*d', '', 'abacaad', '0 <abacaad><a>' ],
  [ '(a|ab)(c|bcd)(d*)', '', 'abcd', '0 <abcd><a><bcd><>' ],
  [ '(?:a|\\xe9|\\u0100)*$', '', 'ba\xe9\u0100a', '1 <a\u00e9\u0100a>' ],
  [ '(?:\\u0100|\\u0200)+x', '', '\u0100\u0200\u0100x', '0 <\u0100\u0200\u0100x>' ],
  [ '(?:b|$)+', '', 'abb', '1 <bb>' ],
  [ '(?:a|$)(?:b|$)', '', 'acab', '2 <ab>' ],
  [ 'a(?:b|$)', '', 'aca', '2 <a>' ],
  [ 'a(?:$|b)', '', 'aca', '2 <a>' ],
  [ 'a(?:$b|$)', '', 'aca', '2 <a>' ],
  [ '(?:\\u0100b|ac)+x', '', '\u0100bacx', '0 <\u0100bacx>' ],
  [ '(?:\\u0100b|\\u0200c)+x', '', '\u0100b\u0200cx', '0 <\u0100b\u0200cx>' ],
  [ '^(?:a*b|c)+$', '', 'bcab', '0 <bcab>' ],
  // loops: groups start again in each round, empty rounds end them
  [ '(?:(a)|b)*', '', 'ab', '0 <ab>-' ],
  [ '(z)((a+)?(b+)?(c))*', '', 'zaacbbbcac', '0 <zaacbbbcac><z><ac><a>-<c>' ],
  [ '(a*)*b', '', 'aacaab', '3 <aab><aa>' ],
  [ '(?:a?)*?b', '', 'caab', '1 <aab>' ],
  [ '(?:a*?)+$', '', 'baa', '1 <aa>' ],
  [ '(?:(a)|(b)|(c)){2}?', '', 'xabc', '1 <ab>-<b>-' ],
  [ '(?:ab){2,3}', '', 'ab ababababab', '3 <ababab>' ],
  [ '(?:a|bc){2,3}?d', '', 'adabcad', '2 <abcad>' ],
  [ '(?:(\\w)(\\d)?){3}', '', 'a1b2cd', '0 <a1b2c><c>-' ],
  [ '((a|b){2}){2}', '', 'ababa', '0 <abab><ab><b>' ],
  [ '(?:x{0,2}){3}y', '', 'xxxxxxxy', '1 <xxxxxxy>' ],
  [ '(?:ab){1,3}?', '', 'ababab', '0 <ab>' ],
  [ '^(a|){3}b', '', 'ab', '0 <ab><>' ],
  [ '(?:a?)*?bc', '', 'abbc', '2 <bc>' ],
  // back references
  [ '(a+)\\1b', '', 'aaab', '1 <aab><a>' ],
  [ '(ab)\\1', 'i', 'abaAbAB', '3 <AbAB><Ab>' ],
  [ '(\\xe9)\\1', 'i', '\xe9e\xc9\xe9', '2 <\u00c9\u00e9><\u00c9>' ],
  [ '(\\u0101)\\1', 'i', '\u0101\u0100', '0 <\u0101\u0100><\u0101>' ],
  [ '(\\u017f)\\1', 'iu', '\u017fs', '0 <\u017fs><\u017f>' ],
  [ '\\1(a)(b)?\\2c', '', 'aac', '1 <ac><a>-' ],
  [ '(?<=\\1(a))b', '', 'abaab', '4 <b><a>' ],
  [ '(?:(?<q>\')|(?<q>"))x\\k<q>', '', `'x" "x"`, '4 <"x">-<">' ],
  [ '(a*)*\\1b', '', 'aaab', '0 <aaab><a>' ],
  [ '(\\u{10400})\\1', 'iu', '\u{10400}\u{10428}', '0 <\ud801\udc00\ud801\udc28><\ud801\udc00>' ],
  [ '(?<=c\\1(a))b', '', 'aabcaab', '6 <b><a>' ],
  // ends of lines and words
  [ '^b', 'm', 'ab\nb', '3 <b>' ],
  [ 'b$', 'm', 'ba\nab\u2028', '4 <b>' ],
  [ 'b$', '', 'b\nab', '3 <b>' ],
  [ '\\bfoo\\b', '', 'afoo foob foo', '10 <foo>' ],
  [ '\\Boo\\b', '', 'oo fool foo', '9 <oo>' ],
  [ '\\b\\u017f\\b', 'iu', '\u017fa-\u017f', '3 <\u017f>' ],
  [ '\\b\\u017f', 'i', '-\u017f', 'none' ],
  // looks ahead and behind
  [ '(?=(a+))a*b\\1', '', 'baaabac', '3 <aba><a>' ],
  [ '(.*?)a(?!(a+)b\\2c)\\2(.*)', '', 'baaabaac', '0 <baaabaac><ba>-<abaac>' ],
  [ '(?!foo)\\w+', '', 'foobar', '1 <oobar>' ],
  [ '(?<!a|b)c', '', 'acbcc', '4 <c>' ],
  [ '(?<=(\\d+)(\\d+))$', '', '1053', '4 <><1><053>' ],
  [ '(?<=a{2,3}?(b|bc))d', '', 'abdaabcd', '7 <d><bc>' ],
  [ '(?<=([^b]*?)b(?:x|y)*)z', '', 'aabxyxz', '6 <z><>' ],
  [ '(?<=(?:\\u{1F600}|b){2})a', 'u', '\u{1F600}ab\u{1F600}a', '6 <a>' ],
  [ '(?<=^|,)([^,]*)(?=,x|$)', '', 'ab,cd,x,', '3 <cd><cd>' ],
  [ '(?:(?=(a))ab|ac)', '', 'ac', '0 <ac>-' ],
  [ '(?=(a|ab))ab\\1$', '', 'abab', 'none' ],
  [ '(?<=(..)(.+))$', '', 'abcd', '4 <><ab><cd>' ],
  [ '(?<=(.)(.+))$', 'u', '\u{1F600}a\u{1F602}', '5 <><\ud83d\ude00><a\ud83d\ude02>' ],
  // whole characters
  [ '^.$', 'u', '\u{1F600}', '0 <\ud83d\ude00>' ],
  [ '^.$', '', '\u{1F600}', 'none' ],
  [ '[^a]{2}', 'u', 'a\u{1F600}\u{1F601}', '1 <\ud83d\ude00\ud83d\ude01>' ],
  [ '[\\u{1F600}-\\u{1F602}]+', 'u', '\u{1F5FF}\u{1F600}\u{1F602}\u{1F603}', '2 <\ud83d\ude00\ud83d\ude02>' ],
  [ '\\u{1F600}{2,}?b', 'u', '\u{1F600}b\u{1F600}\u{1F600}\u{1F600}b', '3 <\ud83d\ude00\ud83d\ude00\ud83d\ude00b>' ],
  [ '\\ud83d', 'u', '\u{1F600}', 'none' ],
  [ '\\ud83d', '', '\u{1F600}', '0 <\ud83d>' ],
  [ '[^\\u{1F600}]', 'u', '\u{1F600}\ude00', '2 <\ude00>' ],
  // without case
  [ '\\xc9+', 'i', 'a\xe9\xc9', '1 <\u00e9\u00c9>' ],
  [ '[a-c]+D', 'i', 'xAbCd', '1 <AbCd>' ],
  [ '\\xb5', 'i', '\u03bc', '0 <\u03bc>' ],
  [ '\\xdf', 'iu', '\u1e9e', '0 <\u1e9e>' ],
  [ '\\xdf', 'i', '\u1e9e', 'none' ],
  [ '^\\w+$', 'iu', '\u017f\u212a', '0 <\u017f\u212a>' ],
  [ '[^k]', 'iu', '\u212aa', '1 <a>' ],
  // what can't match, and what is longer than the text
  [ '[]', '', 'a', 'none' ],
  [ 'a[]|b', '', 'ab', '1 <b>' ],
  [ '(?!)', '', 'a', 'none' ],
  [ 'a{3}', '', 'aa', 'none' ],
  [ 'a{4294967296}|b', '', 'aab', '2 <b>' ],
  [ '(?:a{65536}){65536}|b', '', 'aab', '2 <b>' ],
  // more than 65535 times
  [ '^a{65536,}b', '', 'a'.repeat(70000) + 'b', '0 <70001>' ],
  [ '^a{65536}', '', 'a'.repeat(70000), '0 <65536>' ],
  [ '^(?:a|b){65537}$', '', 'ab'.repeat(32768) + 'a', '0 <65537>' ],
  [ '^(?:a|b){65538}', '', 'ab'.repeat(32768) + 'a', 'none' ],
  [ '^[ab]{3,65539}?c', '', 'ab'.repeat(32768) + 'aaac', '0 <65540>' ],
  // many places to come back to
  [ '(a|ab)*c', '', 'ab'.repeat(50000) + 'c', '0 <100001><ab>' ],
  [ '(?:.|\\n)*?x', '', 'y\n'.repeat(50000) + 'x', '0 <100001>' ],
  [ '(?:(a)|(b)|(c))*?d', '', 'abc'.repeat(30000) + 'd', '0 <90001>--<c>' ]
];
cases.forEach(([ source, flags, text, want ]) => {
  const re = new RegExp(source + cut, flags + cut);
  check(show(re.exec(text)), want, re + ' on ' + text.slice(0, 30));
  check(show(re.exec(('\u1234' + text).slice(1))), want, re + ' on wide ' + text.slice(0, 30));
});

// flags, place to start from, where it matches and where the next search starts
const later = [
  [ 'b+', 'y', 'abbb', 1, '1 <bbb> 4' ],
  [ 'b+', 'y', 'abbb', 0, 'none 0' ],
  [ 'b+', 'gy', 'abbb', 2, '2 <bb> 4' ],
  [ 'a|b', 'y', 'cab', 2, '2 <b> 3' ],
  [ '^b', 'y', 'ab', 1, 'none 0' ],
  [ '^b', 'my', 'a\nb', 2, '2 <b> 3' ],
  [ '(?<=a)b', 'y', 'ab', 1, '1 <b> 2' ],
  [ '\\bb', 'g', 'ab b', 1, '3 <b> 4' ],
  [ 'b$', 'g', 'bab', 1, '2 <b> 3' ],
  [ 'b', 'g', 'ab', 2, 'none 0' ],
  [ '', 'g', 'ab', 2, '2 <> 2' ],
  [ '', 'g', 'ab', 3, 'none 0' ],
  [ '^a|b', 'g', 'aab', 1, '2 <b> 3' ],
  [ '^a', 'g', 'aab', 1, 'none 0' ],
  [ '(a)|b', 'gd', 'cba', 1, '1 <b>- 2' ],
  [ '.', 'gu', '\u{1F600}a', 2, '2 <a> 3' ],
  [ 'a+?', 'gy', 'aaa', 1, '1 <a> 2' ],
  [ '(?=(\\w))', 'g', '- ab', 1, '2 <><a> 2' ]
];
later.forEach(([ source, flags, text, from, want ]) => {
  for (const s of [ text, ('\u1234' + text).slice(1) ]) {
    const re = new RegExp(source + cut, flags + cut);
    re.lastIndex = from;
    check(show(re.exec(s)) + ' ' + re.lastIndex, want, re + ' on ' + s + ' from ' + from);
  }
});

// too many ways to try one after the other: what was tried in vain is remembered, in texts of bytes
const slow = [
  [ '(a+)+$', 'a'.repeat(18) + '!', 'none' ],
  [ '(?:a|a)*b', 'a'.repeat(18) + 'c', 'none' ],
  [ '(?:aa|a)*b', 'a'.repeat(25), 'none' ],
  [ '^(\\w+\\s?)*$', 'word '.repeat(4) + '!', 'none' ],
  [ '(?:a*)*(?:a*)*b', 'a'.repeat(12) + '-a', 'none' ],
  [ 'a*a*a*b', 'a'.repeat(40) + 'cab', '41 <ab>' ],
  [ 'a*a*a*(?:[xz]b|[yw]c)', 'a'.repeat(40) + '-ayc', '41 <ayc>' ]
];
slow.forEach(([ source, text, want ]) => check(show(new RegExp(source + cut).exec(text)), want, source));
