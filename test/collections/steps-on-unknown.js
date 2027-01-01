// iterators of values nobody knows, stepped by hand, by loops, by patterns and by what compilers of TypeScript write
const hidden = JSON.parse('{}'), any = x => { hidden[process.argv[1]] = x; return hidden[process.argv[1]]; };
const check = (got, want, what) => {
  if (got !== want) throw new Error(`${what}: got ${got}, want ${want}`);
};
const show = x => Array.isArray(x) ? `[${x.map(show).join()}]` : typeof x === 'string' ? `'${x}'` : String(x);
const result = r => `${Object.keys(r)}:${show(r.value)}/${r.done}`;
const values = o => {
  const m = typeof Symbol === 'function' && o[Symbol.iterator];
  if (m) return m.call(o);
  let i = 0;
  return { next: () => ({ value: o[i++], done: i > o.length }) };
};
// two more than there are
const byHand = any((it, and = () => {}) => {
  const out = [];
  for (let more = 2, i = 0; more; i++) {
    const r = it.next();
    out.push(r);
    if (r.done) more--;
    and(i);
  }
  return out.map(result).join(' ');
});
const byLoop = any((it, and = () => {}) => {
  const out = [];
  let i = 0;
  for (const x of it) {
    out.push(x);
    and(i++);
  }
  return show(out);
});
const helper = any((o, and = () => {}) => {
  const out = [];
  let i = 0;
  for (let it = values(o), r = it.next(); !r.done; r = it.next()) {
    out.push(r.value);
    and(i++);
  }
  return show(out);
});
const read = any((o, n) => {
  const it = values(o), out = [];
  let r;
  while ((n === undefined || n-- > 0) && !(r = it.next()).done) out.push(r.value);
  return show(out);
});
const first = any(o => {
  const [ a, b = 'none', ...rest ] = o;
  return show([ a, b, rest ]);
});
const all = (make, want, what) => {
  check(byLoop(make()), want, `${what}, loop`);
  check(helper(make()), want, `${what}, helper`);
  check(show([ ...make() ]), want, `${what}, spread`);
  check(show(Array.from(any(make()))), want, `${what}, from`);
};

const grown = n => {
  let text = '';
  for (let i = 0; i < n; i++) text += String.fromCharCode(97 + i % 26);
  return text;
};
const growing = () => {
  const o = any([ 'a', 'b' ]);
  for (let i = 0; i < 200; i++) o[1] += 'a text that grows ';
  return o;
};
const gone = () => {
  const o = any([ 1 ]), next = any([ 7, 8, 9 ]);
  o.length = 3 + next.length * 2;
  return o;
};
const list = () => any([ 0, -0, 'a', null, undefined, NaN, true, 2 ** 40 ]);
const listed = '[0,0,\'a\',null,undefined,NaN,true,1099511627776]';
for (let i = 0; i < 3; i++) {
  all(list, listed, 'a list');
  all(() => list().values(), listed, 'values()');
  all(() => list().keys(), '[0,1,2,3,4,5,6,7]', 'keys()');
  all(() => list().entries(), '[[0,0],[1,0],[2,\'a\'],[3,null],[4,undefined],[5,NaN],[6,true],[7,1099511627776]]', 'entries()');
  all(() => any([]), '[]', 'nothing');
  all(() => any([]).entries(), '[]', 'entries of nothing');
  all(() => any([ , 1, , ]), '[undefined,1,undefined]', 'holes');
  all(() => any([ , 1, , ]).keys(), '[0,1,2]', 'keys of holes');
  all(() => any([ , 1, , ]).entries(), '[[0,undefined],[1,1],[2,undefined]]', 'entries of holes');
  all(() => any([ grown(3), grown(40) ]), `['abc','${grown(40)}']`, 'texts that grew');
  all(growing, `['a','b${'a text that grows '.repeat(200)}']`, 'texts that still grow');
  all(gone, `[1${',undefined'.repeat(8)}]`, 'a list longer than its elements');
  all(() => any(new Set([ 1, 'b', -0 ])), '[1,\'b\',0]', 'a set');
  all(() => any(new Set([ 1, 'b' ])).entries(), '[[1,1],[\'b\',\'b\']]', 'entries of a set');
  all(() => any(new Map([ [ 1, 'x' ], [ 'b', undefined ] ])), '[[1,\'x\'],[\'b\',undefined]]', 'a map');
  all(() => any(new Map([ [ 1, 'x' ], [ 'b', undefined ] ])).keys(), '[1,\'b\']', 'keys of a map');
  all(() => any(new Map([ [ 1, 'x' ], [ 'b', undefined ] ])).values(), '[\'x\',undefined]', 'values of a map');
  all(() => any('a\u{1f600}b\ud800'), '[\'a\',\'\u{1f600}\',\'b\',\'\ud800\']', 'a text');
  all(() => any(new Float32Array([ 1.5, -0, NaN ])), '[1.5,0,NaN]', 'a typed array');
  all(() => any(new BigInt64Array([ -1n, 5n ])).entries(), '[[0,-1],[1,5]]', 'entries of a typed array');
}
check(Object.is([ ...any([ -0 ]).values() ][0], -0), true, 'the sign of zero');
check(byHand(list().values()), 'value,done:0/false value,done:0/false value,done:\'a\'/false value,done:null/false value,done:undefined/false value,done:NaN/false value,done:true/false value,done:1099511627776/false value,done:undefined/true value,done:undefined/true', 'results');
check(byHand(any([ 5 ]).keys()), 'value,done:0/false value,done:undefined/true value,done:undefined/true', 'results of keys');
check(byHand(any([ , 5 ]).entries()), 'value,done:[0,undefined]/false value,done:[1,5]/false value,done:undefined/true value,done:undefined/true', 'results of entries');
check(byHand(any(new Set([ 5 ])).values()), 'value,done:5/false value,done:undefined/true value,done:undefined/true', 'results of a set');
check(byHand(any(new Map([ [ 5, 6 ] ])).entries()), 'value,done:[5,6]/false value,done:undefined/true value,done:undefined/true', 'results of a map');
check(byHand(any('ab')[Symbol.iterator]()), 'value,done:\'a\'/false value,done:\'b\'/false value,done:undefined/true value,done:undefined/true', 'results of a text');

// each result is a new object that anyone can change
{
  const it = any([ 1, 2 ]).values(), a = it.next(), b = it.next();
  a.value = 'changed';
  a.more = 1;
  delete b.done;
  const c = it.next(), d = it.next();
  check([ a, b, c, d ].map(result).join(' ') + (c === d), 'value,done,more:\'changed\'/false value:2/undefined value,done:undefined/true value,done:undefined/truefalse', 'kept results');
  check(JSON.stringify(Object.getOwnPropertyDescriptor(any([ 1 ]).keys().next(), 'done')), '{"value":false,"writable":true,"enumerable":true,"configurable":true}', 'what done is');
  check(Object.getPrototypeOf(any([ 1 ]).keys().next()) === Object.prototype, true, 'the prototype of a result');
}

// one that is done stays so
for (const [ what, make, add ] of [
  [ 'a list', () => [ 1, 2 ], o => o.push(3) ],
  [ 'a set', () => new Set([ 1, 2 ]), o => o.add(3) ],
  [ 'a map', () => new Map([ [ 1, 1 ], [ 2, 2 ] ]), o => o.set(3, 3) ]
]) for (const kind of [ 'values', 'keys', 'entries' ]) {
  const o = any(make()), it = o[kind](), out = [];
  for (let i = 0; i < 2; i++) out.push(it.next().done);
  add(o);
  for (let i = 0; i < 2; i++) out.push(it.next().done);
  add(o);
  out.push(it.next().done, [ ...it ].length);
  check(out.join(), 'false,false,false,true,true,0', `${what}, ${kind}, added to`);
  const later = any(make()), late = later[kind]();
  for (const x of late) if (x === 9) break;
  add(later);
  check([ ...late ].length, 0, `${what}, ${kind}, after a loop`);
  const left = any(make())[kind]();
  for (const x of left) break;
  check([ ...left ].length, 1, `${what}, ${kind}, after a loop that left`);
}

// what changes meanwhile
for (const walk of [ byLoop, helper ]) {
  const shrinks = any([ 1, 2, 3, 4, 5, 6 ]);
  check(walk(shrinks, i => { if (i === 1) shrinks.length = 3; }), '[1,2,3]', 'shrinks');
  const grows = any([ 1, 2 ]);
  check(walk(grows, i => { if (i < 20) grows.push(i); }), '[1,2,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19]', 'grows');
  const shifts = any([ 1, 2, 3, 4 ]);
  check(walk(shifts, () => { shifts.shift(); }), '[1,3]', 'shifts');
  const longer = any([ 1 ]);
  check(walk(longer, i => { if (!i) longer.length = 4; }), '[1,undefined,undefined,undefined]', 'longer without elements');
  const gaps = any([ 1, 2, 3 ]);
  check(walk(gaps, i => { if (!i) delete gaps[1]; }), '[1,undefined,3]', 'a deleted element');
  const set = any(new Set([ 1, 2, 3 ]));
  check(walk(set, i => { if (i < 30) { set.add(10 + i); set.delete(i); } }), `[1,2,3,${Array.from({ length: 30 }, (_, i) => 10 + i)}]`, 'a set that changes');
  const map = any(new Map([ [ 1, 'a' ], [ 2, 'b' ], [ 3, 'c' ] ]));
  check(walk(map, i => {
    if (!i) {
      map.delete(1);
      map.delete(2);
      for (let k = 0; k < 40; k++) map.set(`k${k}`, k);
      for (let k = 1; k < 40; k++) map.delete(`k${k}`);
    }
  }), '[[1,\'a\'],[3,\'c\'],[\'k0\',0]]', 'a map that changes');
  const cleared = any(new Set([ 1, 2, 3 ]));
  check(walk(cleared, i => { if (!i) { cleared.clear(); cleared.add('new'); } }), '[1,\'new\']', 'a set that is cleared');
}

// lists that have more than elements, and what only looks like one
const getter = any([ 1, 2, 3 ]);
Object.defineProperty(getter, 1, { get: () => 'got' });
all(() => getter, '[1,\'got\',3]', 'a getter');
all(() => getter.entries(), '[[0,1],[1,\'got\'],[2,3]]', 'entries with a getter');
all(() => any(Object.assign([ 1, 2 ], { name: 'x' })), '[1,2]', 'a list with a name');
all(() => any(Object.freeze([ 1, 2 ])), '[1,2]', 'a frozen list');
all(() => any([]).values.call(any({ length: 3, 0: 'a', 2: 'c' })), '[\'a\',undefined,\'c\']', 'something like a list');
all(() => any([]).keys.call(any({ length: '2' })), '[0,1]', 'keys of something like a list');
all(() => any([]).entries.call(any('ab')), '[[0,\'a\'],[1,\'b\']]', 'entries of a text');
all(() => any([]).values.call(any(new Uint8Array(2))), '[0,0]', 'a typed array');
class Own extends Array {}
all(() => any(Own.from([ 1, 2 ])), '[1,2]', 'a class of its own');
class Twice extends Array {
  * [Symbol.iterator]() {
    for (let i = 0; i < this.length; i++) yield this[i] * 2;
  }
}
all(() => any(Twice.from([ 1, 2 ])), '[2,4]', 'an iterator of its own');
all(() => any([ 1, 2 ]).values().map(x => x + 1), '[2,3]', 'a helper');

for (const make of [ () => [ 5, 6 ], () => Object.assign(new Set([ 5, 6 ]), { pop() {
  const last = [ ...this ].at(-1);
  this.delete(last);
  return last;
} }) ]) all(() => {
  const it = any(make());
  it.next = () => ({ done: !(it.length ?? it.size), value: it.pop() });
  return any({ [Symbol.iterator]: () => it });
}, '[6,5]', 'a list or set that is an iterator');

// a next of its own, also later
{
  const it = any([ 1, 2, 3 ]).values();
  check(it.next().value, 1, 'before');
  let calls = 0;
  const real = it.next;
  it.next = function () {
    calls++;
    return real.call(this);
  };
  check(show([ ...it ]) + calls, '[2,3]3', 'its own next');
  const limited = any([ 1, 2, 3, 4 ]).values();
  limited.next = () => ({ done: true });
  check(byLoop(limited) + helper({ [Symbol.iterator]: () => limited }), '[][]', 'a next that ends');
  check((() => {
    try {
      return any([ 1 ]).values().next.call(any(new Set([ 1 ])).values());
    } catch (e) {
      return e.name;
    }
  })(), 'TypeError', 'the next of another kind');
}

// what compilers of TypeScript write
const __read = any((o, n) => {
  const m = typeof Symbol === 'function' && o[Symbol.iterator];
  if (!m) return o;
  const i = m.call(o), ar = [];
  let r, e;
  try {
    while ((n === void 0 || n-- > 0) && !(r = i.next()).done) ar.push(r.value);
  } catch (error) {
    e = { error };
  } finally {
    try {
      const end = i['return'];
      if (r && !r.done && end) end.call(i);
    } finally {
      if (e) throw e.error;
    }
  }
  return ar;
});
check(show(__read(any([ 1, 2, 3 ]), 2)) + show(__read(any([ 1, 2, 3 ]))) + show(__read(any(new Map([ [ 1, 2 ] ])))), '[1,2][1,2,3][[1,2]]', 'read');
check(read(any([ 1, 2, 3 ]), 2) + read(any(new Set([ 1 ]))) + read(any('ab')), '[1,2][1][\'a\',\'b\']', 'read by hand');
check(first(any([ 1 ])) + first(any([ 1, 2, 3, 4 ])) + first(any([ 1, 2 ]).entries()) + first(any(new Set([ 1, undefined, 3 ]))) + first(any('xyz')), '[1,\'none\',[]][1,2,[3,4]][[0,1],[1,2],[]][1,\'none\',[3]][\'x\',\'y\',[\'z\']]', 'patterns');

// many at once, older than what they walk
{
  const all = [];
  for (let i = 0; i < 2000; i++) all.push(any([ `a${i}`, { i }, [ i ] ]).entries(), any(new Map([ [ i, `m${i}` ] ])).values());
  let junk = [], sum = 0;
  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < 40000; i++) junk.push({ i, text: `t${i}` });
    junk = [];
    for (let i = 0; i < all.length; i += 2) {
      const a = all[i].next(), m = all[i + 1].next(), n = i / 2;
      check(a.value[0], round, 'the place');
      check(round === 0 ? a.value[1] : round === 1 ? a.value[1].i : a.value[1][0], round === 0 ? `a${n}` : n, 'the element');
      check(m.value, round ? undefined : `m${n}`, 'the value of a map');
      sum += m.done;
    }
  }
  check(sum, 4000, 'how many were done');
}

// what a loop needed is used again by the next one, which may be younger
{
  const collect = any(() => {
    let n = 0;
    for (let i = 0; i < 12; i++) n += any('x').repeat(4e6 + i).length;
    return n;
  });
  const makes = [
    n => new Set([ { n }, { n: n + 1 }, { n: n + 2 } ]),
    n => new Map([ [ 0, { n } ], [ 1, { n: n + 1 } ], [ 2, { n: n + 2 } ] ]),
    n => new Float64Array([ n, n + 1, n + 2 ]),
    n => (function* () {
      for (let i = 0; i < 3; i++) yield { n: n + i };
    })()
  ].map(any), sums = [], number = x => x.n ?? x[1]?.n ?? x;
  const ways = [
    o => {
      let sum = 0;
      for (const x of o()) {
        collect();
        sum += number(x);
      }
      return sum;
    },
    o => {
      let sum = 0;
      for (let it = values(o()), r = it.next(); !r.done; r = it.next()) {
        collect();
        sum += number(r.value);
      }
      return sum;
    }
  ].map(any);
  for (const make of makes) for (let n = 0; n < 4; n++) sums.push(ways[n % 2](() => make(n)));
  check(sums.join(), Array(makes.length).fill('3,6,9,12').join(), 'loops one after the other');
}

// last, as all loops ask then
{
  const iterator = Array.prototype[Symbol.iterator];
  Array.prototype[Symbol.iterator] = function () { return iterator.call([ 'other' ]); };
  const other = [ helper(any([ 1, 2 ])), byLoop(any([ 1, 2 ])), byLoop(any([ 1, 2 ]).values()) ].join('');
  Array.prototype[Symbol.iterator] = iterator;
  check(other, '[\'other\'][\'other\'][1,2]', 'a replaced iterator');
}
console.log('ok');
