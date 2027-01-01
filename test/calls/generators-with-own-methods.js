// next, return and Symbol.iterator of one generator
const check = (name, got, want) => {
  if (got !== want) throw new Error(name + ': ' + got + ', not ' + want);
};
const hidden = JSON.parse('{}');
const unknown = x => { hidden[process.argv[1]] = x; return hidden[process.argv[1]]; };
const log = [];
const logged = () => log.splice(0).join(' ');
function* three() { try { yield 1; yield 2; yield 3; } finally { log.push('end'); } }
const all = list => { const out = []; for (const x of list) out.push(x); return out.join(); };
const first = list => { for (const x of list) return x; };
const counting = n => { let i = 0; return () => i < n ? { value: 10 * ++i, done: false } : { value: undefined, done: true }; };
const changed = n => { const g = three(); g.next = counting(n); return g; };

check('usual', all(three()) + ' ' + [ ...three() ], '1,2,3 1,2,3');
check('ended', logged(), 'end end');
check('own next', [ all(changed(2)), [ ...changed(3) ], Array.from(changed(1)), [ ...new Set(changed(2)) ], changed(1).next().value, (([ a, ...b ]) => a + '-' + b)(changed(3)) ].join(' '), '10,20 10,20,30 10 10,20 10 10-20,30');
check('own next, unknown', [ all(unknown(changed(2))), [ ...unknown(changed(3)) ], unknown(changed(1)).next().value ].join(' '), '10,20 10,20,30 10');
check('own next inside', all(function* () { yield* changed(2); }()) + ' ' + all(function* () { yield* unknown(changed(2)); }()), '10,20 10,20');
check('none of them began', logged(), '');
{
  const g = three();
  g.return = () => { log.push('return'); return {}; };
  first(g);
  check('own return', logged(), 'return');
  check('goes on', all(g) + ' ' + logged(), '2,3 end');
}
{
  const g = three();
  for (const x of g) {
    g.return = () => { log.push('late'); return {}; };
    break;
  }
  check('return since', logged() + ' ' + g.next().value, 'late 2');
  const h = three();
  let sum = 0;
  for (const x of h) {
    sum += x;
    h.next = () => ({ value: 100, done: false });
  }
  check('next since', sum + ' ' + logged() + ' ' + h.next().value, '6 end 100');
}
{
  const g = three();
  g[Symbol.iterator] = () => [ 5, 6 ].values();
  check('own iterator', all(g) + ' ' + [ ...g ] + ' ' + all(unknown(g)) + ' ' + g.next().value, '5,6 5,6 5,6 1');
  const h = three();
  Object.setPrototypeOf(h, { next: counting(2), [Symbol.iterator]() { return this; } });
  check('another prototype', all(h) + ' ' + (h.return === undefined), '10,20 true');
  const i = three();
  Object.defineProperty(i, 'next', { get() { log.push('asked'); return counting(1); } });
  check('a getter', all(i) + ' ' + logged(), '10 asked');
  const j = three();
  j.label = 'x';
  check('something else', all(j) + ' ' + j.label, '1,2,3 x');
}
// what gives a generator
{
  const bag = { *[Symbol.iterator]() { yield 4; yield 5; } }, strange = { [Symbol.iterator]: () => changed(2) };
  check('made by a method', [ all(bag), [ ...bag ], all(unknown(bag)), [ ...unknown(bag) ], all(strange), [ ...strange ], all(unknown(strange)), [ ...unknown(strange) ] ].join(' '), '4,5 4,5 4,5 4,5 10,20 10,20 10,20 10,20');
  logged();
  const ends = { [Symbol.iterator]: () => three() };
  check('left', first(ends) + first(unknown(ends)) + ' ' + logged(), '2 end end');
}
