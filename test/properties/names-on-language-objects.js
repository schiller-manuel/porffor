// what the language has can be replaced under names only known at run time
const is = (x, y) => { if (!Object.is(x, y)) throw new Error(`${String(x)} is not ${String(y)}`); };

const some = JSON.parse('{ "late": 1, "from": 2 }');
for (const k in some) Array[k] = some[k];
is(Array.late, 1);
is(Array.from, 2);
is(typeof Array.of, 'function');

Object.assign(Math, JSON.parse('{ "later": 1, "max": 2 }'));
is(Math.later, 1);
is(Math.max, 2);
is(Math.min(3, 2), 2);

Object.defineProperties(Number, JSON.parse('{ "isInteger": { "value": 2 } }'));
is(Number.isInteger, 2);
is(Number.isNaN(NaN), true);

const put = (o, list) => { for (const k of list) o[k] = 3; };
put(JSON, JSON.parse('[ "stringify", "last" ]'));
is(JSON.stringify, 3);
is(JSON.last, 3);
