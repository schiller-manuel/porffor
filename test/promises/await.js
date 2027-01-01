// async functions, await and the promises they make: values of every type, errors, large frames, contexts and unhandled rejections
const check = (name, actual, expected) => {
  if (!Object.is(actual, expected)) throw new Error(`${name}: ${String(actual)} instead of ${String(expected)}`);
};

const values = [ undefined, null, true, false, 0, -0, 1.5, NaN, Infinity, 7n, -7n, 2n ** 70n, 'text', '\u2713 text', '', Symbol('x'), [], [ 1 ], {}, { a: 1 }, { then: 1 }, () => {}, class {}, new Date(0), /x/, new Map(), new Error('e'), new Uint8Array(2) ];

const pass = async x => x;
const wait = async x => await x;
const fail = async x => {
  throw x;
};
const waitAndFail = async x => {
  await null;
  throw x;
};
const many = async function (a, b = a, ...rest) {
  const [ first, { length } ] = [ a, rest ];
  await null;
  return `${first} ${b} ${length} ${rest} ${arguments.length}`;
};

class Account {
  #total = 1;
  async add(x) {
    this.#total += await x;
    return this.#total;
  }
  static async make() {
    const account = new this();
    await account.add(2);
    return account;
  }
  get total() {
    return this.#total;
  }
}

const deep = async n => n === 0 ? 0 : 1 + await deep(n - 1);
const fib = async n => n < 2 ? n : await fib(n - 1) + await fib(n - 2);

const wide = async seed => {
  let a = seed, b = 'b' + seed, c = [ seed ], d = { seed }, e = seed + 0.5, f = BigInt(seed), g = seed % 2 === 0, h = null, i, j = Symbol.iterator;
  const text = [];
  for (let k = 0; k < 4; k++) {
    a += await k;
    b += await String(k);
    c.push(await Promise.resolve(k));
    d = { ...d, ['k' + k]: await k };
    e *= await 2;
    f += await BigInt(k);
    g = !await g;
    h = await h;
    i = await i;
    text.push(typeof j, h, i);
  }
  return JSON.stringify([ a, b, c, d, e, String(f), g, h, i, text.length ]);
};

const flow = async log => {
  outer: for (let i = 0; i < 3; i++) {
    try {
      try {
        log.push(`try ${i}`);
        await null;
        if (i === 0) continue;
        if (i === 1) throw 'inner';
        break outer;
      } catch (error) {
        log.push(await `caught ${error}`);
        await Promise.reject('second');
      } finally {
        log.push(await `finally ${i}`);
      }
    } catch (error) {
      log.push(error);
      await null;
    }
  }
  switch (await 2) {
    case 1: log.push('one');
    case await 2: log.push('two');
    default: log.push(await 'three');
  }
  const f = async () => {
    try {
      return await 'returned';
    } finally {
      await null;
      log.push('after return');
    }
  };
  log.push(await f());
  const g = async () => {
    try {
      throw 1;
    } catch {
      return 'from catch';
    } finally {
      return await 'from finally';
    }
  };
  log.push(await g());
  let sum = 0;
  do sum += await 1; while (sum < await 5);
  log.push(sum, (await null) ?? 'none', await true && await 'both', `${await 1}${await 2}`);
  return log.join();
};

const main = async () => {
  for (const value of values) {
    check('await', await value, value);
    check('await of a promise', await Promise.resolve(value), value);
    check('async result', await pass(value), value);
    check('async result after await', await wait(value), value);
    check('then', await Promise.resolve(value).then(x => x), value);
    check('new Promise', await new Promise(resolve => resolve(value)), value);
    check('later', await new Promise(resolve => queueMicrotask(() => resolve(value))), value);
    for (const failing of [ fail, waitAndFail, x => Promise.reject(x), x => new Promise((_, reject) => reject(x)), x => new Promise(() => {
      throw x;
    }), x => Promise.resolve().then(() => {
      throw x;
    }) ]) {
      let caught = 'nothing';
      try {
        await failing(value);
      } catch (error) {
        caught = error;
      }
      check('rejection', caught, value);
      check('catch', await failing(value).catch(x => x), value);
      check('second argument', await failing(value).then(() => 'fulfilled', x => x), value);
    }
  }

  check('arguments', await many(1), '1 1 0  1');
  check('more arguments', await many(1, 2, 3, 4), '1 2 2 3,4 4');
  check('methods', (await Account.make()).total, 3);
  const account = new Account();
  check('waiting methods', (await Promise.all([ account.add(1), account.add(Promise.resolve(2)) ])).join(), '2,3');
  check('deep', await deep(2000), 2000);
  check('fib', await fib(12), 144);
  check('wide', await wide(3), '[9,"b30123",[3,0,1,2,3],{"seed":3,"k0":0,"k1":1,"k2":2,"k3":3},56,"9",false,null,null,12]');
  check('wide, many', (await Promise.all([ 0, 1, 2 ].map(wide))).length, 3);
  check('flow', await flow([]), 'try 0,finally 0,try 1,caught inner,finally 1,second,try 2,finally 2,two,three,after return,returned,from finally,5,none,both,12');

  // settled once, whatever comes after
  for (const again of [ (resolve, reject) => resolve(2), (resolve, reject) => reject(3), () => {
    throw 4;
  } ]) {
    check('fulfilled once', await new Promise((resolve, reject) => {
      resolve(1);
      again(resolve, reject);
    }), 1);
    check('rejected once', await new Promise((resolve, reject) => {
      reject(1);
      again(resolve, reject);
    }).catch(x => x), 1);
    check('resolved with a promise once', await new Promise((resolve, reject) => {
      resolve(pass('first'));
      again(resolve, reject);
    }), 'first');
  }
  let resolveSelf;
  const self = new Promise(resolve => {
    resolveSelf = resolve;
  });
  resolveSelf(self);
  check('resolved with itself', await self.catch(e => e instanceof TypeError), true);
  const own = Promise.resolve().then(() => own);
  check('then gives itself', await own.catch(e => e instanceof TypeError), true);

  // resolving functions are ordinary ones
  let functions;
  const pending = new Promise((...args) => {
    functions = args;
  });
  check('resolving functions', functions.map(f => `${typeof f} ${f.name} ${f.length} ${Object.keys(f)}`).join(), 'function  1 ,function  1 ');
  functions[0].note = 1;
  check('own property', functions[0].note, 1);
  check('result of resolve', functions[0]('done', 'more'), undefined);
  check('kept functions', await pending, 'done');
  const { promise, resolve, reject } = Promise.withResolvers();
  setTimeout(resolve, 1, 'timer');
  check('withResolvers', await promise, 'timer');
  reject('late');
  for (const make of [ () => Promise(() => {}), () => new Promise(), () => new Promise({}), () => Promise.prototype.then.call({}), () => Promise.resolve.call(1) ]) {
    let error;
    try {
      make();
    } catch (e) {
      error = e;
    }
    check('type errors', error instanceof TypeError, true);
  }
  check('typeof', `${typeof pending} ${pending instanceof Promise} ${Object.prototype.toString.call(pending)} ${Object.keys(pending)}`, 'object true [object Promise] ');
  check('Promise.try', await Promise.try((a, b) => a + b, 1, 2), 3);
  check('Promise.try, throwing', await Promise.try(() => {
    throw 'x';
  }).catch(x => x), 'x');

  // a promise that is held only by its jobs, others only by what waits for them
  let held = 0;
  for (let i = 0; i < 200; i++) {
    (async () => {
      const list = [ i ];
      for (let k = 0; k < 5; k++) {
        await new Promise(resolve => queueMicrotask(resolve));
        list.push({ k, text: `item ${i} ${k}` });
      }
      if (list.length === 6 && list[0] === i && list[5].text === `item ${i} 4`) held++;
    })();
  }
  await new Promise(resolve => setTimeout(resolve, 5));
  check('held by jobs', held, 200);

  // rejections nobody handles are reported once, oldest first, after the jobs that are queued
  const reports = [];
  process.on('unhandledRejection', (reason, promise) => {
    reports.push(`${reason} ${promise instanceof Promise}`);
  });
  const lateHandled = Promise.reject('handled in time');
  Promise.reject('first');
  waitAndFail('second');
  Promise.reject('third').then(() => {});
  Promise.reject('fourth').finally(() => {});
  Promise.all([ waitAndFail('fifth'), waitAndFail('not this') ]);
  new Promise(() => {
    throw 'sixth';
  });
  await null;
  await null;
  lateHandled.catch(() => {});
  await new Promise(resolve => setTimeout(resolve, 5));
  check('unhandled', reports.sort().join(), 'fifth true,first true,fourth true,second true,sixth true,third true');
};

main().then(() => console.log('ok'));
