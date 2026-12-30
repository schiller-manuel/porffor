// errors of a class are found by instanceof wherever they were thrown
class MyErr extends Error { constructor(m, code) { super(m); this.code = code; } }
class Plain { constructor(code) { this.code = code; } }
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const what = e => e instanceof MyErr ? 'MyErr ' + e.code : e instanceof Plain ? 'Plain ' + e.code : typeof e + ' ' + (e?.name ?? e);
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = e instanceof MyErr ? 'MyErr ' + e.code : e instanceof Plain ? 'Plain ' + e.code : typeof e + ' ' + (e?.name ?? e); }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const bad = c => { throw c % 2 ? new MyErr('m', c) : new Plain(c); };
test('throw', 'MyErr 1', () => { throw new MyErr('x', n); });
test('call', 'Plain 2', () => bad(n * 2));
test('map', 'MyErr 3', () => [ 1, 2, 3 ].map(x => x > 2 ? bad(x * n) : x));
test('forEach', 'Plain 4', () => [ 1, 2, 4 ].forEach(x => { if (x > 2) bad(x * n); }));
test('sort', 'MyErr 5', () => [ 1, 2, 5 ].sort((a, b) => bad(5 * n)));
test('reduce', 'Plain 6', () => [ 1, 2, 5 ].reduce((a, b) => bad(6 * n)));
test('replace', 'MyErr 7', () => 'abc'.replace(/b/, () => bad(7 * n)));
test('toJSON', 'Plain 8', () => JSON.stringify({ a: { toJSON() { return bad(8 * n); } } }));
test('reviver', 'MyErr 9', () => JSON.parse('[1]', () => bad(9 * n)));
test('from', 'Plain 10', () => Array.from([ 1 ], () => bad(10 * n)));
test('getter', 'MyErr 11', () => ({ get a() { return bad(11 * n); } }).a);
test('setter', 'Plain 12', () => { ({ set a(v) { bad(v); } }).a = 12 * n; });
test('valueOf', 'MyErr 13', () => ({ valueOf() { return bad(13 * n); } }) * 2);
test('toString', 'Plain 14', () => `${{ toString() { return bad(14 * n); } }}`);
test('toPrimitive', 'MyErr 15', () => ({ [Symbol.toPrimitive]() { return bad(15 * n); } }) < 2);
test('key', 'Plain 16', () => ({ a: 1 })[{ toString() { return bad(16 * n); } }]);
class A { constructor(x) { if (x > 5) bad(x); this.x = x; } }
class B extends A { constructor(x) { super(x * 2); } }
class C { f = bad(19 * n); }
test('constructor', 'MyErr 17', () => new A(17 * n).x);
test('super', 'Plain 18', () => new B(9 * n).x);
test('field', 'MyErr 19', () => new C().f);
test('static', 'Plain 20', () => { class D { static { bad(20 * n); } } return D; });
const it = (next, ret) => ({ [Symbol.iterator]() { return { next, return: ret }; } });
test('next', 'MyErr 21', () => { for (const x of it(() => bad(21 * n), () => ({}))) return x; });
test('return', 'Plain 22', () => { for (const x of it(() => ({ value: 1, done: false }), () => bad(22 * n))) return x; });
test('spread', 'MyErr 23', () => [ ...it(() => bad(23 * n)) ]);
test('pattern', 'Plain 24', () => { const [ a ] = it(() => bad(24 * n)); return a; });
function* gen(x) { try { yield x; bad(x); } finally { yield x + 1; } }
test('generator', 'MyErr 25', () => { let t = 0; for (const x of gen(25 * n)) t += x; return t; });
test('generator throw', 'Plain 26', () => { const g = (function* () { yield 1; })(); g.next(); g.throw(new Plain(26 * n)); });
test('generator caught', 'MyErr 27', () => { const g = (function* () { try { yield 1; } catch (e) { yield what(e); } })(); g.next(); return g.throw(new MyErr('x', 27 * n)).value; });
test('generator inside', 'Plain 28', () => [ ...(function* () { try { yield* gen(28 * n); } catch (e) { yield what(e); } })() ].pop());
test('call and apply', 'MyErr 29,Plain 30,MyErr 31,Plain 32', () => [ () => bad.call(null, 29 * n), () => bad.apply(null, [ 30 * n ]), () => Reflect.apply(bad, null, [ 31 * n ]), () => bad.bind(null, 32 * n)() ].map(f => { try { f(); } catch (e) { return what(e); } }));
test('tagged', 'MyErr 33', () => ((s, x) => bad(x))`a${33 * n}`);
test('hasInstance', 'Plain 34', () => ({}) instanceof { [Symbol.hasInstance]() { return bad(34 * n); } });
test('of a stored one', 'MyErr 35', () => { const e = new MyErr('x', 35 * n); const l = [ e, null ]; throw l[0]; });
test('finally', 'Plain 36', () => { try { bad(35); } finally { bad(36 * n); } });
test('again', 'MyErr 37', () => { try { bad(37 * n); } catch (e) { if (e instanceof Plain) return 0; throw e; } });
test('cause', 'Plain 38', () => { try { bad(38 * n); } catch (e) { throw new MyErr('x', 0, e) && e; } });
test('null', 'object null', () => { throw null; });
test('built-in', 'object TypeError', () => null.x);
test('proxy', 'MyErr 39', () => new Proxy({}, { get() { return bad(39 * n); } }).a);
test('groupBy', 'Plain 40', () => Object.groupBy([ 1 ], () => bad(40 * n)));
test('assign', 'MyErr 41', () => Object.assign({}, { get a() { return bad(41 * n); } }));
test('object spread', 'Plain 42', () => ({ ...{ get a() { return bad(42 * n); } } }));
test('sort by text', 'MyErr 43', () => [ { toString() { return bad(43 * n); } }, 1 ].sort());
test('join', 'Plain 44', () => [ { toString() { return bad(44 * n); } }, 1 ].join());
test('map forEach', 'MyErr 45', () => new Map([ [ 1, 2 ] ]).forEach(() => bad(45 * n)));
test('new Map', 'Plain 46', () => new Map(it(() => bad(46 * n))));
test('find in typed array', 'MyErr 47', () => new Uint8Array(3).find(() => bad(47 * n)));
test('defineProperty', 'Plain 48', () => Object.defineProperty({}, 'x', { get() { return bad(48 * n); } }).x);
const later = [];
const wait = (name, want, p) => later.push(p.then(v => String(v), e => e instanceof MyErr ? 'MyErr ' + e.code : e instanceof Plain ? 'Plain ' + e.code : typeof e + ' ' + (e?.name ?? e)).then(got => { if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); } }));
const caught = async f => { try { return await f(); } catch (e) { return e instanceof MyErr ? 'MyErr ' + e.code : e instanceof Plain ? 'Plain ' + e.code : typeof e; } };
wait('async', 'MyErr 1', (async () => bad(n))());
wait('await', 'Plain 2', caught(async () => { await 1; bad(2 * n); }));
wait('reject', 'MyErr 3', caught(() => Promise.reject(new MyErr('x', 3 * n))));
wait('new Promise', 'Plain 4', caught(() => new Promise((_, no) => no(new Plain(4 * n)))));
wait('in new Promise', 'MyErr 5', caught(() => new Promise(() => bad(5 * n))));
wait('then', 'Plain 6', caught(() => Promise.resolve(1).then(() => bad(6 * n))));
wait('all', 'MyErr 7', caught(() => Promise.all([ 1, Promise.reject(new MyErr('x', 7 * n)) ])));
wait('race', 'Plain 8', caught(() => Promise.race([ Promise.reject(new Plain(8 * n)) ])));
wait('any', 'MyErr 9', Promise.any([ Promise.reject(new MyErr('x', 9 * n)) ]).catch(e => what(e.errors[0])));
wait('allSettled', 'Plain 10', Promise.allSettled([ Promise.reject(new Plain(10 * n)) ]).then(([ x ]) => what(x.reason)));
wait('thenable', 'MyErr 11', caught(() => ({ then(yes, no) { no(new MyErr('x', 11 * n)); } })));
wait('then throws', 'Plain 12', caught(() => ({ then() { bad(12 * n); } })));
wait('for await', 'MyErr 13', caught(async () => { for await (const x of (async function* () { yield 1; bad(13 * n); })()) await x; }));
wait('for await over promises', 'Plain 14', caught(async () => { for await (const x of [ Promise.reject(new Plain(14 * n)) ]) return x; }));
wait('async generator throw', 'MyErr 15', caught(async () => { const g = (async function* () { yield 1; })(); await g.next(); await g.throw(new MyErr('x', 15 * n)); }));
wait('withResolvers', 'Plain 16', caught(() => { const { promise, reject } = Promise.withResolvers(); reject(new Plain(16 * n)); return promise; }));
wait('try', 'MyErr 17', caught(() => Promise.try(() => bad(17 * n))));
wait('finally', 'Plain 18', caught(() => Promise.resolve().finally(() => bad(18 * n))));
wait('timer', 'MyErr 19', caught(() => new Promise((_, no) => setTimeout(() => no(new MyErr('x', 19 * n)), 1))));
wait('event', 'Plain 20', caught(() => { const t = new EventTarget(); return new Promise((_, no) => { t.addEventListener('x', () => no(new Plain(20 * n))); t.dispatchEvent(new Event('x')); }); }));
wait('fromAsync', 'MyErr 21', caught(() => Array.fromAsync([ 1 ], () => bad(21 * n))));
Promise.all(later).then(() => process.exit(failed ? 1 : 0));
