// one function hands its this on to the next, the global object if it has no other (node: run it with vm.runInThisContext)
var X = { a: 1 };
function first(name) { this[name].a++; }
function second(name) { first.call(this, name); }
second('X');
if (X.a !== 2) throw new Error('the global object has another X: ' + X.a);
