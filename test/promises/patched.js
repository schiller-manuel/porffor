// promises whose then, constructor, species or resolve the program changed: every lookup the specification makes is seen
const calls = [];
const check = (name, actual, expected) => {
  if (actual !== expected) throw new Error(`${name}: ${String(actual)} instead of ${String(expected)}`);
};
const seen = (name, expected) => {
  check(name, calls.join(' '), expected);
  calls.length = 0;
};
const quiet = async () => {
  for (let i = 0; i < 10; i++) await null;
  calls.length = 0;
};
const rounds = async work => {
  let count = 0, done = false;
  work().then(() => {
    done = true;
  });
  while (!done) {
    await null;
    if (++count > 50) throw new Error('no result');
  }
  return count;
};

const main = async () => {
  // the usual lookups work before anything changes, also with own properties that don't matter
  const before = [];
  for (let i = 0; i < 3; i++) {
    const p = Promise.resolve(i);
    p.note = 'kept';
    before.push(await p, await p.then(x => x * 2), p.note);
  }
  check('own properties', before.join(), '0,0,kept,1,2,kept,2,4,kept');
  check('rounds of await', await rounds(async () => {
    await Promise.resolve(1);
  }), 2);

  // own constructor: read once by then, await and Promise.resolve
  {
    const p = Promise.resolve(1);
    Object.defineProperty(p, 'constructor', {
      get() {
        calls.push('constructor');
        return Promise;
      }
    });
    check('await', await p, 1);
    seen('constructor by await', 'constructor');
    check('then', await p.then(x => x + 1), 2);
    seen('constructor by then', 'constructor');
    check('Promise.resolve', Promise.resolve(p), p);
    seen('constructor by Promise.resolve', 'constructor');
    await (async () => p)();
    seen('constructor by a returned promise', 'constructor');
  }
  {
    const p = Promise.resolve(1);
    Object.defineProperty(p, 'constructor', {
      get() {
        throw 'broken';
      }
    });
    const broken = async work => {
      try {
        await work();
      } catch (e) {
        return e;
      }
    };
    check('broken promise', await broken(async () => await p), 'broken');
    check('broken promise, then', await broken(() => p.then(() => {})), 'broken');
    check('broken promise, generator', await broken(() => (async function* () {})().return(p)), 'broken');
  }
  {
    const p = Promise.resolve(1);
    p.constructor = undefined;
    check('then without constructor', await p.then(x => x + 1), 2);
    check('Promise.resolve of another constructor', Promise.resolve(p) === p, false);
    check('rounds without constructor', await rounds(async () => {
      await p;
    }), 4);
    p.constructor = null;
    let error;
    try {
      p.then();
    } catch (e) {
      error = e;
    }
    check('constructor null', error instanceof TypeError, true);
    p.constructor = {};
    check('constructor without species', p.then() instanceof Promise, true);
    p.constructor = { [Symbol.species]: 1 };
    error = null;
    try {
      p.then();
    } catch (e) {
      error = e;
    }
    check('species is no constructor', error instanceof TypeError, true);
  }

  // own then: used by everything but await of a plain promise
  {
    const p = Promise.resolve(1);
    p.then = function (onFulfilled, onRejected) {
      calls.push(`then ${typeof onFulfilled} ${typeof onRejected}`);
      return Promise.prototype.then.call(this, x => onFulfilled(x + 10), onRejected);
    };
    check('await ignores then', await p, 1);
    seen('no own then by await', '');
    check('returned', await (async () => p)(), 11);
    seen('own then by a returned promise', 'then function function');
    check('all', (await Promise.all([ p, 2 ])).join(), '11,2');
    seen('own then by Promise.all', 'then function function');
    check('race', await Promise.race([ p, new Promise(() => {}) ]), 11);
    seen('own then by Promise.race', 'then function function');
    check('allSettled', (await Promise.allSettled([ p ]))[0].value, 11);
    seen('own then by Promise.allSettled', 'then function function');
    check('catch', await p.catch(() => {}).catch(() => 'not callable'), 'not callable');
    seen('own then by catch', 'then undefined function');
    p.then = 5;
    check('own then is no function', await new Promise(resolve => resolve(p)) === p, true);
  }

  // another prototype
  {
    const p = Promise.resolve(1);
    Object.setPrototypeOf(p, {
      constructor: Promise,
      then(resolve) {
        calls.push('proto then');
        resolve('from proto');
      }
    });
    check('await, own prototype', await p, 1);
    check('returned, own prototype', await (async () => p)(), 'from proto');
    seen('then of the prototype', 'proto then');
    const bare = Object.setPrototypeOf(Promise.resolve(2), null);
    check('await, no prototype', await (async () => (await bare) === bare)(), true);
    check('then, no prototype', await Promise.prototype.then.call(bare, x => x + 1), 3);
  }

  // subclasses
  {
    class Sub extends Promise {
      constructor(executor) {
        calls.push('new Sub');
        super(executor);
      }
    }
    const p = Sub.resolve(1);
    check('Sub.resolve', p instanceof Sub, true);
    seen('Sub.resolve calls', 'new Sub');
    const q = p.then(x => x + 1);
    check('then of Sub', q instanceof Sub, true);
    seen('then of Sub calls', 'new Sub');
    check('await Sub', await q, 2);
    seen('await Sub calls its then', 'new Sub');
    check('Sub.resolve(p)', Sub.resolve(p), p);
    check('Promise.resolve(p)', Promise.resolve(p) === p, false);
    check('Promise.resolve(p) type', Promise.resolve(p) instanceof Sub, false);
    seen('nothing made', '');
    await quiet();
    check('Sub.reject', Sub.reject(3).catch(x => x) instanceof Sub, true);
    seen('Sub.reject calls', 'new Sub new Sub');
    const all = Sub.all([ 1, Promise.resolve(2) ]);
    check('Sub.all', all instanceof Sub, true);
    check('Sub.all result', (await all).join(), '1,2');
    await quiet();
    const { promise, resolve } = Sub.withResolvers();
    resolve(4);
    check('Sub.withResolvers', promise instanceof Sub && await promise === 4, true);
    check('Sub.try', Sub.try(() => 5) instanceof Sub, true);
    calls.length = 0;
    check('finally of Sub', p.finally(() => {}) instanceof Sub, true);
    const waiting = new Sub(done => done(6));
    await quiet();
    check('returned Sub', await (async () => waiting)(), 6);
    seen('then of a returned Sub makes one', 'new Sub');

    class Plain extends Promise {
      static get [Symbol.species]() {
        calls.push('species');
        return Promise;
      }
    }
    const plain = Plain.resolve(1).then(x => x);
    seen('species read', 'species');
    check('species gives a Promise', plain instanceof Plain, false);
    class None extends Promise {
      static get [Symbol.species]() {
        return undefined;
      }
    }
    check('species undefined', None.resolve(1).then() instanceof None, false);
  }

  // capabilities of other constructors
  {
    const settled = [];
    const Other = function (executor) {
      executor(value => {
        settled.push(`resolve ${value}`);
        return 'unused';
      }, reason => {
        settled.push(`reject ${reason}`);
      });
    };
    const p = Promise.resolve(1);
    p.constructor = { [Symbol.species]: Other };
    check('then gives an Other', p.then(x => x + 1) instanceof Other, true);
    p.then(() => {
      throw 5;
    });
    p.then();
    await rounds(async () => {});
    check('results of Other', settled.join(), 'resolve 2,reject 5,resolve 1');
    let message = '';
    for (const executorCall of [ e => {}, e => e(1, 2), e => e(() => {}), e => { e(() => {}, () => {}); e(() => {}, () => {}); } ]) {
      try {
        Promise.resolve.call(function (executor) {
          executorCall(executor);
        }, 1);
        message += 'fine ';
      } catch (error) {
        message += `${error instanceof TypeError} `;
      }
    }
    check('bad executors', message, 'true true true true ');
  }

  // species of Promise itself, redefined in place with the same attributes, and put back
  {
    const original = Object.getOwnPropertyDescriptor(Promise, Symbol.species);
    class Sub extends Promise {}
    Object.defineProperty(Promise, Symbol.species, {
      get() {
        calls.push('species');
        return Sub;
      },
      configurable: true
    });
    check('changed species', Promise.resolve(1).then(x => x) instanceof Sub, true);
    seen('changed species read', 'species');
    check('await doesn\'t read it', await Promise.resolve(2), 2);
    seen('no species read', '');
    Object.defineProperty(Promise, Symbol.species, original);
    check('species put back', Promise.resolve(1).then(x => x) instanceof Sub, false);
    seen('nothing read', '');
  }

  // Promise.prototype.constructor
  {
    const p = Promise.resolve(1);
    const Fake = function () {};
    Promise.prototype.constructor = Fake;
    check('Promise.resolve, changed constructor', Promise.resolve(p) === p, false);
    Promise.prototype.constructor = Promise;
    check('Promise.resolve, constructor put back', Promise.resolve(p) === p, true);
    Promise.prototype.constructor = Fake;
    const count = rounds(async () => {
      await p;
    });
    Promise.prototype.constructor = Promise;
    check('await, changed constructor', await count, 4);
    Object.defineProperty(Promise.prototype, 'constructor', {
      get() {
        calls.push('constructor');
        return Promise;
      },
      configurable: true
    });
    await p;
    seen('constructor getter by await', 'constructor');
    Object.defineProperty(Promise.prototype, 'constructor', { value: Promise, writable: true, configurable: true, enumerable: false });
    await p;
    seen('constructor is a value again', '');
  }

  // Promise.resolve is read once by a combinator and called for every element
  {
    const original = Promise.resolve;
    Object.defineProperty(Promise, 'resolve', {
      get() {
        calls.push('get');
        return function (value) {
          calls.push(`resolve ${value}`);
          return original.call(this, value * 2);
        };
      },
      configurable: true
    });
    const list = Promise.all([ 1, 2 ]);
    seen('resolve getter', 'get resolve 1 resolve 2');
    check('changed resolve', (await list).join(), '2,4');
    Object.defineProperty(Promise, 'resolve', { value: original, writable: true, configurable: true, enumerable: false });
    check('resolve put back', (await Promise.all([ 1, 2 ])).join(), '1,2');
    Promise.resolve = value => ({
      then(resolve) {
        calls.push('then');
        resolve(value + 1);
      }
    });
    const other = Promise.all([ 1, 2 ]);
    Promise.resolve = original;
    seen('then of other objects', 'then then');
    check('other objects', (await other).join(), '2,3');
    check('plain again', (await Promise.all([ 1, 2 ])).join(), '1,2');
  }

  // changes made by the values of a combinator while it runs
  {
    const original = Promise.resolve, four = Promise.resolve(4);
    const values = function* (change, restore) {
      yield 1;
      yield Promise.resolve(2);
      change();
      yield 3;
      yield four;
      restore();
      yield 5;
    };
    const p = Promise.all(values(() => {
      Promise.resolve = () => {
        throw new Error('resolve was read before');
      };
    }, () => {
      Promise.resolve = original;
    }));
    check('resolve changed in between', (await p).join(), '1,2,3,4,5');
  }

  // thenables: then found on the object, its prototype or later on, by getters and proxies
  {
    class Lazy {
      constructor(value) {
        this.value = value;
      }
      then(resolve) {
        resolve(this.value);
      }
    }
    check('then of a class', await new Lazy(1), 1);
    class Point {
      constructor(x) {
        this.x = x;
      }
    }
    const point = new Point(1);
    for (let i = 0; i < 3; i++) check('object without then', await point, point);
    Point.prototype.then = function (resolve) {
      resolve(this.x);
    };
    check('then added to the prototype', await point, 1);
    check('then added to the prototype, returned', await (async () => point)(), 1);
    delete Point.prototype.then;
    check('then deleted', await point, point);
    Object.defineProperty(Point.prototype, 'then', {
      get() {
        calls.push('get then');
        return undefined;
      },
      configurable: true
    });
    check('then getter', await point, point);
    seen('then getter read', 'get then');
    Object.setPrototypeOf(Point.prototype, { then: 1 });
    delete Point.prototype.then;
    check('then is no function', await point, point);
    Object.setPrototypeOf(Point.prototype, { then: resolve => resolve('outer') });
    check('then further up', await point, 'outer');
    Object.setPrototypeOf(point, null);
    check('no prototype', await point, point);
    point.then = resolve => resolve('own');
    check('own then', await point, 'own');
    for (let i = 0; i < 100; i++) {
      const value = Object.create(i % 2 === 0 ? { x: i } : { then: resolve => resolve(i) });
      check('fresh prototype', await value, i % 2 === 0 ? value : i);
    }

    const throwing = { get then() {
      throw 'getter';
    } };
    check('throwing getter', await (async () => throwing)().catch(e => e), 'getter');
    const proxy = new Proxy({}, {
      get(target, key) {
        calls.push(`get ${String(key)}`);
        return target[key];
      }
    });
    check('proxy', await proxy, proxy);
    seen('proxy read', 'get then');

    const twice = { then(resolve, reject) {
      resolve('first');
      resolve('second');
      reject('third');
      throw 'fourth';
    } };
    check('only the first counts', await twice, 'first');
    check('thrown by then', await (async () => ({ then() {
      throw 'thrown';
    } }))().catch(e => e), 'thrown');
    const late = {};
    const waiting = new Promise(resolve => {
      late.resolve = resolve;
    });
    late.resolve({ then(resolve) {
      late.again = resolve;
    } });
    late.resolve('too late');
    await null;
    late.again('in time');
    check('locked', await waiting, 'in time');
  }

  // then added to the prototypes everything has
  {
    const plain = { a: 1 }, list = [ 1 ], date = new Date(0), map = new Map(), f = () => {};
    for (const value of [ plain, list, date, map, f, /x/ ]) check('no then', await value, value);
    const then = function (resolve) {
      calls.push(Object.prototype.toString.call(this));
      const value = this;
      resolve(5);
    };
    for (const [ proto, value, expected ] of [
      [ Array.prototype, list, '[object Array]' ],
      [ Date.prototype, date, '[object Date]' ],
      [ Map.prototype, map, '[object Map]' ],
      [ Function.prototype, f, '[object Function]' ],
      [ Object.prototype, plain, '[object Object]' ],
      [ Object.prototype, list, '[object Array]' ]
    ]) {
      Object.defineProperty(proto, 'then', { value: then, configurable: true, writable: true });
      const bare = Object.create(null), kept = (async () => bare)();
      const result = (async () => value)();
      delete proto.then;
      check('no prototype to find then on', await kept, bare);
      check(`then of ${expected}`, await result, 5);
      seen(`this of ${expected}`, expected);
      check(`${expected} again`, await value, value);
    }
    for (const proto of [ Number.prototype, String.prototype, Boolean.prototype ]) proto.then = then;
    check('number', await 1, 1);
    check('string', await 'text', 'text');
    check('boolean', await true, true);
    seen('primitives', '');
    for (const proto of [ Number.prototype, String.prototype, Boolean.prototype ]) delete proto.then;
    list.then = resolve => resolve('own of a list');
    check('own then of a list', await list, 'own of a list');
    f.then = resolve => resolve('own of a function');
    check('own then of a function', await f, 'own of a function');
  }

  // Promise.prototype.then itself, last: programs that write it look it up at every call
  {
    const original = Promise.prototype.then;
    let count = 0;
    const p = Promise.resolve(1);
    Promise.prototype.then = function (onFulfilled, onRejected) {
      count++;
      return original.call(this, onFulfilled, onRejected);
    };
    p.then(() => {});
    check('changed then', count, 1);
    await p;
    check('changed then, await', count, 1);
    await (async () => p)();
    check('changed then, returned', count, 2);
    await Promise.all([ 1, p, 3 ]);
    check('changed then, Promise.all', count, 5);
    p.catch(() => {});
    check('changed then, catch', count, 6);
    await p.finally(() => {});
    check('changed then, finally', count, 9);
    Promise.prototype.then = original;
    await Promise.all([ 1, p ]);
    check('then put back', count, 9);
  }
};

main().then(() => console.log('ok'));
