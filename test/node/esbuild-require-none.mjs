// esbuild's `__require` in an ES module without a `require`
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var a=(t=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(t,{get:(o,n)=>(typeof require<"u"?require:o)[n]}):t)(function(t){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+t+'" is not supported')});

const check = (actual, expected, what) => { if (actual !== expected) throw new Error(`${what}: ${actual}, not ${expected}`); };
const message = f => { try { return f(); } catch (e) { return e.message; } };
check(message(() => __require('util')), 'Dynamic require of "util" is not supported', 'plain');
check(message(() => a('node:path')), 'Dynamic require of "node:path" is not supported', 'minified');
check(message(() => __require.resolve), undefined, 'property');
globalThis.require = x => 'global ' + x;
check([ __require('util'), a('path'), typeof __require.call ].join(), 'global util,global path,function', 'a global one');
