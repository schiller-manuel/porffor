// the same with methods the program replaces
const n = process.argv.length > 5 ? 2 : 1, S = Symbol.iterator;
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const log = [], original = Array.prototype[S], stepper = Object.getPrototypeOf([][S]());
const hand = o => { const r = [], m = o[S], v = m.call(o); let s; for (s = v.next(); !s.done; s = v.next()) { r.push(s.value); if (r.length === 2) break; } if (!s.done && v.return) v.return(); return r.join(' '); };

test('before', '1 2,1 2,3 4', () => [ hand([ n, 2 ]), hand([ n, 2, 3 ]), hand(new Set([ 3, 4 ])) ]);
test('a return for all of them', '1 2,1 2 left,1 left', () => {
  stepper.return = function () { log.push('left'); return {}; };
  const r = [ hand([ n, 2 ]) ];
  log.length = 0;
  r.push([ hand([ n, 2, 3 ]), ...log ].join(' '));
  log.length = 0;
  for (const x of [ n, 2 ][S]()) { log.unshift(x); break; }
  r.push(log.join(' '));
  delete stepper.return;
  return r;
});
test('another iterator for lists', '5 6 mine,1 2', () => {
  log.length = 0;
  Array.prototype[S] = function () { log.push('mine'); return original.call(this.length === 2 ? [ 5, 6 ] : this); };
  const r = [ [ hand([ n, 2 ]), ...log.slice(0, 1) ].join(' ') ];
  Array.prototype[S] = original;
  return r.concat(hand([ n, 2 ]));
});
test('for one list', '7,1 2', () => {
  const l = [ n, 2 ];
  l[S] = function* () { yield 7; };
  return [ hand(l), hand([ n, 2 ]) ];
});
test('for sets', 'k 1 2,1 2', () => {
  log.length = 0;
  const { keys } = Set.prototype;
  Set.prototype.keys = function () { log.push('k'); return keys.call(this); };
  const s = new Set([ n, 2 ]), r = [ ...s.keys() ];
  return [ [ ...log, ...r ].join(' '), hand(s) ];
});
test('another next', 'string string number,number number number', () => {
  const l = [ n, 2 ], s = new Set([ n, 2 ]), m = new Map([ [ n, 2 ] ]), first = r => { for (const x of l[S]()) { r.push(typeof x); break; } const it = s.keys(), other = m.keys(); for (const x of it) { r.push(typeof x); break; } for (const x of other) { r.push(typeof x); break; } return r.join(' '); };
  const change = p => { const { next } = p; p.next = function () { const r = next.call(this); return { done: r.done, value: r.value + '' }; }; return () => { p.next = next; }; };
  const undo = [ change(stepper), change(Object.getPrototypeOf(s.keys())) ], r = [ first([]) ];
  undo[0]();
  undo[1]();
  return r.concat(first([]));
});
process.exit(failed ? 1 : 0);
