// what equals something known
let failed = 0;
const check = (got, want, what) => { got = JSON.stringify(got) ?? String(got); want = JSON.stringify(want) ?? String(want); if (got !== want) { failed++; console.log(what, 'got', got, 'want', want); } };
const n = process.argv.length;
const bag = globalThis[n > 1 ? 'Object' : 'x'].create(null);
const any = k => bag[k];

// kept to itself, nothing unknown can be it
const EMPTY = { size: 0, name: 'none' };
const sizeOf = x => { if (x === EMPTY) return 'empty ' + x.size + x.name; return typeof x; };
check(sizeOf(EMPTY), 'empty 0none', 'itself');
check(sizeOf(JSON.parse('{"size":1}')), 'object', 'another');
check(sizeOf(any('nothing')), 'undefined', 'nothing');

// the flow goes on after the comparison
const counts = x => { let r = 0; if (x === EMPTY) r = x.size + 5; return [ r, x === undefined ? 'u' : x.name ]; };
check([ counts(EMPTY), counts(JSON.parse('{"name":"b"}')) ], [ [ 5, 'none' ], [ 0, 'b' ] ], 'after it');

// known to others only later
const late = { a: 1 };
const isLate = x => x === late ? x.a : -1;
check([ isLate(any('late')), isLate(JSON.parse('{"a":2}')) ], [ -1, -1 ], 'before');
bag.late = late;
check([ isLate(any('late')), isLate(any('early')) ], [ 1, -1 ], 'after');
any('late').a = 'text';
check(isLate(any('late')), 'text', 'changed by others');

// one of two
const A = { kind: 'a', n: 1 }, B = { kind: 'b', n: 2.5 };
const pick = n > 100 ? A : B;
const which = x => x === pick ? x.kind + x.n : 'neither';
check([ which(A), which(B), which(any('A')) ], [ 'neither', 'b2.5', 'neither' ], 'one of two');
bag.A = A; bag.B = B;
check([ which(any('A')), which(any('B')) ], [ 'neither', 'b2.5' ], 'one of two others know');

// functions
const own = () => 'own', other = () => 'other';
bag.own = own;
const run = f => f === own ? f() : f === other ? f() + '!' : 'no';
check([ run(own), run(other), run(any('own')), run(any('x')) ], [ 'own', 'other!', 'own', 'no' ], 'functions');

// methods of the language found under a name only known at runtime
const lists = [ [ 3, 1, 2 ], JSON.parse('[4,5,6]') ];
const calls = (l, key, f) => {
  const m = l[key];
  if (m === Array.prototype.filter) return [ 'filter', m.call(l, f) ];
  if (m && m === Array.prototype[key]) return [ 'same', m.call(l, f) ];
  return [ 'none', typeof m ];
};
for (const key of [ 'filter', 'map', 'find', 'some', 'x' ]) for (const l of lists) {
  const m = Array.prototype[key];
  check(calls(l, key, x => x > 1), key === 'filter' ? [ 'filter', l.filter(x => x > 1) ] : m ? [ 'same', m.call(l, x => x > 1) ] : [ 'none', 'undefined' ], key);
}
const named = { __proto__: { filter: own, map: Array.prototype.map } };
check([ calls(named, 'filter'), calls({ __proto__: named, length: 1, 0: 2 }, 'map', x => x + 1), calls(named, 'hasOwnProperty') ], [ [ 'none', 'function' ], [ 'same', [ 3 ] ], [ 'same', false ] ], 'of others');
const o = { list: [ 1, 2 ], keys: Object.prototype.hasOwnProperty };
for (const k of [ 'list', 'keys', 'toString', 'valueOf' ]) {
  const v = o[k];
  check(v === Object.prototype.hasOwnProperty ? v.call(o, k) : v === Object.prototype[k] ? v.call(1) : v, [ [ 1, 2 ], true, '[object Number]', 1 ][[ 'list', 'keys', 'toString', 'valueOf' ].indexOf(k)], 'of an object ' + k);
}

// texts, numbers and symbols go on as they are
const s = Symbol('s');
bag.s = s; bag.text = 'text'; bag.num = 0; bag.nan = NaN;
const is = (x, y) => x === y ? typeof x + String(x) : 'no';
check([ is(any('s'), s), is(any('text'), 'te' + 'xt'), is(any('num'), -0), is(any('nan'), NaN), is(any('s'), any('text')) ], [ 'symbolSymbol(s)', 'texttext', 'number0', 'no', 'no' ].map((x, k) => k === 1 ? 'stringtext' : x), 'plain values');

// not equal
const not = x => { if (x !== EMPTY) return 'not'; return x.name; };
check([ not(EMPTY), not(any('own')), not(1) ], [ 'none', 'not', 'not' ], 'not equal');
switch (any('late')) { case EMPTY: check(1, 2, 'switch'); break; case late: check(late.a, 'text', 'switch'); break; default: check(1, 3, 'switch'); }
if (failed) throw new Error(failed + ' failed');
console.log('fine');
