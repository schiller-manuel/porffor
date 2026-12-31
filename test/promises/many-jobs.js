// jobs run in the order they were queued in, however many wait, and what they get lives until then
const fail = (what, got, want) => { throw new Error(`${what}: ${got}, not ${want}`); };
const same = (what, got, want) => { if (got !== want) fail(what, got, want); };
const some = JSON.parse('[1000, 3, 40]');
// what survives a small collection is old from 8 MB on
const ballast = 'x'.repeat(12000 * some[0]);
const garbage = n => { let last; for (let i = 0; i < n; i++) last = { i, text: 'g' + i, list: [ i, last?.i ] }; return last; };

// waits are longer and shorter in turns, so the list of jobs grows, empties and is used again from the start
const waves = async () => {
  for (const n of [ 1, 63, 64, 65, some[0], 5, 130, 3 * some[0], 2 ]) {
    const ran = [];
    let queued = 0;
    const more = i => { ran.push(i); if (i % 3 === 0 && queued < n * 2) { queueMicrotask(() => ran.push(-i)); queued++; } return i; };
    for (let i = 0; i < n; i++) {
      if (i % 2) Promise.resolve(i).then(more); else queueMicrotask(() => more(i));
    }
    const first = ran.length;
    for (let k = 0; k < 4; k++) await null;
    same(`run at once, ${n}`, first, 0);
    const want = [];
    for (let i = 0; i < n; i++) want.push(i);
    for (let i = 0; i < n; i += 3) want.push(-i);
    same(`order of ${n}`, ran.map(x => x + 0).join(), want.map(x => x + 0).join());
  }
};

// each job queues the next: the list never gets longer but moves on
const passing = async () => {
  let at = 0;
  const step = x => { at++; return x + 1; };
  let p = Promise.resolve(0);
  for (let i = 0; i < 500; i++) p = p.then(step);
  same('passed on', await p, 500);
  same('steps', at, 500);
  let left = 5000;
  await new Promise(done => { const again = () => { if (--left) queueMicrotask(again); else done(); }; again(); });
  same('left', left, 0);
};

// promises and jobs that are old get what is new
const old = async () => {
  const makers = [], heard = [], n = some[2];
  for (let i = 0; i < n; i++) makers.push(Promise.withResolvers());
  const kept = makers.map(x => x.promise), value = i => ({ name: 'n' + i, list: Array.from({ length: i }, (_, k) => 'e' + k) });
  const wait = i => makers[i].promise.then(o => { garbage(200); heard.push(`${i} ${o.name} ${o.list.join('')}`); return { again: o.name + '!' }; })
    .then(o => { garbage(50); heard.push(`${i} ${o.again}`); throw new Error('no ' + o.again); })
    .catch(e => { heard.push(`${i} ${e.message}`); return [ e ]; })
    .then(l => { heard.push(l.length + l[0].message); });
  // some wait for long, some since now, some only when it is settled
  for (let i = 0; i < n; i += 3) wait(i);
  garbage(900000);
  await null;
  for (let i = 1; i < n; i += 3) wait(i);
  garbage(600000);
  for (let i = 0; i < n; i++) {
    const { resolve, reject } = makers[i];
    if (i % 5 === 4) reject(new Error('why ' + i)); else resolve(value(i));
    // only the job has the value now
    if (i % 3 < 2) makers[i] = kept[i] = null; else if (i % 5 === 4) kept[i].catch(() => {});
  }
  garbage(600000);
  for (let i = 2; i < n; i += 3) wait(i);
  garbage(600000);
  for (let k = 0; k < 6; k++) { await null; garbage(1000); }
  const want = [];
  for (let i = 0; i < n; i++) {
    if (i % 5 === 4) { want.push(`${i} why ${i}`, `1why ${i}`); continue; }
    want.push(`${i} n${i} ${value(i).list.join('')}`, `${i} n${i}!`, `${i} no n${i}!`, `1no n${i}!`);
  }
  same('heard', heard.sort().join(), want.sort().join());
};

// old ones that go on with a new promise, or with an error nobody else has
const following = async () => {
  const n = some[2], heard = [];
  const start = Promise.withResolvers(), reasons = Promise.withResolvers();
  let go = [];
  for (let i = 0; i < n; i++) start.promise.then(() => new Promise(r => { go[i] = r; })).then(o => { heard.push(o.name + o.list); });
  const none = Array.from({ length: n }, (_, k) => Promise.any(Array.from({ length: 100 }, (_, i) => i === 1 ? Promise.reject(k) : reasons.promise)).catch(e => { heard.push(e.constructor.name + e.errors.slice(0, 3)); }));
  garbage(900000);
  await null;
  start.resolve();
  for (let k = 0; k < 4; k++) await null;
  for (let i = 0; i < n; i++) go[i]({ name: 'f' + i, list: [ i, 'l' + i ] });
  go = null;
  garbage(600000);
  await null;
  reasons.reject('why' + n);
  garbage(600000);
  await Promise.all(none);
  same('heard later', heard.join(' '), Array.from({ length: n }, (_, i) => `f${i}${i},l${i}`).concat(Array.from({ length: n }, (_, k) => `AggregateErrorwhy40,${k},why40`)).join(' '));
};

// what throws in between stops none of the others
const thrown = async () => {
  const ran = [], errors = [];
  const hear = e => { errors.push(e.message); };
  process.on('uncaughtException', hear);
  for (let i = 0; i < 200; i++) queueMicrotask(() => { ran.push(i); if (i % 50 === 7) throw new Error('at ' + i); });
  for (let i = 0; i < 100; i++) Promise.resolve({ i }).then(o => { if (o.i % 2) throw new Error('odd ' + o.i); return o; }).then(o => ran.push(o.i), e => ran.push(e.message));
  await new Promise(done => setTimeout(done, 5));
  process.off('uncaughtException', hear);
  same('all ran', ran.length, 300);
  same('last ones', ran.slice(-2).join(), '98,odd 99');
  same('errors', errors.join(), 'at 7,at 57,at 107,at 157');
};

waves().then(passing).then(old).then(old).then(following).then(thrown).then(() => console.log(ballast.length === 12000000 ? 'ok' : ballast));
