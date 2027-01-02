// in a script the global object and code for Function() can write top-level variables
// (node: run it with vm.runInThisContext)
const check = (got, want, what) => {
  if (!Object.is(got, want)) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};

var VALUE = 1, OTHER = 1;
const read = () => VALUE + OTHER;
check(read(), 2, 'before');
globalThis.VALUE = 2;
check(read(), 3, 'global object');
new Function('OTHER = 3')();
check(read(), 5, 'Function() code');

function early() { return LATER; }
check(new Function('return early()')(), undefined, 'called by Function() code');
var LATER = 4;
check(early(), 4, 'late');

check(typeof fn, 'function', 'a function of the same name');
var fn = 1; function fn() {}
check(fn, 1, 'a function of the same name, late');

let evaluated = 1; eval('evaluated = 2');
check(evaluated, 2, 'written in eval code');
check(eval('LATER + evaluated'), 6, 'read in eval code');
let tooEarly;
try { tooEarly = eval('LATE_CONST'); } catch (e) { tooEarly = e.constructor.name; }
const LATE_CONST = 1;
check(tooEarly, 'ReferenceError', 'read too early in eval code');
check(eval('LATE_CONST'), 1, 'read late in eval code');

const scope = { VALUE: 5 };
with (scope) check(VALUE, 5, 'with');
const FIXED = 4;
with ({ FIXED: 5 }) {
  const copy = FIXED, sum = FIXED + 1;
  check(copy + sum, 11, 'initialized from an object of with');
}