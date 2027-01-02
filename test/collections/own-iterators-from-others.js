// an iterator method that returns a generator another method made
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const test = (name, want, got) => { if (String(got) !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); } };

class Steps {
  constructor(l) { this.items = l; }
  [Symbol.iterator]() { return this.walk(1); }
  *walk(k) { for (const x of this.items) yield x * k; }
}
// one made before goes on where it was
class Kept {
  constructor(n) { this.one = this.make(n); }
  *make(n) { for (let i = 0; i < n; i++) yield i; }
  [Symbol.iterator]() { return this.one; }
}
// only one of two makes it itself
class Own { constructor(k) { this.k = k; } *[Symbol.iterator]() { yield this.k; yield this.k + 1; } }
class Other extends Own { [Symbol.iterator]() { return super[Symbol.iterator](); } }

const loop = o => { let r = ''; for (const x of o) r += x + ','; return r; };
const first = o => { for (const x of o) return x; };
const both = k => { let r = ''; for (const x of k ? new Own(n) : new Other(n + 4)) r += x + ','; return r; };
const other = o => { let r = ''; for (const x of o) r += x + ','; return r; };

const steps = new Steps([ n, 2, 3 ]), kept = new Kept(5 * n);
test('loop', '1,2,3,', loop(steps));
test('again', '1,2,3,', loop(steps));
test('spread', '1,2,3', [ ...steps ]);
const [ a, , b ] = steps;
test('pattern', '1 3', a + ' ' + b);
test('delegated', '1,2,3,1,2,3', [ ...function* () { yield* steps; yield* steps; }() ]);
test('left', '1', first(steps));
test('kept', '0', first(kept));
test('ended', '', loop(kept));
test('kept, all', '0,1,2,', other(new Kept(3 * n)));
test('either', '1,2, 5,6,', both(n < 2) + ' ' + both(n > 1));
process.exitCode = failed ? 1 : 0;
