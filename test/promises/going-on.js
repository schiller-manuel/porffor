// async functions that go on without waiting when their turn would come next anyway: nobody may see that
const n = process.argv.length > 5 ? 2 : 1;
const scenarios = [];
// each starts with nothing waiting
const scenario = (name, want, run) => scenarios.push({ name, want, run, log: [] });
const next = k => {
  if (k === scenarios.length) return;
  const { name, want, run, log } = scenarios[k];
  run(x => { log.push(x); });
  log.push('|');
  setTimeout(() => {
    const got = log.join(' ');
    if (got !== want) throw new Error(`${name}\ngot  ${got}\nwant ${want}`);
    next(k + 1);
  }, 3);
};

const now = async (say, x) => { say('n' + x); return x + 0.5; };
const bad = async (say, x) => { say('b' + x); throw new Error('e' + x); };
const waits = async (say, x) => { say('w' + x); await null; say('W' + x); return x * 2; };
const waitsBad = async (say, x) => { await x; say('B' + x); throw new Error('E' + x); };
const given = async (say, x) => now(say, x);
const down = async x => x > 0 ? await down(x - 1) : 'down';
const chain = async (say, name, rounds) => {
  for (let i = 0; i < rounds; i++) {
    say(name + await now(say, i));
    try { await bad(say, i); } catch (e) { say(name + e.message); }
    say(name + await waits(say, i));
    try { await waitsBad(say, i); } catch (e) { say(name + e.message); } finally { say(name + await given(say, i)); }
    await null;
  }
  say(name + await down(rounds));
};

scenario('alone', 'n0 | a0.5 b0 ae0 w0 W0 a0 B0 aE0 n0 a0.5 n1 a1.5 b1 ae1 w1 W1 a2 B1 aE1 n1 a1.5 adown', say => { chain(say, 'a', 2); });
scenario('after it', 'n0 | a0.5 b0 ae0 w0 W0 a0 B0 aE0 n0 a0.5 adown then', say => { chain(say, 'a', 1).then(() => say('then')); });
scenario('two at a time', 'n0 n0 | a0.5 b0 c0.5 b0 ae0 w0 ce0 w0 W0 W0 a0 c0 B0 B0 aE0 n0 cE0 n0 a0.5 c0.5 n1 c1.5 b1 adown ce1 w1 W1 c2 B1 cE1 n1 c1.5 cdown', say => { chain(say, 'a', 1); chain(say, 'c', 2); });
scenario('beside jobs', 'n0 | 1 a0.5 b0 q n0 2 ae0 w0 q0.5 b0 3 W0 qe0 w0 4 a0 W0 5 B0 q0 aE0 n0 B0 qE0 n0 a0.5 q0.5 adown qdown', say => {
  Promise.resolve().then(() => say(1)).then(() => say(2)).then(() => say(3)).then(() => say(4)).then(() => say(5));
  chain(say, 'a', 1);
  queueMicrotask(() => { say('q'); chain(say, 'q', 1); });
});
scenario('ticks and timers', 'n0 | tick n0 tick2 a0.5 b0 t0.5 b0 ae0 w0 te0 w0 W0 W0 a0 t0 B0 B0 aE0 n0 tE0 n0 a0.5 t0.5 adown tdown timer', say => {
  setTimeout(() => say('timer'), 0);
  process.nextTick(() => { say('tick'); chain(say, 't', 1); process.nextTick(() => say('tick2')); });
  chain(say, 'a', 1);
});
scenario('jobs that come while it runs', '| job1 1 later2 2 n3 3.5 n4 p 4.5 w5 W5 10', say => {
  const add = async x => { queueMicrotask(() => say('job' + x)); return x; };
  const later = async x => { await null; queueMicrotask(() => say('later' + x)); return x; };
  (async () => {
    say(await add(1)); say(await later(2)); say(await now(say, 3));
    Promise.resolve().then(() => say('p'));
    say(await now(say, 4)); say(await waits(say, 5));
  })();
});
scenario('those it was given', 'n1 b2 w3 | W3 1.5 6 7.5 e2 late late', say => {
  const p = now(say, 1), q = bad(say, 2), r = waits(say, 3), s = new Promise(done => setTimeout(done, 1, 'late'));
  (async () => {
    say(await p); say(await r); say(await p + await r);
    try { await q; } catch (e) { say(e.message); }
    say(await s); say(await s);
  })();
});
scenario('never', 'in |', say => { (async () => { say('in'); await new Promise(() => {}); say('no'); })(); });
scenario('one of many', 'n1 | 1.5 w1 W1 2 b1 e1 B1 E1 n1 1.5 3 4 lazy lazy lazy lazy 28 at once ', say => {
  const plain = x => x * 3, resolved = x => Promise.resolve(x * 4), lazy = { then(done) { say('lazy'); done('lazy'); } };
  const all = [ now, waits, bad, waitsBad, given, (_, x) => plain(x), (_, x) => resolved(x), () => lazy, async () => lazy, async () => { return resolved(7); }, () => { throw new Error('at once'); }, () => {} ];
  (async () => { for (const f of all) try { say(await f(say, n)); } catch (e) { say(e.message); } })();
});
scenario('methods and closures', '| 1 2 2 2.5 6 6 bad 7 2 t1 3 4 3 1 2 3  1 5 6 7,8 TypeError TypeError w2 W2 5', say => {
  class Box {
    constructor(v) { this.v = v; }
    async get() { return this.v; }
    async add(x) { this.v += x; return this; }
    async slow() { await null; return this.v; }
    static async make(v) { return new Box(v); }
  }
  class Half extends Box { async get() { return await super.get() / 2; } }
  class Bad extends Box { async get() { throw new Error('bad ' + this.v); } get slow() { return this.get; } }
  const plus = k => async x => k + x;
  async function count() { return arguments.length; }
  const rest = async (a, b = a + 1, { c = 3 } = {}, ...r) => `${a} ${b} ${c} ${r}`, broken = async ([ x ], y = x.z.z) => y;
  (async () => {
    for (const o of [ await Box.make(n), new Half(5), new Bad(7) ]) {
      try { say(await o.get()); say((await o.add(1)).v); say(await o.slow()); } catch (e) { say(e.message); }
    }
    say(await plus(1)(n)); say(await plus('t').call(null, n)); say(await plus(2).bind(null, n)()); say(await plus(3).apply(null, [ n ]));
    say(await count(1, 2, 3)); say(await rest(n)); say(await rest(n, 5, { c: 6 }, 7, 8));
    for (const x of [ null, [ {} ] ]) try { await broken(x); } catch (e) { say(e.name); }
    say(Math.max(await plus(1)(n), await plus(4)(n), await waits(say, 2)));
  })();
});
scenario('loops and finally', 'n0 | f0 w0 W0 n1 f1 w1 W1 n2 f2 w2 W2 end', say => {
  const go = async x => {
    outer: for (let i = 0; i < 4; i++) for (;;) {
      try { if (await now(say, i) > 2) return 'end'; if (i === x) continue outer; if (i === 2) await bad(say, i); break; } catch (e) { say(e.message); break; } finally { say('f' + i); await waits(say, i); }
    }
  };
  (async () => { say(await go(n)); })();
});
scenario('async generators', 'n0 n0 | a0.5 b0 ae0 w0 0.5 gundefined n1 W0 a0 B0 1.5 gundefined w7 aE0 n0 W7 a0.5 last n8 n9 adown n0 gB w7 W7 n8 [{"value":0.5,"done":false},{"value":"last","done":false},{"value":"R","done":true},{"done":true}]', say => {
  const numbers = async function* (k) { for (let i = 0; i < k; i++) say('g' + (yield await now(say, i))); try { await waits(say, 7); yield 'last'; } finally { await now(say, 8); } return await now(say, 9); };
  (async () => { for await (const x of numbers(2)) say(x); const g = numbers(1); say(JSON.stringify(await Promise.all([ g.next(), g.next('B'), g.return('R'), g.next() ]))); })();
  chain(say, 'a', 1);
});

// values stay what they are
const same = async x => x, sameLater = async x => { await null; return x; }, half = async x => x / 2, less = async x => -(x - 1), none = async x => { x + 1; };
const huge = async x => BigInt(x) * 10n ** 20n, wide = async x => x * 2 ** 40, text = async x => 'a' + x, yes = async x => x > 0, either = async (x, k) => k === 0 ? x : k === 1 ? 'm' + x : k === 2 ? undefined : k === 3 ? [ x ] : x / 4;
(async () => {
  const check = (name, got, want) => { if (!Object.is(got, want)) throw new Error(`${name}: ${String(got)} instead of ${String(want)}`); };
  const values = [ undefined, null, true, false, 0, -0, 1.5, NaN, -7, 2 ** 31, 7n, 'text', '\u2713', '', Symbol.iterator, [ 1 ], { a: 1 }, { then: 1 }, () => {}, class {}, /x/, new Date(0), new Map() ];
  for (const x of values) { check('same', await same(x), x); check('same later', await sameLater(x), x); check('itself', await x, x); }
  check('half', await half(n), 0.5); check('minus zero', await less(n), -0); check('nothing', await none(n), undefined); check('huge', await huge(n), 10n ** 20n);
  check('wide', await wide(n), 2 ** 40); check('text', await text(n), 'a1'); check('yes', await yes(n), true);
  for (let k = 0; k < 5; k++) check('either', String(await either(n, k)), [ '1', 'm1', 'undefined', '1', '0.25' ][k]);

  // a then of its own that comes later
  class Late { constructor(x) { this.x = x; } }
  const make = async x => new Late(x), one = await make(n), it = async () => one;
  check('no then', await it(), one);
  one.then = done => done('own');
  check('own then', await it(), 'own');
  Late.prototype.then = function (done) { done(this.x * 10); };
  check('then of the class', await make(n), 10);
  Object.prototype.then = function (done) { delete Object.prototype.then; done('everybody'); };
  check('then of everybody', await (async x => ({ x }))(n), 'everybody');
  check('then of nobody', (await (async x => ({ x }))(n)).x, 1);

  // no deeper than when it waits
  const deep = async k => { if (k === 0) return 0; await null; return 1 + await deep(k - 1); };
  check('deep', await deep(50000 * n), 50000);
  const list = [], sum = async i => { if (i === list.length) return 0; const x = await list[i]; return x + await sum(i + 1); };
  for (let i = 0; i < 20000; i++) list.push(i % 3 ? 1 : Promise.resolve(1));
  check('sum', await sum(0), 20000);
  next(0);
})().catch(e => { setTimeout(() => { throw e; }); });
