// lazy loops over one character or class, in patterns the compiler can't know
const check = (got, want, what) => { if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want)); };
const cut = String(Date.now()).slice(99);
const make = (source, flags) => new RegExp(source + cut, flags + cut);
const found = m => m ? m.index + ':' + [ ...m ].join('|') : 'none';

// source, flags, text, what is found, what is found with a wide character behind the text if that differs
const cases = [
  [ '"([^]*?)"', '', 'a "b" c "d"', '2:"b"|b' ],
  [ '"([^]*?)"', '', '"unclosed', 'none' ],
  [ 'a[^]{2,4}?b', '', 'ab a12345b a12b', '11:a12b' ],
  [ 'a.*?b', '', 'a\nb a--b', '4:a--b' ],
  [ 'a.{2,}?b', '', 'ab-b', '0:ab-b' ],
  [ '<(.+?)>', '', '<><a>', '0:<><a>|><a' ],
  [ '[a-c]*?d', '', 'xabcd', '1:abcd' ],
  [ 'x*?y', '', 'xxxy', '0:xxxy' ],
  [ '([^,]*?),(.*?)$', '', 'a,b,c', '0:a,b,c|a|b,c', '0:a,b,c\u2603|a|b,c\u2603' ],
  [ '([^]*?)', '', 'abc', '0:|' ],
  [ '([^]+?)$', '', 'abc', '0:abc|abc', '0:abc\u2603|abc\u2603' ],
  [ '(?:([^]*?)-)+z', '', 'a-b-c-z', '0:a-b-c-z|c' ],
  [ '\\d+?(\\d*)', '', '12345', '0:12345|2345' ],
  [ 'a[^]*?bc', '', 'a b bb bc', '0:a b bb bc' ],
  [ '(a.*?)\\1', '', 'xabab', '1:abab|ab' ],
  [ 'a[^]{0,3}?', '', 'abcd', '0:a' ],
  [ 'a[^]{0,3}?$', '', 'abcd', '0:abcd', 'none' ],
  [ 'a[^]{0,2}?$', '', 'abcd', 'none' ],
  [ 'a.{0}?b', '', 'a-ab', '2:ab' ],
  [ '(?<=a.*?)b', '', 'a--b', '3:b' ],
  [ '(?!a.*?c)[a-c]', '', 'abc', '1:b' ],
  [ '(?:a[^]*?){2}c', '', 'a-a-c', '0:a-a-c' ],
  [ 'A.*?B', 'i', '-a-b', '1:a-b' ],
  [ '.*?\\u2603', '', 'ab', 'none', '0:ab\u2603' ],
  [ '[^x]*?\\u2603', '', '\u4e00x\u4e01\u2603', '2:\u4e01\u2603' ],
  [ '[\\u4e00-\\u4e05\\u5000]*?z', '', '\u4e06\u4e05\u5000z', '1:\u4e05\u5000z' ],
  [ 'a[^]*?b', 'u', 'a\ud83d\ude00b', '0:a\ud83d\ude00b' ]
];

for (const [ source, flags, text, want, wide ] of cases) {
  // more than once, as an automaton takes over for test
  for (let i = 0; i < 6; i++) {
    const regexp = make(source, flags);
    check(found(regexp.exec(text)), want, regexp + ' in ' + text);
    check(found(regexp.exec(text + '\u2603')), wide ?? want, regexp + ' in wide ' + text);
  }

  const regexp = make(source, flags);
  for (let i = 0; i < 6; i++) check(regexp.test(text), want !== 'none', 'test of ' + regexp);
}

{
  const quoted = make('"([^]*?)"', 'g'), text = 'a,"b ""c""","' + 'long '.repeat(50) + '",""';
  check(text.replace(quoted, (_, inner) => '<' + inner.length + '>'), 'a,<2><1><0>,<250>,<0>', 'replace');
  check([ ...text.matchAll(quoted) ].map(m => m.index).join(), '2,6,9,12,265', 'matchAll');
}

{
  const sticky = make('.*?;', 'y');
  sticky.lastIndex = 3;
  check(found(sticky.exec('ab;c;')), '3:c;', 'sticky');
  check(sticky.lastIndex, 5, 'lastIndex');
  check(sticky.exec('ab;c;'), null, 'sticky at the end');
}

// many places to stop, only the last one is right
check(make('^(.*?)-(b.*?)=$', '').exec('-a'.repeat(3000) + '-b=')[1].length, 6000, 'many places');

console.log('ok');
