// every type of value comes back as it was from every place of an object, however it got there
'use strict';

const rope = (a, b) => { let s = a; for (let i = 0; i < 3; i++) s += b + i; return s; };
const shared = { shared: 1 }, list = [ 1, , 3 ], fn = () => 'fn', sym = Symbol('s'), date = new Date(5);
const values = [
  0, -0, 1, -1.5, NaN, Infinity, 2 ** 53, 5e-324, true, false, undefined, null, '', 'a', 'long enough text', 'wide \u2603', rope('ro', 'pe'), rope('w\u00efde \u2603', 'x'),
  0n, 1n, -1n, 2n ** 62n, -(2n ** 63n), 2n ** 200n, -(2n ** 200n), shared, list, fn, sym, date, /re/g, new Map([ [ 1, 2 ] ])
];
const check = (name, got, want) => {
  if (!Object.is(got, want) || typeof got !== typeof want) throw new Error(`${name}: got ${String(got)} (${typeof got}), want ${String(want)} (${typeof want})`);
};
const same = (what, o, n, from) => {
  const keys = Object.keys(o);
  check(what + ' count', keys.length, n);
  for (let i = 0; i < n; i++) {
    const want = values[(from + i) % values.length];
    check(`${what}, ${n} keys, ${keys[i]}`, o['p' + i], want);
  }
  // one by one, where sites cache the place
  if (n > 0) check(what + ' p0', o.p0, values[from % values.length]);
  if (n > 7) check(what + ' p7', o.p7, values[(from + 7) % values.length]);
  if (n > 8) check(what + ' p8', o.p8, values[(from + 8) % values.length]);
  if (n > 9) check(what + ' p9', o.p9, values[(from + 9) % values.length]);
  if (n > 16) check(what + ' p16', o.p16, values[(from + 16) % values.length]);
};

const added = (n, from) => {
  const o = {};
  for (let i = 0; i < n; i++) o['p' + i] = values[(from + i) % values.length];
  return o;
};
for (let from = 0; from < values.length; from++) {
  for (const n of [ 0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 15, 16, 17, 24, 33, 64, 65, 70 ]) {
    const o = added(n, from);
    same('added', o, n, from);
    same('spread', { ...o }, n, from);
    same('assign', Object.assign({}, o), n, from);
    same('entries', Object.fromEntries(Object.entries(o)), n, from);
    same('defined', Object.defineProperties({}, Object.getOwnPropertyDescriptors(o)), n, from);
    if (n > 0) {
      const { p0, ...rest } = o;
      check('rest p0', p0, values[from]);
      for (let i = 1; i < n; i++) check(`rest of ${n}`, rest['p' + i], values[(from + i) % values.length]);
      check('rest count', Object.keys(rest).length, n - 1);
    }

    // the values of one place change their types, then the object loses its shape
    for (let i = 0; i < n; i += 3) o['p' + i] = values[(from + i + 1) % values.length];
    for (let i = 0; i < n; i++) check(`changed, ${n} keys, p${i}`, o['p' + i], values[(from + i + (i % 3 === 0 ? 1 : 0)) % values.length]);
    if (n > 1) {
      delete o.p1;
      for (let i = 0; i < n; i++) check(`dictionary, ${n} keys, p${i}`, o['p' + i], i === 1 ? undefined : values[(from + i + (i % 3 === 0 ? 1 : 0)) % values.length]);
      o.p1 = values[from];
      check('added to a dictionary', `${Object.keys(o).at(-1)} ${Object.is(o.p1, values[from])}`, 'p1 true');
      for (let i = 0; i < n; i++) o['p' + i] = values[(from + i) % values.length];
      for (let i = 0; i < n; i++) check(`dictionary set, ${n} keys, p${i}`, o['p' + i], values[(from + i) % values.length]);
      const copy = { ...o };
      for (let i = 0; i < n; i++) check(`dictionary spread, ${n} keys, p${i}`, copy['p' + i], values[(from + i) % values.length]);
    }
  }
}

// literals and constructors with known keys
class Ten {
  first = this;
  constructor(v, w) { this.a = v; this.b = w; this.c = v; this.d = w; this.e = v; this.f = w; this.g = v; this.h = w; this.i = v; this.j = w; }
}
const ten = (v, w) => ({ a: v, b: w, c: v, d: w, e: v, f: w, g: v, h: w, i: v, j: w });
const copyTen = (o, v) => ({ ...o, a: v, j: v });
const setTen = (o, v) => { o.a = v; o.c = v; o.e = v; o.g = v; o.i = v; };
const ofTen = (what, o, v, w) => {
  check(what + ' a', o.a, v); check(what + ' b', o.b, w); check(what + ' c', o.c, v); check(what + ' d', o.d, w); check(what + ' e', o.e, v);
  check(what + ' f', o.f, w); check(what + ' g', o.g, v); check(what + ' h', o.h, w); check(what + ' i', o.i, v); check(what + ' j', o.j, w);
};
for (let round = 0; round < 3; round++) for (const v of values) for (const w of values) {
  const c = new Ten(v, w), l = ten(v, w);
  ofTen('class', c, v, w); ofTen('literal', l, v, w);
  check('class field', c.first, c);
  const both = copyTen(l, w);
  check('spread and fields', both.a, w); check('spread and fields', both.c, v); check('spread and fields', both.i, v); check('spread and fields', both.j, w);
  setTen(l, w); setTen(c, w);
  ofTen('set', l, w, w); ofTen('set', c, w, w);
}

const json = JSON.parse('{"p0":0,"p1":-0,"p2":1.5,"p3":true,"p4":false,"p5":null,"p6":"","p7":"text","p8":"\\u2603","p9":[1,"2"],"p10":{"q":[{}]}}');
check('JSON', JSON.stringify(json), '{"p0":0,"p1":0,"p2":1.5,"p3":true,"p4":false,"p5":null,"p6":"","p7":"text","p8":"\u2603","p9":[1,"2"],"p10":{"q":[{}]}}');
check('JSON', json.p1, -0);
check('JSON of all types', JSON.stringify({ a: undefined, b: 1, c: Symbol(), d: () => {}, e: NaN, f: 'x', g: null, h: date, i: [ undefined ], j: -0, k: true }), '{"b":1,"e":null,"f":"x","g":null,"h":"1970-01-01T00:00:00.005Z","i":[null],"j":0,"k":true}');
