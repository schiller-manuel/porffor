// whole numbers added up in fields, private fields, captured variables, parameters and results: past 32 bits and past 2 ** 53,
// not there yet, minus zero, also where something needs them as integers
let failed = 0;
const check = (what, got, expected) => {
  if (Object.is(got, expected)) return;
  failed++;
  console.log(`${what}: ${String(got)} instead of ${String(expected)}`);
};
// not known before the program runs
const one = process.argv.length > 99 ? 2 : 1, big = one * 2147483647, huge = one * 9007199254740991;

class Sum {
  #hidden = 0;
  open = 0;
  last;
  constructor(start) { this.start = start; }
  add(n) { this.#hidden += n; this.open += n; this.last = n; return this; }
  get hidden() { return this.#hidden; }
  over(other) { return this.#hidden > other.#hidden; }
}
const sums = n => {
  const s = new Sum(n), other = new Sum(0);
  for (let i = 0; i < 5; i++) s.add(n);
  other.add(1);
  return [ s.hidden, s.open, s.last, other.last, s.over(other), other.over(s), s.start === s.last, new Sum(1).last, s.add(-1).open - s.start ].join(' ');
};
check('small', sums(one), '5 5 1 1 true false true  3');
check('past 32 bits', sums(big), '10737418235 10737418235 2147483647 1 true false true  8589934587');
check('past 2 ** 53', sums(huge), '45035996273704950 45035996273704950 9007199254740991 1 true false true  36028797018963960');
check('below zero', sums(-big), '-10737418235 -10737418235 -2147483647 1 false true true  -8589934589');

function Point(x, y) { this.x = x; this.y = y; }
Point.prototype.add = function (p) { return new Point(this.x + p.x, this.y + p.y); };
Point.prototype.dot = function (p) { return this.x * p.x + this.y * p.y; };
const walk = (rounds, step) => {
  let p = new Point(0, 0), total = 0;
  for (let i = 0; i < rounds; i++) {
    p = p.add(step);
    total += p.dot(step);
  }
  return `${p.x} ${p.y} ${total}`;
};
check('a walk', walk(10 * one, new Point(one, -2)), '10 -20 275');
check('a long walk', walk(10 * one, new Point(big, -one)), '21474836470 -10 253642730777283130000');

const counter = start => {
  let n = start, calls = 0, before;
  return {
    next: by => { calls++; before = n; return n += by; },
    get n() { return n; }, get before() { return before; }, calls: () => calls
  };
};
const a = counter(big), b = counter(0);
check('not there yet', a.before, undefined);
check('added to a number there is not', a.before + one, NaN);
for (let i = 0; i < 4; i++) b.next(a.next(big));
check('captured', `${a.n} ${a.before} ${a.calls()} ${b.n} ${b.before} ${b.calls()}`, '10737418235 8589934588 4 30064771058 19327352823 4');

const add = (sum, n) => sum + n, sumTo = (n, sum) => n <= 0 ? sum : sumTo(n - 1, sum + n * big), fib = n => n < 2 ? n * big : fib(n - 1) + fib(n - 2);
let kept = one;
for (let i = 0; i < 6; i++) kept = add(kept, add(big, i));
check('parameters and results', kept, 12884901898);
check('calls itself', `${sumTo(8 * one, 0)} ${fib(12 * one)}`, '77309411292 309237645168');

// integers all the same
const list = [ 'a', 'b', 'c', 'd' ];
class Reader {
  at = 0;
  constructor(step) { this.step = step; }
  read() { return list[this.at += this.step]; }
  bits() { return this.at >>> 1 | this.at & 1; }
}
const reader = new Reader(one);
check('an index', `${reader.read()} ${reader.read()} ${reader.bits()} ${reader.read()} ${reader.read()} ${reader.at}`, 'b c 1 d undefined 4');
reader.step = big;
check('an index too large', `${reader.read()} ${reader.read()} ${reader.at} ${reader.bits()}`, 'undefined undefined 4294967298 1');
const down = (n, out = '') => { while (--n >= 0) out += n; return out; };
check('a counter', down(5 * one) + down(-big), '43210');

// zeros
class Zero {
  constructor(n) { this.n = n; }
  times(by) { this.n *= by; return this; }
}
check('minus zero', new Zero(0).times(-one).n, -0);
check('and back', new Zero(0).times(-one).times(-one).n, 0);
check('divided by', 1 / new Zero(0).times(-one).n, -Infinity);
check('as a text', `${new Zero(0).times(-one).n}`, '0');
check('no fraction', new Zero(big).times(big).n, 4611686014132420609);

// copied, listed, shown
const state = { total: 0, seen: 0 };
for (let i = 0; i < 3; i++) {
  state.total += big;
  state.seen++;
}
const { seen, ...rest } = state;
check('copied', `${JSON.stringify({ ...state })} ${JSON.stringify(rest)} ${Object.values(state)} ${seen}`, '{"total":6442450941,"seen":3} {"total":6442450941} 6442450941,3 3');
check('sorted', [ new Point(big + big, 1), new Point(one, 2), new Point(-huge, 3) ].sort((a, b) => a.x - b.x).map(p => p.y).join(), '3,2,1');
check('looked up', new Map([ [ state.total, 'found' ] ]).get(one * 6442450941), 'found');
state.total = undefined;
check('taken away', `${state.total} ${state.total + one} ${state.total === undefined}`, 'undefined NaN true');

if (failed !== 0) throw new Error(`${failed} wrong`);
console.log('ok');
