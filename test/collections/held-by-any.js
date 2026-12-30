// maps and sets called through values that can be other things too
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
class Point { constructor(x) { this.x = x; } add(n) { return new Point(this.x + n); } get(k) { return k + this.x; } has() { return 'point'; } set(k, v) { this.x = v; return this; } delete() { return 'gone'; } forEach(f) { f(this.x, 'x', this); } }
const key = { id: 1 }, other = { id: 2 };
const all = [ new Map([ [ key, new Point(1) ], [ 'b', 2 ] ]), new Set([ key, 3 ]), new WeakMap([ [ key, new Point(5) ] ]), new WeakSet([ key ]), new Point(9) ];
const kinds = all.map(x => x.constructor.name);
for (let n = 0; n < all.length; n++) {
  const x = all[n];
  const got = x.get ? x.get(key) : undefined;
  say(kinds[n], String(x.has(key)), String(x.has(other)), typeof got, got instanceof Point ? got.x : 'none');
  if (x.forEach) { const seen = []; x.forEach((v, k) => seen.push(typeof v === 'object' ? v.id ?? v.x : v, typeof k === 'object' ? k.id : k)); say(seen.join()); }
  if (x.set) { x.set(other, new Point(n)); const after = x.get(other); say(typeof after, after instanceof Point ? after.x + 1 : 'none'); }
  if (x.add) { const r = x.add(n > 3 ? 1 : other); say(r === x, r.constructor.name, String(r.has(other))); }
  say(String(x.delete(key)), String(x.has(key)), x.size ?? 'no size');
}
const pick = n => n === 0 ? all[0] : n === 1 ? all[1] : [ 1, 2 ];
for (let n = 0; n < 3; n++) { const x = pick(n); say([ ...x.keys() ].map(k => typeof k).join(), [ ...x.entries() ].map(e => e.length).join(), [ ...x ].length); }
// what can't be gone over
const tries = [ () => [ ...Math ], () => { for (const x of parseInt) say(x); }, () => new Set(JSON), () => { const [ a ] = Array; return a; }, () => Array.from(Math).length, () => new Map(Object), () => Object.fromEntries(isNaN) ];
for (const f of tries) try { say('gave', String(f())); } catch (e) { say(e instanceof TypeError); }
Math[Symbol.iterator] = function* () { yield 1; yield 2; };
say([ ...Math ].join(), Math.max(...Math));

const want = [
  'Map true false object 1',
  '1,1,2,b',
  'object 1',
  'true false 2',
  'Set true false undefined none',
  '1,1,3,3',
  'true Set true',
  'true false 2',
  'WeakMap true false object 5',
  'object 3',
  'true false no size',
  'WeakSet true false undefined none',
  'true WeakSet true',
  'true false no size',
  'Point point point string none',
  '9,x',
  'string none',
  'false Point point',
  'gone point no size',
  'string,object 2,2 2',
  'number,object 2,2 2',
  'number,number 2,2 2',
  'true',
  'true',
  'true',
  'true',
  'gave 0',
  'true',
  'true',
  '1,2 2'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
