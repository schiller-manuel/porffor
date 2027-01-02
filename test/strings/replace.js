// replace and replaceAll with text, and [...text]. compared with one char at a time
const fail = (what, got, want) => { throw new Error(what + ': ' + JSON.stringify(got) + ' instead of ' + JSON.stringify(want)); };
const cut = (s, from, to) => {
  let out = '';
  for (let i = from; i < to; i++) out += String.fromCharCode(s.charCodeAt(i));
  return out;
};
const same = (what, got, want) => {
  if (typeof got !== 'string' || got.length !== want.length || got !== want || want !== got) fail(what, got, want);
  for (let i = 0; i < want.length; i++) if (got.charCodeAt(i) !== want.charCodeAt(i)) fail(what, got, want);
  if (({ [got]: 1 })[want] !== 1) fail(what + ' as key', got, want);
};

const replaceSlowly = (s, find, put, all) => {
  const text = at => {
    if (typeof put === 'function') return String(put(find, at, s));
    let out = '';
    for (let i = 0; i < put.length; i++) {
      const next = put[i] === '$' ? put[i + 1] : '';
      if (next === '$') out += '$';
        else if (next === '&') out += find;
        else if (next === '`') out += cut(s, 0, at);
        else if (next === "'") out += cut(s, at + find.length, s.length);
        else {
          out += put[i];
          continue;
        }
      i++;
    }
    return out;
  };
  let out = '', i = 0;
  while (i + find.length <= s.length) {
    let k = 0;
    while (k < find.length && s.charCodeAt(i + k) === find.charCodeAt(k)) k++;
    if (k === find.length) {
      out += text(i);
      i += k;
      if (!all) break;
      if (k !== 0) continue;
    }
    if (i < s.length) out += s[i];
    i++;
  }
  return out + cut(s, i, s.length);
};
const check = (s, find, put) => {
  const what = JSON.stringify([ s, find, typeof put === 'function' ? 'function' : put ]);
  same('replace ' + what, s.replace(find, put), replaceSlowly(s, find, put, false));
  same('replaceAll ' + what, s.replaceAll(find, put), replaceSlowly(s, find, put, true));
};

const texts = [
  '', 'a', 'aa', 'ab', 'aaa', 'abab', 'hello world', 'aabaabaaabaabaabaaab', 'x\0y\0\0z', 'one, two, three,four, five', 'ÿ,ÿÿ,é',
  'nothing to be found in this rather long text at all', 'α,β,γ', 'plain,then α,plain again', '日本語のテキスト、を、分割', 'ab,cd,\u{1f600},ef', 'aĀaĀĀaĀ',
  '\u2c2c,\u2c2c', '\u7fff\u8000,\uffff,\u80ff', 'λ', 'only one λ in here', 'a$b$$c'
];
const finds = [ '', ',', ', ', 'a', 'aa', 'aab', '\0', 'ÿ', 'α', 'α,', '、', 'Ā', '\u2c2c', '\uffff', '\u8000,', 'missing', 'λ', 'テキスト', 'text at all', '$' ];
const puts = [ '', '-', '<b>', 'a longer replacement than all', 'é', 'λ', 'λμν', '\u{1f600}', '$', '$$', '$&', '[$&$&]', "$`|$'", '$1', '$<a>', 'x$', (m, at, s) => `${m}${at}${s.length}`, () => '$&', () => 'λ', () => undefined ];
for (const s of texts) for (const find of finds) for (const put of puts) check(s, find, put);

// every distance between places, more than 64 of them, overlapping ones
for (const [ fill, find ] of [ [ 'x', ';' ], [ 'x', '<>' ], [ 'x', 'x;x' ], [ 'λ', ';' ], [ 'x', 'λ' ], [ '<', '<>' ], [ 'x', '-----' ], [ 'λ', 'μν' ], [ 'x', 'xx' ], [ 'x', 'x' ], [ 'λ', 'λ' ] ]) {
  let s = '';
  for (let i = 0; i < 70; i++) s += fill.repeat(i) + find;
  for (const text of [ s, s + fill, find + find + s + fill.repeat(300) + find + find ]) for (const put of [ '', '+', 'ab', 'λ', 'this is a text of 33 characters..', 'λ'.repeat(20), '$&$&' ]) check(text, find, put);
}

// one char by another, next to every other one
let every = '';
for (let i = 0; i < 256; i++) every += String.fromCharCode(i);
for (let i = 0; i < 256; i += 3) check(every.slice(i / 2) + every[i] + every[i] + every, every[i], every[i * 7 + 128 & 255]);
check(every, '\x7f', '\0');
check(every, '\0', '\xff');

// narrow text in a wide string
const narrowed = 'λabc,def'.slice(1), comma = 'λ,'.slice(1), dash = 'λ-'.slice(1);
check(narrowed, ',', '-');
check('abc,def', comma, '-');
check('abc,def', ',', dash);
check(narrowed, comma, dash);
same('found itself', 'text'.replace('text', 'text'), 'text');

// the results are texts of their own
let grown = 'a-b'.replace('-', '+');
const kept = grown;
grown += 'c';
grown += 'd';
if (kept !== 'a+b' || grown !== 'a+bcd') fail('added text', [ kept, grown ], [ 'a+b', 'a+bcd' ]);
const untouched = 'abc';
grown = untouched.replaceAll('x', 'y');
grown += 'd';
if (untouched !== 'abc' || grown !== 'abcd') fail('added text', [ untouched, grown ], [ 'abc', 'abcd' ]);

// arguments that aren't text
same('number', '10203'.replaceAll(0, 9), '19293');
same('null and undefined', 'null undefined'.replace(null, undefined).replaceAll(undefined, null), 'null null');
same('missing arguments', 'undefined'.replace(), 'undefined');
same('text object', new String('a-b').replace(new String('-'), new String('+')), 'a+b');
same('on a number', String.prototype.replace.call(1234, '23', '-'), '1-4');
for (const name of [ 'replace', 'replaceAll' ]) {
  const order = [];
  const say = (what, text) => ({ toString() { order.push(what); return text; } });
  same(name, String.prototype[name].call(say('text', 'a-b'), say('find', '-'), say('put', '+')), 'a+b');
  if (order.join() !== 'text,find,put') fail('order in ' + name, order, 'text,find,put');
  const hook = { [Symbol.replace](s, put) { return `${this === hook} ${s} ${put}`; } };
  same('Symbol.replace', 'abc'[name](hook, 'x'), 'true abc x');
  let caught = 0;
  for (const args of [ [ Symbol(), 'a' ], [ 'a', Symbol() ] ]) try { 'abc'[name](...args); } catch (e) { if (e instanceof TypeError) caught++; }
  if (caught !== 2) fail('symbols in ' + name, caught, 2);
}
same('with a regex', 'a-b-c'.replace(/-/g, '$&$&'), 'a--b--c');

const spreadSlowly = s => {
  const out = [];
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i), d = s.charCodeAt(i + 1);
    const pair = c >= 0xd800 && c < 0xdc00 && d >= 0xdc00 && d < 0xe000;
    out.push(pair ? s[i] + s[++i] : s[i]);
  }
  return out;
};
const sameList = (what, got, want) => {
  if (!Array.isArray(got) || got.length !== want.length) fail(what, got, want);
  for (let i = 0; i < want.length; i++) {
    if (typeof want[i] === 'string') same(what, got[i], want[i]);
      else if (got[i] !== want[i]) fail(what, got, want);
  }
};
const count = (...all) => all;
const spreadTexts = [ ...texts, '\u{1f600}', '\ud83d', '\ude00', '\ude00\ud83d', '\ud83d\ud83d\ude00\ude00', 'a\ud83d', 'e\u0301', 'x'.repeat(200), 'λ'.repeat(200), '\u{1f600}'.repeat(70) ];
for (let i = 60; i < 68; i++) spreadTexts.push('x'.repeat(i) + '\u{1f600}λ', 'λ'.repeat(i) + '\u{1f600}\ud83d');
for (const s of spreadTexts) {
  const want = spreadSlowly(s), what = 'spread ' + JSON.stringify(s);
  sameList(what, [ ...s ], want);
  sameList(what + ' between others', [ 1, 'b', ...s, 2, ...s, null ], [ 1, 'b' ].concat(want, [ 2 ], want, [ null ]));
  sameList(what + ' as arguments', count(...s), want);
  sameList(what + ' with Array.from', Array.from(s), want);
  const list = [ ...s ];
  list.push('end');
  list[list.length + 2] = 'far';
  sameList(what + ' and more', list, want.concat([ 'end', undefined, undefined, 'far' ]));
}
sameList('narrowed text', [ ...narrowed ], [ 'a', 'b', 'c', ',', 'd', 'e', 'f' ]);

console.log('ok');
