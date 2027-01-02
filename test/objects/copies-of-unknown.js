// copies of objects only known when the program runs, with what follows them: { ...x, a, b }, and what is left of them: const { a, ...rest } = x
const hidden = JSON.parse('{}');
const some = x => { hidden[process.argv[1]] = x; return hidden[process.argv[1]]; };
let failed = 0;
const is = (what, got, want) => { if (!Object.is(got, want)) { failed++; console.log(`${what}: ${String(got)} instead of ${String(want)}`); } };
const throws = (what, f, type = TypeError) => {
  try { f(); } catch (e) { is(what, e instanceof type, true); return; }
  failed++; console.log(what + ' does not throw');
};
const text = x => x === null ? 'null' : typeof x === 'object' ? Reflect.ownKeys(x).map(k => String(k) + '=' + String(x[k])).join() : String(x);
// more than one round: what the first one learns the others use
const often = f => { for (let i = 0; i < 40; i++) f(i); };

// keys that are there, new ones, both, next to each other or not
const there = (x, n) => ({ ...x, a: n, b: n + 1 });
const fresh = (x, n) => ({ ...x, y: n, z: n + 1 });
const both = (x, n) => ({ ...x, b: n, z: n + 1 });
const apart = (x, n) => ({ ...x, c: n, a: n + 1 });
const single = (x, n) => ({ ...x, b: n });
const added = (x, n) => ({ ...x, z: n });
const only = x => ({ ...x });
const twice = (x, n) => ({ ...x, b: n, b: n + 1, z: 1, z: 2 });
const around = (x, n) => ({ a: 'first', ...x, z: n });
const two = (x, y, n) => ({ ...x, m: n, ...y, n: n + 1 });
{
  const x = some({ a: 1, b: 2, c: 3 }), y = some({ c: 7, a: 8 }), none = some({});
  often(n => {
    is('there', text(there(x, n)), `a=${n},b=${n + 1},c=3`);
    is('there, other order', text(there(y, n)), `c=7,a=${n},b=${n + 1}`);
    is('there, nothing', text(there(none, n)), `a=${n},b=${n + 1}`);
    is('fresh', text(fresh(x, n)), `a=1,b=2,c=3,y=${n},z=${n + 1}`);
    is('fresh, nothing', text(fresh(none, n)), `y=${n},z=${n + 1}`);
    is('both', text(both(x, n)), `a=1,b=${n},c=3,z=${n + 1}`);
    is('both, other order', text(both(y, n)), `c=7,a=8,b=${n},z=${n + 1}`);
    is('apart', text(apart(x, n)), `a=${n + 1},b=2,c=${n}`);
    is('apart, other order', text(apart(y, n)), `c=${n},a=${n + 1}`);
    is('apart, nothing', text(apart(none, n)), `c=${n},a=${n + 1}`);
    is('single', text(single(x, n)), `a=1,b=${n},c=3`);
    is('single, other order', text(single(y, n)), `c=7,a=8,b=${n}`);
    is('added', text(added(x, n)), `a=1,b=2,c=3,z=${n}`);
    is('only', text(only(x)), 'a=1,b=2,c=3');
    is('only, nothing', text(only(none)), '');
    is('twice', text(twice(x, n)), `a=1,b=${n + 1},c=3,z=2`);
    is('around', text(around(x, n)), `a=1,b=2,c=3,z=${n}`);
    is('around, other order', text(around(y, n)), `a=8,c=7,z=${n}`);
    is('two', text(two(x, y, n)), `a=8,b=2,c=7,m=${n},n=${n + 1}`);
    is('two, nothing', text(two(none, x, n)), `m=${n},a=1,b=2,c=3,n=${n + 1}`);
    is('left alone', text(x) + ' ' + text(y) + ' ' + text(none), 'a=1,b=2,c=3 c=7,a=8 ');
  });
}

// what is left
const without = x => { const { b, ...rest } = x; return text(rest) + ' ' + String(b); };
const withoutTwo = x => { const { c, a, ...rest } = x; return text(rest); };
const withoutNone = x => { const { ...rest } = x; return text(rest); };
const withoutNumber = x => { const { 1: one, ...rest } = x; return text(rest) + ' ' + String(one); };
const ofArgument = ({ a, ...rest }) => text(rest) + ' ' + String(a);
const withKey = (x, key) => { const { [key]: v, ...rest } = x; return text(rest) + ' ' + String(v); };
const nested = ({ in: { a, ...inner }, ...outer }) => text(inner) + ' ' + Object.keys(outer).join();
{
  const x = some({ a: 1, b: 2, c: 3, d: 4 }), y = some({ c: 7, a: 8 }), none = some({}), numbers = some({ x: 0, 2: 'two', 1: 'one' });
  often(n => {
    is('without', without(x), 'a=1,c=3,d=4 2');
    is('without, not there', without(y), 'c=7,a=8 undefined');
    is('without, nothing', without(none), ' undefined');
    is('without two', withoutTwo(x), 'b=2,d=4');
    is('without all', withoutTwo(y), '');
    is('without none', withoutNone(x), 'a=1,b=2,c=3,d=4');
    is('without a number', withoutNumber(numbers), '2=two,x=0 one');
    is('of an argument', ofArgument(x), 'b=2,c=3,d=4 1');
    is('with a key', withKey(x, [ 'a', 'b', 'c', 'e' ][n & 3]), [ 'b=2,c=3,d=4 1', 'a=1,c=3,d=4 2', 'a=1,b=2,d=4 3', 'a=1,b=2,c=3,d=4 undefined' ][n & 3]);
    is('nested', nested(some({ k: 1, in: x, l: 2 })), 'b=2,c=3,d=4 k,l');
    is('left alone', text(x), 'a=1,b=2,c=3,d=4');
  });
}

// copies are objects of their own: they grow, lose keys and change without the other
{
  const x = some({ a: 1, b: { deep: 1 } });
  often(n => {
    const one = there(x, n), two = only(x), { a, ...three } = x;
    one.later = 1; one.more = 2; one.most = 3; one.last = 4; one.end = 5;
    is('grown', text(one), `a=${n},b=${n + 1},later=1,more=2,most=3,last=4,end=5`);
    delete two.a; two.a = 'again';
    is('changed', Object.keys(two).join(), 'b,a');
    is('shared', two.b === x.b && three.b === x.b, true);
    three.a = n; three.c = n;
    is('rest grown', Object.keys(three).join(), 'b,a,c');
    is('left alone', Object.keys(x).join() + x.a, 'a,b1');
    is('copy of a copy', text(added(single(added(one, 1), 2), 3)), `a=${n},b=2,later=1,more=2,most=3,last=4,end=5,z=3`);
  });
}

// sources of other kinds
const sign = Symbol('sign');
class Point { constructor() { this.a = 1; this.b = 2; } get far() { return 1; } move() {} }
const sources = {
  dictionary: () => { const o = some({ a: 1, b: 2, c: 3 }); delete o.a; o.a = 4; return o; },
  deleted: () => { const o = some({ a: 1, b: 2, c: 3 }); delete o.b; return o; },
  large: () => { const o = some({}); for (let i = 0; i < 100; i++) o['k' + i] = i; return o; },
  numbers: () => some({ b: 1, 3: 'x', 0: 'y', '-1': 'z' }),
  list: () => some([ 1, , 3 ]),
  'list with a name': () => Object.assign(some([ 1, 2 ]), { a: 5 }),
  text: () => some('hé→'),
  'empty text': () => some(''),
  'text as an object': () => some(new String('ab')),
  null: () => some(null), undefined: () => some(undefined), number: () => some(5), true: () => some(true), bigint: () => some(5n), symbol: () => some(sign),
  function: () => some(Object.assign(() => {}, { a: 1, q: 2 })),
  instance: () => some(new Point()),
  symbols: () => some({ [sign]: 's', a: 1, [Symbol.iterator]: 2 }),
  hides: () => Object.defineProperty(some({ a: 1, b: 2 }), 'b', { enumerable: false }),
  'hides a new one': () => Object.defineProperty(some({ a: 1 }), 'b', { value: 2 }),
  frozen: () => Object.freeze(some({ a: 1, b: 2 })),
  sealed: () => Object.seal(some({ a: 1, b: 2 })),
  'read only': () => Object.defineProperty(some({ a: 1 }), 'b', { value: 2, enumerable: true }),
  'above nothing': () => Object.assign(Object.create(null), some({ a: 1, b: 2 })),
  inherits: () => Object.assign(Object.create(some({ above: 1 })), { a: 1 }),
  'a key __proto__': () => JSON.parse('{"a":1,"__proto__":2,"b":3}'),
  getter: () => some({ get a() { return 'got'; }, b: 2 }),
  setter: () => some({ set a(v) {}, b: 2 }),
  'getter by symbol': () => Object.defineProperty(some({ b: 2 }), sign, { get: () => 'g', enumerable: true }),
  map: () => Object.assign(some(new Map([ [ 1, 2 ] ])), { a: 1 }),
  date: () => Object.assign(some(new Date(0)), { a: 1 }),
  bytes: () => some(new Uint8Array([ 4, 5 ])),
  error: () => Object.assign(some(new Error('bad')), { a: 1 }),
  proxy: () => new Proxy(some({ a: 1, b: 2 }), {}),
  'proxy with an order': () => new Proxy(some({ a: 1, b: 2, c: 3 }), { ownKeys: () => [ 'c', 'a' ], get: (o, k) => 'p' + o[k] }),
};
// the same made step by step
const byHand = (x, n, ...pairs) => {
  const o = {};
  if (x !== null && (typeof x === 'object' || typeof x === 'function' || typeof x === 'string')) {
    const from = Object(x);
    for (const k of Reflect.ownKeys(from)) {
      const d = Reflect.getOwnPropertyDescriptor(from, k);
      if (d && d.enumerable) Object.defineProperty(o, k, { value: from[k], writable: true, enumerable: true, configurable: true });
    }
  }
  for (const [ k, v ] of pairs) Object.defineProperty(o, k, { value: v, writable: true, enumerable: true, configurable: true });
  return o;
};
const same = (what, got, want) => {
  is(what, text(got), text(want));
  is(what + ', prototype', Object.getPrototypeOf(got), Object.prototype);
  for (const k of Reflect.ownKeys(got)) {
    const d = Reflect.getOwnPropertyDescriptor(got, k);
    is(`${what}, ${String(k)}`, d.writable && d.enumerable && d.configurable, true);
  }
};
for (const [ name, make ] of Object.entries(sources)) {
  const x = make();
  for (let n = 0; n < 4; n++) {
    same(name + ' only', only(x), byHand(x, n));
    same(name + ' there', there(x, n), byHand(x, n, [ 'a', n ], [ 'b', n + 1 ]));
    same(name + ' fresh', fresh(x, n), byHand(x, n, [ 'y', n ], [ 'z', n + 1 ]));
    same(name + ' both', both(x, n), byHand(x, n, [ 'b', n ], [ 'z', n + 1 ]));
    same(name + ' apart', apart(x, n), byHand(x, n, [ 'c', n ], [ 'a', n + 1 ]));
    same(name + ' single', single(x, n), byHand(x, n, [ 'b', n ]));
    if (x === null || x === undefined) { throws(name + ' rest', () => without(x)); throws(name + ' rest of all', () => withoutNone(x)); continue; }
    const { b, ...rest } = x, want = byHand(x, n);
    delete want.b;
    same(name + ' rest', rest, want);
    is(name + ' rest, the other', b, x.b);
    const { ...all } = x;
    same(name + ' rest of all', all, byHand(x, n));
  }
}

// every number of values
for (let size = 0; size < 80; size++) {
  const x = some({});
  for (let i = 0; i < size; i++) x['v' + i] = i;
  const want = Array.from({ length: size }, (_, i) => `v${i}=${i}`);
  for (let n = 0; n < 3; n++) {
    is(size + ' fresh', text(fresh(x, n)), [ ...want, 'y=' + n, 'z=' + (n + 1) ].join());
    const { v3, v70, ...rest } = x;
    is(size + ' rest', text(rest), want.filter(s => !/^v(3|70)=/.test(s)).join());
  }
}

// many keys after a copy
{
  const many = (x, n) => ({ ...x, k0: n, k1: 1, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: 7, k8: 8, k9: 9, a: 'a', k10: 10, k11: 11, k12: 12, k13: 13, k14: 14, k15: 15, k16: 16, k17: 17, k18: 18, k19: 19,
    k20: 20, k21: 21, k22: 22, k23: 23, k24: 24, k25: 25, k26: 26, k27: 27, k28: 28, k29: 29, k30: 30, k31: 31, k32: 32, k33: 33, k34: 34, k35: 35 });
  const x = some({ k7: 'old', a: 'old' });
  often(n => is('many', text(many(x, n)), `k7=7,a=a,k0=${n},` + Array.from({ length: 35 }, (_, i) => i + 1).filter(i => i !== 7).map(i => `k${i}=${i}`).join()));
}

// getters are asked once, in order, and values are made when it is their turn
{
  const log = [], note = x => { log.push(x); return x; };
  const x = some({ get a() { return note('a'); }, get b() { return note('b'); } });
  often(() => {
    ({ ...x, c: note('c'), [note('d')]: note('e') });
    const { b, ...rest } = x;
    is('asked', log.splice(0).join(), 'a,b,c,d,e,b,a');
  });
  const y = some({ a: 1, b: 2 });
  often(n => {
    y.b = 2;
    const o = { ...y, a: (y.b = 5, y.added = n, n), c: y.b };
    is('changed in between', text(o), `a=${n},b=2,c=5`);
    delete y.added;
  });
}

// methods and accessors after a copy
{
  const x = some({ a: 1, b: 2, toString() { return 'x'; } });
  often(n => {
    let set = 0;
    const o = { ...x, a() { return n; }, get b() { return n + 1; }, set b(v) { set = v; }, c: 3, toString() { return 'o' + super.toString(); } };
    o.b = 7;
    is('method', o.a(), n); is('getter', o.b, n + 1); is('setter', set, 7); is('super', String(o), 'o[object Object]'); is('names', o.a.name + Object.keys(o), 'aa,b,toString,c');
    const p = { ...o, b: 1, ['d' + n % 2]: n, e: 2 };
    p.b = 5;
    is('no longer a getter', text({ ...p, a: 0, toString: 0 }), `a=0,b=5,toString=0,c=3,d${n % 2}=${n},e=2`);
  });
}

// a prototype given in the literal
{
  const above = some({ inherited: 1, a: 'above' }), x = some({ b: 2 });
  often(n => {
    const o = { ...x, __proto__: above, c: n }, p = { __proto__: above, ...x, a: n };
    is('with a prototype', text(o) + o.inherited + o.a, `b=2,c=${n}1above`);
    is('with a prototype first', text(p) + p.inherited, `b=2,a=${n}1`);
    is('with a name __proto__', text({ ...x, ['__proto__']: n }), `b=2,__proto__=${n}`);
  });
}

// setters above aren't called
{
  let called = 0;
  Object.defineProperty(Object.prototype, 'z', { set() { called++; }, get: () => 'above', configurable: true });
  const x = some({ a: 1, b: 2 });
  often(n => { is('defined', text(both(x, n)) + text(fresh(x, n)), `a=1,b=${n},z=${n + 1}a=1,b=2,y=${n},z=${n + 1}`); is('added over it', added(x, n).z, n); });
  is('called', called, 0);
  delete Object.prototype.z;
}

// copies in functions that wait
function* waits(x) { return { ...x, a: yield 1, z: yield 2 }; }
const later = async (x, n) => ({ ...x, a: await n, z: await (n + 1) });
const laterRest = async x => { const { a, ...rest } = await x; await 0; return rest; };
{
  const x = some({ a: 1, b: 2 });
  often(n => {
    const it = waits(x);
    it.next(); it.next('p' + n);
    is('generator', text(it.next('q').value), `a=p${n},b=2,z=q`);
  });
}

// what was learned for one source is asked again for another
{
  const shapes = [];
  for (let i = 0; i < 24; i++) { const o = some({}); if (i & 1) o.a = 1; if (i & 2) o.b = 2; if (i & 4) o.c = 3; if (i & 8) o.d = 4; o['s' + i] = i; shapes.push(o); }
  for (let round = 0; round < 5; round++) for (const [ i, x ] of shapes.entries()) {
    same('of many', both(x, i), byHand(x, i, [ 'b', i ], [ 'z', i + 1 ]));
    const want = byHand(x, i), { b, ...rest } = x;
    delete want.b;
    same('rest of many', rest, want);
  }
}

// a copy of an instance has nothing of its class, also where both are asked
{
  const P = some(Point), above = some({ far: 'above', move: () => 'above moved' });
  const ask = o => String(o.far) + ' ' + (typeof o.move === 'function' ? o.move() : 'none');
  often(() => {
    const p = some(new P()), q = some(Object.assign(Object.create(above), { a: 1, b: 2 })), { a, ...r } = p, { b, ...s } = q;
    is('instance', ask(p), '1 undefined'); is('above', ask(q), 'above above moved');
    for (const o of [ { ...p }, { ...p, c: 1 }, r, { ...q }, { ...q, c: 1 }, s, Object.assign({}, p), { ...p, ...q }, { ...q, ...p } ]) is('copy', ask(o), 'undefined none');
  });
}

// several after each other, with more than the first had
{
  const all = (x, y, z) => ({ ...x, ...y, ...z }), between = (x, y, z) => ({ ...x, a: 'x', ...y, k: 'y', ...z, l: 'z' });
  const x = some({ a: 1 }), y = some({ b: 1, c: 2, d: 3, e: 4, f: 5 }), z = some({ a: 6, g: 7, h: 8, i: 9, j: 10, k: 11, l: 12 }), none = some(null);
  often(n => {
    is('all', text(all(x, y, z)), 'a=6,b=1,c=2,d=3,e=4,f=5,g=7,h=8,i=9,j=10,k=11,l=12');
    is('all, other order', text(all(z, y, x)), 'a=1,g=7,h=8,i=9,j=10,k=11,l=12,b=1,c=2,d=3,e=4,f=5');
    is('all, nothing', text(all(none, y, none)), 'b=1,c=2,d=3,e=4,f=5');
    is('between', text(between(x, y, z)), 'a=6,b=1,c=2,d=3,e=4,f=5,k=11,g=7,h=8,i=9,j=10,l=z');
    is('between, nothing', text(between(none, none, x)), 'a=1,k=y,l=z');
  });
}

// values that are only held by the copy
{
  let kept = [];
  for (let i = 0; i < 20000; i++) {
    const x = some({ a: { n: i }, b: [ i ], c: 'c' + i }), { b, ...rest } = { ...x, d: { n: -i }, e: [ -i ] };
    if (i % 100 === 0) kept.push(rest);
  }
  is('kept', kept.every((o, i) => o.a.n === i * 100 && o.c === 'c' + i * 100 && o.d.n === -i * 100 && o.e[0] === -i * 100 && !('b' in o)), true);
}

(async () => {
  const x = some({ a: 1, b: 2 });
  for (let n = 0; n < 10; n++) {
    is('async', text(await later(x, n)), `a=${n},b=2,z=${n + 1}`);
    is('async rest', text(await laterRest(x)), 'b=2');
  }
  if (failed) throw new Error(failed + ' wrong');
})();
