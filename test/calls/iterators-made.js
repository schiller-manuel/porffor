// what Symbol.iterator gave is asked for next, never for an iterator again: that one doesn't have to be iterable
const check = (name, got, want) => {
  if (got !== want) throw new Error(name + ': ' + got + ', not ' + want);
};
const attempt = f => {
  try {
    return f();
  } catch (e) {
    return e instanceof Error ? e.constructor.name : 'thrown ' + String(e);
  }
};
class Bag {
  constructor(...items) { this.items = items; }
  *[Symbol.iterator]() { for (const x of this.items) yield x; }
}
// nothing is known of those
class Sack {
  constructor(...items) { this.items = items; }
  *[Symbol.iterator]() { for (const x of this.items) yield x; }
}
const methods = [ Bag.prototype[Symbol.iterator], Sack.prototype[Symbol.iterator] ], generators = Object.getPrototypeOf(methods[0]).prototype;
const usual = methods.map(x => x.prototype);
const twice = function () {
  const r = generators.next.call(this);
  return { value: r.value * 2, done: r.done };
};
const bag = new Bag(1, 2, 3), unknown = JSON.parse('{}');
unknown[process.argv[1]] = new Sack(1, 2, 3);
function* passes(list) { return yield* list; }
const ways = {
  loop: list => { const out = []; for (const x of list) out.push(x); return out.join(); },
  spread: list => [ ...list ].join(),
  pattern: list => { const [ a, , c, d = 'none' ] = list; return [ a, c, d ].join(); },
  rest: list => { const [ a, ...b ] = list; return a + ':' + b.join(); },
  args: list => Math.max(...list),
  from: list => Array.from(list).join(),
  set: list => new Set(list).size,
  passed: list => [ ...passes(list) ].join(),
  several: list => { let out = ''; for (const a of list) for (const b of list) if (a < b) out += a + '' + b + ' '; return out; }
};
// the same over what is known to be a Bag
const known = {
  loop: () => { const out = []; for (const x of bag) out.push(x); return out.join(); },
  spread: () => [ ...bag ].join(),
  pattern: () => { const [ a, , c, d = 'none' ] = bag; return [ a, c, d ].join(); },
  rest: () => { const [ a, ...b ] = bag; return a + ':' + b.join(); },
  args: () => Math.max(...bag),
  from: () => Array.from(bag).join(),
  set: () => new Set(bag).size,
  passed: () => [ ...(function* () { return yield* bag; })() ].join(),
  several: () => { let out = ''; for (const a of bag) for (const b of bag) if (a < b) out += a + '' + b + ' '; return out; }
};
// or one of several things
const sum = list => { let out = 0; for (const x of list) out += x; return out; };
const most = list => Math.max(...list);
function* both(list) { yield* list; }
const all = list => { const out = []; for (const x of list) out.push(x); return out.join(); };
const wants = {
  usual: { loop: '1,2,3', spread: '1,2,3', pattern: '1,3,none', rest: '1:2,3', args: 3, from: '1,2,3', set: 3, passed: '1,2,3', several: '12 13 23 ' },
  twice: { loop: '2,4,6', spread: '2,4,6', pattern: '2,6,none', rest: '2:4,6', args: 6, from: '2,4,6', set: 3, passed: '2,4,6', several: '24 26 46 ' }
};
const give = make => methods.forEach((x, i) => x.prototype = make(i));
const same = (name, want) => {
  for (const key in ways) {
    check(name + ', ' + key, known[key](), want[key]);
    check(name + ', ' + key + ' of an unknown one', ways[key](unknown[process.argv[1]]), want[key]);
  }
  const last = want.args;
  check(name + ', one of two', [ sum([ 1, 2 ]), sum(bag), most([ 1, 2 ]), most(bag), [ ...both([ 1, 2 ]) ].length, [ ...both(bag) ].pop() ].join(), [ 3, last * 2, 2, last, 2, last ].join());
  let out = '';
  for (const list of [ [ 1, 2 ], bag, 'xy', new Set([ 5 ]), { [Symbol.iterator]: () => [ 7, 8 ].values() } ]) out += all(list) + ';';
  check(name + ', several kinds', out, `1,2;${want.loop};x,y;5;7,8;`);
};

same('before', wants.usual);
// has a next, but no Symbol.iterator
give(() => ({ next: twice }));
same('a plain object', wants.twice);
give(() => ({ __proto__: null, next: twice }));
same('nothing above', wants.twice);
give(i => ({ __proto__: usual[i], next: twice, [Symbol.iterator]: null }));
same('can not be gone over', wants.twice);
give(i => ({ __proto__: usual[i], [Symbol.iterator]() { throw new Error('asked'); } }));
same('is not asked', wants.usual);
// without a next
give(() => ({}));
for (const key in ways) check('no next, ' + key, attempt(known[key]) + attempt(() => ways[key](unknown[process.argv[1]])), 'TypeErrorTypeError');
// a generator of it that is handed over itself has to be iterable
give(() => ({ next: twice }));
check('itself', attempt(() => { for (const x of bag[Symbol.iterator]()) return x; }), 'TypeError');
check('passed on itself', attempt(() => [ ...passes(bag[Symbol.iterator]()) ]), 'TypeError');
give(i => usual[i]);
same('after', wants.usual);
console.log('ok');
