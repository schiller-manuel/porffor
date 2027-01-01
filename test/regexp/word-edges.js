// edges of words in expressions made while the program runs
let failed = 0;
const later = process.argv[9] ?? '';
const check = (name, got, want) => {
  if (got !== want && ++failed < 20) console.log(name, 'is', JSON.stringify(got), 'not', JSON.stringify(want));
};
const isWord = (c, folds) => c !== undefined && (c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9' || c === '_' || folds && (c === '\u017f' || c === '\u212a'));
// where word is found: start and end say what has to be true of its sides, null when nothing has to be
const slowly = (s, word, start, end, flags) => {
  const folds = flags.includes('i'), same = folds ? x => x.toLowerCase() : x => x, found = [], odd = folds && flags.includes('u');
  const edge = at => isWord(s[at - 1], odd) !== isWord(s[at], odd);
  for (let i = 0; i + word.length <= s.length; i++) {
    if (same(s.slice(i, i + word.length)) !== same(word) || start !== null && edge(i) !== start || end !== null && edge(i + word.length) !== end) continue;
    found.push(i);
    if (!flags.includes('g')) break;
    i += Math.max(word.length, 1) - 1;
  }
  return found.join();
};
const texts = [ '', 'fox', 'the fox', 'foxes fox', 'a-fox_b fox.', 'FOX fox Fox', 'fo', 'x fox\nfox x', 'afoxa', 'foxfox fox', '\xe9fox fox\xe9', '\u0451fox fox\u0451', '\u017ffox fox\u212a fox', ' ', '_', 'fox '.repeat(9) ];
const sides = [ [ '', null ], [ '\\b', true ], [ '\\B', false ] ];
for (const word of [ 'fox', 'x', '' ]) for (const [ before, start ] of sides) for (const [ after, end ] of sides) for (const flags of [ '', 'g', 'i', 'gi', 'gu', 'giu' ]) {
  const re = new RegExp(before + word + after + later, flags);
  for (const s of texts) {
    const found = [];
    s.replace(re, (...a) => { found.push(a[1]); return ''; });
    check(`${re} in ${JSON.stringify(s)}`, found.join(), slowly(s, word, start, end, flags));
  }
}
console.log(failed ? failed + ' failed' : 'ok');
if (failed) throw new Error(failed + ' failed');
