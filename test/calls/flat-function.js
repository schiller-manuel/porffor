// code in a text sees the script's objects (node: run it with vm.runInThisContext)
var X = { a: 1 };
X.f = function () { return this.a; };
const read = Function('return X.f()'), write = new Function('n', 'X.a = n;');
write(4);
if (read() !== 4 || X.a !== 4) throw new Error('new functions do not see the objects');
