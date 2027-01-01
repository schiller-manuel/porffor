// for (const v of x.keys()), values() and entries() of unknown values, against the same steps by hand
const hide = x => new Proxy({ x }, {}).x;
const text = v => Array.isArray(v) ? '[' + v.map(text).join() + ']' : Object.is(v, -0) ? '-0' : typeof v === 'string' ? `'${v}'` : typeof v === 'object' && v ? '{}' : String(v);
const isObject = x => x !== null && (typeof x === 'object' || typeof x === 'function');

function byHand(x, how, body) {
  const of = x[how](), it = of[Symbol.iterator]();
  if (!isObject(it)) throw new TypeError('no iterator');
  const next = it.next;
  while (true) {
    const r = next.call(it);
    if (!isObject(r)) throw new TypeError('no result');
    if (r.done) return 'end';
    let left;
    try { left = body(r.value); } catch (e) {
      try { it.return?.(); } catch {}
      throw e;
    }
    if (!left) continue;
    const back = it.return;
    if (back != null && !isObject(back.call(it))) throw new TypeError('no result');
    return 'left';
  }
}
const loops = {
  keys(x, body) { for (const v of x.keys()) if (body(v)) return 'left'; return 'end'; },
  values(x, body) { for (const v of x.values()) if (body(v)) return 'left'; return 'end'; },
  entries(x, body) { for (const v of x.entries()) if (body(v)) return 'left'; return 'end'; },
};
const pairs = (x, body) => { let end = 'end'; for (const [ k, v ] of x.entries()) if (body([ k, v ])) { end = 'left'; break; } return end; };
const pairsByHand = (x, body) => byHand(x, 'entries', e => { const [ k, v ] = e; return body([ k, v ]); });

const closed = [];
// what: how often the body runs before it leaves or throws, what it changes meanwhile
const run = (f, make, { leave = -1, fail = -1, change = null } = {}) => {
  const seen = [], x = make();
  let n = 0, end;
  try {
    end = f(hide(x), v => {
      seen.push(text(v));
      if (n === fail) throw new RangeError('body');
      if (change && n < 40) change(x, v, n);
      return n++ === leave || n > 300;
    });
  } catch (e) { end = e.constructor.name; }
  return seen.join(' ') + ' ' + end + ' ' + closed.splice(0).join();
};
let checked = 0;
const check = (name, make, how) => {
  for (const k of [ 'keys', 'values', 'entries' ]) {
    const got = run(loops[k], make, how), want = run((x, body) => byHand(x, k, body), make, how);
    if (got !== want) throw new Error(`${name}, ${k} ${JSON.stringify(how) ?? ''}: ${got}\n  by hand: ${want}`);
    checked++;
  }
  const got = run(pairs, make, how), want = run(pairsByHand, make, how);
  if (got !== want) throw new Error(`${name}, pairs ${JSON.stringify(how) ?? ''}: ${got}\n  by hand: ${want}`);
};

const some = [ 1, , -0, 'x', 0, NaN, null, undefined, { a: 1 }, [ 2 ], 1n, true, , ];
const numbers = n => Array.from({ length: n }, (_, i) => i);
const gives = x => ({ keys: x, values: x, entries: x });
const made = () => ({ n: 0, [Symbol.iterator]() { return this; }, next() { return { done: this.n > 3, value: [ this.n++, 'v' ] }; }, return() { closed.push(this.n); return {}; } });
const without = (x, drop) => { for (const k of drop) x.delete(k); return x; };
const things = {
  list: () => some.slice(), empty: () => [], short: () => [ 5 ], holes: () => Object.assign([], { length: 3 }), late: () => { const a = []; a[3] = 'd'; return a; }, frozen: () => Object.freeze([ 1, , 2 ]), named: () => Object.assign([ 1, 2 ], { name: 'x' }),
  found: () => /(a)(b)?/.exec('xa'),
  map: () => new Map([ [ 0, 1 ], [ 'k', -0 ], [ NaN, 0 ], [ undefined, null ], [ null, undefined ], [ { b: 1 }, [] ] ]), 'no entries': () => new Map(), 'after deleting': () => without(new Map(numbers(40).map(i => [ i, i * 2 ])), numbers(33)), 'all deleted': () => without(new Map(numbers(20).map(i => [ i, i ])), numbers(20)),
  set: () => new Set(some), 'empty set': () => new Set(), 'set after deleting': () => without(new Set(numbers(40)), [ 0, 1, 5, 6, 38, 39 ]),
  bytes: () => new Uint8Array([ 4, 0, 255 ]), doubles: () => new Float64Array([ .5, -0 ]),
  text: () => 'text', number: () => 5, null: () => null, undefined: () => undefined, object: () => ({}), symbol: () => Symbol('s'), function: () => () => 1, big: () => 5n, iterator: () => [ 1 ].values(),
  'no functions': () => gives(5), 'gives a number': () => gives(() => 5), 'gives nothing': () => gives(() => undefined), 'gives null': () => gives(() => null), 'gives an object': () => gives(() => ({})),
  'gives a list': () => gives(() => [ [ 1, 2 ], [ 3, 4 ] ]), 'gives a map': () => gives(() => new Map([ [ 1, 2 ], [ 3, 0 ] ])), 'gives a set': () => gives(() => new Set([ [ 1 ], 'xy' ])), 'gives bytes': () => gives(() => new Uint8Array([ 1, 2 ])), 'gives a text': () => gives(() => 'abc'),
  'gives an iterator': () => gives(() => new Map([ [ 1, 2 ], [ 3, 4 ] ]).entries()), 'gives keys': () => gives(() => [ 7, 8 ].keys()),
  'gives its own': () => gives(made), 'gives the same twice': () => { const it = made(); return gives(() => it); },
  'gives a generator': () => gives(function* () { try { yield [ 1, 2 ]; yield [ 3, 4 ]; } finally { closed.push('generator'); } }),
  'no function for it': () => gives(() => ({ [Symbol.iterator]: 1 })), 'a number for it': () => gives(() => ({ [Symbol.iterator]: () => 1 })), 'numbers for next': () => gives(() => ({ [Symbol.iterator]: () => ({ next: () => 1 }) })), 'no next': () => gives(() => ({ [Symbol.iterator]: () => ({}) })),
  'throws': () => gives(() => { throw new RangeError('call'); }), 'throws in next': () => { let n = 0; return gives(() => ({ [Symbol.iterator]: () => ({ next() { if (n++ > 1) throw new RangeError('next'); return { value: [ n, n ] }; }, return() { closed.push('never'); return {}; } }) })); },
  'throws in return': () => gives(() => { let n = 0; return { [Symbol.iterator]: () => ({ next: () => ({ value: [ 1, 1 ], done: n++ > 4 }), return() { closed.push('return'); throw new SyntaxError('return'); } }) }; }),
  'number from return': () => gives(() => { let n = 0; return { [Symbol.iterator]: () => ({ next: () => ({ value: [ 1, 1 ], done: n++ > 4 }), return() { closed.push('number'); return 1; } }) }; }),
  'a proxy': () => new Proxy([ 1, 2, 3 ], {}), 'a proxy for a map': () => new Proxy(new Map([ [ 1, 2 ] ]), { get: (o, k) => typeof o[k] === 'function' ? o[k].bind(o) : o[k] }),
};
for (const name in things) for (const how of [ {}, { leave: 0 }, { leave: 1 }, { fail: 0 }, { fail: 2 } ]) check(name, things[name], how);

// changes while they are gone over
const list = () => [ 1, 2, 3, 4, 5 ], map = () => new Map([ [ 1, 1 ], [ 2, 2 ], [ 3, 3 ], [ 4, 4 ] ]), set = () => new Set([ 1, 2, 3, 4 ]);
for (const [ name, make, change ] of [
  [ 'push', list, (x, v, n) => { if (n < 20) x.push(n); } ], [ 'pop', list, x => x.pop() ], [ 'shift', list, x => x.shift() ], [ 'unshift', list, (x, v, n) => { if (n < 9) x.unshift('u'); } ], [ 'cut', list, x => { x.length = 2; } ], [ 'longer', list, (x, v, n) => { if (n < 3) x.length += 2; } ], [ 'deletes', list, (x, v, n) => { delete x[n + 1]; } ], [ 'sparse', list, (x, v, n) => { if (!n) x[9] = 1; } ], [ 'writes', list, (x, v, n) => { x[n + 1] = 'w' + n; } ],
  [ 'map grows', map, (x, v, n) => x.set('n' + n, n) ], [ 'map loses', map, (x, v, n) => x.delete(n + 2) ], [ 'map loses what it had', map, (x, v, n) => x.delete(n + 1) ], [ 'moves to the end', map, (x, v, n) => { if (n < 9) { x.delete(n + 1); x.set(n + 1, 'again'); } } ], [ 'cleared', map, x => x.clear() ], [ 'cleared and filled', map, (x, v, n) => { if (n < 3) { x.clear(); x.set(n, 'f'); x.set(n + 1, 'g'); } } ], [ 'other values', map, (x, v, n) => x.set(n + 2, 'o' + n) ],
  [ 'set grows', set, (x, v, n) => x.add('n' + n) ], [ 'set loses', set, (x, v, n) => x.delete(n + 2) ], [ 'set cleared', set, x => x.clear() ], [ 'set moves', set, (x, v, n) => { x.delete(n + 1); x.add(n + 1); } ],
]) for (const leave of [ -1, 2 ]) check(name, make, { change, leave });

// in the middle of other things
const hold = things['gives its own'];
function tried(x, at) {
  let n = 0, last = 'none', s = '';
  try {
    for (const v of x.values()) {
      n++;
      last = v;
      if (n === at) throw new RangeError('at ' + n);
      s += text(v);
    }
    s += '|end';
  } catch (e) {
    s += '|' + e.constructor.name + n + text(last);
  } finally {
    s += '|' + n;
  }
  return s;
}
function triedByHand(x, at) {
  let n = 0, last = 'none', s = '';
  try {
    byHand(x, 'values', v => { n++; last = v; if (n === at) throw new RangeError('at ' + n); s += text(v); });
    s += '|end';
  } catch (e) { s += '|' + e.constructor.name + n + text(last); }
  return s + '|' + n;
}
for (const name in things) for (const at of [ 0, 2 ]) {
  const got = tried(hide(things[name]()), at) + closed.splice(0), want = triedByHand(hide(things[name]()), at) + closed.splice(0);
  if (got !== want) throw new Error(`${name} in try: ${got}\n  by hand: ${want}`);
}
function nested(x, y) {
  let s = '';
  outer: for (const a of x.values()) for (const [ k, v ] of y.entries()) {
    if (k === 'skip') continue outer;
    if (k === 'stop') break outer;
    s += text(a) + text(k) + text(v) + ' ';
  }
  return s;
}
const same = (got, want) => { if (got !== want) throw new Error(`got ${got}\n  for ${want}`); };
same(nested(hide([ 1, 2 ]), hide(new Map([ [ 'a', 1 ], [ 'skip', 0 ], [ 'b', 2 ] ]))), "1'a'1 2'a'1 ");
same(nested(hide(new Set([ 3, 4 ])), hide(new Map([ [ 0, 0 ], [ 'stop', 0 ] ]))), '300 ');
same(nested(hide({ values: made }), hide([ 'p', 'q' ])) + closed.splice(0), "[0,'v']0'p' [0,'v']1'q' [1,'v']0'p' [1,'v']1'q' [2,'v']0'p' [2,'v']1'q' [3,'v']0'p' [3,'v']1'q' ");
same(nested(hide({ values: made }), hide(new Map([ [ 1, 1 ], [ 'stop', 0 ] ]))) + closed.splice(0), "[0,'v']11 1");

function* steps(x) { let n = 0; for (const v of x.values()) { n++; yield [ n, v ]; } return n; }
const all = g => { const out = []; for (const v of g) out.push(text(v)); return out.join(' '); };
same(all(steps(hide([ 7, , 9 ]))), '[1,7] [2,undefined] [3,9]');
same(all(steps(hide(new Map([ [ 1, 'a' ], [ 2, 0 ] ])))), "[1,'a'] [2,0]");
const grown = new Set([ 1, 2 ]), going = steps(hide(grown));
same(text(going.next().value), '[1,1]');
grown.add(3);
grown.delete(2);
same(all(going), '[2,3]');
const halfway = steps(hide({ values: made }));
halfway.next();
halfway.return(5);
same(closed.splice(0).join(), '1');

// numbers until they are none, places until one is missing
const sum = x => { let s = 0; for (const v of x.values()) s += v; return s; };
const at = (x, from) => { let s = 0; for (const k of x.keys()) s += from[k]; return s; };
const weigh = x => { let s = 0; for (const [ k, v ] of x.entries()) s += k * v; return s; };
for (const [ make, a, b, c ] of [
  [ () => [ 1, 2, 3 ], 6, 60, 8 ], [ () => [ 1, 2, 'x', 4 ], '3x4', NaN, NaN ], [ () => [ 1, , 3 ], NaN, 60, NaN ], [ () => [ 2, 3n ], TypeError, 30, TypeError ], [ () => [ .5, -0, 2 ** 31 ], 2147483648.5, 60, 2 ** 32 ],
  [ () => new Map([ [ 0, 5 ], [ 1, 6 ] ]), 11, 30, 6 ], [ () => new Map([ [ 1, 5 ], [ 'x', 6 ], [ 2, 'y' ] ]), '11y', NaN, NaN ], [ () => new Set([ 2, 1, 0 ]), 3, 60, 5 ], [ () => new Set([ 2, 7, { valueOf: () => 1 } ]), 10, NaN, 54 ],
]) for (const [ f, want ] of [ [ sum, a ], [ x => at(x, [ 10, 20, 30 ]), b ], [ weigh, c ] ]) {
  let got;
  try { got = f(hide(make())); } catch (e) { got = e.constructor; }
  if (!Object.is(got, want)) throw new Error(`got ${String(got)} for ${String(want)}`);
}

// calls that no loop is for, or not only one
let called = 0;
const others = x => {
  called = 0;
  x.keys();
  x.entries();
  const it = x.values();
  for (const v of it) called += v;
  for (const v of it) called += v;
  const all = [ ...x.entries() ];
  return called + 100 * all.length;
};
same(others(hide([ 1, 2 ])), 203);
same(others(hide(new Set([ 4 ]))), 104);
same(others(hide(gives(() => { called += 10; return [ 3 ]; }))), 146);

// objects of the program among unknown ones
class Own { constructor(x) { this.x = x; } values() { return this.x; } *entries() { yield* this.x.entries(); } }
let total = '';
for (const x of [ new Own([ 1, 2 ]), hide([ 3, 4 ]), new Own(new Set([ 5 ])), hide(new Map([ [ 6, 7 ] ])), hide(new Own([ 8 ])), [ 9, 10 ] ]) {
  for (const v of x.values()) total += v + ' ';
  for (const [ k, v ] of x.entries()) total += k + '=' + v + ' ';
}
same(total, '1 2 0=1 1=2 3 4 0=3 1=4 5 5=5 7 6=7 8 0=8 9 10 0=9 1=10 ');

const waits = async x => { let s = ''; for (const v of x.values()) s += text(await v) + ' '; for await (const k of x.keys()) s += text(k) + ' '; return s; };
(async () => {
  same(await waits(hide([ 1, Promise.resolve(2), 'c' ])), "1 2 'c' 0 1 2 ");
  same(await waits(hide(new Map([ [ Promise.resolve('k'), Promise.resolve([ 1 ]) ], [ 2, 3 ] ]))), "[1] 3 'k' 2 ");
  const late = [ 1 ], waiting = waits(hide(late));
  late.push(5);
  same(await waiting, '1 5 0 1 ');
  let failed = '';
  try { await waits(hide({ values: () => [ Promise.reject(new RangeError('later')) ] })); } catch (e) { failed = e.message; }
  same(failed, 'later');
  console.log('ok');
})();
