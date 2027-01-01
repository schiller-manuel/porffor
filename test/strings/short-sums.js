// Texts put together from parts: numbers of each length, texts around the lengths that are copied at once,
// and what lies next to them in memory stays as it is.
const cut = String(Date.now()).slice(99); // empty, but not known while compiling
const num = x => Number(cut + x);
const fail = [];
const same = (what, got, want) => { if (got !== want && fail.length < 20) fail.push(`${what}: ${JSON.stringify(got.slice(0, 200))}, not ${JSON.stringify(want.slice(0, 200))}`); };
// the same in another way
const joined = (...parts) => parts.join('');

// whole numbers, digit by digit
const digits = n => {
  let a = Math.abs(n), s = '';
  do { s = '0123456789'[a % 10] + s; a = (a - a % 10) / 10; } while (a > 0);
  return n < 0 ? '-' + s : s;
};
const edges = [ 0, 2 ** 31 - 1, 2 ** 31, 2 ** 32 - 1, 2 ** 32, 2 ** 53 - 1 ];
for (let n = 1; n < 2 ** 50; n *= 10) edges.push(n - 1, n, n + 1, n * 5 + 3, n * 9);
for (const a of [ ...edges, ...edges.map(x => -x) ].map(num)) {
  const d = digits(a), i = a | 0, e = digits(i), up = Math.abs(i % 1000), most = i >>> 12;
  same('any number', `<${a}>`, '<' + d + '>');
  same('two of them', `${a}${a}`, d + d);
  same('at the end', 'n = ' + a, 'n = ' + d);
  same('32 bits', `${i};${i}|`, e + ';' + e + '|');
  same('without a sign', `${most}px`, digits(most) + 'px');
  same('up to 999', `${up},${up}`, digits(up) + ',' + digits(up));
  same('up to 99', `${up % 100}%${up % 100}`, digits(up % 100) + '%' + digits(up % 100));
  same('up to 9', `${up % 10}${up % 10}:`, digits(up % 10) + digits(up % 10) + ':');
  same('below zero', `[${-up}]`, '[' + digits(-up) + ']');
  same('among other characters', `☃${i}→${a}`, '☃' + e + '→' + d);
}
// limits that are no powers of ten
for (let i = num(0); i < 2100; i++) {
  same('limits', `${i & 15}|${i & 127}|${i & 1023}|${(i & 63) + 36}|${(i & 3) + 7}|${-(i & 15)}|${(i & 1023) - 500}|${i}`, [ i & 15, i & 127, i & 1023, (i & 63) + 36, (i & 3) + 7, -(i & 15), (i & 1023) - 500, i ].map(digits).join('|'));
}
for (const [ n, d ] of [ [ -0, '0' ], [ .5, '0.5' ], [ -.25, '-0.25' ], [ 1 / 3, '0.3333333333333333' ], [ 1e21, '1e+21' ], [ -1.5e-7, '-1.5e-7' ], [ 123456.789, '123456.789' ], [ NaN, 'NaN' ], [ Infinity, 'Infinity' ], [ -Infinity, '-Infinity' ], [ 2 ** 64, '18446744073709552000' ], [ -5e-324, '-5e-324' ] ]) {
  const a = num(n);
  same('no whole number', `<${a}>`, '<' + d + '>');
  same('two that are none', `${a} ${a * 1}`, d + ' ' + d);
  same('among other characters', `${a}☃`, d + '☃');
}

// texts of every length. all are kept, and looked at once the last one is made
const letters = 'abcdefghijklmnopqrstuvwxyz0123456789'.repeat(800) + cut, others = 'äöü☃→αβγδ'.repeat(3000) + cut;
const made = [], wanted = [];
const keep = (got, ...parts) => { made.push(got); wanted.push(parts); };
const lengths = Array.from({ length: 70 }, (_, i) => i).concat(95, 96, 97, 127, 128, 129, 200, 235, 236, 237, 238, 239, 240, 250, 251, 252, 253, 254, 255, 256, 257, 300, 511, 1000, 16383, 16384, 16385, 20000,
  // with 16 characters more they fill their place in memory
  268, 492, 556, 1004, 1132, 2028, 2284, 4076, 4588, 7660, 8172);
for (const a of lengths) for (const b of [ 0, 1, 2, 8, 15, 16, 17, 31, 32, 33, 47, 64, 130 ]) {
  const x = letters.slice(0, a) + cut, y = letters.slice(7, 7 + b), z = others.slice(0, b);
  keep(x + y, x, y);
  keep(`${y}-${x}`, y, '-', x);
  keep(`<${x}>${y}</${x}>`, '<', x, '>', y, '</', x, '>');
  keep(`${x}${a}: ${y}${y}${b}`, x, a, ': ', y, y, b);
  keep(x + z, x, z);
  keep(`${z}${a}${x}|${y}`, z, a, x, '|', y);
  // parts of texts that aren't made first
  const from = (a * 7 + b) % 100;
  keep(`${letters.slice(from, from + a)}=${letters.slice(b, b + b)}`, letters.slice(from, from + a), '=', letters.slice(b, b + b));
  keep(`${letters[from]}${letters[b]}${y}`, letters[from], letters[b], y);
}
// characters that are looked up, which may be too large for one byte
for (let i = 0; i < 200; i++) {
  const x = letters.slice(i, i * 2 & 63) + cut, a = others[i], b = letters[i], c = others.charAt(i + 1);
  keep(`${a}${b}${x}`, a, b, x);
  keep(`${b}:${x}${a}`, b, ':', x, a);
  keep('<' + c + x + '>' + i, '<', c, x, '>', i);
}
// how long they are is known while compiling: what fills its place, and a character more
for (let i = num(0); i < 300; i++) {
  const a = (i & 511) + 100, b = i & 7;
  keep(`${a}:${a}:${a}.`, a, ':', a, ':', a, '.');
  keep(`${a}:${a}:${a}${b}.`, a, ':', a, ':', a, b, '.');
  keep(`${b}: some of what it says, ${a}`, b, ': some of what it says, ', a);
  keep(`${b}: some of what it says, ${a}${b}`, b, ': some of what it says, ', a, b);
}
made.forEach((x, i) => same(`text ${i}`, x, joined(...wanted[i])));

// constant parts of every length
const constants = [
  (x, y) => `${x}a${y}`, (x, y) => `${x}ab${y}`, (x, y) => `${x}abc${y}`, (x, y) => `${x}abcd${y}`, (x, y) => `${x}abcde${y}`,
  (x, y) => `${x}abcdef${y}`, (x, y) => `${x}abcdefg${y}`, (x, y) => `${x}abcdefgh${y}`, (x, y) => `${x}abcdefghi${y}`, (x, y) => `${x}abcdefghij${y}`,
  (x, y) => `${x}abcdefghijk${y}`, (x, y) => `${x}abcdefghijkl${y}`, (x, y) => `${x}abcdefghijklm${y}`, (x, y) => `${x}abcdefghijklmn${y}`,
  (x, y) => `${x}abcdefghijklmno${y}`, (x, y) => `${x}abcdefghijklmnop${y}`, (x, y) => `${x}abcdefghijklmnopq${y}`,
  (x, y) => `${x}abcdefghijklmnopqr${y}`, (x, y) => x + y + 'a', (x, y) => x + y + 'ab', (x, y) => x + y + 'abc', (x, y) => x + y + 'abcd',
  (x, y) => x + y + 'abcde', (x, y) => x + y + 'abcdef', (x, y) => x + y + 'abcdefg', (x, y) => x + y + 'abcdefgh', (x, y) => x + y + 'abcdefghi',
  (x, y) => x + y + 'abcdefghij', (x, y) => x + y + 'abcdefghijk', (x, y) => x + y + 'abcdefghijkl', (x, y) => x + y + 'abcdefghijklm',
  (x, y) => x + y + 'abcdefghijklmn', (x, y) => x + y + 'abcdefghijklmno', (x, y) => x + y + 'abcdefghijklmnop', (x, y) => x + y + 'abcdefghijklmnopq',
  (x, y) => x + y + 'abcdefghijklmnopqr', (x, y) => `${x}abcdefghijklmnopqrstuvw${y}`, (x, y) => `${x}abcdefghijklmnopqrstuvwx${y}`,
  (x, y) => `${x}abcdefghijklmnopqrstuvwxy${y}`, (x, y) => `${x}abcdefghijklmnopqrstuvwxyz01234${y}`,
  (x, y) => `${x}abcdefghijklmnopqrstuvwxyz012345${y}`, (x, y) => `${x}abcdefghijklmnopqrstuvwxyz0123456${y}`
], given = [ [ '', '' ], [ 'x', '' ], [ 'some text', '-' ], [ 'x', 'longer than what is next to it' ] ].map(l => l.map(x => x + cut));
constants.forEach((f, k) => {
  const c = letters.slice(0, k < 36 ? k % 18 + 1 : [ 23, 24, 25, 31, 32, 33 ][k - 36]) + cut, all = given.map(([ x, y ]) => f(x, y));
  all.forEach((got, i) => same(`constant ${k}`, got, k > 17 && k < 36 ? joined(...given[i], c) : joined(given[i][0], c, given[i][1])));
});

// texts more is added to
for (const step of [ 1, 15, 16, 17, 33, 100 ]) {
  let out = '', few = '<' + cut;
  const parts = [], less = [ '<' ];
  for (let i = 0; i < 300; i++) {
    const x = letters.slice(i, i + step) + cut;
    out += `${x}:${i * 37};`;
    parts.push(x, ':', i * 37, ';');
    if (i % 20 === 0) { few += x; less.push(x); }
  }
  same(`added ${step} at a time`, out, joined(...parts));
  same(`added ${step} at a time, a few`, few, joined(...less));
}

// where texts are replaced in any order the free places between those in use are as small as one of them
const ends = [ '', 'a', 'of it', 'in the middle', 'and a good deal longer', 'so that all sizes up to some hundred bytes are in use, one next to the other' ].map(x => x + cut);
const text = i => `${ends[i % 6]}-${i}:${ends[i % 5]}`, wide = i => `${ends[i % 6]}☃${i}${ends[i % 5]}`;
const cells = [], numbers = [];
for (let i = 0; i < 30000; i++) { cells.push(i % 8 ? text(i) : wide(i)); numbers.push(i); }
let seed = 1;
for (let i = 30000; i < 400000; i++) {
  seed = Math.imul(seed, 1103515245) + 12345 & 0x7fffffff;
  const at = (seed >>> 8) % 30000;
  cells[at] = i % 8 ? text(i) : wide(i);
  numbers[at] = i;
}
let all = 0;
cells.forEach((x, k) => {
  const i = numbers[k];
  same(`cell ${k}`, x, i % 8 ? joined(ends[i % 6], '-', i, ':', ends[i % 5]) : joined(ends[i % 6], '☃', i, ends[i % 5]));
  all += x.length;
});

// and the same for longer ones
const start = i => letters.slice(i % 30, 250 + i * 37 % 900), long = i => `${start(i)}${i}|${ends[i % 6]}`;
const places = [], which = [];
for (let i = 0; i < 3000; i++) { places.push(long(i)); which.push(i); }
for (let i = 3000; i < 40000; i++) {
  seed = Math.imul(seed, 1103515245) + 12345 & 0x7fffffff;
  const at = (seed >>> 8) % 3000;
  places[at] = long(i);
  which[at] = i;
}
places.forEach((x, k) => {
  const i = which[k];
  same(`place ${k}`, x, joined(start(i), i, '|', ends[i % 6]));
  all += x.length;
});

if (fail.length) throw new Error(fail.join('\n'));
console.log(made.length, made.reduce((n, x) => n + x.length, 0), all);
