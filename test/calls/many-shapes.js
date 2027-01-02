// one call site for objects of more shapes than it can remember, while their methods change
'use strict';
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};

// one to five functions per name
class Base {
  a(x) { return 'a' + this.id + x; }
  b(x) { return 'b' + this.id + x; }
  c(x) { return 'c' + this.id + x; }
  d(x) { return 'd' + this.id + x; }
}
class Other {
  b(x) { return 'B' + this.id + x; }
  c(x) { return 'C' + this.id + x; }
  d(x) { return 'D' + this.id + x; }
}
const last = {
  c(x) { return 'last c' + this.id + x; },
  d(x) { return 'last d' + this.id + x; }
};
Object.assign(Other.prototype, { d(x) { return 'more d' + this.id + x; } });
const own = { d(x) { return 'own d' + this.id + x; } };

let count = 0;
const next = () => count++ & 1;
// with an argument that can come before the method is read, and with one that has to come after it
const sites = {
  a: o => o.a(1) + ' ' + o.a(next() * 0 + 2),
  b: o => o.b(1) + ' ' + o.b(next() * 0 + 2),
  c: o => o.c(1) + ' ' + o.c(next() * 0 + 2),
  d: o => o.d(1) + ' ' + o.d(next() * 0 + 2)
};

const shapes = (proto, n) => Array.from({ length: n }, (_, i) => {
  const o = Object.create(proto);
  for (let j = 0; j < i; j++) o['field' + j] = j;
  o.id = i;
  return o;
});
const called = (f, o) => f.call(o, 1) + ' ' + f.call(o, 2);
const all = (name, objects, what) => {
  const want = objects.map(o => called(o[name], o));
  for (let round = 0; round < 40; round++) for (let i = 0; i < objects.length; i++) check(sites[name](objects[i]), want[i], what + i);
};

for (const name of [ 'a', 'b', 'c', 'd' ]) for (const n of [ 1, 2, 3, 4, 5, 9, 20 ]) {
  const what = `${name}, ${n} shapes, `, first = Base.prototype[name], second = Other.prototype[name] ?? function (x) { return 'new' + this.id + x; };
  const objects = shapes(Base.prototype, n);
  all(name, objects, what);

  // another method for all of them, then the first one again
  Base.prototype[name] = second;
  all(name, objects, what + 'replaced ');
  Base.prototype[name] = first;
  all(name, objects, what + 'back ');

  // one gets its own, one another prototype
  objects[0][name] = second;
  Object.setPrototypeOf(objects[n - 1], n === 1 ? Base.prototype : { __proto__: last, a: second, b: second });
  all(name, objects, what + 'own ');
  delete objects[0][name];
  Object.setPrototypeOf(objects[n - 1], Base.prototype);
  all(name, objects, what + 'own deleted ');

  // with functions, plain objects and primitives between them
  const f = () => {}, list = [], plain = { id: 'plain', [name]: first };
  f.id = 'f';
  list.id = 'list';
  f[name] = list[name] = second;
  Number.prototype[name] = first;
  const mixed = [ f, ...objects, plain, list, ...shapes(Other.prototype, n), 5 ].filter(x => x[name]);
  all(name, mixed, what + 'mixed ');
  delete Number.prototype[name];
  all(name, mixed.slice(0, -1), what + 'mixed again ');
}

// replaced by the argument: the call has the method from before
{
  class P { b() { return 'old'; } }
  const objects = shapes(P.prototype, 5), old = P.prototype.b, other = function () { return 'other'; };
  const replaces = o => o.b(P.prototype.b = P.prototype.b === old ? other : old);
  for (let i = 0; i < 100; i++) check(replaces(objects[i % 5]), i & 1 ? 'other' : 'old', 'replaced by an argument ' + i);
}
check(own.d.call({ id: 1 }, 2), 'own d12', 'own');
