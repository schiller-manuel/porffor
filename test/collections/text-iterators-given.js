// anything else that is done with what goes over a text finds the iterator of the language
const n = process.argv.length > 5 ? 2 : 1;
const is = (name, f, wanted) => {
  let r;
  try { r = f(); } catch (e) { r = e.constructor.name; }
  if (String(r) !== wanted) throw new Error(`${name}: ${r} instead of ${wanted}`);
};
const I = Symbol.iterator, word = k => 'abcdefghij'.slice(0, k * n), any = JSON.parse('{"text":"a\\ud83d\\ude00b","list":[1,2],"n":12}');
is('string', () => { const it = word(3)[I](); return String(it) + it + `${it}`; }, '[object String Iterator][object String Iterator][object String Iterator]');
is('json', () => { const it = word(3)[I](); return JSON.stringify(it) + JSON.stringify({ it, a: 1 }) + JSON.stringify([ it ]); }, '{}{"it":{},"a":1}[{}]');
is('tag', () => { const it = word(3)[I](); return Object.prototype.toString.call(it) + it[Symbol.toStringTag]; }, '[object String Iterator]String Iterator');
is('instanceof', () => { const it = word(3)[I](); return [ it instanceof Object, it instanceof String, it instanceof Iterator ].join(); }, 'true,false,true');
is('in', () => { const it = word(3)[I](); return [ 'next' in it, 'x' in it, I in it, 'return' in it ].join(); }, 'true,false,true,false');
is('keys', () => { const it = word(3)[I](); return Object.keys(it).length + Object.getOwnPropertyNames(it).length + Reflect.ownKeys(it).length + Object.keys({ ...it, a: 1 }).join(); }, '0a');
is('add field', () => { const it = word(3)[I](); it.foo = 7; return it.foo + it.next().value + (delete it.foo) + it.foo; }, '7atrueundefined');
is('own next', () => { const it = word(3)[I](); it.next = () => ({ done: true, value: 9 }); return it.next().value + [ ...it ].length; }, '9');
is('same next', () => word(3)[I]().next === 'x'[I]().next, 'true');
is('next of a list', () => { const t = word(3); return [ 1, 2 ].values().next.call(t[I]()); }, 'TypeError');
is('next of a text', () => { const t = word(3), { next } = 'xy'[I](); return next.call(t[I]()).value + next.name + next.length; }, 'anext0');
is('next of nothing', () => { const { next } = word(3)[I](); return next(); }, 'TypeError');
is('bind', () => { const it = word(3)[I](), next = it.next.bind(it); next(); return next().value; }, 'b');
is('named', () => { const it = word(3)[I](), k = [ 'next', 'foo' ][n - 1]; return it[k]().value; }, 'a');
is('helpers', () => { const it = ('a1b2' + n)[I](); it.next(); return it.map(x => x + x).filter(x => x > '1').take(3).toArray().join(); }, '11,bb,22');
is('iterator from', () => Iterator.from(word(3)[I]()).next().value + Iterator.from(word(2)).toArray().length, 'a2');
is('map key', () => { const it = word(3)[I](), m = new Map([ [ it, 5 ] ]); return m.get(it) + [ ...m.keys() ][0].next().value; }, '5a');
is('unknown list', () => { any.list.push(word(3)[I]()); return any.list[2].next().value + any.list.pop().next().value; }, 'ab');
is('unknown text', () => { const it = any.text[I](); it.next(); return it.next().value + [ ...it ].join(); }, '😀b');
is('no text', () => { const f = ''[I]; return [ ...f.call(any.n) ].join() + [ ...f.call(true) ].join('') + [ ...f.call({ toString: () => 'of' + n }) ].join() + [ ...f.call([ 1, n ]) ].join('.'); }, '1,2trueo,f,11.,.1');
is('no text, null', () => ''[I].call(null), 'TypeError');
is('text object', () => { const t = new String(word(3)), it = t[I](); it.next(); return it.next().value + [ ...Object(word(2)) ].join(); }, 'ba,b');
is('yield star', () => { const g = function* (t) { const it = t[I](); it.next(); yield* it; yield* t; yield* t[I](); }; return [ ...g(word(3)) ].join(''); }, 'bcabcabc');
is('from entries', () => { const f = function* (t) { for (const c of t[I]()) yield [ c, c.charCodeAt(0) ]; }; return JSON.stringify(Object.fromEntries(f(word(3)))); }, '{"a":97,"b":98,"c":99}');
is('freeze', () => { const it = Object.freeze(word(3)[I]()); return it.next().value + it.next().value + Object.isFrozen(it); }, 'abtrue');
is('proto', () => Object.getPrototypeOf(word(3)[I]()) === Object.getPrototypeOf('x'[I]()) && Object.getPrototypeOf(word(3)[I]()) !== Object.getPrototypeOf([][I]()), 'true');
(async () => {
  const it = (word(3) + '\u{1f600}z')[I](), seen = [];
  for (const x of it) { seen.push(x); await null; if (x === 'b') break; }
  for await (const x of it) seen.push(x);
  const shared = word(4)[I](), work = async id => { for (const x of shared) { seen.push(id + x); await null; } };
  await Promise.all([ work('1'), work('2') ]);
  is('waiting', () => seen.join(), 'a,b,c,\u{1f600},z,1a,2b,1c,2d');
})().catch(e => { console.error(e); process.exitCode = 1; });
