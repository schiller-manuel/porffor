// promises only their resolving functions know stay alive with what waits for them
const [ hidden ] = JSON.parse('[1]').map(() => ({ make: f => new Promise(f), resolvers: () => Promise.withResolvers(), call: (f, x) => f(x) }));
const ballast = 'x'.repeat(12000000), n = 300;
let sum = 0, failed = 0, made = [];
const garbage = k => { for (let i = 0; i < k; i++) made[i & 1023] = { i, text: 'a' + i }; };

const kept = [], refused = [], found = [], given = [];
const fill = from => {
  for (let i = from; i < from + n; i++) {
    new Promise(resolve => { kept.push(resolve); }).then(x => { sum += x.v; });
    new Promise((resolve, reject) => { refused.push(reject); }).then(() => {}, x => { failed += x.v; });
    const { promise, resolve } = Promise.withResolvers();
    promise.then(x => ({ v: x.v + 1 })).then(x => { sum += x.v; });
    found.push(resolve);
    hidden.make((resolve, reject) => { given.push(resolve, reject); }).then(x => { sum += x.v; });
    const other = hidden.resolvers();
    other.promise.then(x => { sum += x.v; });
    given.push(other.resolve, other.reject);
  }
};
const settle = from => {
  for (let i = from; i < from + n; i++) {
    kept[i]({ v: 1 });
    refused[i]({ v: 1 });
    found[i]({ v: 1 });
    for (const f of given.slice(i * 4, i * 4 + 4)) hidden.call(f, { v: 1 });
    if (i % 50 === 0) garbage(20000);
  }
};

fill(0);
garbage(600000);
fill(n);
garbage(600000);
// old promises with new values
settle(0);
garbage(600000);
await null;
settle(n);
garbage(600000);
for (let i = 0; i < 5; i++) await null;
if (sum !== n * 2 * 5 || failed !== n * 2) throw new Error(`${sum} and ${failed}`);
console.log(ballast.length === 12000000 ? 'ok' : 'gone');
