// variables that only ever hold numbers are read without a check, others must not be taken for them

let failed = 0;
const same = (actual, expected, what) => {
  if (Object.is(actual, expected)) return;
  failed++;
  console.log(`${what}: ${String(actual)}, expected ${String(expected)}`);
};

// read before the first write
same(typeof early, 'undefined', 'var before its statement');
same(readEarly(), 'undefined undefined', 'a hoisted function before the statement');
var early = 5;
function readEarly() { return `${typeof early} ${early}`; }
same(readEarly(), 'number 5', 'and after it');

const readLater = () => `${typeof later} ${later}`;
same(readLater(), 'undefined undefined', 'an arrow function before the statement');
var later = 6;
same(readLater(), 'number 6', 'and after it');

var own = own + 1;
same(own, NaN, 'in its own initializer');

var fromCall = callFirst();
function callFirst() { return fromCall === undefined ? 1 : 2; }
same(fromCall, 1, 'a function called by the initializer');

// without an initializer
let unset;
const setIt = () => { unset = 3; };
const readUnset = () => unset;
same(readUnset(), undefined, 'let without an initializer');
setIt();
same(readUnset(), 3, 'set by a function');

var maybe;
if (failed > 100) maybe = 1;
const readMaybe = () => maybe;
same(readMaybe(), undefined, 'set in a branch not taken');
same(maybe, undefined, 'and read at the top');

// written by functions
let count = 0;
const inc = () => { count = count + 1; };
const step = by => (count += by);
inc(); inc();
same(step(3), 5, 'value of +=');
same(count++, 5, 'value of ++');
same(--count, 5, 'value of --');
const later2 = () => count++ + ++count;
same(later2(), 12, '++ in a function');
same(count, 7, 'after them');
step('x');
same(count, '7x', 'text added by a parameter');

let copied = 0;
const copyTo = value => { copied = value; };
copyTo('text');
same(copied, 'text', 'a parameter can be anything');

let chained = 1, link = 2;
const chain = () => { chained = link; link = chained + 1; };
chain(); chain();
same(chained + link, 7, 'two that depend on each other');

let tainted = 1, source = 2;
const taint = () => { tainted = source; source = 'later'; };
taint();
same(tainted, 2, 'before the other one changes');
taint();
same(tainted, 'later', 'and after');
same(tainted + 1, 'later1', 'added to');

// in functions
const counter = () => {
  let n = 0;
  const readEarly = () => m;
  same(readEarly(), undefined, 'var of a function before its statement');
  var m = 10;
  return { up: () => ++n, down: () => n--, add: x => (n += x), m: () => m + n, readEarly };
};
const a = counter(), b = counter();
same(a.up(), 1, 'closure ++');
same(a.up(), 2, 'closure ++ again');
same(a.down(), 2, 'closure --');
same(a.m(), 11, 'closure sum');
same(b.up(), 1, 'its own variable');
same(a.readEarly(), 10, 'after its statement');
same(a.add('!'), '1!', 'closure += text');
same(a.m(), '101!', 'closure sum with text');

const hoistedInside = () => {
  same(get(), undefined, 'hoisted in a function, before');
  var x = 4;
  function get() { return x; }
  same(get(), 4, 'hoisted in a function, after');
  return get;
};
same(hoistedInside()(), 4, 'hoisted in a function, returned');

const loops = [];
for (let i = 0; i < 3; i++) {
  let fresh;
  loops.push(() => fresh, () => i);
  if (i === 1) fresh = i;
}
same(loops.map(f => String(f())).join(), 'undefined,0,1,1,undefined,2', 'a new variable in every round');

const boxed = [];
for (let i = 0; i < 3; i++) {
  let total = i;
  boxed.push(() => total++);
  total += 10;
  same(total, i + 10, 'written after a function took it');
}
same(boxed.map(f => f() + f()).join(), '21,23,25', 'and changed by the function');

const cases = v => {
  let got;
  switch (v) {
    case 0: got = 1; break;
    case 1: return () => got;
    case 2: got = 2;
    default: return () => got;
  }
  return () => got;
};
same([ 0, 1, 2, 3 ].map(v => String(cases(v)())).join(), '1,undefined,2,undefined', 'written in some cases');

const caught = fail => {
  let at;
  try {
    if (fail) throw new Error('no');
    at = 1;
  } catch {
    return () => at;
  }
  return () => at;
};
same(String([ caught(true)(), caught(false)() ]), ',1', 'written in a try block');

const either = c => {
  let v;
  if (c) v = 1; else v = 2;
  return () => v;
};
same(either(true)() + either(false)(), 3, 'written in both branches');

// fields of a class are written later
const fields = () => {
  let set;
  class Late { x = (set = 1); }
  const read = () => set;
  same(read(), undefined, 'written by a field, before');
  new Late();
  return read();
};
same(fields(), 1, 'written by a field, after');

// declared again, or a function first
same(typeof again, 'function', 'the function before the var');
var again = 1;
function again() {}
same(again, 1, 'and the number after it');
var twice = 1;
const readTwice = () => twice;
same(readTwice(), 1, 'first value');
var twice = 'two';
same(readTwice(), 'two', 'second value');

function changing() {}
const readChanging = () => changing;
same(typeof readChanging(), 'function', 'a function before it is replaced');
changing = 1;
same(readChanging(), 1, 'and after');

// logical assignments
let maybeZero = 0;
const logical = () => { maybeZero ||= 5; maybeZero &&= maybeZero + 1; maybeZero ??= 100; return maybeZero; };
same(logical(), 6, '||=, &&= and ??=');
let none = null;
const fill = () => (none ??= 1);
same(fill(), 1, '??= of null');
same(none + 1, 2, 'and then a number');

// other writes
let fromPattern = 0;
[ fromPattern ] = [ 'p' ];
same(fromPattern, 'p', 'array pattern');
let fromObject = 0;
({ fromObject } = { fromObject: 'o' });
same(fromObject, 'o', 'object pattern');
let fromLoop = 0;
for (fromLoop of [ 'l' ]);
same(fromLoop, 'l', 'for of');
let fromKeys = 0;
for (fromKeys in { k: 1 });
same(fromKeys, 'k', 'for in');
let big = 0;
const makeBig = () => { big = 2n; };
makeBig();
same(big * big, 4n, 'a BigInt');
let bigStep = 1n;
const stepBig = () => { bigStep++; return bigStep; };
same(stepBig(), 2n, '++ of a BigInt');

// reads that depend on the type
let plain = 1.5;
const readPlain = () => [ typeof plain, String(plain), plain === 1.5, plain == '1.5', !plain, plain > 1, `${plain}`, plain + 'x', [ plain ].includes(1.5), JSON.stringify({ plain }) ].join();
plain = plain + 1;
plain -= 1;
same(readPlain(), 'number,1.5,true,true,false,true,1.5,1.5x,true,{"plain":1.5}', 'uses of a number');
let nan = 0;
const makeNaN = () => { nan = nan / nan; };
makeNaN();
same(nan, NaN, 'NaN');
same(typeof nan, 'number', 'type of NaN');
let negative = 0;
const negate = () => { negative = -negative; };
negate();
same(negative, -0, '-0');

const generator = function* () {
  let n = 0;
  const read = () => n;
  while (n < 3) { yield read(); n++; }
  yield read;
};
const steps = [ ...generator() ];
same(steps.slice(0, 3).join(), '0,1,2', 'a generator\'s variable');
same(steps[3](), 3, 'and its last value');

let slow = 0;
const waits = async () => {
  slow += 1;
  await null;
  slow = slow * 10;
  return slow;
};
waits().then(x => {
  same(x, 10, 'after await');
  same(slow, 10, 'and outside');
  if (failed) throw new Error(`${failed} failed`);
});
same(slow, 1, 'before the rest runs');
if (failed) throw new Error(`${failed} failed`);
