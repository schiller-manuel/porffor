// functions of the language given a proxy that can be called
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const P = f => new Proxy(f, {}), t = (name, f) => { let r; try { r = f(); } catch (e) { r = e.name + ' ' + e.message; } say(name, typeof r === 'object' ? JSON.stringify(r) : String(r)); };
const id = P(x => x), two = P((a, b) => a - b), yes = P(() => true), add = P((a, b) => a + b);
const a = [ 3, 1, 2 ], ta = new Int8Array(a);
for (const [ n, l ] of [ [ 'array', a ], [ 'typed', ta ] ]) {
  for (const m of [ 'map', 'filter', 'forEach', 'some', 'every', 'find', 'findIndex', 'findLast', 'findLastIndex' ]) t(`${n}.${m}`, () => l[m](yes));
  t(`${n}.sort`, () => l.slice().sort(two));
  t(`${n}.toSorted`, () => l.toSorted(two));
  t(`${n}.reduce`, () => l.reduce(add));
  t(`${n}.reduceRight`, () => l.reduceRight(add));
}
t('flatMap', () => a.flatMap(id));
t('Array.from', () => Array.from(a, id));
t('Array.from iter', () => Array.from(new Set(a), id));
t('Int8Array.from', () => Int8Array.from(a, id));
t('Map.forEach', () => { let n = 0; new Map([ [ 1, 2 ] ]).forEach(P((v, k) => { n += v + k; })); return n; });
t('Set.forEach', () => { let n = 0; new Set([ 1, 2 ]).forEach(P((v, k) => { n += v + k; })); return n; });
t('groupBy', () => JSON.stringify(Object.groupBy(a, P(x => x % 2 ? 'odd' : 'even'))));
t('Map.groupBy', () => Map.groupBy(a, P(x => x % 2)).size);
t('replace', () => 'abc'.replace('b', P(x => x + x)));
t('replace re', () => 'abc'.replace(/[ab]/g, P(x => x + x)));
t('replaceAll', () => 'abcb'.replaceAll('b', P(x => x + x)));
t('stringify', () => JSON.stringify({ a: 1 }, P((k, v) => typeof v === 'number' ? v + 1 : v)));
t('toJSON', () => JSON.stringify({ toJSON: P(() => 7) }));
t('parse', () => JSON.parse('{"a":1}', P((k, v) => typeof v === 'number' ? v + 1 : v)));
t('toString', () => `${{ toString: P(() => 'text') }}`);
t('valueOf', () => +{ valueOf: P(() => 5) });
t('toPrimitive', () => +{ [Symbol.toPrimitive]: P(() => 6) });
t('call', () => Function.prototype.call.call(P(function () { return this.v; }), { v: 4 }));
t('apply', () => Reflect.apply(P(function (x) { return this.v + x; }), { v: 4 }, [ 1 ]));
t('bind', () => P(function (x) { return this.v + x; }).bind({ v: 4 }, 2)());
t('bind2', () => Function.prototype.bind.call(P(x => x), null, 8)());
t('getter', () => Object.defineProperty({}, 'x', { get: P(() => 9) }).x);
t('setter', () => { let s; const o = Object.defineProperty({}, 'x', { set: P(v => { s = v; }) }); o.x = 3; return s; });
t('defineGetter', () => { const o = {}; o.__defineGetter__('x', P(() => 9)); return o.x; });
t('iterator', () => { let n = 0; return [ ...{ [Symbol.iterator]: P(() => ({ next: P(() => ({ done: n++ > 1, value: n })) })) } ]; });
t('for of', () => { let n = 0, s = 0; for (const x of { [Symbol.iterator]: P(() => ({ next: P(() => ({ done: n++ > 1, value: n })), return: P(() => ({})) })) }) { s += x; if (s > 1) break; } return s; });
t('it.map', () => [ ...a.values().map(id) ]);
t('it.filter', () => [ ...a.values().filter(yes) ]);
t('it.flatMap', () => [ ...a.values().flatMap(P(x => [ x, x ])) ]);
t('it.reduce', () => a.values().reduce(add));
t('it.forEach', () => { let n = 0; a.values().forEach(P(x => { n += x; })); return n; });
t('it.some', () => a.values().some(yes));
t('hasInstance', () => ({}) instanceof { [Symbol.hasInstance]: P(() => true) });
t('instanceof', () => new (P(class A {}))() instanceof Object);
t('extends', () => { class A { x = 1; } class B extends P(A) {} return new B().x; });
t('construct', () => Reflect.construct(P(class A { x = 2; }), []).x);
t('newTarget', () => Reflect.construct(class A { x = 2; }, [], P(class C {})).x);
t('FinalizationRegistry', () => typeof new FinalizationRegistry(P(() => {})));
t('typeof', () => typeof id);
t('symbol fns', () => 'abc'.replace({ [Symbol.replace]: P(() => 'r') }, '') + 'abc'.match({ [Symbol.match]: P(() => 'm') }) + 'abc'.split({ [Symbol.split]: P(() => 's') }) + 'abc'.search({ [Symbol.search]: P(() => 'f') }));
t('exec', () => { const r = /x/; r.exec = P(() => null); return r.test('x'); });
t('species', () => { const b = [ 1, 2 ]; b.constructor = { [Symbol.species]: P(Array) }; return b.map(x => x); });
t('proxy trap', () => new Proxy({}, { get: P(() => 'got') }).x);
t('queueMicrotask', () => queueMicrotask(P(() => say('micro'))));
t('setTimeout', () => typeof setTimeout(P(() => say('timer')), 1));
t('new Promise', () => { new Promise(P((ok) => ok(1))).then(P(x => say('then', x))); new Promise((ok, no) => no(2)).catch(P(x => say('catch', x))); Promise.resolve().finally(P(() => say('finally'))); });
t('Array.fromAsync', () => { Array.fromAsync([ 1, 2 ], P(x => x + 1)).then(x => say('fromAsync', x.join())); });
t('Promise.try', () => { Promise.try(P(() => 5)).then(x => say('try', x)); });

const want = [
  'array.map [true,true,true]',
  'array.filter [3,1,2]',
  'array.forEach undefined',
  'array.some true',
  'array.every true',
  'array.find 3',
  'array.findIndex 0',
  'array.findLast 2',
  'array.findLastIndex 2',
  'array.sort [1,2,3]',
  'array.toSorted [1,2,3]',
  'array.reduce 6',
  'array.reduceRight 6',
  'typed.map {"0":1,"1":1,"2":1}',
  'typed.filter {"0":3,"1":1,"2":2}',
  'typed.forEach undefined',
  'typed.some true',
  'typed.every true',
  'typed.find 3',
  'typed.findIndex 0',
  'typed.findLast 2',
  'typed.findLastIndex 2',
  'typed.sort {"0":1,"1":2,"2":3}',
  'typed.toSorted {"0":1,"1":2,"2":3}',
  'typed.reduce 6',
  'typed.reduceRight 6',
  'flatMap [3,1,2]',
  'Array.from [3,1,2]',
  'Array.from iter [3,1,2]',
  'Int8Array.from {"0":3,"1":1,"2":2}',
  'Map.forEach 3',
  'Set.forEach 6',
  'groupBy {"odd":[3,1],"even":[2]}',
  'Map.groupBy 2',
  'replace abbc',
  'replace re aabbc',
  'replaceAll abbcbb',
  'stringify {"a":2}',
  'toJSON 7',
  'parse {"a":2}',
  'toString text',
  'valueOf 5',
  'toPrimitive 6',
  'call 4',
  'apply 5',
  'bind 6',
  'bind2 8',
  'getter 9',
  'setter 3',
  'defineGetter 9',
  'iterator [1,2]',
  'for of 3',
  'it.map [3,1,2]',
  'it.filter [3,1,2]',
  'it.flatMap [3,3,1,1,2,2]',
  'it.reduce 6',
  'it.forEach 6',
  'it.some true',
  'hasInstance true',
  'instanceof true',
  'extends 1',
  'construct 2',
  'newTarget 2',
  'FinalizationRegistry object',
  'typeof function',
  'symbol fns rmsf',
  'exec false',
  'species [1,2]',
  'proxy trap got',
  'queueMicrotask undefined',
  'setTimeout object',
  'new Promise undefined',
  'Array.fromAsync undefined',
  'Promise.try undefined',
  'micro',
  'then 1',
  'catch 2',
  'finally',
  'try 5',
  'fromAsync 2,3',
  'timer'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
