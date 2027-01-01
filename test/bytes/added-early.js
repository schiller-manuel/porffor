// typed arrays, buffers and promises made while compiling, with something added to them that is only used at runtime
const said = [], say = (...x) => said.push(x.join(' ')), uses = [];
{
  const o = new Uint8Array(4);
  let n = 0;
  Object.defineProperty(o, 'more', { get() { return { a: 7 + n++ }; } });
  uses.push(() => say('bytes', 'getter', o.more.a, n));
}
{
  const o = new Uint8Array(4);
  let got = null;
  Object.defineProperty(o, 'more', { set(x) { got = x; } });
  uses.push(i => { o.more = { a: i }; say('bytes', 'setter', got.a); });
}
{
  const o = new Uint8Array(4);
  Object.defineProperty(o, 'constructor', { get() { return { name: 'mine' }; } });
  uses.push(() => say('bytes', 'constructor', o.constructor.name));
}
{
  const o = new Uint8Array(4);
  Object.setPrototypeOf(o, { __proto__: Object.getPrototypeOf(o), extra(x) { return { x: x.v }; }, get first() { return Object.keys(this).length; } });
  uses.push(i => say('bytes', 'prototype', o.extra({ v: i }).x, o.first));
}
{
  const o = new Float64Array([ 1.5, 2 ]);
  let n = 0;
  Object.defineProperty(o, 'more', { get() { return { a: 7 + n++ }; } });
  uses.push(() => say('doubles', 'getter', o.more.a, n));
}
{
  const o = new Float64Array([ 1.5, 2 ]);
  let got = null;
  Object.defineProperty(o, 'more', { set(x) { got = x; } });
  uses.push(i => { o.more = { a: i }; say('doubles', 'setter', got.a); });
}
{
  const o = new Float64Array([ 1.5, 2 ]);
  Object.defineProperty(o, 'constructor', { get() { return { name: 'mine' }; } });
  uses.push(() => say('doubles', 'constructor', o.constructor.name));
}
{
  const o = new Float64Array([ 1.5, 2 ]);
  Object.setPrototypeOf(o, { __proto__: Object.getPrototypeOf(o), extra(x) { return { x: x.v }; }, get first() { return Object.keys(this).length; } });
  uses.push(i => say('doubles', 'prototype', o.extra({ v: i }).x, o.first));
}
{
  const o = new ArrayBuffer(8);
  let n = 0;
  Object.defineProperty(o, 'more', { get() { return { a: 7 + n++ }; } });
  uses.push(() => say('buffer', 'getter', o.more.a, n));
}
{
  const o = new ArrayBuffer(8);
  let got = null;
  Object.defineProperty(o, 'more', { set(x) { got = x; } });
  uses.push(i => { o.more = { a: i }; say('buffer', 'setter', got.a); });
}
{
  const o = new ArrayBuffer(8);
  Object.defineProperty(o, 'constructor', { get() { return { name: 'mine' }; } });
  uses.push(() => say('buffer', 'constructor', o.constructor.name));
}
{
  const o = new ArrayBuffer(8);
  Object.setPrototypeOf(o, { __proto__: Object.getPrototypeOf(o), extra(x) { return { x: x.v }; }, get first() { return Object.keys(this).length; } });
  uses.push(i => say('buffer', 'prototype', o.extra({ v: i }).x, o.first));
}
{
  const o = new DataView(new ArrayBuffer(8));
  let n = 0;
  Object.defineProperty(o, 'more', { get() { return { a: 7 + n++ }; } });
  uses.push(() => say('view', 'getter', o.more.a, n));
}
{
  const o = new DataView(new ArrayBuffer(8));
  let got = null;
  Object.defineProperty(o, 'more', { set(x) { got = x; } });
  uses.push(i => { o.more = { a: i }; say('view', 'setter', got.a); });
}
{
  const o = new DataView(new ArrayBuffer(8));
  Object.defineProperty(o, 'constructor', { get() { return { name: 'mine' }; } });
  uses.push(() => say('view', 'constructor', o.constructor.name));
}
{
  const o = new DataView(new ArrayBuffer(8));
  Object.setPrototypeOf(o, { __proto__: Object.getPrototypeOf(o), extra(x) { return { x: x.v }; }, get first() { return Object.keys(this).length; } });
  uses.push(i => say('view', 'prototype', o.extra({ v: i }).x, o.first));
}
{
  const o = Promise.resolve('p');
  let n = 0;
  Object.defineProperty(o, 'more', { get() { return { a: 7 + n++ }; } });
  uses.push(() => say('promise', 'getter', o.more.a, n));
}
{
  const o = Promise.resolve('p');
  let got = null;
  Object.defineProperty(o, 'more', { set(x) { got = x; } });
  uses.push(i => { o.more = { a: i }; say('promise', 'setter', got.a); });
}
{
  const o = Promise.resolve('p');
  Object.defineProperty(o, 'constructor', { get() { return { name: 'mine' }; } });
  uses.push(() => say('promise', 'constructor', o.constructor.name));
}
{
  const o = Promise.resolve('p');
  Object.setPrototypeOf(o, { __proto__: Object.getPrototypeOf(o), extra(x) { return { x: x.v }; }, get first() { return Object.keys(this).length; } });
  uses.push(i => say('promise', 'prototype', o.extra({ v: i }).x, o.first));
}
{
  const p = { __proto__: Uint8Array.prototype, name: 'other' }, several = [ new Uint8Array([ 7 ]), Object.setPrototypeOf(new Uint8Array(4), p), new Uint8Array([ 8, 9 ]) ];
  uses.push(() => { for (const x of several) say(x.name, x[0], x.length, x.constructor.name); });
}
{
  const bare = Object.setPrototypeOf(new Uint8Array([ 5, 6 ]), null);
  uses.push(i => say(bare[i], bare.fill));
}
for (let i = 0; i < (process.argv.length > 9 ? 3 : 2); i++) for (const use of uses) use(i);

const want = [
  'bytes getter 7 1',
  'bytes setter 0',
  'bytes constructor mine',
  'bytes prototype 0 4',
  'doubles getter 7 1',
  'doubles setter 0',
  'doubles constructor mine',
  'doubles prototype 0 2',
  'buffer getter 7 1',
  'buffer setter 0',
  'buffer constructor mine',
  'buffer prototype 0 0',
  'view getter 7 1',
  'view setter 0',
  'view constructor mine',
  'view prototype 0 0',
  'promise getter 7 1',
  'promise setter 0',
  'promise constructor mine',
  'promise prototype 0 0',
  ' 7 1 Uint8Array',
  'other 0 4 Uint8Array',
  ' 8 2 Uint8Array',
  '5 ',
  'bytes getter 8 2',
  'bytes setter 1',
  'bytes constructor mine',
  'bytes prototype 1 4',
  'doubles getter 8 2',
  'doubles setter 1',
  'doubles constructor mine',
  'doubles prototype 1 2',
  'buffer getter 8 2',
  'buffer setter 1',
  'buffer constructor mine',
  'buffer prototype 1 0',
  'view getter 8 2',
  'view setter 1',
  'view constructor mine',
  'view prototype 1 0',
  'promise getter 8 2',
  'promise setter 1',
  'promise constructor mine',
  'promise prototype 1 0',
  ' 7 1 Uint8Array',
  'other 0 4 Uint8Array',
  ' 8 2 Uint8Array',
  '6 '
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
