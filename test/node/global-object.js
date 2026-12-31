// globals of node that are read from the global object, each under a name and in a way of its own
const failed = [];
const has = (how, x, kind = 'function') => { if (typeof x !== kind) failed.push(`${how}: ${typeof x}`); };

has('itself', global.setImmediate);
has('a text', globalThis['clearImmediate']);
const { setInterval: every } = global;
has('taken apart', every);

(function () {
  // lodash
  const freeGlobal = typeof global === 'object' && global && global.Object === Object && global;
  const freeSelf = typeof self === 'object' && self && self.Object === Object && self;
  const root = freeGlobal || freeSelf || Function('return this')();
  const Buffer = root.Buffer;
  has('through a condition', Buffer);
  function run(context) {
    context = context == null ? root : Object.assign({}, context);
    has('assigned to a parameter', context.setTimeout);
    has('one of two', context.clearTimeout !== root.clearTimeout && context.clearTimeout, 'boolean');
    has('one of two', root.clearTimeout);
  }
  run();
})();

has('code made of a text', (() => { const root = Function('return this')(); return root.clearInterval; })());
has('a function called without a receiver', (function () { return this; })().queueMicrotask);

const find = () => {
  if (typeof globalThis === 'object') return globalThis;
  try { return this || new Function('return this')(); } catch { return null; }
};
has('a result', find().structuredClone);

const packed = {};
packed.g = find();
has('a property', packed.g.TextEncoder);
has('a property of a literal', { env: { root: global } }.env.root.TextDecoder);

(function (root, factory) { factory(root); })(typeof window !== 'undefined' ? window : global, function (w, none) {
  has('a parameter', w.Event);
  has('a default', ((x = w) => x.EventTarget)());
});

class Host { root = globalThis; static get(host) { return host.root.AbortController; } }
has('a field', Host.get(new Host()));

const inner = root => { { const root = { btoa: 1 }; has('another variable of that name', root.btoa, 'number'); } return 'URLSearchParams' in root; };
has('whether it has a name', inner(global) && 1, 'number');

if (failed.length) throw new Error(failed.join('\n'));
setImmediate(() => console.log('ok'));
