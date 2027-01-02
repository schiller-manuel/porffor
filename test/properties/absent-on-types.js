// keys that strings, numbers, booleans and arrays lack are known for all of a type, until something on their prototype chains changes
const check = (got, want, what) => {
  if (!Object.is(got, want)) throw new Error(`${what}: got ${String(got)}, want ${String(want)}`);
};
const hidden = JSON.parse('{}');
const attempt = f => {
  try {
    return f();
  } catch (e) {
    return e.name;
  }
};

const reads = [
  x => x.mark, x => x?.mark, x => { let r; for (let i = 0; i < 3; i++) r = x.mark; return r; }, x => { const { mark } = x; return mark; }, x => x.mark === undefined ? undefined : x.mark,
  // nobody knows this one
  (hidden.read = x => x.mark, x => hidden.read(x))
];
const make = {
  text: () => 'abc', wide: () => 'ab\u1234', empty: () => '', number: () => 5, zero: () => 0, nan: () => NaN, yes: () => true, no: () => false, list: () => [ 1, 2 ], none: () => [],
  bytes: () => new Uint8Array(2), symbol: () => Symbol('s'), big: () => 5n, map: () => new Map(), plain: () => ({ a: 1 }), arrow: () => () => 1, method: () => function () {}
};
const values = Object.fromEntries(Object.keys(make).map(k => [ k, make[k]() ]));
// each place sees all types, twice as the second time is the quick one
const all = (want, what) => {
  for (let round = 0; round < 2; round++) for (const name in values) for (const f of reads) check(f(values[name]), typeof want === 'function' ? want(name) : want, `${what}, ${name}`);
  for (const f of reads) {
    check(attempt(() => f(null)), f === reads[1] ? undefined : 'TypeError', `${what}, null`);
    check(attempt(() => f(undefined)), f === reads[1] ? undefined : 'TypeError', `${what}, undefined`);
  }
};
const texts = /^(text|wide|empty)$/, numbers = /^(number|zero|nan)$/, lists = /^(list|none)$/;

all(undefined, 'nobody has it');
String.prototype.mark = 'texts';
all(name => texts.test(name) ? 'texts' : undefined, 'texts have it');
delete String.prototype.mark;
all(undefined, 'texts had it');
Array.prototype.mark = 'lists';
all(name => lists.test(name) ? 'lists' : undefined, 'lists have it');
Number.prototype.mark = 'numbers';
all(name => lists.test(name) ? 'lists' : numbers.test(name) ? 'numbers' : undefined, 'numbers too');
delete Array.prototype.mark;
delete Number.prototype.mark;
Object.defineProperty(Boolean.prototype, 'mark', { get() { 'use strict'; return typeof this; }, configurable: true });
all(name => /^(yes|no)$/.test(name) ? 'boolean' : undefined, 'booleans have a getter');
delete Boolean.prototype.mark;
all(undefined, 'nobody has it again');
Object.prototype.mark = 'every';
all('every', 'every object has it');
delete Object.prototype.mark;
all(undefined, 'and no more');

// another prototype further up
const middle = { mark: 'middle' };
Object.setPrototypeOf(String.prototype, middle);
all(name => texts.test(name) ? 'middle' : undefined, 'above texts');
delete middle.mark;
all(undefined, 'above texts no more');
middle.mark = 'again';
all(name => texts.test(name) ? 'again' : undefined, 'above texts again');
Object.setPrototypeOf(String.prototype, Object.prototype);
all(undefined, 'above texts nothing');

// lists with something of their own
const own = [ 1 ], bare = [ 2 ];
const both = (a, b, what) => { for (let round = 0; round < 2; round++) for (const f of reads) { check(f(own), a, `${what}, own`); check(f(bare), b, `${what}, bare`); } };
both(undefined, undefined, 'lists');
own.mark = 'mine';
both('mine', undefined, 'one list has it');
own.mark = undefined;
both(undefined, undefined, 'one list has nothing in it');
delete own.mark;
both(undefined, undefined, 'one list had it');
own.other = 1;
own.mark = 'mine again';
both('mine again', undefined, 'one list has it again');
Object.setPrototypeOf(bare, { mark: 'given' });
both('mine again', 'given', 'another prototype');
Object.setPrototypeOf(bare, Array.prototype);
both('mine again', undefined, 'the usual prototype');
Object.setPrototypeOf(bare, null);
both('mine again', undefined, 'no prototype');
Array.prototype.mark = 'lists';
for (let round = 0; round < 2; round++) for (const f of reads) { check(f(bare), undefined, 'no prototype, others have it'); check(f([]), 'lists', 'others'); }
delete Array.prototype.mark;
both('mine again', undefined, 'no prototype, nobody has it');
class List extends Array { get mark() { return `list of ${this.length}`; } }
const some = new List(1, 2, 3);
for (let round = 0; round < 2; round++) for (const f of reads) { check(f(some), 'list of 3', 'a class of lists'); check(f([]), undefined, 'beside it'); }

// lists and functions with many different things of their own
const various = [];
for (let i = 0; i < 80; i++) {
  const x = i % 2 ? [ i ] : () => i;
  for (let n = 0; n <= i % 5; n++) x[`k${i % 40}${n}`] = n;
  if (i % 3) x.mark = i;
  various.push(x);
}
for (let round = 0; round < 3; round++) various.forEach((x, i) => { for (const f of reads) check(f(x), i % 3 ? i : undefined, `various ${i}`); });

// functions are never all alike
const plain = () => 1, maker = function* () {};
const two = (want, what) => { for (let round = 0; round < 2; round++) for (const f of reads) [ plain, maker ].forEach((x, n) => check(f(x), want[n], `${what}, function ${n}`)); };
two([ undefined, undefined ], 'functions');
Object.getPrototypeOf(maker).mark = 'generator';
two([ undefined, 'generator' ], 'generators have it');
Function.prototype.mark = 'function';
two([ 'function', 'generator' ], 'all functions');
plain.mark = 'plain';
two([ 'plain', 'generator' ], 'one of them');
delete plain.mark;
delete Function.prototype.mark;
delete Object.getPrototypeOf(maker).mark;
two([ undefined, undefined ], 'functions again');
all(undefined, 'at last');

// what is known doesn't outlive a collection wrongly
let kept = [];
for (let i = 0; i < 300000; i++) { kept.push({ i, t: `${i}` }); if (kept.length > 1000) kept = []; }
all(undefined, 'later');
String.prototype.mark = 'late';
all(name => texts.test(name) ? 'late' : undefined, 'late');
delete String.prototype.mark;

// keys types have themselves
const sizes = x => x.length, first = x => x[0];
for (let round = 0; round < 2; round++) check([ 'ab', [ 1, 2, 3 ], 5, true, [], '', function (a) {} ].map(sizes).join(), '2,3,,,0,0,1', 'length');
for (let round = 0; round < 2; round++) check([ 'ab', [ 1, 2, 3 ], 5, true, [], '', [ 7 ] ].map(first).join(), 'a,1,,,,,7', 'first');
console.log('ok');
