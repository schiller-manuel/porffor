// like keys-asked-again.js, for objects with so few keys that they have a shape, and all that gives them another one or moves
// their values between two accesses. takes a seed
'use strict';
const seed0 = +(process.argv[2] ?? 1);
let s = seed0 * 2654435761 >>> 0;
const rnd = n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % n; };
const same = (got, want, what) => { if (!Object.is(got, want)) throw new Error(`${what}: ${String(got)} instead of ${String(want)} (seed ${seed0})`); };
const names = [ 'a', 'b', 'city', 'name-of-it', 'x1', 'é', 'twelve chars', 'thirteen char' ];
// the same texts again and again, or new ones each time
let kept = false;
const cut = k => kept ? k : k.slice(0, 1) + k.slice(1);
const values = [ 0, -0, NaN, 1.5, 'text', '', null, undefined, true, false, 3n, [ 1 ], { a: 1 } ];
let junk = [], read = 0;
const fails = (f, want, what) => { let name = 'nothing'; try { f(); } catch (e) { name = e.name; } same(name, want ? 'TypeError' : 'nothing', what); };
// o: the object, m: what it has to be, name to { v, fixed, get }
const change = (o, m, k) => {
  const other = cut(names[rnd(names.length)]), v = values[rnd(values.length)];
  switch (rnd(16)) {
    case 0: fails(() => { o[other] = v; }, m.get(other) ? m.get(other).fixed : m.shut, 'write'); if (m.get(other) ? !m.get(other).fixed : !m.shut) m.set(other, { v }); break;
    case 1: for (const x of names) if (!m.shut && !m.has(x)) { o[cut(x)] = x; m.set(x, { v: x }); } break;
    case 2: if (m.shut || m.get(k)?.fixed) break; Object.defineProperty(o, k, { get: () => (read++, v), configurable: true, enumerable: true }); m.set(k, { v, fixed: true, get: true }); break;
    case 3: if (m.shut || !m.has(k)) break; Object.defineProperty(o, k, { value: v, writable: false, configurable: true }); m.set(k, { v, fixed: true }); break;
    case 4: if (m.shut) break; Object.defineProperty(o, k, { value: v, writable: true, configurable: true, enumerable: true }); m.set(k, { v }); break;
    case 5: if (rnd(6)) break; Object.freeze(o); m.shut = m.frozen = true; for (const x of m.values()) x.fixed = true; break;
    case 6: if (rnd(6) || m.shut) break; Object.preventExtensions(o); m.shut = true; break;
    case 7: if (rnd(4) || m.frozen || !m.has(k)) break; same(delete o[k], true, 'delete'); m.delete(k); break;
    case 8: if (rnd(5)) break; for (let i = 0; i < 6; i++) junk.push(new Array(4000).fill(i)); junk = []; break;
  }
};
const own = (m, k) => m.get(k)?.v;
const step = (o, m, p, q) => {
  const k = cut(names[rnd(names.length)]), what = `seed ${seed0}, ${k}`, free = m => m.has(k) ? !m.get(k).fixed : !m.shut;
  switch (rnd(8)) {
    case 0: {
      const got = o[k]; same(got, own(m, k), what); change(o, m, k); same(o[k], own(m, k), 'again ' + what); change(o, m, k); same(o[k], own(m, k), 'a third time ' + what); break;
    }
    case 1: { same(o[k], own(m, k), what); change(o, m, k); fails(() => { o[k] = 'set'; }, !free(m), 'set ' + what); if (free(m)) m.set(k, { v: 'set' }); same(o[k], own(m, k), 'then ' + what); break; }
    case 2: if (typeof own(m, k) === 'bigint' || !free(m)) break; { const was = own(m, k); o[k] = (o[k] || 0) + 1; m.set(k, { v: (was || 0) + 1 }); break; }
    // two objects in turn
    case 3: { same(o[k], own(m, k), what); same(p[k], own(q, k), 'other ' + what); change(p, q, k); same(o[k], own(m, k), 'the first ' + what); same(p[k], own(q, k), 'the other ' + what); break; }
    case 4: { if (!free(m)) break; if (!o[k]) { o[k] = { n: 0 }; m.set(k, { v: o[k] }); } const was = o[k]; same(was, own(m, k), 'made ' + what); if (typeof was === 'object') { was.n = 1; same(o[k].n, 1, 'n of ' + what); } break; }
    case 5: { const has = k in o; same(has, m.has(k), 'in ' + what); change(o, m, k); if (has && free(m)) { o[k] = 7; m.set(k, { v: 7 }); } same(o[k], own(m, k), 'after in ' + what); break; }
    case 6: { const before = read, get = m.get(k)?.get ? 2 : 0; same(o[k], own(m, k), what); same(o[k], own(m, k), 'twice ' + what); same(read - before, get, 'times read ' + what); break; }
    default: { const x = o[k]; change(o, m, k); if (free(m)) { o[k] = x; m.set(k, { v: x }); } same(o[k], own(m, k), 'put back ' + what); }
  }
};
const made = [ () => ({}), () => Object.create(null), () => ({ a: 1 }), () => ({ b: 'b', a: -0 }), () => Object.create({ inherits: 1 }) ];
for (let r = 0; r < 120; r++) {
  kept = r % 2 === 1;
  const a = made[rnd(made.length)](), b = made[rnd(made.length)](), model = o => new Map(Object.keys(o).map(k => [ k, { v: o[k] } ])), m = model(a), n = model(b);
  for (let i = 0; i < 60; i++) { if (rnd(3)) step(a, m, b, n); else step(b, n, a, m); }
  same(Object.getOwnPropertyNames(a).join(), [ ...m.keys() ].join(), 'keys');
}
