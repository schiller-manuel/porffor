// Reflect.apply, Reflect.construct and apply read what an array lacks from its prototypes and run its getters
const box = {};
const u = f => { box.f = f; return box.f; };
let said = '';
const show = (...x) => { said += '\n' + x.join(' '); };
const f = u(function (a, b, c) { return [ a, b, c, arguments.length ].join('|'); });
const holes = [ , 1, , ];
show(Reflect.apply(f, null, holes), f.apply(null, holes), f(...holes));
const own = [ 1, 2, 3 ];
Object.defineProperty(own, 1, { get() { return 'got'; }, configurable: true });
show(Reflect.apply(f, null, own), f.apply(null, own), f(...own));
class C { constructor(...a) { this.a = a.map(x => String(x)).join('|'); } }
show(Reflect.construct(C, holes).a, Reflect.construct(C, own).a);
show(Reflect.apply(Math.max, null, [ 1, , 3 ]), Reflect.apply(String.fromCharCode, null, [ 65, 66 ]));
Array.prototype[0] = 'p0';
Object.prototype[2] = 'p2';
show(Reflect.apply(f, null, holes), f.apply(null, holes), f(...holes));
show(Reflect.construct(C, holes).a);
show(Reflect.apply(f, null, { length: 3, 1: 'x' }));
delete Array.prototype[0];
delete Object.prototype[2];
const long = new Array(40);
long[3] = 'three';
show(Reflect.apply(u((...a) => a.length + ':' + a.indexOf('three') + ':' + a.indexOf(undefined)), null, long));
const want = `
|1||3 |1||3 |1||3
1|got|3|3 1|got|3|3 1|got|3|3
undefined|1|undefined 1|got|3
NaN AB
p0|1|p2|3 p0|1|p2|3 p0|1|p2|3
p0|1|p2
|x|p2|3
40:3:0`;
if (said !== want) { const a = said.split('\n'), b = want.split('\n'), i = a.findIndex((x, i) => x !== b[i]); throw new Error(`line ${i} is ${a[i]} instead of ${b[i]}`); }
