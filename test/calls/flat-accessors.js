// properties with getters on objects, a proxy, and getters of global names
const failed = [];
const same = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};
let reads = 0;
const Defined = { a: 1 };
Object.defineProperty(Defined, 'b', { get() { return ++reads; } });
same('defined', [ Defined.a, Defined.b, Defined.b ], [ 1, 1, 2 ]);
const target = { a: 1 };
const proxy = new Proxy(target, { get: (object, key) => object[key] ?? key });
same('proxy', [ proxy.a, proxy.b, target.a ], [ 1, 'b', 1 ]);
Object.defineProperty(globalThis, 'counted', { get() { return After.a; }, configurable: true });
const thrown = fn => {
  try { return fn(); } catch (e) { return e.name; }
};
same('before', thrown(() => counted), 'ReferenceError');
const After = { a: counter() };
function counter() { return ++reads; }
same('after', [ counted, After.a ], [ 3, 3 ]);
const object = { get x() { return Late.a; } };
same('own getter before', thrown(() => object.x), 'ReferenceError');
const Late = { a: 1 };
same('own getter', object.x, 1);

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
