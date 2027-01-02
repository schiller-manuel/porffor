// a function written where a method of lists is called becomes part of the loop over the list: nothing may tell
const failed = [];
const same = (name, got, want) => { if (got !== want) failed.push(`${name}: ${got} instead of ${want}`); };
const P = JSON.parse('{"one":1,"n":5}'), ONE = P.one | 0;
const ints = n => { const a = []; for (let i = 0; i < n; i++) a.push((i * 3 + ONE) % 8); return a; };
const LIST = ints(6); // 1 4 7 2 5 0
const join = l => { let s = ''; for (let i = 0; i < l.length; i++) s += (i ? ' ' : '') + l[i]; return s; };

// returns in branches and loops, and none
const ways = (l, k) => l.map((x, i) => {
  if (x > k) return -x;
  for (let j = 0; j < 4; j++) {
    if (j === i) continue;
    if (x * j > 5) return j * 100;
  }
  switch (x) { case 0: return 7; case 2: break; default: return x + 0.5; }
});
same('returns', join(ways(LIST, 6)), '1.5 200 -7 undefined 200 7');
same('no result', join(LIST.map(x => { x + 1; })), 'undefined undefined undefined undefined undefined undefined');
same('results used as conditions', join(LIST.filter((x, i) => { if (x & 1) return i; if (x > 2) return 'yes'; })), '4 7 5');
same('always thrown', (() => { try { LIST.forEach(x => { throw x + 1; }); } catch (e) { return e; } })(), 2);

// variables are new for each call
same('hoisted', join(LIST.map((x, i) => { if (i % 2) var t = x; return t; })), 'undefined 4 undefined 2 undefined 0');
same('counted', join(LIST.map(x => { let n = 0; while (x > 0) { x >>= 1; n++; } return n; })), '1 3 3 2 3 0');
const kept = [], later = [];
LIST.forEach((x, i) => { let t = x * 2; kept.push(() => t + i); t++; if (x > 4) later.push(() => t += 10); t++; });
same('functions made in it', join(kept.map(f => f())), '4 11 18 9 16 7');
same('functions made in a branch', `${join(later.map(f => f()))} ${join(later.map(f => f()))} ${join(kept.map(f => f()))}`, '26 22 36 32 4 11 38 9 36 7');

// what is around it
let sum = 0, last = null;
const count = (l, k) => { let n = 0; l.forEach(x => { if (x > k) { n++; sum += x; last = { x, n }; } }); return n; };
same('changes what is around it', `${count(LIST, 3)} ${sum} ${last.x} ${last.n}`, '3 16 5 3');
const adders = [ 1, 2, 3 ].map(k => l => l.map(x => x + k * ONE));
same('one function around several', adders.map(f => join(f(LIST))).join(), '2 5 8 3 6 1,3 6 9 4 7 2,4 7 10 5 8 3');
let far = 1;
const grow = () => { far *= 2; return far; };
same('changed by what it calls', join(LIST.map(x => { const was = far; grow(); return was + far + x; })), '4 10 19 26 53 96');

// inside of each other
const table = (n, m) => Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => i * 10 + j));
same('tables', table(ONE + 2, 3).map(r => r.reduce((s, x) => s + x, 0)).join(), '3,33,63');
const triples = l => l.map(x => l.filter(y => y > x).reduce((s, y) => s + l.filter(z => z > y && z > x).length * y, 0));
same('three deep', join(triples(LIST)), '19 5 0 13 0 23');
const fact = (l, d) => l.map(function go(x, i) { return x <= 1 ? 1 : i < 0 ? x : x * go(x - 1, i); });
same('calls itself', join(fact(LIST)), '1 24 5040 2 120 1');

// parameters
const people = LIST.map((x, i) => ({ name: 'n' + x, age: x * 10, tags: i % 2 ? [ x ] : undefined }));
same('patterns', people.map(({ name, age: a = 1, tags: [ t ] = [ 'no' ] }, i) => name + a + t + i).join(), 'n110no0,n44041,n770no2,n22023,n550no4,n0005');
same('defaults', LIST.map((x = 1, i = 2, l = null, d = x + i, e = () => d * 2) => e() + l.length).join(), '8,16,24,16,24,16');
same('more than there are', join(LIST.map((a, b, c, d) => d === undefined)), 'true true true true true true');
same('parameters changed', join(LIST.map((x, i) => { x += i; i = x * 2; return i; })), '2 10 18 10 18 10');

// this
const t = { k: 3 };
same('this given to an arrow', join(LIST.filter(x => x > 2, t)), '4 7 5');
same('this given', join(LIST.map(function (x) { return x + this.k; }, t)), '4 7 10 5 8 3');
same('this unused', join(LIST.map(function (x) { return x * 2; }, t)), '2 8 14 4 10 0');
class Scaled { constructor(k) { this.k = k; } all(l) { return l.map(x => x * this.k); } some(l) { return l.some(x => x === this.k); } }
same('this around it', `${join(new Scaled(ONE + 1).all(LIST))} ${new Scaled(7).some(LIST)} ${new Scaled(6).some(LIST)}`, '2 8 14 4 10 0 true false');

// the list changes meanwhile
const changing = f => { const l = ints(6); return f(l) + '/' + join(l); };
same('longer', changing(l => join(l.map((x, i) => { if (i < 2) l.push(x); return x; }))), '1 4 7 2 5 0/1 4 7 2 5 0 1 4');
same('shorter', changing(l => { let s = ''; l.forEach((x, i) => { if (i === 1) l.length = 3; s += x; }); return s; }), '147/1 4 7');
same('emptied', changing(l => String(l.find((x, i) => { l.length = 0; return i > 3; }))), 'undefined/');
same('written', changing(l => join(l.filter((x, i) => { l[i + 1] = 9; return x === 9; }))), '9 9 9 9 9/1 9 9 9 9 9 9');
same('another list', (() => { let l = ints(4), n = 0; l.forEach(x => { l = [ 8 ]; n += x; }); return n + l.length; })(), 15);

// what the function says about what it is asked for
const any = [ 1, 'a', null, 2.5, undefined, 'bc', 4 ];
same('only numbers', any.filter(x => typeof x === 'number').reduce((a, b) => a + b, ONE), 8.5);
same('only texts', any.filter(x => typeof x === 'string', t).map(x => x.length).join(), '1,2');
same('found', any.find(x => typeof x === 'string').toUpperCase() + any.findLast(x => x !== null && typeof x === 'number').toFixed(1), 'A4.0');

// also used in other ways
const double = x => x * 2, big = function (x) { return x > 3; };
same('by name', `${join(LIST.map(double))} ${double(21)} ${join(LIST.filter(big))} ${big(ONE)} ${[ '5' ].map(double)}`, '2 8 14 4 10 0 42 4 7 5 false 10');
let self = null;
same('kept and called', join(LIST.map(self = (x, i) => i < 0 ? x : x + i)) + self(4, -1), '1 5 9 5 9 54');

// strict and not
const fixed = Object.freeze({ v: 1 }), tries = f => { try { return f(); } catch (e) { return e.name; } };
same('not strict', tries(() => LIST.map(x => { fixed.v = x; return fixed.v; }).length), 6);
same('strict', tries(() => LIST.map(x => { 'use strict'; fixed.v = x; return fixed.v; }).length), 'TypeError');

// the other methods
same('reduce without a start', LIST.reduce((a, x, i) => a * 2 + x * i), 272);
same('reduceRight', LIST.reduceRight((a, x) => a * 2 + x, 0), 133);
same('flatMap', join(LIST.flatMap((x, i) => x > 3 ? [ x, i ] : x ? x : [])), '1 4 1 7 2 2 5 4');
same('findLastIndex', LIST.findLastIndex(x => x > 4), 4);
same('every', `${LIST.every(x => x >= 0)} ${LIST.every((x, i) => x !== i)}`, 'true true');
same('from a set', join(Array.from(new Set(LIST), (x, i) => x * i)), '0 4 14 6 20 0');
same('from a typed array', Float64Array.from(LIST, x => x / 2).join(), '0.5,2,3.5,1,2.5,0');
const things = JSON.parse('[{"a":1,"b":2},{},[7,8],"xy",{"c":{"d":5},"a":3}]');
same('names of unknown things', [ 0, 1, 2, 3, 4 ].map(n => { const x = things[n]; let s = ''; for (const k in x) { if (k === 'a') delete x.b; s += k + x[k]; } return s; }).join(), 'a1,,0718,0x1y,c[object Object]a3');

const groups = Object.groupBy(LIST, x => x % 2 ? 'odd' : 'even'), by = Map.groupBy(LIST, (x, i) => i % 3);
same('groups', `${groups.odd} ${groups.even} ${by.get(0)} ${by.get(2)}`, '1,7,5 4,2,0 1,2 7,0');
let places = 0;
same('replace', `${'a1b22c'.replace(/\d+/g, (m, at) => { places += at; return m.length > 1 ? `<${m}>` : ''; })} ${places}`, 'ab<22>c 4');

// with gaps
const gaps = ints(5);
delete gaps[1];
same('gaps', `${gaps.map(x => x + 1).join()} ${1 in gaps.map(x => x)} ${gaps.filter(x => true).length} ${gaps.findIndex(x => x === undefined)} ${gaps.reduce((a, x, i) => a + i, '')}`, '2,,8,3,6 false 4 1 0234');

for (const x of failed) console.log(x);
if (failed.length) process.exit(1);
