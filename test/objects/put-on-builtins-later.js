// the same with a prototype put in later, and with assign and defineProperty on unknown objects
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const keep = JSON.parse('{"list":[],"names":["foo","bar","baz"],"n":1}');
const give = x => { keep.list.push(x); return x; };
const d = give(new Date(5)), l = give([ 1, 2, 3 ]), g = give(function g1() {}), e = give(new Date(9)), k = give([ 4 ]), r = give(/x/g);
say(d.foo, l.bar, g.baz, e.foo, k.bar, r.baz, 'foo' in d, 'bar' in l, 'baz' in g);
Object.assign(keep.list[0], JSON.parse('{"foo":1}'));
Object.defineProperty(keep.list[1], keep.names[1], { value: 2 });
Object.defineProperty(keep.list[2], keep.names[2], { get() { return 3; } });
say(d.foo, l.bar, g.baz, e.foo, k.bar, r.baz, 'foo' in d, 'bar' in l, 'baz' in g);
const up = Object.create(Date.prototype, { foo: { value: 'inherited' } });
Object.setPrototypeOf(keep.list[3], up);
Reflect.set(keep.list[4], keep.names[1], 'reflect');
keep.list[5].__proto__ = { baz: 'from proto', __proto__: RegExp.prototype };
say(d.foo, l.bar, g.baz, e.foo, k.bar, r.baz, 'foo' in e, 'bar' in k, 'baz' in r, e.getTime());
Date.prototype[keep.names[2]] = 'all dates'; Array.prototype[keep.names[2]] = 'all lists'; Object.prototype[keep.names[2] + '2'] = 'all';
say(d.baz, l.baz, 'baz' in d, 'baz' in l, d.baz2, r.baz2, 'baz2' in g);

const want = [
  'undefined undefined undefined undefined undefined undefined false false false',
  '1 2 3 undefined undefined undefined true true true',
  '1 2 3 inherited reflect from proto true true true 9',
  'all dates all lists true true all all true'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
