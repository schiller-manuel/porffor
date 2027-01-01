// with u and v the halves of a pair aren't characters, compiled and interpreted
'use strict';

const show = m => m === null ? 'null' : m.index + ':' + m.join('|');
// not known when the program is compiled, so what is made of it runs in the library
const end = String(Date.now()).slice(99);

// a match asked for between the halves of a pair starts before it
const pair = 'a😀b😀' + end;
for (const [ re, index, last ] of [ [ /./gu, 1, 3 ], [ /./yu, 1, 3 ], [ /./gsv, 1, 3 ], [ /b/gu, 3, 4 ], [ /b/yu, -1, 0 ], [ /😀/yu, 1, 3 ], [ /\ude00/gu, -1, 0 ], [ /\ude00/yu, -1, 0 ], [ /\ude00/g, 2, 3 ], [ /(?<=a)./yu, 1, 3 ], [ /\p{S}/gu, 1, 3 ] ]) {
  for (const x of [ re, new RegExp(re.source + end, re.flags) ]) {
    x.lastIndex = 2;
    const m = x.exec(pair);
    if ((m === null ? -1 : m.index) !== index || x.lastIndex !== last) throw new Error(`${x} from the middle of a pair: ${show(m)}@${x.lastIndex}`);
  }
}

// halves of a pair aren't characters
for (const [ re, text ] of [ [ /(?<=\ude00)/u, '😀' ], [ /(?<=\ude00+)b/u, '😀b' ], [ /(?<=[\ude00])b/u, '😀b' ], [ /\ud83d(?!\ude00)/u, '😀' ], [ /(?<=\ud83d)[^]/u, '😀' ], [ /^\ud83d[\ude01]?/u, '😀' ] ]) {
  if (re.test(text + end) || new RegExp(re.source + end, 'u').test(text)) throw new Error(`${re} matches half of a pair`);
}

// nor when a set or a property has them
let found = '';
for (const known of [ '😀', '\ud83d', '\ude00', 'a😀', '\ude00\ud83d', '\ud83d😀' ]) {
  const text = known + end;
  const count = m => m === null ? 0 : m.length;
  found += ` ${count(text.match(/\p{Cs}/gu))}${count(text.match(/[\p{Cs}a]/gu))}${count(text.match(/[\ud83d]/gu))}${count(text.match(/[^\ud83d]/gu))}${count(text.match(/[\ud83d]/g))}${count(text.match(/\p{Cs}+/gv))}`;
}
if (found !== ' 000110 111011 110101 010210 221111 111121') throw new Error('sets with halves of pairs:' + found);

// a literal on its own
const any = /[^b]/gu, second = /\ude00/gu;
any.lastIndex = second.lastIndex = 2;
if (any.exec(pair)?.index !== 1 || any.lastIndex !== 3 || second.exec(pair) !== null) throw new Error('literal from the middle of a pair');

// a pair moves the character the search looks for
for (const [ text, re, index ] of [ [ 'ab1😀cIK', /.{2}[^a]I/u, 2 ], [ 'ab😀😀I', /[^a]{2}I/u, 2 ], [ '-😀Q', /-.?Q/u, 0 ], [ '-😀-Q', /-(?:.|--)-Q/v, 0 ], [ 'a😀b😀cdQ', /(?:.b)+.{3}Q/u, 1 ] ]) {
  if ((text + end).search(re) !== index || text.search(new RegExp(re.source + end, re.flags)) !== index) throw new Error(`${re} doesn't find ${text}`);
}
console.log('ok');
