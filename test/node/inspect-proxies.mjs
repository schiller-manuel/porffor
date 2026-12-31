
// util.inspect shows the target of a proxy, also one that only traps see
import util from 'node:util';
const check = (name, got, want) => { if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`); };
const unknown = x => process.argv.length > 90 ? null : x;
// newer versions say that it is one
const shown = (x, options) => util.inspect(unknown(x), options).replace(/^Proxy\(([^]*)\)$/, '$1');
const traps = {
  get: (t, k) => t.data[k], set: () => true, has: () => false, deleteProperty: () => true, ownKeys: () => [], getOwnPropertyDescriptor() {}, defineProperty: () => true, getPrototypeOf: () => null, setPrototypeOf: () => true
};
const deep = { data: { b: { c: { d: { e: { f: 1 } } } } }, list: [ 1, 2 ] };
const options = { breakLength: Infinity, compact: 20 };
check('object', shown(new Proxy(deep, traps), options), '{ data: { b: { c: [Object] } }, list: [ 1, 2 ] }');
check('deeper', shown(new Proxy(deep, traps), { ...options, depth: 9 }), '{ data: { b: { c: { d: { e: { f: 1 } } } } }, list: [ 1, 2 ] }');
check('array', shown(new Proxy([ { x: 1 } ], { ...traps, get: () => undefined }), options), '[ { x: 1 } ]');
check('both', util.inspect(new Proxy({ x: 1 }, { get: undefined }), { ...options, showProxy: true }), 'Proxy [ { x: 1 }, { get: undefined } ]');
const { proxy, revoke } = Proxy.revocable({}, {});
revoke();
check('revoked', util.inspect(unknown(proxy)), '<Revoked Proxy>');
console.log('fine');
