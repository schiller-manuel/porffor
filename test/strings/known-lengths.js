// texts that all have the same length are put together without asking for it
const equal = (a, b) => { if (a !== b || a.length !== b.length) throw new Error(`${JSON.stringify(a)} instead of ${JSON.stringify(b)}`); };
// 0, but not while compiling
const zero = process.argv.length > 90 ? 1 : 0;

const table = (n, make) => { const list = []; for (let i = zero; i < n; i++) list.push(make(i)); return list; };
const letters = table(64, i => String.fromCharCode(48 + i)), pairs = table(256, i => (i + 256).toString(16).slice(1));
const threes = table(100, i => String(i + 100)), fours = table(100, i => String(i + 1000));

const characters = n => letters[n & 63] + letters[n >> 6 & 63] + letters[n >> 12 & 63] + letters[n >> 18 & 63];
const mixed = n => pairs[n & 255] + '-' + threes[n % 100] + letters[n & 63] + n + fours[n % 100];
const two = n => letters[n & 63] + letters[n >> 6 & 63];
const half = (n, s) => pairs[n & 255] + s;
for (let i = zero; i < 3000; i += 7) {
  const c = k => String.fromCharCode(48 + (i >> k & 63)), hex = (i & 255) < 16 ? '0' + (i & 255).toString(16) : (i & 255).toString(16);
  equal(characters(i), [ c(0), c(6), c(12), c(18) ].join(''));
  equal(mixed(i), [ hex, '-', 100 + i % 100, c(0), i, 1000 + i % 100 ].join(''));
  equal(two(i), [ c(0), c(6) ].join(''));
  equal(half(i, ''), hex);
  equal(half(i, String(i)), [ hex, i ].join(''));
}

// characters that need two bytes, and some that only fit into one
const signs = table(40, i => String.fromCharCode(i % 3 ? 65 + i : 0x2190 + i)), marks = table(40, i => String.fromCharCode(200 + i));
for (let i = zero; i < 40; i++) {
  const s = String.fromCharCode(i % 3 ? 65 + i : 0x2190 + i), m = String.fromCharCode(200 + i);
  equal(signs[i] + marks[i] + signs[39 - i], [ s, m, String.fromCharCode((39 - i) % 3 ? 104 - i : 0x2190 + 39 - i) ].join(''));
  equal(marks[i] + marks[i], [ m, m ].join(''));
}

// of different lengths, one that is longer comes in later, and one that isn't there
const uneven = table(40, i => 'x'.repeat(i % 3)), grown = table(40, i => String(i + 10)), holes = table(40, i => String(i + 10));
if (zero === 0) grown[5] = 'longer';
delete holes[7];
for (let i = zero; i < 42; i++) {
  equal(`[${uneven[i % 40]}${uneven[(i + 1) % 40]}]`, [ '[', 'x'.repeat(i % 40 % 3), 'x'.repeat((i + 1) % 40 % 3), ']' ].join(''));
  equal(grown[i % 40] + grown[5], [ i % 40 === 5 ? 'longer' : i % 40 + 10, 'longer' ].join(''));
  equal(holes[i] + grown[4], [ i === 7 || i > 39 ? 'undefined' : i + 10, 14 ].join(''));
  equal(`${letters[i + 30]}${marks[39 - i]}`, [ i < 34 ? String.fromCharCode(78 + i) : 'undefined', i < 40 ? String.fromCharCode(239 - i) : 'undefined' ].join(''));
}

// one of a few, and sums of sums
const names = [ 'a', 'bb', 'ccc', '' ], digits = [ '0', '1', '2', '3' ], units = [ 'px', 'em', 'vh', '€m' ];
const unit = n => digits[n & 3] + units[n >> 2 & 3], five = n => letters[n & 63] + unit(n) + '!', six = n => two(n) + two(n + 1) + pairs[n & 255];
for (let i = zero; i < 200; i++) {
  const d = String(i & 3), u = i >> 2 & 3, l = k => String.fromCharCode(48 + (k & 63)), text = [ d, u ? u === 1 ? 'em' : u === 2 ? 'vh' : '€m' : 'px' ].join('');
  equal(names[i & 3] + names[i >> 2 & 3] + d, [ i & 3 ? i & 1 ? i & 2 ? '' : 'bb' : 'ccc' : 'a', u ? u & 1 ? u & 2 ? '' : 'bb' : 'ccc' : 'a', d ].join(''));
  equal(unit(i), text);
  equal(five(i) + unit(i) + five(i), [ l(i), text, '!', text, l(i), text, '!' ].join(''));
  equal(six(i), [ l(i), l(i >> 6), l(i + 1), l(i + 1 >> 6), (i + 256).toString(16).slice(1) ].join(''));
  equal(`${i & 1 ? digits[i & 3] : units[0]}${i & 1 ? 'on' : 'off'}`, [ i & 1 ? d : 'px', i & 1 ? 'on' : 'off' ].join(''));
}

// what is known about sums stays known in the next one
const code = n => String.fromCharCode(48 + (n & 63)), both = n => code(n) + code(n >> 6), list = n => both(n) + '-' + both(n + 1) + both(n + 2);
const kinds = [ 'a', 'bb', 'ccc', 'd' ], kind = n => kinds[n & 3] + kinds[n >> 2 & 3] + code(n), marked = n => letters[n] + 'x', twin = n => marked(n) + marked(n + 1);
for (let i = zero; i < 200; i++) {
  const l = k => String.fromCharCode(48 + (k & 63)), k = n => 'abcd'[n & 3].repeat((n & 3) + 1 & 3 || 1), at = n => n < 64 ? l(n) : 'undefined';
  equal(list(i), [ l(i), l(i >> 6), '-', l(i + 1), l(i + 1 >> 6), l(i + 2), l(i + 2 >> 6) ].join(''));
  equal(kind(i), [ k(i), k(i >> 2), l(i) ].join(''));
  equal(twin(i), [ at(i), 'x', at(i + 1), 'x' ].join(''));
}

// characters of texts, how long they are, and what they name
const text = 'constructor length €uro!'.slice(zero, -1);
const seen = {}, count = { a: 0, length: -1, constructor: 'own' };
let joined = '', sizes = 0;
const lasts = [];
for (let i = zero; i < text.length + 2; i++) {
  const c = text[i], d = text.at(i - 1);
  if (c !== undefined) {
    sizes += c.length;
    seen[c] = (seen[c] || 0) + 1;
    count[c] = i;
  }
  if (d !== undefined) lasts.push(d);
  joined += `${c}${d}`;
}
equal(String(sizes), String(text.length));
equal(`${lasts[0]}${lasts[1]}` + lasts.reduce((n, x) => n + x.length, 0), 'oc' + (text.length + 1));
equal(joined, [ ...text, undefined, undefined ].map((c, i) => c + (i ? i > text.length ? 'undefined' : text[i - 1] : 'o')).join(''));
equal(JSON.stringify([ seen.o, seen.t, seen['€'], seen.constructor === Object, count.length, count.constructor, count.a ]), '[3,3,1,true,-1,"own",0]');

// lists of character codes
const codes = [ 72 + zero, 105, 33 ];
equal(String.fromCharCode(...codes) + String.fromCharCode(...codes), 'Hi!Hi!');
equal(String.fromCharCode(codes[0], ...codes) + String.fromCharCode.apply(null, codes), 'HHi!Hi!');
equal(String.fromCharCode(0x1f600 + zero) + '\u{1f600}'[zero] + '\u{1f600}'[1 - zero], '\uf600\u{1f600}');
equal(codes.map(String.fromCharCode).map(x => x.length + x[0]).join(), '3H,3i,3!');

// parts of a text that grows
const twice = text => { let out = ''; for (const c of text.split('')) out += c + c; return out; };
const words = text => { let out = ''; for (const c of text.split(',')) out += c + c; return out; };
equal(words('one,two,three!'.slice(zero, -1)), 'oneonetwotwothreethree');
equal(twice('naïve €!'.slice(zero, -1)), 'nnaaïïvvee  €€');
equal(twice('plain!'.slice(zero, -1)), 'ppllaaiinn');
const grow = n => { let out = ''; for (let i = zero; i < n; i++) out += pairs[i & 255] + letters[i & 63] + kinds[i & 3]; return out; };
equal(String(grow(400).length), String(1200 + 700));
equal(grow(400).slice(1182, 1197), 'f9ibbfajcccfbkd');

console.log('ok');
