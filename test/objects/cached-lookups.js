// reads that find nothing on the object itself: functions, getters, long prototype chains, types without properties of their own
function check(name, actual, expected) {
  if (actual !== expected) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}
const run = process.argv.length > 0;

class A { get twice() { return this.n * 2; } hello() { return 'A' + this.n; } }
class B extends A { constructor(n) { super(); this.n = n; } }
class C extends B { get own() { return this.n + 1; } }
const values = run ? [
  new A(), new B(2), new C(3), { n: 4, get twice() { return this.n * 200; } }, { __proto__: new C(5), n: 6 },
  function f() {}, [], [ 1 ], 'text', 7, true, new Map(), Symbol('s'), null
] : [];
const show = list => list.filter(x => x !== undefined).map(x => typeof x === 'function' ? '()' : x).join(' ');
const read = o => {
  try { return show([ o.twice, o.hello, o.own, o.length, o.name, o.none, o.size ]); }
  catch (e) { return e.constructor.name; }
};
const reads = (name, expected) => { for (let i = 0; i < 3; i++) check(name + ' ' + i, values.map(read).join('|'), expected); };

reads('at first', 'NaN ()|4 ()|6 () 4|800|12 () 7|0 f|0|1|4|||0||TypeError');
A.prototype.none = 'there';
reads('a key more', 'NaN () there|4 () there|6 () 4 there|800|12 () 7 there|0 f|0|1|4|||0||TypeError');
Object.defineProperty(B.prototype, 'twice', { get() { return 'B' + this.n; }, configurable: true });
reads('a getter nearer', 'NaN () there|B2 () there|B3 () 4 there|800|B6 () 7 there|0 f|0|1|4|||0||TypeError');
delete B.prototype.twice;
delete A.prototype.none;
reads('both gone', 'NaN ()|4 ()|6 () 4|800|12 () 7|0 f|0|1|4|||0||TypeError');
Object.defineProperty(A.prototype, 'twice', { value: 'plain', writable: true, configurable: true });
reads('a value for a getter', 'plain ()|plain ()|plain () 4|800|plain () 7|0 f|0|1|4|||0||TypeError');
A.prototype.twice = 'other';
reads('another value', 'other ()|other ()|other () 4|800|other () 7|0 f|0|1|4|||0||TypeError');
Function.prototype.none = 'functions';
Array.prototype.own = 'arrays';
Number.prototype.twice = 'numbers';
String.prototype.none = 'texts';
reads('on the types', 'other ()|other ()|other () 4|800|other () 7|0 f functions|arrays 0|arrays 1|4 texts|numbers||0||TypeError');
delete Function.prototype.none;
delete Array.prototype.own;
delete Number.prototype.twice;
delete String.prototype.none;
reads('gone from the types', 'other ()|other ()|other () 4|800|other () 7|0 f|0|1|4|||0||TypeError');
Object.setPrototypeOf(C.prototype, { hello() {}, own: 'mine', twice: 'swapped' });
reads('another prototype', 'other ()|other ()|swapped () 4|800|swapped () 7|0 f|0|1|4|||0||TypeError');

// properties of functions
const functions = run ? [
  () => 1, function named(a, b) {}, class K { static s = 1; static get t() { return this.s + 1; } }, class L { static s = 'l'; }, Math.max, (() => 0).bind(null)
] : [];
const readF = f => show([ f.s, f.t, f.length, f.name, typeof f.prototype, f.call, f.extra ]);
const readsF = (name, expected) => { for (let i = 0; i < 3; i++) check(name + ' ' + i, functions.map(readF).join('|'), expected); };
readsF('functions', '0  undefined ()|2 named object ()|1 2 0 K object ()|l 0 L object ()|2 max undefined ()|0 bound  undefined ()');
functions[0].s = 5;
functions[1].extra = 'x';
functions[3].t = 't';
readsF('functions with more', '5 0  undefined ()|2 named object () x|1 2 0 K object ()|l t 0 L object ()|2 max undefined ()|0 bound  undefined ()');
delete functions[3].s;
Object.setPrototypeOf(functions[1], functions[2]);
readsF('functions with less', '5 0  undefined ()|1 2 2 named object () x|1 2 0 K object ()|t 0 L object ()|2 max undefined ()|0 bound  undefined ()');

const many = [];
for (let i = 0; i < 300; i++) {
  const f = () => i;
  if (i % 3 === 0) f['k' + i % 7] = i;
  if (i % 5 === 0) f.extra = i;
  many.push(f);
}
let sum = 0;
for (const f of many) sum += (f.extra ?? 1) + (f.k3 ?? 0) + (f.k4 ?? 0);
check('many functions', sum, 13503);
