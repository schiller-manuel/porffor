// names of the language only known at run time: from texts, put together, from lists and from JSON
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const late = s => JSON.parse(process.argv.length ? s : '""');
const call = (x, name, ...args) => { try { return x[name](...args); } catch (e) { return e.constructor.name + ': ' + e.message; } };
say(call(late('" aB "'), 'to' + late('"UpperCase"')), call(late('" aB "'), late('"trim"')), String(call(late('[3,1,2]'), late('"sort"'))));
for (const unit of [ 'hours', 'minutes', 'date' ]) say(unit, call(new Date(86400000 * 45.52), 'getUTC' + unit[0].toUpperCase() + unit.slice(1)));
for (const name of 'push pop shift'.split(' ')) { const list = late('[1,2,3]'); say(name, call(list, name, 9), String(list)); }
const pick = (list, by) => list[by](x => x > 1);
say(String(pick(late('[1,2,3]'), late('"filter"'))), pick(late('[1,2,3]'), late('"some"')), pick(late('[1,2,3]'), late('"findLast"')));
say(typeof late('"x"')[late('"padStart"')], typeof late('[]')[late('"flatMap"')], typeof late('5')[late('"toFixed"')], typeof late('"x"')[late('"nothing"')]);
say(call(Math, late('"hypot"'), 3, 4), call(Number, late('"parseFloat"'), '1.5x'), call(new Map([ [ 1, 2 ] ]), late('"get"'), 1), call(new Set([ 1 ]), late('"has"'), 1));
say(late('"copyWithin"') in [], late('"copyWithin"') in {}, late('"padEnd"') in Object('x'), Reflect.has([], late('"reverse"')));
say(typeof Reflect.get([], late('"reduceRight"')), typeof Array.prototype[late('"splice"')], typeof Object[late('"fromEntries"')], typeof Math[late('"cbrt"')]);
say(typeof globalThis[late('"parseInt"')], typeof globalThis[late('"Uint16"') + 'Array'], typeof globalThis['Int' + late('"32"') + 'Array']);
const { [late('"lastIndexOf"')]: last } = 'abcb';
say(typeof last, last.call('abcb', 'b'));
say(call([ 1, 2 ].values(), late('"take"'), 1).next?.().value, call(late('"abc"'), late('"includes"'), 'b'), call([ 3 ], late('"includes"'), 3));
const by = { on: 'add', off: 'delete' }, set = new Set();
for (const k of Object.keys(by)) { set[by[k]](4); say(k, set.size); }
for (const m of [ 'map', 'filter' ]) say(m, String(call(late('[4,5]'), m, x => x > 4)));
say(String([ 'min', 'max' ].map(m => Math[m](...late('[4,5,3]')))), String('floor ceil round'.split(' ').map(m => Math[m](late('2.5')))));
const side = late('"Left"');
say(call(late('" x "'), 'trim' + side) + '|', call(late('" x "'), `trim${late('"Right"')}`) + '|');

const want = [
  ' AB  aB 1,2,3',
  'hours 12',
  'minutes 28',
  'date 15',
  'push 4 1,2,3,9',
  'pop 3 1,2',
  'shift 1 2,3',
  '2,3 true 3',
  'function function function undefined',
  '5 1.5 2 true',
  'true false true true',
  'function function function function',
  'function function function',
  'function 3',
  '1 true true',
  'on 1',
  'off 0',
  'map false,true',
  'filter 5',
  '3,5 2,3,3',
  'x |  x|'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
