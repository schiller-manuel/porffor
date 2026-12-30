// the keys of an object come in the order this object got them, whatever order others of its class have
'use strict';

const check = (name, got, want) => {
  if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`);
};
const keys = o => { let r = ''; for (const k in o) r += k; return r; };
const runs = process.argv.length; // only known at runtime
const yes = runs > 0, no = runs < 0;

class Branches { constructor(x) { if (x) { this.p = 1; this.q = 2; } else { this.q = 3; this.p = 4; } } }
check('branches, first', keys(new Branches(yes)), 'pq');
check('branches, second', keys(new Branches(no)), 'qp');
check('branches, values', Object.values(new Branches(no)).join(), '3,4');

class Alike { constructor(x) { if (x) { this.p = 1; this.q = 2; } else { this.p = 3; this.q = 4; } this.r = 5; } }
check('alike, first', keys(new Alike(yes)), 'pqr');
check('alike, second', keys(new Alike(no)), 'pqr');

class Early { constructor(x) { if (x) this.q = 1; this.p = 2; this.q = 3; } }
check('set before', keys(new Early(yes)), 'qp');
check('not set before', keys(new Early(no)), 'pq');

class Cases {
  constructor(x) {
    switch (x) {
      case 1: this.a = 1; this.b = 2; break;
      case 2: this.b = 1; this.a = 2; break;
      default: this.a = this.b = 0;
    }
  }
}
check('cases', [ 1, 2, 3 ].map(x => keys(new Cases(x * (yes ? 1 : 0)))).join(), 'ab,ba,ba');

class Method {
  constructor(x) { this.set(x); this.a = 1; }
  set(x) { if (x) { this.u = 1; this.v = 1; } else { this.v = 2; this.u = 2; } }
}
check('in a method, first', keys(new Method(yes)), 'uva');
check('in a method, second', keys(new Method(no)), 'vua');

class Caught { constructor(x) { try { this.a = JSON.parse(x); } catch { this.b = 1; } this.a = 1; this.b = 2; } }
check('try', keys(new Caught(yes ? '{}' : '')), 'ab');
check('catch', keys(new Caught(yes ? '{' : '')), 'ba');

class Base { x = 1; constructor(a) { if (a) this.m = 1; this.n = 2; this.m = 3; } }
class Derived extends Base { y = 2; constructor(a) { super(a); this.z = 3; } }
check('derived, first', keys(new Derived(yes)), 'xmnyz');
check('derived, second', keys(new Derived(no)), 'xnmyz');

// made while compiling
const made = [ new Branches(true), new Branches(false), new Branches(true) ];
check('made before', made.map(keys).join(), 'pq,qp,pq');

class Copied { constructor(x) { if (x) { this.p = 1; this.q = 2; } else { this.q = 3; this.p = 4; } } }
check('spread', keys({ a: 0, ...new Copied(no) }), 'aqp');
check('assign', keys(Object.assign({ p: 0 }, new Copied(no))), 'pq');
check('entries', Object.entries(new Copied(no)).join(' '), 'q,3 p,4');

// built step by step
const steps = x => { const r = {}; r.b = x; r.a = x + 1; if (x > 1) r.c = 1; r.d = 2; return r; };
check('steps', [ runs, 0 ].map(x => keys(steps(x))).join(), 'bacd,bad');
const sides = x => { const r = { z: 0 }; if (x) { r.b = 1; r.a = 2; } else { r.a = 1; r.b = 2; } return r; };
check('sides', keys(sides(yes)) + keys(sides(no)), 'zbazab');
const rounds = n => { const r = { k: 0 }; for (let i = 0; i < n; i++) { r.k += i; r.sum = i; } r.end = 1; return r; };
check('rounds', keys(rounds(runs)) + ' ' + keys(rounds(0)), 'ksumend kend');
const caught = x => { const r = {}; try { if (x) throw 1; r.a = 1; } catch { r.b = 1; } r.a = 2; return r; };
check('caught', keys(caught(yes)) + keys(caught(no)), 'baa');
const again = x => { const r = {}; r.a = x; r.b = x; delete r.a; r.a = 5; return r; };
check('deleted', keys(again(runs)), 'ba');
const later = {}, fill = x => { if (x) { later.x = 1; later.y = 2; } else { later.y = 1; later.x = 2; } };
fill(no);
check('later', keys(later), 'yx');

const one = { a: runs, b: 2, c: 3 }, other = { c: 1, a: runs };
check('spread first', keys({ ...one, d: 1 }), 'abcd');
check('spread last', keys({ d: 1, ...one }), 'dabc');
check('spread over', keys({ b: 1, ...other, e: 2 }) + keys({ a: 1, c: 1, ...other }), 'bcaeac');
check('spread of either', keys({ ...yes ? one : other, x: 1 }) + keys({ ...no ? one : other, x: 1 }), 'abcxcax');
const more = o => ({ ...o, age: 1, a: 2 });
check('spread of made', keys(more({ a: runs, b: 'y' })), 'abage');
check('getters', keys({ get b() { return runs; }, a: 1, [ 'c' + '' ]: 2 }), 'bac');
// copies of copies
const step = (s, x) => x ? { ...s, n: s.n + x } : { ...s, last: true, n: 0 };
let state = { n: runs, name: 'x' };
for (const x of [ runs, 0, runs ]) state = step(state, x);
check('copies of copies', keys(state), 'nnamelast');
const either = (s, x) => x ? { ...s, p: x } : { ...s, q: x };
check('copies in two orders', [ [ runs, 0 ], [ 0, runs ] ].map(l => keys(l.reduce(either, { a: runs }))).join(), 'apq,aqp');
