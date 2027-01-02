// loops over objects with an iterator of the program make the calls the language defines, in their order, wherever they are
const equal = (x, y, what) => { if (x !== y) throw new Error(`${what}: ${x} instead of ${y}`); };
const fails = (f, kind, what) => { try { f(); } catch (e) { return equal(e.constructor, kind, what); } throw new Error(what + ' throws nothing'); };
const n = process.argv.length > 5 ? 2 : 4;
let log = '';
const said = () => { const text = log; log = ''; return text; };

class Steps {
  constructor(n) { this.at = 0; this.n = n; }
  next(...given) { log += 'n' + given.length; return this.at < this.n ? { value: this.at++, done: false } : { value: 'last', done: true }; }
}
class Range {
  constructor(n) { this.n = n; }
  [Symbol.iterator](...given) { log += 'i' + given.length; return new Steps(this.n); }
  sum() { let sum = 0; for (const x of this) sum += x; return sum; }
}
{
  let sum = 0;
  for (const x of new Range(n)) { sum += x; log += 'b'; }
  equal(sum, 6, 'sum'); equal(said(), 'i0n0bn0bn0bn0bn0', 'its calls');
  equal(new Range(n + 1).sum(), 10, 'of itself'); said();
  for (const x of new Range(0)) log += 'b';
  equal(said(), 'i0n0', 'an empty one');
}

// a loop left early asks for nothing more
{
  const until = (o, end) => { let r = ''; for (const x of o) { if (x === end) return r + '!'; r += x; } return r; };
  equal(until(new Range(n), 2), '01!', 'left early'); equal(said(), 'i0n0n0n0', 'calls of a loop left early');
  let r = '';
  outer: for (const x of new Range(n)) for (const y of new Range(n)) { if (y > x) continue outer; if (x === 3) break outer; r += `${x}${y} `; }
  equal(r, '00 10 11 20 21 22 ', 'labels'); said();
}

// next is read once, and from what the method returned
{
  const own = { [Symbol.iterator]() { let i = 0; const it = { get next() { log += 'g'; return () => (it.seen = i, { value: i, done: i++ === n }); } }; return it; } };
  let r = '';
  for (const x of own) r += x;
  equal(r, '0123', 'a getter for next'); equal(said(), 'g', 'next is read once');
  class Swaps { constructor() { this.i = 0; } [Symbol.iterator]() { return this; } next() { this.next = null; return { value: this.i, done: this.i++ >= n }; } }
  r = '';
  for (const x of new Swaps()) r += x;
  equal(r, '0123', 'next replaced meanwhile');
  const it = { i: 0, next() { return { value: this.i, done: this.i++ >= 2 }; } }, held = { [Symbol.iterator]: () => it };
  r = '';
  for (const x of held) r += x;
  for (const x of held) r += 'again';
  equal(r, '01', 'an iterator that is over');
}

// done can be anything, and the value is only read when it isn't
{
  const ends = last => { let i = 0; return { [Symbol.iterator]() { return { next() { return i < 3 ? { value: i++ } : { done: last, get value() { log += 'v'; return 9; } }; } }; } }; };
  for (const last of [ true, 1, 'yes', {}, [] ]) { let r = ''; for (const x of ends(last)) r += x; equal(r, '012', 'done is ' + typeof last); }
  equal(said(), '', 'the value of the last one');
  let r = '', k = 0;
  for (const x of { [Symbol.iterator]() { return { next: () => ({ done: k++ < 3 ? [ 0, '', null ][k - 1] : true, value: k }) }; } }) r += x;
  equal(r, '123', 'done is false in other words');
  // one object for all results
  class Same { [Symbol.iterator]() { const r = { value: 0, done: false }; let i = 0; return { next() { r.value = i++; r.done = i > n; return r; } }; } }
  r = '';
  for (const x of new Same()) r += x;
  equal(r, '0123', 'one result');
}

// what goes wrong
class Odd { constructor(it, first) { this.it = it; this.first = first; } [Symbol.iterator]() { if (this.first) throw new RangeError('mine'); return this.it; } }
{
  const over = o => () => { let r = 0; for (const x of o) r += x; return r; };
  for (const x of [ 1, 'text', null, undefined, true ]) fails(over(new Odd(x, false)), TypeError, `the iterator ${x}`);
  fails(over(new Odd({}, true)), RangeError, 'the method throws');
  fails(over(new Odd({}, false)), TypeError, 'without next');
  fails(over(new Odd({ next: 1 }, false)), TypeError, 'next is a number');
  for (const x of [ 1, 'text', null, undefined ]) fails(over(new Odd({ next: () => x }, false)), TypeError, `the result ${x}`);
  fails(over(new Odd({ next() { throw new RangeError('next'); } }, false)), RangeError, 'next throws');
  fails(over(new Odd({ next: () => ({ get done() { throw new RangeError('done'); } }) }, false)), RangeError, 'done throws');
  fails(over(new Odd({ next: () => ({ done: false, get value() { throw new RangeError('value'); } }) }, false)), RangeError, 'value throws');
  class Sometimes { constructor(n) { this.n = n; } [Symbol.iterator]() { if (this.n > 2) return new Steps(2); } }
  equal(over(new Sometimes(3))(), 1, 'an iterator'); fails(over(new Sometimes(1)), TypeError, 'none'); said();
}

// the same loop over arrays, texts, maps and others
{
  const all = [ new Range(3), [ 5, 6 ], new Range(2), 'ab', new Set([ 7 ]), new Map([ [ 1, 2 ] ]), (function* () { yield 8; yield 9; })(), new Uint8Array([ 3 ]), [] ];
  const join = o => { let r = ''; for (const x of o) { if (x === 9) break; r += x + ' '; } return r; };
  equal(all.map(join).join('|'), '0 1 2 |5 6 |0 1 |a b |7 |1,2 |8 |3 |', 'all kinds');
  for (const x of [ null, undefined, 5, {} ]) fails(() => join(x), TypeError, 'going over ' + x);
  equal(join(new Range(1)), '0 ', 'after an error'); said();
  let r = '';
  for (let i = 0; i < 4; i++) for (const x of i & 1 ? new Range(i) : [ 'x', , 'y' ]) r += x;
  equal(r, 'xundefinedy0xundefinedy012', 'one after the other'); said();
}

// inside callbacks, generators, async functions and constructors
{
  const ranges = [ new Range(2), new Range(3) ], seen = [];
  ranges.forEach((o, i) => { for (const x of o) seen.push(x + i * 10); });
  equal(seen.join(), '0,1,10,11,12', 'in forEach');
  equal(ranges.map(o => { let t = 0; for (const x of o) { if (x > 1) return 'early'; t += x; } return t; }).join(), '1,early', 'in map');
  equal(ranges.reduce((t, o) => { for (const x of o) t += x; return t; }, 0.5), 4.5, 'in reduce');
  function* twice(o) { for (const x of o) { yield x; yield x; } return 'end'; }
  equal([ ...twice(new Range(2)) ].join(), '0,0,1,1', 'in a generator');
  class Sum { constructor(o) { this.sum = 0; for (const x of o) this.sum += x; } }
  equal(new Sum(new Range(n)).sum, 6, 'in a constructor');
  const later = [];
  for (const x of new Range(3)) later.push(() => x);
  equal(later.map(f => f()).join(), '0,1,2', 'a variable for each round');
  const at = { k: null }, got = [];
  for (at.k of new Range(3)) got.push(at.k);
  for (var [ a, b ] of { [Symbol.iterator]() { let i = 0; return { next: () => ({ value: [ i, i * 2 ], done: i++ > 2 }) }; } }) got.push(a + b);
  equal(got.join(), '0,1,2,0,3,6', 'other targets'); said();
}
(async () => {
  let r = '';
  for (const x of new Range(3)) r += await x;
  for (const x of new Range(2)) { await null; r += x; }
  equal(r, '01201', 'in an async function');
})().then(() => {
  // other iterators from now on
  const o = new Range(2), join = o => { let r = ''; for (const x of o) r += x; return r; };
  equal(join(o), '01', 'its own');
  o[Symbol.iterator] = () => new Steps(3);
  equal(join(o) + join(new Range(1)), '0120', 'of one object');
  Range.prototype[Symbol.iterator] = function () { return [ 'a', this.n ][Symbol.iterator](); };
  equal(join(o) + join(new Range(1)), '012a1', 'of all others');
  const { next } = Steps.prototype;
  Steps.prototype.next = function () { const r = next.call(this); return { value: -r.value, done: r.done }; };
  equal(join(o), '0-1-2', 'another next');
  console.log('ok');
}).catch(e => { console.log(e.message); process.exitCode = 1; });
