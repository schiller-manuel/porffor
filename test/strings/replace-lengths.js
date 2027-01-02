// short pieces and short new texts are copied 16 bytes at a time
let failed = 0;
const later = process.argv[9] ?? '';
const check = (name, got, want) => {
  if (got !== want && ++failed < 20) console.log(name, 'is', JSON.stringify(got), 'not', JSON.stringify(want));
};
let letters = '';
for (let k = 0; k < 97; k++) letters += String.fromCharCode(97 + k * 11 % 26);
const wide = Array.from(letters, c => String.fromCharCode(c.charCodeAt(0) + 0x3d0)).join('');
const piece = (n, k) => letters.slice(k % 50, k % 50 + n);
// pieces of some lengths with by between them
const joined = (list, by) => { let s = '' + later; for (let k = 0; k < list.length; k++) s += (k ? by : '') + list[k]; return s; };
const lists = [];
for (let n = 0; n < 40; n++) {
  lists.push([ piece(n, n) ], [ piece(n, 1), piece(n, 2) ], [ piece(n, 3), '', piece(39 - n, 4) ], [ '', piece(n, 5), '' ], [ piece(3, n), piece(n, 6), piece(1, 7), piece(n + 9, 8), piece(5, 9) ]);
}
lists.push(Array.from({ length: 300 }, (_, k) => piece(k % 19, k)), Array.from({ length: 90 }, () => ''));
for (const list of lists) {
  // in two bytes each because of one character: at the end, or in the last piece
  const both = list.map((x, k) => k === list.length - 1 ? x + '\u0451' : x), all = list.map(x => wide.slice(0, x.length));
  for (const some of [ list, both, all ]) {
    const one = joined(some, ',') + later, two = joined(some, ', ') + later, other = joined(some, '\u2014') + later;
    for (let n = 0; n < 19; n++) for (const by of [ letters.slice(50, 50 + n), wide.slice(50, 50 + n), '\xe9'.repeat(n) ]) {
      const want = joined(some, by), name = some.map(x => x.length) + ' with ' + by;
      check(name, one.replaceAll(',', by + later), want);
      check(name + ' for two', two.replaceAll(', ', by + later), want);
      check(name + ' for a wide one', other.replaceAll('\u2014', by + later), want);
      if (n < 3 || n > 15) check(name + ' for an expression', one.replace(/,/g, by + later), want);
    }
  }
}
console.log(failed ? failed + ' failed' : 'ok');
if (failed) throw new Error(failed + ' failed');
