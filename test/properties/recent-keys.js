// keys made at run time: caches may know them by their address, which others get once they are collected
const check = (got, want, what) => {
  if (!Object.is(got, want)) throw new Error(`${what}: got ${String(got)}, want ${String(want)}`);
};
const get = (o, k) => o[k], has = (o, k) => k in o;
const fresh = k => [ k.slice(0, 1), k.slice(1) ].join('');
// only the second object of a prototype gets a shape of its own, and caches go by shapes
const child = p => {
  Object.create(p);
  return Object.create(p);
};
let seed = 7;
const random = n => (seed = seed * 48271 % 2147483647) % n;

// the first change of a prototype that only such keys have passed, nothing else happens in between
{
  const k = fresh('value'), often = (x, want, what) => {
    check(get(x, k), want, what);
    for (let i = 0; i < 3; i++) check(get(x, k), want, what + ' again');
  };
  // 0: the first prototype, 1: the one behind it
  const changes = {
    'a new key': (p, at) => { p.value = 'new'; return 'new'; },
    'a new accessor': p => { Object.defineProperty(p, 'value', { get: () => 'got', configurable: true }); return 'got'; },
    'a new prototype': p => { Object.setPrototypeOf(p, { value: 'other' }); return 'other'; }
  };
  for (const what in changes) for (let at = 0; at < 2; at++) {
    const last = { a: 1 }, first = child(last), x = child(first);
    often(x, undefined, `before ${what} at ${at}`);
    often(x, changes[what](at ? last : first), `${what} at ${at}`);
  }
  for (let at = 0; at < 2; at++) for (const what of [ 'delete', 'grow', 'accessor', 'many' ]) {
    const last = { a: 1 }, first = child(last), x = child(first), p = at ? last : first;
    p.value = 1;
    often(x, 1, `before ${what} at ${at}`);
    let want = 1;
    if (what === 'delete') {
      delete p.value;
      want = undefined;
    } else if (what === 'accessor') {
      Object.defineProperty(p, 'value', { get: () => 'got' });
      want = 'got';
    } else {
      for (let i = 0; i < (what === 'grow' ? 12 : 90); i++) p['more' + i] = i;
      const reuse = [];
      for (let i = 0; i < 50; i++) reuse.push({ a: i, b: i, c: i, d: i });
      p.value = want = 2;
    }
    often(x, want, `${what} at ${at}`);
  }
  // prototypes by type
  const values = [ [ 5, Number ], [ 'text', String ], [ true, Boolean ], [ 5n, BigInt ], [ Symbol(), Symbol ], [ new Date(0), Date ], [ new Map(), Map ], [ /a/, RegExp ], [ [ 1 ], Array ], [ () => 1, Function ], [ new Set(), Set ] ];
  for (const [ x, { prototype } ] of values) {
    often(x, undefined, 'before by type');
    prototype.value = 'its';
    often(x, 'its', 'by type');
    delete prototype.value;
    often(x, undefined, 'after by type');
  }
  for (const [ x ] of values) often(x, undefined, 'before of all');
  Object.prototype.value = 'every';
  for (const [ x ] of values) often(x, 'every', 'of all');
  delete Object.prototype.value;
  for (const [ x ] of values) often(x, undefined, 'after of all');
}

// a text of a prototype with many keys grows
{
  const base = {}, x = child(base), k = fresh('text'), still = x => x.text;
  for (let i = 0; i < 80; i++) base['key' + i] = i;
  base.text = '';
  let want = '';
  for (let i = 0; i < 200; i++) {
    check(get(x, k), want, `growing text ${i}`);
    check(still(x), want, `growing text ${i}, static`);
    base.text += 'some more ' + i;
    want += 'some more ' + i;
  }
  check(get(x, k).length, want.length, 'grown text');
}

// own, inherited and missing ones in turn, with garbage of all sizes between them
{
  const base = {}, inner = child(base), kinds = [ inner, new Map(), new Date(0), /a/, [ 1, 2 ], () => 1, 'text', 5 ];
  const wants = kinds.map(() => ({}));
  for (let i = 0; i < 30; i++) {
    base['k' + i] = i;
    wants[0]['k' + i] = i;
  }
  kinds.forEach((x, j) => {
    if (typeof x !== 'object' && typeof x !== 'function') return;
    for (let i = 10 + j; i < 50; i += 7) wants[j]['k' + i] = x['k' + i] = `${j} ${i}`;
  });
  Object.prototype.k60 = 'every';
  for (const w of wants) w.k60 = 'every';
  let texts = [];
  for (let i = 0; i < 60000; i++) {
    const j = random(kinds.length), n = random(64), k = 'k' + n, want = wants[j][k];
    check(get(kinds[j], k), want, `${j}.${k} at ${i}`);
    if (typeof kinds[j] === 'object' || typeof kinds[j] === 'function') check(has(kinds[j], k), want !== undefined, `${k} in ${j} at ${i}`);
    texts.push('x'.repeat(random(40)));
    if (texts.length > 200) texts = [];
  }
  delete Object.prototype.k60;
  for (const x of kinds) check(get(x, fresh('k60')), undefined, 'k60 again');
}

// each is asked for a few times, then it's gone and another one is where it was
{
  const o = {};
  for (let i = 0; i < 12; i++) o['n' + i] = i;
  let litter = [];
  for (let i = 0; i < 40000; i++) {
    const n = random(24), k = 'n' + n;
    for (let j = 0; j < 4; j++) check(get(o, k), n < 12 ? n : undefined, `${k} at ${i}`);
    check(has(o, k), n < 12, `${k} in it at ${i}`);
    litter.push(new Array(random(200)).fill(i));
    if (litter.length > 100) litter = [];
  }
}

// symbols that are gone
{
  const o = { a: 1, b: 2 }, m = new Map();
  let last = null;
  for (let i = 0; i < 40000; i++) {
    const s = Symbol(), of = i & 1 ? o : m;
    check(get(of, s), undefined, `new symbol at ${i}`);
    if (random(16) === 0) {
      if (last !== null) {
        check(get(last[0], last[1]), last[2], `symbol from before ${i}`);
        delete last[0][last[1]];
      }
      of[s] = i;
      last = [ of, s, i ];
      check(get(of, s), i, `own symbol at ${i}`);
    }
  }
}

// a text that grows between two uses
{
  const o = { a: 1, ab: 2, abc: 3, abcde: 5 }, d = Object.assign(new Date(0), o);
  for (const x of [ o, d ]) for (let round = 0; round < 3; round++) {
    let s = '', seen = '';
    for (const c of 'abcdef') {
      s += c;
      seen += get(x, s) + ',';
      if (x[s] === undefined) seen += '-,';
    }
    check(seen, '1,2,3,undefined,-,5,undefined,-,', 'growing key');
  }
}

// what a key finds changes: the same text, looked for again and again
{
  const k = fresh('later'), other = fresh('later');
  const objects = [ { a: 1 }, child({ b: 1 }), new Map(), new Date(0), /x/, [ 1 ], () => 1, new (class A { x = 1; })() ];
  const verify = (want, what) => {
    for (let i = 0; i < 2; i++) for (const x of objects) for (const key of [ k, other, 'later' ]) {
      check(get(x, key), want, what);
      check(has(x, key), want !== undefined, `in, ${what}`);
    }
  };
  verify(undefined, 'nowhere');
  Object.prototype.later = 1;
  verify(1, 'everywhere');
  Object.prototype.later = 2;
  verify(2, 'changed');
  Object.defineProperty(Object.prototype, 'later', { get: () => 3 });
  verify(3, 'with a getter');
  Object.defineProperty(Object.prototype, 'later', { value: 4, writable: false });
  verify(4, 'read-only');
  delete Object.prototype.later;
  verify(undefined, 'gone');
  for (const x of objects) {
    const p = Object.getPrototypeOf(x), top = p === Object.prototype;
    p.later = 'its';
    check(get(x, k), 'its', 'of its prototype');
    check(get(x, other), 'its', 'of its prototype, other text');
    if (!top) check(get({ a: 1 }, k), undefined, 'not of all');
    Object.setPrototypeOf(x, { later: 'new' });
    check(get(x, k), 'new', 'of its new prototype');
    x[k] = 'own';
    check(get(x, other), 'own', 'its own');
    check(get(x, k), 'own', 'its own, the same text');
    delete x.later;
    check(get(x, k), 'new', 'of its new prototype again');
    Object.setPrototypeOf(x, p);
    check(get(x, k), 'its', 'of its first prototype again');
    delete p.later;
    check(get(x, k), undefined, 'without');
  }
  verify(undefined, 'at the end');
}

// prototypes that nothing else holds, one after the other
{
  const k = fresh('value');
  let garbage = [];
  for (let i = 0; i < 3000; i++) {
    const p = { value: i };
    const o = child(i % 3 === 0 ? child(p) : p);
    if (i & 1) o.own = 1;
    check(get(o, k), i, `value of prototype ${i}`);
    check(get(o, fresh('value')), i, `value of prototype ${i}, new text`);
    for (let j = 0; j < 20; j++) garbage.push({ value: j, x: [ j ] });
    if (garbage.length > 2000) garbage = [];
    p.value = -i;
    check(get(o, k), -i, `changed value of prototype ${i}`);
  }
}
console.log('ok');
