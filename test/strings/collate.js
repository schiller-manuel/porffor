// localeCompare and Intl.Collator in C against the rules in intl.js: collators for searching have the same order but never take the short way
const fail = (what, got, want) => { throw new Error(what + ': got ' + got + ', want ' + want); };
const chars = [];
const range = (from, to, step) => { for (let c = from; c < to; c += step) chars.push(String.fromCharCode(c)); };
range(0, 0x180, 1);
range(0x180, 0x250, 7);
range(0x370, 0x530, 5);
range(0x2000, 0x2070, 9);
chars.push('\u0300', '\u0301', '\u0323', '\u3042', '\u304c', '\u4e2d', '\u65e5', '\uac00', '\uac01', '\uac1b', '\uac1c', '\ud7a3', '\ud83d\ude42', '\ud83d', '\u1e00', '\u20ac');

let seed = 12345;
const random = n => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >> 8) % n; };
const pools = [ 'abAB', 'a\u00e1\u00e0\u00e2A\u00c1o\u00f6O', '0123', 'a0 19', 'aA1-0', 'e\u00e9\u0301\u0300\u0323', '\u0441\u0421\u0439\u0419\u0438\u0418\u0451', '\u03b1\u03ac\u0391\u0386\u03ca\u0390',
  '\uac00\uac01\uac1b\uac1ca\u4e2d', '\u00dfsS\u00e6aeo', 'a\u0001b\u007f', '\u201c\u201d"\u2019\'a', '\u00f8o\u00d8O\u0111d\u00f0\u0142l\u0140\u017fs' ];
const pick = (pool, text, length) => { while (text.length < length) text += pool[random(pool.length)]; return text; };

for (const options of [ {}, { numeric: true }, { sensitivity: 'base' }, { sensitivity: 'accent' }, { sensitivity: 'case' }, { caseFirst: 'upper' }, { numeric: true, sensitivity: 'base' } ]) {
  const fast = new Intl.Collator('en', options).compare, slow = new Intl.Collator('en', { ...options, usage: 'search' }).compare;
  const check = (a, b) => { if (fast(a, b) !== slow(a, b)) fail(JSON.stringify([ options, a, b ]), fast(a, b), slow(a, b)); };
  for (let i = 0; i < chars.length; i++) for (let k = 0; k < 12; k++) check(chars[i], chars[random(chars.length)]);
  for (const pool of pools) for (let k = 0; k < 60; k++) {
    const a = pick(pool, '', random(8));
    check(a, pick(pool, a.slice(0, random(4)), random(8)));
  }
}

// calls in place: options known when compiling, values that are no text, receivers that aren't strings
const orders = (a, b) => [ a.localeCompare(b), a.localeCompare(b, 'en', { numeric: true }), a.localeCompare(b, undefined, { sensitivity: 'base' }),
  a.localeCompare(b, 'en', { sensitivity: 'accent' }), a.localeCompare(b, 'en', { sensitivity: 'case' }), a.localeCompare(b, 'en', { caseFirst: 'upper' }) ].join();
const is = (what, got, want) => { if (got !== want) fail(what, got, want); };
is('digits', orders('item 10', 'item 9'), '-1,1,-1,-1,-1,-1');
is('leading zeros', orders('a007', 'a7'), '-1,0,-1,-1,-1,-1');
is('digits go on', orders('12', '1'), '1,1,1,1,1,1');
is('case', orders('Resume', 'resume'), '1,1,0,0,1,-1');
is('accent', orders('r\u00e9sum\u00e9', 'resume'), '1,1,0,1,0,1');
is('later letter', orders('\u00c9b', 'ea'), '1,1,1,1,1,1');
is('marks', orders('e\u0301', '\u00e9'), '0,0,0,0,0,0');
is('mark after a letter with an accent', orders('e\u0300', '\u00e9'), '1,1,0,1,0,1');

const own = { localeCompare(x) { return 'own ' + x; } };
const compare = (a, b) => a.localeCompare(b);
is('own method', compare(own, 'x'), 'own x');
is('number', compare('12', 12), 0);
is('undefined', compare('undefined'), 0);
is('object', compare('a', { toString() { return 'b'; } }), -1);
let calls = 0;
is('one evaluation', 'a'.localeCompare((calls++, { toString() { calls++; return 'b'; } })) + ' ' + calls, '-1 2');
for (const x of [ null, undefined, 5, {} ]) {
  let error = null;
  try { compare(x, 'a'); } catch (e) { error = e; }
  if (!(error instanceof TypeError)) fail('receiver ' + x, error, 'TypeError');
}
is('sorted', [ 'b', '\u00e4', 'C', 'a', 'A' ].sort((a, b) => a.localeCompare(b)).join(), 'a,A,\u00e4,b,C');
console.log('ok');
