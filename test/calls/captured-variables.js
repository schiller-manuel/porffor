// variables that functions inside read, but only their own function changes: each reader sees what they hold when it runs
const check = (got, want, what) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};
const some = process.argv.length > 90 ? 0 : 1;

function choose(cached, plain) {
  let r;
  if (cached) r = cached; else if (plain) r = { plain: some }; else { r = {}; [ 1, 2 ].forEach(x => { r['k' + x] = x; }); r.end = some; }
  return r;
}
const cached = { c: 1 };
check([ choose(cached), choose(null, true), choose(null, false), cached ], [ { c: 1 }, { plain: 1 }, { k1: 1, k2: 2, end: 1 }, { c: 1 } ], 'one of three objects');

function counts(n) {
  let sum = 0, last;
  const seen = [], get = () => sum + ':' + last;
  for (let i = 0; i < n; i++) { sum += i; last = i; if (i % 3 === 0) seen.push(get()); }
  sum = -sum;
  return [ get(), sum, last, seen.join() ];
}
check(counts(8 + some), [ '-36:8', -36, 8, '0:0,6:3,21:6' ], 'written in a loop');

function loops() {
  const fs = [];
  for (let i = 0; i < 5; i++) { fs.push(() => i); if (i === some) i++; }
  let k = 9;
  for (const x of [ 1, 2, 3 ]) { let y = x * 2; fs.push(() => y + k); y++; k--; }
  while (k > 3) { let z = k; fs.push(() => z); k--; z += 100; }
  return fs.map(f => f()).join();
}
check(loops(), '0,2,3,4,6,8,10,106,105,104', 'one for each round');

function params(a, b = () => a, c) {
  const before = b();
  a = a + 1;
  if (c) a = 'c' + a;
  const inner = () => a;
  a += '!';
  return [ before, b(), inner(), a ];
}
check([ params(some), params(2, undefined, 1), params(3, () => 'own') ], [ [ 1, '2!', '2!', '2!' ], [ 2, 'c3!', 'c3!', 'c3!' ], [ 'own', 'own', '4!', '4!' ] ], 'parameters');

const ends = [];
function tries(f) {
  let step = 0;
  const at = () => step;
  try { step = 1; f(at); step = 2; f(at); step = 3; } catch (e) { return [ e.message, step, at() ]; } finally { step += 10; ends.push(at()); }
  return [ step, at() ];
}
check([ tries(() => {}), tries(at => { if (at() === 2) throw Error('two'); }), tries(() => { throw Error('one'); }), ends ], [ [ 13, 13 ], [ 'two', 2, 2 ], [ 'one', 1, 1 ], [ 13, 12, 11 ] ], 'written in a try');

function cases(x) {
  let r = 'none', log = () => r;
  switch (x) { case 1: r = 'one'; case 2: r += '-two'; break; case 3: { let r = 5; ends.push((() => r)()); r++; } default: r = log() + '+'; }
  return r + log();
}
check([ 1, 2, 3, 4 ].map(cases), [ 'one-twoone-two', 'none-twonone-two', 'none+none+', 'none+none+' ], 'written in a switch');

function again(n) { let v = n, get = () => v; if (n) { const r = again(n - 1); v = v + r; } return get() + v; }
check(again(4 + some), 114, 'a function that calls itself');

function labels() { let n = 0; const get = () => n; outer: for (;;) { for (;;) { n += some; if (n > 5) break outer; if (n % 2) continue outer; } } return [ n, get() ]; }
check(labels(), [ 6, 6 ], 'left with labels');

function patterns([ a, b ], { c, ...d }) { const all = () => [ a, b, c, d ]; [ a, b ] = [ b, a ]; ({ c = 7 } = d); d = some; return [ a, b, c, d, all() ]; }
check(patterns([ 1, 2 ], { c: 3, e: 4 }), [ 2, 1, 7, 1, [ 2, 1, 7, 1 ] ], 'written by patterns');

// what one holds goes on changing after the last write
function objects(first) {
  let o = first ? { x: 1 } : null;
  const has = () => o !== null, grow = () => { o.late = o.x; };
  if (!o) o = { x: 2, y: 3 };
  o.x++;
  grow();
  return [ has(), o, 'late' in o ];
}
check([ objects(true), objects(false) ], [ [ true, { x: 2, late: 2 }, true ], [ true, { x: 3, y: 3, late: 3 }, true ] ], 'an object changed by a function');
function self() { let me = null; const o = { get: () => me }; me = o; me.v = some; me = { was: me === o.get() }; return [ me, o.get() === me, o.v ]; }
check(self(), [ { was: true }, true, 1 ], 'an object that reads the variable holding it');

// a reader made before the first write, one that stays, one that is called while something else is computed
function early() {
  const seen = [], get = () => typeof v;
  seen.push(get());
  var v = some;
  seen.push(get(), v + (v = 'text', get()).length + v);
  return seen.join();
}
check(early(), 'undefined,number,7text', 'read before it is written');
let kept;
function keeps(n) { let v = n; kept ??= () => v; v = { n: v }; return v; }
check([ keeps(5), keeps(6), kept() ], [ { n: 5 }, { n: 6 }, { n: 5 } ], 'a reader that stays');
function* steps() { let v = 0; const get = () => v; while (v < 3) { v++; yield get(); } }
check([ ...steps() ], [ 1, 2, 3 ], 'a generator');
const waits = async () => { let v = 'a'; const get = () => v; v += await get(); v += await get(); return get(); };
waits().then(v => { check(v, 'aaaa', 'an async function'); console.log('fine'); });
