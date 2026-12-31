const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const A = Symbol.for('react.a'), B = Symbol.for('react.b'), C = Symbol.for('react.c');
const z = process.argv.length - 2;
const mk = i => (i + z) % 3 === 0 ? { $$typeof: A, type: i, props: { i } } : i % 3 === 1 ? { $$typeof: B, _v: i, _d: 1 } : { $$typeof: C, _payload: i, _init: x => x + 1 };
function f(x) {
  switch (x.$$typeof) {
    case A: return x.type + x.props.i;
    case B: { const p = x._v; x._v = p + 1; x._extra = p; return p + x._d; }
    case C: { const init = x._init; return init(x._payload); }
  }
}
let s = z;
for (let i = 0; i < 30; i++) { const o = mk(i); s += f(o); s += Object.keys(o).length; }
say(s);

const want = [
  '690'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
