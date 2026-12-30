// copies under names only known at run time take over symbols and what prototypes have
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
{
  const s1 = Symbol('one'), s2 = Symbol('two');
  const helpers = { [s1]: 'one', [s2]: 'two', plain: 1 };
  const names = {};
  function register(h) { Object.getOwnPropertySymbols(h).forEach(s => { names[s] = h[s]; }); }
  register(helpers);
  say(names[s1], names[s2]);
}
{
  const s1 = Symbol('one'), s2 = Symbol('two');
  const helpers = { [s1]: 'one', [s2]: 'two', plain: 1 };
  for (const s of Object.getOwnPropertySymbols(helpers)) say(helpers[s]);
  const list = [ s1, s2 ];
  for (const s of list) say(helpers[s]);
  const names = {};
  for (const s of list) names[s] = 5;
  say(names[s1], names[s2]);
  const other = {};
  for (const s of Object.getOwnPropertySymbols(helpers)) other[s] = 6;
  say(other[s1], other[s2]);
  for (const s of Object.getOwnPropertySymbols(other)) say(s === s1, s === s2, other[s]);
}
{
  class A { constructor() { this.x = 1; } m() { return 5; } }
  const a = new A(), out = {};
  for (const k of [ 'x', 'm' ].concat(process.argv.slice(9))) out[k] = a[k];
  say(typeof out.m, out.x);
  const out2 = {};
  for (const k of [ 'x', 'toString' ].concat(process.argv.slice(9))) out2[k] = a[k];
  say(typeof out2.toString, out2.toString === Object.prototype.toString);
  class B { constructor() { this.y = 2; } get z() { return 7; } }
  const b = new B(), out3 = {};
  for (const k of [ 'y', 'z' ].concat(process.argv.slice(9))) out3[k] = b[k];
  say(out3.y, out3.z);
}

const want = [
  'one two',
  'one',
  'two',
  'one',
  'two',
  '5 5',
  '6 6',
  'true false 6',
  'false true 6',
  'function 1',
  'function true',
  '2 7'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
