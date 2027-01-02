
// toSorted reads every place and never asks which there are, sort only reads those there are
const check = (name, got, want) => { if (String(got) !== String(want)) throw new Error(`${name}: got ${got}, want ${want}`); };
const unknown = x => process.argv.length > 90 ? null : x;
let log = [];
const traced = x => new Proxy(x, {
  get(t, k, r) { log.push(k); return Reflect.get(t, k, r); },
  has(t, k) { log.push('has ' + k); return Reflect.has(t, k); },
  set(t, k, v, r) { log.push('set ' + k); return Reflect.set(t, k, v, r); },
  deleteProperty(t, k) { log.push('delete ' + k); return Reflect.deleteProperty(t, k); }
});
const asked = f => { log = []; const r = f(); return `${[ ...r ].join()}|${log.filter(k => /\d$|^inherited$/.test(String(k))).join()}`; };

const copied = list => unknown(list).toSorted();
check('proxy', asked(() => copied(traced([ 3, , 1 ]))), '1,3,|0,1,2');
check('with a function', asked(() => unknown(traced([ 3, , 1, 2 ])).toSorted((a, b) => b - a)), '3,2,1,|0,1,2,3');
check('object', asked(() => Array.prototype.toSorted.call(traced({ length: 3, 2: 'a', 0: 'b' }))), 'a,b,|0,1,2');
check('array', copied([ 3, , 1 ]), '1,3,');
check('own places', Object.keys(copied([ 3, , 1 ])), '0,1,2');

const proto = Object.create(Array.prototype, { 1: { get() { log.push('inherited'); return 2; } } });
const inherits = [ 3, , 1 ];
Object.setPrototypeOf(inherits, proto);
check('inherited', asked(() => copied(inherits)), '1,2,3|inherited');

const sorted = traced([ 3, , 1 ]);
log = [];
unknown(sorted).sort();
check('sort', log.filter(k => /\d$/.test(String(k))), 'has 0,0,has 1,has 2,2,set 0,set 1,delete 2');
console.log('fine');
