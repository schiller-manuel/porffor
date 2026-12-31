// functions that loops call without changing them. Which one it is and where its variables are is read before the loop
let failed = 0;
const check = (name, got, want) => {
  if (String(got) === want) return;
  failed++;
  console.log(`${name}: got ${got}, want ${want}`);
};
const P = JSON.parse('[0,1,2,3,4,5,6,"abc"]'), no = P[0] | 0, one = P[1] | 0, two = P[2] | 0, three = P[3] | 0, four = P[4] | 0, rounds = P[5] | 0, six = P[6] | 0, abc = String(P[7]);

// with one, two, three and no variables of their own
const makers = [
  s => () => s = s * 3 + 1 & 1023,
  s => { let t = 1; return () => { t = s + t & 255; s = t ^ 77; return t; }; },
  s => { let t = 2, u = 3; return () => { const x = s ^ t; s = t; t = u; return u = x + u & 511; }; },
  () => () => 7,
  s => k => k === undefined ? s++ : s += k,
];
const each = fn => makers.map((make, k) => fn(make(k + two), k)).join();

const total = (f, rounds) => { let sum = 0; for (let i = 0; i < rounds; i++) sum += f(); return sum; };
check('one loop', each(f => total(f, rounds)), '905,312,115,35,40');
check('no rounds', each(f => total(f, no)), '0,0,0,0,0');
check('again', each(f => [ total(f, two), total(f, three), total(f, one) ].join(' ')), '29 876 798,81 231 77,19 96 56,14 21 7,13 27 11');

// only two kinds
const both = (f, rounds) => { let sum = 0; for (let i = 0; i < rounds; i++) sum = sum * 2 + f(); return sum; };
check('two kinds', [ makers[1](two), makers[2](two), makers[1](three) ].map(f => both(f, rounds)).join(), '1491,129,1219');

const twice = (f, rounds) => {
  let sum = 0;
  for (let i = 0; i < rounds; i++) sum += f();
  for (let i = 0; i < rounds; i++) sum = sum * 2 + f();
  return sum;
};
check('two loops', each(f => twice(f, rounds)), '44852,12371,6372,1337,1647');

const either = (f, rounds, up) => {
  let sum = 0;
  if (up) for (let i = 0; i < rounds; i++) sum += f() * i;
  else for (let i = rounds; i > 0; i--) sum = sum * 2 - f();
  return sum;
};
check('one of two loops', each((f, k) => either(f, rounds, k % 2) + ' ' + either(f, two, k % 3)), '-1567 -1943,770 77,-403 90,70 -21,-212 12');

const nested = (f, rounds) => {
  let sum = 0;
  for (let i = 0; i < rounds; i++) {
    for (let j = 0; j < i; j++) sum += f() * j;
    sum -= f();
  }
  return sum;
};
check('nested', each(f => nested(f, rounds)), '968,458,994,35,101');

// the outer loop chooses
const chosen = (list, rounds) => {
  let text = '';
  for (let k = 0; k < list.length; k++) {
    const f = list[k];
    let sum = 0;
    for (let i = 0; i < rounds; i++) sum += f() + i;
    text += sum + ' ';
  }
  return text;
};
check('chosen outside', chosen(makers.map(make => make(four)), rounds), '617 323 125 45 40 ');
check('the other way round', chosen(makers.map(make => make(four)).reverse(), rounds), '40 45 125 323 617 ');

// two of them, one from each loop
const pairs = (f, list, rounds) => {
  let sum = 0;
  for (let i = 0; i < rounds; i++) {
    const g = list[i % list.length];
    for (let j = 0; j < 3; j++) sum = sum * 2 + f() - g() & 0xFFFFF;
  }
  return sum;
};
check('two functions', each((f, k) => pairs(f, makers.map((_, m) => makers[(m + k) % 5](m)), rounds + 3)), '302564,748250,97404,942005,494718');

// nothing but the way on is in the head of the outer loop
const box = { left: 0, seen: 0 };
const endless = f => {
  box.left = 40; box.seen = 0;
  for (;;) {
    while (box.left % 5) { box.left--; box.seen += f(); }
    if (box.left <= 0) return box.seen;
    box.left--;
    box.seen ^= f();
  }
};
check('endless', each(f => endless(f)), '10432,2505,7660,256,752');

// the loop changes it
const next = (list, k, rounds) => {
  let f = list[k], text = '';
  for (let i = 0; i < rounds; i++) {
    const x = f();
    text += x + ' ';
    f = list[x % list.length];
  }
  return text;
};
check('changed in the loop', next(makers.map(make => make(three)), one, 12), '4 3 7 4 4 5 10 31 77 5 94 6 ');
const late = (f, g, rounds) => {
  let sum = 0;
  for (let i = 0; i < rounds; i++) {
    sum = sum * 3 + f();
    if (i === 2) f = g;
  }
  return sum;
};
check('changed once', each((f, k) => late(f, makers[(k + 1) % 5](one), rounds + 2)), '17127,28138,10891,7429,7189');

// not every loop has one
const some = () => [ null, makers[0](two), makers[1](two), undefined, makers[2](one), makers[4](six) ];
const asked = (f, rounds) => { let sum = 0; for (let i = 0; i < rounds; i++) { sum += i; if (f) sum += f(); } return sum; };
check('if there is one', some().map(f => asked(f, rounds)).join(), '10,915,421,10,72,50');
const optional = (f, rounds) => { let sum = 0; for (let i = 0; i < rounds; i++) sum += f?.() ?? 1; return sum; };
check('optional', some().map(f => optional(f, rounds)).join(), '5,905,411,5,62,40');
const missing = (f, rounds) => { let i = 0; try { for (; i < rounds; i++) if (i > 1) f(); } catch (e) { return `${e.name} in ${i}`; } return i; };
check('none there', some().map(f => missing(f, rounds)).join(), 'TypeError in 2,5,5,TypeError in 2,5,5');
const filled = (f, g, rounds) => { let sum = 0; for (let i = 0; i < rounds; i++) { if (!f && i) f = g; if (f) sum = sum * 2 + f(); } return sum; };
check('found in the loop', some().map((f, k) => filled(f, makers[k % 5](three), rounds)).join(), '675,1567,1491,105,250,212');
const dropped = (f, rounds) => { let sum = 0; for (let i = 0; i < rounds; i++) { if (f) sum = sum * 2 + f(); if (sum % 5 === 3) f = null; } return sum; };
check('lost in the loop', some().map(f => dropped(f, rounds + 5)).join(), '0,66036,3,0,113,3568');

// somebody else changes the variables
const shared = s => [ () => s++, x => { s = x; }, () => s ];
const others = [ shared(three), [ makers[0](two), () => {}, () => 0 ], [ makers[2](two), x => x, () => 1 ] ];
const reset = (f, set, rounds) => {
  let sum = 0;
  for (let i = 0; i < rounds; i++) { sum += f(); if (i % 3 === 2) set(i * 10); }
  return sum;
};
check('variables set outside', others.map(([ f, set, get ]) => reset(f, set, rounds + 4) + ' ' + get()).join(), '228 80,2123 0,171 1');

// they are made next to the loop and share a variable with it
const beside = (up, rounds) => {
  let sum = 0, step = 1;
  const f = up ? x => { sum += x * step; } : x => { sum ^= x + step; };
  for (let i = 0; i < rounds; i++) { f(i); step = i % 3; }
  return sum;
};
check('made beside the loop', [ beside(one, rounds + 4), beside(no, rounds + 4), beside(one, no) ].join(), '33,2,0');
const inside = rounds => {
  let text = '';
  for (let k = 0; k < 4; k++) {
    let own = k;
    const f = k & 1 ? x => own += x : x => own = own * 2 - x;
    for (let i = 0; i < rounds; i++) f(i);
    text += own + ' ';
  }
  return text;
};
check('made in a loop around it', inside(rounds) + inside(no), '-26 11 38 13 0 1 2 3 ');

// a number that isn't whole comes in the middle
const numbers = P.slice(0, 5).map(Number), places = [ numbers[1], numbers[3], numbers[2] / 4, numbers[2], numbers[0] ];
const halves = (f, list, at) => {
  let sum = 0;
  for (let i = 0; i < at.length; i++) { const x = list[at[i]]; sum = sum * 2 + f() + (x === undefined ? 100 : x) & 0xFFFFF; }
  return sum;
};
check('not whole', each(f => halves(f, [ 5, 6, 7, 8 ], places) + ' ' + f()), '2146 798,1798 77,982 56,796 7,791 11');

// what they throw
const thrower = (s, at) => () => { if (++s === at) throw new Error('at ' + s); return s; };
const broken = (f, rounds) => {
  let text = '';
  for (let i = 0; i < rounds; i++) try { text += f() + ' '; } catch (e) { text += e.message + ' '; } finally { text += '. '; }
  return text;
};
const list = [ thrower(no, three), makers[1](two), thrower(one, two), makers[3](), makers[2](one) ];
check('caught in the loop', list.map(f => broken(f, rounds)).join(), '1 . 2 . at 3 . 4 . 5 . ,3 . 81 . 109 . 141 . 77 . ,at 2 . 3 . 4 . 5 . 6 . ,7 . 7 . 7 . 7 . 7 . ,6 . 7 . 12 . 13 . 24 . ');
const out = (f, rounds) => {
  let i = 0;
  try { for (; i < rounds; i++) f(); } catch (e) { return `${e.message} in ${i}`; }
  return `none in ${i}`;
};
check('caught outside', [ thrower(no, four), makers[1](two), thrower(one, two), makers[3]() ].map(f => out(f, rounds)).join(), 'at 4 in 3,none in 5,at 2 in 0,none in 5');

const walk = (f, deep) => { let sum = 0; for (let i = 0; i < 3; i++) sum = sum * 2 + (deep ? walk(f, deep - 1) : f()) & 0xFFFF; return sum; };
check('recursion', each(f => walk(f, three)), '63823,35117,15597,16807,3750');

// what isn't a function
const callAll = (list, rounds) => list.map(f => { let sum = 0; try { for (let i = 0; i < rounds; i++) sum += f(); } catch (e) { return e.name; } return sum; });
check('objects called', callAll([ makers[0](one), { a: 1 }, makers[1](two), [ 1, 2 ], makers[3](), {} ], rounds).join(), '542,TypeError,411,TypeError,35,TypeError');
const callEach = (list, rounds) => list.map(f => { let sum = 0; try { for (let i = 0; i < rounds; i++) sum += f(); } catch (e) { return e.name; } return sum; });
check('values called', callEach([ makers[0](one), rounds, makers[1](two), abc, makers[3](), one / 3, null ], rounds).join(), '542,TypeError,411,TypeError,35,TypeError,TypeError');
// functions that anything can happen to
const open = JSON.parse('{ "a": 0, "b": 0 }'), names = Object.keys(open);
const adding = s => () => s += 3, doubling = s => () => s = s * 2 & 255, less = s => () => s -= 2;
open[names[0]] = adding(one); open[names[1]] = doubling(three);
const mixed = (f, rounds) => { let sum = 0; for (let i = 0; i < rounds; i++) sum = sum * 2 + f(); return sum; };
check('unknown functions', [ open[names[0]], less(six), open[names[1]], adding(two) ].map(f => mixed(f, rounds)).join(), '202,72,480,233');
// nothing to do
const nothing = [ () => {}, () => undefined, () => { one; }, x => { x; } ];
const idle = (f, rounds) => { let i = 0; for (; i < rounds; i++) f(); return i; };
check('nothing to do', nothing.map(f => idle(f, rounds)).join(), '5,5,5,5');

// functions with properties, which are looked at beside the calls
const named = makers.map((make, k) => { const f = make(k + one); if (k % 2) f.step = k; else f.extra = f.step = k * 10; return f; });
const steps = (f, rounds) => { let sum = 0; for (let i = 0; i < rounds; i++) { sum += f() * f.step; if (i === 3) f.step = 1; } return sum + ' ' + f.step; };
check('properties', named.map(f => steps(f, rounds + 1)).join(), '433 1,488 1,725 1,98 1,1059 1');

// objects with methods
class Count { constructor(s) { this.s = s; } next() { return this.s++; } }
class Mix extends Count { constructor(s) { super(s); this.t = 5; } next() { return this.t = this.t * 3 + super.next() & 1023; } }
class Same extends Count { constructor(s) { super(s); this.u = 'u'; } }
class Text { constructor(s) { this.text = abc; this.at = s; } next() { return this.text.charCodeAt(this.at++ % 3); } }
const sources = [ new Count(four), new Mix(two), new Same(six), new Text(one), { next: makers[1](rounds) } ];
const drawn = (o, rounds) => { let sum = 0; for (let i = 0; i < rounds; i++) sum = sum * 2 + o.next() & 0xFFFFFF; return sum; };
check('methods', sources.map(o => drawn(o, rounds)).join(), '150,2865,212,3043,1539');
check('methods again', [ ...sources ].reverse().map(o => drawn(o, rounds + 1)).join(), '4851,6147,750,22122,624');

// a function in a field of an object, both can be several
class Held { constructor(run) { this.run = run; } }
class Also { constructor(run, by) { this.by = by; this.run = run; } }
const holders = [ new Held(makers[0](two)), new Also(makers[1](two), abc), new Held(makers[2](one)), new Also(makers[4](two), two), new Held(makers[3]()), { more: [ one ], run: makers[1](six) } ];
const runs = (o, rounds) => { let sum = 0; for (let i = 0; i < rounds; i++) sum = sum * 2 + o.run() & 0xFFFFFF; return sum; };
check('functions in fields', holders.map(o => runs(o, rounds)).join(), '1567,1491,250,88,217,1555');
const changing = (o, f, rounds) => { let sum = 0; for (let i = 0; i < rounds; i++) { sum = sum * 2 + o.run() & 0xFFFFFF; if (i === 2) o.run = f; } return sum; };
check('another function', holders.map((o, k) => changing(o, makers[k % 5](three), rounds + 2)).join(), '63139,9195,3913,953,840,9299');

// with this and a list of arguments
const at = [ function (x) { return this.a + x; }, function (x) { return this.a * x - 1; }, x => x + one, function () { return arguments.length + this.a; } ];
const called = (f, self, rounds) => { let sum = 0; for (let i = 0; i < rounds; i++) sum = sum * 3 + f.call(self, i); return sum; };
check('call', [ ...at, makers[1](one) ].map(f => called(f, { a: four }, rounds)).join(), '542,111,179,605,3830');
const applies = (f, self, rounds) => { let sum = 0; for (let i = 0; i < rounds; i++) sum = sum * 3 + f.apply(self, [ i, i ]) + f.call(self, one); return sum; };
check('apply', at.map(f => applies(f, { a: three }, rounds)).join(), '905,295,421,1089');

// with functions of the language
const applied = (f, rounds) => { let sum = 0; for (let i = 0; i < rounds; i++) sum += f(i - 2); return sum; };
check('built in', [ Math.abs, x => x * 2, Math.sign, makers[4](one) ].map(f => applied(f, rounds)).join(), '6,0,0,-5');
check('bound', [ applied.bind(null, x => x + 1), makers[0](one), total.bind(null, makers[2](one)) ].map(f => { let s = 0; for (let i = 0; i < rounds; i++) s += f(i); return s; }).join(), '0,542,385');

// the only thing that keeps the variables is the loop
const pile = k => { const kept = Array.from({ length: 50 }, (_, i) => ({ i: i * k })); let at = 0; return [ () => kept[at++ % 50].i, () => kept[at++ % 50].i + kept.length, () => at++ ][k % 3]; };
const heavy = (f, rounds) => { let sum = 0, last = null; for (let i = 0; i < rounds; i++) { last = { i, more: [ i, last && last.i ] }; sum += f() + last.more.length; } return sum; };
check('collected', [ 1, 2, 3, 4 ].map(k => heavy(pile(k + no), four * 5000)).join(), '1530000,200030000,1510000,3000000');

function* stepped(f, rounds) { for (let i = 0; i < rounds; i++) yield f() + i; }
check('generator', each(f => [ ...stepped(f, rounds) ].join(' ')), '7 23 69 205 611,4 78 79 80 81,9 11 22 26 57,7 8 9 10 11,6 8 10 12 14');
const waiting = async (f, rounds) => { let sum = 0; for (let i = 0; i < rounds; i++) { sum += f(); if (i % 2) await null; } return sum; };
Promise.all(makers.map((make, k) => waiting(make(k + two), rounds))).then(list => {
  check('async', list.join(), '905,312,115,35,40');
  if (failed) throw new Error(`${failed} failed`);
});
