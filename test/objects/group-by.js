// Object.groupBy and Map.groupBy: the objects in the groups are the same ones, whatever names the groups have
'use strict';

const check = (name, got, want) => {
  if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`);
};
const throws = f => { try { f(); return 'nothing'; } catch (e) { return e.name; } };
const runs = process.argv.length, yes = runs > 0; // only known at runtime
const show = by => Object.keys(by).map(k => `${k}:${by[k].map(p => p.id)}`).join(' '), showMap = by => [ ...by ].map(([ k, l ]) => `${typeof k} ${k}:${l.map(p => p.id)}`).join(' ');

const people = [];
for (let i = 0; i < 12; i++) people.push({ id: i, name: 'nm'[i % 2] + i, age: (i * 37) % 80 });
const older = Object.groupBy(people, p => p.age > 40 ? 'old' : 'young');
check('two names', show(older), 'young:0,1,3,5,7,9,11 old:2,4,6,8,10');
check('no prototype', `${Object.getPrototypeOf(older)} ${'toString' in older} ${older.toString}`, 'null false undefined');
check('the same objects', older.old[0] === people[2] && older.young.includes(people[11]), true);
older.old[yes ? 0 : 1].age = 1;
check('changed', people[2].age, 1);
older.young.push({ id: 'new', name: 'x', age: 2 });
check('pushed', older.young.length + ' ' + people.length, '8 12');
check('names made at runtime', show(Object.groupBy(people, p => p.name[0])), 'n:0,2,4,6,8,10 m:1,3,5,7,9,11');
check('numbers first and in order', show(Object.groupBy(people, p => p.id % 5 === 4 ? 'x' : 10 - p.id % 5)), '7:3,8 8:2,7 9:1,6,11 10:0,5,10 x:4,9');
check('other kinds', show(Object.groupBy(people, (p, i) => i !== p.id ? 'wrong' : [ true, null, undefined, 1.5, NaN, -0 ][i % 6])), '0:5,11 true:0,6 null:1,7 undefined:2,8 1.5:3,9 NaN:4,10');
let made = 0;
const key = { toString() { made++; return 'key'; } };
check('objects as names', show(Object.groupBy(people.slice(0, 3), () => key)) + made, 'key:0,1,23');
const sign = Symbol('sign'), signs = Object.groupBy(people, p => p.id > 9 ? sign : '__proto__');
check('symbols', `${signs[sign].map(p => p.id)} ${Object.keys(signs)} ${Object.getPrototypeOf(signs)} ${signs.__proto__.length}`, '10,11 __proto__ null 10');

check('map', showMap(Map.groupBy(people, p => p.id % 3)), 'number 0:0,3,6,9 number 1:1,4,7,10 number 2:2,5,8,11');
check('map of kinds', showMap(Map.groupBy(people, p => [ '1', 1, -0, NaN, null ][p.id % 5])), 'string 1:0,5,10 number 1:1,6,11 number 0:2,7 number NaN:3,8 object null:4,9');
const byObject = Map.groupBy(people, p => people[p.id & 1]);
check('map of objects', `${byObject.get(people[1]).length} ${byObject.size} ${byObject.has(people[2])}`, '6 2 false');

check('sets', show(Object.groupBy(new Set(people), p => p.name[0])), 'n:0,2,4,6,8,10 m:1,3,5,7,9,11');
check('maps', Object.groupBy(new Map(people.map(p => [ p.id, p ])), ([ k, p ]) => k % 2 ? 'odd' : p.name[0]).n.map(([ k ]) => k).join(), '0,2,4,6,8,10');
check('generator', show(Object.groupBy((function* () { yield people[3]; yield people[4]; })(), p => p.name)), 'm3:3 n4:4');
check('text', JSON.stringify(Object.groupBy('hello', c => c > 'h' ? 'after' : 'before')), '{"before":["h","e"],"after":["l","l","o"]}');
check('none', show(Object.groupBy([], p => p.id)) + Map.groupBy([], p => p).size, '0');
check('holes', JSON.stringify(Object.groupBy([ 1, , 3 ], x => typeof x)), '{"number":[1,3],"undefined":[null]}');
const longer = [ 1, 2, 3 ];
check('longer meanwhile', JSON.stringify(Object.groupBy(longer, x => { if (x < 3) longer.push(x + 2); return x % 2 ? 'odd' : 'even'; })), '{"odd":[1,3,3],"even":[2,4]}');
let seen = 0;
check('stopped', throws(() => Object.groupBy(people, () => { if (++seen === 3) throw new RangeError('stop'); return 1; })) + seen, 'RangeError3');
check('wrong', [ () => Object.groupBy(null, x => x), () => Object.groupBy(people), () => Map.groupBy(people, {}), () => Object.groupBy(5, x => x), () => Map.groupBy(undefined, x => x) ].map(throws).join(), 'TypeError,TypeError,TypeError,TypeError,TypeError');
const group = yes ? Object.groupBy : null;
check('as a value', show(group(people, p => p.id > 5)), 'false:0,1,2,3,4,5 true:6,7,8,9,10,11');

const { get } = Map.prototype;
let calls = 0;
Map.prototype.get = function (k) { calls++; return get.call(this, k); };
check('get replaced', Map.groupBy(people, p => p.id % 2).size + ' ' + calls, '2 0');
Map.prototype.get = get;
