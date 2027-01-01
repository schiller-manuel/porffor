// what new Promise and Promise.withResolvers hand out: functions that remember nothing but their promise
import assert from 'node:assert';

const log = [], one = Number(JSON.parse('1'));
const kept = [];
// functions and values nothing is known about
const [ hidden ] = JSON.parse('[1]').map(() => ({ make: f => new Promise(f), resolvers: () => Promise.withResolvers(), call: (f, ...args) => f(...args) }));
const same = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: ${JSON.stringify(got)} instead of ${JSON.stringify(want)}`); };

const looks = (f, what) => {
  same([ typeof f, f.name, f.length, Object.getOwnPropertyNames(f).sort(), 'prototype' in f, Object.getPrototypeOf(f) === Function.prototype ], [ 'function', '', 1, [ 'length', 'name' ], false, true ], what);
  assert.throws(() => new f(1), TypeError);
  assert.throws(() => Reflect.construct(Object, [], f), TypeError);
  f.own = what;
  assert(f.own === what && !('own' in Function.prototype));
  assert(f.bind(null, 1).name === 'bound ' && f.bind(null, 1).length === 0);
};

const states = async (list, want, what) => {
  const got = (await Promise.allSettled(list)).map(x => x.status === 'fulfilled' ? [ 'ok', x.value ] : [ 'no', x.reason instanceof Error ? x.reason.constructor.name : x.reason ]);
  same(got, want, what);
};

const typed = async () => {
  // only the first counts
  await states([
    new Promise(resolve => { resolve(one); resolve(one + 1); }),
    new Promise((resolve, reject) => { resolve(one); reject(one + 1); }),
    new Promise((resolve, reject) => { reject(one); resolve(one + 1); }),
    new Promise((resolve, reject) => { reject(one); reject(one + 1); }),
    new Promise(resolve => { resolve(one + 2); throw new Error('late'); }),
    new Promise((resolve, reject) => { reject(one + 2); throw new Error('late'); }),
    new Promise(() => { throw new RangeError('early'); }),
    new Promise(resolve => resolve()),
    new Promise((resolve, reject) => reject()),
    new Promise(resolve => resolve(Promise.resolve(one + 3))),
    new Promise(resolve => resolve(Promise.reject(one + 3))),
    new Promise((resolve, reject) => reject(one + 4)),
    // a promise that isn't settled yet is the one that counts as well
    new Promise((resolve, reject) => { resolve(new Promise(go => { setTimeout(go, 1, one + 5); })); reject(one); throw one; })
  ], [ [ 'ok', 1 ], [ 'ok', 1 ], [ 'no', 1 ], [ 'no', 1 ], [ 'ok', 3 ], [ 'no', 3 ], [ 'no', 'RangeError' ], [ 'ok', undefined ], [ 'no', undefined ], [ 'ok', 4 ], [ 'no', 4 ], [ 'no', 5 ], [ 'ok', 6 ] ], 'new');

  let itself;
  itself = new Promise(resolve => { kept.push(resolve); });
  kept.pop()(itself);
  await states([ itself ], [ [ 'no', 'TypeError' ] ], 'itself');

  const order = [], thenable = { get then() { order.push('get'); return (ok, no) => { order.push('call'); ok(one + 6); no(0); throw 1; }; } };
  const p = new Promise(resolve => { resolve(thenable); order.push('after'); });
  order.push('made');
  await states([ p, new Promise(resolve => resolve({ then: 1 })).then(x => x.then), new Promise(resolve => resolve({ get then() { throw one; } })) ], [ [ 'ok', 7 ], [ 'ok', 1 ], [ 'no', 1 ] ], 'thenables');
  same(order, [ 'get', 'after', 'made', 'call' ], 'order of thenables');
};

const shapes = async () => {
  // what executors look at
  const counted = [];
  await states([
    new Promise(function () { counted.push(arguments.length, typeof arguments[1]); arguments[0](one); }),
    new Promise((...both) => { counted.push(both.length, typeof both[1]); both[1](one); }),
    new Promise((resolve, ...rest) => { counted.push(rest.length, typeof rest[0]); rest[0](one); }),
    new Promise((resolve, reject, more = 'none') => { counted.push(more); resolve(one); }),
    new Promise((resolve, reject = 'none') => { counted.push(typeof reject); reject(one); }),
    new Promise(function (resolve) { counted.push(this, arguments.length); arguments[1](one); }),
    new Promise((function (x, resolve, reject) { counted.push(x); reject(one); }).bind(null, 'bound')),
    new Promise(new Proxy((resolve, reject) => { reject(one); }, { apply(f, self, args) { counted.push(args.length, self); return f(...args); } }))
  ], [ [ 'ok', 1 ], [ 'no', 1 ], [ 'no', 1 ], [ 'ok', 1 ], [ 'no', 1 ], [ 'no', 1 ], [ 'no', 1 ], [ 'no', 1 ] ], 'executors');
  same(counted, [ 2, 'function', 2, 'function', 1, 'function', 'none', 'function', undefined, 2, 'bound', 2, undefined ], 'what they saw');
  for (const f of [ undefined, null, 1, 'text', {}, [] ]) assert.throws(() => new Promise(f), TypeError);
  assert.throws(() => Promise(() => {}), TypeError);

  let made;
  class Own extends Promise { constructor(f) { super((a, b) => { looks(a, 'of super'); looks(b, 'of super'); made = [ a, b ]; f(a, b); }); } }
  const own = new Own(resolve => { resolve(one); });
  assert(own instanceof Own && made[0] !== made[1]);
  const other = Reflect.construct(Promise, [ resolve => { resolve(one + 1); } ], Own);
  assert(other instanceof Own);
  await states([ own, other ], [ [ 'ok', 1 ], [ 'ok', 2 ] ], 'subclasses');
};

const unknown = async () => {
  let a, b;
  const p = hidden.make((x, y) => { a = x; b = y; }), { promise, resolve, reject } = hidden.resolvers();
  for (const f of [ a, b, resolve, reject ]) looks(f, 'unknown');
  assert(a !== b && resolve !== reject && Object.keys(hidden.resolvers()).join() === 'promise,resolve,reject');
  hidden.call(a, one + 8);
  hidden.call(b, 0);
  hidden.call(reject, one + 9);
  hidden.call(resolve, 0);
  await states([ p, promise, hidden.make(go => go(one)), hidden.make(() => { throw one; }), hidden.make(function () { arguments[1](one + 1); }) ], [ [ 'ok', 9 ], [ 'no', 10 ], [ 'ok', 1 ], [ 'no', 1 ], [ 'no', 2 ] ], 'unknown');
  const all = [ a, b, resolve, reject ].map(f => f.own);
  same(all, [ 'unknown', 'unknown', 'unknown', 'unknown' ], 'own properties');
};

const resolvers = async () => {
  const { promise, resolve, reject } = Promise.withResolvers(), second = Promise.withResolvers();
  second.reject(one);
  second.resolve(0);
  setTimeout(() => { resolve(one); reject(0); resolve(0); }, 1);
  await states([ promise, second.promise ], [ [ 'ok', 1 ], [ 'no', 1 ] ], 'resolvers');
};

process.on('rejectionHandled', () => {});
typed().then(shapes).then(unknown).then(resolvers).then(() => console.log('ok'), e => { console.log(e); process.exit(1); });
