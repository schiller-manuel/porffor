// the global object tells which variables a script has (node: run it with vm.runInThisContext)
var X = { a: 1 };
function has(name) { return this.hasOwnProperty(name); }
if (!has('X') || has('Y') || X.a !== 1) throw new Error('the global object does not know X');
