// properties read and written by number loops, which keep them in variables while they run
const failed = [];
const is = (name, value, expected) => {
  if (!Object.is(value, expected)) failed.push(`${name}: ${String(value)}, expected ${String(expected)}`);
};
const any = [ x => x, x => x ][Date.now() > 0 ? 0 : 1];
const thrown = f => { try { f(); } catch (e) { return e.constructor.name; } return 'nothing'; };

// a class with a position in its data
class Reader {
  #sum = 0;
  static total = 0;
  static #made = 0;

  constructor(data) {
    this.data = data;
    this.pos = 0;
    this.ended = false;
    for (let i = 0; i < 3; i++) this.pos += i;
    this.pos -= 3;
    for (let i = 0; i < 4; i++) Reader.#made += i;
  }

  read(n) {
    let sum = 0;
    while (this.pos < n) sum += this.data[this.pos++];
    return sum;
  }

  sum(n) {
    for (let i = 0; i < n; i++) this.#sum += this.data[i] * 2;
    return this.#sum;
  }

  find(x) {
    for (let i = 0; i < this.data.length && !this.ended; i++) {
      if (this.data[i] === x) this.ended = true;
      this.pos = i;
    }
    return this.pos;
  }

  count(n) {
    for (let i = 0; i < n; i++) Reader.total += this.data[i];
    return Reader.total;
  }

  arrow(n) {
    const f = () => {
      let sum = 0;
      for (let i = 0; i < n; i++) sum += this.data[i] + this.pos++;
      return sum;
    };
    return f();
  }

  static made() { return Reader.#made; }
}

for (const make of [ x => x, x => new Uint8Array(x), x => new Float64Array(x), x => new Int32Array(x) ]) {
  const name = make([ 1 ]).constructor.name, r = new Reader(make([ 1, 2, 3, 4, 5, 6 ]));
  is(`${name} read`, r.read(4), 10);
  is(`${name} pos`, r.pos, 4);
  is(`${name} read more`, r.read(8), 11 + NaN);
  is(`${name} pos behind`, r.pos, 8);
  is(`${name} private`, r.sum(6), 42);
  is(`${name} private again`, r.sum(6), 84);
  is(`${name} find`, r.find(3), 2);
  is(`${name} ended`, r.ended, true);
  is(`${name} find again`, r.find(5), 2);
  is(`${name} arrow`, r.arrow(4), 10 + 2 + 3 + 4 + 5);
  is(`${name} arrow pos`, r.pos, 6);
}
is('static', new Reader([ 1, 2, 3 ]).count(3), 6);
is('static again', new Reader([ 1, 2, 3 ]).count(3), 12);
is('static private', Reader.made(), 36);

class Derived extends Reader {
  constructor(data) {
    super(data);
    this.more = 0;
    for (let i = 0; i < 3; i++) this.more += this.data[i];
  }
  read(n) {
    let sum = 0;
    while (this.pos < n) sum += this.data[this.pos++] + this.more;
    return sum;
  }
}
is('derived', new Derived([ 1, 2, 3 ]).read(3), 24);

// two names for one object
const twice = (a, b, n) => {
  for (let i = 0; i < n; i++) {
    a.x += 1;
    b.x *= 2;
  }
  return a.x;
};
const one = { x: 1 };
is('one object', twice(one, one, 4), 46);
is('two objects', twice({ x: 1 }, { x: 1 }, 4), 5);
const seen = (a, b, n) => {
  let sum = 0;
  for (let i = 0; i < n; i++) {
    a.x = i;
    sum += b.x;
  }
  return sum;
};
is('one object, one write', seen(one, one, 5), 10);
is('two objects, one write', seen({ x: 1 }, { x: 7 }, 5), 35);

// a value that is inherited until the object gets its own
const proto = { x: 5 };
is('inherited and written', seen(proto, Object.create(proto), 4), 6);
is('own and inherited', seen(Object.create(proto), proto, 4), 12);
const inherits = Object.create(proto);
is('written in the object', twice(inherits, { x: 0 }, 3), 6);
is('own now', Object.hasOwn(inherits, 'x'), true);
is('prototype kept', proto.x, 3);
const own = Object.create({ step: 3 });
const steps = (o, n) => {
  let sum = 0;
  for (let i = 0; i < n; i++) sum += o.step;
  return sum;
};
is('inherited', steps(own, 4), 12);
is('missing', steps({}, 4), NaN);
is('null as a number', steps({ step: null }, 4), 0);
is('text', steps({ step: '1' }, 3), '0111');
is('a method', steps({ step() {} }, 1), `0${({ step() {} }).step}`);
is('of a number', steps(any(5), 4), NaN);
is('of a function', steps(Object.assign(() => 0, { step: 2 }), 4), 8);
is('of an array', steps(Object.assign([], { step: 2 }), 4), 8);
is('of undefined', thrown(() => steps(undefined, 1)), 'TypeError');
is('of null', thrown(() => steps(null, 1)), 'TypeError');
is('of undefined, no iteration', steps(undefined, 0), 0);

// accessors run their code for each iteration
let calls = 0;
const accessor = { get step() { return ++calls; }, set step(x) { calls += x; } };
is('getter', steps(accessor, 4), 10);
is('getter calls', calls, 4);
const add = (o, n) => { for (let i = 0; i < n; i++) o.step += i; };
add(accessor, 3);
is('setter', calls, 50);
class Accessor { #x = 1; get step() { return this.#x *= 2; } set step(x) { this.#x = x; } }
const fromClass = new Accessor();
is('getter of a class', steps(fromClass, 3), 14);
add(fromClass, 3);
is('setter of a class', fromClass.step, ((16 * 2 + 1) * 2 + 2) * 2);

// writes that do nothing or throw
const frozen = Object.freeze({ step: 1 });
add(frozen, 3);
is('frozen', frozen.step, 1);
is('frozen, strict', thrown(() => { 'use strict'; for (let i = 0; i < 3; i++) frozen.step = i; }), 'TypeError');
const fixed = Object.defineProperty({}, 'step', { value: 4 });
add(fixed, 3);
is('read-only', fixed.step, 4);
const sealed = Object.seal({ step: 1 });
add(sealed, 4);
is('sealed', sealed.step, 7);
const heir = Object.create(frozen);
add(heir, 3);
is('read-only in the prototype', Object.hasOwn(heir, 'step'), false);
const prevented = Object.preventExtensions({});
add(prevented, 3);
is('not extensible', 'step' in prevented, false);
const fresh = {};
add(fresh, 3);
is('added', fresh.step, NaN);
is('added keys', Object.keys(fresh).join(), 'step');
const sets = (o, n) => { for (let i = 0; i < n; i++) o.last = i; return o.last; };
is('added by a write', sets(fresh, 5), 4);
is('nothing added', Object.keys((o => { sets(o, 0); return o; })({})).length, 0);

// what is a prototype itself
const parent = { step: 1 }, child = Object.create(parent);
is('through a cache', child.step, 1);
add(parent, 5);
is('a changed prototype', child.step, 11);
is('a changed prototype, itself', parent.step, 11);

// many properties, and an object used as a dictionary
const wide = {};
for (let i = 0; i < 40; i++) wide[`k${i}`] = i;
wide.step = 2;
is('wide', steps(wide, 5), 10);
add(wide, 5);
is('wide, written', wide.step, 12);
for (let i = 0; i < 40; i += 2) delete wide[`k${i}`];
is('dictionary', steps(wide, 5), 60);
add(wide, 5);
is('dictionary, written', wide.step, 22);
delete wide.step;
is('deleted', steps(wide, 1), NaN);

if (failed.length > 0) throw new Error(failed.join('\n'));
console.log('ok');
