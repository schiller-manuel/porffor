// objects gone over by their own generator method
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = `${e.constructor.name}: ${e.stack}`; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const fails = f => { try { return f(); } catch (e) { return e.constructor.name; } };
// takes too many kinds of objects to know them
const any = o => { let r = ''; for (const x of o) r += x + ','; return r; };

class Loops { text() { let r = ''; for (const x of this) r += x + ','; return r; } sum() { let t = 0; for (const x of this) t += x; return t; } }
class Bag extends Loops {
  constructor(n, k = 1) { super(); this.l = []; for (let i = 0; i < n; i++) this.l.push(i * k); }
  *[Symbol.iterator]() { for (let i = 0; i < this.l.length; i++) yield this.l[i]; }
  *twice() { yield* this; yield* this; }
}
class Reversed extends Bag { *[Symbol.iterator]() { for (let i = this.l.length - 1; i >= 0; i--) yield this.l[i]; } }
class Same extends Bag { }
class Tree extends Loops { constructor(v, l, r) { super(); this.v = v; this.l = l; this.r = r; } *[Symbol.iterator]() { if (this.l) yield* this.l; yield this.v; if (this.r) yield* this.r; } }
class Returns { constructor(k) { this.k = k; } *[Symbol.iterator]() { yield this.k; return this.k + 'r'; } }
// handed to code that isn't known, unlike those above
class Given { constructor(n) { this.l = []; for (let i = 0; i < n; i++) this.l.push(i); } *[Symbol.iterator]() { for (const x of this.l) yield x; } sum() { let t = 0; for (const x of this) t += x; return t; } }
class Framed extends Given { *[Symbol.iterator]() { yield -1; yield* super[Symbol.iterator](); yield -2; } }
class Pairs { constructor(n) { this.n = n; } *[Symbol.iterator]() { for (let i = 0; i < this.n; i++) yield [ i, 'v' + i ]; } }

test('loops', '0,1,2,3, 20 1 6 36', () => {
  const first = o => { for (const x of o) if (x > 0) return x; }, skip = o => { let t = 0; for (const x of o) { if (x % 2) continue; if (x > 5) break; t += x; } return t; };
  const twice = o => { let t = 0; for (const x of o) for (const y of o) t += x * y; return t; };
  return [ new Bag(4 * n).text(), new Bag(5 * n, 2).sum(), first(new Bag(3)), skip(new Bag(9)), twice(new Bag(4)) ].join(' ');
});
test('inherited', '3,2,1,0, 10 0,1,2, 0 -1,0,1,-2', () => [ new Reversed(4 * n).text(), new Reversed(5).sum(), new Same(3).text(), new Framed(3).sum(), [ ...new Framed(2) ] ].join(' '));
test('yield*', '0,1,2,0,1,2 2,1,0,2,1,0 1,2,3,4,', () => [ [ ...new Bag(3 * n).twice() ], [ ...new Reversed(3).twice() ], new Tree(2, new Tree(n), new Tree(4, new Tree(3), null)).text() ].join(' '));
test('results', 'in,1,out1r | in,1,2,out | in,1,2,out', () => { function* walk(o) { yield 'in'; const r = yield* o; yield 'out' + r; } function* over(o) { yield 'in'; const r = yield* o; yield 'out' + (r ?? ''); } return [ [ ...walk(new Returns(n)) ], [ ...over([ n, 2 ]) ], [ ...over(new Set([ n, 2 ])) ] ].join(' | '); });
test('spread and patterns', '0,1,2,x,2,1,0 2 | 0 1 2-3-4 none 1', () => { const [ a, b, ...c ] = new Bag(5 * n), [ d = 'none' ] = new Bag(0), [ , e ] = new Reversed(3); return [ [ ...new Bag(3), 'x', ...new Reversed(3) ], [ ...new Bag(2) ].length, '|', a, b, c.join('-'), d, e ].join(' '); });
test('handed to built-ins', '0,1,2 3 4 6 4,2,0 v2 {"0":"v0","1":"v1"}', () => [ Array.from(new Given(3 * n)), new Set(new Given(3)).size, Math.max(...new Given(5)), ((...r) => r.length)(...new Given(6)), Array.from(new Given(3), x => 4 - x * 2), new Map(new Pairs(3)).get(2), JSON.stringify(Object.fromEntries(new Pairs(2))) ].join(' '));
test('objects', '0v0 1v1 | 3 0', () => { class L { constructor(n) { this.n = n; } *[Symbol.iterator]() { for (let i = 0; i < this.n; i++) yield { id: i, name: 'v' + i }; } } let r = '', t = 0; for (const { id, name } of new L(2 * n)) r += id + name + ' '; const l = [ ...new L(2) ]; for (const o of l) { o.id += n; t += o.id; } return r + '| ' + t + ' ' + [ ...new L(1) ][0].id; });
test('closed', '1 1 | 2 3 | 4 6 5', () => { class C { constructor() { this.closed = 0; } *[Symbol.iterator]() { try { yield n; yield 2; yield 3; } finally { this.closed++; } } } const c = new C(), r = []; const first = o => { for (const x of o) return x; }; r.push(first(c), c.closed, '|'); for (const x of c) if (x === 2) { r.push(x); break; } fails(() => { for (const x of c) throw new Error(); }); r.push(c.closed, '|'); fails(() => { const [ a ] = c; throw a; }); let t = 0; r.push(c.closed); for (const x of c) t += x; r.push(t, c.closed); return r.join(' '); });
test('which one it is comes out later', '2,1,0, | 0,1,2, | 7,8, | 0,1, | a,b, | TypeError | TypeError', () => {
  const two = (k, a, b) => { let r = ''; for (const x of k ? a : b) r += x + ','; return r; }, list = (k, a, b) => { let r = ''; for (const x of k ? a : b) r += x + ','; return r; }, maybe = (k, a, b) => { let r = ''; for (const x of k ? a : b) r += x + ','; return r; };
  return [ two(n > 1, new Bag(3), new Reversed(3)), two(n < 2, new Bag(3), new Reversed(3)), list(n < 2, [ 7, 8 ], new Bag(2)), list(n > 1, [ 7, 8 ], new Bag(2)), list(n < 2, 'ab', new Bag(2)), fails(() => maybe(n > 1, new Bag(1), null)), fails(() => maybe(n > 1, new Bag(1), undefined)) ].join(' | ');
});
test('literals', '5,6, | q, | 1,2, | 5,6,q,1,2 | 4,5, | 6,7,', () => { const a = { l: [ 5, 6 ], *[Symbol.iterator]() { yield* this.l; } }, b = { [Symbol.iterator]: function* () { yield 'q'; } }, c = {}, made = k => ({ k, *[Symbol.iterator]() { yield k; yield this.k + 1; } }); c[Symbol.iterator] = function* () { yield n; yield n + 1; }; let r = '', s = '', t = ''; for (const x of a) r += x + ','; for (const x of b) s += x + ','; for (const x of made(4 * n)) t += x + ','; return [ r, s, any(c), [ ...a, ...b, ...c ], t, any(Object.assign({}, made(6))) ].join(' | '); });
test('constructor functions', '0,1,4,9, defined,', () => { function Old(n) { this.n = n; } Old.prototype[Symbol.iterator] = function* () { for (let i = 0; i < this.n; i++) yield i * i; }; const o = {}; Object.defineProperty(o, Symbol.iterator, { value: function* () { yield 'defined'; } }); let r = ''; for (const x of new Old(4 * n)) r += x + ','; return r + ' ' + any(o); });
test('stored on the object', 'one3 two,3 two,3 one3 | 1,1 9,1,also', () => {
  const a = function* () { yield 'one' + this.v; }, b = function* () { yield 'two'; yield this.v; };
  class Swap { constructor(k) { this[Symbol.iterator] = k ? a : b; this.v = 3; } }
  const swap = k => [ ...new Swap(k) ] + ' ' + [ ...new Swap(!k) ];
  class Holds { constructor(k) { this.z = 1; this[Symbol.iterator] = function* () { yield k; yield this.z; }; } *also() { yield* this; yield 'also'; } }
  return [ swap(n < 2), swap(n > 1), '|', [ ...new Holds(n) ], [ ...new Holds(9).also() ] ].join(' ');
});
test('classes made by functions', '1,2,2,4 3,6,1,2', () => { const make = k => class { constructor() { this.q = k; } *[Symbol.iterator]() { yield k; yield this.q * 2; } }; const l = [ make(1), make(2), make(3) ]; const f = (a, b) => { let r = ''; for (const x of new l[a]()) r += x + ','; return r + [ ...new l[b]() ]; }; return f(n - 1, 1) + ' ' + f(n + 1, 0); });
test('found by a getter', '4,4, g,g', () => { class G { constructor(k) { this.k = k; } get [Symbol.iterator]() { const { k } = this; return function* () { yield k; yield this.k; }; } } let r = ''; for (const x of new G(4 * n)) r += x + ','; return r + ' ' + [ ...new G('g') ]; });
test('not generators', '1,2 0,1 1 0,1,2 0,1,2 0,1,0,1', () => {
  class Forwards { constructor(l) { this.l = l; } [Symbol.iterator]() { return this.l[Symbol.iterator](); } }
  class Values { constructor(m) { this.m = m; } [Symbol.iterator]() { return this.m.values(); } }
  class Next { constructor(n) { this.n = n; } [Symbol.iterator]() { let i = 0; const { n } = this; return { next: () => i < n ? { value: i++, done: false } : { value: undefined, done: true } }; } }
  class Self { constructor(n) { this.n = n; this.i = 0; } next() { return this.i < this.n ? { value: this.i++, done: false } : { value: undefined, done: true }; } [Symbol.iterator]() { return this; } }
  return [ [ ...new Forwards([ n, 2 ]) ], [ ...new Forwards(new Given(2)) ], [ ...new Values(new Map([ [ 'a', n ] ])) ], [ ...new Next(3) ], [ ...new Self(3) ], [ ...new Next(2), ...new Self(2) ] ].join(' ');
});
test('nothing to go over', 'TypeError TypeError TypeError TypeError TypeError TypeError 1', () => { class No { constructor(k) { this.k = k; } } class Wrong { [Symbol.iterator]() { return n; } } const o = new No(n); return [ fails(() => { for (const x of o) return x; }), fails(() => [ ...o ]), fails(() => { const [ x ] = o; return x; }), fails(() => { const f = function* () { yield* o; }; return [ ...f() ]; }), fails(() => [ ...new Wrong() ]), fails(() => any({ a: n })), o.k ].join(' '); });
test('taken away', '8,9, TypeError | TypeError | TypeError | TypeError', () => { const made = k => ({ k, *[Symbol.iterator]() { yield k; yield this.k + 1; } }), a = made(8), b = made(8), c = made(8), d = made(8), text = o => { let r = ''; for (const x of o) r += x + ','; return r; }, before = text(a); if (n < 2) { delete a[Symbol.iterator]; b[Symbol.iterator] = undefined; c[Symbol.iterator] = null; d[Symbol.iterator] = 5; } return before + ' ' + [ a, b, c, d ].map(o => fails(() => text(o))).join(' | '); });
test('replaced', 'before1, after1, after1', () => { class R { constructor() { this.k = n; } *[Symbol.iterator]() { yield 'before' + this.k; } text() { let r = ''; for (const x of this) r += x + ','; return r; } } const o = new R(), r = o.text(); if (n < 2) R.prototype[Symbol.iterator] = function* () { yield 'after' + this.k; }; return [ r, o.text(), [ ...o ] ].join(' '); });
test('before all fields are set', '3,undefined,undefined, | 3,5,3,undefined,undefined,, undefined1 1', () => {
  class E { constructor(k) { this.a = k; let t = ''; for (const x of this) t += x + ','; this.t0 = t; this.b = 5; this.t = undefined; let u = ''; for (const x of this) u += (x ?? this.t0) + ','; this.t = u; } *[Symbol.iterator]() { yield this.a; yield this.b; yield this.t; } }
  class F { constructor(k) { const me = { o: this, *[Symbol.iterator]() { yield this.o.z; } }; this.y = [ ...me ][0] + String(k); this.z = k; } }
  const e = new E(3 * n), f = new F(n); return [ e.t0, '|', e.t, f.y, f.z ].join(' ');
});
test('inside others', '0,0,1,1,0,1 22,', () => { function* g(b) { for (const x of b) { yield x; yield* b; } } class In extends Loops { constructor(b) { super(); this.b = b; } *[Symbol.iterator]() { for (const x of this.b) for (const y of this.b) yield x + '' + y; } } return [ ...g(new Bag(2 * n)) ] + ' ' + new In(new Returns(2)).text(); });
test('begun', '1,2,3, ', () => { const g = new Given(4 * n)[Symbol.iterator](); g.next(); return any(g) + ' ' + any(g); });
test('changed while it goes', '1,2,3,10,20,30, 0,01,012 012', () => { class C extends Loops { constructor() { super(); this.l = [ n, 2, 3 ]; } *[Symbol.iterator]() { for (const x of this.l) { yield x; if (this.l.length < 6) this.l.push(x * 10); } } } const s = { s: '', *[Symbol.iterator]() { let s = ''; for (let i = 0; i < 3; i++) { s += i; yield s; } this.s = s; } }; return [ new C().text(), [ ...s ], s.s ].join(' '); });
test('kinds', 'bigint1 number-0 numberNaN object.null undefined.undefined booleantrue', () => { class K { *[Symbol.iterator]() { yield 1n; yield -0 * n; yield NaN; yield null; yield undefined; yield n > 0; } } const r = []; for (const x of new K()) r.push(typeof x + (x == null ? '.' + x : Object.is(x, -0) ? '-0' : String(x))); return r.join(' '); });
test('arguments', '0 true object 7', () => { class A { *[Symbol.iterator](a = 7) { yield arguments.length; yield new.target === undefined; yield typeof this; yield a; } } return [ ...new A() ].join(' '); });
test('known to other code', '0,1,2, 3 0,1,2', () => { globalThis.leaked = new Given(3 * n); const o = globalThis.leaked; return [ any(o), Reflect.ownKeys(o).length * o.l.length, Reflect.apply(Array.from, Array, [ o ]) ].join(' '); });

(async () => {
  const r = [];
  for (const x of new Bag(2 * n)) { await null; r.push('-' + x); }
  for await (const x of new Given(3)) r.push(x);
  async function* both(b) { yield* b; for (const x of b) yield x + 5; }
  for await (const x of both(new Given(2))) r.push(x);
  test('across await', '-0 -1 0 1 2 0 1 5 6', () => r.join(' '));
  process.exitCode = failed ? 1 : 0;
})();
