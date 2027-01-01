// then, catch, resolve and reject where it is known whose they are: what they are given and in which order the jobs run
const assert = require('node:assert');
const { AsyncLocalStorage } = require('node:async_hooks');
const one = Number(JSON.parse('1')), two = one + 1, no = one > 5 ? one : null;
const log = [];
const say = x => { log.push(x); };
const check = async (name, wanted) => {
  for (let i = 0; i < 12; i++) await null;
  assert.strictEqual(log.splice(0).join(' '), wanted, name);
};

class Sub extends Promise {}
class Bare extends Promise {}
delete Bare.prototype.constructor;

const nothing = async () => {
  for (const x of [ undefined, no ]) {
    Promise.resolve(one).then(x).then(say);
    Promise.reject(two).then(x, x).catch(x).then(x, say);
  }
  await check('nothing to call', '1 1 2 2');
  Promise.resolve(one).then(5, 6).then('text').then({ call() {} }).then([ say ]).then(say);
  Promise.reject(two).catch(5).catch({ a: one }).catch(/x/).catch(say);
  await check('no functions', '2 1');
  for (let i = 0; i < 4; i++) Promise.resolve(i).then(i % 2 ? say : i).then(i % 2 ? undefined : say);
  await check('sometimes one', '1 3 0 2');
  const mixed = [ say, one, 'then', no, { say }, x => say(-x) ];
  for (const f of mixed) Promise.resolve(two).then(f);
  for (const f of mixed) Promise.reject(two).catch(f).catch(() => {});
  await check('from a list', '2 -2 2 -2');
  Promise.resolve(one).then();
  Promise.reject(one).catch().then(undefined, say);
  Promise.resolve().then(say);
  await check('nothing given', ' 1');
};

const order = async () => {
  let settle;
  const late = new Promise(f => { settle = f; }), early = Promise.resolve('early');
  late.then(x => say(x + 1));
  early.then(x => { say(x + 1); early.then(x => say(x + 3)); Promise.resolve().then(() => say('new')); });
  late.then(x => say(x + 2));
  early.then(x => say(x + 2));
  queueMicrotask(() => say('task'));
  settle('late');
  late.then(x => say(x + 3));
  await check('order', 'early1 early2 task late1 late2 late3 early3 new');
  const thrown = early.then(() => { throw 'thrown'; });
  thrown.catch(say);
  thrown.then(say, x => say(x + 2));
  thrown.then(say).catch(x => say(x + 3));
  await check('thrown', 'thrown thrown2 thrown3');
};

const values = async () => {
  const kept = { a: one }, given = Promise.resolve(kept);
  assert.strictEqual(await given, kept);
  assert.strictEqual(Promise.resolve(given), given);
  const failed = Promise.reject(given);
  assert.notStrictEqual(failed, given);
  failed.catch(x => say(x === given));
  Promise.resolve({ then: f => f('thenable') }).then(say);
  Promise.reject({ then: f => f('thenable') }).catch(x => say(typeof x));
  for (const x of JSON.parse('[0,"",null,[],{},false]')) Promise.resolve(x).then(y => say(x === y));
  const own = Promise.resolve(two);
  own.then = (f, g) => { say(`own ${f} ${typeof g}`); return 7; };
  assert(own.catch(say) === 7);
  await check('values', 'own undefined function true object true true true true true true thenable');
  assert.throws(() => Promise.resolve.call(undefined, one), TypeError);
  assert.throws(() => Promise.reject.call(undefined, one), TypeError);
  assert.throws(() => Promise.prototype.then.call({}, say), TypeError);
  assert.throws(() => Promise.prototype.catch.call({}, say), TypeError);
};

// other classes give their own
const classes = async () => {
  const sub = Sub.resolve(one), plain = Promise.resolve(sub);
  assert(sub instanceof Sub && plain !== sub && !(plain instanceof Sub));
  assert(Promise.resolve.call(Sub, one) instanceof Sub && Promise.reject.call(Sub, two).catch(say) instanceof Sub);
  assert(sub.then(say) instanceof Sub && sub.catch(say) instanceof Sub);
  const bare = new Bare(f => f(3)), then = bare.then(say), caught = bare.catch(say);
  assert(!(then instanceof Bare) && then instanceof Promise && !(caught instanceof Bare) && caught instanceof Promise);
  plain.then(x => say(x + 3));
  await check('classes', '2 1 3 4');
};

// jobs run in the context of the call
const contexts = async () => {
  const store = new AsyncLocalStorage(), ready = Promise.resolve(one);
  let settle;
  const waiting = new Promise(f => { settle = f; });
  for (const name of [ 'a', 'b' ]) store.run(name, () => {
    ready.then(x => say(store.getStore() + x));
    waiting.catch(say).then(x => say(store.getStore() + x));
    Promise.reject(two).catch(x => say(store.getStore() + x));
  });
  store.run('c', () => settle(3));
  await check('contexts', 'a1 a2 b1 b2 a3 b3');
};

const unhandled = () => new Promise(done => {
  const seen = [];
  process.on('rejectionHandled', () => {}); // Node warns without
  process.on('unhandledRejection', (x, p) => { seen.push(x); setTimeout(() => p.catch(y => seen.push(-y)), 0); });
  Promise.reject(one);
  Promise.reject(two).then(say);
  Promise.reject(3).catch(() => {});
  Promise.reject(4).then(say, () => {});
  setTimeout(() => {
    assert.strictEqual(seen.join(' '), '1 2 -1 -2');
    done();
  }, 30);
});

(async () => {
  for (const f of [ nothing, order, values, classes, contexts, unhandled ]) await f();
  console.log('ok');
})();
