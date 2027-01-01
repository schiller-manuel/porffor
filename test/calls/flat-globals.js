// the variables of a script are properties of the global object, which is this in sloppy functions (node: run it with vm.runInThisContext)
const failed = [];
const same = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};
var ByName = { a: 1 };
ByName.b = 2;
same('globalThis.X', [ globalThis.ByName.a, globalThis.ByName === ByName, Object.keys(globalThis.ByName) ], [ 1, true, [ 'a', 'b' ] ]);
globalThis.ByName.a = 3;
same('written there', ByName.a, 3);

var ByThis = { a: 1 };
(function () { this.ByThis.a = 2; })();
function read() { return this.ByThis.a; }
same('this.X', [ ByThis.a, read(), [ 0 ].map(function () { return this.ByThis.a; }) ], [ 2, 2, [ 2 ] ]);

function made() { return 1; }
made.a = 1;
same('functions', [ globalThis.made.a, made() ], [ 1, 1 ]);

// never there
const Constant = { a: 1 };
let Variable = { a: 1 };
same('const and let', [ typeof globalThis.Constant, typeof globalThis.Variable, Constant.a, Variable.a ], [ 'undefined', 'undefined', 1, 1 ]);
var Unseen = { a: 1 };
Unseen.a++;
same('only by name', Unseen.a, 2);

if (failed.length > 0) throw new Error(failed.join('\n'));
