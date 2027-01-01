// functions of every kind given to then and catch of known promises, and promises with something of their own
const assert = require('node:assert');
const one = Number(JSON.parse('1')), two = one + 1, three = one + 2;
const log = [];
const say = x => { log.push(x); };
const check = async (name, wanted) => {
  for (let i = 0; i < 12; i++) await null;
  assert.strictEqual(log.splice(0).join(' '), wanted, name);
};
class Sub extends Promise {}
class Made {}

const kinds = async () => {
  Promise.resolve(one).then(String).then(Array).then(Array.isArray).then(say);
  Promise.resolve(one).then(say.bind(null, 'bound'));
  Promise.resolve(one).then(async x => { await null; return x + 1; }).then(say);
  Promise.resolve(one).then(function* (x) { yield x + 2; }).then(g => say(g.next().value));
  Promise.resolve(one).then(Made).then(say, e => say(e.constructor.name));
  Promise.resolve(one).then(Symbol).then(x => say(typeof x));
  Promise.resolve(one).then(function () { say(arguments.length); });
  await check('kinds', 'bound 1 3 TypeError symbol true 2');
  const pick = n => n > 0 ? new Proxy(x => x + 1, { apply(f, self, args) { say(`apply ${self}`); return f(...args); } }) : say;
  Promise.resolve(one).then(pick(one)).then(say);
  Promise.reject(two).catch(pick(two)).then(say);
  Promise.reject(three).catch(pick(-two));
  await check('proxies', 'apply undefined apply undefined 3 2 3');
};

const own = async () => {
  const p = Promise.resolve(one), q = Promise.resolve(three), r = Promise.reject(two);
  p.constructor = Sub;
  assert(p.then(say) instanceof Sub && p.catch(say) instanceof Sub);
  q.constructor = { [Symbol.species]: Made };
  let e;
  try { q.then(say, say); } catch (x) { e = x; }
  assert(e instanceof TypeError);
  q.constructor = undefined;
  assert(q.then(say) instanceof Promise);
  // what has nothing to do with it
  r.name = 'mine';
  assert(!(r.catch(say) instanceof Sub) && !(r.then(say, say) instanceof Sub));
  await check('own', '1 3 2 2');
};

(async () => {
  await kinds();
  await own();
  console.log('ok');
})();
