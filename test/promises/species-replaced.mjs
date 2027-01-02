// the species of Promise itself changed
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const seen = []; class Own extends Promise {}
const p = Promise.resolve({ v: 1 });
say(p.then(x => x) instanceof Own);
Object.defineProperty(Promise, Symbol.species, { get() { seen.push('species'); return Own; } });
const r = p.then(x => { x.v++; return x; }); say(r instanceof Own, seen.join()); await r; say((await p).v);
Object.defineProperty(Promise, Symbol.species, { value: undefined }); say(p.then(x => x) instanceof Own);
Promise.prototype.constructor = Own; say(p.then(x => x) instanceof Own);

const want = [
  'false',
  'true species',
  '2',
  'false',
  'false'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
