// bound functions given methods that are asked when they become text
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const f = () => 0, b = f.bind(null), c = f.bind(null), d = f.bind(null);
b.toString = () => 'own'; c.valueOf = () => 42; d.toJSON = () => 'json';
say(String(b), `${b}`, c * 2, JSON.stringify([ d ]), JSON.stringify({ d }));
b[Symbol.toPrimitive] = () => 'prim'; say(`${b}`);

const want = [
  'own own 84 ["json"] {"d":"json"}',
  'prim'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
