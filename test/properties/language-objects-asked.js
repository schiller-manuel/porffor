// asking what objects nobody knows inherit from doesn't change what is known about the language's prototypes,
// and what is done to those that come out of it is seen everywhere
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${String(got)} instead of ${String(want)}`); };
const hide = x => new Proxy({ x }, {}).x;
const up = (o, n) => n ? up(Object.getPrototypeOf(o), n - 1) : o;

// two up from an instance of a class
class Sizes extends Map { constructor() { super(); this.own = 1; } }
class Names extends Set { constructor() { super(); this.own = 2; } }
class Lost extends Error { constructor(text) { super(text); this.own = 3; } }
Object.getPrototypeOf(Object.getPrototypeOf(hide(new Sizes()))).second = 'map';
up(hide(new Names()), 2).second = 'set';
up(hide(new Lost('x')), 2).second = 'error';
check('read from a map', new Map().second, 'map');
check('read from a set', new Set([ 1 ]).second, 'set');
check('read from an error', new Error('y').second, 'error');
check('read from a list', [ 1 ].second, undefined);
check('read from an object', { a: 1 }.second, undefined);

// a copy that inherits from the same, as libraries for data that doesn't change make it
const copied = base => {
  const copy = Object.create(Object.getPrototypeOf(base));
  for (const k of Reflect.ownKeys(base)) {
    const d = Object.getOwnPropertyDescriptor(base, k);
    Object.defineProperty(copy, k, d.get ? { value: base[k], writable: true, enumerable: d.enumerable, configurable: true } : d);
  }
  return copy;
};
class Point {
  constructor(x, y) { this.x = x; this.y = y; }
  get sum() { return this.x + this.y; }
  add(n) { return new Point(this.x + n, this.y + n); }
}
const plain = Object.create(null, { z: { value: 9, enumerable: true } });
for (let i = 0; i < 3; i++) {
  const p = copied(hide(new Point(i, 2)));
  check('a getter of the copy', p.sum, i + 2);
  check('a method of the copy', p.add(1).sum, i + 4);
  check('its class', p instanceof Point, true);
  const o = copied(hide({ a: i, get b() { return this.a + 1; } }));
  check('a copied getter', o.b, i + 1);
  check('a method of all objects', o.hasOwnProperty('b') && !o.hasOwnProperty('toString'), true);
  check('a text of it', String(o), '[object Object]');
  const n = copied(hide(plain));
  check('a copy without prototype', n.z + String(n.toString), '9undefined');
  check('what it inherits from', Object.getPrototypeOf(n), null);
}

// where a getter is, looked for from the object up
const found = (o, k) => {
  for (; o; o = Object.getPrototypeOf(o)) { const d = Object.getOwnPropertyDescriptor(o, k); if (d) return d; }
  return undefined;
};
check('a getter above', found(hide(new Point(4, 5)), 'sum').get.call({ x: 1, y: 2 }), 3);
check('one of the language', found(hide(new Map([ [ 1, 2 ] ])), 'size').get.call(new Map([ [ 1, 2 ], [ 2, 3 ] ])), 2);
check('a method of the language', found(hide([ 3, 4 ]), 'join').value.call([ 5, 6 ], '-'), '5-6');
check('a method of a number', found(hide(5), 'toFixed').value.call(1.25, 1), '1.3');
check('nothing', found(hide('text'), 'second'), undefined);

// fields of the same name as something unknown objects are given stay what they are
const other = hide({});
for (const k of [ 'done', 'add', 'copy' ]) other[k] = 'of another';
const fields = (o, k) => o[k];
check('no field', [ [ 1 ].done, new Point(1, 2).done, (5).copy, 'text'.copy, { a: 1 }.add ].join(), ',,,,');
check('no field by an unknown name', fields(hide([ 1 ]), hide('done')), undefined);
check('the field', other.done + other.add + other.copy, 'of anotherof anotherof another');
console.log('ok');
