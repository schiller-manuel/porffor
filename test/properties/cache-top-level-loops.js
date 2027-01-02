// loops in top-level code: the accesses use caches like those in functions
const check = (got, want, what) => { if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want)); };

class Base {
  constructor(n) { this.n = n; }
  twice() { return this.n * 2; }
}
class Other extends Base {
  constructor(n) { super(n); this.extra = 1; }
}
const things = JSON.parse('[{"n":1},{"m":2,"n":3},5,"text",[7]]');
things.push(new Base(4), new Other(6), Object.create({ n: 10 }), n => n);

// own, inherited and missing keys on receivers of all kinds
let reads = '';
for (let round = 0; round < 3; round++) {
  for (const t of things) reads += t.n + ',';
}
check(reads, '1,3,undefined,undefined,undefined,4,6,10,undefined,'.repeat(3), 'reads');

// the prototype changes while the loop runs
const steps = [];
for (let i = 0; i < 9; i++) {
  if (i === 3) Object.prototype.late = 'data';
  if (i === 5) Object.defineProperty(Object.prototype, 'late', { get() { return 'getter ' + this.n; }, configurable: true });
  if (i === 7) delete Object.prototype.late;
  steps.push(String(things[0].late));
}
check(steps.join(), 'undefined,undefined,undefined,data,data,getter 1,getter 1,undefined,undefined', 'changed prototype');

// calls, with a method replaced half way
let calls = 0;
for (let i = 0; i < 6; i++) {
  if (i === 3) Base.prototype.twice = function () { return this.n * 100; };
  calls += things[5 + i % 2].twice();
}
check(calls, 8 + 12 + 8 + 600 + 400 + 600, 'calls');

// writes: own, added, through a setter, and read-only
let seen = 0;
const withSetter = Object.create({ set n(v) { seen += v; } });
const frozen = Object.freeze({ n: 1 });
const targets = [ things[0], things[1], withSetter, frozen, {}, new Other(2) ];
for (let round = 1; round <= 4; round++) {
  for (const t of targets) {
    try { t.n = round; } catch (e) { check(e instanceof TypeError, true, 'read-only'); }
  }
}
check(targets.map(t => t.n).join(), '4,4,,1,4,4', 'writes');
check(seen, 10, 'setter calls');
check(Object.keys(withSetter).length, 0, 'the setter adds nothing');

// compound assignments and updates, in all kinds of loops
let i = 0;
while (i < 4) { targets[i % 2].n += 2; i++; }
do { targets[0].n++; } while (--i > 0);
for (const k in { a: 1, b: 2 }) targets[1].n -= 1;
check(targets[0].n, 12, 'compound assignment and update');
check(targets[1].n, 6, 'compound assignment in for-in');

// optional chains and breaks out of nested loops
let found = '';
outer: for (const t of [ null, { a: null }, { a: { b: 1 } }, { a: { b: 2 } } ]) {
  for (let j = 0; j < 2; j++) {
    const b = t?.a?.b;
    if (b === undefined) continue outer;
    found += b;
    if (b === 2) break outer;
  }
}
check(found, '112', 'optional chains');
