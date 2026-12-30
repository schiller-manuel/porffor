// named properties of arrays, read and written in one place with arrays, objects and everything else
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': ' + String(got) + ' instead of ' + String(want));
};
const get = o => o.index, set = (o, v) => { o.index = v; return o; }, add = (o, v) => { o.index += v; return o; };
const len = o => o.length, put = (o, v) => { 'use strict'; o.index = v; return o; };
const throws = (f, what) => {
  let e;
  try { f(); } catch (x) { e = x; }
  if (!(e instanceof TypeError)) throw new Error(what + ': ' + e);
};
const with1 = v => Object.assign([ 1, 2 ], { index: v }), with2 = v => Object.assign([ 1, 2 ], { other: 0, index: v });

for (let round = 0; round < 3; round++) {
  // the same keys, other ones, none, elements and lengths beside them
  for (let i = 0; i < 40; i++) {
    const a = i % 3 ? with1(i) : with2(i);
    check(get(a), i, 'get');
    check(get(set(a, 'x' + i)), 'x' + i, 'set');
    check(get(add(set(a, i), 0.5)), i + 0.5, 'add to it');
    check(get([ i ]), undefined, 'without one');
    check(get([]), undefined, 'empty');
    check(get(set([ i ], i)), i, 'new');
    check(get({ index: i, a: 1 }) + get(set({ index: 1 }, i)), i * 2, 'objects');
    check(get('abc') === undefined && get(5) === undefined && get(() => 1) === undefined, true, 'other values');
    a.push(3);
    check(len(a) + a.join(), '31,2,3', 'elements');
    a.length = 1;
    check(len(a) + a.join() + get(a), '11' + (i + 0.5), 'fewer elements');
  }
  check(len('abc') + len([ 1 ]) + len({ length: 7 }), 11, 'length');

  // deleted, and with another key in its place
  const d = with1(1);
  check(get(d), 1, 'before');
  delete d.index;
  check(get(d), undefined, 'deleted');
  d.later = 5;
  check(get(d), undefined, 'another key');
  check(get(set(d, 2)) + Object.keys(d).join(), '20,1,later,index', 'again');

  // getters, setters, read-only and frozen
  let log = '';
  const g = Object.defineProperty([ 1 ], 'index', { get() { log += 'g' + this.length; return 8; }, set(v) { log += 's' + v; }, configurable: true });
  check(get(g) + get(set(g, 3)), 16, 'getter');
  check(log, 'g1s3g1', 'calls');
  Object.defineProperty(g, 'index', { value: 4, writable: false });
  check(get(set(g, 5)), 4, 'read-only');
  throws(() => put(g, 5), 'read-only');
  const f = Object.freeze(with1(6));
  check(get(set(f, 7)), 6, 'frozen');
  throws(() => put(f, 7), 'frozen');
  const e = Object.preventExtensions([ 1 ]);
  check(get(set(e, 1)), undefined, 'not extensible');
  throws(() => put(e, 1), 'not extensible');

  // inherited ones
  const p = Object.setPrototypeOf([ 1 ], { index: 'mine', get length() { return 9; } });
  check(get(p) + len(p), 'mine1', 'own prototype');
  check(get(set(p, 'own')), 'own', 'over an inherited one');
  Array.prototype.index = 'all';
  check(get([ 1 ]) + get(with1(1)) + get(p) + get({}), 'all1ownundefined', 'on Array.prototype');
  delete Array.prototype.index;
  check(get([ 1 ]), undefined, 'no longer');
  class List extends Array { get index() { return this.length * 10; } }
  check(get(new List(3)) + get(with1(1)), 31, 'subclass');
  Object.defineProperty(Array.prototype, 'index', { set(v) { log = 'inherited ' + v; }, configurable: true });
  check(get(set([ 1 ], 5)), undefined, 'inherited setter');
  check(log, 'inherited 5', 'inherited setter');
  delete Array.prototype.index;
}

// keys like numbers and lengths next to named ones
const odd = [ 1, 2, 3 ];
odd['01'] = 'a'; odd[-1] = 'b'; odd['1.5'] = 'c'; odd[4294967295] = 'd';
check([ odd['01'], odd[-1], odd['1.5'], odd[4294967295], odd.length, Object.keys(odd) ].join(), 'a,b,c,d,3,0,1,2,01,-1,1.5,4294967295', 'odd keys');

// arrays that are part of the program, results of tags and regexes
const still = [ [ 1 ], [ 2 ] ];
for (let i = 0; i < 4; i++) for (const a of still) check(get(set(a, i)) + a.length, i + 1, 'static');
const raw = (s, k) => [ s.raw.length, s.raw[k] ].join();
check(raw`a\n${1}b` + raw`c${1}` + raw`d`, '2,b2,1,', 'raw');
const results = [ 'xa'.match(/a/), /(b)/.exec('ab'), 'xxa'.match(/(?<c>a)/), [ 'none' ] ].map(m => [ m.index, m.input, m.groups?.c, m.length ].join());
check(results.join(';'), '1,xa,,1;1,ab,,2;2,xxa,a,2;,,,1', 'results');

// values stay alive through the property only
const kept = [];
for (let i = 0; i < 200; i++) kept.push(with1(0));
for (let i = 0; i < 60000; i++) set(kept[i % 200], 'value ' + i);
check(kept.map(get).join(), Array.from({ length: 200 }, (_, i) => 'value ' + (59800 + i)).join(), 'kept');

console.log('ok');
