
// Object.prototype.toString takes proxies of functions and arrays for functions and arrays, all others for plain objects
const check = (name, got, want) => { if (String(got) !== String(want)) throw new Error(`${name}: got ${got}, want ${want}`); };
const unknown = x => process.argv.length > 90 ? null : x;
const tag = x => Object.prototype.toString.call(x).slice(8, -1), proxy = x => new Proxy(x, {});

const things = unknown([ () => 1, function () {}, class {}, async () => 1, Math.max, (() => 1).bind(null), [], {}, new Date(0), /x/, new Error('x'), new String('x'), new Number(1), new Map() ]);
check('proxies', things.map(x => tag(proxy(x))), 'Function,Function,Function,AsyncFunction,Function,Function,Array,Object,Object,Object,Object,Object,Object,Map');
check('proxies of proxies', things.slice(0, 8).map(x => tag(proxy(proxy(x)))), 'Function,Function,Function,AsyncFunction,Function,Function,Array,Object');
check('typeof', things.slice(0, 8).map(x => typeof proxy(proxy(x))), 'function,function,function,function,function,function,object,object');

const named = new Proxy(() => 1, { get: (t, k) => k === Symbol.toStringTag ? 'Named' : t[k] });
check('with a tag', tag(named), 'Named');
const gone = [ () => 1, [] ].map(x => { const r = Proxy.revocable(x, {}); r.revoke(); try { return tag(r.proxy); } catch (e) { return e.name; } });
check('revoked', gone, 'TypeError,TypeError');
console.log('fine');
