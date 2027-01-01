// code in a text sees the objects
const X = { a: 1 };
X.f = function () { return this.a; };
function g() { return g.n; }
g.n = 1;
if (eval('X.a = 2; X.f()') !== 2 || X.a !== 2 || eval('g.n = 3; g()') !== 3 || g.n !== 3) throw new Error('eval does not see the objects');
