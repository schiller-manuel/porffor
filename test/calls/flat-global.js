// Function('return this') gives the global object, and with it a script's variables (node: run it with vm.runInThisContext)
var X = { a: 1 }, E;
(function (E) { E[E["A"] = 0] = "A"; })(E || (E = {}));
const L = { a: 1 }, readAll = () => [ X.a, E.A, L.a, L[String('a')] ].join();
const root = Function('return this')(), before = readAll();
root.X.a = 2;
root.E.A = 3;
if (before !== '1,0,1,1' || readAll() !== '2,3,1,1') throw new Error(`the global object is another one: ${before} ${readAll()}`);
