// Object.assign called through a variable that holds it
import assert from 'node:assert';

const assign = Object.assign;
var later = { calls: 0 };

function merge(a, b) {
  return assign({}, a, { x: 1 }, b);
}
for (let i = 0; i < 4; i++) {
  assert.deepEqual(merge({ a: i, x: 0 }, { b: 2 }), { a: i, x: 1, b: 2 });
  const target = { k: i };
  assert.equal(assign(target, { k: 5, l: i }), target);
  assert.deepEqual(target, { k: 5, l: i });
  assert.equal(assign(target), target);
}

// it copies from anything, and the target becomes an object
assert.deepEqual(assign({}, 'ab', null, undefined, 1, [ 7 ]), { 0: 7, 1: 'b' });
assert.equal(typeof assign(1, { a: 1 }), 'object');
assert.throws(() => assign(null, { a: 1 }), TypeError);
assert.throws(() => assign(undefined, {}), TypeError);

// setters of the target run, read-only properties throw
const log = [];
assign({ set v(x) { log.push(x); } }, { v: 3 }, { v: 4 });
assert.deepEqual(log, [ 3, 4 ]);
assert.throws(() => assign(Object.freeze({ a: 1 }), { a: 2 }), TypeError);

// before the variable is set, after the arguments ran
function early() {
  return hoisted({}, { a: later.calls++ });
}
assert.throws(early, TypeError);
assert.equal(later.calls, 1);
var hoisted = Object.assign;
assert.deepEqual(early(), { a: 1 });
assert.throws(() => {
  const go = () => inner({}, {});
  go();
  const inner = Object.assign;
});

// a variable that gets another value
let changed = Object.assign;
const change = () => changed({ a: 1 }, { b: 2 });
assert.deepEqual(change(), { a: 1, b: 2 });
changed = (a, b) => [ a, b ];
assert.deepEqual(change(), [ { a: 1 }, { b: 2 } ]);

// parameters and inner variables of the same name
const shadowed = assign => assign({ a: 1 }, { b: 2 });
assert.equal(shadowed((a, b) => a.a + b.b), 3);
{
  const assign = (a, b) => 'inner';
  assert.equal(assign({}, {}), 'inner');
}

// spread arguments, new and optional calls
assert.deepEqual(assign({}, ...[ { a: 1 }, { b: 2 } ]), { a: 1, b: 2 });
assert.throws(() => new assign({}, {}), TypeError);
assert.deepEqual(assign?.({}, { a: 1 }), { a: 1 });

// Object.assign itself is replaced: the variable keeps the old one
const old = Object.assign;
Object.assign = () => 'replaced';
assert.equal(Object.assign({}, {}), 'replaced');
assert.deepEqual(old({}, { a: 1 }), { a: 1 });
const replaced = Object.assign;
assert.equal(replaced({}, { a: 1 }), 'replaced');
Object.assign = old;
