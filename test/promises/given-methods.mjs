// promises given methods of their own
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const p = Promise.resolve(1), q = Promise.resolve(2), r = Promise.resolve(3), s = Promise.resolve(4), any = [ p, q, r, s, { x: 1 } ];
p.toString = () => 'own'; q.valueOf = () => 42; r.toJSON = () => 'json'; Object.defineProperty(s, Symbol.toStringTag, { value: 'Tag' });
for (const x of any) say(String(x), `${x}`, x * 2, JSON.stringify([ x ]), JSON.stringify({ x }), Object.prototype.toString.call(x));
r.catch = () => 'caught'; say(r.catch(() => 0), await r); r.finally = 5; say(r.finally, typeof q.finally);
const names = [ 'status', 'value', 'then' ]; const t = Promise.resolve(5); for (const n of names.slice(0, 2)) t[n] = n; say(Object.keys(t).join(), t.status, t.value, await t);
t[names[2]] = f => f('mine'); say(await t);

const want = [
  'own own NaN [{}] {"x":{}} [object Promise]',
  '[object Promise] [object Promise] 84 [{}] {"x":{}} [object Promise]',
  '[object Promise] [object Promise] NaN ["json"] {"x":"json"} [object Promise]',
  '[object Tag] [object Tag] NaN [{}] {"x":{}} [object Tag]',
  '[object Object] [object Object] NaN [{"x":1}] {"x":{"x":1}} [object Object]',
  'caught 3',
  '5 function',
  'status,value status value 5',
  '5'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
