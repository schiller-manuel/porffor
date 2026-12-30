// slice called in other ways gives the same elements
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const shown = x => typeof x === 'object' && x !== null ? JSON.stringify(x) : String(x);
const slice = Function.prototype.call.bind(Array.prototype.slice), join = Function.prototype.call.bind(Array.prototype.join);
const half = (a, b) => [ .5, a, b ];
const all = () => say([ slice([ 1, 2, 3 ], 1), slice([ 1, 2, 3 ]), slice([ 1, 2, 3 ], 0, 2), join([ 1, 2 ], '-'), half(1, 2), [ 1.5, 2 ], [].slice.call([ 4, 5, 6 ], 1) ].map(shown).join(' '));
all();
all();
const first = x => x[0] + '/' + x[1];
say(first(slice([ 7, 8, 9 ], 1)), first(half(3, 4)), first(Array.prototype.slice.apply([ 1, 2, 3 ], [ 1 ])), first(Array.prototype.slice.call([ 'a', 'b', 'c' ], -2)));

const want = [
  '[2,3] [1,2,3] [1,2] 1-2 [0.5,1,2] [1.5,2] [5,6]',
  '[2,3] [1,2,3] [1,2] 1-2 [0.5,1,2] [1.5,2] [5,6]',
  '8/9 0.5/3 2/3 b/c'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
