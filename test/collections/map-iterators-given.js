// anything else that is done with what goes over a map or set finds the iterator of the language
const n = process.argv.length > 5 ? 2 : 1;
const is = (name, f, wanted) => {
  let r;
  try { r = f(); } catch (e) { r = e.constructor.name; }
  if (String(r) !== wanted) throw new Error(`${name}: ${r} instead of ${wanted}`);
};
const map = k => { const m = new Map(); for (let i = 0; i < k + n; i++) m.set('k' + i, i * 2); return m; };
const set = k => { const s = new Set(); for (let i = 0; i < k + n; i++) s.add(i * 2); return s; };
const any = JSON.parse('{"a":[1,2,3]}');
is('string', () => { const it = map(2).keys(); return String(it) + `${set(1).values()}`; }, '[object Map Iterator][object Set Iterator]');
is('tag', () => { const a = map(1).values(), b = set(1).entries(); return Object.prototype.toString.call(a) + a[Symbol.toStringTag] + b[Symbol.toStringTag]; }, '[object Map Iterator]Map IteratorSet Iterator');
is('json', () => JSON.stringify(map(1).values()) + JSON.stringify({ it: set(1).values() }), '{}{"it":{}}');
is('instanceof', () => { const it = map(1).keys(); return [ it instanceof Object, it instanceof Map, it instanceof Iterator ].join(); }, 'true,false,true');
is('in', () => { const it = map(1).keys(); return [ 'next' in it, 'size' in it, Symbol.iterator in it, 'return' in it ].join(); }, 'true,false,true,false');
is('typeof', () => { const it = set(1).keys(); return typeof it + typeof it.next + typeof it.return; }, 'objectfunctionundefined');
is('keys', () => { const it = map(1).keys(); return Object.keys(it).length + Object.getOwnPropertyNames(it).length + Reflect.ownKeys(it).length; }, '0');
is('copy', () => Object.keys({ ...map(1).keys(), a: 1 }).join(), 'a');
is('proto', () => [ Object.getPrototypeOf(map(1).keys()) === Object.getPrototypeOf(new Map().entries()), Object.getPrototypeOf(set(1).keys()) === Object.getPrototypeOf(new Map().entries()) ].join(), 'true,false');
is('has', () => { const it = map(1).keys(); return it.hasOwnProperty('next') || Object.hasOwn(it, 'next'); }, 'false');
is('same next', () => { const m = map(1); return [ m.keys().next === m.values().next, m.keys().next === set(1).keys().next ].join(); }, 'true,false');
is('self', () => { const it = map(1).values(); return it[Symbol.iterator]() === it; }, 'true');
is('add field', () => { const it = map(1).values(); it.foo = 7; return it.foo + it.next().value + delete it.foo + it.foo; }, 'NaN');
is('own next', () => { const it = map(1).values(); it.next = () => ({ done: true, value: 9 }); return it.next().value + [ ...it ].length; }, '9');
is('for in', () => { let s = ''; for (const k in set(1).values()) s += k; return s; }, '');
is('freeze', () => { const it = Object.freeze(map(2).values()); return it.next().value + it.next().value + Object.isFrozen(it); }, '3');
is('throw', () => { try { throw map(2).keys(); } catch (e) { return e.next().value; } }, 'k0');
is('weak', () => { const it = map(1).keys(), w = new WeakMap([ [ it, 5 ] ]); return w.get(it); }, '5');
is('map key', () => { const it = set(1).values(), m = new Map([ [ it, 5 ] ]); return m.get(it) + [ ...m.keys() ][0].next().value; }, '5');
is('set', () => { const s = new Set(); s.add(map(3).values()); let r = 0; for (const it of s) r += [ ...it ].length; return r; }, '4');
is('in map', () => { const m = new Map(); for (const k of [ 'a', 'b' ]) m.set(k, map(3).values()); m.get('a').next(); return m.get('a').next().value + ' ' + m.get('b').next().value; }, '2 0');
is('named', () => { const it = map(1).values(), k = [ 'next', 'foo' ][n - 1]; return it[k]().value; }, '0');
is('another next', () => { const a = map(1), b = map(2); return a.keys().next.call(b.values()).value; }, '0');
is('next of another kind', () => map(1).keys().next.call(set(1).values()), 'TypeError');
is('next of a list', () => set(1).keys().next.call([ 1 ].values()), 'TypeError');
is('call wrong', () => map(1).keys().next.call({}), 'TypeError');
is('call undefined', () => { const { next } = set(1).keys(); return next(); }, 'TypeError');
is('bind', () => { const it = map(2).values(), next = it.next.bind(it); next(); return next().value; }, '2');
is('next.name', () => { const { next } = map(1).values(); return next.name + next.length; }, 'next0');
is('proxy', () => { const p = new Proxy(map(1).values(), {}); return typeof p + ('next' in p); }, 'objecttrue');
is('calculated', () => { const it = map(1).values(); return [ -it, it + 1, it * 1, it | 0 ].join(); }, 'NaN,[object Map Iterator]1,NaN,0');
is('join', () => [ set(1).values(), 1 ].join(), '[object Set Iterator],1');
is('unknown list', () => { any.a.push(map(1).keys()); return any.a.pop().next().value; }, 'k0');
is('either gen', () => { const it = n > 1 ? map(1).values() : (function* () { yield 1; yield 2; })(); it.next(); return it.next().value; }, '2');
is('from entries', () => { const it = map(3).entries(); it.next(); return JSON.stringify(Object.fromEntries(it)); }, '{"k1":2,"k2":4,"k3":6}');
is('helpers', () => set(4).values().map(x => x + 1).filter(x => x > 1).toArray().join(), '3,5,7,9');
is('take', () => { const m = map(4), it = m.keys(); it.next(); return [ ...it.take(2) ].join() + it.next().value; }, 'k1,k2k3');
is('iterator from', () => Iterator.from(map(1).keys()).next().value, 'k0');
is('constructor', () => typeof map(1).keys().constructor, 'function');
is('assign', () => { const it = Object.assign(map(1).values(), { x: 5 }); return it.x + it.next().value; }, '5');
is('yield star', () => { const g = function* (m) { const it = m.keys(); it.next(); yield* it; yield* m.values(); }; return [ ...g(map(3)) ].join(); }, 'k1,k2,k3,0,2,4,6');
is('yield star changes it', () => { const m = map(3), g = function* () { yield* m.keys(); }, r = []; for (const k of g()) { r.push(k); m.delete(k); if (r.length < 6) m.set('n' + r.length, 1); } return r.join(); }, 'k0,k1,k2,k3,n1,n2,n3,n4,n5');
is('typed from', () => { const it = set(4).values(); it.next(); return Uint8Array.from(it).join() + new Uint8Array(map(2).values()).length; }, '2,4,6,83');
is('sub map', () => { class M extends Map { } const m = new M([ [ 1, 2 ], [ 3, n ] ]), it = m.values(); it.next(); return it.next().value + [ ...new M(m).keys() ].length; }, '3');
is('sub set', () => { class S extends Set { values() { return [ 5, 6 ].values(); } } const s = new S([ 1, n ]), it = s.values(); it.next(); return it.next().value + s.keys().next().value + [ ...s ].length; }, '8');
is('another prototype', () => { const m = map(2); Object.setPrototypeOf(m, null); const it = Map.prototype.keys.call(m); it.next(); return it.next().value; }, 'k1');
is('async', () => { const it = map(1).values(); return typeof it[Symbol.asyncIterator] + [ ...it ].length; }, 'undefined2');
is('either set', () => { const s = n > 1 ? map(2) : set(3), it = s.values(); it.next(); return it.next().value; }, '2');
is('own keys', () => { const m = map(2); m.keys = () => [ 7, 8 ].values(); const it = m.keys(); it.next(); return it.next().value + m.values().next().value; }, '8');
(async () => {
  const m = map(4), it = m.keys(), seen = [];
  for (const x of it) { seen.push(x); await null; if (x === 'k1') break; }
  m.delete('k2');
  for await (const x of it) { seen.push(x); if (seen.length < 7) m.set('n' + seen.length, 1); }
  const shared = set(3).values(), work = async id => { for (const x of shared) { seen.push(id + x); await null; } };
  await Promise.all([ work('a'), work('b') ]);
  is('waiting', () => seen.join(), 'k0,k1,k3,k4,n3,n4,n5,n6,a0,b2,a4,b6');
})().catch(e => { console.error(e); process.exitCode = 1; });
