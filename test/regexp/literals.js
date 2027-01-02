// regular expression literals are compiled to c, patterns only known at run time are interpreted: both have to
// find the same, and what other engines find
'use strict';

const literals = [
  // units, compared several at once
  /abc/g, /abcdefgh/g, /abcdefghijk/g, /ab[cC]d/g, /[aA][bB]c/g, /a.c/g, /a.cde/g, /[^a]bc/g, /\x41\u0042c/g, /a\nb/g,
  /abc/gi, /Straße/gi, /é/gi, /ÿ/gi, /k/gi, /[^x]é/g,
  // sets
  /\w\d\s/g, /[\w-]/g, /[^\w\s]/g, /[a-fA-F0-9]{2}/g, /[^\n]/g, /[^]/g, /[]/g, /x|[]/g, /[^\u0000-\u007f]/g, /[\u0100-\u01ff]/g,
  /\S+/g, /\D+/g, /\W+/g, /[\s\S]\u2028/g, /[\ud83d]/g, /[a-z\u0101]+/g, /[^a-c\u0101]/g, /[.\]\\-]/g,
  // runs of one set
  /a*b/g, /a+b/g, /a{2,3}b/g, /a{2}/g, /[ab]{10}/g, /[ab]{9,}c/g, /[ab]{9,10}?c/g, /\w+\d/g, /\w+\d\w/g, /\w*?\d/g, /a{1,3}?b/g,
  /.*b/g, /.*?b/g, /.+?$/g, /.*$/gm, /[^]*?b/g, /[^]+/g, /(\w)+/g, /(\w)*?b/g, /(\w)*b/g, /(\w){0,2}b/g, /\w+\b/g, /\w+\B/g, /\w+?\b/g,
  /\s+$/g, /^\s*|\s*$/g, / *$/g, /a{0}b/g, /a{0,1}?b/g, /\d{1,3}(?=(?:\d{3})+$)/g, /"[^"]*"/g, /"(?:[^"\\]|\\.)*"/g,
  // where a match can start
  /^a/g, /^a/gm, /(?:^|b)a/g, /x|y|z/g, /a?/g, /(?:)/g, /$/g, /$/gm, /^$/gm, /^/g, /^/gm, /$^/g, /(?:\w??$)^/g, /\b/g, /\B/g,
  /[ab]+c/g, /(?:[ab]+c|^d)/g, /[ab]+(?:c|$)/g, /a^b/gm, /a$b/gm, /a$\nb/gm,
  // alternatives
  /abc|abd/g, /a|ab/g, /(a|ab)(c|bcd)(d*)/g, /(?:a|b|cd)e/g, /(a)|(b)|c/g, /(?:|a)b/g, /(?:a|)b/g, /(?:ab|a)(?:bc|c)?$/g,
  /(?:(a)|(b)|(c))+/g, /(ab)?(?:c|d)/g, /(ab)??c/g, /(?:a?)?b/g, /(?:a?)??b/g, /(a)?(b)?(c)?$/g, /(?:a|a|b)c/g,
  // loops
  /(?:ab)+/g, /(?:ab){2,3}c/g, /(?:ab){2,3}?c/g, /(?:ab)*?c/g, /(?:a|ab)+c/g, /(?:a|ab)+?c/g, /(a*)*/g, /(a*)+/g, /(a*)*?b/g,
  /(?:a*){2,3}b/g, /(?:a?){3}b/g, /(?:(a)|b)*/g, /((a)|(b))+/g, /(?:(?:a|b)+c)+/g, /(?:(\w)\1)+/g, /(?:a{2}|b){3}/g, /(?:a|b){2,}c/g,
  /(z)((a+)?(b+)?(c))*/g, /(?:(a)(b)?)+/g, /(?:(\w)(\d)?)*?-/g, /(?:a(?:b(?:c)?)?)*$/g, /(?:(?:a)*b)*c/g, /(?:ab){0}c/g, /(?:a|b|ab)*c/g,
  // assertions
  /a(?=b)/g, /a(?!b)/g, /(?<=a)b/g, /(?<!a)b/g, /(?=(a+))a*b\1/g, /(?=(a+))/g, /(?!(a))b/g, /(?!(a)b)\w/g, /(?<=(\d+)(\d+))$/g,
  /(?<=\1(a))b/g, /(?<=^|,)\w+/g, /(?=a)*b/g, /(?=(a))?ab/g, /(?:(?=(a))a)+b/g, /(?<=(?:a|b)+)c/g, /(?<=a.*?)b/g, /(?<!\w)\w/g, /(?=.*\d)\w+/g,
  /\bab\b/g, /\Bb/g, /\b\w/g, /b\b/g, /\b(?:ab|c)\b/g, /\b/gi, /(?<=\b)a/g,
  // backreferences
  /(a)\1/g, /(\w+)-\1/g, /\1(a)/g, /(a)?\1b/g, /(ab)\1/gi, /(é)\1/gi, /(?<x>a)\k<x>/g, /(\w)(\w)\2\1/g, /(?:(a)|b\1)+/g, /(a*)b\1/g,
  // groups and flags
  /(?<year>\d{4})-(?<month>\d\d)/g, /(?<a>a)|(?<b>b)/g, /((((a))))/g, /a.b/gs, /a.b/g, /^.$/gms, /(?i:a)b/g, /(?-i:a)b/gi, /(?s:.)b/g, /(?m:^)a/g,
  /ab/y, /^b/y, /\w*/y, /(?:a|ab)(?=c)/y,
  // u and v, more of it is in unicode.js
  /\u{1f600}/gu, /./gu, /[^a]/gu, /\p{L}+/gu, /[\p{L}--[a-c]]/gv, /K/giu
];

const inputs = [
  '', 'a', 'b', 'ab', 'ba', 'abc', 'abd', 'aab', 'aaab', 'abab', 'ababc', 'abababc', 'aaaa', 'abcd', 'ABC', 'aBCd', 'xabcdefghijkl', 'aXcde', 'bc', 'aabb',
  'ABc abC', 'a\nb', 'a\nab\n\nba', '\n', ' a ', '  \t', 'a1 b2-', '1234567', '2024-12 and 1999-01', 'ab-ab', 'a-b a-a', 'zaacbbbcac', 'aaabaaa', 'abba',
  '"a\\"b" "c"', '-_.]\\', 'cde', 'c', 'dc', 'a,b,ab', 'abababababababababc', 'aaaaaaaaaaaaaaaaab', 'x'.repeat(40) + 'abc', 'ab '.repeat(9) + 'c',
  'é', 'aéÉ', 'STRASSE straße', 'ÿŸ', 'kK\u212a', 'ā', 'abā', 'āab', 'aāb', 'āā12 ', 'abcdefghijā', 'a\u2028b', 'ā\u2028ab', '😀', 'a😀b', '\ud83d', 'ab\ude00',
  'ā' + 'x'.repeat(20) + 'ababc', 'ā"a\\"b" abab', 'ābc-bc'
];

const show = m => {
  if (m === null) return 'null';
  let out = String(m.index);
  for (let i = 0; i < m.length; i++) out += m[i] === undefined ? '|' : `|<${m[i]}>`;
  if (m.groups !== undefined) for (const key of Object.keys(m.groups)) out += `|${key}=${m.groups[key]}`;
  return out;
};

// a text that isn't known when the program is compiled, or it would get the literal's matcher
const end = [ '(?:)', '' ][Date.now() > 0 ? 0 : 1];

let sum = 0;
for (const literal of literals) {
  const interpreted = new RegExp(literal.source + end, literal.flags);
  // engines differ in where a match starts when lastIndex is inside a surrogate pair
  const starts = literal.unicode || literal.unicodeSets ? 1 : 3;
  for (const input of inputs) for (let at = 0; at < starts; at++) {
    literal.lastIndex = interpreted.lastIndex = at;
    const got = show(literal.exec(input)) + literal.lastIndex, want = show(interpreted.exec(input)) + interpreted.lastIndex;
    if (got !== want) throw new Error(`${literal} on ${JSON.stringify(input)} at ${at}: compiled ${got}, interpreted ${want}`);
    for (let i = 0; i < got.length; i++) sum = (Math.imul(sum, 31) + got.charCodeAt(i)) | 0;
  }
}
if (sum !== 1095506645) throw new Error(`other results than in other engines, checksum ${sum}`);
