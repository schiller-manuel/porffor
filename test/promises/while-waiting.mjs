// timers and ticks run while the program itself waits, what they throw keeps its fields
class Late extends Error { constructor(n) { super('late ' + n); this.n = n; } }
const wait = ms => new Promise(r => setTimeout(r, ms));
const log = [];
setTimeout(() => log.push('timer'), 1);
await wait(3);
process.nextTick(() => log.push('tick'));
await null;
log.push('after');

process.on('uncaughtException', e => { log.push('uncaught ' + e.message + ' ' + e.n * 2); });
setTimeout(() => { throw new Late(1); }, 1);
process.nextTick(() => { throw new Late(2); });
await wait(4);
try { await Promise.reject(new Late(3)); } catch (e) { log.push(e.message, e.n, e instanceof Late); }

const got = log.join(' '), want = 'timer tick after uncaught late 2 4 uncaught late 1 2 late 3 3 true';
if (got !== want) throw new Error(`${got}\ninstead of\n${want}`);
