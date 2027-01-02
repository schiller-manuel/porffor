// what a generator throws comes out where it goes on, which needn't be where it was made.
// everything thrown has fields of its own, nothing here is unknown to the compiler
const two = Math.random() < 2 ? 2 : 0;
let tests = 0;
const is = (name, got, want) => { tests++; if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`); };
const seen = [];

function* next() { yield 1; throw { text: 'next', code: two + 1 }; }
{
  const it = next();
  it.next();
  let e1 = '';
  try { it.next(); } catch (e) { e1 = e.text + e.code; }
  is('next()', e1, 'next3');
  is('it is over then', it.next().done, true);
}

function* loop() { yield 1; throw { text: 'loop', code: two + 2, a: 1 }; }
{
  const it = loop();
  let got = '';
  try { for (const x of it) seen.push(x); } catch (e) { got = e.text + e.code + e.a; }
  is('for of', got, 'loop41');
}

function* spread() { yield 1; throw { text: 'spread', code: two + 3, b: 's', c: 1 }; }
{
  const it = spread();
  let got = '';
  try { seen.push(...it); } catch (e) { got = e.text + e.code + e.b; }
  is('spread in a call', got, 'spread5s');
}

function* listed() { yield 1; throw { text: 'listed', d: 1, code: two + 4 }; }
{
  const it = listed();
  let got = '';
  try { seen.push([ 0, ...it ].length); } catch (e) { got = e.text + e.code + e.d; }
  is('spread in a list', got, 'listed61');
}

function* pattern() { yield 1; throw { text: 'pattern', f: 1, code: two + 5 }; }
{
  const it = pattern(), other = pattern();
  let got = '';
  try { const [ a, b ] = it; seen.push(a, b); } catch (e) { got = e.text + e.code + e.f; }
  is('pattern', got, 'pattern71');
  got = '';
  try { const [ a, ...b ] = other; seen.push(a, b.length); } catch (e) { got = e.text + e.code + e.f; }
  is('rest of a pattern', got, 'pattern71');
}

function* from() { yield 1; throw { g: 1, text: 'from', code: two + 6 }; }
{
  const it = from();
  let got = '';
  try { seen.push(Array.from(it).length); } catch (e) { got = e.text + e.code + e.g; }
  is('Array.from', got, 'from81');
}

function* inner() { yield 1; throw { h: 1, i: 2, text: 'inner', code: two + 7 }; }
function* outer() { yield 0; yield* inner(); }
{
  const it = outer();
  it.next(); it.next();
  let got = '';
  try { it.next(); } catch (e) { got = e.text + e.code + e.i; }
  is('yield*', got, 'inner92');
}

// caught by the generator that hands on
function* caught() { yield 1; throw { text: 'caught', j: 3, k: 1, code: two + 8 }; }
function* catching(it) { try { yield* it; } catch (e) { yield e.text.length + e.code + e.j; } }
{
  const it = catching(caught());
  it.next();
  is('caught around yield*', it.next().value, 19);
}

function* pairs() { yield [ 'a', 1 ]; throw { text: 'pairs', l: 1, m: 2, code: two + 9 }; }
{
  const one = pairs(), other = pairs();
  let got = '';
  try { seen.push(new Map(one).size); } catch (e) { got = e.text + e.code + e.m; }
  is('new Map', got, 'pairs112');
  got = '';
  try { seen.push(Object.keys(Object.fromEntries(other)).length); } catch (e) { got = e.text + e.code + e.m; }
  is('Object.fromEntries', got, 'pairs112');
}

function* keys() { yield 1; throw { text: 'keys', code: two + 10, n: 1, o: 2 }; }
{
  const it = keys();
  let got = '';
  try { seen.push(new Set(it).size); } catch (e) { got = e.text + e.code + e.o; }
  is('new Set', got, 'keys122');
}

function* numbers() { yield 1; throw { p: 1, q: 2, text: 'numbers', r: 3, code: two + 11 }; }
const count = (...all) => all.length;
{
  const one = numbers(), other = numbers();
  let got = '';
  try { seen.push(Math.max(...one)); } catch (e) { got = e.text + e.code + e.r; }
  is('arguments of Math.max', got, 'numbers133');
  got = '';
  try { seen.push(count(...other)); } catch (e) { got = e.text + e.code + e.r; }
  is('arguments of a function', got, 'numbers133');
}

// closing one runs its finally
function* closed() { try { yield 1; yield 2; } finally { if (two) throw { text: 'closed', s: 1, t: 2, u: 3, code: two + 12 }; } }
const first = it => { for (const x of it) if (x === 1) return x; return 0; };
{
  const one = closed(), other = closed(), third = closed();
  let got = '';
  try { for (const x of one) if (x === 1) break; } catch (e) { got = e.text + e.code + e.u; }
  is('break', got, 'closed143');
  got = '';
  try { first(other); } catch (e) { got = e.text + e.code + e.u; }
  is('return', got, 'closed143');
  got = '';
  try { const [ a ] = third; seen.push(a); } catch (e) { got = e.text + e.code + e.u; }
  is('pattern that ends early', got, 'closed143');
}

// several made elsewhere, told apart by what they are given
function* asked(at) { const x = yield 1; if (x) throw { text: 'asked', code: at + x, v: [] }; }
const all = [ asked(two), asked(two + 1) ];
for (const it of all) it.next();
{
  let sum = 0;
  for (const it of all) try { it.next(20); } catch (e) { sum += e.code + e.v.length; }
  is('generators in a list', sum, 45);
}

// through a finally, a second function and a callback
function* deep() { yield 1; throw { w: 1, text: 'deep', x: 's', code: two + 13 }; }
const goOn = it => { try { it.next(); } finally { seen.push(0); } };
{
  const it = deep();
  let got = '';
  try { [ 1, 2, 3 ].forEach(() => goOn(it)); } catch (e) { got = e.text + e.code + e.x; }
  is('through functions', got, 'deep15s');
}

// out of an async function into its promise
function* late() { yield 1; throw { text: 'late', z: 4, code: two + 14, a: 0 }; }
const waits = async it => { let n = 0; for (const x of it) n += x; return n; };
waits(late()).then(() => '', e => e.text + e.code + e.z).then(got => {
  is('async function', got, 'late164');
  if (tests !== 21) throw new Error(`${tests} tests`);
  console.log('ok');
});
