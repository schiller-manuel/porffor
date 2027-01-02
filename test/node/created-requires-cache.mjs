// what a program does to the cache of requires counts for the files it asks for
import { createRequire } from 'node:module';
const check = (actual, expected, what) => { if (actual !== expected) throw new Error(`${what}: ${actual}, not ${expected}`); };
const ask = createRequire(import.meta.url), file = ask.resolve('./modules/asked/one.cjs');
const first = ask('./modules/asked/one.cjs');
check(ask('./modules/asked/one.cjs') === first && ask.cache[file].exports === first, true, 'kept');
ask.cache[file].exports = { name: 'mine' };
check(ask('./modules/asked/one.cjs').name, 'mine', 'other exports');
const two = ask.resolve('./modules/asked/two.cjs');
ask.cache[two] = { id: two, filename: two, loaded: true, exports: { name: 'never loaded' } };
check(ask('./modules/asked/two.cjs').name, 'never loaded', 'another module');
delete ask.cache[two];
check(ask('./modules/asked/two.cjs').name, 'two', 'taken out again');
