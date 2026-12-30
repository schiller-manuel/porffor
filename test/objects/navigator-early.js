const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
say(typeof navigator, typeof navigator.userAgent, typeof navigator.hardwareConcurrency, navigator === globalThis.navigator, 'navigator' in globalThis);
const isMac = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform || '');
say(typeof isMac);
globalThis.shown = 5; shown++; say(shown, globalThis.shown, Object.keys(globalThis).includes('shown'));
Error.stackTraceLimit = 3; say(Error.stackTraceLimit, 'stackTraceLimit' in TypeError, TypeError.stackTraceLimit);
class My extends Error { constructor(...a) { super(...a); Error.captureStackTrace(this, My); } }
const m = new My('hey'); say(m.message, typeof m.stack, Object.keys(m).join(), m instanceof My);
queueMicrotask(() => say('micro')); Promise.resolve(1).then(console.log);
setTimeout(() => say('late', typeof clearTimeout(setTimeout(() => say('never'), 1))), 2);
say(typeof structuredClone({ a: [ 1 ] }).a, atob(btoa('xyz')));
performance.mark?.('a'); say(typeof performance.now(), global === globalThis, typeof self);

const want = [
  'object string number true true',
  'boolean',
  '6 6 true',
  '3 true 3',
  'hey string  true',
  'object xyz',
  'number true undefined',
  'micro',
  'late undefined'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
