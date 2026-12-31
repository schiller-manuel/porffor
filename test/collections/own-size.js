// maps and sets can have a size of their own: put on them, that of their class or of another prototype
const same = (got, expected, what) => { if (!Object.is(got, expected)) throw new Error(`${what}: ${String(got)} instead of ${String(expected)}`); };
const list = JSON.parse('[ 3, 4, 5, 6 ]'), one = JSON.parse('1'), key = [ 'si', 'ze' ].join('');
const general = f => JSON.parse('[1]').map(f)[0];
const read = x => x.size;
const sizes = (x, expected, what) => {
  same(read(x), expected, what);
  same(general(() => x).size, expected, what + ' of something unknown');
  same(x[key], expected, what + ' by a name made at runtime');
  same(Reflect.get(x, 'size'), expected, what + ' by Reflect.get');
  const { size } = x;
  same(size, expected, what + ' taken apart');
  same(x?.size, expected, what + ' asked for');
};

{
  const s = new Set(list), m = new Map(list.map(x => [ x, x ]));
  same(s.size + m.size, 8, 'nothing of their own');
  Object.defineProperty(s, 'size', { configurable: true, value: one });
  Object.defineProperty(m, 'size', { configurable: true, get() { return this.has(3) ? 'has three' : 'has none'; } });
  same(s.size, 1, 'an own value');
  same(m.size, 'has three', 'an own getter');
  m.delete(3);
  same(m.size, 'has none', 'an own getter later');
  sizes(s, 1, 'an own value');
  sizes(m, 'has none', 'an own getter');
  delete s.size;
  delete m.size;
  same(s.size, 4, 'the own value is gone');
  same(m.size, 3, 'the own getter is gone');
}

{
  class Named extends Set { get size() { return `${super.size} of them`; } }
  class Tenfold extends Map { get size() { return super.size * 10; } }
  class Fixed extends Set { size = 7; }
  class Plain extends Map { constructor(most) { super(); this.most = most; } put(k, v) { if (this.size >= this.most) this.delete(this.keys().next().value); return this.set(k, v); } }
  const a = new Named(list), b = new Tenfold(list.map(x => [ x, x ])), c = new Fixed(list), d = new Plain(list.length - 2);
  same(a.size, '4 of them', 'the getter of a class');
  same(b.size, 40, 'the getter of a class of maps');
  same(c.size, 7, 'a field');
  for (const x of list) d.put(x, x);
  same(d.size, 2, 'a class without one');
  same([ ...d.keys() ].join(), '5,6', 'what it kept');
  sizes(a, '4 of them', 'the getter of a class');
  sizes(b, 40, 'the getter of a class of maps');
  sizes(c, 7, 'a field');
  sizes(d, 2, 'a class without one');
}

{
  const s = new Set(list), m = new Map([ [ 1, 2 ] ]), other = { get size() { return 'of the other'; } };
  Object.setPrototypeOf(s, other);
  same(s.size, 'of the other', 'another prototype');
  sizes(s, 'of the other', 'another prototype');
  Object.setPrototypeOf(m, null);
  same(m.size, undefined, 'no prototype');
  sizes(m, undefined, 'no prototype');
  const made = Reflect.construct(Set, [], class { get size() { return 'of the target'; } });
  sizes(made, 'of the target', 'made for another class');
}

{
  const s = general(() => new Set(list)), m = general(() => new Map());
  sizes(s, 4, 'an unknown one');
  Object.defineProperties(s, { [key]: { configurable: true, value: 'by any name' } });
  sizes(s, 'by any name', 'an unknown one with its own');
  Reflect.defineProperty(m, 'size', { get: () => 'reflected' });
  sizes(m, 'reflected', 'an unknown map with its own');
}

// nobody can write it
{
  const s = new Set(list), u = general(() => new Set(list));
  for (const x of [ s, u ]) {
    let error = null;
    try { (() => { 'use strict'; x.size = 9; })(); } catch (e) { error = e; }
    same(error instanceof TypeError, true, 'writing it');
    same(x.size, 4, 'after writing it');
  }
}

// of anything else it's a property like others
same([ { size: 5 }, 'text', list, new Set(list), new Map(), x => x, 5 ].map(read).join(), '5,,,4,0,,', 'of all kinds');
console.log('ok');
