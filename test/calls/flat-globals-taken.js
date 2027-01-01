// a method called without its object gets the global one, and with it the script's variables (node: run it with vm.runInThisContext)
var X = { a: 1 };
const o = { f: function (name) { return this[name]; } };
const g = o.f;
if (g('X').a !== 1 || [ 'X' ].map(o.f)[0].a !== 1 || o.f.call(null, 'X').a !== 1) throw new Error('the global object does not have X');
X.a = 2;
if (g('X').a !== 2) throw new Error('the global object has the old X');
