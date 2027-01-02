// catch and finally call the then of the program and give what it gives, also when it gets one later
const one = Number(JSON.parse('1')), two = one + 1;
const log = [];
const say = x => { log.push(x); };

const calls = () => [ Promise.resolve(one).catch(say), Promise.resolve(two).catch(), Promise.resolve(two).catch(one), Promise.resolve(two).finally(say), Promise.resolve(two).finally(one) ];
for (const x of calls()) if (!(x instanceof Promise)) throw new Error('before');
Promise.prototype.then = function (f, g) { log.push(typeof f, typeof g); return two; };
for (const x of calls()) if (x !== two || typeof x !== 'number') throw new Error('after');
if (log.join(' ') !== 'undefined function undefined undefined undefined number function function number number') throw new Error(log.join(' '));
console.log('ok');
