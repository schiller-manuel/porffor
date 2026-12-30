// queueMicrotask: order, arguments, errors, and nothing of it goes through Promise
const log = [];
const expected = 'this true, no arguments, then 1, a, b, async, uncaught boom, uncaught undefined, after the errors, not a function ERR_INVALID_ARG_TYPE, then 2, inner, a 1, unhandled later';
process.on('uncaughtException', error => log.push(`uncaught ${error && error.message}`));
process.on('unhandledRejection', error => log.push(`unhandled ${error.message}`));

queueMicrotask(function () {
  log.push(`this ${this === undefined || this === globalThis}`, arguments.length ? 'arguments' : 'no arguments');
});
Promise.resolve().then(() => log.push('then 1')).then(() => log.push('then 2'));
queueMicrotask(() => {
  log.push('a');
  queueMicrotask(() => log.push('inner'));
});

const then = Promise.prototype.then;
Promise.prototype.then = () => log.push('then was called');
queueMicrotask(() => log.push('b'));
Promise.prototype.then = then;

queueMicrotask(async () => {
  log.push('async');
  await null;
  log.push('a 1');
  throw new Error('later');
});
queueMicrotask(() => {
  throw new Error('boom');
});
queueMicrotask(() => {
  throw undefined;
});
queueMicrotask(() => log.push('after the errors'));
try {
  queueMicrotask({});
} catch (error) {
  queueMicrotask(() => log.push(`not a function ${error.code}`));
}

setTimeout(() => {
  if (log.join(', ') !== expected) {
    console.log(log.join(', '));
    process.exit(1);
  }
  let sum = 0;
  for (let i = 0; i < 1000; i++) queueMicrotask(() => {
    sum += i;
  });
  setTimeout(() => console.log(sum === 499500 ? 'ok' : sum), 1);
}, 1);
