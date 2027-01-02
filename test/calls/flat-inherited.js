// names that every object or every function has, or that a program gives them
const failed = [];
const same = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};
Object.prototype.everywhere = 'object';
Object.prototype.both = 'object';
Function.prototype.both = 'function';
Function.prototype.wrap = function (n) { return this() + n; };
Object.defineProperty(Object.prototype, 'counted', { get() { return ++reads; }, configurable: true });
let reads = 0;

const Plain = { a: 1 };
Plain.b = 2;
same('from Object.prototype', [ Plain.everywhere, Plain.both, Plain.a, Plain.b, Plain.nowhere === undefined ], [ 'object', 'object', 1, 2, true ]);
const Hides = { everywhere: 'own', a: 1 };
same('hidden', [ Hides.everywhere, Hides.a ], [ 'own', 1 ]);
const Later = { a: 1 };
same('not yet hidden', Later.everywhere, 'object');
Later.everywhere = 'own';
same('hidden later', [ Later.everywhere, Later.a ], [ 'own', 1 ]);
const Counted = { a: 1 };
same('getter', [ Counted.counted, Counted.counted, Counted.a ], [ 1, 2, 1 ]);
const texts = { a: 1, toString() { return 'own'; } }, plain = { a: 1 };
same('toString', [ texts.toString(), plain.toString(), plain.hasOwnProperty('a'), texts.hasOwnProperty('b') ], [ 'own', '[object Object]', true, false ]);

function f() { return 1; }
f.a = 1;
same('of functions', [ f.both, f.everywhere, f.wrap(2), f.a, f.call(null), f.length ], [ 'function', 'object', 3, 1, 1, 0 ]);
function g() { return 2; }
g.b = 1;
g.wrap = () => 'own';
same('of one function', [ g.wrap(2), g.b ], [ 'own', 1 ]);
const Tools = { f() { return 3; } };
same('of a method', Tools.f.wrap(4), 7);
delete Object.prototype.everywhere;
same('gone', [ Plain.everywhere === undefined, Hides.everywhere ], [ true, 'own' ]);

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
