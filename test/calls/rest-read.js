// rest parameters and arguments objects that are only read: called with several numbers of values, of narrow and mixed types
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const show = x => Object.is(x, -0) ? '-0' : typeof x === 'string' ? `"${x}"` : Array.isArray(x) ? `[${x.map(show).join(' ')}]` : String(x);
const all = (...a) => a.map(show).join(' ');

const sum = (...xs) => { let t = 0; for (let i = 0; i < xs.length; i++) t += xs[i]; return t; };
test('up to its length', '0 1 3.5 "3x" 11 21', () => all(sum(), sum(n), sum(n, 2.5), sum(n, 2, 'x'), sum(1, 2, 3, 4, n), sum(n, 2, 3, 4, 5, 6)));
const past = function (a) { let q = ''; for (let i = 0; i <= arguments.length; i++) q += show(arguments[i]) + ' '; return q + a; };
test('past its length', 'undefined undefined,1 undefined 1,"a" 1 undefined a,null false 2.5 undefined null,1 2 3 4 1 undefined 1', () => [ past(), past(n), past('a', n), past(null, n > 5, 2.5), past(1, 2, 3, 4, n) ]);

const at = (k, ...xs) => xs[k], at2 = function (k) { return arguments[k]; };
test('at any index', 'undefined 6 undefined undefined undefined undefined 8 undefined undefined undefined', () => all(at(0), at(n, 5, 6, 7), at(-n, 1), at(n + .5, 1, 2, 3), at(3, 1, 2), at(n - 2, 1), at(-0 * n, 8), at(NaN, n), at(2 ** 32 + n, 4, 5), at(2 ** 31 * n, 4)));
test('at any index of arguments', '0 5 undefined undefined undefined undefined -0 -0 undefined', () => all(at2(0), at2(n, 5, 6, 7), at2(-n, 1), at2(n + .5, 1, 2, 3), at2(3, 1, 2), at2(n - 2, 1), at2(-0 * n, 8), at2(n, -0), at2(2 ** 32 + n, 4, 5)));
const by = (k, ...xs) => xs[k], by2 = function (k) { return arguments[k]; };
test('by text and others', '"b" "c" undefined 2 undefined undefined 4 7 "function" undefined', () => all(by('1', n, 'b'), by(n + '', n, 'c'), by('01', n, 2), by('length', n, 2), by(null, n), by(n > 0, 3, 4), by({ toString: () => n }, 3, 4), by([ n ], 6, 7), typeof by('map', n), by(Symbol(), n)));
test('by text of arguments', '1 1 undefined 3 3 6 undefined', () => all(by2('1', n, 'b'), by2(n + '', n, 'c'), by2('01', n, 2), by2('length', n, 2), by2({ toString: () => n }, 3, 4), by2([ n ], 6, 7), by2(Symbol(), n)));

const pairs = function () { let q = ''; for (const x of arguments) for (const y of arguments) if (x !== y) q += show(x) + show(y) + ' '; return q; };
test('grown', '02147483647 0false 21474836470 2147483647false false0 false2147483647 ; 12147483646 1false 21474836461 2147483646false false1 false2147483646 ; 22147483645 2true 21474836452 2147483645true true2 true2147483645 ; "a"1 "a"2 "a"3 "a"1 1"a" 12 13 2"a" 21 23 21 3"a" 31 32 31 1"a" 12 13 ', () => { let q = ''; for (let i = 0; i < 3; i++) q += pairs(i, 2147483647 - i, i > n) + '; '; const l = [ n * 1e9 ]; return q + pairs(...l) + pairs() + pairs('a', 1, 2, 3, n) ; });
const until = (stop, ...xs) => { let q = ''; for (const x of xs) { if (x === stop) return q + 'found'; if (x === null) break; if (x === undefined) continue; q += show(x) + ' '; } return q + 'end'; };
test('left early', 'end,0 found,2.5 end,"a" found,6 5 4 3 2 found', () => [ until(n), until(n, 0, n, 5), until(9, undefined, 2.5, null, 3), until('b', 'a', 'b'), until(n, 6, 5, 4, 3, 2, 1, 0) ]);

const parts = (...xs) => { const [ a, b = 'none', ...r ] = xs; return all(a, b, r, r.length); }, parts2 = function () { const [ , a, , b = 3, ...r ] = arguments; r.push(a); return all(a, b, r); };
test('taken apart', 'undefined "none" [] 0,1 "none" [] 0,1 null [] 0,-0 "none" [3] 1,"a" "b" ["c" "d" 1] 3,undefined 3 [undefined],1 3 [1],"" "b" [""],1 3 [1 5 1]', () => [ parts(), parts(n), parts(n, null), parts(-0 * n, undefined, 3), parts('a', 'b', 'c', 'd', n), parts2(), parts2(0, n), parts2('', '', 'a', 'b'), parts2(0, 1, 2, undefined, n, 5) ]);

class Base { constructor(...a) { this.text = all(...a); this.count = a.length; } static of(...a) { return new this(...a); } both(...a) { return this.count + a.length; } }
class Derived extends Base { constructor(...a) { super(...a); this.first = a[0]; } both() { return super.both(...arguments) * 10; } }
class Plain extends Base {}
const from = (K, ...a) => { const o = new K(...a); return o.text + '/' + o.count + '/' + o.first; };
test('handed to constructors', '/0/undefined,1/1/1,1 "x"/2/undefined,1 2 3 4 1/5/1,1 null,30,1,50', () => [ from(Base), from(Derived, n), from(Plain, n, 'x'), from(Derived, 1, 2, 3, 4, n), Derived.of(n, null).text, new Derived(n).both(1, 2), new Plain(5).both(), new Derived().both(n, 2, 3, 4, 5) ]);
const lead = (...a) => all('<', ...a, '>'), apply = function () { return lead.apply(null, arguments) + sum.apply(this, arguments); }, twice = (...a) => [ ...a, ...a ].length + lead(...a, ...a), most = (...a) => Math.max(...a) + ' ' + Math.min(9, ...a), third = (a, b, c) => all(a, b, c), named = (...a) => third(...a) + third(n, ...a);
test('handed on', '"<" ">","<" 1 ">","<" ">"0,"<" 1 2 ">"3,"<" 1 2 3 4 5 1 ">"16,0"<" ">",4"<" 1 "y" 1 "y" ">",-Infinity 9,7.5 1,undefined undefined undefined1 undefined undefined,1 "b" undefined1 1 "b",1 2 31 1 2', () => [ lead(), lead(n), apply(), apply(n, 2), apply(1, 2, 3, 4, 5, n), twice(), twice(n, 'y'), most(), most(n, 7.5), named(), named(n, 'b'), named(1, 2, 3, 4) ]);

function* give(...a) { yield a.length; for (const x of a) yield x; yield* arguments; }
test('in a generator', '[0] [1 1 1] [3 1 "x" null 1 "x" null]', () => all([ ...give() ], [ ...give(n) ], [ ...give(n, 'x', null) ]));
const later = (...a) => () => a.length + show(a[1]), reset = (...a) => { const l = a.length; a = [ n ]; return l + a.length + show(a[0]); }, keep = (...a) => a, write = (...a) => { a[1] = 'w'; a[3] = n; return all(a, a.length); }, same = (...a) => { const b = a; b.push(1); return a.length; }, cut = (...a) => { a.length = 1; return show(a); };
test('more than read', '0undefined,22,11,31,[],[1 "a"],false,[ "w"  1] 4,[5 "w"  1] 4,1,3,[],[1],["a"]', () => [ later()(), later(n, 2)(), reset(), reset(5, 6), show(keep()), show(keep(n, 'a')), keep(n) === keep(n), write(), write(5, 6), same(), same(n, 2), cut(), cut(n, 2), cut('a') ]);

const loop = (...a) => { let t = 0; for (let k = 0; k < 40; k++) t = t + a[k % a.length] | 0; return t; }, mixed = (...a) => { let t = 0; for (let k = 0; k < 40; k++) t += a[k & 3] ?? 1; return t; };
test('in loops', '40 0 79 106 40 40 35 "3x112x112x112x112x112x112x112x112x112x1" 50', () => all(loop(n), loop(n, 2 ** 31 - 1), loop(n, 2.5, 3), loop(1, 2, 3, 4, 5, n), mixed(), mixed(n), mixed(n, 0.5), mixed(n, 2, 'x'), mixed(1, 2, null, undefined, n)));
let seen = '';
const order = (...a) => { seen += a[0]; return a[a.length - 1]; };
test('order of the values', '3 1111', () => { const r = order(order(1), order(n, 2), order(n, 2, 3)); return r + ' ' + seen; });
const deep = (k, ...a) => k === 0 ? all(...a) : k & 1 ? deep(k - 1, ...a, k) : deep(k - 1, k, ...a);
test('growing recursion', ',1,2 4 6 1 5 3 1,2 4 6 8 9 7 5 3 1', () => [ deep(0), deep(n), deep(6, n), deep(9) ]);

process.exit(failed ? 1 : 0);
