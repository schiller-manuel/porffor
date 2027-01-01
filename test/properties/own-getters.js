// what a program puts in front of the getters of the language, or in their place: size, source, flags, byteLength …
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };
const fails = (f, what) => { try { f(); } catch (e) { eq(e.constructor, TypeError, what); return; } throw new Error(what + ': did not throw'); };
const never = () => Math.random() > 2, any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const n = Number(process.argv[30] ?? 3);

// properties of one object
{ const x = new Map([ [ 1, 2 ] ]); Object.defineProperty(x, 'size', { value: 'mine' }); eq(x.size, 'mine', 'own size'); eq(new Map([ [ 1, 2 ] ]).size, 1, 'size of another'); }
{ const x = new Set([ 1, 2 ]); Object.defineProperty(x, 'size', { get() { return 'got ' + this.has(2); } }); eq(x.size, 'got true', 'own getter for size'); eq(new Set([ 1 ]).size, 1, 'size of another set'); }
{ const x = any(new Map([ [ 1, 2 ] ])); Object.defineProperty(x, 'size', { value: 'mine' }); eq(x.size, 'mine', 'own size of an unknown one'); eq(any(new Map).size, 0, 'size of an unknown one'); }
{ const x = any(new Set([ 1 ])); Object.defineProperty(x, any('size'), { value: 'mine' }); eq(x.size, 'mine', 'own size under an unknown name'); }
{ const x = /a/g; Object.defineProperty(x, 'flags', { value: 'mine' }); eq(x.flags + x.source, 'minea', 'own flags'); }
{ const x = new RegExp('b' + n); Object.defineProperty(x, 'source', { get: () => 'mine' }); eq(x.source + x.flags, 'mine', 'own source'); }
{ const x = new DataView(new ArrayBuffer(8)); Object.defineProperty(x, 'byteLength', { value: 'mine' }); eq(x.byteLength, 'mine', 'own byteLength of a view'); eq(x.byteOffset, 0, 'its offset'); }
{ const x = new ArrayBuffer(8); Object.defineProperty(x, 'byteLength', { value: 'mine' }); eq(x.byteLength, 'mine', 'own byteLength of a buffer'); eq(new ArrayBuffer(8).byteLength, 8, 'of another buffer'); }
{ const x = new Map; fails(() => { 'use strict'; x.size = 5; }, 'an assignment to size'); eq(x.size, 0, 'size after an assignment'); }

// classes made from them
{
  class M extends Map { get size() { return 'own ' + super.size; } }
  class S extends Set { size = 'field'; }
  class R extends RegExp { get flags() { return 'own'; } get source() { return 'own'; } }
  class B extends ArrayBuffer { get byteLength() { return 'own'; } }
  class V extends DataView { get byteLength() { return 'own'; } }
  const all = [ new M([ [ 1, 2 ] ]), new S([ 1 ]), new Map, new Set([ 1, 2 ]) ];
  eq(all.map(x => x.size).join(), 'own 1,field,0,2', 'size in classes');
  eq(new M([ [ 1, 2 ] ]).size, 'own 1', 'size in a class');
  eq(new S([ 1 ]).size, 'field', 'size as a field');
  const r = new R('a', 'g');
  eq(r.flags + r.source + r.global, 'ownowntrue', 'flags and source in a class');
  eq(new B(8).byteLength, 'own', 'byteLength of a buffer in a class');
  eq(new V(new ArrayBuffer(8)).byteLength, 'own', 'byteLength of a view in a class');
}

// other prototypes, that lead to the getter or don't
{ const x = new Map([ [ 1, 2 ] ]); Object.setPrototypeOf(x, null); eq(x.size, undefined, 'a map without prototype'); eq(Map.prototype.get.call(x, 1), 2, 'and what is in it'); }
{ const x = new Set([ 1 ]); Object.setPrototypeOf(x, Object.create(Set.prototype)); eq(x.size + ' ' + x.has(1), '1 true', 'a set further down'); }
{ const x = new Set([ 1 ]); Object.setPrototypeOf(x, Object.create(Set.prototype, { size: { value: 'above' } })); eq(x.size, 'above', 'a set below another size'); }
{ const x = any(new Map); Object.setPrototypeOf(x, null); eq(x.size, undefined, 'an unknown map without prototype'); }
{ const x = any(/a/g); Object.setPrototypeOf(x, { flags: 'above' }); eq(x.flags + x.source, 'aboveundefined', 'an unknown regexp'); }
{
  const x = /c/g, y = /d/m, z = /e/s, list = [ x, y, z ], flagged = r => [ r.source, r.flags ].join();
  Object.setPrototypeOf(x, Object.create(RegExp.prototype));
  Object.setPrototypeOf(y, { source: 'above', get flags() { return 'x' + this.lastIndex; } });
  eq(flagged(list[n - 3]), 'c,g', 'a regexp further down');
  eq(flagged(list[n - 2]), 'above,x0', 'a regexp below other names');
  eq(flagged(list[n - 1]), 'e,s', 'a regexp as they are');
  eq(list[n - 3].test('abc') + ' ' + (list[n - 3] instanceof RegExp) + ' ' + list[n - 2].test, 'true true undefined', 'and their methods');
}

// other getters in the language's own objects
{
  const size = Object.getOwnPropertyDescriptor(Map.prototype, 'size'), flags = Object.getOwnPropertyDescriptor(RegExp.prototype, 'flags');
  const m = new Map([ [ 1, 2 ] ]), r = /a+/g;
  Object.defineProperty(Map.prototype, 'size', { get() { return 'changed ' + size.get.call(this); }, configurable: true });
  Object.defineProperty(RegExp.prototype, 'flags', { get() { return 'not ' + flags.get.call(this); }, configurable: true });
  eq(m.size + ', ' + any(m).size + ', ' + new Set([ 1 ]).size, 'changed 1, changed 1, 1', 'another getter for size');
  eq(r.flags + ', ' + any(r).flags + ', ' + /z/i.flags, 'not g, not g, not i', 'another getter for flags');
  Object.defineProperty(Map.prototype, 'size', size);
  Object.defineProperty(RegExp.prototype, 'flags', flags);
  eq(m.size + any(m).size + r.flags + any(r).flags, '2gg', 'the old ones again');
  delete Set.prototype.size;
  eq(new Set([ 1 ]).size + ' ' + any(new Set).size + ' ' + m.size, 'undefined undefined 1', 'size deleted');
}
