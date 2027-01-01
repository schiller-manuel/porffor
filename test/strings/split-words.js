// split: the places of a separator are found for 64 characters at once, the parts go into blocks that lie side by side
const cut = String(Date.now()).slice(99);
const ok = (x, name) => { if (!x) throw new Error(name); };
// what split has to give, a character at a time
const parts = (s, sep) => {
  const out = [];
  let from = 0, at = 0;
  while (at + sep.length <= s.length) {
    let k = 0;
    while (k < sep.length && s.charCodeAt(at + k) === sep.charCodeAt(k)) k++;
    if (k < sep.length) { at++; continue; }
    out.push(s.slice(from, at));
    from = at += sep.length;
  }
  out.push(s.slice(from));
  return out;
};
const same = (a, b, name) => {
  ok(a.length === b.length, name + ': ' + a.length + ' parts, not ' + b.length);
  for (let i = 0; i < a.length; i++) ok(a[i] === b[i] && a[i].length === b[i].length, name + ': part ' + i + ' is ' + a[i].slice(0, 40) + ', not ' + b[i].slice(0, 40));
};
// letters that differ from place to place
const word = (n, k, wide) => {
  let s = cut;
  for (let i = 0; i < n; i++) s += String.fromCharCode((wide ? 0x430 : 97) + (i * 7 + k * 3) % 26);
  return s;
};

const known = s => [ s.split(' '), s.split(', '), s.split('--'), s.split('<br>'), s.split('\u2028'), s.split('\u00e9'), s.split('\u0436\u0437'), s.split('\u012c'), s.split('\u012c\u0120') ];
// the last two are a comma and a space when only the lower half of a unit is looked at
const seps = [ ' ', ', ', '--', '<br>', '\u2028', '\u00e9', '\u0436\u0437', '\u012c', '\u012c\u0120' ];
const check = (s, name) => {
  const got = known(s);
  for (let i = 0; i < seps.length; i++) {
    const want = parts(s, seps[i]);
    same(got[i], want, name + ' by ' + seps[i]);
    same(s.split(seps[i] + cut), want, name + ' by ' + seps[i] + ', made');
  }
};

function lengths() {
  const sizes = [ 0, 1, 2, 3, 11, 12, 13, 14, 27, 28, 29, 59, 60, 61, 62, 63, 64, 65, 123, 124, 125, 126, 127, 128, 129, 250, 251, 252, 253, 254, 300, 1020, 4090, 8187, 8188, 8189, 9000 ];
  for (const wide of [ false, true ]) for (const n of sizes) {
    const one = word(n, 1, wide);
    for (const sep of seps) {
      check(one, 'one of ' + n);
      check(one + sep, n + ' and a separator');
      check(sep + one, 'a separator and ' + n);
      check(word(3, 2, wide) + sep + one + sep + word(5, 3, false) + sep + one, 'between of ' + n);
      if (n > 300) break;
    }
  }
}
// a separator at each place of texts around 64 units, and two that share a unit
function places() {
  for (const wide of [ false, true ]) for (const n of [ 1, 2, 3, 62, 63, 64, 65, 66, 127, 128, 129 ]) for (let at = 0; at < n; at++) {
    const a = word(at, 1, wide), b = word(n - at - 1, 2, wide);
    for (const c of [ ' ', ',', '-', '<' ]) {
      const s = a + c + b;
      same(s.split(' '), parts(s, ' '), 'at ' + at + ' of ' + n);
      same(s.split(', '), parts(s, ', '), 'at ' + at + ' of ' + n);
      const t = a + c + c + c + ' ' + b;
      same(t.split(', '), parts(t, ', '), 'some at ' + at + ' of ' + n);
      same(t.split('--'), parts(t, '--'), 'some at ' + at + ' of ' + n);
      same(t.split(c + c), parts(t, c + c), 'pairs at ' + at + ' of ' + n);
      same(t.split('-- '), parts(t, '-- '), 'some at ' + at + ' of ' + n);
    }
  }
}
// what stands behind the end of a text that is a part of another one isn't the rest of a separator
const start = (s, n) => s.slice(0, n);
function ends() {
  for (const wide of [ false, true ]) for (const n of [ 3, 5, 12, 13, 29, 61, 62, 63, 64, 65, 66, 126, 127, 128, 129, 193 ]) for (const sep of seps) {
    for (let k = 1; k < sep.length; k++) check(start(word(n - k, 1, wide) + sep + word(40, 2, wide), n), 'an end in a separator, ' + n);
  }
}
// how many parts an array has room for
function counts() {
  for (const wide of [ false, true ]) for (let n = 1; n < 140; n += n < 35 ? 1 : 7) {
    const list = [];
    for (let i = 0; i < n; i++) list.push(word(i % 4, i, wide && i % 3 === 0));
    const s = list.join(','), a = s.split(','), b = s.split(/,/), c = s.split(/(,)/);
    same(a, list, n + ' parts');
    same(b, list, n + ' parts by a pattern');
    ok(c.length === n * 2 - 1 && c.every((x, i) => i % 2 ? x === ',' : x === list[i / 2]), n + ' parts and groups');
    // they can grow and have properties like others
    a.push('more'); a.unshift('first');
    ok(a.length === n + 2 && a[0] === 'first' && a[n + 1] === 'more' && a[1] === list[0] && a[n] === list[n - 1], n + ' parts and two');
    b.length = n + 3;
    ok(b.length === n + 3 && b[n] === undefined && !(n in b) && b[n - 1] === list[n - 1], n + ' parts and room');
  }
}
function characters() {
  for (const s of [ '', 'a', 'abc', '\u00e9\u00ff', '\u0436', 'a\u0436b\u2028c', '\ud83d\ude00x', word(200, 1, false), word(200, 1, true) ]) {
    const a = (s + cut).split(''), b = (s + cut).split(cut);
    ok(a.length === s.length && b.length === s.length, s + ': ' + a.length);
    for (let i = 0; i < a.length; i++) ok(a[i] === s[i] && b[i] === s[i] && a[i].length === 1, s + ' at ' + i);
  }
}
// one that isn't cut is itself, one that is empty has one part
function whole() {
  const s = word(20, 1, false) + cut;
  ok(s.split('!').length === 1 && s.split('!')[0] === s && s.split('\u0436')[0] === s && s.split('?!')[0] === s, 'not in it');
  const e = cut;
  ok(e.split(',').length === 1 && e.split(',')[0] === '' && e.split(', ').length === 1 && e.split('abc').length === 1, 'an empty one');
  ok(e.split(/,/).length === 1 && e.split(/,?/).length === 0, 'an empty one by a pattern');
  ok(s.split(undefined)[0] === s && s.split()[0] === s, 'without a separator');
  const a = s.split('!');
  a.push('x');
  ok(a.length === 2 && a[0] === s && a[1] === 'x', 'not in it, and one more');
}
// some texts die, others stay: the collector comes in the middle of arrays and between them
function kept() {
  const lines = [];
  for (let i = 0; i < 40; i++) {
    const list = [];
    for (let k = 0; k < (i % 7 === 0 ? 120 : i % 9 + 1); k++) list.push(word(i % 11 === 0 ? 300 : (i * k) % 31, k, i % 5 === 0));
    lines.push(list.join(i % 2 ? ' ' : ', '));
  }
  const stay = [], tables = [], most = lines.map(s => {
    let words = 0, spaces = 1;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === ' ') spaces++;
      if (s[i] >= 'a' && s[i] <= 'z' && !(s[i - 1] >= 'a' && s[i - 1] <= 'z')) words++;
    }
    return { words, spaces, commas: parts(s, ', ').length };
  });
  let sum = 0, all = 0;
  for (let r = 0; r < 6000; r++) {
    const line = lines[r % 40], a = r % 2 ? line.split(' ') : line.split(', '), b = line.match(/[a-z]+/g), c = line.split(/,? /);
    sum += a.length + c.length + (b === null ? 0 : b.length);
    all += (r % 2 ? most[r % 40].spaces : most[r % 40].commas) + most[r % 40].spaces + most[r % 40].words;
    stay[r % 701] = a;
    if (r % 500 === 7) tables.push({ r, a, b, c, all: line.split('') });
  }
  ok(sum === all, 'all of them: ' + sum + ', not ' + all);
  for (let i = 0; i < stay.length; i++) {
    let r = i;
    while (r + 701 < 6000) r += 701;
    same(stay[i], parts(lines[r % 40], r % 2 ? ' ' : ', '), 'kept ' + i);
  }
  for (const t of tables) {
    const line = lines[t.r % 40];
    same(t.a, parts(line, t.r % 2 ? ' ' : ', '), 'kept in an object');
    ok(t.all.join('') === line && t.c.join('') === line.replace(/,? /g, ''), 'kept characters');
    ok(t.b === null || t.b.join('') === line.replace(/[^a-z]/g, ''), 'kept matches');
  }
}
// the collector comes in the middle of a long one: parts after that are younger than the array, and only it has them
function long() {
  const words = [], list = [];
  for (let i = 0; i < 997; i++) words.push(word(2 + i % 13, i, false));
  for (let i = 0; i < 300000; i++) list.push(words[i * 7 % 997]);
  const s = list.join(' ');
  let last = list;
  for (let r = 0; r < 15; r++) {
    const a = r % 3 ? s.split(r % 2 ? ' ' : / /) : s.match(/[a-z]+/g);
    same(last, list, 'a long one, ' + r);
    last = a;
  }
  same(last, list, 'the last long one');
}
// an array with a property of its own
function named() {
  const a = (word(5, 1, false) + ' ' + word(6, 2, false)).split(' ');
  a.source = 'x';
  ok(a.length === 2 && a.source === 'x' && a[0] === word(5, 1, false) && a[1] === word(6, 2, false), 'with a property');
}

lengths();
places();
ends();
counts();
characters();
whole();
kept();
long();
named();
console.log('ok');
