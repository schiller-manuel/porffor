// calls and functions that only show up in code strings or on the global object
// a script: in Node, run it with vm.runInThisContext
const failed = [];
const check = (got, want, what) => { if (got !== want) failed.push(`${what}: got ${String(got)}, want ${want}`); };

function evaled(x) { return x + 1; }
check(evaled(1), 2, 'before eval');
check(eval("evaled('a')"), 'a1', 'called from eval');

function evaledLate(x) { return x + 1; }
check(evaledLate(1), 2, 'before indirect eval');
check((0, eval)("evaledLate('a')"), 'a1', 'called from indirect eval');

function passedOn(x) { return typeof x; }
eval("var alias = passedOn; check(alias('a'), 'string', 'read by eval')");
check(passedOn(1), 'number', 'called next to eval');

check((() => {
  function nested(x) { return x + 1; }
  return nested(1) + eval("nested('b')");
})(), '2b1', 'nested function called from eval');

check((() => {
  const out = [];
  for (let i = 0; i < 2; i++) {
    function looped() { return 'eval'; }
    out.push(eval('looped()'));
  }
  return out.join();
})(), 'eval,eval', 'function in a loop called from eval');

check((() => {
  function redeclared() { return 1; }
  const first = redeclared();
  eval("function redeclared() { return 'eval'; }");
  return first + redeclared();
})(), '1eval', 'function declared again by eval');

check((() => {
  var x = 1;
  function reads() { return x; }
  const first = reads();
  eval("x = 'text'");
  return first + reads();
})(), '1text', 'variable written by eval');

check((() => {
  function assigned(x) { return x; }
  const first = assigned(1);
  eval("assigned = () => 'new'");
  return first + assigned(2);
})(), '1new', 'function assigned by eval');

function fromCode(x) { return x + 1; }
check(fromCode(1), 2, 'before Function');
check(new Function("return fromCode('a')")(), 'a1', 'called from new Function');
check(Function('a', 'return fromCode(a)')('b'), 'b1', 'called from Function');

function escaped(x) { return x + 1; }
check(escaped(1), 2, 'before escaped name');
check(new Function("return \\u0065scaped('a')")(), 'a1', 'escaped name');

function assignedInCode() { return 1; }
check(assignedInCode(), 1, 'before it is assigned in code');
new Function("assignedInCode = () => 'new'")();
check(assignedInCode(), 'new', 'assigned in code');

function onGlobal(x) { return x + 1; }
let sum = 0;
sum += onGlobal(1);
check(sum, 2, 'before it is replaced');
globalThis.onGlobal = x => `new ${x}`;
sum = onGlobal(1);
check(sum, 'new 1', 'replaced on the global object');

function byKey() { return 1; }
const key = 'byKey';
check(byKey(), 1, 'before it is replaced by key');
globalThis[key] = () => 'key';
check(byKey(), 'key', 'replaced by key');

function byPattern() { return 1; }
check(byPattern(), 1, 'before it is replaced by a pattern');
[ globalThis.byPattern ] = [ () => 'pattern' ];
check(byPattern(), 'pattern', 'replaced by a pattern');

// builtins that return numbers
function readsNumber() { let x = 0; x = parseFloat('1.5'); return x; }
check(readsNumber(), 1.5, 'before parseFloat is replaced');
eval("parseFloat = () => 'eval'");
function readsReplaced() { let x = 0; x = parseFloat('1.5'); return x; }
check(readsReplaced(), 'eval', 'parseFloat replaced by eval');

globalThis.parseInt = () => 'global';
function readsGlobal() { let x = 0; x = parseInt('1'); return x; }
check(readsGlobal(), 'global', 'parseInt replaced on the global object');

if (failed.length > 0) throw new Error(failed.join('\n'));