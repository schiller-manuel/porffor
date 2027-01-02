// loops over maps and sets of classes that extend them, with and without iterators of their own
import assert from 'node:assert';

const one = Number(JSON.parse('1'));
const same = (a, b) => assert.deepStrictEqual(a, b);

// classes the analysis knows, next to what they extend
{
  class Own extends Map { *[Symbol.iterator]() { yield [ 'own', this.size ]; } }
  class Plain extends Map { add(k) { return this.set(k, k); } }
  class Mine extends Set { *[Symbol.iterator]() { yield 'mine'; } }
  const go = m => { let s = ''; for (const x of m) s += String(x) + ';'; return s; };
  const both = m => { let s = ''; for (const [ k, v ] of m) s += k + v + ';'; return s; };
  const first = m => { const [ x ] = m; return String(x); };
  const list = [ [ 'ab', one ], [ 'c', 2 ] ];
  same([ new Map(list), new Own(list), new Plain(list), new Map(list) ].map(go), [ 'ab,1;c,2;', 'own,2;', 'ab,1;c,2;', 'ab,1;c,2;' ]);
  same([ new Own(list), new Plain(list), new Map(list) ].map(both), [ 'own2;', 'ab1;c2;', 'ab1;c2;' ]);
  same([ new Map(list), new Own(list), new Plain(list) ].map(first), [ 'ab,1', 'own,2', 'ab,1' ]);
  same([ new Map(list), new Own(list), new Plain(list) ].map(x => [ ...x ].length), [ 2, 1, 2 ]);
  const each = m => { let s = ''; for (const x of m) s += String(x) + ';'; return s; };
  same([ new Set([ one, 2 ]), new Mine([ one, 2 ]), new Set() ].map(each), [ '1;2;', 'mine;', '' ]);
  const plain = new Plain(list).add('d');
  for (const [ k ] of plain) if (k === 'c') plain.delete('d').valueOf();
  same(both(plain), 'ab1;c2;');
}

// one that extends what it doesn't know
{
  const Base = JSON.parse('[1]').map(() => ({ get: () => Map }))[0].get();
  class Own extends Base { *[Symbol.iterator]() { yield 'own'; } }
  class Plain extends Base { }
  const go = m => { let s = ''; for (const x of m) s += String(x) + ';'; return s; };
  same([ new Map([ [ one, 2 ] ]), new Own(), new Plain([ [ 3, one ] ]), new Map() ].map(go), [ '1,2;', 'own;', '3,1;', '' ]);
}

const { all, extend } = JSON.parse('[1]').map(() => ({
  all(x) { const out = []; for (const y of x) out.push(String(y)); return out.join(' '); },
  extend: (C, own) => own ? class extends C { *[Symbol.iterator]() { yield own; } } : class extends C { }
}))[0];
const list = JSON.parse('[[1,2],[3,4]]'), pairs = '1,2 3,4';

// what's found in a class is asked again when that changes
{
  const Base = extend(Map), Deep = extend(Base), base = new Base(list), deep = new Deep(list), plain = new Map(list);
  const check = (...x) => { for (let i = 0; i < 3; i++) same([ base, deep, plain ].map(all), x); };
  const way = function* () { yield 'way'; };
  check(pairs, pairs, pairs);
  Base.prototype.name = 'base';
  deep.name = 'deep';
  check(pairs, pairs, pairs);
  Base.prototype[Symbol.iterator] = way;
  check('way', 'way', pairs);
  deep[Symbol.iterator] = function () { return [ 'own' ].values(); };
  check('way', 'own', pairs);
  Base.prototype[Symbol.iterator] = Map.prototype.entries;
  check(pairs, 'own', pairs);
  Base.prototype[Symbol.iterator] = Map.prototype.keys;
  check('1 3', 'own', pairs);
  delete deep[Symbol.iterator];
  check('1 3', '1 3', pairs);
  Object.defineProperty(Deep.prototype, Symbol.iterator, { configurable: true, get() { return this === deep ? Map.prototype.values : way; } });
  check('1 3', '2 4', pairs);
  // one that's asked through another only
  const between = extend(Map), last = new (extend(extend(between)))(list);
  for (let i = 0; i < 3; i++) same(all(last), pairs);
  between.prototype[Symbol.iterator] = way;
  same(all(last), 'way');
}

// other prototypes
{
  const Plain = extend(Map), Own = extend(Map, 'own'), m = new Plain(list), other = new Plain(list);
  for (let i = 0; i < 3; i++) {
    same([ m, other ].map(all), [ pairs, pairs ]);
    Object.setPrototypeOf(m, Own.prototype);
    same([ m, other ].map(all), [ 'own', pairs ]);
    Object.setPrototypeOf(m, null);
    for (let j = 0; j < 3; j++) assert.throws(() => all(m), TypeError);
    Object.setPrototypeOf(m, Set.prototype);
    assert.throws(() => all(m), TypeError);
    m[Symbol.iterator] = Map.prototype.keys;
    same([ m, other ].map(all), [ '1 3', pairs ]);
    delete m[Symbol.iterator];
    Object.setPrototypeOf(m, Plain.prototype);
  }
  const asked = [];
  Object.setPrototypeOf(m, new Proxy(Plain.prototype, { get(o, key) { asked.push(key); return o[key]; } }));
  same([ all(m), all(m), all(other), asked ], [ pairs, pairs, pairs, [ Symbol.iterator, Symbol.iterator ] ]);
  Object.setPrototypeOf(Plain.prototype, Own.prototype);
  same(all(other), 'own');
}

// instances with something of their own, and with more than fits
{
  const Wide = extend(Map), some = Array.from({ length: 4 }, () => new Wide(list));
  const check = (...x) => { for (let i = 0; i < 3; i++) same(some.map(all), x); };
  some[1].name = 'name';
  some[2][Symbol.iterator] = Map.prototype.keys;
  check(pairs, pairs, '1 3', pairs);
  for (const x of some) for (let i = 0; i < 3000; i++) x['f' + i] = i;
  check(pairs, pairs, '1 3', pairs);
  some[3][Symbol.iterator] = Map.prototype.values;
  check(pairs, pairs, '1 3', '2 4');
}

// many classes in turn
{
  const classes = Array.from({ length: 40 }, (x, i) => extend(i % 2 ? Map : Set, i % 3 ? '' : 'own' + i));
  const made = classes.map((C, i) => new C(i % 2 ? list : [ i, 'x' ])), plain = i => i % 2 ? pairs : i + ' x';
  for (let round = 0; round < 4; round++) same(made.map(all), made.map((x, i) => i % 3 ? plain(i) : 'own' + i));
  for (const [ i, C ] of classes.entries()) if (i % 5 === 0) C.prototype[Symbol.iterator] = function () { return [ 'late' ].values(); };
  for (let round = 0; round < 4; round++) same(made.map(all), made.map((x, i) => i % 5 === 0 ? 'late' : i % 3 ? plain(i) : 'own' + i));
}

// a class where one was that's gone
{
  const { ask, fill } = JSON.parse('[1]').map(() => ({
    ask(own, n) { const m = new (extend(Map, own))(list); let out = ''; while (n--) out = all(m); return out; },
    fill(n) { let sum = 0; while (n--) sum += new Array(4e5).fill(n).length; return sum; }
  }))[0];
  let wrong = 0;
  for (let i = 0; i < 40; i++) {
    const own = i % 2 ? 'own' : '';
    if (ask(own, 1 + i % 3) !== (own || pairs)) wrong++;
    fill(4);
    if (all(new Map(list)) !== pairs) wrong++;
    fill(2);
    if (i % 10 === 9) Map.prototype['a' + i] = i;
  }
  same(wrong, 0);
}

console.log('ok');
