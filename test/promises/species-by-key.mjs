// the species of Promise changed in ways that are harder to follow
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
class Own extends Promise {}
const p = Promise.resolve({ v: 1 }), key = [ 'species' ][Number(process.argv.length < 0)], P = [ Promise, Own ][Number(process.argv.length < 0)];
say(p.then(x => x) instanceof Own, p.finally(() => 0) instanceof Own);
Object.defineProperty(P, Symbol[key], { configurable: true, get: () => Own }); say(p.then(x => x) instanceof Own, p.catch(x => x) instanceof Own);
delete P[Symbol[key]]; say(p.then(x => x) instanceof Own);
const q = Promise.resolve(3); q.constructor = Own; say(q.then(x => x) instanceof Own, q.finally(() => 0) instanceof Own);
const r = Promise.resolve(4); r.constructor = { [Symbol.species]: Own }; say(r.then(x => x) instanceof Own);
Object.assign(Promise.prototype, { constructor: Own }); say(Promise.resolve(1).then(x => x) instanceof Own, (async () => 1)().then(x => x) instanceof Own);

const want = [
  'false false',
  'true true',
  'false',
  'false false',
  'true',
  'false false'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
