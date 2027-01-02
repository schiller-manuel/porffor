// a pattern that reached the end of an array stays there, even when a default adds elements
const assert = require('assert');
const any = JSON.parse('{"none":[],"one":[1],"pairs":[[1,2]]}');
const pick = x => JSON.parse(JSON.stringify(x));

// arrays the compiler knows
const numbers = n => { const r = []; for (let i = 0; i < n; i++) r.push(i); return r; };
const known = (list, more) => {
  const [ a = list.push(more), b, c = 5 ] = list;
  return [ a, b, c, list.length ];
};
assert.deepStrictEqual(known(numbers(any.none.length), 7), [ 1, undefined, 5, 1 ]);
assert.deepStrictEqual(known(numbers(any.one.length), 7), [ 0, undefined, 5, 1 ]);
assert.deepStrictEqual(known(numbers(any.one.length * 3), 7), [ 0, 1, 2, 3 ]);

const rest = (list, more) => {
  const [ a, b = list.push(more, more), ...c ] = list;
  return [ a, b, c, list.length ];
};
assert.deepStrictEqual(rest(numbers(any.one.length), 7), [ 0, 3, [], 3 ]);
assert.deepStrictEqual(rest(numbers(any.one.length * 4), 7), [ 0, 1, [ 2, 3 ], 4 ]);

// and others
const unknown = list => {
  const [ a = list.push(7), b, c = list.push(8), ...d ] = list;
  return [ a, b, c, d, list.length ];
};
assert.deepStrictEqual(unknown(pick(any.none)), [ 1, undefined, 2, [], 2 ]);
assert.deepStrictEqual(unknown(pick(any.one)), [ 1, undefined, 2, [], 2 ]);
assert.deepStrictEqual(unknown([ 'x', 'y', 'z', any.one.length, 'u' ]), [ 'x', 'y', 'z', [ 1, 'u' ], 5 ]);

// what others add in between, and elements that were taken away again
let list = pick([ 1, 2 ]);
const add = () => { list.push(3, 4); return 'added'; };
{
  const [ a, b, c = add(), d = 'none' ] = list;
  assert.deepStrictEqual([ a, b, c, d, list.length ], [ 1, 2, 'added', 'none', 4 ]);
}
list = pick([ 1, undefined, 3, 4 ]);
list[1] = undefined;
{
  const [ a, b = (list.length = 1, 'cut'), c = (list.push(8, 9), 'grown'), d ] = list;
  assert.deepStrictEqual([ a, b, c, d, list ], [ 1, 'cut', 'grown', undefined, [ 1, 8, 9 ] ]);
}

// a pair in a loop
let n = 0;
for (const [ a, b, c = any.pairs[0].push('late'), d ] of any.pairs) { assert(a === 1 && b === 2 && c === 3 && d === undefined); n++; }
assert(n === 1);

// keys and entries of one, and typed arrays as before
list = pick([]);
{
  const [ k = list.push('x'), l ] = list.keys();
  assert(k === 1 && l === undefined);
  const [ , e = list.push('y'), f ] = list.entries();
  assert(e === 2 && f === undefined);
}
const bytes = new Uint8Array(any.one.length);
{
  const [ a, b = bytes.fill(9).length, c ] = bytes;
  assert(a === 0 && b === 1 && c === undefined);
}
console.log('ok');
