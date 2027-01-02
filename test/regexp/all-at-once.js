// all matches of what takes runs of some characters, or single ones, are found 64 characters at a time
let failed = 0;
const later = process.argv[9] ?? '';
const check = (name, got, want) => {
  if (got !== want && ++failed < 20) console.log(name, 'is', JSON.stringify(got), 'not', JSON.stringify(want));
};
const spaces = ' \t\n\v\f\r\xa0\u2003\u3000\ufeff';
const isSpace = c => spaces.includes(c);
const isLetter = c => c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z';
const isDigit = c => c >= '0' && c <= '9';
const isWord = c => isLetter(c) || isDigit(c) || c === '_';
// the same without expressions. least: 0 for single characters
const slowly = (s, is, least) => {
  const found = [];
  for (let i = 0; i < s.length; i++) {
    if (!is(s[i])) continue;
    let to = i + 1;
    if (least) while (to < s.length && is(s[to])) to++;
    if (to - i >= least) found.push([ i, to ]);
    i = to - 1;
  }
  return found;
};
const alphabets = [ 'a ', ' a\xa0', 'aB3_ -', 'ab,;\xe9\x80', 'x.\\*$^', '&<>"\'a', 'aa\u2003\u0451 ', 'b9\uffff0\n', 'Zz@[`{/:09' ];
let seed = 3;
const random = n => (seed = seed * 1103515245 + 12345 & 0x7fffffff) % 65521 % n;
const texts = [ '' + later ];
for (const x of alphabets) {
  for (const n of [ 1, 2, 3, 15, 16, 17, 31, 40, 62, 63, 64, 65, 66, 100, 127, 128, 129, 191, 192, 193, 300 ]) {
    let s = '' + later;
    // runs of different lengths
    while (s.length < n) { const c = x[random(x.length)]; for (let k = random(3) ? 1 : random(90); k >= 0 && s.length < n; k--) s += c; }
    texts.push(s);
  }
  for (const c of x) for (const n of [ 1, 63, 64, 65, 128 ]) texts.push(c.repeat(n) + later);
}
// more places than there is room for at first
for (const x of [ 'a ', 'aB3_ -', '*.a\xe9 ' ]) for (const n of [ 2000, 9000 ]) texts.push(Array.from({ length: n }, (_, k) => k < 5000 ? x[k % x.length] : x[random(x.length)]).join('') + later);
const run = (name, is, least, match, replace, split) => {
  for (const s of texts) {
    const found = slowly(s, is, least), parts = [], label = name + ' in ' + JSON.stringify(s);
    let at = 0;
    for (const [ from, to ] of found) { parts.push(s.slice(at, from)); at = to; }
    parts.push(s.slice(at));
    const all = match(s);
    check(label + ' found', all === null ? 'nothing' : all.length + all.join('|'), found.length ? found.length + found.map(x => s.slice(x[0], x[1])).join('|') : 'nothing');
    check(label + ' replaced', replace(s), parts.join('<>'));
    const list = split(s);
    check(label + ' split', list.length + list.join('|'), parts.length + parts.join('|'));
  }
};
run('\\s+', isSpace, 1, s => s.match(/\s+/g), s => s.replace(/\s+/g, '<>'), s => s.split(/\s+/));
run('\\s', isSpace, 0, s => s.match(/\s/g), s => s.replace(/\s/g, '<>'), s => s.split(/\s/));
run('\\S+', c => !isSpace(c), 1, s => s.match(/\S+/g), s => s.replaceAll(/\S+/g, '<>'), s => s.split(/\S+/));
run('\\w+', isWord, 1, s => s.match(/\w+/g), s => s.replace(/\w+/g, '<>'), s => s.split(/\w+/));
run('\\b\\w+\\b', isWord, 1, s => s.match(/\b\w+\b/g), s => s.replace(/\b\w+/g, '<>'), s => s.split(/\w+\b/));
run('\\W', c => !isWord(c), 0, s => s.match(/\W/g), s => s.replace(/\W/g, '<>'), s => s.split(/\W/));
run('\\d+?', isDigit, 0, s => s.match(/\d+?/g), s => s.replace(/\d+?/g, '<>'), s => s.split(/\d+?/));
run('a{2,}', c => c === 'a', 2, s => s.match(/a{2,}/g), s => s.replace(/a{2,}/g, '<>'), s => s.split(/a{2,}/));
run(' {64,}', c => c === ' ', 64, s => s.match(/ {64,}/g), s => s.replace(/ {64,}/g, '<>'), s => s.split(/ {64,}/));
run('[a-z]+ in both cases', isLetter, 1, s => s.match(/[a-z]+/gi), s => s.replace(/(?:[a-z]+)/gi, '<>'), s => s.split(/[a-z]+/i));
run('[^a-z]+', c => !(c >= 'a' && c <= 'z'), 1, s => s.match(/[^a-z]+/g), s => s.replace(/[^a-z]+/g, '<>'), s => s.split(/[^a-z]+/));
run('signs', c => '.*+?^${}()|[]\\'.includes(c), 0, s => s.match(/[.*+?^${}()|[\]\\]/g), s => s.replace(/[.*+?^${}()|[\]\\]/g, '<>'), s => s.split(/[.*+?^${}()|[\]\\]/));
run('marks', c => '&<>"\''.includes(c), 0, s => s.match(/&|<|>|"|'/g), s => s.replace(/[&<>"']/g, '<>'), s => s.split(/[&<>"']/));
run('above', c => c >= '\x80', 1, s => s.match(/[^\x00-\x7f]+/g), s => s.replace(/[\x80-\uffff]+/g, '<>'), s => s.split(/[^\0-\x7f]+/));
run('far above', c => c >= '\u0400', 1, s => s.match(/[\u0400-\uffff]+/g), s => s.replace(/[\u0400-\uffff]+/g, '<>'), s => s.split(/[\u0400-\uffff]+/));
run('all', c => true, 1, s => s.match(/[^]+/g), s => s.replace(/[\s\S]+/g, '<>'), s => s.split(/[\d\D]+/));
run('not far above', c => c < '\u0400', 1, s => s.match(/[^\u0400-\uffff]+/g), s => s.replace(/[^\u0400-\uffff]+/g, '<>'), s => s.split(/[^\u0400-\uffff]+/));
run('no line', c => !'\n\r\u2028\u2029'.includes(c), 1, s => s.match(/.+/g), s => s.replace(/.+/g, '<>'), s => s.split(/.+/));
run('many', c => '\x01\x03\x05\x07\x09\x0b!#%\')+-/13579;=?ACEGIKM'.includes(c), 1, s => s.match(/[\x01\x03\x05\x07\x09\x0b!#%')+\-/13579;=?ACEGIKM]+/g),
  s => s.replace(/[\x01\x03\x05\x07\x09\x0b!#%')+\-/13579;=?ACEGIKM]+/g, '<>'), s => s.split(/[\x01\x03\x05\x07\x09\x0b!#%')+\-/13579;=?ACEGIKM]+/));
// replaced by texts of all lengths, and what refers to a match
for (const s of texts) {
  const parts = [], found = slowly(s, isSpace, 1);
  let at = 0;
  for (const [ from, to ] of found) { parts.push(s.slice(at, from)); at = to; }
  parts.push(s.slice(at));
  for (const by of [ '', '-', '\xe9', '\u0451', 'seven 7', 'eight  8', 'nine is 9', 'exactly sixteen!', 'seventeen letters', '\u0451'.repeat(8), '\u0451'.repeat(9) ]) {
    check(JSON.stringify(s) + ' with ' + by, s.replace(/\s+/g, by + later), parts.join(by));
    check(JSON.stringify(s) + ' joined with ' + by, s.split(/\s+/).join(by + later), parts.join(by));
  }
  let want = parts[0];
  for (let i = 0; i < found.length; i++) want += '[' + s.slice(found[i][0], found[i][1]) + ']' + parts[i + 1];
  check(JSON.stringify(s) + ' around', s.replace(/\s+/g, '[$&]' + later), want);
  check(JSON.stringify(s) + ' around a group', s.replace(/(\s+)/g, '[$1]' + later), want);
  check(JSON.stringify(s) + ' with a group', s.split(/(\s+)/).join(''), s);
  check(JSON.stringify(s) + ' only once', s.replace(/\s+/, '<>'), found.length ? parts[0] + '<>' + s.slice(found[0][1]) : s);
}
const re = /\d+/g, sticky = /\d+/gy;
re.lastIndex = sticky.lastIndex = 2;
check('from the start', ('12 34' + later).match(re).join(), '12,34');
check('from there on again', re.lastIndex, 0);
check('one after the other', ('12 34' + later).match(sticky).join(), '12');
check('sticky replaced', ('123x45' + later).replace(/\d/gy, '-'), '---x45');
console.log(failed ? failed + ' failed' : 'ok');
if (failed) throw new Error(failed + ' failed');
