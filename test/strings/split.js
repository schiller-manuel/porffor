// cutting strings: split, substring, slice, substr, trim. compared with one char at a time
const fail = (what, got, want) => { throw new Error(what + ': ' + JSON.stringify(got) + ' instead of ' + JSON.stringify(want)); };
const cut = (s, from, to) => {
  let out = '';
  for (let i = from; i < to; i++) out += String.fromCharCode(s.charCodeAt(i));
  return out;
};
const same = (what, got, want) => {
  if (got.length !== want.length) fail(what, got, want);
  for (let i = 0; i < want.length; i++) if (got[i] !== want[i]) fail(what, got, want);
};

const splitSlowly = (s, sep, limit) => {
  const out = [];
  if (sep.length === 0) {
    for (let i = 0; i < s.length && out.length < limit; i++) out.push(cut(s, i, i + 1));
    return out;
  }
  let start = 0;
  for (let i = 0; i + sep.length <= s.length; i++) {
    let k = 0;
    while (k < sep.length && s.charCodeAt(i + k) === sep.charCodeAt(k)) k++;
    if (k < sep.length) continue;
    if (out.length >= limit) return out;
    out.push(cut(s, start, i));
    start = i + sep.length;
    i = start - 1;
  }
  if (out.length < limit) out.push(cut(s, start, s.length));
  return out;
};

const texts = [
  '', ',', ',,', 'a', 'ab', 'a,b', ',a', 'a,', 'a,b,c,d,e,f,g,h', 'abcdefg,abcdefgh,abcdefghi,', 'aaaaaaaaaaaaaaaaaaaaaaa',
  'aabaabaaabaabaabaaab', 'x\0y\0\0z', '\0', 'one, two, three,four, five', 'ÿ,ÿÿ,é', 'no separator in this rather long text at all',
  'α,β,γ', 'plain,then α,plain again', '日本語のテキスト、を、分割', 'ab,cd,\u{1f600},ef', 'aĀaĀĀaĀ', '\u0100', '\u2c2c,\u2c2c', '\u7fff\u8000,\uffff,\u80ff'
];
const separators = [ '', ',', ', ', 'a', 'aa', 'aab', 'b', '\0', 'ÿ', 'é', 'α', 'α,', '、', 'Ā', '\u2c2c', '\uffff', '\u8000,', 'missing', 'テキスト', 'text at all' ];
for (const s of texts) for (const sep of separators) {
  same('split ' + JSON.stringify([ s, sep ]), s.split(sep), splitSlowly(s, sep, 2 ** 32 - 1));
  for (const limit of [ 0, 1, 2, 3, 5 ]) same('split ' + JSON.stringify([ s, sep, limit ]), s.split(sep, limit), splitSlowly(s, sep, limit));
}

// every distance between separators, more than 64 pieces, long gaps
for (const [ fill, sep ] of [ [ 'x', ';' ], [ 'x', '<>' ], [ 'x', 'x;x' ], [ 'λ', ';' ], [ 'x', 'λ' ], [ '<', '<>' ], [ 'x', '-----' ], [ 'λ', 'μν' ] ]) {
  let s = '';
  for (let i = 0; i < 80; i++) s += fill.repeat(i) + sep;
  for (const text of [ s, s + fill, s + fill.repeat(300) + sep + sep ]) {
    same('split at every distance', text.split(sep), splitSlowly(text, sep, Infinity));
    same('split, 64 pieces', text.split(sep, 64), splitSlowly(text, sep, 64));
    same('split, 65 pieces', text.split(sep, 65), splitSlowly(text, sep, 65));
  }
  same('split into chars', s.split(''), splitSlowly(s, '', Infinity));
}

// parts and separators of all lengths, put together again
const letters = 'abcdefghijklmnopqrstuvwxyz'.repeat(4), marks = '0123456789+-*/<>=!?%';
for (const wide of [ '', 'λ' ]) for (let m = 1; m <= marks.length; m++) {
  const sep = marks.slice(0, m), by = marks.slice(marks.length - m) + wide, parts = [];
  for (let n = 0; n < 90; n++) parts.push(letters.slice(n % 7, n % 7 + n) + (n % 5 ? '' : wide));
  let text = '', want = '';
  for (let i = 0; i < parts.length; i++) {
    text += (i ? sep : '') + parts[i];
    want += (i ? by : '') + parts[i];
  }
  same('split at ' + sep, text.split(sep), parts);
  if (text.split(sep).join(by) !== want) fail('joined with ' + by, text.split(sep).join(by), want);
}

// a sticky expression finds everywhere too
const later = String(Date.now()).slice(99), list = 'a,b,,c' + later;
same('sticky', list.split(/,/y), [ 'a', 'b', '', 'c' ]);
same('sticky and global', list.split(/b|,/gy), [ 'a', '', '', '', 'c' ]);

// put together again right away
const joined = (parts, by) => {
  let out = '';
  for (let i = 0; i < parts.length; i++) out += (i ? by : '') + parts[i];
  return out;
};
const mirrored = s => {
  let out = '';
  for (let i = s.length; i--;) out += s.charAt(i);
  return out;
};
for (const x of texts) {
  const s = x + later;
  for (const by of [ '', '-', '$&', 'Ā', '\u2c2c,' ]) {
    for (const sep of separators) if (s.split(sep).join(by) !== joined(splitSlowly(s, sep, Infinity), by)) fail('joined ' + JSON.stringify([ s, sep ]), s.split(sep).join(by), joined(splitSlowly(s, sep, Infinity), by));
    const parts = [ s.split(/,/).join(by), s.split(/a*/).join(by), s.split(/[\s,]+|$/y).join(by), s.split(/(a)|,/).join(by) ];
    same('joined after an expression', parts, [ joined(s.split(/,/), by), joined(s.split(/a*/), by), joined(s.split(/[\s,]+|$/y), by), joined(s.split(/(a)|,/).map(x => x ?? ''), by) ]);
  }
  same('joined with a comma', [ s.split(' ').join() ], [ joined(s.split(' '), ',') ]);
  same('backwards', [ s.split('').reverse().join(''), s.split('').reverse().join('-'), s.split(',').reverse().join('') ], [ mirrored(s), joined(mirrored(s).split(''), '-'), joined(s.split(',').reverse(), '') ]);
}
let missing = 0, asked = 0;
for (const s of [ list, undefined, null ]) {
  try { s.split(',').join((asked++, '-')); } catch (e) { if (e instanceof TypeError) missing++; }
  try { s.split('').reverse().join(''); } catch (e) { if (e instanceof TypeError) missing++; }
}
same('nothing to split', [ missing, asked ], [ 4, 1 ]);
let longer = later;
for (let i = 0; i < 20; i++) {
  longer += i + ',';
  same('while it grows', [ longer.split(',').join(';'), longer.split('').reverse().join('') ], [ joined(longer.split(','), ';'), mirrored(longer) ]);
}
const forwards = n => {
  let s = later, out = '';
  for (let i = 0; i < n; i++) {
    const parts = s.split(',');
    s += i + ',';
    out += parts.join(';') + '|';
  }
  return out;
};
const backwards = n => {
  let s = later, out = '';
  for (let i = 0; i < n; i++) {
    const turned = s.split('').reverse();
    s += i;
    out += turned.join('') + '|';
  }
  return out;
};
same('before it grew', [ forwards(5), backwards(5) ], [ '|0;|0;1;|0;1;2;|0;1;2;3;|', '|0|10|210|3210|' ]);

// narrow text in a wide string
const narrowed = 'λabc,def'.slice(1), wideComma = 'λ,'.slice(1);
same('narrowed text', narrowed.split(','), [ 'abc', 'def' ]);
same('narrowed separator', 'abc,def'.split(wideComma), [ 'abc', 'def' ]);
same('both', narrowed.split(wideComma), [ 'abc', 'def' ]);

// arguments
same('no separator', 'a,b'.split(), [ 'a,b' ]);
same('no separator, no pieces', 'a,b'.split(undefined, 0), []);
same('number as separator', '1020304'.split(0), [ '1', '2', '3', '4' ]);
same('null as separator', 'anullb'.split(null), [ 'a', 'b' ]);
same('negative limit', 'a,b,c'.split(',', -1), [ 'a', 'b', 'c' ]);
same('limit is converted', 'a,b,c'.split(',', '2'), [ 'a', 'b' ]);
const order = [];
'a'.split({ toString() { order.push('separator'); return 'a'; } }, { valueOf() { order.push('limit'); return 0; } });
same('order of conversions', order, [ 'limit', 'separator' ]);
let caught = 0;
try { 'a'.split(Symbol()); } catch (e) { if (e instanceof TypeError) caught++; }
if (caught !== 1) fail('symbol as separator', caught, 1);
same('Symbol.split', 'abc'.split({ [Symbol.split](s, limit) { return [ s, limit ]; } }, 7), [ 'abc', 7 ]);

// the result is an ordinary array
const pieces = 'a,b'.split(',');
pieces.push('c');
pieces[5] = 'f';
if (pieces.length !== 6 || pieces.join('') !== 'abcf' || !Array.isArray(pieces)) fail('result', pieces, 'abcf');

for (const args of [ [], [ ',' ], [ ',', 0 ], [ '' ], [ undefined, 0 ] ]) {
  const first = 'a'.split(...args), second = 'a'.split(...args);
  first.push('x');
  if (first === second || second.length !== (args[1] === 0 ? 0 : 1)) fail('every call returns a new array', second, args);
}

// pieces stay as they are when text is added to them
const grown = 'a,b,,'.split(',');
let text = grown[0];
text += 'x';
text += 'y';
let empty = grown[2];
empty += 'z';
if (text !== 'axy' || empty !== 'z' || 'a,'.split(',')[0] !== 'a' || 'a,'.split(',')[1] !== '' || 'a'.charAt(0) !== 'a') fail('added text', [ text, empty ], [ 'axy', 'z' ]);

for (const s of texts) for (let from = -3; from <= s.length + 1; from++) for (let to = -3; to <= s.length + 1; to++) {
  const clamp = x => Math.min(Math.max(x, 0), s.length), end = x => x < 0 ? Math.max(s.length + x, 0) : Math.min(x, s.length);
  const what = JSON.stringify([ s, from, to ]);
  const sub = s.substring(from, to), wantSub = cut(s, Math.min(clamp(from), clamp(to)), Math.max(clamp(from), clamp(to)));
  if (sub !== wantSub) fail('substring ' + what, sub, wantSub);
  const slice = s.slice(from, to), wantSlice = cut(s, end(from), end(to));
  if (slice !== wantSlice) fail('slice ' + what, slice, wantSlice);
  const substr = s.substr(from, to), wantSubstr = cut(s, end(from), Math.min(end(from) + Math.max(to, 0), s.length));
  if (substr !== wantSubstr) fail('substr ' + what, substr, wantSubstr);
}

const spaces = [ '', ' ', '\t\n', '\u00a0', '  ' ], wideSpaces = [ '\u2003', '\ufeff ', '\u3000\u3000' ];
for (const word of [ '', 'a', 'a b', 'word', 'λ', 'λ μ', 'longer than eight' ]) for (const a of [ ...spaces, ...wideSpaces ]) for (const b of [ ...spaces, ...wideSpaces ]) {
  const s = a + word + b, what = JSON.stringify(s);
  if (s.trim() !== word) fail('trim ' + what, s.trim(), word);
  if (s.trimStart() !== (word === '' ? '' : word + b)) fail('trimStart ' + what, s.trimStart(), word + b);
  if (s.trimEnd() !== (word === '' ? '' : a + word)) fail('trimEnd ' + what, s.trimEnd(), a + word);
}

console.log('ok');
