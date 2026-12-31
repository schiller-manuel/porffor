// numbers whose bits have the number of another type where it has it, as keys of what the compiler gave a layout
const late = process.argv.length > 100;
const odd = [ 1 + 5 / 512, 1 + 4 / 512, 1 + 6 / 512, 1 + 7 / 512, 1 + 33 / 512, 1 + 67 / 512, 1 + 72 / 512, 1 + 195 / 512, -1.009765625, 2.01953125 ];
let bad = '';
const is = (name, a, b) => { if (a !== b) bad += `${name}: ${String(a)} instead of ${String(b)}\n`; };
for (const n of odd) {
  const k = late ? 'x' : n;
  const list = [ 1, 2 ];
  list[k] = 3;
  is('array ' + n, list[k], 3);
  is('array has ' + n, k in list, true);
  is('array own ' + n, Object.hasOwn(list, k), true);
  is('array length ' + n, list.length, 2);
}
for (const n of odd) {
  const k = late ? 'x' : n;
  const o = { a: 1, b: 'x' };
  o[k] = 3;
  is('object ' + n, o[k], 3);
  is('object has ' + n, k in o, true);
  is('object own ' + n, Object.hasOwn(o, k), true);
  is('object keys ' + n, Object.keys(o).join(), 'a,b,' + n);
  delete o[k];
  is('object gone ' + n, k in o, false);
}
for (const n of odd) {
  const k = late ? Symbol() : n;
  const o = { a: 1, b: 'x' };
  o[k] = 3;
  is('symbol or number ' + n, o[k], 3);
  is('keys ' + n, Object.keys(o).length, 3);
}
class A { constructor() { this.a = 1; this.b = 2; } get(k) { return this[k]; } set(k, v) { this[k] = v; } }
for (const n of odd) {
  const o = new A(), k = late ? 'a' : n;
  is('class before ' + n, o.get(k), undefined);
  o.set(k, 7);
  is('class ' + n, o.get(k), 7);
  is('class a ' + n, o.a, 1);
}
for (const n of odd) {
  const k = late ? 5n : n, l = [ 4, 5 ];
  l[k] = 6;
  is('bigint or number ' + n, l[k], 6);
}
if (bad) throw new Error(bad);
