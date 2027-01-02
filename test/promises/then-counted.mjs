const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const late = Promise.resolve({ n: 3 }), was = Promise.prototype.then;
Promise.prototype.then = function (...args) { say('then', args.length, args.map(x => typeof x).join()); return was.apply(this, args); };
say(await late.then(v => v.n + 1)); late.catch(() => 0); late.finally(() => 0); say((await late).n); await Promise.all([ late ]);
const o = { async f() { return late; } }; say((await o.f()).n);

const want = [
  'then 1 function',
  '4',
  'then 2 undefined,function',
  'then 2 function,function',
  'then 1 function',
  '3',
  'then 2 function,function',
  'then 2 function,function',
  'then 2 function,function',
  '3'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
