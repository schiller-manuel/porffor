// methods of the language that a program only takes to call them
const assert = (x, y, text) => { if (!Object.is(x, y)) throw new Error(`${text}: ${String(x)} instead of ${String(y)}`); };
const [ one ] = JSON.parse('[1]').map(() => ({
  has: (o, k) => Object.prototype.hasOwnProperty.call(o, k),
  listed: (o, k) => Object.prototype.propertyIsEnumerable.call(o, k),
  above: (p, o) => Object.prototype.isPrototypeOf.call(p, o),
  text: o => Object.prototype.toString.call(o),
  value: o => Object.prototype.valueOf.call(o),
  short: (o, k) => ({}).hasOwnProperty.call(o, k)
}));
const some = JSON.parse('[ { "a": 1, "b": [] }, [ 1, 2 ], "text", 5, true ]');
const given = () => some.map(x => [ one.has(x, 'a'), one.has(x, '0'), one.has(x, 'length'), one.listed(x, 0), one.listed(x, 'length'), one.short(x, 'b'), one.text(x), one.value(x) === x ].join());
assert(given().join(' '), 'true,false,false,false,false,true,[object Object],true false,true,true,true,false,false,[object Array],true false,true,true,true,false,false,[object String],false false,false,false,false,false,false,[object Number],false false,false,false,false,false,false,[object Boolean],false', 'all');
assert(one.above(Object.prototype, some[0]), true, 'above an object');
assert(one.above(Array.prototype, some[0]), false, 'not above an object');
assert(one.above(Array.prototype, some[1]), true, 'above a list');
for (const k of [ 'has', 'listed', 'text', 'value' ]) {
  let text = '';
  try { one[k](JSON.parse('null'), 'a'); text = 'nothing'; } catch (e) { text = e.constructor.name; }
  assert(text, k === 'text' ? 'nothing' : 'TypeError', k);
}
console.log('ok');
