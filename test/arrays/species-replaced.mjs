// the species of Array itself changed
const said = [], say = (...a) => { let s = ''; for (let i = 0; i < a.length; i++) s += (i ? ' ' : '') + String(a[i]); said[said.length] = s; };
class Own extends Array {}
const a = [ 1, 2 ]; say(a.map(x => x) instanceof Own);
Object.defineProperty(Array, Symbol.species, { get() { return Own; } });
say(a.map(x => x) instanceof Own, a.filter(x => x) instanceof Own, a.slice(0) instanceof Own, a.concat(1) instanceof Own);
Object.defineProperty(Array, Symbol.species, { value: undefined }); say(a.map(x => x) instanceof Own);
Array.prototype.constructor = Own; say(a.map(x => x) instanceof Own, a.slice(0) instanceof Own);

const want = [
  'false',
  'true true true true',
  'false',
  'false false'
];
for (let i = 0; i < want.length; i++) if (said[i] !== want[i]) throw new Error(`line ${i + 1}: ${said[i]} instead of ${want[i]}`);
