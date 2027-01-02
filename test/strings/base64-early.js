// long texts decoded while compiling
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const long = 'QR08ALkAAgH6AYsDNQR2BO0EPgXZBQEG'.repeat(400);
const bin = atob(long);
const n = bin.length & ~1, out = new Uint16Array(n / 2);
const fill = (o, b) => { for (let i = 0, k = 0; i < b.length - 1; i += 2) o[k++] = b.charCodeAt(i) | b.charCodeAt(i + 1) << 8; return o; };
fill(out, bin);
let h = 0;
for (const x of out) h = (h * 31 + x) % 1000003;
say(bin.length, out.length, h);
say(atob('YQ=='), atob('YWI='), atob(' Y W I = '), atob('YWJj'), atob(''), JSON.stringify(atob('/+8=')), btoa('abc'), btoa('\xff\x00'), btoa(''));
for (const x of [ 'a', 'ab=c', '====', 'a===', '\u1234' ]) { try { say(x, atob(x)); } catch (e) { say(x, e.name); } }
try { btoa('\u1234'); } catch (e) { say(e.name); }
say(atob(null), btoa(5));
const isSymbol = v => typeof v === 'symbol';
const names = Object.getOwnPropertyNames(Symbol).filter(k => k !== 'arguments' && k !== 'caller');
const all = new Set(names.map(k => Symbol[k]).filter(isSymbol));
say(all.has(Symbol.iterator), all.has(Symbol.toPrimitive), all.has(Symbol.dispose), all.has(Symbol('x')), names.slice(0, 5).join(), names.length >= 18);

const want = [
  '9600 4800 91907',
  "a ab ab abc  \"ÿï\" YWJj /wA= ",
  'a InvalidCharacterError',
  'ab=c InvalidCharacterError',
  '==== InvalidCharacterError',
  'a=== InvalidCharacterError',
  "ሴ InvalidCharacterError",
  'InvalidCharacterError',
  "ée NQ==",
  'true true true false length,name,prototype,for,keyFor true'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
