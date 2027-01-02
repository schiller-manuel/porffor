// when promise jobs run: every note has the number of rounds of jobs that ran before it
const log = [];
let round = 0;
const note = name => {
  log.push(`${name}@${round}`);
};
const noted = name => value => {
  note(`${name}:${value instanceof Error ? value.message : value}`);
  return value;
};

const run = async (name, expected, scenario) => {
  log.length = 0;
  round = 0;
  const clock = (async () => {
    for (let i = 0; i < 16; i++) {
      await null;
      round++;
    }
  })();
  scenario();
  note('sync');
  await clock;
  const actual = log.join(' ');
  if (actual !== expected) throw new Error(`${name}: ${actual} instead of ${expected}`);
};

const later = (value, rounds, fail = false) => new Promise(async (resolve, reject) => {
  for (let i = 0; i < rounds; i++) await undefined;
  (fail ? reject : resolve)(value);
});
const thenable = value => ({
  then(resolve) {
    note(`then of ${value}`);
    resolve(value);
  }
});

const main = async () => {
  await run('then on settled promises', 'sync@0 a:1@1 b:2@1 c:3@1 b2:2@2 d:3@2', () => {
    const p = Promise.resolve(1);
    p.then(noted('a'));
    Promise.reject(2).then(noted('never'), noted('b')).then(noted('b2'));
    Promise.reject(3).catch(noted('c')).then(noted('d'));
  });

  await run('several reactions of one promise', 'made@0 sync@0 resolved@1 1:x@2 2:x@2 3:x@2 4:x@2 6:x@3 after 2@3 5@3', () => {
    let resolve;
    const p = new Promise(r => {
      resolve = r;
      note('made');
    });
    p.then(noted('1'));
    p.then(x => {
      noted('2')(x);
      p.then(noted('6'));
    }).then(() => note('after 2'));
    (async () => {
      noted('3')(await p);
    })();
    p.then(noted('4'), noted('never'));
    p.finally(() => {}).then(() => {});
    p.then(() => {}).then(() => note('5'));
    Promise.resolve().then(() => {
      resolve('x');
      resolve('y');
      note('resolved');
    });
  });

  await run('results of then', 'sync@0 plain:1@2 none:undefined@2 then of 3@2 thenable:3@3 promise:2@4 failed:no@4 pending:4@6', () => {
    const p = Promise.resolve();
    p.then(() => 1).then(noted('plain'));
    p.then(() => {}).then(noted('none'));
    p.then(() => Promise.resolve(2)).then(noted('promise'));
    p.then(() => thenable(3)).then(noted('thenable'));
    p.then(() => later(4, 3)).then(noted('pending'));
    p.then(() => Promise.reject(new Error('no'))).then(noted('never'), noted('failed'));
  });

  await run('passing values and errors on', 'sync@0 thrown:3@2 back:4@2 value:1@3 error:2@3', () => {
    Promise.resolve(1).then().then(null, noted('never')).then(noted('value'));
    Promise.reject(2).then(noted('never')).then(5, 'text').catch(noted('error'));
    Promise.resolve().then(() => {
      throw 3;
    }).catch(noted('thrown'));
    Promise.reject(4).catch(x => x).then(noted('back'), noted('never'));
  });

  await run('resolving with promises', 'sync@0 then of 3@1 own:0@1 thenable:3@2 settled:1@3 rejected:4@3 async:5@3 pending:2@4', () => {
    new Promise(resolve => resolve(Promise.resolve(1))).then(noted('settled'));
    new Promise(resolve => resolve(later(2, 2))).then(noted('pending'));
    new Promise(resolve => resolve(thenable(3))).then(noted('thenable'));
    new Promise(resolve => resolve(Promise.reject(4))).then(noted('never'), noted('rejected'));
    (async () => Promise.resolve(5))().then(noted('async'));
    Promise.resolve(Promise.resolve(0)).then(noted('own'));
  });

  await run('await', 'start@0 sync@0 plain:1@1 promise:2@2 then of 3@2 thenable:3@4 caught:4@5 async:5@6 end@6 done:6@7', () => {
    (async () => {
      note('start');
      noted('plain')(await 1);
      noted('promise')(await Promise.resolve(2));
      noted('thenable')(await (note('then of 3'), { then: resolve => resolve(3) }));
      try {
        await Promise.reject(4);
      } catch (error) {
        noted('caught')(error);
      }
      noted('async')(await (async () => 5)());
      note('end');
      return 6;
    })().then(noted('done'));
  });

  await run('await and then take turns', 'sync@0 a1@1 b1@1 c1@1 a2@2 b2@2 c2@2 a3@3 b3@3 c3@3', () => {
    (async () => {
      for (let i = 1; i < 4; i++) {
        await null;
        note(`a${i}`);
      }
    })();
    Promise.resolve().then(() => note('b1')).then(() => note('b2')).then(() => note('b3'));
    queueMicrotask(() => {
      note('c1');
      queueMicrotask(() => {
        note('c2');
        queueMicrotask(() => note('c3'));
      });
    });
  });

  await run('finally', 'sync@0 f@1 g@1 h:3@2 f2:1@4 g2:2@4 waited:4@6', () => {
    Promise.resolve(1).finally(() => {
      note('f');
      return 'unused';
    }).then(noted('f2'));
    Promise.reject(2).finally(() => note('g')).catch(noted('g2'));
    Promise.resolve(0).finally(() => {
      throw 3;
    }).catch(noted('h'));
    Promise.resolve(4).finally(() => later(5, 2)).then(noted('waited'));
  });

  await run('combinators', 'sync@0 none:@1 plain:1,2@2 all failed:x@2 race:a@2 any:1@2 settled:fulfilled,rejected@2 mixed:1,2,3@4', () => {
    Promise.all([]).then(noted('none'));
    Promise.all([ 1, 2 ]).then(noted('plain'));
    Promise.all([ 1, later(2, 2), Promise.resolve(3) ]).then(noted('mixed'));
    Promise.all([ later(1, 5), Promise.reject('x') ]).catch(noted('all failed'));
    Promise.race([ later('b', 2), 'a', 'c' ]).then(noted('race'));
    Promise.any([ Promise.reject(0), 1 ]).then(noted('any'));
    Promise.allSettled([ 1, Promise.reject(2) ]).then(list => noted('settled')(list.map(x => x.status)));
  });

  await run('async generators', 'sync@0 first:1@2 second:2@4 last:3@7 end@9', () => {
    (async () => {
      const values = (async function* () {
        yield 1;
        yield Promise.resolve(2);
        yield await 3;
        yield 4;
      })();
      const names = [ '', 'first', 'second', 'last' ];
      for await (const value of values) {
        noted(names[value])(value);
        if (value === 3) break;
      }
      note('end');
    })();
  });

  await run('awaiting one promise many times', 'sync@0 0@1 1@1 2@1 3@1 4@1', () => {
    const p = Promise.resolve();
    for (let i = 0; i < 5; i++) (async () => {
      await p;
      note(i);
    })();
  });

  // more jobs than the queue holds at first, in a second round while the first is still being worked on
  let sum = 0, last = -1, inOrder = true;
  const many = [];
  for (let i = 0; i < 1000; i++) many.push(Promise.resolve(i).then(x => {
    if (x !== last + 1) inOrder = false;
    last = x;
    return x;
  }).then(x => {
    sum += x;
  }));
  await Promise.all(many);
  if (sum !== 499500 || !inOrder) throw new Error(`many jobs: ${sum}, ${inOrder}`);
};

main().then(() => console.log('ok'));
