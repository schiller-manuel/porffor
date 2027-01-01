// calls of the methods of texts, numbers and other values by names only known at runtime
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const texts = [ 'at', 'charAt', 'charCodeAt', 'codePointAt', 'concat', 'endsWith', 'includes', 'indexOf', 'lastIndexOf', 'match', 'matchAll', 'normalize', 'padEnd', 'padStart', 'repeat', 'replace', 'replaceAll', 'search', 'slice', 'split', 'startsWith', 'substring', 'toLowerCase', 'toUpperCase', 'trim', 'trimEnd', 'trimStart', 'toString', 'valueOf' ];
const numbers = [ 'toFixed', 'toString', 'valueOf', 'toPrecision', 'toExponential' ];
if (process.argv.length > 5) { texts.push(process.argv[5]); numbers.push(process.argv[5]); }
const used = [ ''.at, ''.charAt, ''.charCodeAt, ''.codePointAt, ''.concat, ''.endsWith, ''.includes, ''.indexOf, ''.lastIndexOf, ''.match, ''.matchAll, ''.normalize, ''.padEnd, ''.padStart, ''.repeat, ''.replace, ''.replaceAll, ''.search, ''.slice, ''.split, ''.startsWith, ''.substring, ''.toLowerCase, ''.toUpperCase, ''.trim, ''.trimEnd, ''.trimStart, (1).toFixed, (1).toPrecision, (1).toExponential, (1n).toString, Symbol('a').toString, true.toString ];
const text = v => {
  if (v === undefined || v === null) return String(v);
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v !== 'object') return String(v);
  if (Array.isArray(v)) return '[' + Array.from(v, text).join(' ') + (v.index === undefined ? '' : ' at ' + v.index) + ']';
  if (typeof v.next === 'function') return '<' + Array.from(v, text).join(' ') + '>';
  return typeof v;
};
const own = { toString() { return 'own'; } };
const args = [
  () => [],
  () => [ 'b' ],
  () => [ 'b', 'X$&' ],
  () => [ /b(c)?/g, 'Y' ],
  () => [ /(b)/g, (x, y, z) => x.toUpperCase() + y + z ],
  () => [ 'b', (x, y) => x + y ],
  () => [ 2 ],
  () => [ 4, 'pad' ],
  () => [ -1, 3 ],
  () => [ own, own ],
];
let sum = 0;
const rows = [];
const run = (list, values) => {
  for (const k of list) {
    const row = [];
    for (const v of values) for (const give of args) {
      let r;
      const a = give();
      if (k === 'concat' && a.some(x => typeof x === 'function')) continue; // the text of functions is another one
      try { r = v[k](...a); } catch (e) { r = e.name; }
      row.push(text(r));
    }
    const all = row.join(';');
    let h = 0;
    for (let i = 0; i < all.length; i++) h = h * 31 + all.charCodeAt(i) | 0;
    sum = sum * 31 + h | 0;
    rows.push(k + ' ' + h);
  }
};
run(texts, [ 'abcab', '', ' Bb ', 'x' ]);
run(numbers, [ 1.5, 0, -7, 255 ]);
run([ 'toString', 'valueOf' ], [ true, 10n, false ]);
say(rows.join('\n'));
say(sum, used.length);
// one of a text or a list
const either = i => i % 2 ? 'abc' : [ 'a', 'b', 'c' ];
const both = [ 'at', 'concat', 'includes', 'indexOf', 'slice', 'lastIndexOf', 'toString' ];
if (process.argv.length > 5) both.push(process.argv[5]);
for (const k of both) say(k, text(either(0)[k]('b')), text(either(1)[k]('b')), text(either(0)[k](1)), text(either(1)[k](1)));

const want = [
  "at -1045602193\ncharAt 1305569749\ncharCodeAt -2144153909\ncodePointAt 82457917\nconcat 672875115\nendsWith -1096954290\nincludes 1128440187\nindexOf 1324969982\nlastIndexOf -1985559019\nmatch -1850854005\nmatchAll 1241228913\nnormalize 194988486\npadEnd 1444829647\npadStart 1799813525\nrepeat 951679463\nreplace 1087854111\nreplaceAll 305888179\nsearch -1457044394\nslice 709254651\nsplit -277304045\nstartsWith 673799539\nsubstring 1584148048\ntoLowerCase -1649417599\ntoUpperCase 1622045953\ntrim -1016073663\ntrimEnd -1403928197\ntrimStart -1978932997\ntoString -902730111\nvalueOf -902730111\ntoFixed -488831519\ntoString 1813074819\nvalueOf 1757113237\ntoPrecision 1055637955\ntoExponential -1163378293\ntoString 698748233\nvalueOf 389888971",
  '795770523 33',
  'at "a" "a" "b" "b"',
  'concat ["a" "b" "c" "b"] "abcb" ["a" "b" "c" 1] "abc1"',
  'includes true true false false',
  'indexOf 1 1 -1 -1',
  'slice ["a" "b" "c"] "abc" ["b" "c"] "bc"',
  'lastIndexOf 1 1 -1 -1',
  'toString "a,b,c" "abc" "a,b,c" "abc"'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
