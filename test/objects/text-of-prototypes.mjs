// the language's own objects become text and numbers
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const pick = JSON.parse('[0,1]');
const all = { String: String.prototype, Number: Number.prototype, Boolean: Boolean.prototype, Array: Array.prototype, RegExp: RegExp.prototype, Error: Error.prototype, TypeError: TypeError.prototype, Object: Object.prototype, Symbol: Symbol.prototype, BigInt: BigInt.prototype, Map: Map.prototype, Promise: Promise.prototype, Math, JSON };
const of = f => { try { return f(); } catch (e) { return e.name; } };
for (const k in all) { const x = all[k]; say(k, of(() => `<${x}>`), of(() => x + 1), of(() => x * 2), of(() => [ x ].join()), of(() => ({ '': 'empty', 0: 'zero', false: 'no' })[x])); }
const one = pick[0] ? 'text' : String.prototype, two = pick[0] ? 5 : Number.prototype, three = pick[0] ? new String('abc') : String.prototype;
say(`<${one}>`, one + 'x', two + 1, two * 3, `<${three}>`, three + 'y', 'q'.concat(one), +two, [ one, two ].join('-'));

const want = [
  'String <> 1 0  empty',
  'Number <0> 1 0 0 zero',
  'Boolean <false> 1 0 false no',
  'Array <> 1 0  empty',
  'RegExp </(?:)/> /(?:)/1 NaN /(?:)/ undefined',
  'Error <Error> Error1 NaN Error undefined',
  'TypeError <TypeError> TypeError1 NaN TypeError undefined',
  'Object <[object Object]> [object Object]1 NaN [object Object] undefined',
  'Symbol TypeError TypeError TypeError TypeError TypeError',
  'BigInt TypeError TypeError TypeError TypeError TypeError',
  'Map <[object Map]> [object Map]1 NaN [object Map] undefined',
  'Promise <[object Promise]> [object Promise]1 NaN [object Promise] undefined',
  'Math <[object Math]> [object Math]1 NaN [object Math] undefined',
  'JSON <[object JSON]> [object JSON]1 NaN [object JSON] undefined',
  '<> x 1 0 <> y q 0 -0'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
