// one small function used with more kinds of objects than versions were made for
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const lazy = (o, key, make) => {
  Object.defineProperty(o, key, {
    get() { const value = make(this); Object.defineProperty(this, key, { value, writable: true, configurable: true }); return value; },
    set(v) { Object.defineProperty(this, key, { value: v, writable: true, configurable: true }); },
    configurable: true,
  });
  return o;
};
const twice = f => x => f(f(x));
const made = [
  lazy({ a: 1 }, 'v', o => o.a), lazy({ b: 1 }, 'v', o => o.b + 'b'), lazy({ c: 1 }, 'v', o => [ o.c ]), lazy({ d: 1 }, 'v', o => o), lazy({ e: 1 }, 'v', () => null),
  lazy({ f: 1, a: 2 }, 'v', o => o.a + o.f), lazy({ g: 1, a: 2 }, 'v', o => o.a - o.g), lazy({ h: 1, a: 2 }, 'w', o => o.a * o.h), lazy({ i: 1, a: 2 }, 'w', o => o.a / o.i), lazy({ j: 1, a: 2 }, 'w', o => o.a ** o.j),
  lazy({ k: 'k' }, 'v', o => o.k), lazy({ l: 'l' }, 'v', o => o.l + 1), lazy({ m: 'm' }, 'v', o => o.m.length), lazy({ n: 'n' }, 'v', o => o.n.toUpperCase()), lazy({ o: 'o' }, 'v', o => o.o.repeat(3)),
  lazy({ p: [ 1 ] }, 'v', o => o.p), lazy({ q: [ 2 ] }, 'v', o => o.q[0]), lazy({ r: [ 3 ] }, 'v', o => o.r.length), lazy({ s: [ 4 ] }, 'v', o => o.s.concat(5)), lazy({ t: [ 5 ] }, 'v', o => o.t.map(x => x + 1)),
  lazy({ u: x => x }, 'v', o => o.u(1)), lazy({ v1: x => x + 1 }, 'v', o => o.v1(1)), lazy({ w1: x => x + 2 }, 'v', o => o.w1(1)), lazy({ x: x => x + 3 }, 'v', o => o.x(1)), lazy({ y: x => x + 4 }, 'v', o => o.y(1)),
  lazy({ z: 1.5 }, 'v', o => o.z), lazy({ aa: 2.5 }, 'v', o => o.aa * 2), lazy({ ab: 3.5 }, 'v', o => Math.floor(o.ab)), lazy({ ac: 4.5 }, 'v', o => -o.ac), lazy({ ad: 5.5 }, 'v', o => o.ad + ''),
  lazy({ ae: true }, 'v', o => !o.ae), lazy({ af: null }, 'v', o => o.af), lazy({ ag: undefined }, 'v', o => o.ag), lazy({ ah: 1n }, 'v', o => o.ah + 1n), lazy({ ai: Symbol('s') }, 'v', o => o.ai.description),
  lazy({ aj: new Map() }, 'v', o => o.aj.set(1, 2)), lazy({ ak: new Set([ 1 ]) }, 'v', o => o.ak.size), lazy({ al: /x/ }, 'v', o => o.al.test('x')), lazy({ am: new Date(0) }, 'v', o => o.am.getTime()), lazy({ an: new Error('e') }, 'v', o => o.an.message),
  lazy({ ao: 1 }, 'v', o => ({ in: o.ao })), lazy({ ap: 1 }, 'v', o => ({ in: o })), lazy({ aq: 1 }, 'v', o => () => o.aq), lazy({ ar: 1 }, 'v', o => [ o ]), lazy({ as: 1 }, 'v', o => o.v2 = o.as),
  lazy({ at: 1 }, 'u', o => o.at), lazy({ au: 1 }, 'u', o => o.au + 1), lazy({ av: 1 }, 'u', o => o.av + 2), lazy({ aw: 1 }, 'u', o => o.aw + 3), lazy({ ax: 1 }, 'u', o => o.ax + 4),
  lazy([ 1 ], 'v', o => o[0]), lazy([ 2 ], 'v', o => o.length), lazy([ 'x' ], 'v', o => o.join()), lazy([ [ 3 ] ], 'v', o => o[0]), lazy([], 'v', o => o.push(7)),
  lazy(x => x, 'v', o => o(1)), lazy(x => x + 1, 'v', o => o(1)), lazy(function f() {}, 'v', o => o.name), lazy((a, b) => a, 'v', o => o.length), lazy(class A {}, 'v', o => new o()),
  lazy({ ba: 1 }, 't', o => o.ba), lazy({ bb: 1 }, 't', o => o.bb + 1), lazy({ bc: 1 }, 't', o => o.bc + 2), lazy({ bd: 1 }, 't', o => o.bd + 3), lazy({ be: 1 }, 't', o => o.be + 4),
  lazy({ bf: 1 }, 's', o => o.bf), lazy({ bg: 1 }, 's', o => o.bg + 1), lazy({ bh: 1 }, 's', o => o.bh + 2), lazy({ bi: 1 }, 's', o => o.bi + 3), lazy({ bj: 1 }, 's', o => o.bj + 4),
];
const text = v => v === null ? 'null' : Array.isArray(v) ? '[' + v.map(x => typeof x).join() + v.length + ']' : typeof v === 'object' ? '{' + Object.keys(v).join() + '}' : typeof v === 'function' ? 'f' + v.length : typeof v === 'bigint' ? v + 'n' : String(v);
const row = () => made.map(o => text(o.v ?? o.w ?? o.u ?? o.t ?? o.s)).join(' ');
const first = row();
say(first);
say(row() === first, made.length);
made[0].v = 'set'; made[1].v += '!'; made[50].v = made[0];
say(made[0].v, made[1].v, made[50].v.a, made[50].length, Object.keys(made[2]).join());
const inc = [ x => x + 1, x => x + 'a', x => [ x ], x => ({ x }), x => -x, x => !x, x => x, x => typeof x ].map(twice);
say(inc.map(f => JSON.stringify(f(1))).join());

const want = [
  '1 1b [number1] {d} undefined 3 1 2 2 2 k l1 1 N ooo [number1] 2 1 [number,number2] [number1] 1 2 3 4 5 1.5 5 3 -4.5 5.5 false undefined undefined 2n s {} 1 true 0 e {in} {in} f0 [object1] 1 1 2 3 4 5 1 1 x [number1] 1 1 2 f 2 {} 1 2 3 4 5 1 2 3 4 5',
  'true 70',
  'set 1b! 1 1 c',
  '3,"1aa",[[1]],{"x":{"x":1}},1,true,1,"string"'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
