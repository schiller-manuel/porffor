// small functions get versions for the integers a fast version of their caller has
const show = x => Object.is(x, -0) ? '-0' : typeof x === 'string' ? JSON.stringify(x) : Array.isArray(x) ? `[${x.map(show)}]` : String(x);
const check = (name, got, want) => { got = show(got); if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`); };
const P = JSON.parse('{"few":[3,7,1,12,5],"signed":[-2147483648,2147483647,-1,0,5],"unsigned":[4294967295,2147483648,0,3],"large":[9007199254740991,-9007199254740991,4503599627370497,1],"tens":[10,20,30,40,50],"mixed":[1,2.5,3],"n":6}');
// lists of integers, all of theirs are known to be some
const ints = list => { const to = []; for (let i = 0; i < list.length; i++) to[i] = list[i] | 0; return to; };
const words = list => { const to = []; for (let i = 0; i < list.length; i++) to[i] = list[i] >>> 0; return to; };

const rotl = (x, n) => (x << n) | (x >>> (32 - n));
const sum = (a, b) => (a + b) >>> 0;
const sum5 = (a, b, c, d, e) => (a + b + c + d + e) >>> 0;
const choose = (x, y, z) => (x & y) ^ (~x & z);
const mix = (words, rounds) => {
  let a = 1732584193, b = 4023233417, c = 2562383102, d = 271733878, e = 3285377520;
  const w = [];
  for (let i = 0; i < words.length; i++) w[i] = words[i];
  for (let i = w.length; i < rounds; i++) w[i] = rotl(w[i - 3] ^ w[i - 2], 1);
  for (let i = 0; i < rounds; i++) {
    const t = sum5(rotl(a, 5), choose(b, c, d), e, w[i], 1518500249);
    e = d; d = c; c = rotl(b, 30); b = a; a = t;
  }
  return [ a, b, c, d, e, sum(a, e) ];
};
check('few words', mix(P.few, 80), '[4292592354,2014021474,-750088859,1216075996,-329122845,3963469509]');
check('unsigned words', mix(P.unsigned, 80), '[1928945646,2842278766,1582575529,825752120,-585530482,1343415164]');
check('words with a fraction', mix(P.mixed, 40), '[1167736782,1088201649,-1273322282,2097758108,575753097,1743489879]');
check('without a value', [ rotl(undefined, 3), sum(undefined, 1), sum5(1, 2, 3, 4), choose(NaN, 1, 2) ], '[0,0,0,2]');

const add = (a, b) => a + b, mul = (a, b) => a * b, neg = a => -a, less = (a, b) => a - b;
const adds = list => { const all = []; for (let i = 0; i < list.length; i++) for (let j = i; j < list.length; j++) all.push(add(list[i], list[j])); return all; };
const muls = list => { const all = []; for (let i = 0; i < list.length; i++) for (let j = i; j < list.length; j++) all.push(mul(list[i], list[j])); return all; };
const negs = list => { const all = []; for (let i = 0; i < list.length; i++) all.push(neg(list[i]), less(list[i], list[0]), 1 / neg(list[i])); return all; };
check('sums of signed', adds(ints(P.signed)), '[-4294967296,-1,-2147483649,-2147483648,-2147483643,4294967294,2147483646,2147483647,2147483652,-2,-1,4,0,5,10]');
check('sums of unsigned', adds(words(P.unsigned)), '[8589934590,6442450943,4294967295,4294967298,4294967296,2147483648,2147483651,0,3,6]');
check('products of signed', muls(ints(P.signed)), '[4611686018427388000,-4611686016279904000,2147483648,-0,-10737418240,4611686014132420600,-2147483647,0,10737418235,1,-0,-5,0,0,25]');
check('products of unsigned', muls(words(P.unsigned)), '[18446744065119617000,9223372034707292000,0,12884901885,4611686018427388000,0,6442450944,0,0,9]');
check('negative signed', negs(ints(P.signed)), '[2147483648,0,4.656612873077393e-10,-2147483647,4294967295,-4.656612875245797e-10,1,2147483647,1,-0,2147483648,-Infinity,-5,2147483653,-0.2]');
check('negative unsigned', negs(words(P.unsigned)), '[-4294967295,0,-2.3283064370807974e-10,-2147483648,-2147483647,-4.656612873077393e-10,-0,-4294967295,-Infinity,-3,-4294967292,-0.3333333333333333]');
// larger ones, and others
const large = (list, k) => { const all = []; for (let i = 1; i < list.length; i++) { const x = list[i - 1] * k + list[i], y = list[i] * k; all.push(add(x, y), add(-x, y), mul(x, y), neg(x), neg(y - y), less(y, x)); } return all; };
check('large', large(words(P.unsigned), 2097152), '[13510801027497984,-4503601772756992,4.0564828869265165e+31,-9007201400127488,-0,-4503601772756992,4503599627370496,-4503599627370496,0,-4503599627370496,-0,-4503599627370496,6291459,6291453,18874368,-3,-0,6291453]');
check('larger', large(words(P.unsigned), 4194304), '[27021599907512320,-9007201398030336,1.6225929613424755e+32,-18014400652771330,-0,-9007201398030336,9007199254740992,-9007199254740992,0,-9007199254740992,-0,-9007199254740992,12582915,12582909,37748736,-3,-0,12582909]');
const others = list => list.flatMap(x => [ add(x, x), mul(x, 2), neg(x), less(1, x) ]);
check('others', [ others(P.large), others(P.mixed) ], '[[18014398509481982,18014398509481982,-9007199254740991,-9007199254740990,-18014398509481982,-18014398509481982,9007199254740991,9007199254740992,9007199254740994,9007199254740994,-4503599627370497,-4503599627370496,2,2,-1,0],[2,2,-1,0,5,5,-2.5,-1.5,6,6,-3,-2]]');
check('sums of nothing', [ add(undefined, 1), mul(undefined, 1), neg(undefined), add('a', 1), less('7', 2) ], '[NaN,NaN,NaN,"a1",5]');

// they call themselves and each other
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const even = n => n === 0 ? true : odd(n - 1), odd = n => n === 0 ? false : even(n - 1);
const power = (x, n) => n <= 0 ? 1 : n % 2 ? x * power(x, n - 1) : power(x * x, n / 2);
const general = list => list.map((x, i) => [ gcd(x, 2), even(x & 7), power(x, i) ]);
const recursive = list => { const all = []; for (let i = 1; i < list.length; i++) all.push(gcd(list[i - 1], list[i]), even(list[i] & 7), power(list[i], i)); return all; };
check('recursive few', recursive(ints(P.few)), '[1,false,7,1,false,1,1,true,1728,1,false,625]');
check('recursive signed', recursive(ints(P.signed)), '[-1,false,2147483647,-1,false,1,-1,true,0,5,false,625]');
check('recursive mixed', general(P.mixed), '[[1,false,1],[0.5,true,2.5],[1,false,9]]');
check('recursive others', [ gcd(undefined, 0), gcd(2.5, 0.5), power(0.5, 3), power(undefined, 1) ], '[undefined,0.5,0.125,NaN]');

// what they do with them
const at = (list, i) => list[i], or = (x, y) => x > 5 ? x : y, some = x => { if (x > 5) return x; };
const text = x => 'n' + x, half = x => x / 2, next = (x, y = x + 1) => y * 2, count = function (x) { return arguments.length + x; };
const wide = x => { if (x > 11) throw new RangeError('wide ' + x); x++; return x; };
const inside = x => { const f = y => x + y; x += 1; return f(1); };
const uses = list => {
  const all = [];
  for (let i = 0; i < list.length; i++) {
    const x = list[i];
    all.push(at(list, x), or(x, i), some(x), text(x), half(x), next(x), next(x, i), count(x), count(x, i), inside(x), rotl(x), rotl(x, i, 5));
  }
  return all;
};
check('uses of few', uses(ints(P.few)), '[12,0,undefined,"n3",1.5,8,0,4,5,5,3,3,undefined,7,7,"n7",3.5,16,2,8,9,9,7,14,7,2,undefined,"n1",0.5,4,4,2,3,3,1,4,undefined,12,12,"n12",6,26,6,13,14,14,12,96,undefined,4,undefined,"n5",2.5,12,8,6,7,7,5,80]');
check('uses of mixed', P.mixed.map((x, i) => [ at(P.few, x), or(x, i), some(x), text(x), half(x), next(x), next(x, i), count(x), count(x, i), inside(x) ]), '[[7,0,undefined,"n1",0.5,4,0,2,3,3],[undefined,1,undefined,"n2.5",1.25,7,2,3.5,4.5,4.5],[12,2,undefined,"n3",1.5,8,4,4,5,5]]');
const throws = list => { let i = 0, s = 0; try { for (; i < list.length; i++) s += wide(list[i]); } catch (e) { return `${e.name} ${e.message} at ${i} after ${s}`; } return s; };
const rows = list => { let s = 0; for (let i = 0; i < list.length; i++) s += wide(list[i]); return s; };
const caught = f => { try { return f(); } catch (e) { return e.message; } };
check('throws', [ throws(ints(P.few)), caught(() => rows(ints(P.few))), caught(() => rows(ints(P.tens))), rows(ints(P.mixed)), P.mixed.map(wide) ], '["RangeError wide 12 at 3 after 14","wide 12","wide 20",9,[2,3.5,4]]');

class Box { constructor(k) { this.k = k; this.all = 0; } step(x) { this.all += x * this.k; return this.all; } size(x, y) { return x * y; } }
class Round extends Box { size(x, y) { return x * y * 0.75; } }
const steps = (boxes, list) => {
  const all = [];
  for (let i = 0; i < list.length; i++) { const b = boxes[i % boxes.length], x = list[i]; all.push(b.step(x), b.size(x, i), b.size(i, x)); }
  return all;
};
check('methods', [ steps([ new Box(2), new Round(3) ], ints(P.few)), new Round(0.5).step(P.mixed[1]), new Box(1).size(undefined, 2) ], '[[6,0,0,21,5.25,5.25,8,2,2,57,27,27,18,20,20],1.25,NaN]');

// more kinds than there are versions
const pair = (a, b) => (a ^ b) + a;
const kinds = (x, y, z) => {
  let s = 0;
  for (let i = 0; i < x.length; i++) {
    const a = x[i], b = y[i], c = b * z + a;
    s += pair(a, a) + pair(b, a) * 3 + pair(a, b) * 5 + pair(b, b) * 7 + pair(c, a) * 11 + pair(c, b) * 13 + pair(b, c) * 17 + pair(c, c) * 19;
  }
  return s;
};
check('kinds', [ kinds(ints(P.signed), words(P.tens), 1048576), kinds(ints(P.tens), words(P.few), 0.5), pair(undefined, 1), pair(1.5, 2) ], '[-116790388669,14224,NaN,4.5]');
