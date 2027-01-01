// names that come from objects with many keys, looked up on other values
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const table = {};
for (const x of 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega'.split(' ')) table[x] = x.length;
const big = { a0: 0, a1: 1, a2: 2, a3: 3, a4: 4, a5: 5, a6: 6, a7: 7, a8: 8, a9: 9, b0: 10, b1: 11, b2: 12, b3: 13, b4: 14, b5: 15, b6: 16, b7: 17, b8: 18, b9: 19, c0: 20, c1: 21, c2: 22, c3: 23, c4: 24, c5: 25, c6: 26, c7: 27, c8: 28, c9: 29, d0: 30, d1: 31, d2: 32, d3: 33, d4: 34, size: 35, name: 36, at: 37, log1: 38 };
const others = [ {}, [ 1, 2 ], 'text', x => x, new Map([ [ 1, 2 ] ]), /x/g, 5, Math, new Error('m'), Object.prototype, Array.prototype, String, class Named {} ];
const text = v => v === undefined ? '-' : typeof v === 'function' ? 'f' : typeof v === 'object' ? 'o' : String(v);
const seen = keys => others.map(o => keys.map(k => text(o[k])).filter(x => x !== '-').join('+')).join();
say(seen(Object.keys(big)));
say(seen(Object.keys(table)));
let found = 0;
for (const k in big) { const t = k + 1; if (big[t] !== undefined) found++; if (others.some(o => o[t] !== undefined)) found += 100; }
say(found);
// later there are more names
const put = (o, k, v) => { o[k] = v; };
const more = process.argv.length > 90 ? [] : [ 'constructor', 'toString', 'length', 'valueOf', 'hasOwnProperty' ];
for (const k of more) put(big, k, k.length);
say(seen(Object.keys(big)));
say(Object.entries(big).filter(([ k ]) => k in [] || k in {}).map(([ k, v ]) => k + v + typeof [][k]).join());
class Holder { constructor() { for (const k of Object.keys(big)) this[k] = big[k]; } }
const h = new Holder();
say(h.constructor, h.length, h.at, h.log1, Object.keys(h).length, typeof h.toString, Object.hasOwn(h, 'valueOf'));
// what is put on the prototypes under these names
Object.prototype.a1 = 'on all';
Array.prototype.b2 = 'on lists';
String.prototype.c3 = 'on texts';
Function.prototype.d4 = 'on functions';
say(seen(Object.keys(big).slice(0, 35)));
delete Object.prototype.a1;
for (const k of Object.keys(big).slice(30, 34)) Object.defineProperty(Array.prototype, k, { get() { return this.length + k; }, configurable: true });
say(seen(Object.keys(big).slice(0, 35)));
// functions of the language under other names
for (const [ i, k ] of Object.keys(table).entries()) if (i < 4) Array.prototype[k] = [ Array.prototype.join, Array.prototype.slice, Array.prototype.indexOf, Array.prototype.concat ][i];
for (const k of Object.keys(table).slice(0, 6)) { const f = [ 3, 4, 5 ][k]; say(k, typeof f, f ? String([ 3, 4, 5 ][k](4)) : ''); }
// numbers in names
const slots = {};
for (let i = 0; i < 50; i++) slots['s' + i] = i;
let sum = 0;
for (const k in slots) { sum += slots[k]; if (Math[k] || [][k] || ''[k]) sum = NaN; }
say(sum);
for (let i = 0; i < 12; i++) { const k = 'log' + i; if (typeof Math[k] === 'function') say(k, Math[k](100).toFixed(3)); }
// words put together
const parts = [ 'to', 'String', 'value', 'Of', 'is', 'Array', 'none', 'Here' ];
for (let i = 0; i < parts.length; i += 2) { const k = parts[i] + parts[i + 1]; say(k, others.map(o => typeof o[k] === 'function' ? 1 : 0).join('')); }
const flags = [ undefined, null, true, false, 7, -1.5 ];
for (const x of flags) { const k = '' + x; say(k, others.filter(o => o[k] !== undefined).length, big[k], table[x]); }
// proto and symbols among them
const odd = JSON.parse('{ "__proto__": { "p": 1 }, "q": 2 }');
for (const k of Object.keys(odd)) big[k] = odd[k];
say(Object.keys(big).length, big.p, big.q);

const want = [
  ',f,f,,1,,,,Error,,f,String,Named',
  ',,,,,,,,,,,,',
  '0',
  'f+f+f+f,f+f+f+2+f+f,f+f+f+4+f+f,+f+f+1+f+f,1+f+f+f+f,f+f+f+f,f+f+f+f,f+f+f+f,Error+f+f+f+f,f+f+f+f,f+f+f+0+f+f,String+f+f+1+f+f,Named+f+f+0+f+f',
  'at37function,constructor11function,toString8function,length6number,valueOf7function,hasOwnProperty14function',
  '11 6 37 38 44 number true',
  'on all,on all+on lists,on all+on texts,on all+on functions,on all,on all,on all,on all,on all,on all,on all+on lists,on all+on functions,on all+on functions',
  ',on lists+2d0+2d1+2d2+2d3,on texts,on functions,,,,,,,on lists+0d0+0d1+0d2+0d3,on functions,on functions',
  'alpha function 34445',
  'beta function ',
  'gamma function 1',
  'delta function 3,4,5,4',
  'epsilon undefined ',
  'zeta undefined ',
  '1225',
  'log2 6.644',
  'log10 2.000',
  'toString 1111111111111',
  'valueOf 1111111111111',
  'isArray 0000000000000',
  'noneHere 0000000000000',
  'undefined 0 undefined undefined',
  'null 0 undefined undefined',
  'true 0 undefined undefined',
  'false 0 undefined undefined',
  '7 0 undefined undefined',
  '-1.5 0 undefined undefined',
  '45 1 2'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
