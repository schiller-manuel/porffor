// the prototype of a class can't be replaced, that of a function can
'use strict';
const said = [], say = (...a) => said.push(a.join(' '));
const attempt = f => { try { f(); return 'nothing'; } catch (e) { return e.constructor.name; } };
const rounds = process.argv.length > 9 ? 3 : 2;
const replace = (F, p) => { F.prototype = p; }, make = F => new F();
for (let i = 0; i < rounds; i++) {
  class Direct { x() { return i; } }
  say('direct', attempt(() => { Direct.prototype = {}; }), new Direct().x());
  class Itself { x() { return i; } static set(p) { this.prototype = p; } }
  say('itself', attempt(() => { Itself.set({ x: () => 7 }); }), new Itself().x());
  class Heir extends Itself { y() { return i; } }
  say('heir', attempt(() => { Heir.prototype = null; }), new Heir().x(), new Heir().y());
  say('inherited', attempt(() => { Heir.set({ x: () => 7 }); }), new Heir().x(), new Heir().y());
  const Expression = class { x() { return i; } };
  say('its own', attempt(() => { Expression.prototype = Expression.prototype; }), new Expression().x());
}
for (let i = 0; i < rounds; i++) {
  // the same code gets functions too
  function Plain() { this.own = i; }
  replace(Plain, { x: i });
  say('function', make(Plain).own, make(Plain).x);
  replace(Plain, 5);
  say('no object', make(Plain).own, Object.getPrototypeOf(make(Plain)) === Object.prototype);
  class Late { x() { return i; } }
  const before = Late.prototype;
  say('class', attempt(() => replace(Late, { x: () => 7 })), make(Late).x(), Late.prototype === before);
}
{
  // written once with a class and otherwise with functions
  const give = (F, p) => { F.prototype = p; };
  const throws = (f, type) => { try { f(); } catch (e) { return e instanceof type; } return false; };
  function Plain() {}
  give(Plain, { rounds });
  say('given', new Plain().rounds);
  give(Plain, 5);
  class Made {}
  say('refused', throws(() => give(Made, {}), TypeError));
}

const want = [
  'direct TypeError 0',
  'itself TypeError 0',
  'heir TypeError 0 0',
  'inherited TypeError 0 0',
  'its own TypeError 0',
  'direct TypeError 1',
  'itself TypeError 1',
  'heir TypeError 1 1',
  'inherited TypeError 1 1',
  'its own TypeError 1',
  'function 0 0',
  'no object 0 true',
  'class TypeError 0 true',
  'function 1 1',
  'no object 1 true',
  'class TypeError 1 true',
  'given 2',
  'refused true'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
