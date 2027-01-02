// new WeakMap and new WeakSet fill themselves with the set and add of the program, asked for once and before the iterator
const said = [], say = x => { said.push(x); };
const { add } = WeakSet.prototype, { set } = WeakMap.prototype;
const a = { name: 'a' }, b = { name: 'b' }, c = { name: 'c' }, objects = [ a, b, c ];
const make = JSON.parse('[1]').map(() => ({ set: x => new WeakSet(x), map: x => new WeakMap(x) }))[0];
const ways = [ { set: x => new WeakSet(x), map: x => new WeakMap(x) }, make ];
const all = x => objects.map(o => x.has(o) ? o.name + (x.get ? x.get(o) : '') : '-').join('');
const attempt = f => { try { return all(f()); } catch (e) { return e.name + ' ' + (e instanceof TypeError ? '' : e.message); } };
const from = (name, list) => ({ [Symbol.iterator]() {
  let i = 0;
  say('open ' + name);
  return { next: () => ({ done: i === list.length, value: list[i++] }), return() { say('close ' + name); return {}; } };
} });
const put = (get, set) => {
  Object.defineProperty(WeakSet.prototype, 'add', { configurable: true, ...get });
  Object.defineProperty(WeakMap.prototype, 'set', { configurable: true, ...set });
};
const both = () => {
  for (const { set, map } of ways) {
    for (const f of [ () => set([ a, c ]), () => set(from('objects', [ b, c ])), () => map([ [ a, 1 ], [ b, 2 ] ]), () => map(from('pairs', [ [ c, 3 ] ])), () => set(), () => map(null) ]) say(attempt(f));
  }
};

both();
put({ value(x) { say('add ' + x.name + all(this)); return add.call(this, x === a ? b : x); } }, { value(k, v) { say('set ' + k.name + v + all(this)); return set.call(this, k, v * 2); } });
both();
put({ get() { say('ask add'); return add; } }, { get() { say('ask set'); return function (k, v) { return set.call(this, k, -v); }; } });
both();
put({ get() { throw new RangeError('no add'); } }, { get() { throw new RangeError('no set'); } });
both();
for (const wrong of [ undefined, 1, {} ]) { put({ value: wrong }, { value: wrong }); both(); }
put({ value(x) { if (x === c) throw new RangeError('not c'); return add.call(this, x); } }, { value(k) { throw new RangeError('not ' + k.name); } });
both();
put({ value: add, writable: true }, { value: set, writable: true });
both();
for (const { set, map } of ways) for (const f of [ () => set(from('numbers', [ a, 1 ])), () => map(from('numbers', [ [ a, 1 ], [ 2, 2 ] ])), () => map(from('no pairs', [ 5 ])), () => map([ a ]) ]) say(attempt(f));

const opened = [ 'open objects', 'open pairs' ];
const plain = [ 'a-c', 'open objects', '-bc', 'a1b2-', 'open pairs', '--c3', '---', '---' ];
const replaced = [ 'add a---', 'add c-b-', '-bc', 'open objects', 'add b---', 'add c-b-', '-bc', 'set a1---', 'set b2a2--', 'a2b4-', 'open pairs', 'set c3---', '--c6', '---', '---' ];
const asked = [ 'ask add', 'a-c', 'ask add', 'open objects', '-bc', 'ask set', 'a-1b-2-', 'ask set', 'open pairs', '--c-3', '---', '---' ];
const failed = [ 'RangeError no add', 'RangeError no add', 'RangeError no set', 'RangeError no set', '---', '---' ];
const wrong = [ 'TypeError ', 'TypeError ', 'TypeError ', 'TypeError ', '---', '---' ];
const closed = [ 'RangeError not c', 'open objects', 'close objects', 'RangeError not c', 'RangeError not a', 'open pairs', 'close pairs', 'RangeError not c', '---', '---' ];
const last = [ 'open numbers', 'close numbers', 'TypeError ', 'open numbers', 'close numbers', 'TypeError ', 'open no pairs', 'close no pairs', 'TypeError ', 'TypeError ' ];
const want = [ plain, replaced, asked, failed, wrong, wrong, wrong, closed, plain, last ].flatMap(x => [ ...x, ...x ]).join('|');
if (said.join('|') !== want) throw new Error('\ngot  ' + said.join('|') + '\nwant ' + want);
console.log('ok');
