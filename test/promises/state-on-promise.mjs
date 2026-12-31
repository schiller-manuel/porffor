// as React keeps the state of a promise on it
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const noop = () => {};
const track = t => { switch (t.status) { case 'fulfilled': return t.value; case 'rejected': throw t.reason; default: if (typeof t.status !== 'string') { t.status = 'pending'; t.then(v => { if (t.status === 'pending') { t.status = 'fulfilled'; t.value = v; } }, e => { if (t.status === 'pending') { t.status = 'rejected'; t.reason = e; } }); } else t.then(noop, noop); throw t; } };
const ok = Promise.resolve({ n: 1 }), bad = Promise.reject(new Error('no')), own = { then(f) { f({ n: 9 }); } }, late = new Promise(r => setTimeout(() => r({ n: 3 }), 5)); bad.catch(noop);
const go = async t => { for (let i = 0; i < 5; i++) try { return track(t).n; } catch (e) { if (e !== t) return e.message; await new Promise(r => setTimeout(r, 4)); } };
say(await go(ok), await go(bad), await go(own), await go(late), ok.status, bad.status, ok.value.n, late.value.n);
ok.then = f => f({ n: 100 }); say((await ok).n, await new Promise(r => ok.then(v => r(v.n))));
Promise.prototype.then = new Proxy(Promise.prototype.then, { apply(f, self, args) { say('then', args.length); return Reflect.apply(f, self, args); } });
say(await late.then(v => v.n + 1)); late.catch(noop);

const want = [
  '1 no 9 3 fulfilled rejected 1 3',
  '1 100',
  'then 1',
  '4',
  'then 2'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
