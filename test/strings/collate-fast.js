// localeCompare without options takes a short way through letters of latin1, { } as options never does
const none = String(Date.now()).slice(99);
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(`${what}: ${a}, not ${b}`); };
const short = (a, b) => a.localeCompare(b);
const same = (a, b) => { const x = short(a, b), y = a.localeCompare(b, 'en-US', {}); if (x !== y) throw new Error(`${JSON.stringify([ a, b ])}: ${x}, not ${y}`); };

// every two characters, alone and in the middle
{
  const chars = [];
  for (let c = 0; c < 256; c++) chars.push(String.fromCharCode(c));
  chars.push('\u0100', '\u017f', '\u0301', '\u0323', '\u0391', '\u2019', '\u3042', '\uac00', '\ud83d', '\ud83d\ude42');
  for (let i = 0; i < chars.length; i++) for (let k = i % 3; k < chars.length; k += 3) {
    same(chars[i] + none, chars[k] + none);
    same('Ab' + chars[i] + 'c', 'aB' + chars[k] + 'd');
  }
}

// the first difference in letters wins, then the first in accents, then the first in case
{
  let seed = 7;
  const random = n => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >> 8) % n; };
  for (const pool of [ 'aA', 'abAB', 'a\u00e1\u00e0A\u00c1', 'a \u0001b\u007f', 'e\u00e9\u0301\u0300', 'a-b_c.0', 'a\u0100b' ]) for (let n = 0; n < 1500; n++) {
    const text = most => { let s = none; for (let l = random(most); l > 0; l--) s += pool[random(pool.length)]; return s; };
    const start = text(20);
    same(start + text(5), start + text(12));
  }
}
eq(short('resume' + none, 'Resume' + none), -1, 'case');
eq(short('r\u00e9sum\u00e9' + none, 'Resume' + none), 1, 'accents before case');
eq(short('\u00c9a' + none, 'eb' + none), -1, 'letters before accents');
eq(short('same text, longer than a word' + none, 'same text, longer than a word'), 0, 'equal');
eq(short('ab' + none, 'ab c'), -1, 'the shorter one first');
eq(short('ab' + none, 'ab\u0001'), 0, 'control characters do not count');

// what isn't text
const loose = (s, x) => s.localeCompare(x);
eq(loose('10' + none, 9), -1, 'a number');
eq(loose('undefined' + none), 0, 'nothing');
eq(loose('null' + none, null), 0, 'null');
eq(loose('b' + none, { toString: () => 'a' }), 1, 'an object');
eq([ 'b', 'a', 'C', 'B', '\u00e4' ].map(x => x + none).sort((x, y) => x.localeCompare(y)).join(), 'a,\u00e4,b,B,C', 'sorted');
let thrown = '';
try { short(none ? '' : null, 'a'); } catch (e) { thrown = e.constructor.name; }
eq(thrown, 'TypeError', 'null has none');

// with a language
eq(('z' + none).localeCompare('\u00e4', 'en'), 1, 'english');
eq(('z' + none).localeCompare('\u00e4', 'en-GB'), 1, 'british');
thrown = '';
try { ('a' + none).localeCompare('b', 'x'); } catch (e) { thrown = e.constructor.name; }
eq(thrown, 'RangeError', 'no such language');
