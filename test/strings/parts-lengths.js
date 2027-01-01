// parts of a text of every length, one after another in memory: what is behind a part must not be taken for a piece of it, and
// making one must not touch the next
const later = process.argv[9] ?? '';
let failed = 0;
const check = (name, got, want) => {
  if (got !== want && ++failed < 20) console.log(name, 'is', JSON.stringify(got), 'not', JSON.stringify(want));
};

// n characters, others for each k
const word = (n, k, from) => {
  let s = '' + later;
  for (let i = 0; i < n; i++) s += String.fromCharCode(from + (i * 7 + k) % 26);
  return s;
};
const lengths = [ 0, 1, 2, 3, 11, 12, 13, 27, 28, 29, 30, 44, 45, 60, 61, 76, 77, 92, 93, 123, 124, 125, 126, 127, 128, 129, 130, 250, 251, 252, 253, 254, 260, 600 ];
const pieces = (from, step) => lengths.map((_, k) => word(lengths[k * step % lengths.length], k, from));

// the simplest way to split
const slowly = (s, by) => {
  const out = [];
  let part = '';
  for (let i = 0; i < s.length; i++) {
    let same = true;
    for (let k = 0; k < by.length; k++) if (s.charCodeAt(i + k) !== by.charCodeAt(k)) same = false;
    if (!same) { part += String.fromCharCode(s.charCodeAt(i)); continue; }
    out.push(part);
    part = '';
    i += by.length - 1;
  }
  out.push(part);
  return out;
};
const same = (name, got, want) => {
  check(name + ' length', got.length, want.length);
  for (let i = 0; i < want.length; i++) check(name + ' ' + i, got[i], want[i]);
};

const split = (s, by) => {
  const a = s.split(by), b = s.split(by);
  // the parts again: each is a text of its own, with something else behind it
  for (let i = 0; i < a.length; i++) {
    same('a part again', a[i].split(by), [ b[i] ]);
    check('a part is found', a[i].indexOf(by), -1);
  }
  return a;
};

for (const from of [ 97, 0x430 ]) for (const step of [ 1, 3, 5, 7 ]) {
  const list = pieces(from, step);
  // the last ones have a byte that looks like a comma
  for (const by of [ ',', ', ', '--', '-=-', '\xe9', '\u042c', '\u042c,', ',\u042c' ]) {
    const s = list.join(by), name = JSON.stringify(by) + ' ' + from + ' ' + step;
    same(name, split(s, by), list);
    same(name + ' slowly', split(s, by), slowly(s, by));
    same(name + ' at the ends', split(by + s + by, by), [ '', ...list, '' ]);
    check(name + ' replaced', s.replaceAll(by, '+'), list.join('+'));
    check(name + ' replaced by more', s.replaceAll(by, ' and '), list.join(' and '));
    check(name + ' taken out', s.replaceAll(by, ''), list.join(''));
  }
  const s = list.join(','), full = list.filter(x => x.length > 0);
  same('expression', s.split(/,/), list);
  same('with a group', s.split(/(,)/).filter((x, i) => i % 2 === 0), list);
  same('all matches', s.match(/[^,]+/g), full);
}

// many next to each other, a whole text, too short ones
for (let n = 0; n < 140; n++) {
  const commas = ','.repeat(n) + later;
  same('commas ' + n, commas.split(','), Array.from({ length: n + 1 }, () => ''));
  same('two and two ' + n, commas.split(',,'), slowly(commas, ',,'));
  same('mixed ' + n, ('x,'.repeat(n) + later).split(',x'), slowly('x,'.repeat(n) + later, ',x'));
  const text = word(n, n, 97);
  check('whole ' + n, text.split(',')[0], text);
  for (let a = 0; a <= n; a += 1 + (n >> 4)) {
    let want = '';
    for (let i = a; i < n; i++) want += text[i];
    check('end from ' + a + ' of ' + n, text.slice(a), want);
    want = '';
    for (let i = 0; i < a; i++) want += text[i];
    check('start to ' + a + ' of ' + n, text.slice(0, a), want);
  }
}
for (const s of [ '', 'a', ',', ', ', ' ,' ]) for (const by of [ ',', ', ', ',,', ',,,' ]) same(JSON.stringify(s) + ' by ' + JSON.stringify(by), (s + later).split(by), slowly(s, by));

// all kinds of neighbours
let seed = 7;
const random = n => (seed = seed * 1103515245 + 12345 & 0x7fffffff) >> 12 & n - 1;
for (let round = 0; round < 400; round++) {
  let s = '' + later;
  for (let i = 0; i < round; i++) s += ', a\u042c'[random(round % 3 ? 2 : 4)];
  for (const by of [ ',', ' ', ', ', ' ,', ',,', ',-', ', ,', '\u042c', '\u042c,' ]) {
    const want = slowly(s, by);
    same(JSON.stringify(by) + ' in round ' + round, s.split(by), want);
    check(JSON.stringify(by) + ' replaced in round ' + round, s.replaceAll(by, '__'), want.join('__'));
  }
}
const many = 'x,'.repeat(300000) + later;
check('many', many.split(',').length, 300001);
check('many replaced', many.replaceAll(',', '').length, 300000);
check('many taken', many.match(/x/g).length, 300000);

// holes between texts that stay: filling them must leave the others alone
const kept = [], plain = [];
for (let round = 0; round < 60; round++) {
  const list = pieces(round % 2 ? 97 : 0x430, 1 + round % 7).concat(pieces(97, 1 + round % 5));
  const parts = list.join(';').split(';');
  for (let i = 0; i < parts.length; i++) if ((i * 7 + round) % 3 === 0) { kept.push(parts[i]); plain.push([ parts[i].length, parts[i].charCodeAt(0), parts[i].charCodeAt(parts[i].length - 1) ]); }
  let waste = 0;
  for (let i = 0; i < 400; i++) waste += (list[i % list.length] + i).split(';').length + word(i % 40, i, 97).length;
  check('waste', waste, 400 + 20 * 39 * 10);
}
for (let i = 0; i < kept.length; i++) {
  const [ n, first, last ] = plain[i];
  check('kept ' + i, kept[i].length, n);
  if (n > 0) { check('kept first ' + i, kept[i].charCodeAt(0), first); check('kept last ' + i, kept[i].charCodeAt(n - 1), last); }
}
console.log(failed ? failed + ' wrong' : 'ok');
if (failed) throw new Error(failed + ' failed');
