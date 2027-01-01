// what console.log says about objects with a layout: the output is the same as Node's but for line breaks
const runs = process.argv.length > 0 ? 1 : 0; // only known at runtime

class Plain { constructor(x) { this.n = x; } }
class Method { constructor(x) { this.n = x; } get() { return this.n; } }
class Derived extends Method { constructor(x) { super(x); this.d = x + 1; } }
class Empty { }
function Old(x) { this.f = x; }
const make = () => class { constructor(x) { this.c = x; } }, Made = make();
console.log(new Plain(runs));
console.log(new Method(runs));
console.log(new Derived(runs), new Empty(), new Old(runs), new Made(runs));
console.log([ new Plain(runs), new Derived(runs) ], { a: new Plain(runs) });

class Sides { constructor(x) { if (x) this.b = 1; this.a = 2; this.b = 3; } }
console.log(new Sides(runs), new Sides(0));
const steps = x => { const r = { z: 1 }; if (x) r.b = x; r.a = 2; return r; };
console.log(steps(runs), steps(0));

const held = new Map([ [ 'k', { a: runs } ] ]);
held.set('l', new Plain(runs));
console.log(held, new Set([ { b: runs } ]));
