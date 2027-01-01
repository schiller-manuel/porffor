// spreads and patterns over objects with an iterator of the program make the calls the language defines, in their order
const equal = (x, y, what) => { if (x !== y) throw new Error(`${what}: ${x} instead of ${y}`); };
const fails = (f, kind, what) => { try { f(); } catch (e) { return equal(e.constructor, kind, what); } throw new Error(what + ' throws nothing'); };
const n = process.argv.length > 5 ? 2 : 4;
let log = '';
const said = () => { const text = log; log = ''; return text; };
const say = x => { log += x; return x; };

class Steps {
  constructor(n) { this.at = 0; this.n = n; }
  next(...given) { log += 'n' + given.length; return this.at < this.n ? { value: this.at++, done: false } : { value: 'last', done: true }; }
}
class Range {
  constructor(n) { this.n = n; }
  [Symbol.iterator](...given) { log += 'i' + given.length; return new Steps(this.n); }
}

// lists
{
  equal([ ...new Range(n) ].join(), '0,1,2,3', 'a list'); equal(said(), 'i0n0n0n0n0n0', 'calls of a spread');
  equal([ say('a'), ...new Range(1), say('b'), ...new Range(2), , say('c') ].join(), 'a,0,b,0,1,,c', 'among others');
  equal(said(), 'ai0n0n0bi0n0n0n0c', 'from left to right');
  equal([ ...new Range(0), ...new Range(0) ].length, 0, 'empty ones'); said();
  const big = [ ...new Range(5000) ];
  equal(big.length + big[4999], 9999, 'a long one'); said();
  const own = [ 1, 2 ];
  own[Symbol.iterator] = () => { let i = 3; return { next: () => ({ value: i, done: i-- === 0 }) }; };
  equal([ ...own ].join(), '3,2,1', 'an array with an iterator of its own'); said();
}

// calls
{
  const all = function () { return this?.tag + [].join.call(arguments); }, three = (a, b, c = 'c') => a + '|' + b + '|' + c, rest = (a, ...b) => a + ':' + b.length + b;
  equal(three(...new Range(2)), '0|1|c', 'by name'); equal(three(...new Range(5)), '0|1|2', 'more than it takes');
  equal(rest(say('x'), ...new Range(3)), 'x:30,1,2', 'after others'); said();
  equal(rest(...new Range(2), say('y'), ...new Range(1)), '0:31,y,0', 'between others'); equal(said(), 'i0n0n0n0yi0n0n0', 'the order of arguments');
  const o = { tag: 't', all };
  equal(o.all(...new Range(3)), 't0,1,2', 'a method'); equal(o['all'](...new Range(1)), 't0', 'by its name');
  equal(Math.max(...new Range(n)), 3, 'Math.max'); equal(String.fromCharCode(65, ...new Range(1)).length, 2, 'String.fromCharCode');
  const list = [ 9 ];
  list.push(...new Range(3));
  equal(list.join(), '9,0,1,2', 'push');
  class Base { constructor(...x) { this.x = x.join('+'); } }
  class Other extends Base { constructor(o) { super('s', ...o); } }
  equal(new Base(...new Range(3)).x, '0+1+2', 'new'); equal(new Other(new Range(2)).x, 's+0+1', 'super');
  equal(new Date(...[ 2020, 1 ]).getMonth() + new Array(...new Range(2)).join(), '10,1', 'new of the language');
  equal(three?.(...new Range(2)), '0|1|c', 'an optional call'); said();
  const f = [ three, rest ][process.argv.length > 5 ? 1 : 0];
  equal(f(...new Range(2)), '0|1|c', 'one of several functions'); said();
}

// patterns ask for as much as they need, and for nothing once it's over
{
  const [ a, b ] = new Range(n);
  equal(a + b, 1, 'two'); equal(said(), 'i0n0n0', 'calls of a pattern');
  const [ c, , d, e = say('e'), f = say('f') ] = new Range(3);
  equal([ c, d, e, f ].join(), '0,2,e,f', 'holes and what stands in'); equal(said(), 'i0n0n0n0n0ef', 'no call after the last one');
  const [ g, ...h ] = new Range(n);
  equal(g + ':' + h, '0:1,2,3', 'the rest'); equal(said(), 'i0n0n0n0n0n0', 'calls for the rest');
  const [ i, j, ...k ] = new Range(1);
  equal(`${i} ${j} ${k.length}`, '0 undefined 0', 'a rest of nothing'); equal(said(), 'i0n0n0', 'nothing is left to ask for');
  const [] = new Range(1);
  equal(said(), 'i0', 'an empty pattern');
  const [ [ l ], { length }, [ ...m ] ] = { [Symbol.iterator]() { let i = 0; return { next: () => ({ value: [ new Range(2), 'four', new Range(2) ][i++], done: false }) }; } };
  equal(`${l} ${length} ${m}`, '0 4 0,1', 'patterns in patterns'); said();
  const o = {}, key = x => say(x);
  [ o[key('p')], o[key('q')] = say('r'), ...o[key('s')] ] = new Range(1);
  equal(JSON.stringify(o), '{"p":0,"q":"r","s":[]}', 'assigned'); equal(said(), 'i0pn0qn0rs', 'places come before values');
  let x = 1, y = 2;
  [ x, y ] = { [Symbol.iterator]: () => [ y, x ].values() };
  equal(`${x}${y}`, '21', 'swapped');
  const take = ([ a, b = 7 ], ...[ c ]) => [ a, b, c ].join();
  equal(take(new Range(1), 5), '0,7,5', 'a parameter');
  let sum = '';
  for (const [ a, b ] of [ new Range(1), new Range(2), [ 5, 6 ], 'xy' ]) sum += `${a}${b} `;
  equal(sum, '0undefined 01 56 xy ', 'in a loop over several kinds'); said();
}

// what goes wrong
class Odd { constructor(it) { this.it = it; } [Symbol.iterator]() { return this.it; } }
{
  [ o => [ ...o ], o => Math.min(...o), o => { const [ a, b ] = o; return a; }, o => { const [ ...a ] = o; return a; } ].forEach((way, k) => {
    const of = it => () => way(new Odd(it)), what = [ 'spread', 'call', 'pattern', 'rest' ][k];
    for (const x of [ 1, null, undefined ]) fails(of(x), TypeError, `${what}: the iterator ${x}`);
    fails(of({}), TypeError, what + ' without next'); fails(of({ next: 1 }), TypeError, what + ': next is a number');
    for (const x of [ 1, null, undefined ]) fails(of({ next: () => x }), TypeError, `${what}: the result ${x}`);
    fails(of({ next() { throw new RangeError('next'); } }), RangeError, what + ': next throws');
    fails(of({ next: () => ({ get done() { throw new RangeError('done'); } }) }), RangeError, what + ': done throws');
    fails(of({ next: () => ({ done: false, get value() { throw new RangeError('value'); } }) }), RangeError, what + ': value throws');
    for (const x of [ null, undefined, 5, {} ]) fails(() => way(x), TypeError, `${what} of ${x}`);
  });
  let i = 0;
  const [ a, b ] = new Odd({ next: () => ({ done: i++ > 0, get value() { log += 'v'; return i; } }) });
  equal(`${a} ${b}`, '1 undefined', 'only values of what is there'); equal(said(), 'v', 'the last value is left alone');
}

// the same places with arrays, texts, maps, arguments and generators
{
  const all = [ new Range(3), [ 5, , 6 ], 'ab', new Set([ 7 ]), new Map([ [ 1, 2 ] ]), (function* () { yield 8; yield 9; })(), new Uint8Array([ 3 ]), [] ], count = (...x) => x.length + String(x);
  equal(all.map(o => o.next ? '' : [ ...o ].join('.')).join('|'), '0.1.2|5..6|a.b|7|1,2||3|', 'lists of all kinds');
  equal(all.map(o => o.next ? '' : count(...o)).join('|'), '30,1,2|35,,6|2a,b|17|11,2||13|0', 'calls with all kinds');
  equal(all.map(o => { const [ a, b = '-' ] = o; return `${a}${b}`; }).join('|'), '01|5-|ab|7-|1,2-|89|3-|undefined-', 'patterns with all kinds');
  equal(all.slice(0, 4).map(o => { const [ a, ...b ] = o; return b.length; }).join(), '2,2,1,0', 'the rest of all kinds');
  const some = function (x) { const o = x ? arguments : new Range(3); let r = [ ...o ].join(''); for (const y of o) r += y; const [ z ] = o; return r + count(...o) + z; };
  equal(some('a', 'b'), 'abab2a,ba', 'arguments'); equal(some(), '01201230,1,20', 'instead of arguments');
  class Tree { constructor(l, x, r) { this.l = l; this.x = x; this.r = r; } *[Symbol.iterator]() { if (this.l) yield* this.l; yield this.x; if (this.r) yield* this.r; } }
  const tree = new Tree(new Tree(null, 1, null), 2, new Tree(null, 3, null));
  equal(count(...tree) + Math.max(...tree) + [ 0, ...tree ], '31,2,330,1,2,3', 'a generator of its own'); said();
  class Up { constructor(n) { this.n = n; } *[Symbol.iterator]() { for (let i = 0; i < this.n; i++) yield i; } }
  const made = n => { const [ a, b ] = new Up(n), [ c, ...d ] = new Range(n); return [ Math.max(...new Up(n)), count(...new Up(n)), ...new Up(n), a, b, Math.max(...new Range(n)), count(...new Range(n)), ...new Range(n), c, ...d ].join(' '); };
  equal(made(3), '2 30,1,2 0 1 2 0 1 2 30,1,2 0 1 2 0 1 2', 'objects made for it'); said();
}

// where calls stop meanwhile
{
  function* asks(o) { const [ a = yield 'a', b = yield 'b', ...c ] = o; return [ a, b, c, ...o, yield 'c' ].join(); }
  const run = o => { const g = asks(o); let r = g.next(), all = ''; while (!r.done) { all += r.value; r = g.next(r.value + '!'); } return all + ' ' + r.value; };
  equal(run(new Range(1)), 'bc 0,b!,,0,c!', 'in a generator'); equal(run(new Range(3)), 'c 0,1,2,0,1,2,c!', 'in a longer one'); said();
}
(async () => {
  const [ a, b = await 'b' ] = new Range(1), c = [ ...new Range(2), await 'c' ];
  equal(`${a}${b}${c}`, '0b0,1,c', 'in an async function');
})().then(() => {
  class Down { constructor(n) { this.n = n; } [Symbol.iterator]() { return { i: this.n, next() { return { value: this.i, done: this.i-- === 0 }; } }; } }
  const o = new Down(2), all = () => { const [ a, ...b ] = o; return [ ...o ].join('') + Math.max(...o) + a + b; };
  equal(all(), '21221', 'its own');
  Down.prototype[Symbol.iterator] = function () { return [ 4, this.n ][Symbol.iterator](); };
  equal(all(), '42442', 'another iterator');
  console.log('ok');
}).catch(e => { console.log(e.message); process.exitCode = 1; });
