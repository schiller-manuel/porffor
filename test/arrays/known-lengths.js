// typed arrays are read without a look at their length where all there are have the element: shorter ones that come later or by other ways

const show = x => Object.is(x, -0) ? '-0' : typeof x === 'string' ? `'${x}'` : String(x);
const check = (name, got, want) => {
  const text = Array.isArray(got) ? Array.from(got, show).join() : show(got);
  if (text !== want) throw new Error(`${name}: got ${text}, want ${want}`);
};
const thrown = f => { try { return f(); } catch (e) { return e.name; } };
const P = JSON.parse('{"n":[0,1,2,3,4,7,8,9,16],"x":[0,1,5,7,8,255,256,300,-1,0.5],"yes":true,"no":false,"list":[5,6,7]}');
const each = f => { const r = []; for (let i = 0; i < P.n.length; i++) r.push(f(P.n[i] | 0)); return r; };
const every = f => { const r = []; for (let i = 0; i < P.x.length; i++) r.push(f(P.x[i])); return r; };
const fill = t => { for (let i = 0; i < t.length; i++) t[i] = i * 7 + 1; };
const bytes = n => { const t = new Uint8Array(n); fill(t); return t; };
// each always gives the same length
const four = () => { const t = new Uint8Array(4); fill(t); return t; };
const six = () => { const t = new Uint8Array(6); fill(t); return t; };
const eight = () => { const t = new Uint8Array(8); fill(t); return t; };
const sixteen = () => { const t = new Uint8Array(16); fill(t); return t; };

const tables = () => {
  const p = new Uint8Array(512);
  fill(p);
  const q = new Float64Array(p).map(v => v / 2);
  return (x, y) => q[(x & 255) + p[y & 255]] + p[(x & 255) + p[y & 255]];
};
const table = tables();
check('tables', every(x => table(x, x + 3)), '232.5,316.5,268.5,52.5,136.5,148.5,232.5,88.5,148.5,232.5');
const edges = () => { const t = eight(); return [ k => t[k], k => t[k & 7], k => t[k & 15], k => t[k % 8], k => t[(k & 7) + 1], k => t[-(k & 7)], k => t[(k & 7) / 2], k => t[(k & 7) - 1] ]; };
const [ any, inside, twice, rest, one, minus, half, before ] = edges();
check('any index', every(any), '1,8,36,50,undefined,undefined,undefined,undefined,undefined,undefined');
check('masked', every(inside), '1,8,36,50,1,50,1,29,50,1');
check('masked too wide', every(twice), '1,8,36,50,undefined,undefined,1,undefined,undefined,1');
check('remainder', every(rest), '1,8,36,50,1,50,1,29,undefined,undefined');
check('one more', every(one), '8,15,43,undefined,8,undefined,8,36,undefined,8');
check('minus', every(minus), '1,undefined,undefined,undefined,1,undefined,1,undefined,undefined,1');
check('halves', every(half), '1,undefined,undefined,undefined,1,undefined,1,15,undefined,1');
check('one less', every(before), 'undefined,1,29,43,undefined,43,undefined,22,43,undefined');

const third = t => t[3];
check('parameter', each(n => third(bytes(n))), 'undefined,undefined,undefined,undefined,22,22,22,22,22');
check('constant lengths', [ third(four()), third(eight()), third(bytes(3)) ], '22,22,undefined');
const longer = t => t[3] + t.length;
check('at least four', [ longer(four()), longer(eight()) ], '26,30');
const either = (yes, k) => { let t = eight(); if (yes) t = four(); return t[k & 7]; };
check('either', [ either(P.yes, 3), either(P.yes, 4), either(P.no, 4) ], '22,undefined,29');
const maybe = (yes, k) => { let t = null; if (yes) t = eight(); return t[k & 7]; };
check('or null', [ maybe(P.yes, 3), thrown(() => maybe(P.no, 3)) ], "22,'TypeError'");
const chained = (yes, k) => { let t; if (yes) t = eight(); return t?.[k & 7]; };
check('or undefined', [ chained(P.yes, 3), chained(P.no, 3) ], '22,undefined');
const mixed = (yes, k) => { let t = [ 5, 6 ]; if (yes) t = eight(); return t[k & 7]; };
check('or an array', [ mixed(P.yes, 3), mixed(P.no, 1), mixed(P.no, 3) ], '22,6,undefined');
const text = (yes, k) => { let t = 'abc'; if (yes) t = eight(); return t[k & 7]; };
check('or a string', [ text(P.yes, 3), text(P.no, 1), text(P.no, 3) ], "22,'b',undefined");
const kinds = (yes, k) => { let t = new Float32Array(6); if (yes) t = eight(); t[k & 7] = 2.5; return t[k & 7]; };
check('of two kinds', [ kinds(P.yes, 7), kinds(P.no, 5), kinds(P.no, 7) ], '2,2.5,undefined');

const shorter = (t, k) => { let s = 0; for (let i = 0; i < k; i++) { s = s * 3 + (t[5] ?? 9); t = new Uint8Array(t.length - 1); t[5] = 4; } return s; };
check('shorter each time', [ shorter(eight(), P.n[2]), shorter(eight(), P.n[4]) ], '112,1029');
const parts = t => t.length < 2 ? t[0] + (t[1] ?? 100) : parts(t.subarray(0, t.length >> 1)) + parts(t.slice(t.length >> 1)) + (t[3] ?? 1000);
check('by halves', [ parts(eight()), parts(bytes(2)), parts(bytes(5)) ], '5098,1209,3597');
const down = (n, k) => { const t = bytes(n); return k ? down(n - 1, k - 1) * 2 + (t[4] ?? 1) : t[4] ?? 1; };
check('shorter each call', [ down(9, P.n[3]), down(9, P.n[7]) ], '435,1891');

check('new from a number', [ 3.9, 0, -0, NaN, undefined, null, true, '5', '', -0.5 ].map(x => new Uint8Array(x).length), '3,0,0,0,0,0,1,5,0,0');
check('no length', [ thrown(() => new Uint8Array(-1)), thrown(() => new Uint8Array(P.x[8])), thrown(() => new Uint8Array(Symbol())) ], "'RangeError','RangeError','TypeError'");
const range = (yes, k) => new Uint8Array(yes ? 5 : 3)[k & 3];
check('of a number that varies', [ range(P.yes, 3), range(P.no, 3), range(P.no, 2) ], '0,undefined,0');
const broken = (yes, k) => new Uint8Array(yes ? 5.5 : 3.5)[k & 3];
check('of a fraction', [ broken(P.yes, 3), broken(P.no, 3), broken(P.no, 2) ], '0,undefined,0');
const list = (k, n) => { const l = [ n, 6, 7, 8 ]; return new Uint8Array(l)[k & 3]; };
check('from a list', [ list(P.n[3], 1), list(P.n[0], 300) ], '8,44');
const cut = (k, n) => { const l = [ n, 6, 7, 8 ]; if (k > 2) l.length = 2; return new Uint8Array(l)[k & 3]; };
check('from a list that was cut', [ cut(P.n[2], 1), cut(P.n[3], 1) ], '7,undefined');
const popped = (k, n) => { const l = [ n, 6, 7, 8 ]; l.pop(); return new Uint8Array(l)[k & 3]; };
check('from a list without its last', [ popped(P.n[2], 1), popped(P.n[3], 1) ], '7,undefined');
const between = (k, n) => { const l = [ n, 6, 7, 8 ], make = () => new Uint8Array(l)[k & 3], first = make(); if (n > 2) l.pop(); return [ first, make() ].map(show).join(' '); };
check('from a list that gets shorter between', [ between(P.n[3], 1), between(P.n[3], 3), between(P.n[1], 4) ], "'8 8','8 undefined','6 6'");
const later = (k, n) => { const l = [ n, 6 ]; for (let i = 0; i < k; i++) l.push(i); return new Uint8Array(l)[k & 3]; };
check('from a list that grew', [ later(P.n[1], 1), later(P.n[2], 1), later(P.n[3], 1) ], '6,0,1');
check('from what is given', [ new Uint8Array(P.list)[2], new Uint8Array(P.list)[3], new Uint8Array(new Set(P.list))[2] ], '7,undefined,7');
const converted = (k, n) => new Int16Array([ n, '6', { valueOf: () => n + 7 } ])[k & 3];
check('from a list with objects', [ converted(P.n[2], 1), converted(P.n[1], 1), converted(P.n[3], 1) ], '8,6,undefined');
const emptied = (k, n) => { const l = [ { valueOf() { l.length = 1; return n; } }, 6, 7, 8 ]; return new Int16Array(l)[k & 3] !== undefined; };
check('from a list that is cut meanwhile', [ emptied(P.n[3], 1), emptied(P.n[0], 5) ], 'true,true');
const copied = (n, k) => new Float64Array(bytes(n))[k & 7];
check('from another', [ copied(8, P.n[5]), copied(8, P.n[0]), copied(6, P.n[5]) ], '50,1,undefined');
check('of and from', [ Uint8Array.of(1, 2)[1], Uint8Array.of(1, 2)[2], Uint8Array.from([ 1, 2 ])[2], Uint8Array.from({ length: 3 })[2], Uint8Array.from({ length: 3 })[3], Uint8Array.from(5)[0] ], '2,undefined,undefined,0,undefined,undefined');
check('spread', [ new Uint8Array(...[ 4 ])[3], new Uint8Array(...[])[0], new Uint8Array(...P.list.slice(0, 1))[5] ], '0,undefined,undefined');

const part = (a, b, k) => sixteen().subarray(a, b)[k];
check('part', [ part(4, 8, 3), part(4, 8, 4), part(4, undefined, 11), part(4, undefined, 12), part(-4, undefined, 3), part(-4, undefined, 4), part(8, 4, 0), part(12, 99, 3), part(12, 99, 4), part(0, -1, 14), part(0, -1, 15) ],
  '50,undefined,106,undefined,106,undefined,undefined,106,undefined,99,undefined');
const middle = (a, k) => { const t = sixteen(), s = t.subarray(a & 7, 12); return s[k & 15]; }, near = (a, k) => { const t = sixteen(), s = t.subarray(a & 7, 12); return s[k & 7]; };
check('part from where varies', [ middle(P.n[0], 11), middle(P.n[0], 12), middle(P.n[5], 4), middle(P.n[5], 5) ], '78,undefined,78,undefined');
const tail = (a, k) => sixteen().slice(a & 7)[k];
check('near its start', [ near(P.n[0], 7), near(P.n[5], 4), near(P.n[5], 5), near(P.n[4], 7) ], '50,78,undefined,78');
check('from there on', [ tail(P.n[5], 8), tail(P.n[5], 9), tail(P.n[0], 15), tail(P.n[0], 16) ], '106,undefined,106,undefined');
const all = k => [ six().subarray()[k & 7], six().slice()[k & 7], six().map(x => x + 1)[k & 7], six().toReversed()[k & 7], six().toSorted()[k & 7], six().with(0, 9)[k & 7], six().fill(3)[k & 7], six().reverse()[k & 7], six().sort()[k & 7] ];
check('others inside', all(P.n[3]), '22,22,23,15,22,22,3,15,22');
check('others outside', all(P.n[5]), 'undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined');
class Few extends Int32Array { static get [Symbol.species]() { return Fewer; } }
class Fewer extends Int32Array { constructor(...given) { super(given.length > 1 ? 2 : given[0]); } }
const kept = k => { const t = new Few(8); for (let i = 0; i < 8; i++) t[i] = i; return [ t.subarray(1)[k & 7], t.subarray(1).length, t.slice(1)[k & 7], t.map(x => x + 1)[k & 7] ]; };
check('of another class', [ ...kept(P.n[3]), ...kept(P.n[5]) ], 'undefined,2,4,4,undefined,2,undefined,8');
const some = k => eight().filter(x => x > 20)[k & 7];
check('filtered', [ some(P.n[4]), some(P.n[5]) ], '50,undefined');

const write = (k, v) => { const t = four(); t[k] = v; t[k & 3] += v; t[(k & 3) + 1]++; return [ t.length, t[0], t[1], t[2], t[3], t[4] ].map(show).join(' '); };
check('stores', [ write(P.n[0], 9), write(P.n[3], 9), write(P.n[4], 9), write(P.x[8], 9), write(P.x[9], 9) ], "'4 18 9 15 22 undefined','4 1 8 15 18 undefined','4 10 9 15 22 undefined','4 1 8 15 31 undefined','4 10 9 15 22 undefined'");

class Block {
  constructor(size) { this.bytes = new Uint8Array(size); this.words = new Int32Array(size >> 2); this.at = 0; }
  add(x) { this.bytes[this.at & 63] = x; this.at++; return this.bytes[63] ?? -1; }
  word(k) { return this.words[k & 15] ?? -1; }
}
const blocks = [ new Block(64), new Block(128), new Block(64) ];
check('fields', blocks.map(b => { for (let i = 0; i < 64; i++) b.add(i); return b.bytes[63] + b.word(P.n[8]); }), '63,63,63');
const small = new Block(P.n[8]);
check('a shorter field', [ small.add(5), small.word(P.n[3]), small.word(P.n[4]), small.bytes[0] ], '-1,0,-1,5');

const rows = [ four(), eight(), six() ];
check('in a list', [ 0, 1, 2 ].map(i => rows[i][5]), 'undefined,36,36');
const byName = new Map([ [ 'a', four() ], [ 'b', eight() ] ]);
check('in a map', [ byName.get('a')[5], byName.get('b')[5], byName.get('a')[3] ], 'undefined,36,22');
const box = JSON.parse('{"a":1}');
box[Object.keys(box)[0]] = bytes(3);
const given = (yes, k) => { let t = eight(); if (yes) t = box[Object.keys(box)[0]]; return t[k & 7]; };
check('from general code', [ given(P.no, 5), given(P.yes, 5), given(P.yes, 2) ], '36,undefined,15');
const made = function* () { yield eight(); yield bytes(3); };
check('from a generator', [ ...made() ].map(t => t[4]), '29,undefined');
const [ a, b, c ] = bytes(2);
check('taken apart', [ a, b, c ], '1,8,undefined');

const schedule = n => { const w = new Uint32Array(64); let s = 0; for (let i = 0; i < 16; i++) w[i] = i * n; for (let i = 16; i < 64; i++) w[i] = w[i - 15] + w[i - 2] ^ w[i - 16] + w[i - 7]; for (let i = 0; i < 64; i++) s = s * 3 + w[i] | 0; return s; };
check('loops within', [ schedule(P.n[3] | 0), schedule(P.n[8] | 0) ], '-769020894,-2021536608');
const beyond = n => { const w = new Uint32Array(64); let s = 0; for (let i = 0; i <= 64; i++) { w[i] = i * n; s += w[i]; } return s; };
check('a loop one too long', [ beyond(P.n[3] | 0) ], 'NaN');
const over = (n, k) => { const w = new Uint8Array(64); let s = 0; for (let i = 0; i < n; i++) for (let j = i; j <= i + k; j++) { if (j > 64) break; s = s * 2 + (w[j] ?? 5) | 0; } return s; };
check('loops up to one too far', [ over(P.n[8] | 0, P.n[8] | 0), over(65, P.n[2] | 0), over(66, P.n[1] | 0) ], '0,55,15');
const gone = (yes, k) => { let t = null, s = 0; if (yes) t = eight(); for (let i = 0; i < k; i++) s = s * 3 + t[i & 7] | 0; return s; };
check('or null in a loop', [ gone(P.yes, P.n[7] | 0), thrown(() => gone(P.no, P.n[7] | 0)) ], "44197,'TypeError'");
const under = n => { const w = new Uint32Array(64); let s = 0; for (let i = 15; i < 64; i++) s += w[i - 16] ?? n; return s; };
check('a loop that starts one too low', [ under(P.n[3] | 0) ], '3');
const swap = k => { let x = eight(), y = sixteen(), s = 0; for (let i = 0; i < k; i++) { [ x, y ] = [ y, x ]; s = s * 2 + (x[9] ?? 1); } return s; };
check('swapped', [ swap(P.n[1]), swap(P.n[2]), swap(P.n[3]) ], '64,129,322');
const long = t => t.length > 3 ? t.length < 100 ? 'long' : 'longer' : 'short';
check('asked for its length', [ long(four()), long(bytes(100)), long(bytes(5)) ], "'long','longer','long'");
const overFour = t => t.length > 4;
check('asked whether it is longer than the shortest', [ overFour(four()), overFour(eight()) ], 'false,true');
const longOrNot = t => t.length > 3;
check('asked for its length, short ones too', [ longOrNot(four()), longOrNot(bytes(3)) ], 'true,false');

const live = new ArrayBuffer(8, { maxByteLength: 16 });
const follows = new Uint8Array(live), fixed = new Uint8Array(live, 0, 8);
for (let i = 0; i < 8; i++) follows[i] = i + 1;
const of = (yes, k) => { let t = eight(); if (yes) t = follows; return t[k & 7]; }, own = (yes, k) => { let t = eight(); if (yes) t = fixed; return t[k & 7]; };
check('of a buffer that shrinks', [ of(P.yes, 7), own(P.yes, 7), (live.resize(4), of(P.yes, 7)), own(P.yes, 1), of(P.yes, 3), (live.resize(8), of(P.yes, 7)), own(P.yes, 3) ], '8,8,undefined,undefined,4,0,4');
class Longer extends Uint8Array { constructor(n) { super(n - 1); } }
const extended = (yes, k) => { let t = eight(); if (yes) t = new Longer(8); return t[k & 7]; };
check('of a class', [ extended(P.yes, 6), extended(P.yes, 7), extended(P.no, 7), new Longer(8).length ], '0,undefined,50,7');
