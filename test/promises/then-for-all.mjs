// `then` on Object.prototype and Array.prototype counts for everything that has them as prototype
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const calls = [], list = [ 1 ], plain = JSON.parse('{"a":1}'), typed = { a: 1 }, own = Object.create({ b: 1 });
const bare = Object.create(null), over = Object.create(bare);
bare.x = 1;
const then = function (resolve) { calls.push(Array.isArray(this) ? 'list' : Object.keys(this).join() || 'none'); resolve(calls.length); };
for (const proto of [ Array.prototype, Object.prototype ]) {
  Object.defineProperty(proto, 'then', { value: then, configurable: true, writable: true });
  const results = [ (async () => list)(), (async () => typed)(), Promise.resolve(plain), new Promise(ok => ok(own)) ];
  delete proto.then;
  const all = await Promise.all(results);
  say(all.map(x => typeof x).join(), calls.join());
  say(all[0] === list, all[1] === typed, all[2] === plain, all[3] === own);
}
// objects without a prototype don't have it
Object.prototype.then = then;
const before = calls.length, results = [ (async () => bare)(), (async () => over)(), Promise.resolve(bare) ];
delete Object.prototype.then;
const all = await Promise.all(results);
say(all[0] === bare, all[1] === over, all[2] === bare, all[0].x, all[1].x, calls.length - before);
say(await plain === plain, await typed === typed, calls.length - before);

const want = [
  'number,object,object,object list',
  'false true true true',
  'number,number,number,number list,list,a,a,none',
  'false false false false',
  'true true true 1 1 0',
  'true true 0'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
