// classes whose prototype inherits from nothing
const said = [], log = (...x) => said.push(x.join(' '));
const above = x => Object.getPrototypeOf(x) === null;
const later = x => process.argv.length > 99 ? {} : x;

// the parent has null for its prototype
function Plain () { }
Plain.prototype = null;
class A extends Plain { m() { return 1; } }
log(A.prototype.m(), Object.getPrototypeOf(A.prototype) === null, 'toString' in A.prototype, A.prototype.toString === undefined);

// bound functions have no prototype until they are given one
const Bound = function () { }.bind();
Bound.prototype = null;
class B extends Bound { m() { return 2; } }
log(B.prototype.m(), Object.getPrototypeOf(B.prototype) === null, above(B.prototype));

const Defined = function () { }.bind();
let calls = 0;
Object.defineProperty(Defined, 'prototype', { get() { calls++; return null; }, configurable: true });
class C extends Defined { }
log(calls, Object.getPrototypeOf(C.prototype) === null);

const Given = function () { }.bind();
Given.prototype = { a: 1 };
class D extends Given { }
log(D.prototype.a, Object.getPrototypeOf(D.prototype) === Given.prototype);

// known at runtime
function Late () { }
Late.prototype = later(null);
class E extends Late { m() { return 3; } }
log(E.prototype.m(), Object.getPrototypeOf(E.prototype) === null, above(E.prototype));

// no parent at all
class F extends null { static m() { return 4; } }
log(F.m(), Object.getPrototypeOf(F.prototype) === null, Object.getPrototypeOf(F) === Function.prototype);
const make = x => class extends x { m() { return 5; } };
const G = make(process.argv.length > 99 ? Object : null);
log(G.prototype.m(), Object.getPrototypeOf(G.prototype) === null, 'toString' in G.prototype);

// only some inherit from nothing
const H = make(process.argv.length > 99 ? null : Object);
const count = C => { let n = 0; for (let i = 0; i < 3; i++) if ('toString' in C.prototype) n++; return n; };
log(count(G), count(H));
const e = new E;
log('toString' in e, 'm' in e, e.toString === undefined);
const heir = p => ({ __proto__: p, own: 1 }), parent = { k: 1 };
for (const x of [ heir(later(null)), heir(process.argv.length > 99 ? null : parent) ]) log('k' in x, 'own' in x, 'toString' in x, x.k);

const want = [
  '1 true false true',
  '2 true true',
  '1 true',
  '1 true',
  '3 true true',
  '4 true true',
  '5 true false',
  '0 3',
  'false true true',
  'false true false ',
  'true true true 1'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
