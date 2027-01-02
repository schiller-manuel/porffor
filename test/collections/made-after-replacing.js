// new sets and maps notice whatever happened to add and set since the last ones were made
const { add } = Set.prototype, { set } = Map.prototype;
const make = JSON.parse('[1]').map(() => ({ set: x => new Set(x), map: x => new Map(x), sets: Set.prototype, maps: Map.prototype, add: 'add', put: 'set' }))[0];
const list = [ 1, 2, 2 ], pairs = [ [ 1, 2 ], [ 3, 4 ] ];
let asked = '';
const made = () => {
  asked = '';
  return [ () => make.set(list), () => make.map(pairs) ].map(f => {
    try { return [ ...f() ].join(' '); } catch (e) { return e.name; }
  }).join('|') + asked;
};
const check = (what, change, want) => {
  change();
  for (let i = 0; i < 3; i++) {
    const got = made();
    if (got !== want) throw new Error(`${what}, ${i}: got ${got}, want ${want}`);
  }
};
const define = (o, key, how) => Object.defineProperty(o, key, { configurable: true, ...how });
const plain = '1 2|1,2 3,4', own = '10 20|1,20 3,40', none = 'TypeError|TypeError';
const more = function (x) { return add.call(this, x * 10); }, put = function (k, v) { return set.call(this, k, v * 10); };
const back = () => { Set.prototype.add = add; Map.prototype.set = set; };

check('nothing', () => {}, plain);
check('written', () => { Set.prototype.add = more; Map.prototype.set = put; }, own);
check('written back', back, plain);
for (let i = 0; i < 20000; i++) {
  Set.prototype.add = i;
  let made = '';
  try { made = make.set(list); } catch {}
  if (made) throw new Error(i + ' is no function');
}
check('back from numbers', back, plain);
const extend = n => { for (let i = 0; i < n; i++) Set.prototype['s' + i] = Map.prototype['m' + i] = i; };
const shrink = n => { back(); for (let i = 0; i < n; i++) { delete Set.prototype['s' + i]; delete Map.prototype['m' + i]; } };
for (const n of [ 1, 20, 0, 300 ]) {
  check('among ' + n, () => extend(n), plain);
  check('written among ' + n, () => { Set.prototype.add = more; Map.prototype.set = put; }, own);
  check('without the ' + n, () => shrink(n), plain);
  if (n === 1 || n === 20) continue;
  extend(n);
  check('only one', () => { Map.prototype.set = put; }, '1 2|1,20 3,40');
  check('only the other', () => { back(); Set.prototype.add = more; }, '10 20|1,2 3,4');
  check('back again', back, plain);
  check('written by name', () => { make.sets[make.add] = more; make.maps[make.put] = put; }, own);
  check('no functions', () => { Set.prototype.add = 5; Map.prototype.set = {}; }, none);
  check('undefined', () => { Set.prototype.add = undefined; Map.prototype.set = null; }, none);
  check('back from nothing', back, plain);
  check('defined', () => { define(Set.prototype, 'add', { value: more }); define(Map.prototype, 'set', { value: put }); }, own);
  check('defined back', () => { define(Set.prototype, 'add', { value: add }); define(Map.prototype, 'set', { value: set }); }, plain);
  check('getters', () => {
    define(Set.prototype, 'add', { get() { asked += ' add'; return more; } });
    define(Map.prototype, 'set', { get() { asked += ' set'; return put; } });
  }, own + ' add set');
  check('getters of the same', () => {
    define(Set.prototype, 'add', { get() { asked += ' add'; return add; } });
    define(Map.prototype, 'set', { get() { asked += ' set'; return set; } });
  }, plain + ' add set');
  check('gone', () => { delete Set.prototype.add; delete Map.prototype.set; }, none);
  check('inherited', () => { Object.prototype.add = more; Object.prototype.set = put; }, own);
  check('in front of those', back, plain);
  delete Object.prototype.add;
  delete Object.prototype.set;
  check('each other\'s', () => { Set.prototype.add = set; Map.prototype.set = add; }, none);
  check('at the end', () => shrink(n), plain);
}

// what was found first is called to the end, also when it makes others itself
const same = (what, got, want) => { if (got !== want) throw new Error(`${what}: got ${got}, want ${want}`); };
const all = x => [ ...x ].join(' ');
const steps = function* () { yield 1; Set.prototype.add = more; yield 2; };
same('replaced meanwhile', all(make.set(steps())), '1 2');
same('from then on', all(make.set(list)), '10 20');
const backwards = function* () { yield 1; back(); yield 2; };
same('put back meanwhile', all(make.set(backwards())), '10 20');
same('from then on again', all(make.set(list)), '1 2');
let depth = 0;
Set.prototype.add = function (x) { return add.call(this, depth++ < 2 ? all(make.set([ x, x + 1 ])) : x); };
same('made in between', all(make.set([ 1, 5 ])), '1 2 2 5');
back();
same('at last', made(), plain);

class More extends Set { add(x) { return super.add(x + 1); } }
class Same extends Set {}
const build = JSON.parse('[1]').map(() => ({ new: (C, x) => new C(x), as: (C, x, D) => Reflect.construct(C, x, D) }))[0];
for (let i = 0; i < 2; i++) {
  same('subclasses', [ More, Same, Set, More ].map(C => all(build.new(C, list))).join('|'), '2 3|1 2|1 2|2 3');
  same('made as others', [ More, Same, Array ].map(C => { try { return all(Set.prototype.values.call(build.as(Set, [ list ], C))); } catch (e) { return e.name; } }).join('|'), '2 3|1 2|TypeError');
}
console.log('ok');
