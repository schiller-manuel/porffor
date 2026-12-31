
// structuredClone clones no proxies and doesn't ask their traps
const check = (name, got, want) => { if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`); };
const unknown = x => process.argv.length > 90 ? null : x;
const tell = value => { try { return JSON.stringify(structuredClone(unknown(value))); } catch (e) { return `${e.name}: ${e.message}`; } };
const asked = [], proxy = target => new Proxy(target, { get(t, k) { asked.push(k); return t[k]; }, getPrototypeOf(t) { asked.push('prototype'); return null; } });
class Mine { x = 1; }

const refused = name => `DataCloneError: ${name} could not be cloned.`;
check('object', tell(proxy({ a: 1 })), refused('#<Object>'));
check('array', tell(proxy([ 1 ])), refused('[object Array]'));
check('map', tell(proxy(new Map())), refused('#<Map>'));
check('instance', tell(proxy(new Mine())), refused('#<Mine>'));
check('proxy of a proxy', tell(proxy(proxy({}))), refused('#<Object>'));
check('in an object', tell({ x: proxy({ a: 1 }) }), refused('#<Object>'));
check('in an array', tell([ proxy({ a: 1 }) ]), refused('#<Object>'));
check('in a map', tell(new Map([ [ 1, proxy({}) ] ])), refused('#<Object>'));
const { proxy: revoked, revoke } = Proxy.revocable({}, {});
revoke();
check('revoked', tell(revoked), refused('null'));
check('asked', asked.length, 0);
check('others', tell(new WeakMap()) + tell(Promise.resolve()), refused('#<WeakMap>') + refused('#<Promise>'));
check('symbol', tell(Symbol('name')), refused('Symbol(name)'));
check('own text', tell(proxy({ toString: () => 'own' })), refused('[object Object]'));
check('plain', tell({ a: 1, get b() { return [ 2 ]; } }), '{"a":1,"b":[2]}');
console.log('fine');
