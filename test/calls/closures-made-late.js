// functions made on only some of the paths, or long after what they read: they see what their variables have by then, and later
const one = process.argv.length < 5 ? 1 : 0;
const show = x => typeof x === 'bigint' ? x + 'n' : Object.is(x, -0) ? '-0' : typeof x === 'object' && x ? JSON.stringify(x) : String(x);
const log = (...a) => console.log(a.map(show).join(' '));
const kept = [];
const keep = f => { kept.push(f); return f; };
const all = () => { log(...kept.map(f => f())); kept.length = 0; };
// writes over memory that is free
const churn = n => { let k = 0; for (let i = 0; i < n; i++) k += [ { i }, 'c' + i, () => i ].length; return k; };

// in some rounds, below variables of the round and of the function
const rounds = n => {
  let count = one, text = 'n';
  for (let i = 0; i < n; i++) {
    const square = i * i;
    let own = text + i;
    count += i;
    if (i % 3 === 1) { keep(() => own + ':' + i + ':' + square + ':' + count); own += '!'; }
    if (i % 4 === 2) keep(() => text + count);
    text += '.';
  }
  return count;
};
log(rounds(9)); all();

// on one path or the other, then for sure
const paths = n => {
  let a = n, b = 'b';
  const early = () => a + b;
  if (n > 4) return early;
  let c = a / 2, d;
  if (n & 1) keep(() => [ a, c, d ]);
  a++; c = -0;
  if (n & 2) { keep(() => [ d, c, a, b ].map(show).join()); d = { n }; }
  b += a;
  const last = () => show(d) + show(c) + a + b;
  c = n;
  return last;
};
for (let n = 0; n < 6; n++) keep(paths(n * one));
churn(300); all();

// left before there is any
const seldom = (list, test) => {
  let found = null, seen = 0;
  for (const x of list) { seen++; if (test(x)) { found = x; break; } }
  if (!found) return seen;
  return [ 1, 2 ].map(k => k * seen + found.v);
};
log(seldom([ { v: 1 }, { v: 2 } ], x => x.v > 5 * one), seldom([ { v: 1 }, { v: 7 } ], x => x.v > 5 * one));

// a handler shares them with what was made in its block
const tries = n => {
  let a = 'a', b = n;
  try {
    b += 1;
    if (n & 1) keep(() => a + b);
    if (n > 1) throw new Error('t' + n);
    b += 10;
  } catch (e) {
    a += e.message;
    keep(() => a + b + e.message);
    e = { message: '?' };
  } finally {
    a += 'f';
    if (n !== 2) keep(() => 'f' + a);
  }
  a += '.';
  return () => a + b;
};
for (let n = 0; n < 4; n++) { keep(tries(n * one)); all(); }

// what is changed only after it
const after = n => {
  let a = n;
  try {
    if (n & 1) keep(() => a);
    if (n > 1) throw 'thrown';
  } catch { keep(() => -a); }
  a += 10;
  return () => a;
};
const leaving = n => {
  let a = n;
  do {
    try {
      if (n > 1) throw 'thrown';
    } catch {
      keep(() => a);
      if (n > 2) throw 'again';
    } finally {
      if (n & 1) keep(() => -a);
      break;
    }
  } while (one);
  a += 100;
  return () => a;
};
for (let n = 0; n < 4; n++) { keep(after(n * one)); keep(leaving(n * one)); all(); }

// variables nothing was given to yet
const unset = n => {
  if (n > 2) var late = 'late';
  let none;
  if (n > 1) keep(() => [ late, none, typeof after ].join());
  if (n > 0) { var after = n; none = after * 2; }
  return () => [ late, none, after ].map(show).join();
};
for (let n = 0; n < 4; n++) { keep(unset(n * one)); all(); }

const number = n => {
  keep(() => n);
  if (n > 1) var x = n * 2;
  churn(20);
  keep(() => x);
  if (n > 2) var y = x + 1;
  return () => y;
};
for (let n = 0; n < 4; n++) { keep(number(n * one)); all(); }

// -0 in what is whole otherwise
const signs = n => {
  const z = n * -one, y = -n;
  if (n > 2) return null;
  return () => show(z) + show(y);
};
log(signs(0)(), signs(1)());

// objects that aren't finished
class Early {
  constructor(n, f) {
    const self = this, get = () => self.x;
    if (n > 5) return;
    this.y = f ? f(get) : get();
    this.x = n;
    this.get = get;
  }
}
class Handed {
  constructor(n) {
    const self = this;
    const later = [ () => self.b ];
    this.a = n;
    this.c = later[0]();
    this.b = n + 1;
  }
}
const grown = n => {
  const o = { a: n }, get = () => o.b;
  const before = get();
  o.b = n + 1;
  return [ before, get(), o.a ];
};
log(...grown(one));
log(new Early(one).y, new Early(2, g => typeof g()).y, new Early(3).get(), new Handed(one).c, new Handed(one).b);

// every kind of value
const kinds = n => {
  let nan = n / 0 - n / 0, zero = -0 * n, big = 2n ** BigInt(60 + n), text = '', part = 'abcdef'.slice(n), char = 'xyz'[n], yes = n > 0, object = { n }, list = [ n ], mixed = n > 1 ? 'm' : null, whole = n;
  for (let i = 0; i < 20; i++) text += i;
  if (n > 2) return null;
  const f = () => [ nan, zero, big, text, part, char, yes, object, list, mixed, whole ].map(show).join();
  keep(f);
  text += 'more'; big++; list.push(text.length); whole += .5; mixed = n; yes = !yes; part += char; char = part[1];
  return f;
};
for (let n = 0; n < 4; n++) { const f = kinds(n * one); churn(300); if (f) keep(f); all(); }

// functions below functions, functions with names of their own, methods, defaults
const nested = (n, get = () => n + 'd') => {
  let a = n;
  a += one;
  const outer = m => {
    const b = m * a;
    if (m > 1) { const c = b + 1; return () => { const d = c + a; return m > 2 ? [ 1, 2 ].map(x => x + a + b + c + d) : d; }; }
    return function again(k = 2) { return k ? again(k - 1) + a : b; };
  };
  class Box { static size = a; size = a + n; read() { return () => this.size + a; } }
  if (n > 1) a = 50;
  return [ outer(1)(), outer(2)(), outer(3)(), Box.size, new Box().read()(), get(), before(3) ];
  function before(k) { return k + a; }
};
log(nested(1)); log(nested(2));

// generators and functions that wait keep them too
const waits = async n => {
  const parts = [];
  for (const x of [ 1, 2, 3 ]) {
    const y = x * n;
    if (x === 2) continue;
    const list = function* () { yield x; yield y + parts.length; };
    parts.push(...list());
    await (async () => { await null; parts.push(y); })();
  }
  return parts;
};
waits(2 * one).then(x => log(x));

// what a function changes through its variable, here for all lists
const doubled = list => {
  const proto = Object.getPrototypeOf(list), old = proto[Symbol.iterator];
  const set = f => { proto[Symbol.iterator] = f; };
  set(function* () { for (let i = 0; i < this.length; i++) yield this[i] * 2; });
  let sum = 0;
  for (const x of list) sum += x;
  set(old);
  return sum;
};
log(doubled([ 1, 2, 3 * one ]));
