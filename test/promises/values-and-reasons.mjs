// what goes through promises: values, reasons and the functions that settle them
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
class Item { constructor(n) { this.n = n; } get twice() { return this.n * 2; } }
class Problem extends Error { constructor(m, item) { super(m); this.name = 'Problem'; this.item = item; } }
class Bare { constructor(why) { this.why = why; } toString() { return 'bare ' + this.why; } }
const tell = e => e instanceof Problem ? `${e.name}:${e.message}:${e.item?.twice}` : e instanceof Error ? `${e.constructor.name}:${e.message}` : e instanceof Bare ? 'B' + e.why : String(e);
const log = (...a) => say(...a);

const made = await new Promise((resolve, reject) => { resolve(new Item(4)); reject(new Problem('late', null)); resolve(new Item(5)); });
log('executor', made.twice, made instanceof Item);
try { await new Promise((_, reject) => reject(new Problem('no', new Item(3)))); } catch (e) { log('rejected', tell(e), e.item.n); }
try { await new Promise(() => { throw new Bare('thrown'); }); } catch (e) { log('threw', tell(e), `${e}`, e.why); }
try { await new Promise(r => { r(1); throw new Error('ignored'); }); log('settled first'); } catch (e) { log('never', e); }
try { await new Promise(null); } catch (e) { log('no function', e.constructor.name); }

let release, refuse;
const waits = new Promise((a, b) => { release = a; refuse = b; });
const order = [];
waits.then(v => order.push('then ' + v.twice));
(async () => { const v = await waits; order.push('await ' + v.n); return v; })().then(v => order.push('result ' + v.twice));
release(new Item(7));
refuse(new Problem('too late'));
await waits;
await null; await null; await null;
log(order.join());

log(await Promise.resolve(new Item(1)).then(x => new Item(x.n + 1)).then(x => { if (x.n) throw new Problem('from then', x); return x; }).catch(e => { log('caught', tell(e)); return new Item(9); }).finally(() => log('finally')).then(x => x.twice));
log(await Promise.reject(new Bare('r')).then(() => 'not', e => tell(e)));
log(await Promise.reject(new Item(2)).finally(() => { throw new Problem('replaces', new Item(6)); }).catch(tell));
log(await Promise.resolve(Promise.resolve(new Item(3))).then(x => x.twice), Promise.resolve(waits) === waits);
log(await Promise.resolve({ then(ok) { ok(new Item(8)); } }).then(x => x.twice));
log(await Promise.resolve({ then(_, no) { no(new Problem('thenable', new Item(1))); } }).catch(tell));
log(await new Promise(r => r(new Promise(q => setTimeout(() => q(new Item(11)), 1)))).then(x => x.twice));
log(await new Promise(r => r({ get then() { throw new Bare('getter'); } })).catch(tell));

const several = await Promise.allSettled([ new Item(1), Promise.resolve(new Item(2)), Promise.reject(new Problem('third', new Item(3))) ]);
log(several.map(x => x.status + ' ' + (x.status === 'fulfilled' ? x.value.twice : tell(x.reason))).join(), several.map(x => Object.keys(x).join('+')).join(), 'reason' in several[0], 'value' in several[2]);
log(await Promise.race([ new Promise(() => {}), Promise.resolve(new Item(5)), new Item(6) ]).then(x => x.twice));
log(await Promise.any([ Promise.reject(new Bare('a')), Promise.resolve(new Item(12)) ]).then(x => x.twice));
try { await Promise.any([ Promise.reject(new Bare('a')), Promise.reject(new Problem('b')) ]); } catch (e) { log(e.constructor.name, e.errors.map(tell).join()); }
try { await Promise.all([ 1, Promise.reject(new Problem('all', new Item(4))) ]); } catch (e) { log('all', tell(e)); }
const w = Promise.withResolvers();
setTimeout(w.resolve, 1, new Item(20));
log((await w.promise).twice, Object.keys(w).join());
const w2 = Promise.withResolvers();
w2.reject(new Bare('outside'));
log(await w2.promise.catch(tell));
log(await Promise.try((a, b) => new Item(a + b), 1, 2).then(x => x.twice), await Promise.try(() => { throw new Problem('tried', new Item(2)); }).catch(tell));

// errors of the runtime
log(await (async () => null.x)().catch(e => e.constructor.name), await Promise.resolve().then(() => undefined()).catch(e => e.constructor.name));
log(await (async (a) => { a.b.c = 1; })({}).catch(e => e instanceof TypeError));
// through several async functions
const deep = async n => { if (!n) throw new Problem('deep', new Item(21)); try { return await deep(n - 1); } catch (e) { e.item.n++; throw e; } finally { order.push(n); } };
log(await deep(3).catch(tell), order.slice(3).join());
// loops
let sum = 0;
for await (const x of [ Promise.resolve(new Item(1)), new Item(2), (async () => new Item(3))() ]) sum += x.twice;
log(sum);
try { for await (const x of [ Promise.reject(new Problem('in loop', new Item(5))) ]) log(x); } catch (e) { log(tell(e)); }

const want = [
  'executor 8 true',
  'rejected Problem:no:6 3',
  'threw Bthrown bare thrown thrown',
  'settled first',
  'no function TypeError',
  'then 14,await 7,result 14',
  'caught Problem:from then:4',
  'finally',
  '18',
  'Br',
  'Problem:replaces:12',
  '6 true',
  '16',
  'Problem:thenable:2',
  '22',
  'Bgetter',
  'fulfilled 2,fulfilled 4,rejected Problem:third:6 status+value,status+value,status+reason false false',
  '10',
  '24',
  'AggregateError Ba,Problem:b:undefined',
  'all Problem:all:8',
  '40 promise,resolve,reject',
  'Boutside',
  '6 Problem:tried:4',
  'TypeError TypeError',
  'true',
  'Problem:deep:48 1,2,3',
  '12',
  'Problem:in loop:10'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
