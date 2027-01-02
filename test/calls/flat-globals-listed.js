// any variable of a script can be looked up on the global object (node: run it with vm.runInThisContext)
const failed = [];
const same = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};
var Listed = { a: 1 };
Listed.b = 2;
function called() { return 1; }
called.a = 5;
const Constant = { a: 1 };
function look(name) { return this[name]; }
same('its own function', globalThis.called(), 1);
same('computed', [ look('Lis' + 'ted').a, look('call' + 'ed').a, look('Const' + 'ant') === undefined ], [ 1, 5, true ]);
look('Lis' + 'ted').a = 3;
same('written there', [ Listed.a, Listed.b, called.a, Constant.a ], [ 3, 2, 5, 1 ]);
const names = Object.keys(globalThis);
same('listed', [ names.includes('Listed'), names.includes('called'), names.includes('Constant'), names.some(x => x.includes('.')) ], [ true, true, false, false ]);

if (failed.length > 0) throw new Error(failed.join('\n'));
