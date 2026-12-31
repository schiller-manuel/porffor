// other classes' species mean nothing for promises, their own do
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
class Buf extends Uint8Array { static get [Symbol.species]() { say('asked Buf'); return Uint8Array; } }
const b = new Buf(4); say(b.map(x => x + 1) instanceof Buf);
const p = Promise.resolve({ v: 1 }); const r = p.then(x => (x.v++, x)); say(r instanceof Promise, r.constructor === Promise);
await r; say((await p).v);
class Mine extends Promise { static get [Symbol.species]() { return Promise; } }
const m = new Mine(f => f(5)); say(m instanceof Mine, m.then(x => x) instanceof Mine, await m);
class Own extends Promise {} const o = Own.resolve(1); say(o.then(x => x) instanceof Own, o.catch(x => x) instanceof Own, o.finally(() => 0) instanceof Own);
const q = Promise.resolve(7); q.constructor = Own; say(q.then(x => x) instanceof Own, await q);
const s = Promise.resolve(8); s.constructor = { [Symbol.species]: function (f) { say('made'); return new Own(f); } }; say(s.then(x => x) instanceof Own);

const want = [
  'asked Buf',
  'false',
  'true true',
  '2',
  'true false 5',
  'true true true',
  'true 7',
  'made',
  'true'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
