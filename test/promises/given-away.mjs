// promises that go where nothing is known about them, with what they were rejected with
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const run = process.argv.length > 0;
class Item { constructor(n) { this.n = n; } get twice() { return this.n * 2; } }
class Problem extends Error { constructor(m, item) { super(m); this.item = item; } }
class Other { constructor(a, b) { this.a = a; this.b = b; } }
const log = (...a) => say(...a);
const box = JSON.parse('{"list":[],"o":{}}');
const tell = e => e.message + ' ' + e.item.twice;
// the method comes from somewhere unknown
box.p = Promise.reject(new Problem('one', new Item(1)));
const take = box.p[run ? 'catch' : 'then'];
log(await take.call(box.p, e => tell(e)));
const { then } = box.p;
log(await then.call(box.p, null, e => tell(e)));
const mine = Promise.reject(new Problem('two', new Item(2)));
log(await take.call(mine, e => tell(e)), await then.call(mine, null, tell));
log(await Reflect.apply(Reflect.get(mine, run ? 'then' : 'x'), mine, [ null, tell ]));
log(await Object.getOwnPropertyDescriptor(Promise.prototype, run ? 'catch' : 'x').value.call(mine, tell));
// async functions only unknown code calls
box.o.f = async n => { if (n) throw new Problem('three', new Item(n)); return new Other(1, 2); };
log(await box.o[run ? 'f' : 'g'](3).catch(e => tell(e)), (await box.o.f(0)).b);
log((await Promise.allSettled([ 4, 0 ].map(box.o.f))).map(x => x.status + (x.reason ? tell(x.reason) : x.value.a)).join());
const names = [ 'then', 'catch', 'finally' ];
for (const k of names) await box.o.f(5)[k](x => log(k, 'got', x ? tell(x) : x), e => log(k, 'second', tell(e))).catch(e => log(k, 'left', tell(e)));
// arrays of promises, natives without a model
box.list.push(Promise.reject(new Problem('listed', new Item(6))), Promise.resolve(new Other(3, 4)));
log((await Promise.allSettled(box.list)).map(x => x.reason ? tell(x.reason) : x.value.b).join());
log(await Promise.any([ box.list[0], mine ]).catch(e => e.errors.map(tell).join()));
log(await Promise.all(new Set([ mine ])).catch(tell), await Promise.race(new Set([ mine ])).catch(tell));
log(await Array.fromAsync([ mine ]).catch(tell));
// itself
const own = new Promise(r => setTimeout(() => r(own), 1));
log(await own.catch(e => e instanceof TypeError));
const again = Promise.resolve(1).then(() => again);
log(await again.catch(e => e.constructor.name));
let outer; const loop = new Promise(r => { outer = r; }); outer(loop);
try { await loop; } catch (e) { log(e.name); }
// iterators
async function* gen() { try { yield new Item(7); yield new Other(5, 6); throw new Problem('generator', new Item(8)); } finally { log('closing'); } }
try { for await (const x of gen()) log(x.twice, x.b); } catch (e) { log(tell(e)); }
const it = gen();
log((await it.next()).value.twice, await it.throw(new Problem('thrown in', new Item(9))).catch(tell), (await it.next()).done);
const inner = { [Symbol.asyncIterator]() { return { next: async () => { throw new Problem('next', new Item(10)); } }; } };
try { for await (const x of inner) log(x); } catch (e) { log(tell(e)); }
const sync = { *[Symbol.iterator]() { yield Promise.reject(new Problem('in sync', new Item(11))); } };
try { for await (const x of sync) log(x); } catch (e) { log(tell(e)); }
// thenables made of classes
class Later { constructor(v, bad) { this.v = v; this.bad = bad; } then(ok, no) { if (this.bad) no(new Problem('later', this.v)); else ok(this.v); } }
log((await new Later(new Item(12))).twice);
try { await new Later(new Item(13), true); } catch (e) { log(tell(e)); }
log(await Promise.resolve(1).then(() => new Later(new Item(14), true)).catch(tell));
log(await (async () => new Later(new Item(15), true))().catch(tell), await new Promise(r => r(new Later(new Item(16), true))).catch(tell));
log(await Promise.all([ new Later(new Item(17), true) ]).catch(tell), (await Promise.all([ new Later(new Item(18)) ]))[0].twice);

const want = [
  'one 2',
  'one 2',
  'two 4 two 4',
  'two 4',
  'two 4',
  'three 6 2',
  'rejectedthree 8,fulfilled1',
  'then second three 10',
  'catch got three 10',
  'finally got undefined',
  'finally left three 10',
  'listed 12,4',
  'listed 12,two 4',
  'two 4 two 4',
  'two 4',
  'true',
  'TypeError',
  'TypeError',
  '14 undefined',
  'undefined 6',
  'closing',
  'generator 16',
  'closing',
  '14 thrown in 18 true',
  'next 20',
  'in sync 22',
  '24',
  'later 26',
  'later 28',
  'later 30 later 32',
  'later 34 36'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
