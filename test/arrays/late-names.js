// values that arrays get under names only known at run time are found under names the program writes
import assert from 'node:assert';
const n = process.argv.length > 5 ? 2 : 1, late = n > 1 ? 'other' : 'late', kept = [];
const set = (o, k, v) => { o[k] = v; };
const keep = (v, name) => { const a = [ n ]; kept.push(a); set(a, name, v); return a; };

// nothing is known about these arrays
const f = keep(() => n + 2, late), five = keep(5, late), text = keep('text', late);
assert.equal([ f.late(), f.late?.(), typeof five.late, five.late + 1, text.late.length, five.other, five.length ].join(), '3,3,number,6,4,,1');
assert.equal([ five.late === undefined, 'late' in five, 'other' in five, Object.hasOwn(five, 'late'), five.late === f.late ].join(), 'false,true,false,true,false');
five.late++;
assert.equal(five.late, 6);
delete five[late];
assert.equal([ five.late, 'late' in five ].join(), ',false');

// these stay among themselves
const own = [ n, 2 ];
own[late] = n;
assert.equal([ own.late, 'late' in own, own.length, own.map(x => x * 2) ].join(), '1,true,2,2,4');
class List extends Array { get size() { return this.length; } }
const list = new List(1, 2, 3);
set(list, late, n);
assert.equal([ list.late, 'late' in list, list.size ].join(), '1,true,3');

// a then given late makes a promise wait
const waiting = keep(resolve => resolve('waited'), n > 1 ? 'other' : 'then');
Promise.all([ waiting, Promise.resolve(waiting), (async () => await waiting)(), keep(1, 'thens') ]).then(l => {
  assert.equal(l.slice(0, 3).join(), 'waited,waited,waited');
  assert.equal(l[3].thens, 1);
});
