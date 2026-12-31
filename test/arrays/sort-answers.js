// what a function given to sort may answer: it is turned into a number
const lists = {
  'array': () => [ 3, 1, 2 ],
  'floats': () => new Float64Array([ 3, 1, 2 ]),
  'bytes': () => new Uint8Array([ 3, 1, 2 ]),
  'like an array': () => ({ length: 3, 0: 3, 1: 1, 2: 2 })
};
const answers = {
  'number': [ (a, b) => a - b, '1,2,3' ],
  'text': [ (a, b) => String(a - b), '1,2,3' ],
  'object': [ (a, b) => ({ valueOf: () => a - b }), '1,2,3' ],
  'nothing': [ () => {}, '3,1,2' ],
  'null': [ () => null, '3,1,2' ],
  'boolean': [ () => false, '3,1,2' ],
  'words': [ () => 'less', '3,1,2' ],
  'BigInt': [ (a, b) => BigInt(a) - BigInt(b), TypeError ],
  'symbol': [ () => Symbol('less'), TypeError ]
};
const outcome = f => { try { return f(); } catch (e) { return e.constructor; } };
const show = x => typeof x === 'function' ? x.name : x;
for (const l of Object.keys(lists)) for (const a of Object.keys(answers)) {
  const [ f, want ] = answers[a];
  const got = outcome(() => Array.prototype.join.call(Array.prototype.sort.call(lists[l](), f)));
  if (got !== want) throw new Error(`${l}, ${a}: got ${show(got)}, want ${show(want)}`);
  if (l === 'like an array') continue;
  const own = outcome(() => lists[l]().sort(f).join());
  if (own !== want) throw new Error(`${l}.sort, ${a}: got ${show(own)}, want ${show(want)}`);
  const copy = outcome(() => lists[l]().toSorted(f).join());
  if (copy !== want) throw new Error(`${l}.toSorted, ${a}: got ${show(copy)}, want ${show(want)}`);
}

const big = [ [ (a, b) => a < b ? -1 : 1, '1,2,3' ], [ (a, b) => a - b, TypeError ], [ () => 0n, TypeError ] ];
for (const [ f, want ] of big) {
  const got = outcome(() => new BigInt64Array([ 3n, 1n, 2n ]).sort(f).join());
  if (got !== want) throw new Error(`BigInt64Array, ${f}: got ${show(got)}, want ${show(want)}`);
}
