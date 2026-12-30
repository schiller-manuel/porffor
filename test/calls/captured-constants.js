const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
function sum(list, start) {
  const add = start | 0;
  let total = 0;
  const f = x => { total += x + add; return typeof list; };
  for (const x of list) f(x);
  return f(0) + total;
}
say(sum([1, 2, 3], 5), sum([4], '7'));
function guard(v) {
  const show = () => v === undefined ? 'none' : String(v.a ?? v);
  if (typeof v !== 'object' || v === null) return show() + '!';
  const g = () => v.a;
  let n = 0;
  for (const k in v) { const h = () => v[k] + k; n += h().length; }
  return g() + ':' + n;
}
say(guard({ a: 1, b: 'xx' }), guard(5), guard(), guard({ a: 'q' }));
function loops(n) {
  const out = [];
  for (let i = 0; i < n; i++) { const j = i * 2; out.push(() => i + j); if (j > 4) continue; let q = j; out.push(() => ++q); }
  return out.map(f => f() + f()).join();
}
say(loops(5));
function late(a = 3, b = () => a) { var c = b(); if (c > 2) { var d = c * 2; } const e = () => [ a, b === undefined, c, d ].join(); a; return e(); }
say(late(), late(1), late(5, () => 1));
function hoisted() { const r = inner(); const z = 4; function inner() { return typeof z2; } var z2 = 5; return r + inner() + z; }
say(hoisted());
function sw(x) { switch (x) { case 1: { const y = 'one'; return (() => y)(); } case 2: const w = 'two'; return (() => w + x)(); default: return (() => x)(); } }
say(sw(1), sw(2), sw(3));
class A { constructor(x) { const y = x; this.f = () => y + x + this.z; this.z = y ? 1 : 2; } }
say(new A(1).f(), new A(0).f(), new A('s').f());

const want = [
  'object26 object18',
  '1:5 5! none! q:2',
  '0,3,6,7,12,11,18,24',
  '3,false,3,6 1,false,1, 5,false,1,',
  'undefinednumber4',
  'one two2 3',
  '3 2 ss1'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
