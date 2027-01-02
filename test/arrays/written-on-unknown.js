// writes to elements, `push` of one value and growing texts where nobody knows that it is a list
const check = (got, want, what) => {
  if (got !== want) throw new Error(`${what}: got ${got}, want ${want}`);
};
const hidden = JSON.parse('{}'), any = x => { hidden[process.argv[1]] = x; return hidden[process.argv[1]]; };
const text = x => `${x.length}|${Object.keys(x).map(k => `${k}:${String(x[k])}`).join()}`;
const sloppy = any((o, i, v) => { o[i] = v; }), strict = any((o, i, v) => { 'use strict'; o[i] = v; });
const few = any((o, v) => { for (let i = 0; i < 3; i++) o[i] = v; }), fewStrict = any((o, v) => { 'use strict'; for (let i = 0; i < 3; i++) o[i] = v; });
const attempt = (f, ...args) => {
  try {
    f(...args);
    return '';
  } catch (e) {
    return e.name + ' ';
  }
};
const readOnly = (o, k) => Object.defineProperty(o, k, { writable: false }), named = Object.assign([ 1, 2 ], { name: 'n' });

for (const [ what, make, i, want, fails ] of [
  [ 'inside', () => [ 1, 2, 3 ], 1, '3|0:1,1:new,2:3' ],
  [ 'at the end', () => [ 1, 2, 3 ], 3, '4|0:1,1:2,2:3,3:new' ],
  [ 'first of none', () => [], 0, '1|0:new' ],
  [ 'after a gap', () => [ 1 ], 3, '4|0:1,3:new' ],
  [ 'far after the room', () => [ 1 ], 90, '91|0:1,90:new' ],
  [ 'in a gap', () => [ 1, , 3 ], 1, '3|0:1,1:new,2:3' ],
  [ 'minus zero', () => [ 1 ], -0, '1|0:new' ],
  [ 'below zero', () => [ 1 ], -1, '1|0:1,-1:new' ],
  [ 'between two', () => [ 1, 2 ], 0.5, '2|0:1,1:2,0.5:new' ],
  [ 'no number', () => [ 1 ], NaN, '1|0:1,NaN:new' ],
  [ 'past all', () => [ 1 ], 2 ** 32, '1|0:1,4294967296:new' ],
  [ 'a text', () => [ 1 ], '1', '2|0:1,1:new' ],
  [ 'a name', () => [ 1 ], 'name', '1|0:1,name:new' ],
  [ 'with a name', () => named.slice(0, 0) && Object.assign([ 1, 2 ], named), 2, '3|0:1,1:2,2:new,name:n' ],
  [ 'frozen', () => Object.freeze([ 1, 2 ]), 1, '2|0:1,1:2', true ],
  [ 'frozen, at the end', () => Object.freeze([ 1, 2 ]), 2, '2|0:1,1:2', true ],
  [ 'sealed', () => Object.seal([ 1, 2 ]), 1, '2|0:1,1:new' ],
  [ 'sealed, at the end', () => Object.seal([ 1, 2 ]), 2, '2|0:1,1:2', true ],
  [ 'closed', () => Object.preventExtensions([ 1, 2 ]), 0, '2|0:new,1:2' ],
  [ 'closed, at the end', () => Object.preventExtensions([ 1, 2 ]), 2, '2|0:1,1:2', true ],
  [ 'fixed length', () => readOnly([ 1, 2 ], 'length'), 1, '2|0:1,1:new' ],
  [ 'fixed length, at the end', () => readOnly([ 1, 2 ], 'length'), 2, '2|0:1,1:2', true ],
  [ 'fixed element', () => readOnly([ 1, 2 ], 1), 1, '2|0:1,1:2', true ],
  [ 'next to a fixed element', () => readOnly([ 1, 2 ], 1), 0, '2|0:new,1:2' ],
  [ 'bytes', () => new Uint8Array(2), 1, '2|0:0,1:0' ],
  [ 'an object', () => ({ length: 1 }), 0, '1|0:new,length:1' ],
  [ 'a function', () => x => x, 0, '1|0:new' ]
]) for (let round = 0; round < 2; round++) {
  const a = make(), b = make();
  check(attempt(sloppy, a, i, 'new') + text(a), want, what);
  check(attempt(strict, b, i, 'new') + text(b), (fails ? 'TypeError ' : '') + want, `${what}, strict`);
}
for (const o of [ null, undefined ]) for (const f of [ sloppy, strict, few, fewStrict ]) check(attempt(f, o, 0, 1), 'TypeError ', String(o));
for (const o of [ 5, 'text', true ]) {
  check(attempt(sloppy, o, 9, 1), '', typeof o);
  check(attempt(strict, o, 9, 1), 'TypeError ', `${typeof o}, strict`);
}
for (const f of [ few, fewStrict ]) {
  const grows = [], closed = Object.preventExtensions([ 1 ]);
  f(grows, 'x');
  check(text(grows), '3|0:x,1:x,2:x', 'in a loop');
  check(attempt(f, closed, 'x') + text(closed), (f === few ? '' : 'TypeError ') + '1|0:x', 'closed, in a loop');
}

// one value
const push = any((o, v) => o.push(v)), pushStrict = any((o, v) => { 'use strict'; return o.push(v); });
for (const f of [ push, pushStrict ]) {
  const a = [], lengths = [];
  for (let i = 0; i < 40; i++) lengths.push(f(a, i % 3 ? i : { i }));
  check(lengths.join(), Array.from({ length: 40 }, (_, i) => i + 1).join(), 'length after push');
  check(a.map(x => x.i ?? x).join(), Array.from({ length: 40 }, (_, i) => i).join(), 'pushed');
  for (const [ what, x, want ] of [
    [ 'frozen', Object.freeze([ 1 ]), 'TypeError 1|0:1' ],
    [ 'closed', Object.preventExtensions([ 1 ]), 'TypeError 1|0:1' ],
    [ 'fixed length', readOnly([ 1 ], 'length'), 'TypeError 1|0:1' ],
    [ 'with a name', Object.assign([ 1 ], { name: 'n' }), '2|0:1,1:new,name:n' ],
    [ 'in a gap', [ , ], '2|1:new' ],
    [ 'no push', { length: 0 }, 'TypeError 0|length:0' ],
    [ 'own push', { length: 0, push(v) { this.got = v; } }, '' ],
    [ 'a class', new (class extends Array {})(), '1|0:new' ]
  ]) {
    const got = attempt(f, x, 'new');
    if (want) check(got + text(x), want, `push, ${what}`);
      else check(got + x.got, 'new', `push, ${what}`);
  }
}

// the last element grows, texts that somebody kept don't
const append = any((list, x) => { list[list.length - 1] += x; }), appendStrict = any((list, x) => { 'use strict'; list[list.length - 1] += x; });
for (const f of [ append, appendStrict ]) for (const [ part, times ] of [ [ 'ab', 20 ], [ 'ab', 700 ], [ 'wide \u4e2d', 30 ], [ 'wide \u4e2d', 400 ], [ 'x'.repeat(600), 4 ], [ 'x'.repeat(2000), 3 ], [ '', 5 ] ]) {
  const list = [ 'first', 'start ' ], kept = [];
  for (let i = 0; i < times; i++) {
    f(list, part);
    if (i % 50 === 1) kept.push([ i + 1, list[1] ]);
  }
  check(list[1].length, 6 + part.length * times, 'length of a text');
  check(list[1], 'start ' + part.repeat(times), 'grown');
  for (const [ n, s ] of kept) check(s, 'start ' + part.repeat(n), 'kept');
  check(list[0], 'first', 'the one before');
  f(list, 5);
  f(list, null);
  check(list[1].slice(-5), '5null', 'not only texts');
}
{
  const numbers = [ 1, 2 ], frozen = Object.freeze([ 'a' ]), odd = [ { toString: () => 'odd' } ];
  append(numbers, 3);
  append(numbers, 'x');
  append(odd, '!');
  append(frozen, 'b');
  check(numbers.join() + odd[0] + frozen[0], '1,5xodd!a', 'others that grow');
  check(attempt(appendStrict, frozen, 'b') + frozen[0], 'TypeError a', 'a frozen one grows');
  const none = [];
  append(none, 1);
  check(text(none), '0|-1:NaN', 'the last of none');
}

// several values at once, with and without room for them
{
  const three = any((o, a, b, c) => o.push(a, b, c)), list = [], twin = [];
  for (let i = 0; i < 60; i++) {
    if (i % 4 === 0) {
      push(list, 'one');
      twin[twin.length] = 'one';
    }
    check(three(list, i, `${i}`, i / 2), twin.length + 3, 'length after three');
    for (const x of [ i, `${i}`, i / 2 ]) twin[twin.length] = x;
    const next = [ i, i ];
    check(list.join(), twin.join(), 'three pushed');
    check(next.join(), `${i},${i}`, 'what comes after the list');
  }
}

// old lists that hold new objects, lists of one kind together: what remembers a write covers its neighbours too
{
  const small = [], long = [], grown = [], big = [];
  for (let i = 0; i < 300; i++) small.push([ 0, 0, 0 ]);
  for (let i = 0; i < 300; i++) {
    long.push([]);
    for (let k = 0; k < 30; k++) long[i].push(k);
  }
  for (let i = 0; i < 300; i++) grown.push([ 0 ]);
  for (let round = 0; round < 6; round++) {
    for (let i = 0; i < 300; i++) {
      const set = round & 1 ? sloppy : strict;
      set(small[i], i % 3, { round, i });
      set(long[i], i % 30, { round, i });
      push(grown[i], { round, i });
    }
    for (let i = 0; i < 12; i++) big[i % 3] = 'x'.repeat(4000000) + i;
    for (let i = 0; i < 60000; i++) big[3] = { i, round: -1 };
    for (let i = 0; i < 300; i++) for (const x of [ small[i][i % 3], long[i][i % 30], grown[i][1 + round] ])
      if (x.round !== round || x.i !== i) throw new Error(`lost ${round} ${i}`);
  }
}

// at last, as nothing is as quick after it: a setter further up
{
  let got = '';
  Object.defineProperty(Array.prototype, 7, { set(v) { got += v; }, configurable: true });
  const a = [ 0, 1, 2, 3, 4, 5, 6, 7 ];
  sloppy(a, 7, 'own');
  push(a, 'more');
  delete Array.prototype[7];
  check(got + a.slice(7).join(), 'own,more', 'own before a setter');
}
console.log('ok');
