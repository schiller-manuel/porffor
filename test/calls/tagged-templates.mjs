// tagged templates, evaluated while compiling, at run time and both
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const raw = (s, ...v) => s.raw.map((x, i) => x + (v[i] ?? '')).join('');
const cooked = (s, ...v) => s.map((x, i) => x + (v[i] ?? '')).join('');
const self = s => s;
const a = raw`a\n${1}b${2}`, b = cooked`a\n${1}b${2}`;
say(a, JSON.stringify(b), a.length, b.length);
const o = { n: 5, tag(s, v) { return this.n + s[0] + v; }, get late() { return s => s.raw[0] + this.n; } };
say(o.tag`x${3}`, o.late`y\t`, o['tag']`z${4}`);
const f = () => self`one${1}two`;
const first = f();
say(f() === first, Object.isFrozen(first), Object.isFrozen(first.raw), first.length, first.raw.length, Object.keys(first).join(), Array.isArray(first), Array.isArray(first.raw));
say(self`q` === self`q`);
const seen = new Map();
const memo = (s, ...v) => { let n = seen.get(s); if (n === undefined) seen.set(s, n = seen.size); return n + ':' + v.join(); };
const g = x => memo`<${x}>`;
const early = g(1);
say(early, g(2), g('t'), memo`<${1}>`, g({ toString() { return 'obj'; } }));
const bad = (s => s)`\u{zzz}${1}ok`;
say(bad[0], bad.raw[0], bad[1]);
class K { static make(s) { return new K(s); } constructor(s) { this.s = s.raw[0]; } }
say(K.make`k\\`.s);
const chain = s => t => u => s[0] + t[0] + u[0];
say(chain`1``2``3`);
let threw = '';
try { first.raw = 1; } catch (e) { threw = e.constructor.name; }
try { first.push('x'); } catch (e) { threw += e.constructor.name; }
try { first[0] = 'x'; } catch (e) { threw += e.constructor.name; }
say(threw, first[0]);
const n = process.argv.length;
const h = k => k > 1 ? self`h${k}` : null;
const e1 = h(5), e2 = h(n + 2);
say(e1 === e2, e1[0], e2.raw[0]);
const many = [ 1, 'a', null, {}, [] ].map(v => (w => self`m${w}`)(v));
say(many.every(x => x === many[0]));
say(String.raw`\x${1}\y`, String.raw({ raw: 'abc' }, 1, 2));
say(String.raw`a${1}b${null}c`, String.raw({ raw: [ 'x', 'y', 'z' ] }, 1), String.raw({ raw: [] }, 1) === '', String.raw({ raw: { length: 2, 0: 'p', 1: 'q' } }, 7));

// like Babel's: errors made by a tag from a table, under names only known at run time
const toP = (key, fn) => ({ [key]: fn });
const errs = s => table => { const out = {}; for (const k of Object.keys(table)) out[k] = (typeof table[k] === 'string' ? { message: table[k], plugin: s[0] } : { message: table[k](1), plugin: s[0] }); return out; };
const Errors = { ...errs`flow`({ A: 'a', B: x => 'b' + x }), ...errs`jsx`({ C: 'c' }) };
var lib = {};
function mod(exports) { const E = errs`typescript`({ D: 'd', E: x => 'e' + x }); exports.E = E; exports.of = k => E[k]; }
mod(lib);
const texts = {};
for (const k of Object.keys(Errors)) texts[k] = Errors[k].message + Errors[k].plugin;
say(JSON.stringify(texts), JSON.stringify(lib.E), lib.of('D').message, lib.of('E').plugin);

const want = [
  "a\\n1b2 \"a\\n1b2\" 6 5",
  "5x3 y\\t5 5z4",
  'true true true 2 2 0,1 true true',
  'false',
  '0:1 0:2 0:t 1:1 0:obj',
  "undefined \\u{zzz} ok",
  "k\\\\",
  '123',
  'TypeErrorTypeErrorTypeError one',
  'true h h',
  'true',
  "\\x1\\y a1b2c",
  'a1bnullc x1yz true p7q',
  '{"A":"aflow","B":"b1flow","C":"cjsx"} {"D":{"message":"d","plugin":"typescript"},"E":{"message":"e1","plugin":"typescript"}} d typescript'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
