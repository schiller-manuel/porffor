// going over the iterators of sets and maps when the program replaces their next()
const n = process.argv.length > 5 ? 2 : 1;
const set = new Set([ n, 2 ]), map = new Map([ [ n, 3 ] ]);
const keys = () => { const r = [], it = set.values(); for (const x of it) r.push(typeof x); return r.join(' '); };
const values = () => { const r = [], it = map.values(); for (const x of it) r.push(typeof x); return r.join(' '); };
const list = () => { const it = set.values(); return [ ...it ].map(x => x + 1).join(' '); };
const all = () => [ keys(), values(), list() ].join(', ');

const want = [ 'number number, number, 2 3', 'string string, string, 11 21', 'number number, number, 2 3' ], got = [ all() ];
const change = p => {
  const { next } = p;
  p.next = function () { const r = next.call(this); return { done: r.done, value: r.value + '' }; };
  return () => { p.next = next; };
};
const undo = change(Object.getPrototypeOf(set.values())), other = change(Object.getPrototypeOf(map.values()));
got.push(all());
undo();
other();
got.push(all());
if (got.join() !== want.join()) { console.log('got', got.join(' | ')); process.exit(1); }
