// what all generators inherit, changed
const check = (name, got, want) => {
  if (got !== want) throw new Error(name + ': ' + got + ', not ' + want);
};
const hidden = JSON.parse('{}');
const unknown = x => { hidden[process.argv[1]] = x; return hidden[process.argv[1]]; };
const log = [];
const logged = () => log.splice(0).join(' ');
function* three() { try { yield 1; yield 2; yield 3; } finally { log.push('end'); } }
class Bag { *[Symbol.iterator]() { yield 1; yield 2; yield 3; } }
const all = list => { const out = []; for (const x of list) out.push(x); return out.join(); };
const first = list => { for (const x of list) return x; };
const ways = () => [ all(three()), [ ...three() ], Array.from(three()), all(new Bag), [ ...new Bag ], all(unknown(three())), all(unknown(new Bag)), three().next().value, unknown(three()).next().value, all(function* () { yield* three(); }()) ].join(' ');
check('before', ways(), '1,2,3 1,2,3 1,2,3 1,2,3 1,2,3 1,2,3 1,2,3 1 1 1,2,3');
logged();
const shared = Object.getPrototypeOf(Object.getPrototypeOf(three())), { next, return: end } = shared, iterates = Object.getPrototypeOf(shared), iterator = iterates[Symbol.iterator];
shared.next = function (x) { const r = next.call(this, x); return { value: r.done ? undefined : r.value + 10, done: r.done }; };
check('next', [ all(three()), [ ...three() ], Array.from(three()), all(new Bag), [ ...new Bag ], all(unknown(three())), all(unknown(new Bag)), three().next().value, unknown(three()).next().value ].join(' '), '11,12,13 11,12,13 11,12,13 11,12,13 11,12,13 11,12,13 11,12,13 11 11');
check('next, twice', all(function* () { yield* three(); }()), '21,22,23');
shared.next = next;
check('put back', ways(), '1,2,3 1,2,3 1,2,3 1,2,3 1,2,3 1,2,3 1,2,3 1 1 1,2,3');
logged();
shared.return = function (x) { log.push('return'); return end.call(this, x); };
first(three());
first(unknown(three()));
check('return', logged(), 'return end return end');
shared.return = end;
iterates[Symbol.iterator] = function () { log.push('iterator'); return iterator.call(this); };
check('iterator', all(three()) + ' ' + all(unknown(three())) + ' ' + logged(), '1,2,3 1,2,3 iterator end iterator end');
iterates[Symbol.iterator] = iterator;
check('all put back', ways(), '1,2,3 1,2,3 1,2,3 1,2,3 1,2,3 1,2,3 1,2,3 1 1 1,2,3');
