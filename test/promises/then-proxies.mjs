// then, catch and finally of promises replaced by functions, bound functions and proxies
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const was = Promise.prototype.then, calls = [];
const replace = f => { Promise.prototype.then = f; };
const tried = f => { try { return f(); } catch (e) { return e.name; } };
const all = [
  function (...args) { calls.push('plain'); return was.apply(this, args); },
  new Proxy(was, {}),
  new Proxy(was, { apply(f, self, args) { calls.push('trap ' + args.length); return Reflect.apply(f, self, args); } }),
  new Proxy(function (...args) { calls.push('behind'); return was.apply(this, args); }, {})
];
for (const f of all) {
  replace(f);
  const p = Promise.resolve(3);
  const a = p.catch(() => 0), b = p.finally(() => 7), c = p.then(x => x + 1), d = Promise.reject(4).catch(x => x * 2), e = Promise.all([ p, 5 ]), g = Promise.race([ p ]);
  replace(was);
  say((await Promise.all([ a, b, c, d, e, g ])).join(), calls.splice(0).join());
}
for (const f of [ {}, new Proxy({}, {}), 3, undefined ]) {
  replace(f);
  const got = [ tried(() => Promise.resolve(1).catch(() => 0)), tried(() => Promise.resolve(1).finally(() => 0)) ];
  replace(was);
  say(got.join());
}
// objects with such a then
for (const f of [ ok => ok('own'), new Proxy(ok => ok('proxy'), {}), new Proxy({}, {}) ]) {
  const o = { then: f, n: 1 };
  const got = await o;
  say(typeof got, typeof got === 'object' ? got.n : got, typeof await Promise.resolve(o), typeof await (async () => o)());
}

const want = [
  '3,3,4,8,3,5,3 plain,plain,plain,plain,plain,plain,plain',
  '3,3,4,8,3,5,3 ',
  '3,3,4,8,3,5,3 trap 2,trap 2,trap 1,trap 2,trap 2,trap 2,trap 2',
  '3,3,4,8,3,5,3 behind,behind,behind,behind,behind,behind,behind',
  'TypeError,TypeError',
  'TypeError,TypeError',
  'TypeError,TypeError',
  'TypeError,TypeError',
  'string own string string',
  'string proxy string string',
  'object 1 object object'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
