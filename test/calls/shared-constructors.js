// Derived constructors with one version for all classes: more classes than there are versions, or called by unknown code
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = fn(n); } catch (e) { got = e; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const n = process.argv.length > 5 ? 2 : 1;

class Base {
  constructor(a) { this.a = a; this.twice = a * 2; }
  sum() { return this.a + this.twice; }
}
class Mid extends Base {
  constructor(a, b) { super(a); this.b = b; }
  all() { return this.sum() + this.b + this.own(); }
}
class D0 extends Mid { own() { return 0; } } class D1 extends Mid { own() { return 1; } } class D2 extends Mid { own() { return 2; } } class D3 extends Mid { own() { return 3; } } class D4 extends Mid { own() { return 4; } }
class D5 extends Mid { own() { return 5; } } class D6 extends Mid { own() { return 6; } } class D7 extends Mid { own() { return 7; } } class D8 extends Mid { own() { return 8; } } class D9 extends Mid { own() { return 9; } }
class D10 extends Mid { own() { return 10; } } class D11 extends Mid { own() { return 11; } } class D12 extends Mid { own() { return 12; } } class D13 extends Mid { own() { return 13; } } class D14 extends Mid { own() { return 14; } }
class D15 extends Mid { own() { return 15; } } class D16 extends Mid { own() { return 16; } } class D17 extends Mid { own() { return 17; } } class D18 extends Mid { own() { return 18; } } class D19 extends Mid { own() { return 19; } }
class D20 extends Mid { own() { return 20; } } class D21 extends Mid { own() { return 21; } } class D22 extends Mid { own() { return 22; } } class D23 extends Mid { own() { return 23; } } class D24 extends Mid { own() { return 24; } }
class D25 extends Mid { own() { return 25; } } class D26 extends Mid { own() { return 26; } } class D27 extends Mid { own() { return 27; } } class D28 extends Mid { own() { return 28; } } class D29 extends Mid { own() { return 29; } }
class D30 extends Mid { own() { return 30; } } class D31 extends Mid { own() { return 31; } } class D32 extends Mid { own() { return 32; } } class D33 extends Mid { own() { return 33; } } class D34 extends Mid { own() { return 34; } }
class D35 extends Mid { own() { return 35; } } class D36 extends Mid { own() { return 36; } } class D37 extends Mid { own() { return 37; } } class D38 extends Mid { own() { return 38; } } class D39 extends Mid { own() { return 39; } }
class D40 extends Mid { own() { return 40; } } class D41 extends Mid { own() { return 41; } } class D42 extends Mid { own() { return 42; } } class D43 extends Mid { own() { return 43; } } class D44 extends Mid { own() { return 44; } }
class D45 extends Mid { own() { return 45; } } class D46 extends Mid { own() { return 46; } } class D47 extends Mid { own() { return 47; } } class D48 extends Mid { own() { return 48; } } class D49 extends Mid { own() { return 49; } }
class D50 extends Mid { own() { return 50; } } class D51 extends Mid { own() { return 51; } } class D52 extends Mid { own() { return 52; } } class D53 extends Mid { own() { return 53; } } class D54 extends Mid { own() { return 54; } }
class D55 extends Mid { own() { return 55; } } class D56 extends Mid { own() { return 56; } } class D57 extends Mid { own() { return 57; } } class D58 extends Mid { own() { return 58; } } class D59 extends Mid { own() { return 59; } }
class D60 extends Mid { own() { return 60; } } class D61 extends Mid { own() { return 61; } } class D62 extends Mid { own() { return 62; } } class D63 extends Mid { own() { return 63; } } class D64 extends Mid { own() { return 64; } }
class D65 extends Mid { own() { return 65; } } class D66 extends Mid { own() { return 66; } } class D67 extends Mid { own() { return 67; } } class D68 extends Mid { own() { return 68; } } class D69 extends Mid { own() { return 69; } }
const classes = [
  D0, D1, D2, D3, D4, D5, D6, D7, D8, D9, D10, D11, D12, D13,
  D14, D15, D16, D17, D18, D19, D20, D21, D22, D23, D24, D25, D26, D27,
  D28, D29, D30, D31, D32, D33, D34, D35, D36, D37, D38, D39, D40, D41,
  D42, D43, D44, D45, D46, D47, D48, D49, D50, D51, D52, D53, D54, D55,
  D56, D57, D58, D59, D60, D61, D62, D63, D64, D65, D66, D67, D68, D69
];

test('made one by one', '3x0 3x1 3x2 3x3 3x4 3x5 3x6 3x7 3x8 3x9 3x10 3x11 3x12 3x13 3x14 3x15 3x16 3x17 3x18 3x19 3x20 3x21 3x22 3x23 3x24 3x25 3x26 3x27 3x28 3x29 3x30 3x31 3x32 3x33 3x34 3x35 3x36 3x37 3x38 3x39 3x40 3x41 3x42 3x43 3x44 3x45 3x46 3x47 3x48 3x49 3x50 3x51 3x52 3x53 3x54 3x55 3x56 3x57 3x58 3x59 3x60 3x61 3x62 3x63 3x64 3x65 3x66 3x67 3x68 3x69 ', k => {
  const made = [ new D0(k, 'x'), new D1(k, 'x'), new D2(k, 'x'), new D3(k, 'x'), new D4(k, 'x'), new D5(k, 'x'), new D6(k, 'x'),
    new D7(k, 'x'), new D8(k, 'x'), new D9(k, 'x'), new D10(k, 'x'), new D11(k, 'x'), new D12(k, 'x'), new D13(k, 'x'),
    new D14(k, 'x'), new D15(k, 'x'), new D16(k, 'x'), new D17(k, 'x'), new D18(k, 'x'), new D19(k, 'x'), new D20(k, 'x'),
    new D21(k, 'x'), new D22(k, 'x'), new D23(k, 'x'), new D24(k, 'x'), new D25(k, 'x'), new D26(k, 'x'), new D27(k, 'x'),
    new D28(k, 'x'), new D29(k, 'x'), new D30(k, 'x'), new D31(k, 'x'), new D32(k, 'x'), new D33(k, 'x'), new D34(k, 'x'),
    new D35(k, 'x'), new D36(k, 'x'), new D37(k, 'x'), new D38(k, 'x'), new D39(k, 'x'), new D40(k, 'x'), new D41(k, 'x'),
    new D42(k, 'x'), new D43(k, 'x'), new D44(k, 'x'), new D45(k, 'x'), new D46(k, 'x'), new D47(k, 'x'), new D48(k, 'x'),
    new D49(k, 'x'), new D50(k, 'x'), new D51(k, 'x'), new D52(k, 'x'), new D53(k, 'x'), new D54(k, 'x'), new D55(k, 'x'),
    new D56(k, 'x'), new D57(k, 'x'), new D58(k, 'x'), new D59(k, 'x'), new D60(k, 'x'), new D61(k, 'x'), new D62(k, 'x'),
    new D63(k, 'x'), new D64(k, 'x'), new D65(k, 'x'), new D66(k, 'x'), new D67(k, 'x'), new D68(k, 'x'), new D69(k, 'x') ];
  let t = '';
  for (const o of made) t += o.all() + ' ';
  return t;
});
test('made from a list', '319389', k => {
  let t = 0;
  for (const C of classes) {
    const o = new C(k, 1);
    t = t * 3 % 1000003 + o.all() + (o instanceof Mid ? 1 : 0) + (o.constructor === C ? 2 : 0);
  }
  return '' + t;
});
test('keys', 'a,twice,b{"a":1,"twice":2,"b":"y"}', k => Object.keys(new D69(k, 2)).join() + JSON.stringify(new D3(k, 'y')));

class Point { constructor(...list) { this.list = list; this.sum = 0; for (const x of list) this.sum += x; } }
class Own extends Point { constructor(first, ...more) { super(...more, first); this.more = more.length; } }
class Two extends Point { constructor(a, b) { super(b, a); this.d = a - b; } }
class Three extends Two { constructor(a, b, c) { super(a, b); this.c = c; } }
const show = o => Object.keys(o).map(k => k + '=' + String(o[k])).join();
test('called by unknown code', 'Point list=1,2,3,sum=6 list=4,0,sum=4 list=1,0,sum=1 false 4 true true Own list=2,3,1,sum=6,more=2 list=0,4,sum=4,more=1 list=0,1,sum=1,more=1 false 4 true true Two list=2,1,sum=3,d=-1 list=0,4,sum=4,d=4 list=0,1,sum=1,d=1 true 4 true true Three list=2,1,sum=3,d=-1,c=3 list=0,4,sum=4,d=4,c=undefined list=0,1,sum=1,d=1,c=undefined true 4 true true Point list=1,3,3,sum=7 list=4,1,sum=5 list=1,1,sum=2 false 5 true true Own list=3,3,1,sum=7,more=2 list=1,4,sum=5,more=1 list=1,1,sum=2,more=1 false 5 true true Two list=3,1,sum=4,d=-2 list=1,4,sum=5,d=3 list=1,1,sum=2,d=0 true 5 true true Three list=3,1,sum=4,d=-2,c=3 list=1,4,sum=5,d=3,c=undefined list=1,1,sum=2,d=0,c=undefined true 5 true true', k => {
  const t = [];
  for (let i = 0; i < 2 * n; i++) for (const C of [ Point, Own, Two, Three ]) {
    const o = new C(k, 2 + i, 3), p = Reflect.construct(C, [ 4, i ]), q = Reflect.construct(C, [ k, i ], Three);
    t.push(C.name, show(o), show(p), show(q), o instanceof Two, p.sum, q instanceof Three, Reflect.construct(C, [], Own) instanceof Own);
  }
  return t.join(' ');
});
test('and by its name', 'list=1,3,1,sum=5,more=2 list=2,1,sum=3,d=-1 list=2,1,sum=3,d=-1,c=x x3-12', k => { const o = new Own(1, k, 3), p = new Two(k, 2), q = new Three(k, 2, 'x'); return [ show(o), show(p), show(q), q.c + q.sum + p.d + o.more ].join(' '); });

if (failed) throw new Error(failed + ' failed');
