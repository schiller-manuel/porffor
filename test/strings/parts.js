// functions that only look at a part of a text are told where it is, those that need a text get the right one
const zero = process.argv.length > 90 ? 1 : 0;
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got} instead of ${want}`); };
const show = (...l) => JSON.stringify(l);
const text = 'let alpha = beta42 + 12; // \u4e2d\n'.repeat(3 + zero).slice(zero, -1), narrow = 'one two three, four five'.repeat(2 + zero).slice(zero);

const isWord = s => s.length > 0 && s.charCodeAt(0) > 96 && s.charCodeAt(0) < 123;
const isNumber = s => /^\d+$/.test(s);
const words = src => {
  let words = 0, numbers = 0;
  for (let at = 0, end = 0; at < src.length; at = end + 1) {
    end = at;
    while (end < src.length && src.charCodeAt(end) !== 32) end++;
    const w = src.slice(at, end);
    if (isWord(w)) words++; else if (isNumber(w)) numbers++;
  }
  return words * 100 + numbers;
};
check('looks', show(words(text), words(narrow), words('12 a 7 ')), '[700,900,102]');

// gives it to others and to itself
const count = (s, c) => s.length === 0 ? 0 : (s[0] === c ? 1 : 0) + count(s.slice(1), c);
const both = (s, c) => count(s, c) * 100 + count(s.trim(), c);
check('given on', show(both(text.slice(5, 60), 'e'), both(narrow.slice(3), ' ')), '[303,807]');

// in objects, lists, maps, errors and other texts
class Token { constructor(type, value) { this.type = type; this.value = value; } }
const kept = [], seen = new Map();
const token = (s, k) => {
  if (!s) return null;
  if (k === 0) return new Token('word', s);
  if (k === 1) { kept.push(s); return null; }
  if (k === 2) { seen.set(s, (seen.get(s) ?? 0) + 1); return null; }
  if (k === 3 && s.length > 4) throw new Error('long: ' + s);
  if (k === 4) return new Token(s + '!', `<${s}>`);
  return new Token(s, s.toUpperCase());
};
const tokens = src => {
  const out = [];
  for (let at = 0, k = 0; at < src.length; at += 5, k++) {
    const part = src.slice(at, at + 3 + k % 4);
    try { const t = token(part, k % 6); out.push(t && t.type + ':' + t.value); } catch (e) { out.push(e.message); }
  }
  return out;
};
check('kept', show(tokens(text.slice(20)), tokens(narrow), kept, [ ...seen ]), '[["word: 12",null,null,"long: lpha =","= b!:<= b>","a42 :A42 ","word: 12; ",null,null,"lpha:LPHA","= bet!:<= bet>","a42 + :A42 + ","word: 12",null],["word:one",null,null,"long: four f","fiv!:<fiv>","ne t:NE T","word:o thr",null,null,"ive:IVE"],["// \u4e2d","// \u4e2d\\nl","// \u4e2d","wo t","ee, fo"],[["let a",1],["let",1],["ree, ",1],["our",1]]]');

// takes it from the front
const eats = (src, n) => {
  let k = 0;
  while (src.length > n) { if (src.startsWith('e')) k++; src = src.slice(1); }
  return k + src;
};
check('eats', show(eats(text.slice(4), 3), eats(narrow.slice(2), 2), eats(narrow, 5), eats(text, 1)), '["5/ \u4e2d","7ve","7 five","6\u4e2d"]');

// methods and constructors, parameters with a value of their own, more arguments and fewer
class Reader {
  constructor(part, more = '-') { this.size = part.length + more.length; this.first = part[0] ?? more; }
  static of(part) { return new Reader(part.trim()); }
  has(part, from = 0) { return part.indexOf('e', from) >= 0 && part.length > this.size - 3; }
  any(part, ...rest) { return part.includes('t') || rest.some(x => x.includes(part)); }
}
class Other extends Reader { has(part) { return part.endsWith('e'); } }
const methods = src => {
  let out = '';
  const list = [ new Reader(src.slice(2, 6)), new Other(src.slice(1, 3), src.slice(4, 6)), Reader.of(src.slice(3, 9)) ];
  for (const r of list) {
    out += r.size + r.first;
    for (let at = 0; at < 16; at += 3) out += (r.has(src.slice(at, at + 5)) ? 'a' : '') + (r.has(src.slice(at), 2) ? 'b' : '') + (r.any(src.slice(at, at + 2), 'beta', src.slice(at + 1, at + 9)) ? 'c' : '') + '.';
  }
  return out;
};
check('methods', show(methods(text), methods(narrow)), '["5tab.b.b.ab.abc.b.4e...a.c..6aab.b.b.ab.abc.b.","5eab.bc.b.ab.ab.b.4nb.bc.b.b.b.b.6tab.bc.b.ab.ab.b."]');

// one of several
const looks = [ s => s.length, s => s.charCodeAt(1), s => (s.startsWith('t') ? 1 : 0), s => +s.slice(1, 2) || 7 ];
const several = src => { let n = 0; for (let at = 0; at < src.length; at++) n = n * 3 + (looks[at % 4](src.slice(at, at + 4)) || 5) & 0xffff; return n; };
check('several', show(several(text), several(narrow)), '[6659,57396]');

// what isn't a part or no text
const length = s => (s === undefined ? -1 : s.length), size = s => s.length, last = s => s[s.length - 1];
check('others', show(length(text.slice(3)), length(), length('abc'), length(narrow.slice(1, 2)), size(text.slice(7)), size(narrow), size(narrow.slice(5, 3)), size(''), last('abc'), last(text.slice(3, 8))), '[86,-1,3,1,82,48,0,0,"c","h"]');

// called by others
const each = (list, f) => { const out = []; for (const x of list) out.push(f(x)); return out; };
const by = src => [ each(src.split(' '), isWord), src.split(' ').map(isWord), isWord.call(null, src.slice(4)), isNumber.apply(null, [ src.slice(4) ]), isWord.bind(null, src.slice(4))(), Reflect.apply(isWord, null, [ src.slice(3) ]) ].flat().map(Number).join('');
check('by others', show(by(text), by(narrow)), '["110100001010000101000011010000101000010100001010","1111111111111111111010"]');

// what a match found
const found = src => {
  let n = 0;
  for (const re = /(\w+)\s*([=+,;]?)/g; ;) {
    const m = re.exec(src);
    if (!m) return n;
    n = (n * 5 + (isWord(m[1]) ? 1 : 2) + size(m[0]) * 3 + size(m[2]) + count(m[1], 'e')) % 99991;
  }
};
check('found', show(found(text), found(narrow)), '[59520,97881]');

// looked at again when there is a text
const keeps = (s, list) => {
  let n = s.length;
  if (n > 5) list.push(s);
  for (let i = 0; i < s.length; i++) n = n * 3 + s.charCodeAt(i) | 0;
  if (s.startsWith('w')) list.push(s);
  return n + s.indexOf('t');
};
const whole = [];
check('keeps', show(keeps(text.slice(20), whole), keeps(narrow.slice(4, 9), whole), keeps(narrow.slice(36), whole), whole), '[-1006507898,15035,28528870,[" 12; // \u4e2d\\nlet alpha = beta42 + 12; // \u4e2d\\nlet alpha = beta42 + 12; // \u4e2d","e, four five"]]');

// numbers get too large for the first version of a function, the other one goes on with the part
const sums = (s, c) => {
  let n = 1, k = 0;
  for (let i = 0; i < s.length; i++) { n = n * 7 + s.charCodeAt(i); if (s[i] === c) k++; }
  return n % 1000003 + k + s.length + (s.endsWith(c) ? 0.5 : 0);
};
const past = (s, list) => {
  let n = 0;
  for (let i = 0; i < s.length; i++) n += list[i] ?? s.charCodeAt(i);
  return s.length > 12 ? n + s : n;
};
check('goes on', show(sums(text.slice(9), ' '), sums(narrow.slice(8), 'e'), sums(narrow.slice(1, 4), 'e'), past(text.slice(75), [ 1, 2 ]), past(narrow.slice(38), [ 1, 2, 3 ]), past(narrow.slice(30, 33), [ 5, 6, 7, 8 ])), '[548285,688599.5,6476,"20489a42 + 12; // \u4e2d",695,18]');

// where parts have to be texts for other reasons
const args = function (s) { return arguments.length + arguments[0] + s.length; };
const gives = function* (s, unread) { yield s.length; yield s; };
const late = [], waits = async (s, unread) => { late.push(s.length); await null; late.push(s); };
const held = s => { const f = () => s; return () => f() + s.length; };
check('not here', show(args(text.slice(80)), args(narrow.slice(40), 1), [ ...gives(text.slice(83), text.slice(9)) ], [ ...gives(narrow.slice(44), narrow.slice(7)) ], held(text.slice(84))()), '["1 12; // \u4e2d9","2our five8",[6,"; // \u4e2d"],[4,"five"]," // \u4e2d5"]');
waits(text.slice(85), text.slice(9));
waits(narrow.slice(45), narrow.slice(7));
await null;
check('later', show(late), '[[4,3,"// \u4e2d","ive"]]');
console.log('ok');
