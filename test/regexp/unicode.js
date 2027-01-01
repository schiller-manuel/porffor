// properties, u and case folding in compiled literals: they have to find what the interpreter finds, and what other engines find
import { words, inWords } from './modules/unicode.js';

const literals = [
  // properties
  /\p{L}+/gu, /\P{L}+/gu, /[^\p{L}\d]/gu, /\p{Lu}\p{Ll}*/gu, /\p{Lu}+/giu, /\P{Lu}+/giu, /[^\P{Lu}]+/giu, /[\p{P}\p{S}]/gu, /[^\s\p{P}\p{S}]+/gu, /\p{Script=Greek}+/gu, /\p{scx=Cyrl}/gu,
  /\p{ASCII}+/gu, /\P{ASCII}+/gu, /\p{Any}/gu, /\p{Emoji_Presentation}+/gu, /\p{Extended_Pictographic}/gu, /\p{Cn}/gu, /\p{Cs}/gu, /\p{Zs}/gu, /\p{M}/gu, /[^\p{M}]\p{M}*/gu,
  /\p{ID_Start}\p{ID_Continue}*/gu, /(?<!\p{L})\p{N}/gu, /(?<=\p{L})\p{N}/gu, /^\p{L}*$/u, /(\p{L})\1/gu, /\p{L}{2,3}?\p{N}/gu, /(\p{L}|\p{N})+$/gu, /\p{Lowercase}/gu, /[\p{Lt}ab]/giu,
  /((?:[^\s\p{P}\p{S}]|_))\*/gu, /^(?:[^\p{P}]|\p{Sc})*?\p{P}/gu, /\p{L}+(?=\P{L})/gu,
  // characters of one or two units
  /./gu, /./gsu, /^.$/u, /^.{2}$/u, /.{2,3}?b/gu, /[^a]/gu, /[^a]+b/gu, /[^a]*?b/gu, /[😀😂]/gu, /[😀-😂]+/gu, /[a😀]+b/gu, /[a😀]{2}/gu, /[a😀]+?b/gu, /[a😀]*?$/gu, /[^😀]+/gu, /😀+b/gu, /😀+?b/gu, /😀{2}/gu, /(😀|a)+/gu, /(.)+/gu, /(.){2}/gu, /(.)*?b/gu,
  /\ud83d/gu, /\ude00/gu, /[\ud83d]/gu, /[\ude00-\ude02\ud83d]+/gu, /\ud83d+/gu, /\ud83d+?\ude00/gu, /[^\ud83d]/gu, /\ud83d\ude00/gu, /[\u{10000}-\u{10ffff}]/gu, /[^\u{10000}-\u{10ffff}]/gu, /\u{10428}/gu, /[]|a/gu, /[^]/gu,
  /(?<=😀)b/gu, /(?<=^.)b/gu, /(?<=.{2})b/gu, /(?<=[^a]+)b/gu, /(?<=(.)+)b/gu, /(?<=(.)*?)b/gu, /(?<=\ude00)b/gu, /(?<=\ud83d)./gu, /(?<!😀)b/gu, /(?<=[a😀]{2})./gu,
  /\S+/gu, /\W+/gu, /\w+/gu, /$/gu, /^/gmu, /(?:)/gu, /(?=.)b/gu, /.$/gu, /.$/gmu, /a.b/gu, /a[^]b/gu, /.*b/gu, /.*?b/gu, /(?:.|b)*b/gu, /(?:\p{L}{0,3}\ud83d\ude00+?.[^]*?){2}/mu, /(?:.b)+?$/gu,
  // the same without u
  /[^a]/g, /./g, /[😀]/g, /\ud83d\ude00/g, /[^\ud83d]+/g, /😀+/g, /(.)\1/g,
  // folding
  /k/giu, /k/gi, /[k]+/giu, /[^k]/giu, /[^k]/gi, /\w+/giu, /\W+/giu, /[^\W]+/giu, /\bk/giu, /ß/giu, /ß/gi, /ẞ/giu, /σ/giu, /σ/gi, /[σa]+/giu, /[^σ]/gi, /𐐀/giu, /[𐐀-𐐧]+/giu, /[^𐐀-𐐧]+/giu, /\u{10428}k/giu,
  /ω/giu, /ω/gi, /ǆ/gi, /ǆ/giu, /ı/giu, /ı/gi, /İ/gi, /s/giu, /s/gi, /[à-ö]+/gi, /[а-я]+/gi, /[\u0100-\u017f]+/gi, /straße/gi, /straße/giu, /ÿ/gi, /µ/gi, /[µ]/giu,
  // back references
  /(𐐀)\1/giu, /(.)\1/giu, /(.)\1/gi, /(k)-\1/giu, /(σ)\1/gi, /(σ)(?:a|\1)/giu, /(ß)\1/gi, /(..)\1/gu, /(?<=(.)\1)b/gu, /(?<=\1(.))b/giu, /(?<x>\p{L})-\k<x>/giu, /(\ud83d)\1/gu, /(?:(😀)|b\1)+/gu
];

const inputs = [
  '', 'a', 'b', 'ab', 'aab b', 'Ab Cd 1a2', 'k-K kK', 'aa1 bb22', 'été Été', 'ÀÖà÷ö', 'STRASSE straße StrasSe', 'ÿŸ', 'a*b _* -* 1*', 'a\nb\n\nab', '$1,20 (x)', '\u00b5\u03bc\u039c', 'x'.repeat(40) + 'ab',
  '😀', 'a😀b', '😀😀b', 'a😀😂b😀', '😀a😀b', '\ud83d', '\ude00', '\ud83db', '\ude00b', 'a\ud83d\ud83d\ude00b', '\ude00\ud83d', 'a\ude00\ude00b', 'b\ud83d\ud83d', '\ud83d\ud83d', 'ab😀', '😀😀', '😀x😀x', '😀\n😀b',
  '𐐀𐐨', '𐐨𐐀k', '𐐀-𐐨', 'σς ΣΣ', 'Σσa', 'ΩωΩ', 'ǅǆǄ', 'ıİiI', 'ſSs', 'K-k', 'kK', 'ß-ẞß', 'ŸÿẞAa', 'Āāſ', 'Привет, мир', 'ЖЖжж', 'Ωμέγα α1 β2', 'e\u0301a\u0300\u0301', '\u0301', '東京 1京', '٣٤ a٣', '𝟘a𝟙', '🇩🇪👍🏽', '1️⃣', '«a» – “b”…', '€5+₤6', 'a\u2028b\u00a0c\u3000d', '\u0378\u{10ffff}\u{e0100}',
  '中文*和_*', 'x'.repeat(30) + '😀'.repeat(20) + 'b', '😀k'.repeat(9) + 'b', 'Āa'.repeat(12) + '\ud83d', 'aБ'.repeat(9) + '1'
];

const show = m => {
  if (m === null) return 'null';
  let out = String(m.index);
  for (let i = 0; i < m.length; i++) out += m[i] === undefined ? '|' : `|<${m[i]}>`;
  return out;
};
// a text that isn't known when the program is compiled, or it would get the literal's matcher
const end = [ '(?:)', '' ][Date.now() > 0 ? 0 : 1];

let sum = 0;
const add = text => { for (let i = 0; i < text.length; i++) sum = (Math.imul(sum, 31) + text.charCodeAt(i)) | 0; };
for (const literal of literals) {
  const interpreted = new RegExp(literal.source + end, literal.flags);
  for (const input of inputs) {
    let at = 0;
    for (let n = 0; n < 4; n++) {
      literal.lastIndex = interpreted.lastIndex = at;
      const m = literal.exec(input);
      const got = show(m) + '@' + literal.lastIndex, want = show(interpreted.exec(input)) + '@' + interpreted.lastIndex;
      if (got !== want) throw new Error(`${literal} on ${JSON.stringify(input)} at ${at}: compiled ${got}, interpreted ${want}`);
      add(got);
      if (m === null) break;
      at = m[0] === '' ? literal.lastIndex + (input.codePointAt(literal.lastIndex) > 0xffff ? 2 : 1) : literal.lastIndex;
    }
  }
}
if (sum !== 62984654) throw new Error(`other results than in other engines, checksum ${sum}`);

// all characters of the blocks with the most edges
let all = '';
for (const [ from, to ] of [ [ 0, 0x3100 ], [ 0xa000, 0xac00 ], [ 0xd7a0, 0xe002 ], [ 0xf900, 0x10000 ], [ 0x10000, 0x12000 ], [ 0x1d000, 0x1d800 ], [ 0x1e000, 0x1fc00 ], [ 0xe0000, 0xe0200 ], [ 0x10fff0, 0x110000 ] ]) {
  for (let i = from; i < to; i++) all += String.fromCodePoint(i) + ' ';
}
const latin = all.slice(0, 512);
for (const [ gone, source, flags ] of [
  [ s => s.replace(/\p{L}/gu, ''), '\\p{L}', 'gu' ], [ s => s.replace(/\P{L}+/gu, ''), '\\P{L}+', 'gu' ], [ s => s.replace(/[^\p{P}\p{S}]+/gu, ''), '[^\\p{P}\\p{S}]+', 'gu' ], [ s => s.replace(/\p{Lu}/giu, ''), '\\p{Lu}', 'giu' ],
  [ s => s.replace(/\P{Lu}/giu, ''), '\\P{Lu}', 'giu' ], [ s => s.replace(/\p{Alphabetic}+/gu, ''), '\\p{Alphabetic}+', 'gu' ], [ s => s.replace(/[\p{scx=Grek}\p{sc=Latn}]/gu, ''), '[\\p{scx=Grek}\\p{sc=Latn}]', 'gu' ],
  [ s => s.replace(/\p{Emoji}/gu, ''), '\\p{Emoji}', 'gu' ], [ s => s.replace(/[\w-\u0250]+/gi, ''), '[\\w-\\u0250]+', 'gi' ], [ s => s.replace(/[^\u0100-\u2fff]/gi, ''), '[^\\u0100-\\u2fff]', 'gi' ], [ s => s.replace(/[a-z\u0370-\u03ff\u{10400}-\u{1044f}]/giu, ''), '[a-z\\u0370-\\u03ff\\u{10400}-\\u{1044f}]', 'giu' ]
]) for (const text of [ all, latin, latin + '\ud83d' ]) if (gone(text) !== text.replace(new RegExp(source + end, flags), '')) throw new Error(`/${source}/${flags} finds other characters`);

// regexes of another module, and one made from its text
const text = 'Ελλάδα, 日本 & Ünïcödé 😀 x1';
if (words(text).join() !== 'Ελλάδα,日本,Ünïcödé,x' || !inWords('日本') || inWords('日本!')) throw new Error('other results in another module');
if (text.replace(/[^\s\p{L}\p{N}]+/gu, '') !== 'Ελλάδα 日本  Ünïcödé  x1') throw new Error('replace');
if (new RegExp('^' + '\\p{L}+$', 'u').test('日本') !== true) throw new Error('made from text');
console.log('ok');
