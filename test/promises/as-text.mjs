// promises made text or numbers
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const p = Promise.resolve(1), any = [ p, { x: 1 }, 'a', 3 ];
for (const a of any) say(String(a), `${a}`, a + '', isNaN(a), Object.prototype.toString.call(a), [ a ].join());
Promise.prototype.toString = function () { return 'mine ' + (this === p); };
for (const a of any) say(String(a), `${a}`, a + '');
p.toString = () => 'own'; for (const a of any) say(String(a), `${a}`);
Promise.prototype[Symbol.toPrimitive] = hint => 'prim ' + hint; for (const a of any) say(String(a), `${a}`, a + '', +a);
const q = Promise.resolve(2); q.valueOf = () => 42; q[Symbol.toPrimitive] = undefined; say(q * 2, `${q}`);

const want = [
  '[object Promise] [object Promise] [object Promise] true [object Promise] [object Promise]',
  '[object Object] [object Object] [object Object] true [object Object] [object Object]',
  'a a a true [object String] a',
  '3 3 3 false [object Number] 3',
  'mine true mine true mine true',
  '[object Object] [object Object] [object Object]',
  'a a a',
  '3 3 3',
  'own own',
  '[object Object] [object Object]',
  'a a',
  '3 3',
  'prim string prim string prim default NaN',
  '[object Object] [object Object] [object Object] NaN',
  'a a a NaN',
  '3 3 3 3',
  '84 mine false'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
