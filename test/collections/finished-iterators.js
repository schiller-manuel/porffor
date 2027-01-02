// iterators that said they are done stay so when more is added, and keys of arrays don't read elements

const said = [], say = (...x) => said.push(x.map(v => JSON.stringify(v) ?? 'undefined').join(' '));
const later = x => process.argv.length > 99 ? null : x;

const add = { array: (x, v) => x.push(v), map: (x, v) => x.set(v, v), set: (x, v) => x.add(v) };
const make = { array: () => [ 1, 2 ], map: () => new Map([ [ 1, 1 ], [ 2, 2 ] ]), set: () => new Set([ 1, 2 ]) };
const ways = {
  spread: it => [ ...it ].length,
  loop: it => { let n = 0; for (const x of it) n++; return n; },
  next: it => { let n = 0; while (!it.next().done) n++; return n; },
  from: it => Array.from(it).length,
  rest: it => { const [ a, ...b ] = it; return b.length + 1; },
  more: it => { const [ a, b, c ] = it; return c === undefined ? 2 : 3; },
  toArray: it => it.toArray().length,
  drop: it => it.drop(1).toArray().length + 1
};
for (const kind in make) for (const what of [ 'keys', 'values', 'entries' ]) {
  const out = [];
  for (const a in ways) for (const b in ways) {
    const list = later(make[kind]()), it = list[what](), first = ways[a](it);
    add[kind](list, 3);
    let second;
    try { second = ways[b](it); } catch (e) { second = e.constructor.name; }
    out.push(first + '' + second);
  }
  say(kind, what, out.join(' '));
}

// a list that gets shorter and longer again
for (const what of [ 'keys', 'values', 'entries' ]) {
  const list = later([ 1, 2, 3, 4 ]), it = list[what]();
  it.next(); it.next(); it.next();
  list.length = 1;
  say(what, it.next(), (list.push(5, 6, 7, 8), it.next()), [ ...it ]);
}

// typed where everything is known
{
  const seen = new Set([ 'a', 'b' ]), it = seen.values();
  let all = '';
  for (const x of it) all += x;
  seen.add('c');
  for (const x of it) all += x;
  say(all, it.next());
  const counts = new Map([ [ 'x', 1 ] ]), pairs = counts.entries();
  for (const [ k, v ] of pairs) all += k + v;
  counts.set('y', 2);
  for (const [ k, v ] of pairs) all += k + v;
  say(all, pairs.next());
}

// keys don't read
{
  let reads = 0;
  const holes = later([ 1, , 3 ]);
  Object.defineProperty(Array.prototype, 1, { configurable: true, get() { reads++; return 'one'; } });
  Object.defineProperty(holes, 2, { get() { reads++; return 'two'; } });
  say([ ...holes.keys() ], reads, [ ...Array.prototype.keys.call({ length: 2, get 0() { reads++; return 0; } }) ], reads);
  const keys = holes.keys();
  say(keys.next(), keys.next(), reads, Array.from(holes.keys()), reads);
  say([ ...holes.values() ], reads, [ ...holes.entries() ], reads);
  delete Array.prototype[1];
}

const want = [
  '"array" "keys" "20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21"',
  '"array" "values" "20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21"',
  '"array" "entries" "20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21"',
  '"map" "keys" "20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21"',
  '"map" "values" "20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21"',
  '"map" "entries" "20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21"',
  '"set" "keys" "20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21"',
  '"set" "values" "20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21"',
  '"set" "entries" "20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21 20 20 20 20 21 22 20 21"',
  '"keys" {"done":true} {"done":true} []',
  '"values" {"done":true} {"done":true} []',
  '"entries" {"done":true} {"done":true} []',
  '"ab" {"done":true}',
  '"abx1" {"done":true}',
  '[0,1,2] 0 [0,1] 0',
  '{"value":0,"done":false} {"value":1,"done":false} 0 [0,1,2] 0',
  '[1,"one","two"] 2 [[0,1],[1,"one"],[2,"two"]] 4'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
