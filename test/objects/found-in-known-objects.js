// what a program puts on the language's prototypes, found by names only known at runtime in objects the compiler knows
let failed = 0;
const check = (name, got, want) => { if (got !== want) { failed++; console.log(`${name}: ${String(got)}, not ${String(want)}`); } };

class Box { constructor(x) { this.x = x; } }
Object.prototype.ofObject = b => b.x + 1;
Array.prototype.ofArray = b => b.x + 2;
Function.prototype.ofFunction = b => b.x + 3;
RegExp.prototype.ofRegExp = b => b.x + 4;
Error.prototype.ofError = b => b.x + 5;
Map.prototype.ofMap = b => b.x + 6;

const names = [ 'ofObject', 'ofArray', 'ofFunction', 'ofRegExp', 'ofError', 'ofMap' ];
const [ ofObject, ofArray, ofFunction, ofRegExp, ofError, ofMap ] = JSON.parse(JSON.stringify(names));
const n = JSON.parse('10');

const object = { a: 1, b: n };
check('object', object[ofObject](new Box(n)), 11);
class List extends Array { }
const list = new List();
list.push(n);
check('own kind of array', list[ofArray](new Box(n)), 12);
check('array', [ n, 1 ][ofArray](new Box(n)), 12);
const arrow = () => n;
check('function', arrow[ofFunction](new Box(n)), 13);
class A { static n() { return n; } }
check('class', A[ofFunction](new Box(n)), 13);
const regexp = /a/g;
check('regexp', regexp[ofRegExp](new Box(n)), 14);
class Bad extends Error { constructor() { super('x'); this.n = n; } }
check('own kind of error', new Bad()[ofError](new Box(n)), 15);
class Bag extends Map { constructor() { super(); this.n = n; } }
check('own kind of map', new Bag()[ofMap](new Box(n)), 16);

const below = Object.create(object);
below.z = n;
let all = '';
for (const k in below) all += typeof below[k] === 'function' ? k + below[k](new Box(n)) : k;
check('for in', all, 'zabofObject11');

if (failed) throw new Error(failed + ' failed');
