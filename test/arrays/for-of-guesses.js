// loops and patterns in functions that guess what their numbers are, and have to go on when a guess fails in the middle
const show = v => Array.isArray(v) ? '[' + v.map(show).join() + ']' : Object.is(v, -0) ? '-0' : String(v);
const check = (name, got, want) => { const text = show(got); if (text !== want) throw new Error(`${name}: ${text}, not ${want}`); };
const data = JSON.parse(`{
  "small": [1, 2, 3, 4], "large": [5, 9007199254740000, 9007199254740000, 7], "mixed": [1, 2, 2.5, 4, -3, 0.25],
  "huge": 9007199254740991, "one": 1, "half": 0.5, "text": "a\u00e9\ud83d\ude00z", "words": ["a", "b", "a", "c"], "zero": 0, "three": 3
}`);
const { one, half, zero, three, huge } = data;

// arrays whose elements are known
const sum = n => {
  const list = [];
  for (let i = 0; i < 6; i++) list.push(i * n);
  let s = 0;
  for (const x of list) s += x;
  return s;
};
check('sum of integers', [ sum(three), sum(-three), sum(huge) ], '[45,-45,135107988821114850]');
check('sum of doubles', [ sum(half), sum(NaN), sum(1 / zero) ], '[7.5,NaN,NaN]');

const mixed = (n, at) => {
  const list = [];
  for (let i = 0; i < 8; i++) list.push(i === at ? n : i);
  let s = 0, all = '';
  for (const x of list) { s += x * 2; all += x + ';'; }
  return [ s, all ];
};
check('one that is no integer', [ mixed(half, 5), mixed(three, 7), mixed(undefined, 2), mixed(-0, 0) ], '[[47,0;1;2;3;4;0.5;6;7;],[48,0;1;2;3;4;5;6;3;],[NaN,0;1;undefined;3;4;5;6;7;],[56,0;1;2;3;4;5;6;7;]]');

const gaps = n => {
  const list = [ n, n + 1, n + 2 ];
  list[5] = n + 5;
  let s = 0, none = 0;
  for (const x of list) if (x === undefined) none++; else s += x;
  return [ s, none ];
};
check('holes', [ gaps(three), gaps(half), gaps(huge) ], '[[20,2],[10,2],[36028797018963970,2]]');

const nested = (n, m) => {
  const rows = [], seen = [];
  for (let i = 0; i < 4; i++) rows.push([ i, i * n, i * m ]);
  let s = 0;
  for (const row of rows) {
    let t = 0;
    for (const x of row) { if (x === 6) continue; t += x; s += t; }
    seen.push(t);
  }
  return [ s, seen ];
};
check('nested', [ nested(three, 5), nested(half, three), nested(huge, 1), nested(three, huge) ], '[[70,[0,9,12,27]],[33,[0,4.5,3,13.5]],[108086391056891900,[0,9007199254740992,18014398509481984,27021597764222980]],[54043195528445980,[0,9007199254740996,18014398509481984,27021597764222984]]]');

const changing = n => {
  const list = [ 1, 2, 3 ], seen = [];
  for (const x of list) {
    seen.push(x);
    if (list.length < 6) list.push(x * n);
    if (x === 2) list[0] = 100;
    if (seen.length === 5) list.length = 5;
  }
  return seen;
};
check('changed on the way', [ changing(three), changing(half), changing(huge) ], '[[1,2,3,3,6],[1,2,3,0.5,1],[1,2,3,9007199254740991,18014398509481982]]');

const growing = n => {
  const list = [ n, 1 ];
  let s = 0;
  for (const x of list) { s += x; if (s < 60) list[list.length] = s; }
  return [ s, list.length ];
};
check('written behind its end', [ growing(three), growing(half) ], '[[123,9],[99.5,11]]');

const leaves = (n, how) => {
  const list = [ 1, 2, 3, 4, 5 ];
  let s = n;
  try { s = ends(list, n, how); } catch (e) { return e.message; }
  return s;
};
const ends = (list, n, how) => {
  let s = 0, last = 0;
  for (const x of list) {
    s += x * n;
    last = x;
    if (x === 3) {
      if (how === 0) break;
      if (how === 1) return [ s, 'returned' ];
      if (how === 2) throw new Error('at ' + s);
    }
  }
  return [ s, last ];
};
check('ways out', [ 0, 1, 2, 3 ].map(how => [ leaves(three, how), leaves(half, how), leaves(huge, how) ]), '[[[18,3],[3,3],[54043195528445944,3]],[[18,returned],[3,returned],[54043195528445944,returned]],[at 18,at 3,at 54043195528445944],[[45,5],[7.5,5],[135107988821114850,5]]]');

const positions = n => {
  const list = [ n, n * 2, n * 3 ];
  let s = 0, t = 0;
  for (const [ i, x ] of list.entries()) s += i * x;
  for (const i of list.keys()) t += i + n;
  for (const x of list.values()) t -= x;
  for (const e of list.entries()) t += e.length + e[1];
  return [ s, t ];
};
check('entries, keys and values', [ positions(three), positions(half), positions(huge) ], '[[24,18],[4,10.5],[72057594037927930,27021597764222984]]');

// those that came from anywhere
const any = (list, n) => {
  let s = n;
  for (const x of list) s += x;
  return s;
};
check('unknown arrays', [ any(data.small, one), any(data.large, one), any(data.mixed, one), any(data.words, one), any(data.mixed, half), any([ , 1 ], one) ], '[11,18014398509480012,7.75,1abac,7.25,NaN]');
check('anything else', [ any('12', one), any(new Set([ 4, half, 6 ]), one), any(new Map([ [ 1, 2 ] ]).keys(), one), any(new Uint8Array([ 1, 2, 255 ]), one), any(function* () { yield 1; yield half; yield 3; }(), one) ], '[112,11.5,2,259,5.5]');

const chars = (text, n) => {
  let s = 0, all = '';
  for (const c of text) { s += c.codePointAt(0) * n; all = c + all; }
  return [ s, all, all.length ];
};
check('characters', [ chars(data.text, one), chars(data.text, half), chars(data.text, huge) ], '[[128964,z😀éa,5],[64482,z😀éa,5],[1.1616044446884172e+21,z😀éa,5]]');

// maps and sets
const counted = (words, n) => {
  const map = new Map(), out = [];
  for (const w of words) map.set(w, (map.get(w) ?? 0) + n);
  let s = 0;
  for (const [ k, v ] of map) { s += v; out.push(k + v); }
  for (const v of map.values()) s += v;
  for (const k of map.keys()) out.push(k);
  for (const e of map.entries()) out.push(e.length);
  return [ s, out.join() ];
};
check('maps', [ counted(data.words, one), counted(data.words, half), counted(data.words, huge) ], '[[8,a2,b1,c1,a,b,c,2,2,2],[4,a1,b0.5,c0.5,a,b,c,2,2,2],[72057594037927930,a18014398509481982,b9007199254740991,c9007199254740991,a,b,c,2,2,2]]');

const deleting = n => {
  const set = new Set([ 1, 2, 3, 4 ]), seen = [];
  let s = 0;
  for (const x of set) {
    s += x * n;
    seen.push(x);
    if (x === 1) set.delete(2);
    if (x === 3) { set.add(9); set.delete(1); set.add(1); }
  }
  return [ s, seen ];
};
check('sets that change', [ deleting(three), deleting(half), deleting(huge) ], '[[54,[1,3,4,9,1]],[9,[1,3,4,9,1]],[162129586585337820,[1,3,4,9,1]]]');

// every kind of loop goes on where the fast version was left: what should be an index is none in one round of one loop
const table = [ 1, 20, 300, 4000, 50000, 600000 ];
const indexes = at => [ 0, 1, 2, 3, 4, 5 ].map(x => x === at ? x + half : x);
const each = (f, loops = 1) => [ -1, 0, 1, 3, 4 ].map(at => Array.from({ length: loops }, (_, n) => f(...Array.from({ length: loops }, (_, i) => indexes(i === n ? at : -1)))));

const inArrays = (x, y, z) => {
  const list = [ 7, 8, half, 10, 11 ];
  let i = 0, s = 0, t = 0;
  for (const v of list) { t++; s += (table[x[i++]] ?? -9) * v; }
  i = 0;
  for (const v of [ 7, 8, 9, 10, 11 ]) s += (table[y[i++]] ?? -9) + v;
  for (const v of z) { t++; s += table[v] ?? -9; }
  return s + t;
};
check('left in arrays', each(inArrays, 3), '[[1299015,1299015,1299015],[1298945,1299005,1299005],[1298783,1298986,1298986],[1258925,1295006,1295006],[748916,1249006,1249006]]');

const inEntries = (x, y, z) => {
  const list = [ 7, 8, half, 10, 11 ], seen = [];
  let s = 0;
  for (const [ i, v ] of list.entries()) s += (table[x[i]] ?? -9) * (v + i);
  for (const i of list.keys()) s += (table[y[i]] ?? -9) * i;
  for (const e of list.entries()) { s += (table[z[e[0]]] ?? -9) * e[1]; seen.push(e); }
  return s + seen.join('').length;
};
check('left in entries', each(inEntries, 3), '[[1605893,1605893,1605893],[1605823,1605893,1605823],[1605632,1605864,1605661],[1553776,1593866,1565803],[855758,1405857,1055794]]');

const inTexts = (x, text) => {
  let i = 0, s = '';
  for (const c of text) s += c + (table[x[i++]] ?? -9);
  return s;
};
check('left in texts', [ each(x => inTexts(x, data.text)), each(x => inTexts(x, 'plain')) ], '[[[a1é20😀300z4000],[a-9é20😀300z4000],[a1é-9😀300z4000],[a1é20😀300z-9],[a1é20😀300z4000]],[[p1l20a300i4000n50000],[p-9l20a300i4000n50000],[p1l-9a300i4000n50000],[p1l20a300i-9n50000],[p1l20a300i4000n-9]]]');

const inMaps = (x, y, z) => {
  const map = new Map(), set = new Set();
  for (let i = 0; i < 5; i++) { map.set('k'.repeat(i), i * 3); set.add(i * 2); }
  let i = 0, s = 0;
  for (const [ k, v ] of map) s = s * 2 + k.length + v * (table[x[i++]] ?? -9);
  i = 0;
  for (const v of set) { if (i === 1) set.delete(4); s = s * 2 + v * (table[y[i++]] ?? -9); }
  i = 0;
  for (const k of map.keys()) s = s * 2 + k.length * (table[z[i++]] ?? -9);
  return s;
};
check('left in maps and sets', each(inMaps, 3), '[[349380352,349380352,349380352],[349380352,349380352,349380352],[349024000,349372928,349380120],[312433408,348354048,349356298],[42125056,349380352,349180316]]');

const inTyped = (x, y, z) => {
  const a = new Int16Array(5).fill(3), b = new Float64Array(5).fill(half);
  let i = 0, s = 0;
  for (const v of a) s += (table[x[i++]] ?? -9) * v;
  i = 0;
  for (const v of b) s += (table[y[i++]] ?? -9) * v;
  for (const [ i, v ] of a.entries()) s += (table[z[i]] ?? -9) * (v + i);
  return s;
};
check('left in typed arrays', each(inTyped, 3), '[[565706.5,565706.5,565706.5],[565676.5,565701.5,565676.5],[565619.5,565692,565590.5],[553679.5,563702,541652.5],[415679.5,540702,215643.5]]');

const inInner = x => {
  let i = 0, s = '';
  for (const row of [ [ 1, 2 ], [ half ], [ 3, 4 ] ]) for (const v of row) for (const c of 'ab') s += c + (table[x[i++ >> 1]] ?? -9) * v;
  return s;
};
check('left in inner loops', each(inInner), '[[a1b1a40b40a150b150a12000b12000a200000b200000],[a-9b-9a40b40a150b150a12000b12000a200000b200000],[a1b1a-18b-18a150b150a12000b12000a200000b200000],[a1b1a40b40a150b150a-27b-27a200000b200000],[a1b1a40b40a150b150a12000b12000a-36b-36]]');

const inPatterns = (x, y) => {
  let s = 0;
  const [ a, b, , c = 4, ...rest ] = x;
  s += (table[a] ?? -9) + (table[b] ?? -9) * 2 + (table[c] ?? -9) * 3;
  for (const v of rest) s += table[v] ?? -9;
  for (const [ i, [ v ] ] of [ [ 1, [ 2 ] ], [ 0, [ half ] ] ]) s += (table[y[i]] ?? -9) * v;
  return s * 10 + rest.length;
};
check('left in patterns', each(inPatterns, 2), '[[6620817,6620817],[6620717,6620767],[6620237,6620237],[6500547,6620817],[6120727,6620817]]');

// what has to be closed
let closed = 0;
const numbers = function* (n) { try { for (let i = 1; i < 6; i++) yield i * n; } finally { closed++; } };
const taken = (n, most) => {
  let s = 0;
  for (const x of numbers(n)) { s += x; if (s > most) break; }
  return s;
};
check('generators', [ taken(three, 1e9), taken(three, 10), taken(half, 1e9), taken(half, 2), taken(huge, 1), closed ], '[45,18,7.5,3,9007199254740991,5]');
const own = (n, end) => ({ [Symbol.iterator]() { let i = 0; return { next: () => ({ done: i === end, value: i++ * n }), return() { closed += 10; return {}; } }; } });
const ownSum = (n, end, most) => {
  let s = 0;
  for (const x of own(n, end)) { s += x; if (s > most) return s; }
  return s;
};
check('own iterators', [ ownSum(three, 4, 1e9), ownSum(half, 4, 1e9), ownSum(half, 9, 1), ownSum(huge, 5, 1e300), closed ], '[18,3,1.5,90071992547409900,15]');
const inOwn = (x, y) => {
  let i = 0, s = 0;
  for (const v of own(half, 5)) { s += (table[x[i++]] ?? -9) * v; if (i === 4) break; }
  for (const v of numbers(half)) { s += (table[y[--i]] ?? -9) * v; if (i === 0) break; }
  return s;
};
check('left in own iterators', [ each(inOwn, 2), closed ], '[[[8642,8642],[8642,8622],[8627.5,8598.5],[2628.5,6637.5],[8642,8642]],125]');

// typed arrays
const bytes = (n, m) => {
  const a = new Int32Array(6), b = new Float64Array(6);
  for (let i = 0; i < 6; i++) { a[i] = i * n; b[i] = i * m; }
  let s = 0, t = 0;
  for (const x of a) s += x;
  for (const x of b) s += x;
  for (const [ i, x ] of a.entries()) t += i * x;
  for (const [ i, x ] of b.entries()) t += i * x;
  return [ s, t ];
};
check('typed arrays', [ bytes(three, three), bytes(three, half), bytes(1e9, huge), bytes(0, NaN) ], '[[90,330],[52.5,192.5],[135107990936213000,495395962471146940],[NaN,NaN]]');

const none = () => {
  let s = 0;
  for (const x of new Uint8Array(zero)) s += x;
  for (const x of []) s += x;
  for (const x of new Map().keys()) s += x;
  return s;
};
check('nothing to go over', none(), '0');

const sizes = n => {
  const buffer = new ArrayBuffer(4, { maxByteLength: 16 }), a = new Uint8Array(buffer), seen = [];
  a.fill(n);
  let s = 0;
  for (const x of a) {
    s += x;
    seen.push(x);
    if (seen.length === 2) { buffer.resize(8); a[7] = 9; }
    if (seen.length === 6) buffer.resize(7);
  }
  return [ s, seen ];
};
check('as long as its buffer', sizes(three), '[12,[3,3,3,3,0,0,0]]');

const gone = n => {
  const buffer = new ArrayBuffer(8), a = new Uint8Array(buffer).fill(n);
  let s = 0;
  try { for (const x of a) { s += x; if (s === 6) structuredClone(buffer, { transfer: [ buffer ] }); } } catch (e) { return e.constructor === TypeError && s; }
  return s;
};
check('without its buffer', gone(three), '6');

// arguments
const given = function () {
  let s = 0;
  for (const x of arguments) s += x;
  for (const x of arguments) s += x * 2;
  return s;
};
check('arguments', [ given(one, three), given(one, half, three), given(huge, huge, one), given() ], '[12,13.5,54043195528445950,0]');

// patterns
const pairs = (n, m) => {
  let a = n, b = m, s = 0;
  for (let i = 0; i < 5; i++) { [ a, b ] = [ b, a + b ]; s += a; }
  return [ a, b, s ];
};
check('swapped', [ pairs(one, one), pairs(one, half), pairs(huge, one) ], '[[8,13,19],[5.5,9,13],[27021597764222976,45035996273704960,63050394783186940]]');

const halves = list => {
  const [ a, b = 10, ...rest ] = list;
  let s = a + b;
  for (const x of rest) s += x;
  const [ c, , d = 5 ] = rest;
  return [ s, rest.length, c, d ];
};
check('patterns', [ halves(data.small), halves(data.mixed), halves(data.large), halves([ one ]), halves([ one, undefined, half ]), halves(new Set([ 1, 2, 3 ])), halves('12345') ], '[[10,2,3,5],[6.75,4,2.5,-3],[18014398509480012,2,9007199254740000,5],[11,0,undefined,5],[11.5,1,0.5,5],[6,1,3,5],[12345,3,3,5]]');

const deep = n => {
  const points = [ [ [ 1, n ], 2 ], [ [ 3, 4 ], n ], [ [ n, n ], n ] ];
  let s = 0;
  for (const [ [ x, y ], z ] of points) s += x * y + z;
  for (const [ i, [ , z ] ] of points.entries()) s += i * z;
  return s;
};
check('patterns in patterns', [ deep(three), deep(half), deep(65536) ], '[41,17.25,4295360526]');

const objects = n => {
  const list = [ { x: 1, y: n }, { x: n, y: 2 }, { y: n } ];
  let s = 0;
  for (const { x = 7, y } of list) s += x * y;
  for (const o of list) o.y += n;
  for (const o of list) s += o.y;
  return s;
};
check('objects', [ objects(three), objects(half), objects(huge) ], '[47,9.5,135107988821114860]');

const next = n => {
  let calls = 0;
  const [ a, b, c = 3 ] = { [Symbol.iterator]: () => ({ next: () => ({ done: calls === 2, value: ++calls * n }), return: () => { calls += 10; return {}; } }) };
  const [ d ] = { [Symbol.iterator]: () => ({ next: () => ({ done: false, value: ++calls * n }), return: () => { calls += 100; return {}; } }) };
  return [ a + b, c, d, calls ];
};
check('patterns that close', [ next(one), next(half) ], '[[3,3,4,104],[1.5,3,2,104]]');

// what these go over is only known as long as the guess holds that o.text is a text
const guessed = JSON.parse('{ "text": "abcde" }'), [ yes, no ] = JSON.parse('[ true, false ]'), five = {
  map: new Map([ [ 'k', 1 ], [ 'l', 2 ], [ 'm', 3 ], [ 'n', 4 ], [ 'o', 5 ] ]), set: new Set([ 1, 'b', 3, 4, 5 ]), bytes: new Uint8Array([ 6, 7, 8, 9, 10 ]), list: [ 'v', 'w', 'x', 'y', 'z' ], numbers: [ 1, 2, 3, 4, 5 ]
};
const inMap = (on, x, y, z) => {
  const { text } = guessed, from = on ? five.map : text, seen = [];
  let i = 0;
  for (const [ k, v = '' ] of from) seen.push({ e: k + v, c: text.charCodeAt(i), t: table[x[i++]] ?? -9 });
  if (typeof from === 'string') return seen;
  i = 0;
  for (const e of from.values()) seen.push({ e, c: text.charCodeAt(i), t: table[y[i++]] ?? -9 });
  i = 0;
  for (const [ k, v ] of from.entries()) seen.push({ e: k + v, c: text.charCodeAt(i), t: table[z[i++]] ?? -9 });
  return seen;
};
const inBytes = (on, x, y, z) => {
  const { text } = guessed, from = on ? five.bytes : text, seen = [];
  let i = 0;
  for (const e of from) seen.push({ e, c: text.charCodeAt(i), t: table[x[i++]] ?? -9 });
  if (typeof from === 'string') return seen;
  i = 0;
  for (const e of from.keys()) seen.push({ e, c: text.charCodeAt(i), t: table[y[i++]] ?? -9 });
  i = 0;
  for (const [ k, v ] of from.entries()) seen.push({ e: k + v * 10, c: text.charCodeAt(i), t: table[z[i++]] ?? -9 });
  return seen;
};
const inList = (on, x, y, z) => {
  const { text } = guessed, from = on ? five.list : text, seen = [];
  let i = 0;
  for (const e of from) seen.push({ e, c: text.charCodeAt(i), t: table[x[i++]] ?? -9 });
  if (typeof from === 'string') return seen;
  i = 0;
  for (const e of from.keys()) seen.push({ e, c: text.charCodeAt(i), t: table[y[i++]] ?? -9 });
  i = 0;
  for (const e of from.entries()) seen.push({ e, c: text.charCodeAt(i), t: table[z[i++]] ?? -9 });
  return seen;
};
const inAny = thing => (on, x, y, z) => {
  const { text } = guessed, from = on ? thing : text, seen = [];
  let i = 0;
  for (const e of from) seen.push({ e, c: text.charCodeAt(i), t: table[x[i++]] ?? -9 });
  if (typeof from === 'string') return seen;
  i = 0;
  for (const e of from.values()) seen.push({ e, c: text.charCodeAt(i), t: table[y[i++]] ?? -9 });
  i = 0;
  for (const e of from.entries()) seen.push({ e, c: text.charCodeAt(i), t: table[z[i++]] ?? -9 });
  return seen;
};
// only the round that leaves finds nothing in the table
const leaving = (name, f, want) => {
  const words = want.split(' '), show = list => list.map(({ e, c, t }) => `${e}:${c}:${t}`).join(' ');
  check(name + ', a text', show(f(no, ...[ -1, -1, -1 ].map(indexes))), 'a:97:1 b:98:20 c:99:300 d:100:4000 e:101:50000');
  for (let n = -1; n < 15; n++) check(`${name}, left in round ${n}`, show(f(yes, ...[ n, n - 5, n - 10 ].map(indexes))), show(words.map((e, i) => ({ e, c: 97 + i % 5, t: i === n ? -9 : table[i % 5] }))));
};
leaving('a map', inMap, 'k1 l2 m3 n4 o5 1 2 3 4 5 k1 l2 m3 n4 o5');
leaving('bytes', inBytes, '6 7 8 9 10 0 1 2 3 4 60 71 82 93 104');
leaving('a list', inList, 'v w x y z 0 1 2 3 4 0,v 1,w 2,x 3,y 4,z');
leaving('any map', inAny(five.map), 'k,1 l,2 m,3 n,4 o,5 1 2 3 4 5 k,1 l,2 m,3 n,4 o,5');
leaving('any set', inAny(five.set), '1 b 3 4 5 1 b 3 4 5 1,1 b,b 3,3 4,4 5,5');
leaving('any bytes', inAny(five.bytes), '6 7 8 9 10 6 7 8 9 10 0,6 1,7 2,8 3,9 4,10');
leaving('any list', inAny(five.list), 'v w x y z v w x y z 0,v 1,w 2,x 3,y 4,z');
leaving('any numbers', inAny(five.numbers), '1 2 3 4 5 1 2 3 4 5 0,1 1,2 2,3 3,4 4,5');
