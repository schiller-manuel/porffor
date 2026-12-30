// fields of a prototype that exists once, read through prototypes that are made several times
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`); };
const runtime = process.argv.length;
class A {}
A.prototype.n = runtime + 1;
A.prototype.t = 't' + runtime;
// nothing else is asked of what is between
const extend = () => class extends A { constructor(x) { super(); this.x = x; } };
const kinds = [];
for (let i = 0; i < 3; i++) kinds.push(extend());
const each = f => kinds.map((K, i) => { const o = new K(i); return `${o.n - runtime} ${o.t === 't' + runtime} ${o.x}`; }).join();
check('first', each(), '1 true 0,1 true 1,1 true 2');
A.prototype.n = runtime + 5;
check('changed', each(), '5 true 0,5 true 1,5 true 2');
