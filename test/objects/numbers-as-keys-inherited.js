// numbers as keys of objects whose prototype has some too, also of Object.prototype
const said = [];
const say = (name, x) => said.push(name + ': ' + x);
const args = process.argv.length;
const later = x => args > 99 ? null : x;
const show = o => Object.keys(o).map(k => k + '=' + o[k]).join(' ') + ' | ' + JSON.stringify(o);
const listed = o => { const keys = []; for (const k in o) keys.push(k); return keys.join(); };

const o = {}, list = [ 0, , 2 ];
for (let i = 0; i < 20; i += 2) o[later(i)] = i;
say('before', o[later(3)] + ' ' + o[later(4)] + ' ' + o[later(50)] + ' ' + list[later(1)]);
const written = [];
Object.prototype[later(3)] = 'three';
Object.defineProperty(Object.prototype, later(5), { get() { return 'got by ' + Object.keys(this).length; }, set(x) { written.push(x); }, configurable: true });
Object.defineProperty(Object.prototype, later(50), { value: 'fixed', writable: false, configurable: true });
say('inherited', o[later(3)] + ' ' + o[later(5)] + ' ' + o[later(50)] + ' ' + o[later(7)] + ' ' + list[later(3)] + ' ' + list[later(1)] + ' ' + listed(o));
o[later(3)] = 'own';
o[later(5)] = 'to the setter';
o[later(50)] = 'refused';
let threw = '';
try { (function () { 'use strict'; o[later(50)] = 1; })(); } catch (e) { threw = e.name; }
say('written', threw + ' ' + written + ' ' + show(o));
delete o[later(3)];
say('deleted', o[later(3)] + ' ' + show(o));
const fresh = {};
fresh[later(5)] = 'also';
fresh[later(50)] = 'refused';
fresh[later(3)] = 'own';
fresh[later(1)] = 1;
say('fresh', written + ' ' + show(fresh) + ' ' + listed(fresh));
for (const i of [3, 5, 50]) delete Object.prototype[later(i)];
o[later(5)] = 5;
o[later(50)] = 50;
say('after', o[later(3)] + ' ' + show(o) + ' ' + listed(o) + ' ' + listed(fresh));

const base = {};
for (let i = 0; i < 30; i++) base[later(i)] = 'base ' + i;
const heir = Object.create(base);
for (let i = 20; i < 40; i++) heir[later(i)] = 'heir ' + i;
say('heir', heir[later(2)] + ', ' + heir[later(25)] + ', ' + heir[later(39)] + ', ' + heir[later(40)] + ' ' + listed(heir));
delete heir[later(25)];
base[later(40)] = 'base 40';
say('changed', heir[later(25)] + ', ' + heir[later(40)] + ' ' + listed(heir) + ' ' + Object.keys(heir));
Object.freeze(base);
heir[later(2)] = 'refused';
heir[later(25)] = 'refused';
heir[later(60)] = 'heir 60';
say('frozen', heir[later(2)] + ', ' + heir[later(25)] + ', ' + heir[later(60)] + ' ' + Object.keys(heir));

const want = [
  'before: undefined 4 undefined undefined',
  'inherited: three got by 10 fixed undefined three undefined 0,2,4,6,8,got by 10,12,14,16,18,3',
  'written: TypeError 10,to the setter 0=0 2=2 3=own 4=4 6=6 8=8 10=10 12=12 14=14 16=16 18=18 | {"0":0,"2":2,"3":"own","4":4,"6":6,"8":8,"10":10,"12":12,"14":14,"16":16,"18":18}',
  'deleted: three 0=0 2=2 4=4 6=6 8=8 10=10 12=12 14=14 16=16 18=18 | {"0":0,"2":2,"4":4,"6":6,"8":8,"10":10,"12":12,"14":14,"16":16,"18":18}',
  'fresh: 10,to the setter,also 1=1 3=own | {"1":1,"3":"own"} 1,3',
  'after: undefined 0=0 2=2 4=4 5=5 6=6 8=8 10=10 12=12 14=14 16=16 18=18 50=50 | {"0":0,"2":2,"4":4,"5":5,"6":6,"8":8,"10":10,"12":12,"14":14,"16":16,"18":18,"50":50} 0,2,4,5,6,8,10,12,14,16,18,50 1,3',
  'heir: base 2, heir 25, heir 39, undefined 20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19',
  'changed: base 25, base 40 20,21,22,23,24,26,27,28,29,30,31,32,33,34,35,36,37,38,39,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,25,40 20,21,22,23,24,26,27,28,29,30,31,32,33,34,35,36,37,38,39',
  'frozen: base 2, base 25, heir 60 20,21,22,23,24,26,27,28,29,30,31,32,33,34,35,36,37,38,39,60'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
