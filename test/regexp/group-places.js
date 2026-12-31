// a group that is only looked at stays a part of the text
const later = String(Date.now()).slice(99);
const is = (got, want, what) => {
  if (!Object.is(got, want)) throw new Error(`${what}: ${String(got)} instead of ${String(want)}`);
};
const all = (got, want, what) => is(JSON.stringify(got), JSON.stringify(want), what);

// numbers, of up to nine digits and more, with what a number can have around it
function numbers(text) {
  const m = /^<([^>]*)>/.exec(text);
  if (!m) return null;
  return [ +m[1], -m[1], Number(m[1]), parseInt(m[1], 10), parseInt(m[1], 16), parseFloat(m[1]), m[1] * 2, m[1] - 1, m[1] | 0, ~m[1] ].map(String);
}
for (const text of [
  '0', '7', '007', '42', '123456789', '999999999', '1234567890', '4294967296', '9007199254740993', '12345678901234567890', '-5', '+5', '1.5', '.5', '5.', '1e3', '0x1f', '0b11', '',
  ' ', ' 12 ', '\t3\n', '1 2', '12a', 'a12', '-', '--1', 'Infinity', '-Infinity', 'NaN', '1_000', '\u00a08', '\ufeff9', '\u20ac', '1\u20ac', '\uff11', '\u20284'
]) {
  const want = [ +text, -text, Number(text), parseInt(text, 10), parseInt(text, 16), parseFloat(text), text * 2, text - 1, text | 0, ~text ].map(String);
  for (const rest of [ '', 'rest', '\u20ac' ]) all(numbers(later + `<${text}>` + rest), want, `the number ${JSON.stringify(text)} before ${JSON.stringify(rest)}`);
}

// a version, each part on its own
function version(text) {
  const m = text.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!m) throw new TypeError(`no version: ${text}`);
  return +m[1] * 1e6 + +m[2] * 1e3 + +m[3];
}
let sum = 0;
for (let n = 0; n < 300; n++) sum += version(`${n % 12}.${n % 7}.${n}`);
is(sum, 1650000000 + 897000 + 44850, 'versions');
let error = '';
try { version(later + '1.2'); } catch (e) { error = e.message; }
is(error, 'no version: 1.2', 'no version');

// what is there, how long and which characters
function look(text) {
  const m = /^(\w*)([-=]?)(.*)$/.exec(text), out = [];
  out.push(m[1] ? 'word' : 'none', !m[2], m[3].length, m[0].length, m[1][0], m[1][20], m[3].charCodeAt(0), m[3].at(-1), m[1].startsWith('a'), m[3].endsWith('z'), typeof m[2], m[3].codePointAt(0));
  return out.map(String);
}
all(look(later + 'abc=xyz'), [ 'word', 'false', '3', '7', 'a', 'undefined', '120', 'z', 'true', 'true', 'string', '120' ], 'looks');
all(look(later + '=\u20ac'), [ 'none', 'false', '1', '2', 'undefined', 'undefined', '8364', '\u20ac', 'false', 'false', 'string', '8364' ], 'looks at wide ones');
all(look(later + '-\ud83d\ude00z'), [ 'none', 'false', '3', '4', 'undefined', 'undefined', '55357', 'z', 'false', 'true', 'string', '128512' ], 'looks at pairs');
all(look(later), [ 'none', 'true', '0', '0', 'undefined', 'undefined', 'NaN', 'undefined', 'false', 'false', 'string', 'undefined' ], 'looks at nothing');

// compared with constants, texts and other groups
function kind(text, word) {
  const m = /^(\w*):(\w*)/.exec(text);
  if (m[1] === '') return 'empty';
  if (m[1] === m[2]) return 'same';
  if (m[1] === 'get') return 'get';
  if (m[1] == 'somethinglong') return 'long';
  if (m[1] !== word) return m[2] == word ? 'second' : 'other';
  return 'word';
}
all([ ':a', 'ab:ab', 'get:x', 'got:x', 'gets:x', 'ge:x', 'somethinglong:x', 'somethinglonG:x', 'somethinglonger:x', 'wort:x', 'x:wort', 'wordy:wordz', 'abcdefghi:abcdefghi', 'abcdefghi:abcdefghj' ].map(x => kind(x + later, 'wort')),
  [ 'empty', 'same', 'get', 'other', 'other', 'other', 'long', 'other', 'other', 'word', 'second', 'other', 'same', 'other' ], 'compared');
all([ 'get:x\u20ac', 'ab:ab\u20ac', 'wort:x\u20ac', 'somethinglong:x\u20ac', ':\u20ac' ].map(x => kind(x + later, 'wort')), [ 'get', 'same', 'word', 'long', 'empty' ], 'compared in wide ones');

// cut further, and joined to others
function cut(text) {
  const m = /^([^|]*)\|([^|]*)$/.exec(text);
  return [ m[1].slice(1, 3) === 'bc', m[1].trim().length, m[2].slice(-2).length, m[1].substring(2, 0) === 'ab', '<' + m[1] + '|' + m[2] + '>', `${m[2]}${m[1].length}` ];
}
all(cut(later + 'abcd|xyz'), [ true, 4, 2, true, '<abcd|xyz>', 'xyz4' ], 'cut');
all(cut(later + ' a |\u20ac'), [ false, 1, 1, false, '< a |\u20ac>', '\u20ac3' ], 'cut wide ones');
all(cut(later + '|'), [ false, 0, 0, false, '<|>', '0' ], 'cut empty ones');

// looked at again and again, kept only now and then
function long(texts) {
  const kept = [], names = new Map();
  let chars = 0;
  for (const text of texts) {
    const m = /^\s*(\w+)\s*=\s*(.*)$/.exec(text);
    if (!m) continue;
    const name = m[1];
    chars += name.length;
    if (name.length > 3) { kept.push(name); names.set(name, +m[2]); }
  }
  return [ chars, kept, [ ...names ] ];
}
all(long([ 'a = 1', ' width=20', 'nothing', 'height = 3.5 ', 'width = 21' ].map(x => x + later)), [ 17, [ 'width', 'height', 'width' ], [ [ 'width', 21 ], [ 'height', 3.5 ] ] ], 'kept now and then');

// one match after the other in a text that grows and changes
function tokens(text) {
  const re = /(\d+)|\s+|(?=(\w))[a-z]+/y, out = [];
  let m, at = 0;
  while ((m = re.exec(text))) { at += m[0].length; out.push(m[0][0] === ' ' ? '_' : m[0].length); }
  return [ at, out.join('') ];
}
all(tokens(later + '12 abc  7 x'), [ 11, '2_3_1_1' ], 'tokens');
let grown = later, total = 0;
for (let n = 0; n < 50; n++) {
  grown += `k${n}=${n * n};`;
  const m = /(\w+)=(\d+);$/.exec(grown);
  grown += 'more;';
  total += +m[2] + m[1].length;
  grown = grown.slice(-20);
}
is(total, 40425 + 140, 'a text that grows');

// also where the fast version of a function is left, and where errors are caught
function left(texts) {
  let n = 0;
  for (let k = 0; k < texts.length; k++) {
    const m = /^(\S+) (\S+)$/.exec(texts[k]);
    if (m === null) { n += 0.5; continue; }
    n += m[1].length;
    n += +m[2];
    if (m[1] === 'stop') return `${m[1]} ${n}`;
  }
  return n;
}
is(left([ 'a 1', 'bc 2', 'd 2147483647', 'e 0.25', '-', 'stop 1', 'never 1' ].map(x => x + later)), 'stop 2147483660.75', 'a fast version that is left');
function caught(texts) {
  const out = [];
  for (const text of texts) {
    let m = null;
    try {
      m = /^(\w+)!(\w+)$/.exec(text);
      if (m[1].length > 2) throw new Error(m[1]);
      out.push(+m[2]);
    } catch (e) { out.push(m ? `${e.message} ${m[2].length} ${m[1]}` : 'none'); }
  }
  return out;
}
all(caught([ 'a!1', 'abc!22', 'nothing', 'b!3' ].map(x => x + later)), [ 1, 'abc 2 abc', 'none', 3 ], 'where errors are caught');
console.log('ok');
