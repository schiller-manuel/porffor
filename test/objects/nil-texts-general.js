// Reading and writing properties of null and undefined says of which one and how the property is
// called, here for values nothing is known about.
const said = [], later = x => process.argv.length > 99 ? null : x;
const say = (name, f) => {
  try { said.push(name + ': nothing ' + f()); } catch (e) { said.push(name + ': ' + (e instanceof TypeError) + ' ' + e.message); }
};

const data = JSON.parse('{ "nothing": null, "list": [ 1, null ], "some": { "a": 1 } }');
const tag = Symbol('tag'), bare = Symbol(), key = later('k') + 'ey', seven = later(7), half = JSON.parse('0.5'), big = later(5n);
for (const [ name, o ] of [ [ 'null', data.nothing ], [ 'undefined', data.missing ], [ 'in a list', data.list[1] ], [ 'past a list', data.list[9] ] ]) {
  const sayOf = (what, f) => say(name + ' ' + what, f);
  sayOf('name', () => o.name);
  sayOf('deeper', () => o.a.b);
  sayOf('length', () => o.length);
  sayOf('quoted', () => o['two words']);
  sayOf('number', () => o[0]);
  sayOf('negative', () => o[-1.5]);
  sayOf('known later', () => o[seven]);
  sayOf('fraction', () => o[half]);
  sayOf('text', () => o[key]);
  sayOf('symbol', () => o[tag]);
  sayOf('symbol without a name', () => o[bare]);
  sayOf('symbol of the language', () => o[Symbol.toStringTag]);
  sayOf('bigint', () => o[big]);
  sayOf('list as a name', () => o[data.list]);
  sayOf('null as a name', () => o[data.nothing]);
  sayOf('undefined as a name', () => o[data.missing]);
  sayOf('true', () => o[true]);
  sayOf('wide', () => o['ключ']);
  sayOf('accented', () => o.é);
  sayOf('quote', () => o["it's"]);
  sayOf('empty', () => o['']);
  sayOf('set', () => { o.name = 1; });
  sayOf('set strictly', () => { 'use strict'; o.name = 1; });
  sayOf('set number', () => { o[0] = 1; });
  sayOf('set number strictly', () => { 'use strict'; o[seven] = 1; });
  sayOf('set text', () => { o[key] = 1; });
  sayOf('set symbol', () => { o[tag] = 1; });
  sayOf('set wide', () => { o['ключ'] = 1; });
  sayOf('set length', () => { o.length = 1; });
  sayOf('add', () => { o.count += 1; });
  sayOf('count', () => o.count++);
  sayOf('or', () => o.count ||= 1);
  sayOf('call', () => o.call());
  sayOf('push', () => o.push(1, 2));
  sayOf('call with a call', () => o.push(later(1)));
  sayOf('call number', () => o[0]());
  sayOf('call text', () => o[key](1));
  sayOf('call symbol', () => o[tag]());
  sayOf('toString', () => o.toString());
  sayOf('map', () => o.map(x => x));
  sayOf('maybe', () => o?.a.b);
  sayOf('template', () => o.tag`x`);
  sayOf('new', () => new o.Thing());
  sayOf('typeof', () => typeof o.x);
  sayOf('delete', () => delete o.x);
  sayOf('delete number', () => delete o[seven]);
}
say('deep', () => data.some.b.c);
say('deep set', () => { data.some.b.c = 1; });
say('nested pattern', () => { const { some: { b: { c } } } = data; return c; });
say('list pattern', () => { const [ , { c } ] = data.list; return c; });

// what the language does with them
for (const [ name, x ] of [ [ 'null', data.nothing ], [ 'undefined', data.missing ] ]) {
  say('keys of ' + name, () => Object.keys(x));
  say('values of ' + name, () => Object.values(x));
  say('entries of ' + name, () => Object.entries(x));
  say('assign to ' + name, () => Object.assign(x, {}));
  say('prototype of ' + name, () => Object.getPrototypeOf(x));
  say('names of ' + name, () => Object.getOwnPropertyNames(x));
  say('symbols of ' + name, () => Object.getOwnPropertySymbols(x));
  say('descriptor of ' + name, () => Object.getOwnPropertyDescriptor(x, 'a'));
  say('descriptors of ' + name, () => Object.getOwnPropertyDescriptors(x));
  say('hasOwn of ' + name, () => Object.hasOwn(x, 'a'));
  say('hasOwnProperty of ' + name, () => Object.prototype.hasOwnProperty.call(x, 'a'));
}
for (const [ name, x ] of [ [ 'null', data.nothing ], [ 'undefined', data.missing ] ]) {
  say('new prototype of ' + name, () => Object.setPrototypeOf(x, {}));
  say('set prototype of ' + name, () => Object.getOwnPropertyDescriptor(Object.prototype, '__proto__').set.call(x, {}));
  say('isPrototypeOf of ' + name, () => Object.prototype.isPrototypeOf.call(x, {}));
  say('list from ' + name, () => Array.from(x));
  say('trim of ' + name, () => String.prototype.trim.call(x));
  say('characters of ' + name, () => String.prototype[Symbol.iterator].call(x));
  say('toFixed of ' + name, () => Number.prototype.toFixed.call(x));
}

const want = [
  'null name: true Cannot read properties of null (reading \'name\')',
  'null deeper: true Cannot read properties of null (reading \'a\')',
  'null length: true Cannot read properties of null (reading \'length\')',
  'null quoted: true Cannot read properties of null (reading \'two words\')',
  'null number: true Cannot read properties of null (reading \'0\')',
  'null negative: true Cannot read properties of null (reading \'-1.5\')',
  'null known later: true Cannot read properties of null (reading \'7\')',
  'null fraction: true Cannot read properties of null (reading \'0.5\')',
  'null text: true Cannot read properties of null (reading \'key\')',
  'null symbol: true Cannot read properties of null (reading \'Symbol(tag)\')',
  'null symbol without a name: true Cannot read properties of null (reading \'Symbol()\')',
  'null symbol of the language: true Cannot read properties of null (reading \'Symbol(Symbol.toStringTag)\')',
  'null bigint: true Cannot read properties of null (reading \'5\')',
  'null list as a name: true Cannot read properties of null',
  'null null as a name: true Cannot read properties of null (reading \'null\')',
  'null undefined as a name: true Cannot read properties of null (reading \'undefined\')',
  'null true: true Cannot read properties of null (reading \'true\')',
  'null wide: true Cannot read properties of null (reading \'ключ\')',
  'null accented: true Cannot read properties of null (reading \'é\')',
  'null quote: true Cannot read properties of null (reading \'it\'s\')',
  'null empty: true Cannot read properties of null (reading \'\')',
  'null set: true Cannot set properties of null (setting \'name\')',
  'null set strictly: true Cannot set properties of null (setting \'name\')',
  'null set number: true Cannot set properties of null (setting \'0\')',
  'null set number strictly: true Cannot set properties of null (setting \'7\')',
  'null set text: true Cannot set properties of null (setting \'key\')',
  'null set symbol: true Cannot set properties of null (setting \'Symbol(tag)\')',
  'null set wide: true Cannot set properties of null (setting \'ключ\')',
  'null set length: true Cannot set properties of null (setting \'length\')',
  'null add: true Cannot read properties of null (reading \'count\')',
  'null count: true Cannot read properties of null (reading \'count\')',
  'null or: true Cannot read properties of null (reading \'count\')',
  'null call: true Cannot read properties of null (reading \'call\')',
  'null push: true Cannot read properties of null (reading \'push\')',
  'null call with a call: true Cannot read properties of null (reading \'push\')',
  'null call number: true Cannot read properties of null (reading \'0\')',
  'null call text: true Cannot read properties of null (reading \'key\')',
  'null call symbol: true Cannot read properties of null (reading \'Symbol(tag)\')',
  'null toString: true Cannot read properties of null (reading \'toString\')',
  'null map: true Cannot read properties of null (reading \'map\')',
  'null maybe: nothing undefined',
  'null template: true Cannot read properties of null (reading \'tag\')',
  'null new: true Cannot read properties of null (reading \'Thing\')',
  'null typeof: true Cannot read properties of null (reading \'x\')',
  'null delete: true Cannot convert undefined or null to object',
  'null delete number: true Cannot convert undefined or null to object',
  'undefined name: true Cannot read properties of undefined (reading \'name\')',
  'undefined deeper: true Cannot read properties of undefined (reading \'a\')',
  'undefined length: true Cannot read properties of undefined (reading \'length\')',
  'undefined quoted: true Cannot read properties of undefined (reading \'two words\')',
  'undefined number: true Cannot read properties of undefined (reading \'0\')',
  'undefined negative: true Cannot read properties of undefined (reading \'-1.5\')',
  'undefined known later: true Cannot read properties of undefined (reading \'7\')',
  'undefined fraction: true Cannot read properties of undefined (reading \'0.5\')',
  'undefined text: true Cannot read properties of undefined (reading \'key\')',
  'undefined symbol: true Cannot read properties of undefined (reading \'Symbol(tag)\')',
  'undefined symbol without a name: true Cannot read properties of undefined (reading \'Symbol()\')',
  'undefined symbol of the language: true Cannot read properties of undefined (reading \'Symbol(Symbol.toStringTag)\')',
  'undefined bigint: true Cannot read properties of undefined (reading \'5\')',
  'undefined list as a name: true Cannot read properties of undefined',
  'undefined null as a name: true Cannot read properties of undefined (reading \'null\')',
  'undefined undefined as a name: true Cannot read properties of undefined (reading \'undefined\')',
  'undefined true: true Cannot read properties of undefined (reading \'true\')',
  'undefined wide: true Cannot read properties of undefined (reading \'ключ\')',
  'undefined accented: true Cannot read properties of undefined (reading \'é\')',
  'undefined quote: true Cannot read properties of undefined (reading \'it\'s\')',
  'undefined empty: true Cannot read properties of undefined (reading \'\')',
  'undefined set: true Cannot set properties of undefined (setting \'name\')',
  'undefined set strictly: true Cannot set properties of undefined (setting \'name\')',
  'undefined set number: true Cannot set properties of undefined (setting \'0\')',
  'undefined set number strictly: true Cannot set properties of undefined (setting \'7\')',
  'undefined set text: true Cannot set properties of undefined (setting \'key\')',
  'undefined set symbol: true Cannot set properties of undefined (setting \'Symbol(tag)\')',
  'undefined set wide: true Cannot set properties of undefined (setting \'ключ\')',
  'undefined set length: true Cannot set properties of undefined (setting \'length\')',
  'undefined add: true Cannot read properties of undefined (reading \'count\')',
  'undefined count: true Cannot read properties of undefined (reading \'count\')',
  'undefined or: true Cannot read properties of undefined (reading \'count\')',
  'undefined call: true Cannot read properties of undefined (reading \'call\')',
  'undefined push: true Cannot read properties of undefined (reading \'push\')',
  'undefined call with a call: true Cannot read properties of undefined (reading \'push\')',
  'undefined call number: true Cannot read properties of undefined (reading \'0\')',
  'undefined call text: true Cannot read properties of undefined (reading \'key\')',
  'undefined call symbol: true Cannot read properties of undefined (reading \'Symbol(tag)\')',
  'undefined toString: true Cannot read properties of undefined (reading \'toString\')',
  'undefined map: true Cannot read properties of undefined (reading \'map\')',
  'undefined maybe: nothing undefined',
  'undefined template: true Cannot read properties of undefined (reading \'tag\')',
  'undefined new: true Cannot read properties of undefined (reading \'Thing\')',
  'undefined typeof: true Cannot read properties of undefined (reading \'x\')',
  'undefined delete: true Cannot convert undefined or null to object',
  'undefined delete number: true Cannot convert undefined or null to object',
  'in a list name: true Cannot read properties of null (reading \'name\')',
  'in a list deeper: true Cannot read properties of null (reading \'a\')',
  'in a list length: true Cannot read properties of null (reading \'length\')',
  'in a list quoted: true Cannot read properties of null (reading \'two words\')',
  'in a list number: true Cannot read properties of null (reading \'0\')',
  'in a list negative: true Cannot read properties of null (reading \'-1.5\')',
  'in a list known later: true Cannot read properties of null (reading \'7\')',
  'in a list fraction: true Cannot read properties of null (reading \'0.5\')',
  'in a list text: true Cannot read properties of null (reading \'key\')',
  'in a list symbol: true Cannot read properties of null (reading \'Symbol(tag)\')',
  'in a list symbol without a name: true Cannot read properties of null (reading \'Symbol()\')',
  'in a list symbol of the language: true Cannot read properties of null (reading \'Symbol(Symbol.toStringTag)\')',
  'in a list bigint: true Cannot read properties of null (reading \'5\')',
  'in a list list as a name: true Cannot read properties of null',
  'in a list null as a name: true Cannot read properties of null (reading \'null\')',
  'in a list undefined as a name: true Cannot read properties of null (reading \'undefined\')',
  'in a list true: true Cannot read properties of null (reading \'true\')',
  'in a list wide: true Cannot read properties of null (reading \'ключ\')',
  'in a list accented: true Cannot read properties of null (reading \'é\')',
  'in a list quote: true Cannot read properties of null (reading \'it\'s\')',
  'in a list empty: true Cannot read properties of null (reading \'\')',
  'in a list set: true Cannot set properties of null (setting \'name\')',
  'in a list set strictly: true Cannot set properties of null (setting \'name\')',
  'in a list set number: true Cannot set properties of null (setting \'0\')',
  'in a list set number strictly: true Cannot set properties of null (setting \'7\')',
  'in a list set text: true Cannot set properties of null (setting \'key\')',
  'in a list set symbol: true Cannot set properties of null (setting \'Symbol(tag)\')',
  'in a list set wide: true Cannot set properties of null (setting \'ключ\')',
  'in a list set length: true Cannot set properties of null (setting \'length\')',
  'in a list add: true Cannot read properties of null (reading \'count\')',
  'in a list count: true Cannot read properties of null (reading \'count\')',
  'in a list or: true Cannot read properties of null (reading \'count\')',
  'in a list call: true Cannot read properties of null (reading \'call\')',
  'in a list push: true Cannot read properties of null (reading \'push\')',
  'in a list call with a call: true Cannot read properties of null (reading \'push\')',
  'in a list call number: true Cannot read properties of null (reading \'0\')',
  'in a list call text: true Cannot read properties of null (reading \'key\')',
  'in a list call symbol: true Cannot read properties of null (reading \'Symbol(tag)\')',
  'in a list toString: true Cannot read properties of null (reading \'toString\')',
  'in a list map: true Cannot read properties of null (reading \'map\')',
  'in a list maybe: nothing undefined',
  'in a list template: true Cannot read properties of null (reading \'tag\')',
  'in a list new: true Cannot read properties of null (reading \'Thing\')',
  'in a list typeof: true Cannot read properties of null (reading \'x\')',
  'in a list delete: true Cannot convert undefined or null to object',
  'in a list delete number: true Cannot convert undefined or null to object',
  'past a list name: true Cannot read properties of undefined (reading \'name\')',
  'past a list deeper: true Cannot read properties of undefined (reading \'a\')',
  'past a list length: true Cannot read properties of undefined (reading \'length\')',
  'past a list quoted: true Cannot read properties of undefined (reading \'two words\')',
  'past a list number: true Cannot read properties of undefined (reading \'0\')',
  'past a list negative: true Cannot read properties of undefined (reading \'-1.5\')',
  'past a list known later: true Cannot read properties of undefined (reading \'7\')',
  'past a list fraction: true Cannot read properties of undefined (reading \'0.5\')',
  'past a list text: true Cannot read properties of undefined (reading \'key\')',
  'past a list symbol: true Cannot read properties of undefined (reading \'Symbol(tag)\')',
  'past a list symbol without a name: true Cannot read properties of undefined (reading \'Symbol()\')',
  'past a list symbol of the language: true Cannot read properties of undefined (reading \'Symbol(Symbol.toStringTag)\')',
  'past a list bigint: true Cannot read properties of undefined (reading \'5\')',
  'past a list list as a name: true Cannot read properties of undefined',
  'past a list null as a name: true Cannot read properties of undefined (reading \'null\')',
  'past a list undefined as a name: true Cannot read properties of undefined (reading \'undefined\')',
  'past a list true: true Cannot read properties of undefined (reading \'true\')',
  'past a list wide: true Cannot read properties of undefined (reading \'ключ\')',
  'past a list accented: true Cannot read properties of undefined (reading \'é\')',
  'past a list quote: true Cannot read properties of undefined (reading \'it\'s\')',
  'past a list empty: true Cannot read properties of undefined (reading \'\')',
  'past a list set: true Cannot set properties of undefined (setting \'name\')',
  'past a list set strictly: true Cannot set properties of undefined (setting \'name\')',
  'past a list set number: true Cannot set properties of undefined (setting \'0\')',
  'past a list set number strictly: true Cannot set properties of undefined (setting \'7\')',
  'past a list set text: true Cannot set properties of undefined (setting \'key\')',
  'past a list set symbol: true Cannot set properties of undefined (setting \'Symbol(tag)\')',
  'past a list set wide: true Cannot set properties of undefined (setting \'ключ\')',
  'past a list set length: true Cannot set properties of undefined (setting \'length\')',
  'past a list add: true Cannot read properties of undefined (reading \'count\')',
  'past a list count: true Cannot read properties of undefined (reading \'count\')',
  'past a list or: true Cannot read properties of undefined (reading \'count\')',
  'past a list call: true Cannot read properties of undefined (reading \'call\')',
  'past a list push: true Cannot read properties of undefined (reading \'push\')',
  'past a list call with a call: true Cannot read properties of undefined (reading \'push\')',
  'past a list call number: true Cannot read properties of undefined (reading \'0\')',
  'past a list call text: true Cannot read properties of undefined (reading \'key\')',
  'past a list call symbol: true Cannot read properties of undefined (reading \'Symbol(tag)\')',
  'past a list toString: true Cannot read properties of undefined (reading \'toString\')',
  'past a list map: true Cannot read properties of undefined (reading \'map\')',
  'past a list maybe: nothing undefined',
  'past a list template: true Cannot read properties of undefined (reading \'tag\')',
  'past a list new: true Cannot read properties of undefined (reading \'Thing\')',
  'past a list typeof: true Cannot read properties of undefined (reading \'x\')',
  'past a list delete: true Cannot convert undefined or null to object',
  'past a list delete number: true Cannot convert undefined or null to object',
  'deep: true Cannot read properties of undefined (reading \'c\')',
  'deep set: true Cannot set properties of undefined (setting \'c\')',
  'nested pattern: true Cannot read properties of undefined (reading \'c\')',
  'list pattern: true Cannot read properties of null (reading \'c\')',
  'keys of null: true Cannot convert undefined or null to object',
  'values of null: true Cannot convert undefined or null to object',
  'entries of null: true Cannot convert undefined or null to object',
  'assign to null: true Cannot convert undefined or null to object',
  'prototype of null: true Cannot convert undefined or null to object',
  'names of null: true Cannot convert undefined or null to object',
  'symbols of null: true Cannot convert undefined or null to object',
  'descriptor of null: true Cannot convert undefined or null to object',
  'descriptors of null: true Cannot convert undefined or null to object',
  'hasOwn of null: true Cannot convert undefined or null to object',
  'hasOwnProperty of null: true Cannot convert undefined or null to object',
  'keys of undefined: true Cannot convert undefined or null to object',
  'values of undefined: true Cannot convert undefined or null to object',
  'entries of undefined: true Cannot convert undefined or null to object',
  'assign to undefined: true Cannot convert undefined or null to object',
  'prototype of undefined: true Cannot convert undefined or null to object',
  'names of undefined: true Cannot convert undefined or null to object',
  'symbols of undefined: true Cannot convert undefined or null to object',
  'descriptor of undefined: true Cannot convert undefined or null to object',
  'descriptors of undefined: true Cannot convert undefined or null to object',
  'hasOwn of undefined: true Cannot convert undefined or null to object',
  'hasOwnProperty of undefined: true Cannot convert undefined or null to object',
  'new prototype of null: true Object.setPrototypeOf called on null or undefined',
  'set prototype of null: true set Object.prototype.__proto__ called on null or undefined',
  'isPrototypeOf of null: true Cannot convert undefined or null to object',
  'list from null: true object null is not iterable (cannot read property Symbol(Symbol.iterator))',
  'trim of null: true String.prototype.trim called on null or undefined',
  'characters of null: true String.prototype[Symbol.iterator] called on null or undefined',
  'toFixed of null: true Number.prototype.toFixed requires that \'this\' be a Number',
  'new prototype of undefined: true Object.setPrototypeOf called on null or undefined',
  'set prototype of undefined: true set Object.prototype.__proto__ called on null or undefined',
  'isPrototypeOf of undefined: true Cannot convert undefined or null to object',
  'list from undefined: true undefined is not iterable (cannot read property Symbol(Symbol.iterator))',
  'trim of undefined: true String.prototype.trim called on null or undefined',
  'characters of undefined: true String.prototype[Symbol.iterator] called on null or undefined',
  'toFixed of undefined: true Number.prototype.toFixed requires that \'this\' be a Number'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
