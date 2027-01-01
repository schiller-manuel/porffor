// properties added at several places to objects nothing is known of: what one place found is used at the others
const said = [], say = (...a) => { said.push(a.join(' ')); };
const zero = process.argv.length > 20 ? 1 : 0; // only known at run time
const attempt = f => { try { return String(f()); } catch (e) { return e.name; } };
const show = o => Object.keys(o).map(k => k + '=' + (typeof o[k] === 'object' && o[k] ? '{}' : o[k])).join(',');

function Point(x, y, z) { this.x = x; this.y = y; this.z = z; }
Point.prototype.sum = function () { return this.x + this.y + this.z; };
const viaOther = (x, y, z) => { const o = Object.create(Point.prototype); o.x = x; o.y = y; o.z = z; return o; };
const viaPlain = (x, y, z) => { const o = {}; o.x = x; o.y = y; o.z = z; return o; };
const viaPlainToo = (x, y, z) => { const o = {}; o.x = x; o.y = y; o.w = z; o.z = z; return o; };
const wide = n => { const o = new Point(n, n, n); o.a = 1; o.b = 2; o.c = 3; o.d = 4; o.e = 5; o.f = 6; o.g = 7; o.h = 8; o.i = 9; o.j = 10; return o; };
const wideToo = n => { const o = viaOther(n, n, n); o.a = -1; o.b = -2; o.c = -3; o.d = -4; o.e = -5; o.f = -6; o.g = -7; o.h = -8; o.i = -9; o.j = -10; return o; };
class Base { constructor(v) { this.v = v; } }
class Derived extends Base { constructor(v) { super(v); this.own = v + 1; } }
class Derived2 extends Base { constructor(v) { super(v); this.other = v + 2; this.own = v + 3; } }
const keep = globalThis[[ 'ke', 'pt' ].join('')] = [];
const make = [ n => new Point(n, n + 1, n + 2), n => viaOther(n, n + 1, n + 2), n => viaPlain(n, n + 1, n + 2), n => viaPlainToo(n, n + 1, n + 2), wide, wideToo, n => new Derived(n), n => new Derived2(n) ];
keep.push(Point, Base, Derived, Derived2, make);

const round = name => {
  for (let k = 0; k < make.length; k++) {
    let last, total = 0;
    for (let n = zero; n < 40; n++) {
      last = make[k](n);
      keep.push(last);
      for (const key of Object.keys(last)) total += last[key];
    }
    say(name, k, show(last), total, last.sum?.());
  }
};
round('first');
round('again');

// objects that take nothing more, and with less than before
const add = (o, v) => { o.x = v; o.y = v; o.z = v; return o; };
const strictAdd = (o, v) => { 'use strict'; o.x = v; o.y = v; o.z = v; return o; };
for (let n = zero; n < 4; n++) {
  for (const f of [ add, strictAdd ]) {
    say('closed', n, attempt(() => show(f(Object.preventExtensions({}), n))), attempt(() => show(f(Object.preventExtensions({ x: 0, y: 0 }), n))), attempt(() => show(f(Object.freeze({ x: 5 }), n))), attempt(() => show(f(Object.seal({ y: 5, x: 6 }), n))));
    const o = f({}, n); delete o.y; say('deleted', show(o), show(f(o, n + 10)));
    say('nothing above', show(f(Object.create(null), n)), show(f([], n)), show(f(() => {}, n)));
  }
}
// setters and read-only properties that come later
const calls = [];
Object.defineProperty(Point.prototype, 'y', { configurable: true, get() { return 'got'; }, set(v) { calls.push(v); } });
for (let n = zero; n < 3; n++) say('setter', show(new Point(n, n, n)), show(viaOther(n, n, n)), show(wide(n)), show(viaPlain(n, n, n)), calls.join());
delete Point.prototype.y;
round('removed');
Object.defineProperty(Object.prototype, 'z', { configurable: true, value: 'fixed', writable: false });
for (let n = zero; n < 3; n++) say('fixed', attempt(() => show(new Point(n, n, n))), attempt(() => show(viaPlain(n, n, n))), attempt(() => show(add({}, n))));
delete Object.prototype.z;
round('writable');
// other prototypes
const other = { sum() { return 'other'; }, set x(v) { calls.push('x' + v); } };
for (let n = zero; n < 3; n++) { const o = Object.create(other); add(o, n); say('proto', show(o), o.sum()); const q = {}; Object.setPrototypeOf(q, other); add(q, n); say('proto', show(q), calls.length); }
Object.setPrototypeOf(Point.prototype, other);
round('above');
// more names than an object keeps in order
for (let n = zero; n < 3; n++) { const o = {}; for (let k = 0; k < 300; k++) o['k' + k] = k + n; add(o, n); say('many', Object.keys(o).length, o.x, o.k299, o.z); }

const want = [
  'first 0 x=39,y=40,z=41 2460 120',
  'first 1 x=39,y=40,z=41 2460 120',
  'first 2 x=39,y=40,z=41 2460 ',
  'first 3 x=39,y=40,w=41,z=41 3320 ',
  'first 4 x=39,y=39,z=39,a=1,b=2,c=3,d=4,e=5,f=6,g=7,h=8,i=9,j=10 4540 117',
  'first 5 x=39,y=39,z=39,a=-1,b=-2,c=-3,d=-4,e=-5,f=-6,g=-7,h=-8,i=-9,j=-10 140 117',
  'first 6 v=39,own=40 1600 ',
  'first 7 v=39,other=41,own=42 2540 ',
  'again 0 x=39,y=40,z=41 2460 120',
  'again 1 x=39,y=40,z=41 2460 120',
  'again 2 x=39,y=40,z=41 2460 ',
  'again 3 x=39,y=40,w=41,z=41 3320 ',
  'again 4 x=39,y=39,z=39,a=1,b=2,c=3,d=4,e=5,f=6,g=7,h=8,i=9,j=10 4540 117',
  'again 5 x=39,y=39,z=39,a=-1,b=-2,c=-3,d=-4,e=-5,f=-6,g=-7,h=-8,i=-9,j=-10 140 117',
  'again 6 v=39,own=40 1600 ',
  'again 7 v=39,other=41,own=42 2540 ',
  'closed 0 TypeError TypeError TypeError TypeError',
  'deleted x=0,z=0 x=10,z=10,y=10',
  'nothing above x=0,y=0,z=0 x=0,y=0,z=0 x=0,y=0,z=0',
  'closed 0 TypeError TypeError TypeError TypeError',
  'deleted x=0,z=0 x=10,z=10,y=10',
  'nothing above x=0,y=0,z=0 x=0,y=0,z=0 x=0,y=0,z=0',
  'closed 1 TypeError TypeError TypeError TypeError',
  'deleted x=1,z=1 x=11,z=11,y=11',
  'nothing above x=1,y=1,z=1 x=1,y=1,z=1 x=1,y=1,z=1',
  'closed 1 TypeError TypeError TypeError TypeError',
  'deleted x=1,z=1 x=11,z=11,y=11',
  'nothing above x=1,y=1,z=1 x=1,y=1,z=1 x=1,y=1,z=1',
  'closed 2 TypeError TypeError TypeError TypeError',
  'deleted x=2,z=2 x=12,z=12,y=12',
  'nothing above x=2,y=2,z=2 x=2,y=2,z=2 x=2,y=2,z=2',
  'closed 2 TypeError TypeError TypeError TypeError',
  'deleted x=2,z=2 x=12,z=12,y=12',
  'nothing above x=2,y=2,z=2 x=2,y=2,z=2 x=2,y=2,z=2',
  'closed 3 TypeError TypeError TypeError TypeError',
  'deleted x=3,z=3 x=13,z=13,y=13',
  'nothing above x=3,y=3,z=3 x=3,y=3,z=3 x=3,y=3,z=3',
  'closed 3 TypeError TypeError TypeError TypeError',
  'deleted x=3,z=3 x=13,z=13,y=13',
  'nothing above x=3,y=3,z=3 x=3,y=3,z=3 x=3,y=3,z=3',
  'setter x=0,z=0 x=0,z=0 x=0,z=0,a=1,b=2,c=3,d=4,e=5,f=6,g=7,h=8,i=9,j=10 x=0,y=0,z=0 0,0,0',
  'setter x=1,z=1 x=1,z=1 x=1,z=1,a=1,b=2,c=3,d=4,e=5,f=6,g=7,h=8,i=9,j=10 x=1,y=1,z=1 0,0,0,1,1,1',
  'setter x=2,z=2 x=2,z=2 x=2,z=2,a=1,b=2,c=3,d=4,e=5,f=6,g=7,h=8,i=9,j=10 x=2,y=2,z=2 0,0,0,1,1,1,2,2,2',
  'removed 0 x=39,y=40,z=41 2460 120',
  'removed 1 x=39,y=40,z=41 2460 120',
  'removed 2 x=39,y=40,z=41 2460 ',
  'removed 3 x=39,y=40,w=41,z=41 3320 ',
  'removed 4 x=39,y=39,z=39,a=1,b=2,c=3,d=4,e=5,f=6,g=7,h=8,i=9,j=10 4540 117',
  'removed 5 x=39,y=39,z=39,a=-1,b=-2,c=-3,d=-4,e=-5,f=-6,g=-7,h=-8,i=-9,j=-10 140 117',
  'removed 6 v=39,own=40 1600 ',
  'removed 7 v=39,other=41,own=42 2540 ',
  'fixed TypeError TypeError TypeError',
  'fixed TypeError TypeError TypeError',
  'fixed TypeError TypeError TypeError',
  'writable 0 x=39,y=40,z=41 2460 120',
  'writable 1 x=39,y=40,z=41 2460 120',
  'writable 2 x=39,y=40,z=41 2460 ',
  'writable 3 x=39,y=40,w=41,z=41 3320 ',
  'writable 4 x=39,y=39,z=39,a=1,b=2,c=3,d=4,e=5,f=6,g=7,h=8,i=9,j=10 4540 117',
  'writable 5 x=39,y=39,z=39,a=-1,b=-2,c=-3,d=-4,e=-5,f=-6,g=-7,h=-8,i=-9,j=-10 140 117',
  'writable 6 v=39,own=40 1600 ',
  'writable 7 v=39,other=41,own=42 2540 ',
  'proto y=0,z=0 other',
  'proto y=0,z=0 11',
  'proto y=1,z=1 other',
  'proto y=1,z=1 13',
  'proto y=2,z=2 other',
  'proto y=2,z=2 15',
  'above 0 y=40,z=41 1680 NaN',
  'above 1 y=40,z=41 1680 NaN',
  'above 2 x=39,y=40,z=41 2460 ',
  'above 3 x=39,y=40,w=41,z=41 3320 ',
  'above 4 y=39,z=39,a=1,b=2,c=3,d=4,e=5,f=6,g=7,h=8,i=9,j=10 3760 NaN',
  'above 5 y=39,z=39,a=-1,b=-2,c=-3,d=-4,e=-5,f=-6,g=-7,h=-8,i=-9,j=-10 -640 NaN',
  'above 6 v=39,own=40 1600 ',
  'above 7 v=39,other=41,own=42 2540 ',
  'many 303 0 299 0',
  'many 303 1 300 1',
  'many 303 2 301 2'
];
if (said.length !== want.length) throw new Error(`${said.length} lines instead of ${want.length}`);
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
