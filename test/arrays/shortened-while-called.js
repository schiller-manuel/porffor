// callbacks that make the list they are called for shorter, in every way there is: what's gone isn't there for the calls after that
const failed = [];
const same = (name, got, want) => { if (got !== want) failed.push(`${name}: ${got} instead of ${want}`); };
const P = JSON.parse('{"one":1,"two":2,"length":"length","pop":"pop"}'), ONE = P.one | 0, TWO = P.two | 0;

const pop = k => { const a = [ k, k + 1, k + 2, k + 3, k + 4 ], r = a.map((x, i) => { if (i < 2) a.pop(); return x * 2; }); return `${r.join()} | ${a.join()}`; };
same('map, pop', pop(ONE), '2,4,6,, | 1,2,3');
const shift = k => { const a = [ k, k + 1, k + 2, k + 3, k + 4 ], r = a.filter((x, i) => { if (i === 1) a.shift(); return x !== 4; }); return `${r.join()} | ${a.join()}`; };
same('filter, shift', shift(ONE), '1,2,5 | 2,3,4,5');
const cut = k => { const a = [ `a${k}`, `b${k}`, `c${k}`, `d${k}` ]; let s = ''; a.forEach((x, i) => { if (i === 1) a.length = 3; s += x + i; }); return `${s} | ${a.join()}`; };
same('forEach, length', cut(ONE), 'a10b11c12 | a1,b1,c1');
const spliced = k => { const a = [ k, k + 1, k + 2, k + 3, k + 4 ]; let s = ''; const r = a.some((x, i) => { s += x; if (i === 1) a.splice(0, 2); return x > 5; }); return `${r} ${s} | ${a.join()}`; };
same('some, splice', spliced(ONE), 'false 125 | 3,4,5');
const less = k => { const a = [ k, k + 1, k + 2, k + 3, k + 4 ]; let s = ''; const r = a.every(x => { s += x; a.length--; return x < 9; }); return `${r} ${s} | ${a.join()}`; };
same('every, length--', less(ONE), 'true 123 | 1,2');
const named = k => { const a = [ k, k + 1, k + 2, k + 3 ]; let s = ''; const r = a.find((x, i) => { s += x; if (i === 0) a[P.length] = 2; return x > 3; }); return `${r} ${s} | ${a.join()}`; };
same('find, a name only known later', named(ONE), 'undefined 12undefinedundefined | 1,2');
const reflect = k => { const a = [ k, k + 1, k + 2, k + 3 ], r = a.findIndex((x, i) => { if (i === 0) Reflect.set(a, 'length', 2); return x === undefined; }); return `${r} | ${a.join()}`; };
same('findIndex, Reflect.set', reflect(ONE), '2 | 1,2');
const assign = k => { const a = [ k, k + 1, k + 2, k + 3 ]; let s = ''; const r = a.findLast((x, i) => { s += x; if (i === 3) Object.assign(a, { length: TWO }); return x === 1; }); return `${r} ${s} | ${a.join()}`; };
same('findLast, Object.assign', assign(ONE), '1 4undefined21 | 1,2');
const define = k => { const a = [ k, k + 1, k + 2, k + 3 ], r = a.findLastIndex((x, i) => { if (i === 3) Object.defineProperty(a, 'length', { value: TWO }); return x === undefined; }); return `${r} | ${a.join()}`; };
same('findLastIndex, Object.defineProperty', define(ONE), '2 | 1,2');
const held = k => { const a = [ k, k + 1, k + 2, k + 3, k + 4 ], b = { l: a }, r = a.flatMap(x => { b.l.pop(); return [ x, -x ]; }); return `${r.join()} | ${a.join()}`; };
same('flatMap, in an object', held(ONE), '1,-1,2,-2,3,-3 | 1,2');
const shorten = (l, n) => { l.length = n; };
const reduced = k => { const a = [ k + 0.5, k + 1, k + 2, k + 3 ]; return `${a.reduce((s, x, i) => { if (i === 2) shorten(a, 1); return s + x; })} | ${a.join()}`; };
same('reduce, by a function', reduced(ONE), '6.5 | 1.5');
const backwards = k => { const a = [ k, k + 1, k + 2, k + 3 ]; return `${a.reduceRight((s, x, i) => { if (i === 2) a.splice(1); return `${s} ${x}`; }, '')} | ${a.join()}`; };
same('reduceRight, splice', backwards(ONE), ' 4 3 1 | 1');
const again = k => { const a = [ k, k + 1, k + 2, k + 3 ], r = a.map((x, i) => { if (i === 1) { a.length = 1; a.push(7, 8, 9, 10, 11, 12); } return x; }); return `${r.join()} | ${a.join()}`; };
same('shorter and longer again', again(ONE), '1,2,8,9 | 1,7,8,9,10,11,12');

// one of two lists, one inside the other and one of many, which become one kind
const either = (k, which) => { const a = [ k, k + 1, k + 2 ], b = [ k + 5, k + 6, k + 7 ]; let s = ''; (which ? a : b).forEach(x => { b.pop(); s += x; }); return `${s} | ${a.join()} | ${b.join()}`; };
same('one of two', `${either(ONE, true)}; ${either(ONE, false)}`, '123 | 1,2,3 | ; 67 | 1,2,3 | 6');
const inside = k => { const a = [ k, k + 1, k + 2, k + 3 ], b = [ k, k, k, k ]; let s = ''; a.forEach(x => { b.forEach((y, i) => { if (i === x) a.pop(); s += x * 10 + y; }); b.pop(); }); return `${s} | ${a.join()} | ${b.join()}`; };
same('one inside the other', inside(ONE), '11111111212121 | 1,2 | 1,1');
const many = (k, n) => {
  const rows = [ [ k, k + 1, k + 2 ], [ k + 3, k + 4, k + 5 ], [ k + 6, k + 7, k + 8 ], [ k + 9, k + 10, k + 11 ], [ k + 12, k + 13, k + 14 ], [ k + 15, k + 16, k + 17 ] ], last = [ k + 18, k + 19, k + 20 ];
  rows.push(last);
  let s = '';
  for (let j = 0; j < n; j++) { const row = rows[(j * 3 + 6) % 7]; s += `${row.map(x => { if (j === 0) last.pop(); return x; }).join()}; `; }
  return `${s}| ${last.join()}`;
};
same('one of many', many(ONE, 4), '19,20,; 7,8,9; 16,17,18; 4,5,6; | 19');

// callbacks and methods under other names, and what runs without a call
const dropping = k => { const a = [ k, k + 1, k + 2, k + 3 ], drop = x => { a.pop(); return x + 1; }; return `${a.map(drop).join()} | ${a.join()}`; };
same('a callback with a name', dropping(ONE), '2,3,, | 1,2');
const through = k => { const a = [ k, k + 1, k + 2, k + 3 ], b = [ k, k + 1, k + 2, k + 3 ]; return `${a.map.call(a, x => { a.pop(); return x; }).join()} | ${Array.prototype.filter.apply(b, [ x => { b.shift(); return true; } ]).join()} | ${a.join()} | ${b.join()}`; };
same('call and apply', through(ONE), '1,2,, | 1,3 | 1,2 | 3,4');
const unknown = k => { const a = [ k, k + 1, k + 2, k + 3 ]; return `${a.map(x => { Array.prototype[P.pop].call(a); return x; }).join()} | ${a.join()}`; };
same('a method only known later', unknown(ONE), '1,2,, | 1,2');
const converted = k => { const a = [ k, k + 1, k + 2, k + 3 ], o = { valueOf() { a.length = 2; return 1; } }; return `${a.map(x => x + o).join()} | ${a.join()}`; };
same('in valueOf', converted(ONE), '2,3,, | 1,2');
const getting = k => { const a = [ k, k + 1, k + 2, k + 3 ], o = { get less() { return a.pop(); } }; return `${a.reduce((s, x) => s + x * o.less, 0)} | ${a.join()}`; };
same('in a getter', getting(ONE), '10 | 1,2');
const walk = (l, depth) => l.map(x => { if (depth > 0) { l.pop(); return walk(l, depth - 1).length + x; } return x; });
same('the list of a call around it', walk([ ONE, TWO, 3, 4, 5, 6, 7, 8 ], 2).join(), '8,4,,,,,,');

// not while it is gone over, only longer, and with gaps
const before = k => { const a = [ k, k + 1, k + 2, k + 3 ]; a.pop(); const r = a.map(x => x * 3); a.length = 1; return `${r.join()} | ${a.map(x => x).join()}`; };
same('before and after', before(ONE), '3,6,9 | 1');
const longer = k => { const a = [ k, k + 1, k + 2 ], r = a.map(x => { a.push(x * 10); return x; }); return `${r.join()} | ${a.join()} | ${a.flatMap(x => x > 9 ? [] : [ x, [ x ] ]).flat().join()}`; };
same('longer', longer(ONE), '1,2,3 | 1,2,3,10,20,30 | 1,1,2,2,3,3');
const gaps = k => {
  const a = [ k, , k + 2, , k + 4 ], r = a.map(x => x + 1), here = [];
  for (let i = 0; i < 6; i++) here.push(i in r);
  return `${r.length} ${here} ${r.join()} | ${a.filter(() => true).join()} | ${a.findIndex(x => x === undefined)} ${a.findLast(x => !x)} ${a.reduce((s, x, i) => s + i, '')} ${a.reduceRight((s, x, i) => s + i, '')}`;
};
same('gaps', gaps(ONE), '5 true,false,true,false,true,false 2,,4,,6 | 1,3,5 | 1 undefined 024 420');

for (const x of failed) console.log(x);
if (failed.length) process.exit(1);
