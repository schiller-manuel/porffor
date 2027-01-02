// attributes that aren't given stay as they were, also of what the language has
const said = [], say = (...a) => { let s = ''; for (let i = 0; i < a.length; i++) s += (i ? ' ' : '') + String(a[i]); said[said.length] = s; };
const show = (o, k) => { const d = Object.getOwnPropertyDescriptor(o, k); say(String(k), typeof d.value, typeof d.get, typeof d.set, d.writable, d.enumerable, d.configurable); };
const twice = (o, k, a, b) => { Object.defineProperty(o, k, a); show(o, k); Object.defineProperty(o, k, b); show(o, k); };
Object.defineProperty(Map.prototype, 'size', { get() { return 5; } }); show(Map.prototype, 'size');
Object.defineProperty(Map.prototype, 'size', { get() { return 6; } }); show(Map.prototype, 'size');
Object.defineProperty(Set.prototype, 'size', { value: 7 }); show(Set.prototype, 'size');
Object.defineProperty(Array, Symbol.species, { get() { return Map; } }); show(Array, Symbol.species);
Object.defineProperty(Array, Symbol.species, { value: undefined }); show(Array, Symbol.species);
Object.defineProperty(Promise, Symbol.species, { value: undefined }); show(Promise, Symbol.species);
Object.defineProperty(RegExp.prototype, 'flags', { get: () => 'x' }); show(RegExp.prototype, 'flags');
Object.defineProperty(RegExp.prototype, 'source', { enumerable: true }); show(RegExp.prototype, 'source');
Object.defineProperty(Map.prototype, Symbol.toStringTag, { value: 'Mine' }); show(Map.prototype, Symbol.toStringTag); say(String(new Map()));
Object.defineProperty(Map.prototype, Symbol.toStringTag, { value: 'Mine too', writable: true }); show(Map.prototype, Symbol.toStringTag); say(String(new Map()));
Object.defineProperty(Array.prototype, 'map', { value: 5 }); show(Array.prototype, 'map');
Object.defineProperty(Array.prototype, 'flat', { enumerable: true }); show(Array.prototype, 'flat');
Object.defineProperty(Array.prototype, Symbol.iterator, { value: function* () { yield 1; } }); show(Array.prototype, Symbol.iterator); say([ ...[ 5, 6 ] ].join());
Object.defineProperty(Math, 'max', { value: () => 8, enumerable: true }); show(Math, 'max'); say(Math.max(1));
Object.defineProperty(Error, 'stackTraceLimit', { value: 3, writable: true, enumerable: false, configurable: true }); show(Error, 'stackTraceLimit');
Object.defineProperty(ArrayBuffer.prototype, 'byteLength', { get: () => 11, set: undefined, enumerable: true, configurable: true }); show(ArrayBuffer.prototype, 'byteLength');
try { Object.defineProperty(Math, 'PI', { value: 3 }); } catch (e) { say(e.name); } show(Math, 'PI');
try { Object.defineProperty(Array, 'prototype', { value: 3 }); } catch (e) { say(e.name); } show(Array, 'prototype');
Object.defineProperty(Array, 'length', { value: 3 }); show(Array, 'length'); say(Array.length);
Object.defineProperty(Array, 'own', { value: 3 }); show(Array, 'own');
try { Object.defineProperty(Array, 'own', { value: 4 }); } catch (e) { say(e.name); } say(Array.own);
twice(Symbol.prototype, 'description', { get: () => 'd' }, { value: 'e' });
twice(DataView.prototype, 'byteOffset', { get: () => 'd' }, { set() {} });
twice(Date.prototype, Symbol.toPrimitive, { value: () => 'prim' }, { value: () => 'again' }); say(`${new Date(0)}`);
twice(Reflect, 'has', { value: 1 }, { get: () => 2 }); say(Reflect.has);
twice(JSON, Symbol.toStringTag, { value: 1 }, { value: 2 });

const want = [
  'size undefined function undefined undefined false true',
  'size undefined function undefined undefined false true',
  'size number undefined undefined false false true',
  'Symbol(Symbol.species) undefined function undefined undefined false true',
  'Symbol(Symbol.species) undefined undefined undefined false false true',
  'Symbol(Symbol.species) undefined undefined undefined false false true',
  'flags undefined function undefined undefined false true',
  'source undefined function undefined undefined true true',
  'Symbol(Symbol.toStringTag) string undefined undefined false false true',
  '[object Mine]',
  'Symbol(Symbol.toStringTag) string undefined undefined true false true',
  '[object Mine too]',
  'map number undefined undefined true false true',
  'flat function undefined undefined true true true',
  'Symbol(Symbol.iterator) function undefined undefined true false true',
  '1',
  'max function undefined undefined true true true',
  '8',
  'stackTraceLimit number undefined undefined true false true',
  'byteLength undefined function undefined undefined true true',
  'TypeError',
  'PI number undefined undefined false false false',
  'TypeError',
  'prototype object undefined undefined false false false',
  'length number undefined undefined false false true',
  '3',
  'own number undefined undefined false false false',
  'TypeError',
  '3',
  'description undefined function undefined undefined false true',
  'description string undefined undefined false false true',
  'byteOffset undefined function undefined undefined false true',
  'byteOffset undefined function function undefined false true',
  'Symbol(Symbol.toPrimitive) function undefined undefined false false true',
  'Symbol(Symbol.toPrimitive) function undefined undefined false false true',
  'again',
  'has number undefined undefined true false true',
  'has undefined function undefined undefined false true',
  '2',
  'Symbol(Symbol.toStringTag) number undefined undefined false false true',
  'Symbol(Symbol.toStringTag) number undefined undefined false false true'
];
for (let i = 0; i < want.length; i++) if (said[i] !== want[i]) throw new Error(`line ${i + 1}: ${said[i]} instead of ${want[i]}`);
