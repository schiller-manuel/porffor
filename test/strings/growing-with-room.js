// texts that grow in variables have their room next to them: of both widths, with nothing added, with others holding them,
// and when they get longer than it
const cut = String(Date.now()).slice(99), text = s => s + cut;
const short = s => s.length > 60 ? `${JSON.stringify(s.slice(0, 40))}… of ${s.length}` : JSON.stringify(s);
const check = (what, got, want) => {
  if (got === want) return;
  let at = 0;
  while (at < got.length && got[at] === want[at]) at++;
  throw new Error(`${what}: got ${short(got)}, want ${short(want)}, different from ${at} on`);
};
const wide = '\u0436\u00e9\u4e2d\u2014';
const fill = (n, two) => { const list = []; for (let i = 0; i < n; i++) list.push(two && i % 3 === 0 ? wide[i % 4] : String.fromCharCode(97 + i % 26)); return text(list.join('')); };

// every list is added in every way, what it should be is joined
const ways = {
  alone: [ l => { let s = ''; for (const w of l) s += w; return s; }, l => l ],
  after: [ l => { let s = ''; for (const w of l) s += w + ' '; return s; }, l => l.map(w => [ w, ' ' ]) ],
  before: [ l => { let s = ''; for (const w of l) s += ', ' + w; return s; }, l => l.map(w => [ ', ', w ]) ],
  between: [ l => { let s = ''; for (const w of l) s += (s ? ' ' : '') + w; return s; }, null ],
  around: [ l => { let s = ''; for (let i = 0; i < l.length; i++) s += '<' + l[i] + ' id="' + i + '">'; return s; }, l => l.map((w, i) => [ '<', w, ' id="', String(i), '">' ]) ],
  dash: [ l => { let s = ''; for (const w of l) s += w + ' \u2014 '; return s; }, l => l.map(w => [ w, ' \u2014 ' ]) ],
  twice: [ l => { let s = ''; for (const w of l) s += w + w; return s; }, l => l.map(w => [ w, w ]) ],
  three: [ l => { let s = ''; for (let i = 0; i < l.length; i++) s += l[i] + l[(i + 1) % l.length] + l[(i * 7 + 2) % l.length]; return s; },
    l => l.map((w, i) => [ w, l[(i + 1) % l.length], l[(i * 7 + 2) % l.length] ]) ],
  four: [ l => { let s = ''; for (let i = 0; i < l.length; i++) s += l[i] + ':' + l[(i + 1) % l.length] + ';'; return s; }, l => l.map((w, i) => [ w, ':', l[(i + 1) % l.length], ';' ]) ],
  first: [ l => { let s = l[0]; for (let i = 1; i < l.length; i++) s += '-' + l[i]; return s; }, l => l.map((w, i) => i ? [ '-', w ] : [ w ]) ],
  begun: [ l => {
    let s = '<' + l[0] + '>', t = l[0] + ':' + l[1];
    for (let i = 1; i < l.length; i++) { s += l[i] + ';'; t += '|' + l[i]; }
    return s + '\n' + t;
  }, l => [ '<', l[0], '>', ...l.slice(1).flatMap(w => [ w, ';' ]), '\n', l[0], ':', l[1], ...l.slice(1).flatMap(w => [ '|', w ]) ] ],
  given: [ l => { let s = l[0]; for (let i = 1; i < l.length; i++) s += l[i]; return s; }, l => l ],
  numbers: [ l => { let s = ''; for (let i = 0; i < l.length; i++) s += l[i] + (i * 1234567 - 9) + l[i].length / 4; return s; }, l => l.map((w, i) => [ w, String(i * 1234567 - 9), String(w.length / 4) ]) ],
  part: [ l => { let s = ''; for (const w of l) s += w.slice(1, -1); return s; }, l => l.map(w => w.length > 2 ? w.substring(1, w.length - 1) : '') ],
  parts: [ l => { let s = ''; for (const w of l) s += w.slice(2) + '/' + w.slice(0, 2); return s; }, l => l.map(w => [ w.substring(2), '/', w.substring(0, 2) ]) ],
  letters: [ l => { let s = ''; for (const w of l) for (const c of w) s += c; return s; }, l => l ],
  places: [ l => { let s = ''; for (const w of l) for (let i = 0; i < w.length; i++) s += w[i]; return s; }, l => l ],
  beyond: [ l => { let s = ''; for (const w of l) for (let i = 0; i < w.length + 2; i++) s += w[i]; return s; }, l => l.map(w => [ w, 'undefined', 'undefined' ]) ],
  behind: [ l => { let s = ''; for (const w of l) for (let i = w.length + 1; i >= -1; i--) { s += w[i]; s += '.'; } return s; },
    l => l.map(w => [ 'undefined.undefined.', ...w.split('').reverse().map(c => c + '.'), 'undefined.' ]) ],
  none: [ l => { let s = ''; for (const w of l) for (let i = 0; i < w.length + 2; i++) s += w.charAt(i); return s; }, l => l ],
  ends: [ l => { let s = ''; for (const w of l) for (let i = -2; i < 3; i++) { s += w.at(i); s += w.charAt(i); } return s; },
    l => l.map(w => [ -2, -1, 0, 1, 2 ].map(i => String(w[i < 0 ? w.length + i : i]) + (w[i] ?? ''))) ],
  ended: [ l => { let s = ''; for (const w of l) s += w; return s + '!' + l[0]; }, l => [ ...l, '!', l[0] ] ],
  closed: [ l => { let s = '('; for (const w of l) s += w; return s + ')'; }, l => [ '(', ...l, ')' ] ],
  more: [ l => { let s = ''; for (const w of l) s += w; s += l[0]; return s + l[0]; }, l => [ ...l, l[0], l[0] ] ],
  caught: [ l => {
    let s = '';
    for (let i = 0; i < l.length; i++) try { s += l[i] + '.'; if (i % 3 === 2) throw new Error(s); s += l[i]; } catch (e) { s += e.message.length + '|'; }
    return s;
  }, null ]
};
const plain = {
  between: l => { const out = []; let any = false; for (const w of l) { if (any) out.push(' '); out.push(w); any ||= w !== ''; } return out; },
  caught: l => { const out = []; for (let i = 0; i < l.length; i++) { out.push(l[i], '.'); out.push(i % 3 === 2 ? out.join('').length + '|' : l[i]); } return out; }
};

// one, then a few of a size, so that every room is filled up to its last character
const lists = [];
for (const two of [ false, true ]) {
  for (const n of [ 0, 1, 2, 7, 8, 15, 16, 17, 31, 33, 53, 54, 55, 64, 100, 107, 108, 109, 110, 127, 200, 236, 237, 300 ]) lists.push([ fill(n, two), fill(n, two), fill(1, two), fill(n + 1, two), fill(0, two), fill(n, two) ]);
  lists.push(Array.from({ length: 300 }, (_, i) => fill(i % 23, two)), Array.from({ length: 12 }, (_, i) => fill(i * 700, two)), Array.from({ length: 200 }, (_, i) => fill(i % 3, two)));
}
// in which it becomes wide, or never does although something is
for (const n of [ 1, 5, 40, 107, 108, 250, 5000 ]) {
  const a = fill(n, false), b = fill(n, true), none = text('');
  lists.push([ a, a, b, a, a, b ], [ b, a, a, none, a ], [ a, none, text(wide), none, a ], [ none, none, b, none, none ], [ text('\u0100'), none, a, none, none, a ], [ text('a\ud83d\ude00b'), a, text('\ud83d\ude00') ]);
}
for (const [ name, [ add, parts ] ] of Object.entries(ways)) for (const list of lists) {
  check(`${name} ${short(list.join('|'))}`, add(list), (parts ?? plain[name])(list).flat().join(''));
}

// nothing added to a wide one that has room, in between and at the end
{
  const words = [ '', '\u0436\u0436', '', '', 'ab', '', '\u4e2d', '' ].map(text);
  let s = '', length = 0;
  for (let k = 0; k < 40; k++) for (const w of words) { s += w; length += w.length; if (s.length !== length) check('with nothing', s.length + ' long', length + ' long'); }
  check('with nothing', s, Array(40).fill('\u0436\u0436ab\u4e2d').join(''));
}

// what others hold stays as it was, and has no room
{
  for (const two of [ false, true ]) for (const size of [ 9, 3000 ]) {
    const w = fill(size, two), held = [], want = [];
    let s = '', all = '';
    for (let i = 0; i < 60; i++) {
      s += w + i;
      if (i % 4 === 1) { held.push(s); want.push(Array.from({ length: i + 1 }, (_, k) => w + k).join('')); }
      if (i % 9 === 5) { const t = s; s += '+'; held.push(t); want.push(Array.from({ length: i + 1 }, (_, k) => w + k).join('')); s = t; }
    }
    for (let i = 0; i < 60; i++) { all = s; s = all + '!'; held.push(all, s); all += '?'; held.push(all); }
    const full = Array.from({ length: 60 }, (_, k) => w + k).join('');
    for (let i = 0; i < 60; i++) want.push([ full, '!'.repeat(i) ].join(''), [ full, '!'.repeat(i + 1) ].join(''), [ full, '!'.repeat(i), '?' ].join(''));
    for (let i = 0; i < want.length; i++) check(`held ${i}`, held[i], want[i]);
  }
}

// itself
for (const two of [ false, true ]) for (const n of [ 1, 3, 30, 100, 300 ]) {
  const w = fill(n, two);
  let s = w, t = w, u = w, v = '';
  for (let i = 0; i < 6; i++) { s += s; t = t + '-' + t; u += u.slice(1); v += w; v += v.slice(0, 5) + v; }
  check('doubled', s, Array(64).fill(w).join(''));
  check('doubled with a dash', t, Array(64).fill(w).join('-'));
  const list = [ w ], twice = [];
  for (let i = 0; i < 6; i++) { const all = list.join(''); list.push(all.substring(1)); }
  check('doubled without the first', u, list.join(''));
  for (let i = 0; i < 6; i++) { twice.push(w); const all = twice.join(''); twice.push(all.substring(0, 5), all); }
  check('with its start and itself', v, twice.join(''));
}

// several side by side, which get longer and begin again at other times: none writes into another one, or takes its place.
// they are looked at without giving them to anything, as what others have too is copied
{
  const beside = (a, b, c, d) => {
    let s = '', t = '', u = c, v = d, w = '', wrong = 0, rounds = 0;
    for (let k = 0; k < 3000; k++) {
      s += a; if (s.length > 190) { s = ''; rounds++; }
      if (k % 3 === 0) { t += b; if (t.length > 77) { t = ''; rounds++; } }
      if (k % 5 === 1) { u += c; if (u.length > 131) { u = c; rounds++; } }
      if (k % 7 === 2) { v += d; if (v.length > 60) { v = d; rounds++; } }
      if (k % 11 === 0) { w += b + d; if (w.length > 300) { w = ''; rounds++; } }
      for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) !== a.charCodeAt(i % a.length)) wrong++;
      for (let i = 0; i < t.length; i++) if (t.charCodeAt(i) !== b.charCodeAt(i % b.length)) wrong++;
      for (let i = 0; i < u.length; i++) if (u.charCodeAt(i) !== c.charCodeAt(i % c.length)) wrong++;
      for (let i = 0; i < v.length; i++) if (v.charCodeAt(i) !== d.charCodeAt(i % d.length)) wrong++;
      for (let i = 0; i < w.length; i++) { const at = i % (b.length + d.length); if (w.charCodeAt(i) !== (at < b.length ? b.charCodeAt(at) : d.charCodeAt(at - b.length))) wrong++; }
    }
    return `${wrong} wrong in ${rounds}`;
  };
  check('side by side', beside(text('a'), text('b'), text('c'), text('d')), '0 wrong in 39');
  check('longer ones', beside(text('abc'), text('de'), text('fghij'), text('k')), '0 wrong in 103');
  check('of two bytes', beside(text('\u0436b'), text('\u0437'), text('xyz'), text('\u4e2d\u4e2e')), '0 wrong in 72');
  const letters = (a, b, c, d) => {
    let s = '', t = '', u = c, v = d, wrong = 0, rounds = 0;
    for (let k = 0; k < 3000; k++) {
      s += a[k % 2]; if (s.length > 190) { s = ''; rounds++; }
      if (k % 3 === 0) { t += b[0]; if (t.length > 77) { t = ''; rounds++; } }
      if (k % 5 === 1) { u += c[0]; if (u.length > 131) { u = c; rounds++; } }
      if (k % 7 === 2) { v += d[0]; if (v.length > 29) { v = d; rounds++; } }
      for (let i = 0; i < t.length; i++) if (t.charCodeAt(i) !== b.charCodeAt(0)) wrong++;
      for (let i = 0; i < u.length; i++) if (u.charCodeAt(i) !== c.charCodeAt(0)) wrong++;
      for (let i = 0; i < v.length; i++) if (v.charCodeAt(i) !== d.charCodeAt(0)) wrong++;
    }
    return `${wrong} wrong in ${rounds}`;
  };
  check('characters side by side', letters(text('aa'), text('b'), text('c'), text('d')), '0 wrong in 45');
  check('some of two bytes', letters(text('\u0436a'), text('\u0437'), text('c'), text('\u4e2d')), '0 wrong in 45');
}

// characters by their number, of both widths, and none
{
  const codes = [ 65, 255, 256, 0x436, 0xd7ff, 0xffff, 0x10000, 0x1f600, 0x10ffff, 0, 97 ].map(n => n + cut.length);
  let s = '', t = '', u = '', v = '';
  const want = [], units = [], none = [];
  for (let k = 0; k < 30; k++) for (const c of codes) {
    s += String.fromCodePoint(c); t += String.fromCharCode(c);
    u += 'xyz'.charAt(c); v += 'x\u0436z'.charAt(c % 4);
    want.push(String.fromCodePoint(c)); units.push(String.fromCharCode(c)); none.push([ 'x', '\u0436', 'z', '' ][c % 4]);
  }
  check('points', s, want.join('')); check('codes', t, units.join(''));
  check('nothing but one', u, 'x'.repeat(30)); check('some of them nothing', v, none.join(''));
  let only = '';
  for (let k = 0; k < 200; k++) only += String.fromCharCode(0x400 + k);
  check('wide ones', only, Array.from({ length: 200 }, (_, k) => String.fromCharCode(0x400 + k)).join(''));
  for (let n = 1; n < 130; n++) {
    let a = '', b = text('\u0436'), c = text('q');
    for (let k = 0; k < n; k++) { a += String.fromCharCode(97 + k % 26); b += a[k]; c += a[k]; }
    // full for some n, and held: what is made then mustn't take its place
    const held = [ a, b, c ], made = [];
    for (let k = 0; k < 2; k++) { a += '!'; b += '!'; c += '!'; made.push(text('x').repeat(n + 15), text('x').repeat(n + 16), text('\u0437').repeat(n + 8)); }
    const want = Array.from({ length: n }, (_, k) => 'abcdefghijklmnopqrstuvwxyz'[k % 26]).join('');
    check('letters', held.join(), [ want, [ '\u0436', want ].join(''), [ 'q', want ].join('') ].join());
    check('more letters', [ a, b, c ].join(), [ want, '!!,\u0436', want, '!!,q', want, '!!' ].join(''));
    check('made then', made.map(t => `${t[0]}${t.length} ${t.split(t[0]).length}`).join(), [ 0, 0 ].map(() => `x${n + 15} ${n + 16},x${n + 16} ${n + 17},\u0437${n + 8} ${n + 9}`).join());
  }
}

// too long, after which it is what it was
{
  const big = text('x').repeat(2 ** 28 - 8);
  const more = (s, by, n) => { for (let i = 0; i < n; i++) s += by; return s; };
  const marked = (s, by, n) => { for (let i = 0; i < n; i++) s += by + '!'; return s; };
  const said = (f, s, by, n) => { try { return f(s, by, n).length; } catch (e) { return e.name; } };
  check('too long', [ said(more, cut, big, 2), said(marked, big, big, 2), said(more, cut, text('abc'), 3), said(marked, text('de'), text('abc'), 3) ].join(), 'RangeError,RangeError,9,14');
  let s = big, name = '';
  try { s += big; s += '!'; } catch (e) { name = e.name; }
  check('and as it was', `${name} ${s.length} ${s === big}`, `RangeError ${2 ** 28 - 8} true`);
}
console.log('fine');
