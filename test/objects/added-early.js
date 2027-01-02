// maps, sets and errors made while compiling, with something added to them that is only used at runtime
const said = [], say = (...x) => said.push(x.join(' ')), uses = [];
{
  const o = new Error('e');
  let n = 0;
  Object.defineProperty(o, 'more', { get() { return { a: 7 + n++ }; } });
  uses.push(() => say('error', 'getter', o.more.a, n));
}
{
  const o = new Error('e');
  let got = null;
  Object.defineProperty(o, 'more', { set(x) { got = x; } });
  uses.push(i => { o.more = { a: i }; say('error', 'setter', got.a); });
}
{
  const o = new Error('e');
  Object.defineProperty(o, 'constructor', { get() { return { name: 'mine' }; } });
  uses.push(() => say('error', 'constructor', o.constructor.name));
}
{
  const o = new Error('e');
  Object.setPrototypeOf(o, { __proto__: Object.getPrototypeOf(o), extra(x) { return { x: x.v }; }, get first() { return Object.keys(this).length; } });
  uses.push(i => say('error', 'prototype', o.extra({ v: i }).x, o.first));
}
{
  const o = new Error('e');
  o.toString = () => 'its own';
  uses.push(() => say('error', `${o}`));
}
{
  const o = new Map([ [ 1, { v: 2 } ] ]);
  let n = 0;
  Object.defineProperty(o, 'more', { get() { return { a: 7 + n++ }; } });
  uses.push(() => say('map', 'getter', o.more.a, n));
}
{
  const o = new Map([ [ 1, { v: 2 } ] ]);
  Object.defineProperty(o, 'constructor', { get() { return { name: 'mine' }; } });
  uses.push(() => say('map', 'constructor', o.constructor.name));
}
{
  const o = new Map([ [ 1, { v: 2 } ] ]);
  Object.setPrototypeOf(o, { __proto__: Object.getPrototypeOf(o), extra(x) { return { x: x.v }; }, get first() { return Object.keys(this).length; } });
  uses.push(i => say('map', 'prototype', o.extra({ v: i }).x, o.first));
}
{
  const o = new Set([ 1 ]);
  let n = 0;
  Object.defineProperty(o, 'more', { get() { return { a: 7 + n++ }; } });
  uses.push(() => say('set', 'getter', o.more.a, n));
}
{
  const o = new Set([ 1 ]);
  Object.defineProperty(o, 'constructor', { get() { return { name: 'mine' }; } });
  uses.push(() => say('set', 'constructor', o.constructor.name));
}
{
  const o = new Set([ 1 ]);
  Object.setPrototypeOf(o, { __proto__: Object.getPrototypeOf(o), extra(x) { return { x: x.v }; }, get first() { return Object.keys(this).length; } });
  uses.push(i => say('set', 'prototype', o.extra({ v: i }).x, o.first));
}
{
  const o = new WeakMap();
  let n = 0;
  Object.defineProperty(o, 'more', { get() { return { a: 7 + n++ }; } });
  uses.push(() => say('weak map', 'getter', o.more.a, n));
}
{
  const o = new WeakMap();
  Object.defineProperty(o, 'constructor', { get() { return { name: 'mine' }; } });
  uses.push(() => say('weak map', 'constructor', o.constructor.name));
}
{
  const o = new WeakMap();
  Object.setPrototypeOf(o, { __proto__: Object.getPrototypeOf(o), extra(x) { return { x: x.v }; }, get first() { return Object.keys(this).length; } });
  uses.push(i => say('weak map', 'prototype', o.extra({ v: i }).x, o.first));
}
{
  const p = { __proto__: Map.prototype, name: 'other' }, maps = [ new Map([ [ 1, { v: 3 } ] ]), Object.setPrototypeOf(new Map([ [ 1, { v: 5 } ] ]), p), new Map([ [ 1, { v: 4 } ] ]) ];
  uses.push(() => { for (const x of maps) say(x.name, x.get(1).v, x.constructor.name); });
}
{
  const bare = Object.setPrototypeOf(new Map([ [ 1, 2 ] ]), null);
  uses.push(i => say(bare.get, Map.prototype.get.call(bare, i + 1)));
}
for (let i = 0; i < (process.argv.length > 9 ? 3 : 2); i++) for (const use of uses) use(i);

const want = [
  'error getter 7 1',
  'error setter 0',
  'error constructor mine',
  'error prototype 0 0',
  'error its own',
  'map getter 7 1',
  'map constructor mine',
  'map prototype 0 0',
  'set getter 7 1',
  'set constructor mine',
  'set prototype 0 0',
  'weak map getter 7 1',
  'weak map constructor mine',
  'weak map prototype 0 0',
  ' 3 Map',
  'other 5 Map',
  ' 4 Map',
  ' 2',
  'error getter 8 2',
  'error setter 1',
  'error constructor mine',
  'error prototype 1 0',
  'error its own',
  'map getter 8 2',
  'map constructor mine',
  'map prototype 1 0',
  'set getter 8 2',
  'set constructor mine',
  'set prototype 1 0',
  'weak map getter 8 2',
  'weak map constructor mine',
  'weak map prototype 1 0',
  ' 3 Map',
  'other 5 Map',
  ' 4 Map',
  ' '
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
