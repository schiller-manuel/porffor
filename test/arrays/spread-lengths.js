// lists made from others of every length, around those one block has room for, and what is added to them later
const some = JSON.parse('[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]');
const most = some.length * 4;
let bad = 0;
const is = (name, got, want) => { if (got !== want) { bad++; console.log(`${name}: ${got}, not ${want}`); } };
const junk = [];
const waste = i => { junk[i & 7] = { i, text: 'x' + i, list: [ i, i + 1 ] }; };
const show = x => x === undefined ? 'u' : x === null ? 'n' : typeof x === 'object' ? 'o' + x.i : String(x);
const text = list => { let r = list.length + ':'; for (let i = 0; i < list.length; i++) r += (i in list ? show(list[i]) : 'gap') + ','; return r; };
// what it has to be
const sum = (...parts) => text(parts.flat());

const make = {
  ints: i => i * 3,
  halves: i => i / 2,
  texts: i => 't' + i,
  objects: i => ({ i }),
  mixed: i => [ i, 't' + i, undefined, null, { i } ][i % 5],
  truths: i => i % 2 === 0,
};
const list = (n, f) => { const r = []; for (let i = 0; i < n; i++) { r.push(f(i)); waste(i); } return r; };

const copy = a => [ ...a ];
const then = (a, x) => [ ...a, x ];
const before = (a, x) => [ x, ...a ];
const around = (a, x) => [ x, x, ...a, x ];
const both = (a, b) => [ ...a, ...b ];
const three = (a, b, x) => [ ...a, x, ...b, x, ...a ];
const from = a => Array.from(a);
const filled = a => { const r = [ ...a ]; for (let i = 0; i < 20; i++) { r.push(r[i]); waste(i); } return r; };
const cut = a => { const r = [ ...a, ...a ]; r.length = a.length; r.push(...a); return r; };
const own = a => { const r = [ ...a ]; r.push(...r); r.push(...r); return r; };
const holder = { a: [], b: [] };
const held = (a, b) => { holder.a = a; holder.b = b; return [ ...holder.a, ...holder.b ]; };
const gone = a => { const r = [ ...a ]; while (r.length > 2) r.pop(); return [ ...r, ...r ]; };
const far = a => { const r = [ ...a ]; r[a.length + 3] = a[0]; return r; };

function check(name, n, a, b) {
  const x = a[0], at = `${name} ${n} `, twice = a.concat(a);
  is(at + 'copy', text(copy(a)), sum(a));
  is(at + 'then', text(then(a, b[0])), sum(a, [ b[0] ]));
  is(at + 'before', text(before(a, b[0])), sum([ b[0] ], a));
  is(at + 'around', text(around(a, b[0])), sum([ b[0], b[0] ], a, [ b[0] ]));
  is(at + 'both', text(both(a, b)), sum(a, b));
  is(at + 'both, the other way', text(both(b, a)), sum(b, a));
  is(at + 'three', text(three(a, b, b[0])), sum(a, [ b[0] ], b, [ b[0] ], a));
  is(at + 'from', text(from(a)), sum(a));
  is(at + 'cut', text(cut(a)), sum(twice));
  is(at + 'own', text(own(a)), sum(twice, twice));
  is(at + 'held', text(held(a, b)), sum(a, b));
  is(at + 'gone', text(gone(a)), sum(a.slice(0, 2), a.slice(0, 2)));
  if (n) {
    let all = a;
    while (all.length < n + 20) all = all.concat(a);
    is(at + 'filled', text(filled(a)), sum(all.slice(0, n + 20)));
    const r = far(a);
    is(at + 'far', `${r.length} ${Object.keys(r).length} ${n in r} ${show(r[n + 3])}`, `${n + 4} ${n + 1} false ${show(x)}`);
  }
}
for (let n = 0; n <= most; n++) {
  check('ints', n, list(n, make.ints), list(3, make.ints));
  check('halves', n, list(n, make.halves), list(3, make.halves));
  check('ints and halves', n, list(n, make.ints), list(3, make.halves));
  check('texts', n, list(n, make.texts), list(3, make.texts));
  check('objects', n, list(n, make.objects), list(3, make.objects));
  check('mixed', n, list(n, make.mixed), list(3, make.mixed));
  check('truths', n, list(n, make.truths), list(3, make.truths));
  check('objects and texts', n, list(n, make.objects), list(3, make.texts));
}

// others than lists, and those nobody can count
function* counted(n) { for (let i = 0; i < n; i++) { waste(i); yield i; } }
function* objects(n) { for (let i = 0; i < n; i++) { waste(i); yield { i }; } }
class Range {
  constructor(to) { this.to = to; }
  [Symbol.iterator]() { let at = 0; const { to } = this; return { next: () => at < to ? { done: false, value: 'r' + at++ } : { done: true, value: undefined } }; }
}
function args() { return [ ...arguments, 'end' ]; }
const rest = (...all) => [ 'start', ...all ];
for (let n = 0; n <= most; n++) {
  const all = list(n, i => i), names = list(n, i => 'r' + i), things = list(n, i => ({ i }));
  const set = new Set(all), map = new Map(all.map(i => [ i, 'r' + i ])), letters = 'abcdefghij'.repeat(4).slice(0, n), bytes = Uint8Array.from(all), nine = [ 9 ];
  const check = (name, got, ...want) => is(`${name} ${n}`, text(got), sum(...want));
  check('generator', [ ...counted(n) ], all);
  check('generator, more', [ -1, ...counted(n), -2 ], [ -1 ], all, [ -2 ]);
  check('generators', [ ...counted(n), ...counted(3) ], all, [ 0, 1, 2 ]);
  check('generator of objects', [ ...objects(n) ], things);
  check('generator of objects, a list', [ ...things, ...objects(n) ], things, things);
  check('generator from', Array.from(counted(n)), all);
  check('range', [ ...new Range(n) ], names);
  check('range, more', [ 'a', ...new Range(n), 'b', ...new Range(2) ], [ 'a' ], names, [ 'b', 'r0', 'r1' ]);
  check('range from', Array.from(new Range(n)), names);
  check('set', [ ...set ], all);
  check('set, more', [ ...nine, ...set, ...set ], nine, all, all);
  check('set from', Array.from(set), all);
  check('keys', [ ...map.keys() ], all);
  check('values', [ ...map.values(), 'z' ], names, [ 'z' ]);
  check('entries', [ ...map ].map(([ k, v ]) => k + v), all.map(i => i + 'r' + i));
  check('indexes', [ ...names.keys() ], all);
  check('text', [ ...letters ], letters.split(''));
  check('wide text', [ ...letters, ...'\u{1F600}'.repeat(n) ], letters.split(''), all.map(() => '\u{1F600}'));
  check('bytes', [ ...bytes, .5 ], all, [ .5 ]);
  check('arguments', args(...all), all, [ 'end' ]);
  check('rest', rest(...names), [ 'start' ], names);
  check('gaps', [ ...new Array(n), 1 ], all.map(() => undefined), [ 1 ]);
}

// one whose own elements change while another is read
const grown = [ 1, 2 ];
const more = { get list() { grown.push(3); return grown; } };
is('read later', text([ ...grown, ...more.list, ...more.list ]), sum([ 1, 2 ], [ 1, 2, 3 ], [ 1, 2, 3, 3 ]));
const emptied = [ 1, 2, 3, 4, 5, 6, 7, 8, 9 ];
is('emptied', text([ ...emptied, ...(emptied.length = 1, emptied) ]), sum([ 1, 2, 3, 4, 5, 6, 7, 8, 9 ], [ 1 ]));
// with something of its own
const named = [ ...some ];
named.name = 'n';
is('named', text([ ...named, ...named ]) + named.name, sum(some, some) + 'n');

if (bad) throw new Error(bad + ' wrong');
console.log('ok');
