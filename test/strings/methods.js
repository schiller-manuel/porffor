// startsWith, endsWith, includes, lastIndexOf, at, repeat, padStart, padEnd and replaceAll in typed code,
// against slow ones: lengths around 8 and 16, one- and two-byte texts, every kind of position
const later = String(Date.now()).slice(99);
const check = (what, got, want) => {
  if (got !== want && (got === got || want === want)) throw new Error(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};
const place = (p, n) => p !== p || p < 0 ? 0 : p > n ? n : Math.trunc(p);
const there = (s, t, at) => {
  if (at < 0 || at + t.length > s.length) return false;
  for (let i = 0; i < t.length; i++) if (s.charCodeAt(at + i) !== t.charCodeAt(i)) return false;
  return true;
};
const first = (s, t, p) => {
  for (let i = p; i + t.length <= s.length; i++) if (there(s, t, i)) return i;
  return -1;
};
const last = (s, t, p) => {
  for (let i = p; i >= 0; i--) if (there(s, t, i)) return i;
  return -1;
};
const many = (t, n) => {
  let out = '';
  while (out.length < n) for (let i = 0; i < t.length && out.length < n; i++) out += t.charAt(i);
  return out;
};

const places = [ 0, 1, 2, 7, 8, 9, 16, -1, -8, -17, 0.9, -0.9, 7.5, NaN, Infinity, -Infinity, 1e10, -1e10, 2 ** 32, 2 ** 53 ];
const compare = (s, t) => {
  const n = s.length, what = JSON.stringify([ s, t ]);
  check(what + ' starts', s.startsWith(t), there(s, t, 0));
  check(what + ' ends', s.endsWith(t), there(s, t, n - t.length));
  check(what + ' includes', s.includes(t), first(s, t, 0) >= 0);
  check(what + ' last', s.lastIndexOf(t), last(s, t, n));
  // in a part that isn't copied
  const part = s.slice(1, 12);
  if (part.startsWith(t) !== there(s.slice(1, 12) + '', t, 0)) check(what + ' start of a part', 'wrong', '');
  if (part.endsWith(t) !== there(s.slice(1, 12) + '', t, Math.min(11, Math.max(0, n - 1)) - t.length)) check(what + ' end of a part', 'wrong', '');
  for (const p of places) {
    check(`${what} starts at ${p}`, s.startsWith(t, p), there(s, t, place(p, n)));
    check(`${what} ends at ${p}`, s.endsWith(t, p), there(s, t, place(p, n) - t.length));
    check(`${what} includes from ${p}`, s.includes(t, p), first(s, t, place(p, n)) >= 0);
    check(`${what} last from ${p}`, s.lastIndexOf(t, p), last(s, t, p !== p ? n : place(p, n)));
    if (p < 99) {
      const by = Math.max(0, place(p, 99) - n);
      check(`${what} padStart ${p}`, s.padStart(p, t), t ? many(t, by) + s : s);
      check(`${what} padEnd ${p}`, s.padEnd(p, t), t ? s + many(t, by) : s);
      check(`${what} padEnd ${p} with spaces`, s.padEnd(p), s + many(' ', by));
      if (p > -1 || p !== p) check(`${what} repeat ${p}`, t.repeat(p), many(t, t.length * place(p, 99)));
    }
  }
  for (const by of [ '', '_', t + t, 'more than eight' ]) if (t) check(`${what} replaceAll ${by}`, s.replaceAll(t, by), s.split(t).join(by));
};
const texts = [];
for (const chars of [ 'ab', 'abcAZ-', 'a\xe9\xff', 'ab\u0100', '\u4e00\u4eff', 'x\ud83d\ude00' ]) {
  for (const n of [ 0, 1, 2, 7, 8, 9, 15, 16, 17, 33 ]) {
    let s = later;
    for (let i = 0; i < n; i++) s += chars[(i * i + (i >> 2)) % chars.length];
    texts.push(s);
  }
}
for (const s of texts) {
  for (const n of [ 0, 1, 2, 3, 8, 9, 16, 17 ]) {
    const start = s.slice(0, n), end = s.slice(-n), middle = s.slice(3, 3 + n);
    compare(s, start);
    compare(s, end);
    compare(s, middle);
    // the same low byte
    if (start) compare(s, String.fromCharCode(start.charCodeAt(0) ^ 256) + start.slice(1));
    if (n > 2) compare(s, start.slice(0, -1) + '!'), compare(s, '!' + end.slice(1)), compare(s, start.slice(0, n >> 1) + '\u0161' + start.slice((n >> 1) + 1));
  }
  for (let i = -36; i < 36; i++) {
    const want = s[i < 0 ? i + s.length : i];
    check(`${s} at ${i}`, s.at(i), want);
    if ((s.at(i) === 'a') !== (want === 'a')) throw new Error(`${s} at ${i} is a`);
  }
  for (const p of places) check(`${s} at ${p}`, s.at(p), p !== p ? s[0] : Math.abs(p) < 99 ? s[Math.trunc(p) < 0 ? Math.trunc(p) + s.length : Math.trunc(p)] : undefined);
}

// arguments known while compiling
const known = [
  [ '', s => [ s.startsWith(''), s.endsWith(''), s.includes(''), s.lastIndexOf(''), s.startsWith('', 99), s.endsWith('', -1) ] ],
  [ 'a', s => [ s.startsWith('a'), s.endsWith('a'), s.includes('a'), s.lastIndexOf('a'), s.startsWith('a', 0), s.endsWith('a', undefined) ] ],
  [ 'abb', s => [ s.startsWith('abb'), s.endsWith('abb'), s.includes('abb'), s.lastIndexOf('abb'), s.startsWith('abb', undefined), s.endsWith('abb', 99) ] ],
  [ 'aabababb', s => [ s.startsWith('aabababb'), s.endsWith('aabababb'), s.includes('aabababb'), s.lastIndexOf('aabababb'), s.startsWith('aabababb', -1), s.endsWith('aabababb', 1e9) ] ],
  [ 'aababababa', s => [ s.startsWith('aababababa'), s.endsWith('aababababa'), s.includes('aababababa'), s.lastIndexOf('aababababa'), s.startsWith('aababababa', NaN), s.endsWith('aababababa', Infinity) ] ],
  [ '\xe9\xff', s => [ s.startsWith('\xe9\xff'), s.endsWith('\xe9\xff'), s.includes('\xe9\xff'), s.lastIndexOf('\xe9\xff'), s.startsWith('\xe9\xff', .5), s.endsWith('\xe9\xff', 2 ** 40) ] ],
  [ '\u4e00\u4eff', s => [ s.startsWith('\u4e00\u4eff'), s.endsWith('\u4e00\u4eff'), s.includes('\u4e00\u4eff'), s.lastIndexOf('\u4e00\u4eff'), s.startsWith('\u4e00\u4eff', null), s.endsWith('\u4e00\u4eff', '99') ] ]
];
for (const s of texts) for (const [ t, all ] of known) {
  const starts = there(s, t, 0), ends = there(s, t, s.length - t.length), at = last(s, t, s.length);
  check(`${s} and the known ${t}`, all(s).join(), [ starts, ends, at >= 0, at, starts || t === '', ends || t === '' ].join());
}

// what throws, and objects
const text = 'a.b.c' + later, name = f => { try { return String(f()); } catch (e) { return e.name; } };
let order = '';
const n = { valueOf() { order += 'n'; return 7; } }, t = { toString() { order += 't'; return '.'; } };
check('errors and objects', [
  () => text.repeat(-1), () => text.repeat(Infinity), () => text.repeat(2 ** 30), () => (later + '').repeat(2 ** 30), () => text.startsWith(/a/), () => text.includes(/a/, 1), () => text.endsWith([ /c/ ][+later]),
  () => text.replaceAll(/\./, ''), () => text.replaceAll(/(\.)/g, '[$1$&]'), () => text.replaceAll('.', '$$$&'), () => text.replaceAll('', '-'), () => text.replaceAll('.', () => '+'),
  () => text.padStart(n, t), () => text.padEnd(n, t), () => text.repeat({ valueOf: () => 2 }), () => text.at(n), () => text.at(later ? 1 : 10n), () => text.at(later ? 1 : Symbol()), () => text.startsWith(t, 1), () => text.lastIndexOf(t, n), () => text.includes(undefined), () => text.startsWith(null)
].map(name).join(' '), 'RangeError RangeError RangeError  TypeError TypeError TypeError TypeError a[..]b[..]c a$.b$.c -a-.-b-.-c- a+b+c ..a.b.c a.b.c.. a.b.ca.b.c undefined TypeError TypeError true 3 false false');
check('order', order, 'ntntnttn');
// nobody needs the value, but it has to throw and to convert
order = '';
text.includes(t); text.indexOf('b', n); text.slice(n); parseInt(t); Number(n); String(t); text.trim();
check('order without a value', order, 'tnntnt');
check('errors without a value', [
  () => { text.at(later ? 1 : 10n); }, () => { text.slice(later ? 1 : Symbol()); }, () => { text.includes(later ? 'a' : Symbol()); }, () => { parseInt(later ? 'a' : Symbol()); }, () => { Number(later ? 1 : Symbol()); }, () => { (later ? 'a' : undefined).trim(); },
  () => { text.includes(/a/); }, () => { text.repeat(-1); }, () => { String(later ? 1 : Symbol()); }, () => { text.toUpperCase(); }
].map(name).join(' '), 'TypeError TypeError TypeError TypeError TypeError TypeError TypeError RangeError undefined undefined');
console.log('ok');
