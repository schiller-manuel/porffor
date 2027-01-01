// Promise.all, allSettled, any and race: results, order, odd iterables and elements that settle more than once
const text = value => {
  if (Array.isArray(value)) return `[${Array.from(value, text).join(', ')}]`;
  if (value instanceof AggregateError) return `AggregateError${text(value.errors)}`;
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  if (typeof value === 'object' && value !== null) return `{ ${Object.keys(value).map(k => `${k}: ${text(value[k])}`).join(', ')} }`;
  return typeof value === 'string' ? `'${value}'` : String(value);
};
const check = (name, actual, expected) => {
  if (text(actual) !== expected) throw new Error(`${name}: ${text(actual)} instead of ${expected}`);
};
const later = async (value, rounds = 1) => {
  for (let i = 0; i < rounds; i++) await null;
  return value;
};
const failing = async (value, rounds = 1) => {
  for (let i = 0; i < rounds; i++) await null;
  throw value;
};
const thenable = value => ({
  then(resolve) {
    resolve(value);
  }
});
const caught = promise => promise.then(value => [ 'fulfilled', value ], reason => reason);

const main = async () => {
  // values of every type keep their place
  const values = [ undefined, null, true, 0, -0, 1.5, NaN, 1e300, 7n, 2n ** 70n, 'text', '\u2713', '', [ 1 ], { a: 1 }, () => {}, Symbol.iterator, new Date(0), /x/, new Map() ];
  for (const wrap of [ x => x, x => Promise.resolve(x), x => later(x), x => later(x, 3), x => thenable(x) ]) {
    const result = await Promise.all(values.map(wrap));
    if (result.length !== values.length || !Array.isArray(result)) throw new Error(`length ${result.length}`);
    for (let i = 0; i < values.length; i++) if (!Object.is(result[i], values[i])) throw new Error(`value ${i}: ${String(result[i])}`);
    const settled = await Promise.allSettled(values.map(wrap));
    for (let i = 0; i < values.length; i++) if (settled[i].status !== 'fulfilled' || !Object.is(settled[i].value, values[i]) || 'reason' in settled[i]) throw new Error(`settled value ${i}`);
    const failed = await Promise.allSettled(values.map(x => failing(x)));
    for (let i = 0; i < values.length; i++) if (failed[i].status !== 'rejected' || !Object.is(failed[i].reason, values[i]) || 'value' in failed[i]) throw new Error(`settled reason ${i}`);
    for (let i = 0; i < values.length; i++) {
      if (!Object.is(await Promise.race([ new Promise(() => {}), wrap(values[i]) ]), values[i])) throw new Error(`race ${i}`);
      if (!Object.is(await Promise.any([ failing(1, 0), wrap(values[i]) ]), values[i])) throw new Error(`any ${i}`);
    }
  }

  check('empty all', await Promise.all([]), '[]');
  check('empty allSettled', await Promise.allSettled([]), '[]');
  check('empty any', await caught(Promise.any([])), 'AggregateError[]');
  let settled = false;
  Promise.race([]).then(() => {
    settled = true;
  });
  check('allSettled', await Promise.allSettled([ 1, failing('no'), thenable(2), Promise.reject('never') ]), "[{ status: 'fulfilled', value: 1 }, { status: 'rejected', reason: 'no' }, { status: 'fulfilled', value: 2 }, { status: 'rejected', reason: 'never' }]");
  check('holes', await Promise.all([ , 1, , ]), '[undefined, 1, undefined]');
  check('empty race stays pending', settled, 'false');

  // the first to fail or finish decides, others are ignored but handled
  check('first failure', await caught(Promise.all([ later(1, 3), failing('late', 5), failing('early', 2) ])), "'early'");
  check('all fail', await caught(Promise.any([ failing(1, 3), failing(2), Promise.reject(3) ])), 'AggregateError[1, 2, 3]');
  check('any', await Promise.any([ failing(1), later(2, 4), later(3, 2) ]), '3');
  check('race fails', await caught(Promise.race([ later(1, 4), failing(2, 2) ])), '2');
  check('one promise many times', await Promise.all(Array(5).fill(later('same'))), "['same', 'same', 'same', 'same', 'same']");

  // many wait for one: the errors made for the first of them collect while the others are still waiting
  for (let round = 0; round < 30; round++) {
    let fail;
    const one = new Promise((_, reject) => {
      fail = reject;
    });
    const many = Array.from({ length: 1000 }, () => caught(Promise.any([ one ])));
    fail(round);
    if (!(await Promise.all(many)).every(e => e.errors[0] === round)) throw new Error(`many waiting, round ${round}`);
  }

  // iterables
  check('string', await Promise.all('a\u2713c'), "['a', '\u2713', 'c']");
  check('set', await Promise.all(new Set([ later(1), 2 ])), '[1, 2]');
  check('map', await Promise.all(new Map([ [ 'k', later(1) ] ]).values()), '[1]');
  check('generator', await Promise.all((function* () {
    yield 1;
    yield later(2);
  })()), '[1, 2]');
  check('typed array', await Promise.all(new Uint8Array([ 1, 2 ])), '[1, 2]');
  for (const value of [ undefined, null, 5, {}, () => {} ]) if (!(await caught(Promise.all(value)) instanceof TypeError)) throw new Error('not iterable');

  // a throwing iterator rejects and isn't closed
  let closed = 0;
  const source = throwAt => ({
    [Symbol.iterator]() {
      let i = 0;
      return {
        next() {
          if (i === throwAt) throw new Error(`next ${i}`);
          return { value: i++, done: i > 3 };
        },
        return() {
          closed++;
          return {};
        }
      };
    }
  });
  check('iterator', await Promise.all(source(9)), '[0, 1, 2]');
  check('throwing iterator', await caught(Promise.all(source(1))), 'Error: next 1');
  check('not closed', closed, '0');
  const bad = { get then() {
    throw new Error('no then');
  } };
  check('element with a throwing then', await caught(Promise.all([ 1, bad ])), 'Error: no then');
  const p = Promise.resolve(1);
  p.then = 1;
  check('then is no function', (await caught(Promise.all((function* () {
    try {
      yield p;
    } finally {
      closed++;
    }
  })()))) instanceof TypeError, 'true');
  check('closed', closed, '1');

  // an element that settles many times counts once
  const greedy = Promise.resolve(0);
  greedy.then = resolve => {
    resolve('a');
    resolve('b');
  };
  check('all, settled twice', await Promise.all([ greedy, later('d', 3), greedy ]), "['a', 'd', 'a']");
  greedy.then = (resolve, reject) => {
    resolve('a');
    resolve('b');
    reject('c');
  };
  check('all, then rejected', await caught(Promise.all([ greedy, later('d', 3) ])), "'c'");
  check('allSettled, settled twice', await Promise.allSettled([ greedy, later('d', 3) ]), "[{ status: 'fulfilled', value: 'a' }, { status: 'fulfilled', value: 'd' }]");

  // elements settled at once by their then: the result is there before the loop ends
  const now = value => {
    const promise = Promise.resolve();
    promise.then = resolve => {
      resolve(value);
    };
    return promise;
  };
  check('all at once', await Promise.all([ now(1), now(2), now(3) ]), '[1, 2, 3]');

  // the result list is a fresh one, an inner list isn't
  const inner = [ later(1) ];
  const first = await Promise.all([ inner, inner ]);
  check('inner lists', first[0] === inner && first[1] === inner, 'true');
  const list = [ 1, 2 ];
  const result = Promise.all(list);
  list[0] = 5;
  list.push(3);
  check('changed after the call', await result, '[1, 2]');
  check('same input list', (await Promise.all(list)) === list, 'false');

  // a then on Array.prototype sees the finished list
  Array.prototype.then = function (resolve) {
    delete Array.prototype.then;
    resolve(`list of ${this.length}`);
  };
  check('then of the result', await Promise.all([ 1, later(2) ]), "'list of 2'");

  // nested and long
  check('nested', await Promise.all([ Promise.all([ 1, later(2) ]), Promise.all([ later(3), Promise.all([]) ]) ]), '[[1, 2], [3, []]]');
  const long = [];
  for (let i = 0; i < 3000; i++) long.push(i % 3 === 0 ? i : i % 3 === 1 ? Promise.resolve(i) : later(i, i % 7));
  const sums = await Promise.all(long);
  for (let i = 0; i < 3000; i++) if (sums[i] !== i) throw new Error(`long list: ${sums[i]} at ${i}`);
  check('long, one fails', await caught(Promise.all(long.concat(failing('x', 9)))), "'x'");

  // a result comes in the turn of the element it was waiting for
  const turns = [];
  const turn = (name, promise) => promise.then(() => turns.push(name), () => turns.push(name));
  const last = later('last', 2), wrong = failing('wrong', 2);
  turn('last 1', last);
  turn('all', Promise.all([ last, 1, Promise.resolve(2) ]));
  turn('last 2', last);
  turn('settled', Promise.allSettled([ wrong, last, wrong ]));
  turn('any', Promise.any([ wrong, last ]));
  turn('wrong', wrong);
  turn('all fails', Promise.all([ last, wrong, last ]));
  turn('race', Promise.race([ last, wrong ]));
  turn('any fails', Promise.any([ wrong ]));
  turn('no elements', Promise.all([]));
  turn('one value', Promise.all([ 1 ]));
  turn('race of values', Promise.race([ 1, 2 ]));
  await later(0, 9);
  check('turns', turns.join(', '), "'no elements, one value, race of values, last 1, last 2, wrong, all, any, race, settled, all fails, any fails'");
  check('message', (await caught(Promise.any([ failing(1) ]))).message, "'All promises were rejected'");

  // on another this
  check('no constructor', (() => {
    try {
      Promise.all.call(undefined, []);
    } catch (error) {
      return error instanceof TypeError;
    }
  })(), 'true');
  const all = Promise.all;
  check('called with Promise', await all.call(Promise, [ 1 ]), '[1]');

  // work done in between
  const log = [];
  const work = async (name, rounds) => {
    log.push(`${name} starts`);
    await later(0, rounds);
    log.push(`${name} ends`);
    return name;
  };
  check('workers', await Promise.all([ work('a', 3), work('b', 1), work('c', 2) ]), "['a', 'b', 'c']");
  check('their order', log, "['a starts', 'b starts', 'c starts', 'b ends', 'c ends', 'a ends']");
};

main().then(() => console.log('ok'));
