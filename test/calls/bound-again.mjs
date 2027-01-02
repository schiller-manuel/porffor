// bound over and over, and functions bound under names that are only known later
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
let f = function (...a) { return [ this?.n, ...a ].join(); };
const all = [];
for (let i = 0; i < 4; i++) { f = f.bind({ n: i }, i); all.push(f); }
say(all.map(x => x('z')).join(' | '));
const o = { hi() { return 'hi ' + this.name; }, name: 'o' }, t = { name: 't' };
for (let round = 0; round < 3; round++) for (const k in o) { if (typeof o[k] === 'function') { t[k + round] = o[k].bind(t); o[k + round] = t[k + round]; if (round === 2) break; } }
say(Object.keys(o).filter(k => typeof o[k] === 'function').map(k => k + ':' + o[k]()).join(' '));
const g = Math.max.bind(null, 3), h = g.bind(null, 9);
say(g(1), h(1), [ g, h ].map(x => x(5)).join());
let m = Array.prototype.concat.bind([ 0 ], 1);
for (let i = 0; i < 3; i++) m = m.bind(null, i);
say(m('x').join());

const want = [
  '0,0,z | 0,0,1,z | 0,0,1,2,z | 0,0,1,2,3,z',
  'hi:hi o hi0:hi t hi1:hi t hi01:hi t hi2:hi t',
  '3 9 5,9',
  '0,1,0,1,2,x'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
