// esbuild's `__require` in ES modules that make a `require` for it
import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);
import util from 'node:util';
import path from 'node:path';
import { __require as shared } from './modules/esbuild-chunk.mjs';
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var a=(t=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(t,{get:(o,n)=>(typeof require<"u"?require:o)[n]}):t)(function(t){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+t+'" is not supported')}),b=a;
var old = typeof require !== "undefined" ? require : (x) => { throw new Error('Dynamic require of "' + x + '" is not supported'); };

const check = (actual, expected, what) => { if (actual !== expected) throw new Error(`${what}: ${actual}, not ${expected}`); };
check(__require('util'), util, 'util');
check(__require('node:path'), path, 'path');
check(a('util') === util && b('path') === path && old('node:util') === util && shared('path') === path, true, 'the other ways to write it');

const { AsyncLocalStorage } = __require('async_hooks'), storage = new AsyncLocalStorage();
check(storage.run({ id: 7 }, () => storage.getStore().id), 7, 'AsyncLocalStorage');
