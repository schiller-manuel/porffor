// straight code with several fields of one object, which it finds by the shape of that
const lines = [];
const print = (...values) => {
  lines.push(values.map(x => Object.is(x, -0) ? '-0' : typeof x === 'object' && x !== null && !Array.isArray(x) ? JSON.stringify(x) : String(x)).join(' '));
};

// several fields of one object, found by its shape
function Gen(seed) {
  var me = this;
  me.x = seed | 0; me.y = 1; me.z = 2; me.w = 3; me.v = 4; me.d = 5; me.e = 6;
  me.next = function () {
    var t = me.x ^ (me.x >>> 2);
    me.x = me.y; me.y = me.z; me.z = me.w; me.w = me.v;
    me.d = (me.d + 362437) | 0;
    return (me.d + (me.v = (me.v ^ (me.v << 4)) ^ (t ^ (t << 1)))) | 0;
  };
}
var g = new Gen(77), s = 0;
for (var i = 0; i < 1000; i++) s = (s + g.next()) | 0;
print(s, JSON.stringify(g));

class Vec {
  constructor(x, y, z) { this.x = x; this.y = y; this.z = z; }
  add(o) { this.x += o.x; this.y += o.y; this.z += o.z; return this; }
  mul(o) { this.x = this.x * o.x + o.y; this.y = this.y * o.y + o.z; this.z = this.z * o.z + o.x; return this; }
}
var a = new Vec(1, 2, 3), b = new Vec(0.5, 0.25, 0.125);
for (var i = 0; i < 100; i++) a.add(b).mul(b);
print(JSON.stringify(a), JSON.stringify(b));
a.add(a); print(JSON.stringify(a));
a.mul(a); print(JSON.stringify(a));
// fields that are inherited or missing, on either side
var base = { x: 2, y: 4, z: 8 };
var kid = Object.create(base);
a.add(kid); print(JSON.stringify(a), JSON.stringify(kid), JSON.stringify(base));
a.add.call(kid, a); print(JSON.stringify(kid), JSON.stringify(base));
a.add.call(base, kid); print(JSON.stringify(kid), JSON.stringify(base));
var kid2 = Object.create(base); kid2.x = 1;
for (var i = 0; i < 5; i++) a.add.call(base, kid2);
print(JSON.stringify(kid2), JSON.stringify(base));
for (var i = 0; i < 5; i++) a.mul.call(base, kid2);
print(JSON.stringify(kid2), JSON.stringify(base));
a.add({ x: 1, y: 2 }); print(JSON.stringify(a), a.z);
// other shapes, getters, frozen, dictionaries, no objects
function many(o) { o.p = o.p + o.q * 2 - o.r; o.q = (o.p * 3 + o.r) % 1000; o.r = o.q - o.p * 0.5 + o.r * 0.25; return o.p + o.q + o.r; }
for (var k = 0; k < 14; k++) {
  var o = {};
  for (var j = 0; j < k; j++) o['f' + j] = j;
  if (k % 3 === 0) { o.r = 3; o.q = 2; o.p = 1; } else { o.p = 1; o.q = 2; o.r = 3; }
  var t = 0;
  for (var j = 0; j < 30; j++) t += many(o);
  print(k, t, JSON.stringify(o));
}
var gets = 0, withGetter = { p: 1, get q() { gets++; return 5; }, set q(v) { gets += 100; }, r: 2 };
for (var j = 0; j < 4; j++) print(many(withGetter), gets, JSON.stringify(withGetter));
var frozen = Object.freeze({ p: 1, q: 2, r: 3 });
print(many(frozen), JSON.stringify(frozen));
var ro = { p: 1, q: 2 }; Object.defineProperty(ro, 'r', { value: 7, writable: false, enumerable: true });
for (var j = 0; j < 4; j++) print(many(ro), JSON.stringify(ro));
var dict = { p: 1, q: 2, r: 3, s: 4 }; delete dict.s;
for (var j = 0; j < 4; j++) print(many(dict), JSON.stringify(dict));
var big = {}; for (var j = 0; j < 200; j++) big['k' + j] = j; big.p = 1; big.q = 2; big.r = 3;
for (var j = 0; j < 4; j++) print(many(big), big.p, big.q, big.r);
[ null, undefined, 5, 'text', true ].forEach(function (x) { try { print(String(x), many(x)); } catch (e) { print(String(x), e.name); } });
function f() {} f.p = 1; f.q = 2; f.r = 3; print(many(f), f.p, f.q, f.r);
var arr = [ 1, 2 ]; arr.p = 1; arr.q = 2; arr.r = 3; print(many(arr), arr.p, arr.q, arr.r);
// holders in fields
function Tree() { this.a = { n: 1, m: 2 }; this.b = { n: 10, m: 20 }; this.c = this.a; this.count = 0; }
Tree.prototype.step = function () { this.count = this.count + 1; this.a.n = this.a.n + this.b.m; this.b.n = this.b.n + this.a.m * 2; this.a.m = this.a.m + 1; this.b.m = this.b.m - 1; return this.a.n + this.b.n + this.count; };
Tree.prototype.same = function () { this.count = this.count + 1; this.a.n = this.a.n + this.c.m; this.c.n = this.c.n + this.a.m * 2; this.a.m = this.a.m + 1; this.c.m = this.c.m - 1; return this.a.n + this.c.n + this.count; };
var tree = new Tree();
for (var j = 0; j < 20; j++) { tree.step(); tree.same(); }
print(JSON.stringify(tree), tree.a === tree.c);
tree.a = tree; tree.n = 5; tree.m = 6; print(tree.step(), tree.n, tree.m, tree.count, JSON.stringify(tree.b));
// values that are replaced on prototypes others look at
function P() {} P.prototype.u = 1; P.prototype.w = 2;
var pi = new P();
function bump(o) { o.u = o.u + 1; o.w = o.w + o.u; o.u = o.u * 2; o.w = o.w - 1; return o.u + o.w; }
function look(o) { return o.u * 3 + o.w * 5 - o.u + o.w * o.u; }
for (var j = 0; j < 5; j++) print(bump(P.prototype), look(pi), look(P.prototype));
print(bump(pi), look(pi), JSON.stringify(pi), JSON.stringify(P.prototype));
// a field that isn't there yet
class Late { constructor() { this.p = 1; } go() { this.p = this.p + 1; this.q = this.p * 2; this.r = this.q + this.p; this.p = this.r - this.q + 1; return this.p + this.q + this.r; } }
var late = new Late(); for (var j = 0; j < 4; j++) print(late.go(), JSON.stringify(late));

const expected = [
  '594533281 {"x":-1709875194,"y":-139386939,"z":373727216,"w":-661130270,"v":543641556,"d":362437005,"e":6}',
  '{"x":1,"y":0.25,"z":0.5892857142857143} {"x":0.5,"y":0.25,"z":0.125}',
  '{"x":2,"y":0.5,"z":1.1785714285714286}',
  '{"x":4.5,"y":1.4285714285714286,"z":5.889030612244898}',
  '{"x":6.5,"y":5.428571428571429,"z":13.889030612244898} {} {"x":2,"y":4,"z":8}',
  '{"x":8.5,"y":9.428571428571429,"z":21.8890306122449} {"x":2,"y":4,"z":8}',
  '{"x":8.5,"y":9.428571428571429,"z":21.8890306122449} {"x":10.5,"y":13.428571428571429,"z":29.8890306122449}',
  '{"x":1} {"x":15.5,"y":429.7142857142857,"z":956.4489795918367}',
  '{"x":1} {"x":1.4088747121562834e+42,"y":1.9849279545534504e+84,"z":2.4053897559585705e+95}',
  '{"x":7.5,"y":7.428571428571429,"z":null} NaN',
  '0 139053702.13472462 {"r":-75432210.77727932,"q":162.600539624691,"p":127189731.22236308}',
  '1 139053702.13472462 {"f0":0,"p":127189731.22236308,"q":162.600539624691,"r":-75432210.77727932}',
  '2 139053702.13472462 {"f0":0,"f1":1,"p":127189731.22236308,"q":162.600539624691,"r":-75432210.77727932}',
  '3 139053702.13472462 {"f0":0,"f1":1,"f2":2,"r":-75432210.77727932,"q":162.600539624691,"p":127189731.22236308}',
  '4 139053702.13472462 {"f0":0,"f1":1,"f2":2,"f3":3,"p":127189731.22236308,"q":162.600539624691,"r":-75432210.77727932}',
  '5 139053702.13472462 {"f0":0,"f1":1,"f2":2,"f3":3,"f4":4,"p":127189731.22236308,"q":162.600539624691,"r":-75432210.77727932}',
  '6 139053702.13472462 {"f0":0,"f1":1,"f2":2,"f3":3,"f4":4,"f5":5,"r":-75432210.77727932,"q":162.600539624691,"p":127189731.22236308}',
  '7 139053702.13472462 {"f0":0,"f1":1,"f2":2,"f3":3,"f4":4,"f5":5,"f6":6,"p":127189731.22236308,"q":162.600539624691,"r":-75432210.77727932}',
  '8 139053702.13472462 {"f0":0,"f1":1,"f2":2,"f3":3,"f4":4,"f5":5,"f6":6,"f7":7,"p":127189731.22236308,"q":162.600539624691,"r":-75432210.77727932}',
  '9 139053702.13472462 {"f0":0,"f1":1,"f2":2,"f3":3,"f4":4,"f5":5,"f6":6,"f7":7,"f8":8,"r":-75432210.77727932,"q":162.600539624691,"p":127189731.22236308}',
  '10 139053702.13472462 {"f0":0,"f1":1,"f2":2,"f3":3,"f4":4,"f5":5,"f6":6,"f7":7,"f8":8,"f9":9,"p":127189731.22236308,"q":162.600539624691,"r":-75432210.77727932}',
  '11 139053702.13472462 {"f0":0,"f1":1,"f2":2,"f3":3,"f4":4,"f5":5,"f6":6,"f7":7,"f8":8,"f9":9,"f10":10,"p":127189731.22236308,"q":162.600539624691,"r":-75432210.77727932}',
  '12 139053702.13472462 {"f0":0,"f1":1,"f2":2,"f3":3,"f4":4,"f5":5,"f6":6,"f7":7,"f8":8,"f9":9,"f10":10,"f11":11,"r":-75432210.77727932,"q":162.600539624691,"p":127189731.22236308}',
  '13 139053702.13472462 {"f0":0,"f1":1,"f2":2,"f3":3,"f4":4,"f5":5,"f6":6,"f7":7,"f8":8,"f9":9,"f10":10,"f11":11,"f12":12,"p":127189731.22236308,"q":162.600539624691,"r":-75432210.77727932}',
  '15 103 {"p":9,"q":5,"r":1}',
  '19.25 207 {"p":18,"q":5,"r":-3.75}',
  '24.9375 311 {"p":31.75,"q":5,"r":-11.8125}',
  '33.828125 415 {"p":53.5625,"q":5,"r":-24.734375}',
  '6 {"p":1,"q":2,"r":3}',
  '6 {"p":-2,"q":1,"r":7}',
  '-14 {"p":-7,"q":-14,"r":7}',
  '-154 {"p":-42,"q":-119,"r":7}',
  '-1134 {"p":-287,"q":-854,"r":7}',
  '19.75 {"p":2,"q":9,"r":8.75}',
  '92.8125 {"p":11.25,"q":42.5,"r":39.0625}',
  '459.609375 {"p":57.1875,"q":210.625,"r":191.796875}',
  '294.70703125 {"p":286.640625,"q":51.71875,"r":-43.65234375}',
  '19.75 2 9 8.75',
  '92.8125 11.25 42.5 39.0625',
  '459.609375 57.1875 210.625 191.796875',
  '294.70703125 286.640625 51.71875 -43.65234375',
  'null TypeError',
  'undefined TypeError',
  '5 NaN',
  'text NaN',
  'true NaN',
  '19.75 2 9 8.75',
  '19.75 2 9 8.75',
  '{"a":{"n":961,"m":22},"b":{"n":470,"m":0},"c":{"n":961,"m":22},"count":40} true',
  '528 5 7 41 {"n":482,"m":-1}',
  '7 35 35',
  '17 125 125',
  '39 503 503',
  '85 2081 2081',
  '179 8603 8603',
  '369 35285 {"u":190,"w":179} {"u":94,"w":85}',
  '13 {"p":3,"q":4,"r":6}',
  '25 {"p":5,"q":8,"r":12}',
  '37 {"p":7,"q":12,"r":18}',
  '49 {"p":9,"q":16,"r":24}'
];
const failed = expected.flatMap((x, i) => lines[i] === x ? [] : [ `${lines[i]}, expected ${x}` ]);
if (failed.length > 0 || lines.length !== expected.length) throw new Error(`${lines.length} of ${expected.length} lines\n${failed.join('\n')}`);
console.log('ok');
