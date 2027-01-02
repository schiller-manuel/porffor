// what union and the others ask another set for, and that this is noticed when it isn't the language's
const assert = (ok, what) => { if (!ok) throw new Error(what); };
const equal = (x, y, what) => { if (x !== y) throw new Error(`${what}: ${x} instead of ${y}`); };
let log = [];
const said = () => { const text = log.join(' '); log = []; return text; };
const list = s => [ ...s ].join();
const names = [ 'union', 'intersection', 'difference', 'symmetricDifference', 'isSubsetOf', 'isSupersetOf', 'isDisjointFrom' ];
const three = JSON.parse('[1,2,3]'), two = JSON.parse('[2,9]');
const fails = (f, type, what) => { try { f(); } catch (e) { assert(e instanceof type, `${what}: ${e}`); return; } throw new Error(what + ' is fine'); };

// everything is read once, in this order, before anything is called
const like = members => ({
  get size() { log.push('size'); return { valueOf() { log.push('number'); return members.length; } }; },
  get has() { log.push('has'); return x => { log.push('has:' + x); return members.includes(x); }; },
  get keys() {
    log.push('keys');
    return function () {
      log.push('keys:');
      let i = 0;
      return {
        get next() { log.push('next'); return () => { log.push('next:'); return i < members.length ? { done: false, value: members[i++] } : { done: true }; }; },
        return() { log.push('return:'); return {}; }
      };
    };
  }
});
const read = 'size number has keys';
{
  const a = new Set(three), b = like(two);
  equal(list(a.union(b)), '1,2,3,9', 'union'); equal(said(), read + ' keys: next next: next: next:', 'union asks');
  equal(list(a.intersection(b)), '2', 'intersection'); equal(said(), read + ' keys: next next: next: next:', 'intersection asks');
  equal(list(new Set([ 9, 2 ]).intersection(b)), '9,2', 'intersection'); equal(said(), read + ' has:9 has:2', 'intersection with as many asks');
  equal(list(a.difference(b)), '1,3', 'difference'); equal(said(), read + ' keys: next next: next: next:', 'difference asks');
  equal(list(new Set([ 9 ]).difference(b)), '', 'difference'); equal(said(), read + ' has:9', 'difference with more asks');
  equal(list(a.symmetricDifference(b)), '1,3,9', 'symmetricDifference'); equal(said(), read + ' keys: next next: next: next:', 'symmetricDifference asks');
  equal(a.isSubsetOf(b), false, 'isSubsetOf'); equal(said(), read, 'isSubsetOf asks');
  equal(new Set([ 9 ]).isSubsetOf(b), true, 'isSubsetOf'); equal(said(), read + ' has:9', 'isSubsetOf with more asks');
  equal(a.isSupersetOf(b), false, 'isSupersetOf'); equal(said(), read + ' keys: next next: next: return:', 'isSupersetOf asks');
  equal(a.isDisjointFrom(b), false, 'isDisjointFrom'); equal(said(), read + ' keys: next next: return:', 'isDisjointFrom asks');
}

// sets with something of their own
class Loud extends Set {
  has(x) { log.push('has:' + x); return super.has(x); }
}
class Listed extends Set {
  keys() { log.push('keys:'); return [ 1, 7 ][Symbol.iterator](); }
}
class Sized extends Set {
  get size() { log.push('size'); return super.size; }
}
class Plain extends Set {}
{
  const a = new Set(three);
  equal(list(a.intersection(new Loud([ 3, 1, 5, 6 ]))), '1,3', 'own has'); equal(said(), 'has:1 has:2 has:3', 'own has is called');
  equal(list(a.union(new Loud([ 3, 5 ]))), '1,2,3,5', 'own has, not needed'); equal(said(), '', 'own has is not called');
  equal(list(a.union(new Listed([ 8 ]))), '1,2,3,7', 'own keys'); equal(said(), 'keys:', 'own keys is called');
  equal(a.isDisjointFrom(new Listed([ 8 ])), false, 'own keys'); equal(said(), 'keys:', 'own keys is called');
  equal(list(a.difference(new Sized([ 3, 4 ]))), '1,2', 'own size'); equal(said(), 'size', 'own size is asked');
  equal(list(a.symmetricDifference(new Plain([ 3, 4 ]))), '1,2,4', 'subclass');
  const u = new Plain(three).union(new Plain([ 4 ]));
  assert(!(u instanceof Plain) && Object.getPrototypeOf(u) === Set.prototype, 'a set, no subclass');
  // the own methods of the first one don't count
  equal(list(new Loud(three).union(new Set(two))), '1,2,3,9', 'own has of the first'); equal(new Listed(three).isSupersetOf(new Set([ 1 ])), true, 'own keys of the first'); equal(said(), '', 'not asked');
}
{
  const a = new Set(three), b = new Set([ 3, 4, 5, 6 ]);
  b.label = 'something else';
  equal(list(a.intersection(b)), '3', 'another property');
  b.has = x => x === 1;
  equal(list(a.intersection(b)), '1', 'has of a set');
  delete b.has;
  equal(list(a.intersection(b)), '3', 'has of a set deleted');
  Object.defineProperty(b, 'keys', { configurable: true, value: () => [ 2, 7 ].values() });
  equal(list(a.union(b)), '1,2,3,7', 'keys of a set');
  delete b.keys;
  // it is believed how many it has
  const few = new Set([ 3, 4 ]), many = new Set([ 3, 4, 5, 6, 7 ]);
  for (const [ value, less, more ] of [ [ 1, false, true ], [ 4, true, true ], [ 100, true, false ] ]) {
    Object.defineProperty(b, 'size', { configurable: true, value });
    equal(few.isSubsetOf(b), less, `less than ${value}`); equal(many.isSupersetOf(b), more, `more than ${value}`);
  }
  Object.defineProperty(b, 'size', { configurable: true, value: NaN });
  fails(() => a.union(b), TypeError, 'NaN members');
  Object.defineProperty(b, 'size', { configurable: true, value: -1 });
  fails(() => a.union(b), RangeError, 'less than no members');
}
// what they change while they are asked
{
  const a = new Set(three), b = new Set([ 3 ]);
  Object.defineProperty(b, 'size', { get() { a.add(10); b.add(11); return 2; } });
  equal(list(a.union(b)), '1,2,3,10,11', 'more members while asked');
  const c = new Set(three), d = new Set([ 3, 4, 5, 6 ]);
  Object.defineProperty(d, 'has', { get() { c.delete(3); c.add(5); return Set.prototype.has; } });
  equal(list(c.intersection(d)), '5', 'other members while asked');
}
// maps
{
  const a = new Set(three), m = new Map([ [ 2, 'two' ], [ 9, 'nine' ] ]);
  equal(list(a.union(m)), '1,2,3,9', 'union with a map'); equal(list(a.intersection(m)), '2', 'intersection with a map');
  equal(a.isSupersetOf(new Map([ [ 1, 0 ] ])), true, 'more than a map'); equal(new Set([ 9 ]).isSubsetOf(m), true, 'less than a map');
  m.has = () => true;
  equal(list(new Set([ 5 ]).intersection(m)), '5', 'has of a map');
}
// nothing else is a set
{
  const a = new Set(three), b = new Set(two);
  for (const name of names) {
    for (const x of [ undefined, null, 5, 'text', [ 1 ], {}, { size: 1 }, { size: 1, has() {} }, { size: 1, has() {}, keys: 5 }, { size: 'x', has() {}, keys() {} }, new WeakSet() ]) fails(() => a[name](x), TypeError, `${name} of ${String(x)}`);
    fails(() => a[name]({ size: -2, has() {}, keys() {} }), RangeError, name + ' with a size below 0');
    for (const x of [ undefined, {}, [], new Map(), new WeakSet(), Set.prototype ]) fails(() => Set.prototype[name].call(x, b), TypeError, `${name} on ${typeof x}`);
    fails(() => a[name]({ size: 1, has: undefined, keys() {} }), TypeError, name);
    equal(Set.prototype[name].length, 1, name);
  }
  equal(list(a) + ' ' + list(b), '1,2,3 2,9', 'nothing changed');
}

console.log('ok');
