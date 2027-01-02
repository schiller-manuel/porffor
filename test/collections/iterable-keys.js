// A pattern takes a pair of a map apart, never a key or value that can be iterated itself.
import assert from 'node:assert';

let asked = 0;
class Parts {
  constructor(name) { this.name = name; }
  [Symbol.iterator]() { asked++; return this.each(); }
  *each() { yield this.name + 1; yield this.name + 2; }
}
const made = JSON.parse('[1]').map(() => x => new Map(x))[0];
const known = new Map([ [ new Parts('a'), 'first' ] ]), list = [ new Parts('b') ];
const taken = x => {
  let s = '';
  for (const [ k, v ] of x) s += (typeof k === 'object' ? k.name : k) + ' ' + v;
  return s;
};
assert.strictEqual(JSON.parse('[0,1,2]').map(n => taken(n === 0 ? known : n === 1 ? list : made([ [ 3, 4 ] ]))).join(), 'a first,b1 b2,3 4');
assert.strictEqual(asked, 1);
console.log('ok');
