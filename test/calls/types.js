// functions that only take or return numbers are compiled for plain doubles
const failed = [];
const show = x => typeof x === 'string' ? JSON.stringify(x) : typeof x === 'bigint' ? `${x}n` : Object.is(x, -0) ? '-0' : Array.isArray(x) ? `[${x.map(show).join()}]` : String(x);
const test = (name, want, fn) => {
  let got;
  try { got = show(fn()); } catch (e) { got = `throws ${e.name}`; }
  if (got !== want) failed.push(`${name}: got ${got}, want ${want}`);
};

// recursion
function fib(n) { return n < 2 ? n : fib(n - 1) + fib(n - 2); }
test('fib', '6765', () => fib(20));
function isEven(n) { return n === 0 ? 1 : isOdd(n - 1); }
function isOdd(n) { return n === 0 ? 0 : isEven(n - 1); }
test('mutual recursion', '[1,0]', () => [ isEven(10), isEven(7) ]);
function sumTo(n, total) { if (n === 0) return total; return sumTo(n - 1, total + n); }
test('handed on param', '5050', () => sumTo(100, 0));
function swap(a, b, n) { return n === 0 ? a : swap(b, a, n - 1); }
test('swapped params', '["b",1]', () => [ swap(1, 'b', 1), swap(1, 'b', 2) ]);
function late(n, x) { return n === 0 ? x : late(n - 1, n === 2 ? 'late' : x); }
test('string from inside', '["late",7]', () => [ late(3, 7), late(1, 7) ]);
function typed(n) { return n > 2 ? 'big' : typed(n + 1); }
test('recursion ending in a string', '"big"', () => typed(0));
function forever(n) { return n > 3 ? forever.stop : forever(n + 1); }
test('recursion ending in undefined', 'undefined', () => forever(0));

// arguments
function plus(a, b) { return a + b; }
test('missing argument', '[NaN,3]', () => [ plus(1), plus(1, 2) ]);
function plusOne(a) { return a + 1; }
test('extra argument', '3', () => plusOne(2, 'x'));
function kind(a) { return typeof a; }
test('never passed', '"undefined"', () => kind());
function kinds(a, b) { return typeof a + typeof b; }
test('types of params', '["numbernumber","numberundefined"]', () => [ kinds(1, 2), kinds(1) ]);
function fallback(a, b = 5) { return a + b; }
test('default value', '[6,"1x"]', () => [ fallback(1), fallback(1, 'x') ]);
function spread(a, b) { return a + b; }
test('spread call', '["12",3]', () => [ spread(...[ '1', 2 ]), spread(1, 2) ]);
function restOf(a, ...b) { return a + b.length; }
test('rest', '3', () => restOf(1, 2, 3));
function readsArguments(a) { return a + arguments[0] + arguments.length; }
test('arguments', '[3,"xx1"]', () => [ readsArguments(1), readsArguments('x') ]);
function pattern({ a }, [ b ]) { return a + b; }
test('patterns', '[3,"ab"]', () => [ pattern({ a: 1 }, [ 2 ]), pattern({ a: 'a' }, [ 'b' ]) ]);

// params written to
function toText(a) { a = a + '!'; return a; }
test('param becomes a string', '"1!"', () => toText(1));
function maybeText(a, b) { if (b) a = 'text'; return a; }
test('param sometimes becomes a string', '[1,"text"]', () => [ maybeText(1, 0), maybeText(1, 1) ]);
function bump(a) { a++; a += 2; a *= 2; return a; }
test('param stays a number', '8', () => bump(1));
function appended(a) { a += 'x'; return a; }
test('param appended to', '"1x"', () => appended(1));
function fromPattern(a) { [ a ] = [ 'p' ]; return a; }
test('param written by a pattern', '"p"', () => fromPattern(1));
function fromLoop(a) { for (a of [ 'l' ]); return a; }
test('param written by for of', '"l"', () => fromLoop(1));
function fromIn(a) { for (a in { k: 1 }); return a; }
test('param written by for in', '"k"', () => fromIn(1));
function writtenInside(a) { const f = () => { a = 'c'; }; f(); return a; }
test('param written by a closure', '"c"', () => writtenInside(1));
function inner(a) { const f = () => a + 1; return f(); }
test('param read by a closure', '3', () => inner(2));
function logical(a) { a ||= 'or'; return a; }
test('param with ||=', '["or",4]', () => [ logical(0), logical(4) ]);

// locals that depend on params and calls
function locals(a, b) { let x = a, y = b * 2; x += y; const z = x > 3 ? x : y; return z; }
test('locals from params', '[7,2]', () => [ locals(1, 3), locals(0, 1) ]);
function assignsOr(a) { let x = a; x ||= 5; return x; }
test('||= on a local', '[5,3,5]', () => [ assignsOr(0), assignsOr(3), assignsOr(NaN) ]);
function assignsAnd(a) { let x = a; x &&= 5; return x; }
test('&&= on a local', '[0,5,NaN,-0]', () => [ assignsAnd(0), assignsAnd(3), assignsAnd(NaN), assignsAnd(-0) ]);
function assignsNullish(a) { let x = a; x ??= 5; return x; }
test('??= on a local', '[0,3]', () => [ assignsNullish(0), assignsNullish(3) ]);
function orText(a) { let x = a; x ||= 'or'; return x; }
test('||= with a string', '["or",3]', () => [ orText(0), orText(3) ]);
function before(a) { const first = typeof x; var x = a; return [ first, x ]; }
test('read before it is set', '["undefined",1]', () => before(1));
function counter(n) { let c = 0; for (let i = 0; i < n; i++) c += plusOne(i); return c; }
test('sum of calls', '55', () => counter(10));

// ends without a value
function noValue(a) { if (a > 1) return 1; }
test('runs off its end', '[undefined,1]', () => [ noValue(1), noValue(2) ]);
function bare(a) { if (a > 1) return; return 1; }
test('bare return', '[1,undefined]', () => [ bare(1), bare(2) ]);
function whileTrue(a) { while (true) { if (a > 5) return a; a++; } }
test('endless loop', '6', () => whileTrue(1));
function whileBreak(a) { while (true) { if (a > 5) return a; if (a === 3) break; a++; } }
test('endless loop left by break', '[undefined,6]', () => [ whileBreak(1), whileBreak(4) ]);
function forEver(a) { for (;;) { for (;;) { break; } if (a++ > 3) return a; } }
test('inner break', '5', () => forEver(1));
function outerBreak(a) { out: for (;;) { for (;;) { if (a > 1) break out; return a; } } }
test('labeled break', '[1,undefined]', () => [ outerBreak(1), outerBreak(2) ]);
function outerContinue(a) { out: for (;;) { for (;;) { if (a++ < 3) continue out; return a; } } }
test('labeled continue', '4', () => outerContinue(1));
function labeledBlock(a) { x: { if (a) break x; return 1; } }
test('labeled block', '[1,undefined]', () => [ labeledBlock(0), labeledBlock(1) ]);
function doWhile(a) { do { if (a > 2) return a; a++; } while (a < 2); }
test('do while', '[undefined,3]', () => [ doWhile(0), doWhile(3) ]);
function doContinue(a) { do { if (a) continue; return 1; } while (false); }
test('do while left by continue', '[1,undefined]', () => [ doContinue(0), doContinue(1) ]);
function doEndless(a) { do { if (a > 2) return a; a++; } while (true); }
test('endless do while', '3', () => doEndless(0));
function switched(a) { switch (a) { case 1: return 10; case 2: return 20; default: return 30; } }
test('switch', '[10,20,30]', () => [ switched(1), switched(2), switched(3) ]);
function noDefault(a) { switch (a) { case 1: return 10; case 2: return 20; } }
test('switch without default', '[10,undefined]', () => [ noDefault(1), noDefault(3) ]);
function switchBreak(a) { switch (a) { case 1: break; default: return 30; } }
test('switch with break', '[undefined,30]', () => [ switchBreak(1), switchBreak(3) ]);
function fallsThrough(a) { switch (a) { default: a = 2; case 1: a++; case 2: return a; } }
test('switch falling through', '[2,2,3]', () => [ fallsThrough(1), fallsThrough(2), fallsThrough(7) ]);
function lastFalls(a) { switch (a) { case 1: return 1; default: a++; } }
test('switch running off', '[1,undefined]', () => [ lastFalls(1), lastFalls(2) ]);
function defaultFirst(a) { switch (a) { default: return 1; case 2: a++; } }
test('switch with default first', '[1,undefined]', () => [ defaultFirst(1), defaultFirst(2) ]);
function throwsElse(a) { if (a) return 1; else throw new RangeError(); }
test('throw', '1', () => throwsElse(1));
test('throw taken', 'throws RangeError', () => throwsElse(0));
function tried(a) { try { if (a) throw 1; return 1; } catch { return 2; } }
test('try', '[1,2]', () => [ tried(0), tried(1) ]);
function triedOff(a) { try { if (a) throw 1; return 1; } catch {} }
test('catch running off', '[1,undefined]', () => [ triedOff(0), triedOff(1) ]);
function finallyReturns(a) { try { return a; } finally { if (a > 1) return 'f'; } }
test('finally returns', '[1,"f"]', () => [ finallyReturns(1), finallyReturns(2) ]);
function finallyBreaks(a) { x: try { return a; } finally { if (a > 1) break x; } }
test('finally breaks', '[1,undefined]', () => [ finallyBreaks(1), finallyBreaks(2) ]);
function finallyRuns(a) { let x = 0; try { return a + x; } finally { x = 5; } }
test('finally runs', '1', () => finallyRuns(1));

// how it is called
function Ctor(a) { this.a = a; return 5; }
test('constructed', '[2,5]', () => [ new Ctor(2).a, Ctor.call({}, 1) ]);
function Both(a) { if (new.target) return 1; return a; }
test('new.target', '["object",3]', () => [ typeof new Both(2), Both(3) ]);
function asValue(a) { return a + 1; }
test('as a value', '[2,[2,3],"x1"]', () => [ asValue(1), [ 1, 2 ].map(asValue), [ 'x' ].map(asValue)[0] ]);
function asResult(a) { return a * 2; }
test('result of a value', '[2,[2,4],6]', () => [ asResult(1), [ 1, 2 ].map(x => asResult(x)), asResult.call(null, 3) ]);
function tag(a) { return a.length; }
test('tag', '[2,1]', () => [ tag`a${1}b`, tag([ 1 ]) ]);
function optional(a) { return typeof a; }
test('optional call', '["string","number"]', () => [ optional?.('a'), optional(1) ]);
async function later(a) { return a + 1; }
test('async', 'true', () => later(1) instanceof Promise);
function* yields(a) { yield a; return a; }
test('generator', '"object"', () => typeof yields(1));
test('generator values', '[1]', () => [ ...yields(1) ]);
function shadowed(a) { return a + 1; }
test('param named like a function', '["f","number"]', () => {
  const f = shadowed => shadowed();
  const g = shadowed => typeof shadowed;
  return [ f(() => 'f'), g(shadowed(1)) ];
});
function replacedLater(a) { return a; }
test('assigned function', '[1,"new"]', () => {
  const first = replacedLater(1);
  replacedLater = () => 'new';
  return [ first, replacedLater(1) ];
});

// inside a function
test('nested recursion', '[3628800,6]', () => {
  const step = 1;
  function fact(n) { return n < 2 ? 1 : n * fact(n - step); }
  return [ fact(10), fact(3) ];
});
test('nested recursion with writes', '[6,4]', () => {
  let calls = 0;
  function down(n) { calls++; return n === 0 ? 0 : n + down(n - 1); }
  const r = down(3);
  return [ r, calls ];
});
test('one closure per iteration', '[0,1,2]', () => {
  const out = [];
  for (let i = 0; i < 3; i++) {
    function get() { return i; }
    out.push(get());
  }
  return out;
});
test('own value and own call', '[true,3]', () => {
  function self(n) { return n === 0 ? self : self(n - 1); }
  function count(n) { return n === 0 ? 0 : 1 + count(n - 1); }
  return [ self(2) === self, count(3) ];
});
test('called before it is declared', '4', () => {
  const r = hoisted(3);
  function hoisted(n) { return n + 1; }
  return r;
});
test('const functions', '[3,"ab",6]', () => {
  const add = (a, b) => a + b;
  const triple = a => { return a * 3; };
  return [ add(1, 2), add('a', 'b'), triple(2) ];
});
const half = x => x / 2;
const text = x => typeof x;
const down = n => n === 0 ? 0 : 1 + down(n - 1);
const own = function me(n) { return n === 0 ? 0 : 1 + me(n - 1); };
const ownText = function me(x, n) { return n === 0 ? x : me('own', n - 1); };
const ownValue = function me(x) { return x === 0 ? me : 1; };
var varBound = function (x) { return x + 1; };
let letBound = x => x + 1;
test('top level const functions', '[2,"number",3,3,"own",1,2,2]', () => [ half(4), text(1), down(3), own(3), ownText(1, 1), ownValue(1), varBound(1), letBound(1) ]);
const passed = x => x + 1;
test('const function as a value', '[2,"a1"]', () => [ passed(1), [ 'a' ].map(passed)[0] ]);
const mixed = x => x + 1;
test('const function with other types', '[2,"a1"]', () => [ mixed(1), mixed('a') ]);
const fewer = (a, b) => b;
test('const function with a missing argument', '[undefined,2]', () => [ fewer(1), fewer(1, 2) ]);
test('captured const functions', '[3,"s1",10]', () => {
  const base = 1;
  const add = x => x + base;
  const addText = x => x + base;
  const sum = n => n === 0 ? 0 : n + sum(n - 1);
  return [ [ 2 ].map(x => add(x))[0], [ 's' ].map(x => addText(x))[0], sum(4) ];
});
test('const functions in a loop', '[1,2,3]', () => {
  const out = [];
  for (let i = 0; i < 3; i++) {
    const next = x => x + i;
    out.push(next(1));
  }
  return out;
});
test('let function in a loop, replaced', '[1,"r",1,"r"]', () => {
  const out = [];
  for (let i = 0; i < 2; i++) {
    let f = x => x;
    const call = () => f(1);
    out.push(call());
    f = () => 'r';
    out.push(call());
  }
  return out;
});
test('var function read too early', 'throws TypeError', () => {
  const r = early(1);
  var early = a => a + 1;
  return r;
});
test('const function read too early', '"threw"', () => {
  const f = () => g(1);
  let r;
  try { r = f(); } catch { r = 'threw'; }
  const g = a => a + 1;
  return r;
});
test('let function replaced', '[2,"s"]', () => {
  let f = a => a + 1;
  const r = f(1);
  f = () => 's';
  return [ r, f(1) ];
});
test('function expression calling itself', '120', () => (function fact(n) { return n < 2 ? 1 : n * fact(n - 1); })(5));

// numbers of all kinds
function same(a) { return a; }
test('special numbers', '[-0,NaN,Infinity,1.5,-1]', () => [ same(-0), same(NaN), same(Infinity), same(1.5), same(-1) ]);
function negated(a) { return -a; }
test('negated', '[-0,-1]', () => [ negated(0), negated(1) ]);
function bits(a) { return a | 0; }
test('int32', '[-2147483648,1,0]', () => [ bits(2147483648), bits(1.9), bits(NaN) ]);
function unsigned(a) { return a >>> 0; }
test('uint32', '[4294967295,1]', () => [ unsigned(-1), unsigned(1) ]);
function halves(a) { return Math.floor(a / 2); }
test('builtin result', '[3,-1]', () => [ halves(7), halves(-1) ]);
function hypot(a, b) { return Math.sqrt(a * a + b * b); }
test('square root', '5', () => hypot(3, 4));
function parsed(a) { return parseInt(a, 10) + 1; }
test('parsed', '[13,NaN]', () => [ parsed('12px'), parsed('x') ]);
function big(a) { return a * a; }
test('bigint', '[9n,9]', () => [ big(3n), big(3) ]);
function bigLiteral() { return 5n; }
test('bigint result', '5n', () => bigLiteral());
function bool(a) { return a > 1; }
test('boolean result', '[true,false]', () => [ bool(2), bool(1) ]);
function either(a) { return a > 1 || 0; }
test('boolean or number', '[true,0]', () => [ either(2), either(1) ]);
function objectIn(a) { return a.x; }
test('object param', '1', () => objectIn({ x: 1 }));
function added(a) { return a + 1; }
test('valueOf', '"o1"', () => added({ valueOf: () => 'o' }));

// evaluation order
test('arguments run in order', '["a","b","call",3]', () => {
  const log = [];
  const note = (x, v) => { log.push(x); return v; };
  function add(a, b) { log.push('call'); return a + b; }
  log.push(add(note('a', 1), note('b', 2)));
  return log;
});
test('argument changes a variable', '[1,2]', () => {
  let x = 1;
  function pair(a, b) { return a * 10 + b; }
  const r = pair(x, ++x);
  return [ Math.floor(r / 10), r % 10 ];
});

if (failed.length > 0) throw new Error(failed.join('\n'));