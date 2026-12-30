// the order of texts and whether they are equal: lengths around eight and sixteen, zeros, two bytes, undefined
const check = (ok, what) => { if (!ok) throw new Error(what); };
const parts = [ '', '\0', 'a', 'b', 'ab', 'abcdefg', 'abcdefgh', 'abcdefgh\0', 'abcdefghi', 'abcdefgz', 'abcdefghijklmnop', 'abcdefghijklmnopq', 'abcdefghijklmnoz', '\x7f', '\xff', '9', '10', 'Z', 'item12345', 'item12346' ];
const wide = [ '\u4e00', 'ab\u4e00', 'abcd\u4e00', 'abc\u4e00', 'abcdefgh\u0100', 'abcdefgh\u4e00z', '\ud83d\ude00', '\uffff' ];
const later = String(Date.now()).slice(99); // empty, but only known at run time
// one byte in two-byte texts
const all = [ ...parts, ...wide, ...parts.map(x => ('\u4e00' + x).slice(1)) ].map(x => x + later);

const order = (a, b) => {
  for (let i = 0; i < a.length && i < b.length; i++) if (a.charCodeAt(i) !== b.charCodeAt(i)) return a.charCodeAt(i) - b.charCodeAt(i);
  return a.length - b.length;
};
let n = 0;
for (let i = 0; i < all.length; i++) for (let j = 0; j < all.length; j++) {
  const a = all[i], b = all[j], c = order(String(a), String(b)), at = i + ' ' + j;
  check(a < b === c < 0 && a > b === c > 0 && a <= b === c <= 0 && a >= b === c >= 0, 'order ' + at);
  check(a === b === (c === 0) && a == b === (c === 0) && a !== b === (c !== 0) && a != b === (c !== 0), 'equal ' + at);
  if (c < 0) n++;
}
check(n > 700, 'count ' + n);

// constants
const known = x => [ x === '', x === 'a', x === '\0', x === 'abcdefgh', x === 'abcdefghi', x === 'abcdefghijklmnop', x === 'abcdefghijklmnopq', x === 'abcdefgh\0', x === '\xff', x === '\u4e00' ];
const values = [ '', 'a', '\0', 'abcdefgh', 'abcdefghi', 'abcdefghijklmnop', 'abcdefghijklmnopq', 'abcdefgh\0', '\xff', '\u4e00' ];
for (const x of all) check(known(x).every((is, k) => is === (order(x, values[k]) === 0)), 'constant ' + x);
const around = x => [ x < 'b', x <= 'b', x > 'b', x >= 'b', 'b' < x, 'b' <= x, 'b' > x, 'b' >= x, x < 'abcdefgh', x >= 'abcdefghi', x > '', x < '\0', x >= '\0', x < '\u4e00', x > '\xff' ];
for (const x of all) {
  const b = order(x, 'b'), z = order(x, '\0');
  const right = [ b < 0, b <= 0, b > 0, b >= 0, b > 0, b >= 0, b < 0, b <= 0, order(x, 'abcdefgh') < 0, order(x, 'abcdefghi') >= 0, x.length > 0, z < 0, z >= 0, order(x, '\u4e00') < 0, order(x, '\xff') > 0 ];
  check(around(x).every((is, k) => is === right[k]), 'near a constant ' + x);
}

// undefined is neither below nor above, and only equal to itself
const text = 'a5b' + later, digits = [];
for (let i = -1; i < 5; i++) digits.push([ text[i] >= '0' && text[i] <= '9', text[i] < '0', text[i] > '0', '9' >= text[i], text[i] === text[i + 1], text[i] !== text[3], text[i] == text[4], text[i] === '5' ].map(Number).join(''));
check(digits.join() === '00000010,00100100,10110101,00100100,00001010,00001010', digits.join());
const charAt = [];
for (let i = 1; i < 4; i++) charAt.push([ text.charAt(i) >= '0', text.charAt(i) < '0', text.charAt(i) <= '9', text.charAt(i) === '', text.charAt(i) > '' ].map(Number).join(''));
check(charAt.join() === '10101,10001,01110', charAt.join());

// what isn't a text, or isn't always one
const mixed = [ undefined, null, 5, '5', '05', NaN, true, 'a', '' ].map(x => typeof x === 'string' ? x + later : x), seen = [];
for (const x of mixed) seen.push([ x < '5', x <= '5', x > '5', x === '5', x == '5', x == '', x === undefined, x == null ].map(Number).join(''));
check(seen.join() === '00000011,11000001,01001000,01011000,11000000,00000000,11000000,00100000,11000100', seen.join());
for (const x of mixed) for (const y of mixed) check(x === y === Object.is(x, y) || x !== x, 'same ' + String(x) + ' ' + String(y));

// after a common start of any length
for (let l = 0; l < 40; l++) {
  const start = 'x'.repeat(l) + later, high = ('\u4e00' + start).slice(1);
  for (const s of [ start, high ]) for (const t of [ start, high ]) {
    check(s + 'a' < t + 'b' && s + 'b' > t + 'a' && s < t + '\0' && !(s + 'a' < t) && s + 'a' === t + 'a' && s + 'a' !== t + 'b', 'start ' + l);
    check(s + 'ab' < t + 'b' && s + '\xff' < t + '\u0100' && s + '\u0100' < t + '\u0101' && s + '\u0101' > t + '\u01ff'.slice(1) + '\u0100', 'wide start ' + l);
  }
}

check([ 'b', 'a', 'item2', 'item10', '', 'B', '\u4e00', 'item1', '\xe4' ].map(x => x + later).sort().join() === ',B,a,b,item1,item10,item2,\xe4,\u4e00', 'sort');
check([ 'item12346', 'item12345', 'item1234', 'item123456' ].map(x => ({ name: x + later })).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0).map(x => x.name).join() === 'item1234,item12345,item123456,item12346', 'by name');
console.log('ok');
