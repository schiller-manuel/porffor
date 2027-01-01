// a field that isn't always set falls back to a method of the prototype, which general code knows too
const name = [ 'max', 'min' ][process.argv.length % 2];
class H {
  constructor(own) { this.n = 0; if (own) this.on = own; }
  on(x) { this.n += x; return this.n; }
}
class K {
  constructor(own) { this.n = 1; if (own) this.on = this.on.bind(this, own); }
  on(own, x) { this.n += x; return this.n; }
}
class L {
  constructor(own) { this.n = 1; if (own) this.on = x => x - this.n; }
  on(x) { this.n += x; return this.n; }
}
const general = new Proxy({ h: H.prototype.on, k: K.prototype.on, l: L.prototype.on }, {});
const all = [];
for (let i = 0; i < 90; i++) all.push(new H(i % 3 ? Math[name] : null), new K(i % 2 && i), new L(i % 5 === 0));

let sum = 0, inherited = 0;
for (let r = 0; r < 3; r++) for (const h of all) {
  sum += h.on(r, 7);
  if (h.on === H.prototype.on || h.on === K.prototype.on || h.on === L.prototype.on) inherited++;
}
for (const k of [ 'h', 'k', 'l' ]) sum += general[k].call({ n: 3 }, 1, 2);
const want = name === 'max' ? 4237 : 3157;
if (inherited !== 441) throw new Error(`inherited: ${inherited}`);
if (sum !== want) throw new Error(`sum: ${sum} instead of ${want}`);
