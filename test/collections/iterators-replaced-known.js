// the iterators of arrays, typed arrays, maps and sets replaced, then deleted
import assert from 'node:assert';

const one = Number(JSON.parse('1'));
const general = JSON.parse('[1]').map(() => ({
  loop(x) { const all = []; for (const v of x) all.push(String(v)); return all.join(';'); },
  spread: x => [ ...x ].map(String).join(';'),
  call(x) { return ((...all) => all.map(String).join(';'))(...x); },
  first(x) { const [ a ] = x; return String(a); },
  from: x => Array.from(x).map(String).join(';'),
  *over(x) { yield* x; },
  delegated(x) { const all = []; for (const v of this.over(x)) all.push(String(v)); return all.join(';'); },
  set: x => Array.from(new Set(x).keys(), String).join(';'),
  entries: x => JSON.stringify(Object.fromEntries(x))
}))[0];
const ways = [ 'loop', 'spread', 'call', 'from', 'delegated', 'set' ];
const all = (x, want) => {
  for (const k of ways) assert.strictEqual(general[k](x), want, k);
  assert.strictEqual(general.first(x), want.split(';')[0]);
};
const fails = x => { for (const k of [ 'loop', 'spread', 'call', 'first', 'delegated', 'set', 'entries' ]) assert.throws(() => general[k](x), TypeError, k); };
const replace = (proto, from, ...values) => {
  const old = proto[Symbol.iterator];
  proto[Symbol.iterator] = function* () { for (let i = 0; i < values.length; i++) yield values[i]; };
  return () => { Object.defineProperty(proto, Symbol.iterator, { value: old, writable: true, configurable: true }); };
};

const map = new Map([ [ 'a', one ] ]), set = new Set([ one, 2 ]), bytes = new Uint8Array([ one, 2 ]), halves = new Float64Array([ 0.5 ]);
for (let i = 0; i < 2; i++) {
  all(map, 'a,1');
  all(set, '1;2');
  all(bytes, '1;2');
  all(halves, '0.5');

  const maps = replace(Map.prototype, map, 'map', 'x');
  all(map, 'map;x');
  all(set, '1;2');
  maps();
  const sets = replace(Set.prototype, set, 'set');
  all(set, 'set');
  all(map, 'a,1');
  sets();
  // only of one kind
  const views = replace(Uint8Array.prototype, bytes, 'bytes', one);
  all(bytes, 'bytes;1');
  all(halves, '0.5');
  views();
}

const known = new Map([ [ 'a', one ] ]), numbers = new Set([ one, 2 ]), pixels = new Uint8Array([ one, 2 ]);
const pairs = () => { let s = ''; for (const [ k, v ] of known) s += k + v; return s; };
const sum = () => { let n = 0; for (const v of numbers) n += v; return n; };
const bright = () => { let n = 0; for (const v of pixels) n += v; return n; };
assert.strictEqual(pairs() + sum() + bright(), 'a133');
// only ever copied
const names = new Map([ [ 'a', one ] ]), sizes = new Set([ one, 2 ]);
const copied = () => { const a = new Map(names), b = new Set(sizes); return `${typeof [ ...a.values() ][0]} ${a.size} ${typeof [ ...b.keys() ][0]} ${b.size}`; };
assert.strictEqual(copied(), 'number 1 number 2');
const back = [ replace(Map.prototype, known, [ 'b', 7 ]), replace(Set.prototype, numbers, 70), replace(Uint8Array.prototype, pixels, 700) ];
assert.strictEqual(pairs() + sum() + bright(), 'b770700');
for (const f of back) f();
back.push(replace(Map.prototype, names, [ 'b', 'text' ]), replace(Set.prototype, sizes, 'text'));
assert.strictEqual(copied(), 'string 1 string 1');
for (const f of back.slice(3)) f();
assert.strictEqual(pairs() + sum() + bright(), 'a133');

delete Map.prototype[Symbol.iterator];
delete Set.prototype[Symbol.iterator];
fails(map);
fails(set);
assert.throws(pairs, TypeError);
assert.throws(sum, TypeError);
console.log('ok');
