// what all promises inherit is replaced while the same calls of then and catch go on
const one = Number(JSON.parse('1')), two = one + 1, three = one + 2;
const log = [];
const say = x => { log.push(x); };
class Sub extends Promise {}

const calls = () => [ Promise.resolve(one).then(say), Promise.reject(two).catch(say), Promise.reject(three).then(undefined, say) ];
const give = own => {
  for (const x of calls()) if (!(x instanceof Promise) || x instanceof Sub !== own) throw new Error(`${own} ${log.length}`);
};
for (let i = 0; i < 3; i++) give(false);
Promise.prototype.constructor = Sub;
give(true);
Promise.prototype.constructor = Promise;
give(false);
Object.defineProperty(Promise, Symbol.species, { configurable: true, value: Sub });
give(true);
Object.defineProperty(Promise, Symbol.species, { get() { return this; } });
give(false);

setTimeout(() => {
  if (log.join('') !== '123'.repeat(7)) throw new Error(log.join(' '));
  console.log('ok');
}, 0);
