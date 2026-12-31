// regular expressions that look at a part of a text, as programs do that read their input from the front
const zero = process.argv.length > 90 ? 1 : 0;
const text = s => (s + '0'.repeat(zero)).slice(zero); // not known before
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${JSON.stringify(got)} instead of ${JSON.stringify(want)}`); };

// what is left of the text, and what is found there
const words = s => {
  let n = 0;
  while (s) {
    const m = /^(\w+)\s*/.exec(s);
    if (!m) return -n;
    n = n * 3 + m[1].length + m[0].length;
    s = s.slice(m[0].length);
  }
  return n;
};
check('words', `${words(text('ab cd  efg h'))} ${words(text('ab \u20ac'))} ${words(text(''))}`, '212 -5 0');
const escaped = s => {
  let out = '', m;
  while ((m = /[<&\u20ac]/.exec(s))) {
    out += s.slice(0, m.index) + m.index + (m[0] === '<' ? '&lt;' : m[0] === '&' ? '&amp;' : 'E');
    s = s.slice(m.index + 1);
  }
  return out + s;
};
check('escaped', escaped(text('a < b & c <d>')) + escaped(text('\u20ac<\u20ac')), 'a 2&lt; b 3&amp; c 3&lt;d>0E0&lt;0E');
const kinds = s => {
  let out = '';
  while (s) { const m = s.match(/^(a+)|^(b)(c)?|^[^]/); out += m[1] ? 'A' + m[1].length : m[2] ? 'B' + (m[3] === undefined ? '-' : m[3]) : m[0]; s = s.slice(m[0].length); }
  return out;
};
check('kinds', kinds(text('aabbcaab')) + kinds(text('a\u20acbc\u20ac')), 'A2B-BcA2B-A1\u20acBc\u20ac');
const tested = s => {
  let n = 0;
  while (s.length) { if (/^\s/.test(s)) n++; else if (/^[a-c]$/.test(s)) n += 1000; else if (/^b/.test(s)) n += 100; s = s.substring(1); }
  return n;
};
check('tested', tested(text('ab b\tc')) + tested(text('b\u20ac a')), 1302 + 1101 - 100);
const searched = s => {
  let out = '';
  for (let k; (k = s.search(/\d|$/)) < s.length; s = s.slice(k + 1)) out += k;
  return out + s.length;
};
check('searched', searched(text('a1bb2ccc3dd')) + searched(text('\u20ac11')), '1232100');

// nothing before and behind the part is there, not for \b, ^, $ and what is behind or ahead either
const edges = (s, a, b) => {
  const p = s.slice(a, b);
  return [ /^b/.test(p), /b$/.test(p), /\bb/.test(p), /b\b/.test(p), /(?<=a)b/.test(p), /b(?=c)/.test(p), /(?<!a)b/.test(p), /b(?!c)/.test(p), /abc|b+/.exec(p)[0].length, p.search(/$/), p.search(/c|$/), /[^]c/.test(p) ].map(Number).join('');
};
check('edges', edges(text('abbc'), 1, 3) + ' ' + edges(text('\u20acabbc'), 2, 4) + ' ' + edges(text('abc'), 0, 3), '111100112220 111100112220 000011003321');

// index counts from the start of the part, input is the part
const places = (s, a) => { const m = /(x)|(b)/.exec(s.slice(a)); return m && m.index + ' ' + m[1] + m[2] + ' ' + m.input; };
check('places', `${places(text('abab'), 2)}, ${places(text('ab\u20acb'), 2)}, ${places(text('abba'), 3)}`, '1 undefinedb ab, 1 undefinedb \u20acb, null');
const kept = [];
const keeps = (s, a) => { const m = /(b)(x)?/.exec(s.slice(a)); kept.push(m, s.slice(a).match(/\w$/)); return kept.length; };
keeps(text('aabab'), 2); keeps(text('\u20ac\u20ac\u20acb\u20ac'), 1);
check('kept', kept.map(m => m === null ? 'null' : `${m.index} ${m.length} ${m[0]} ${m[1]} ${m[2]} ${m.input}`).join(), '0 3 b b undefined bab,2 1 b undefined undefined bab,2 3 b b undefined \u20ac\u20acb\u20ac,null');
const found = [];
const adds = (s, a) => { const p = s.slice(a); if (p.length > 1) found.push(/(x)?(b)(c)?/.exec(p)); return p.length; };
check('added', adds(text('aabab'), 2) + adds(text('\u20ac\u20acxb\u20acbc'), 1) + adds(text('ab'), 1) + adds(text('caaa'), 2), 12);
check('found', found.map(m => m === null ? 'null' : `${m.index} ${m.length} ${m[0]} ${m[1]} ${m[2]} ${m[3]}`).join(), '0 4 b undefined b undefined,1 4 xb x b undefined,null');
const asked = (s, a, re) => {
  const p = s.slice(a);
  if (p.length < 2) return p;
  const m = re.exec(p);
  return m && m.input + m.index;
};
check('asked', asked(text('aabab'), 2, /b/) + asked(text('aabab'), 3, /b/) + asked(text('ab'), 1, /b/), 'bab0ab1b');
const shown = (s, a) => { const m = /b(.)/.exec(s.slice(a)); return JSON.stringify({ m, at: m.index }); };
check('shown', shown(text('abcbd'), 2) + shown(text('\u20acbcb\u20ac'), 2), '{"m":["bd","d"],"at":1}{"m":["b\u20ac","\u20ac"],"at":1}');
// from one round to the next, of the whole text and of parts of it
const last = s => {
  let m = /[ab]/.exec(s), out = '';
  for (let i = 0; i < s.length && m; i++) { out += m.index + m[0]; m = /[ab]/.exec(s.slice(i)); }
  return out + (m ? m.index : '-');
};
check('last', last(text('cabcb')) + last(text('b\u20ac')), '1a1a0a0b1b00b0b-');

// those that go on where they stopped
const all = (s, a, re) => {
  const p = s.slice(a);
  let out = '';
  for (let m, i = 0; i < 9 && (m = re.exec(p)); i++) out += m[0].length + '@' + m.index + '-' + re.lastIndex + ' ';
  return out + re.lastIndex;
};
check('all', all(text('xab abb'), 1, /b+|$/g), '1@1-2 2@4-6 0@6-6 0@6-6 0@6-6 0@6-6 0@6-6 0@6-6 0@6-6 6');
const sticky = (s, a, b) => {
  const p = s.slice(a, b), re = /[ab]/y, empty = /x*/y;
  let n = 0;
  re.lastIndex = empty.lastIndex = 5;
  if (re.test(p)) n += 1000;
  if (empty.test(p)) n += 100;
  while (re.test(p)) n++;
  return n * 10 + re.lastIndex;
};
check('sticky', sticky(text('cabacabacabac'), 1, 4) + ' ' + sticky(text('\u20aca\u20ac'), 1, 3) + ' ' + sticky(text('cabacabac'), 1, 6), '30 10 1030');
const inPair = (s, a, n) => {
  const p = s.slice(a), re = /[^]/gu;
  if (p.length < 2) return p.length;
  re.lastIndex = n;
  const m = re.exec(p);
  return m === null ? 'null' : m.index + ' ' + m[0].length + ' ' + re.lastIndex;
};
check('in a pair', [ inPair(text('a\u{1f4a9}b'), 1, 1), inPair(text('\u{1f4a9}\u{1f4a9}'), 1, 1), inPair(text('\u{1f4a9}\u{1f4a9}'), 1, 2), inPair(text('ab'), 1, 0), inPair(text('abc'), 1, 2) ].join(), '0 2 2,1 2 3,1 2 3,1,null');
const byPoint = (s, a) => {
  const p = s.slice(a), re = /./gu;
  let out = '';
  for (let m; (m = re.exec(p)) && out.length < 40;) out += m[0].length + '@' + m.index + ' ';
  return out + /^.$/u.test(p) + /\udca9/u.test(p) + p.search(/\u{1f4a9}/u);
};
check('by point', byPoint(text('\u{1f4a9}\u{1f4a9}a'), 1) + byPoint(text('\u{1f4a9}'), 1) + byPoint(text('a\u{1f4a9}'), 1), '1@0 2@1 1@3 falsetrue11@0 truetrue-12@0 truefalse0');

// where the fast version of a function ends
const leaves = (s, n) => {
  let t = n;
  while (s) {
    const m = /^(\d+)|^[^]/.exec(s);
    if (m[1]) t = t * 1000 + +m[1];
    s = s.slice(m[0].length);
    if (m[1] && m[1].length > 2) t += m[1] + m.index;
  }
  return t;
};
check('leaves', leaves(text('1,22;333,4'), 0) + ' ' + leaves(text('7,8'), 1), '10223333330004 1007008');
const tries = (s, a, n) => {
  const p = s.slice(a), re = /[^]/gu;
  let out = p.length;
  try {
    if (p.length > n) { const m = /b|\udca9/.exec(p); out += m.input + m.index; }
    re.lastIndex = 1;
    if (p.length > n) { const m = re.exec(p); out += m.index + '-' + re.lastIndex; }
    if (!/a/.test(p)) throw new Error(p);
  } catch (e) { out += e.message + p.length; }
  return out + p.search(/$/);
};
check('tries', tries(text('aabab'), 2, 1) + ' ' + tries(text('\u{1f4a9}\u{1f4a9}'), 1, 1) + ' ' + tries(text('a\u{1f4a9}\u{1f4a9}'), 1, 1), '3bab01-23 3\udca9\ud83d\udca901-3\udca9\ud83d\udca933 4\ud83d\udca9\ud83d\udca910-2\ud83d\udca9\ud83d\udca944');
const given = (s, list) => {
  for (let i = 0; i < list.length; i++) {
    const p = s.slice(list[i]);
    try { if (!/b/.test(p)) throw new Error(p); } catch (e) { return e.message + p.length; }
  }
  return 'all';
};
check('given', given(text('abcb'), [ 0, 1, 2 ]) + given(text('abc'), [ 0, 1, 2 ]), 'allc1');

// a copy of what is left for each word would take minutes
const long = text('ab c\u20ac '.repeat(1 << 17)), narrow = text('ab cd '.repeat(1 << 17));
const counted = s => {
  let n = 0;
  while (s.length > 0) {
    const m = /^[^ ]+/.exec(s);
    if (m) { n += m[0].length; s = s.slice(m[0].length); } else if (/^ /.test(s)) s = s.substring(1); else break;
    if (s.search(/[^]/) !== 0 && s) return -1;
  }
  return n;
};
check('long', counted(long) + counted(narrow), 2 ** 20);
console.log('ok');
