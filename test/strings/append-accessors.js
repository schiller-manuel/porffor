// adding to a property that is a field in some objects and an accessor in others
let failed = 0;
const eq = (got, want, what) => { if (got !== want) { failed++; console.log(`${what}: got ${got}, want ${want}`); } };
const count = Number(process.argv[30] ?? 9);

{
  const kept = [];
  class Field { constructor() { this.s = 'a'; } }
  class Both { constructor() { this.t = 'b'; } get s() { return this.t; } set s(v) { this.t = v; kept.push(v); } }
  class Above extends Both { constructor() { super(); this.t = 'c'; } }
  const add = (o, x) => { o.s += x; };
  const a = new Field(), b = new Both(), c = new Above();
  for (let i = 0; i < count; i++) add(i % 3 === 0 ? a : i % 3 === 1 ? b : c, 'x' + i);
  eq(`${a.s} ${b.s} ${c.s}`, 'ax0x3x6 bx1x4x7 cx2x5x8', 'field, accessor and inherited accessor');
  eq(kept.join(' '), 'bx1 cx2 bx1x4 cx2x5 bx1x4x7 cx2x5x8', 'what the setter was given');
}
{
  const kept = [];
  const o = { t: 'o', get s() { return this.t; }, set s(v) { this.t = v; kept.push(v); } };
  for (let i = 0; i < count; i++) o.s += i;
  eq(o.s, 'o012345678', 'only an accessor');
  eq(kept.at(2) + ' ' + kept.length, 'o012 9', 'kept by the only setter');
}
{
  class Field { constructor() { this.s = 'a'; } }
  class Reads { get s() { return 'r'; } }
  class Takes { set s(v) { this.last = v; } }
  const add = (o, x) => { 'use strict'; o.s += x; }, loose = (o, x) => { o.s += x; };
  const a = new Field(), r = new Reads(), t = new Takes();
  let errors = 0;
  for (let i = 0; i < count; i++) {
    const o = i % 3 === 0 ? a : i % 3 === 1 ? r : t;
    try { add(o, i); } catch (e) { eq(e.name, 'TypeError', 'no setter'); errors++; }
    loose(o, '-');
  }
  eq(`${a.s} ${r.s} ${t.last} ${errors}`, 'a0-3-6- r undefined- 3', 'only a getter, only a setter');
}
{
  class Hidden {
    #t = 'h';
    kept = [];
    get #s() { return this.#t; }
    set #s(v) { this.#t = v; this.kept.push(v); }
    add(x) { this.#s += x; return this; }
    get text() { return this.#t; }
  }
  const h = new Hidden();
  for (let i = 0; i < count; i++) h.add(i);
  eq(`${h.text} ${h.kept[0]} ${h.kept[4]}`, 'h012345678 h0 h01234', 'private accessor');
}

if (failed) throw new Error(`${failed} failed`);
console.log('fine');
