// indexOf and includes against a search char by char: both widths, common first letters, all positions
const fail = (what, got, want) => { throw new Error(what + ': got ' + got + ', want ' + want); };

function find(text, search, from) {
  for (let i = from; i + search.length <= text.length; i++) {
    let k = 0;
    while (k < search.length && text.charCodeAt(i + k) === search.charCodeAt(k)) k++;
    if (k === search.length) return i;
  }
  return -1;
}

const long = 'here there where eee every ever evening e e needle end of the text, once more: needle';
const texts = [ '', 'a', 'ab', 'aaaa', 'abcabc', 'aaaaaaaaaaaaaaab', 'abababababababababac', long, long + long,
  'e'.repeat(3) + '-'.repeat(75) + 'needle' + '-'.repeat(41) + 'e', '\u0416e' + '-'.repeat(75) + 'needle' + '-'.repeat(41) + '\u0416',
  '\u0416', 'a\u0416', 'aaaaaaa\u0416aaaaaaa\u0416', long + '\u0416' + long, '\u0116\u0016\u1600' + long, 'caf\u00e9 \u00ff' ];
const searches = [ '', 'a', 'aa', 'ab', 'ac', 'abc', 'aab', 'e', 'ee', 'eee', 'ever', 'evening', 'needle', 'needle end', 'needles', 'text, once more: needle', 'zebra', 'xt', '-n', 'e-', '-e', '-'.repeat(41), '-'.repeat(42) + 'e',
  '\u0416', 'a\u0416', '\u0416a', '\u0016', '\u00e9', '\u00ff', '\u0416here there where eee every ever evening', long ];

for (const text of texts) for (const search of searches) {
  for (let from = 0; from <= text.length; from++) {
    const want = find(text, search, from), got = text.indexOf(search, from);
    if (got !== want) fail(JSON.stringify([ text, search, from ]), got, want);
    if (text.includes(search, from) !== (want !== -1)) fail('includes ' + JSON.stringify([ text, search, from ]), !want, want !== -1);
  }
  if (text.indexOf(search) !== find(text, search, 0)) fail('no position ' + JSON.stringify([ text, search ]), text.indexOf(search), find(text, search, 0));
  if (text.indexOf(search, -5) !== text.indexOf(search)) fail('negative position ' + JSON.stringify([ text, search ]), 0, 0);
  if (text.indexOf(search, 1e9) !== (search === '' ? text.length : -1)) fail('far position ' + JSON.stringify([ text, search ]), 0, 0);
}

if ('undefined'.indexOf() !== 0) fail('no argument', 'undefined'.indexOf(), 0);
if ('a1b'.indexOf(1) !== 1) fail('number', 'a1b'.indexOf(1), 1);
if (!'x null'.includes(null)) fail('null', false, true);

// characters known at compile time
for (const text of texts) for (let from = -1; from <= text.length + 1; from++) {
  const got = [ text.indexOf('e', from), text.indexOf('-', from), text.indexOf('\u0416', from), text.indexOf('\u0016', from) ];
  const want = [ 'e', '-', '\u0416', '\u0016' ].map(c => find(text, c, Math.max(from, 0)));
  if (got.join() !== want.join()) fail('a character of ' + JSON.stringify([ text, from ]), got, want);
}

console.log('ok');
