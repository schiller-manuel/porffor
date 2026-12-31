// promises with a then of their own, which is called when others are resolved with them
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0, last = 0;
const test = (name, got, want) => { if (String(got) !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); } };
class Item { constructor(k) { this.k = k; } get twice() { return this.k * 2; } }

// by each way to put it there
const given = k => { const p = new Promise(r => r(k)); p.then = ok => { ok(new Item(k)); }; return p; };
const defined = k => { const p = new Promise(r => r(k)); Object.defineProperty(p, 'then', { value: ok => { ok(new Item(k + 1)); } }); return p; };
const got = k => { const p = new Promise(r => r(k)); Object.defineProperty(p, 'then', { get() { return ok => { ok(new Item(k + 2)); }; } }); return p; };
const assigned = k => { const p = new Promise(r => r(k)); Object.assign(p, { then(ok) { ok(new Item(k + 3)); } }); return p; };
const named = (k, name) => { const p = new Promise(r => r(k)); p[name] = ok => { ok(new Item(k + 4)); }; return p; };
const inherited = k => { const p = new Promise(r => r(k)); Object.setPrototypeOf(p, { __proto__: Promise.prototype, then(ok) { ok(new Item(k + 5)); } }); return p; };
class Mine extends Promise { then(ok, no) { return super.then(v => ok(new Item(v + 6)), no); } }
const own = k => new Mine(r => r(k));

test('given', (await new Promise(r => r(given(n)))).twice, '2');
test('defined', (await new Promise(r => r(defined(n)))).twice, '4');
test('got', (await new Promise(r => r(got(n)))).twice, '6');
test('assigned', (await new Promise(r => r(assigned(n)))).twice, '8');
test('named', (await new Promise(r => r(named(n, [ 'a', 'then' ][n])))).twice, '10');
test('inherited', (await new Promise(r => r(inherited(n)))).twice, '12');
test('own', (await new Promise(r => r(own(n)))).twice, '14');

// and to resolve with one
test('returned', (await (async () => given(n))()).twice, '2');
test('from then', (await Promise.resolve(1).then(() => given(n + 1))).twice, '4');
test('from catch', (await Promise.reject(1).catch(() => given(n + 2))).twice, '6');
test('from try', (await Promise.try(() => given(n + 3))).twice, '8');
test('race', (await Promise.race([ given(n + 4) ])).twice, '10');
test('all', (await Promise.all([ given(n + 5) ]))[0].twice, '12');
test('settled', (await Promise.allSettled([ given(n + 6) ]))[0].value.twice, '14');
const { promise, resolve } = Promise.withResolvers();
resolve(given(n + 7));
test('later', (await promise).twice, '16');

// before the program starts
const early = Promise.resolve(1), bad = Promise.resolve(2), thrown = Promise.resolve(3), none = Promise.resolve(4);
early.then = ok => { ok(new Item(n + 8)); };
bad.then = (ok, no) => { no(new Item(n + 9)); };
thrown.then = () => { throw new Item(n + 10); };
none.then = 'none';
test('early', (await new Promise(r => r(early))).twice, '18');
try { await new Promise(r => r(bad)); } catch (e) { test('fails', e.twice, '20'); }
try { await new Promise(r => r(thrown)); } catch (e) { test('throws', e.twice, '22'); }
Promise.prototype.then.call(new Promise(r => r(none)), p => { last = p === none ? p.then : p; });

// awaited it isn't asked
test('awaited', [ await given(n), await early, await bad, await thrown, await none, last ], '1,1,2,3,4,none');
process.exit(failed ? 1 : 0);
