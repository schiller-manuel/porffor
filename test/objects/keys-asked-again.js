// one key looked up twice in the same object, with all that can happen to it in between, and a Map as the model. takes a seed
const seed0 = +(process.argv[2] ?? 1);
let s = seed0 * 2654435761 >>> 0;
const rnd = n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % n; };
const fail = m => { throw new Error(m + ' (seed ' + seed0 + ')'); };
const same = (got, want, what) => { if (!Object.is(got, want)) fail(what + ': ' + String(got) + ' instead of ' + String(want)); };
const texts = [], symbol = Symbol('s');
for (let i = 0; i < 400; i++) texts.push([ '', 'k', 'item-', '2024-01-', 'a text that is long ' ][i % 5] + (i * 7919 % 10007).toString(36));
// only indexes, most of them as texts: they have places of their own in the object
let dense = false;
const some = i => dense && rnd(60) ? String(i) : texts[i];
// a new text each time
const key = n => { if (dense) return rnd(8) ? String(rnd(n)) : rnd(n); const k = texts[rnd(n)]; switch (rnd(16)) { case 0: return symbol; case 1: return rnd(n); case 2: return String(rnd(n)); case 3: return k; default: return k.slice(0, 1) + k.slice(1); } };
const norm = k => typeof k === 'symbol' ? k : String(k);
let junk = [];
// what happens in between, mostly to the same key
const change = (o, m, k, n, read) => {
  const t = norm(k), other = key(n);
  switch (rnd(18)) {
    case 0: delete o[k]; m.delete(t); break;
    case 1: delete o[k]; o[k] = 'back'; m.delete(t); m.set(t, 'back'); break;
    case 2: delete o[other]; m.delete(norm(other)); break;
    case 3: delete o[other]; delete o[k]; o[other] = 'first'; o[k] = 'then'; m.delete(norm(other)); m.delete(t); m.set(norm(other), 'first'); m.set(t, 'then'); break;
    case 4: o[other] = { other }; m.set(norm(other), o[other]); break;
    case 5: for (let i = rnd(40); i >= 0; i--) { const t = some(i); o[t] = i; m.set(t, i); } break;
    case 6: for (const x of Object.keys(o)) if (rnd(3)) { delete o[x]; m.delete(x); } break;
    case 7: if (!rnd(8)) for (let i = 0; i < 12; i++) junk.push(new Array(9000).fill(i)); junk = []; break;
    case 8: { let v = 'got'; Object.defineProperty(o, k, { get: () => v, set(x) { v = x; }, enumerable: true, configurable: true }); m.set(t, 'got'); break; }
    case 9: Object.defineProperty(o, k, { value: 'defined', enumerable: true, writable: true, configurable: true }); m.set(t, 'defined'); break;
    case 10: o[k] = 'changed'; m.set(t, 'changed'); break;
    case 11: if (read && typeof t === 'string') read[t] = 'inherited'; break;
    case 12: if (read) delete read[t]; break;
    case 13: Object.assign(o, { [t]: 1, b: 2 }); m.set(t, 1); m.set('b', 2); break;
  }
};
const at = (m, t, read) => m.has(t) ? m.get(t) : read?.[t], among = (m, t, read) => m.has(t) || !!read && t in read;
function step(o, m, n, read) {
  const k = key(n), t = norm(k), what = 'after ' + String(k);
  switch (rnd(12)) {
    case 0: case 1: { const was = at(m, t, read); o[k] = (o[k] || 0) + 1; m.set(t, (was || 0) + 1); break; }
    case 2: { const was = among(m, t, read); if (!(k in o)) { change(o, m, k, n, read); o[k] = 'new'; m.set(t, 'new'); same(was, false, 'in ' + what); } else same(was, true, 'in ' + what); break; }
    case 3: { const was = m.has(t); if (!Object.hasOwn(o, k)) { o[k] = [ n ]; m.set(t, o[k]); same(was, false, 'own ' + what); } else { change(o, m, k, n, read); same(o[k], at(m, t, read), 'own then ' + what); } break; }
    case 4: { const was = at(m, t, read); o[k] ??= 'nothing'; if (was == null) m.set(t, 'nothing'); break; }
    case 5: if (o[k] !== undefined) { change(o, m, k, n, read); same(delete o[k], true, 'delete ' + what); m.delete(t); } break;
    case 6: { const v = o[k]; same(v, at(m, t, read), 'first ' + what); change(o, m, k, n, read); same(o[k], at(m, t, read), 'second ' + what); change(o, m, k, n, read); o[k] = v; m.set(t, v); break; }
    case 7: { const v = o[k], w = at(m, t, read); change(o, m, k, n, read); o[k] = (v ?? 0) + 'x'; m.set(t, (w ?? 0) + 'x'); break; }
    case 8: { if (Object.prototype.hasOwnProperty.call(o, k)) { delete o[k]; change(o, m, k, n, (m.delete(t), read)); } o[k] = 8; m.set(t, 8); break; }
    case 9: { const v = k in o; change(o, m, k, n, read); same(k in o, among(m, t, read), 'in twice ' + what); if (v) o[k] = 9; if (v) m.set(t, 9); break; }
    case 10: { const by = k; same(o[k], at(m, t, read), what); change(o, m, k, n, read); same(o[by], at(m, t, read), 'by another name ' + what); break; }
    default: same(o[k], at(m, t, read), what); same(o[k], at(m, t, read), 'again ' + what);
  }
}
function run(o, m, n, steps, read) {
  for (let i = 0; i < steps; i++) step(o, m, n, read);
  const order = [ ...m.keys() ], index = x => typeof x === 'string' && /^(0|[1-9]\d*)$/.test(x) && +x < 4294967295;
  const want = [ ...order.filter(index).sort((a, b) => a - b), ...order.filter(x => typeof x === 'string' && !index(x)) ];
  same(Object.keys(o).join(), want.join(), 'keys');
  for (const x of want) same(o[x], m.get(x), 'at the end ' + x);
}
for (let r = 0; r < 10; r++) {
  const n = [ 3, 8, 30, 90, 400 ][rnd(5)], steps = n * 6 + 200;
  dense = r % 2 === 1;
  switch (rnd(5)) {
    case 0: run(Object.create(null), new Map(), n, steps, null); break;
    case 1: { const read = {}; run(Object.create(read), new Map(), n, steps, read); break; }
    case 2: { const o = { a: 1, b: 2 }; delete o.a; run(o, new Map([ [ 'b', 2 ] ]), n, steps, null); break; }
    case 3: run({}, new Map(), n, steps, Object.prototype); for (const k of Object.keys(Object.prototype)) delete Object.prototype[k]; break;
    default: run({}, new Map(), n, steps, null);
  }
}
