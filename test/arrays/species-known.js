// what makes another array asks the constructor of its own, also for arrays everything is known about
const said = [], say = (...a) => { said.push(a.map(String).join(' ')); };
const later = x => process.argv.length > 99 ? null : x;
function F(n) { this.n = n; }
const what = x => `${x instanceof F ? 'F' + x.n : ''}${Array.isArray(x) ? 'array' : ''} ${x.length} ${x[0]}`;
const gives = { [Symbol.species]: F };

{ const a = [ 3, 4, later(5) ]; a.constructor = gives; say(what(a.map(x => x + 1)), what(a.filter(x => x > 3)), what(a.slice(1)), what(a.concat([ 9 ])), what(a.flat()), what(a.flatMap(x => [ x, x ])), what(a.splice(0, 1)), a.length); }
{ const a = [ 'a', later('b') ]; Object.defineProperty(a, 'constructor', { get() { return gives; } }); say(what(a.map(x => x)), what(a.slice()), what(a.splice(1)), a.join()); }
{ const a = [ { n: later(1) }, { n: 2 } ]; Object.setPrototypeOf(a, { __proto__: Array.prototype, constructor: gives }); const b = a.filter(x => x.n > 1), c = a.slice(1); say(what(b), what(c), b[0].n + c[0].n); }
{ const a = [ later(1), 2 ]; Object.assign(a, { constructor: gives }); say(what(a.concat(3, [ 4 ])), what(a.map(String))); }
{ const a = [ later(1), 2 ]; a.constructor = {}; say(what(a.map(x => x * 2)), what(a.slice(1))); a.constructor = undefined; say(what(a.map(x => x * 2)), what(a.slice(1))); a.constructor = { [Symbol.species]: null }; say(what(a.filter(x => x))); }
{ const a = [ later(1), 2 ]; a.constructor = F; say(what(a.map(x => x * 2)), what(a.concat(a))); for (const c of [ null, 5, { [Symbol.species]: 5 } ]) { a.constructor = c; let e = 'nothing'; try { a.map(x => x); } catch (x) { e = x.name; } say(e); } }
{ class List extends Array { last() { return this[this.length - 1]; } } const a = [ later(1), 2, 3 ]; a.constructor = List; const b = a.map(x => x * 2), c = a.slice(0, 2); say(b.last(), c.last(), b.constructor === List, c instanceof List); }

// for all of them
const all = () => { const a = [ later(1), 2, 3 ], t = [ 'x', later('y') ]; let s = ''; for (const x of [ a.map(x => x + 1), a.filter(x => x > 1), a.slice(1), a.concat(t), t.flatMap(x => [ x, 'z' ]), t.splice(1) ]) s += what(x) + ', '; return s; };
say(all());
const { constructor } = Array.prototype, species = Object.getOwnPropertyDescriptor(Array, Symbol.species);
Array.prototype.constructor = gives;
const one = all();
Array.prototype.constructor = constructor;
Object.defineProperty(Array, Symbol.species, { value: F, configurable: true });
const two = all();
Object.defineProperty(Array, Symbol.species, species);
say(one); say(two); say(all());

const want = [
  'F3 undefined 4 F0 undefined 4 F2 2 4 F0 4 3 F0 undefined 3 F0 undefined 3 F1 1 3 2',
  'F2 undefined a F2 2 a F1 1 b a',
  'F0 undefined [object Object] F1 1 [object Object] 4',
  'F0 4 1 F2 undefined 1',
  'array 2 2 array 1 2',
  'array 2 2 array 1 2',
  'array 2 1',
  'array 2 2 array 4 1',
  'TypeError',
  'TypeError',
  'TypeError',
  '6 2 true true',
  'array 3 2, array 2 2, array 2 2, array 5 1, array 4 x, array 1 y, ',
  'F3 undefined 2, F0 undefined 2, F2 2 2, F0 5 1, F0 undefined x, F1 1 y, ',
  'F3 undefined 2, F0 undefined 2, F2 2 2, F0 5 1, F0 undefined x, F1 1 y, ',
  'array 3 2, array 2 2, array 2 2, array 5 1, array 4 x, array 1 y, '
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
