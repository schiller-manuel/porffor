// what extends WeakMap and WeakSet is filled by its own set and add, the rest of the program by the language's
const said = [], say = x => { said.push(x); };
class Counted extends WeakSet {
  static count = 0;
  add(x) { Counted.count++; return super.add(x); }
}
class Doubled extends WeakMap {
  set(k, v) { say('set ' + v); return super.set(k, v * 2); }
}
class Same extends WeakMap {}
class Deeper extends Doubled {
  constructor(list) { super(list); this.done = true; }
  set(k, v) { return super.set(k, v + 1); }
}
const objects = JSON.parse('[{"n":1},{"n":2},{"n":3}]'), [ a, b, c ] = objects, pairs = objects.map(x => [ x, x.n ]);
const values = m => objects.map(x => m.get(x)).join(' '), kept = s => objects.map(x => s.has(x)).join(' ');

const counted = new Counted(objects.slice(1));
say(kept(counted) + ' ' + Counted.count + ' ' + (counted instanceof Counted));
say(kept(new Counted()) + ' ' + Counted.count);
say(values(new Doubled(pairs)));
say(values(new Same(pairs)) + ' ' + (new Same(pairs) instanceof Same));
const deeper = new Deeper(pairs.slice(0, 2));
say(values(deeper) + ' ' + deeper.done);
say(values(new WeakMap(pairs)) + ' ' + kept(new WeakSet(objects)));
say(values(Reflect.construct(WeakMap, [ pairs ], Doubled)));
for (const Kind of [ Counted, WeakSet, Doubled, Same, WeakMap ]) say(Kind.name + ' ' + (Object.getPrototypeOf(new Kind([])) === Kind.prototype));

const want = [
  'false true true 2 true', 'false false false 2', 'set 1', 'set 2', 'set 3', '2 4 6', '1 2 3 true', 'set 2', 'set 3', '4 6  true', '1 2 3 true true true', 'set 1', 'set 2', 'set 3', '2 4 6',
  'Counted true', 'WeakSet true', 'Doubled true', 'Same true', 'WeakMap true'
].join('|');
if (said.join('|') !== want) throw new Error('\ngot  ' + said.join('|') + '\nwant ' + want);
console.log('ok');
