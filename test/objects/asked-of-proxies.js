
// what Array.isArray, Object.isFrozen, Object.isExtensible and instanceof say about proxies nobody knows
const unknown = x => JSON.parse(Math.random() > 2 ? '1' : 'null') ?? x;
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got}, not ${want}`); };
const refused = (name, f) => {
  let e = null;
  try { f(); } catch (x) { e = x; }
  check(name, e?.name, 'TypeError');
};

const isArray = x => Array.isArray(x), isFrozen = x => Object.isFrozen(x), isExtensible = x => Object.isExtensible(x), isMap = x => x instanceof Map;
const over = (x, traps = {}) => new Proxy(x, traps);
const gone = x => { const { proxy, revoke } = Proxy.revocable(x, {}); revoke(); return proxy; };

check('list', isArray(unknown([])), true);
check('object', isArray(unknown({})), false);
check('over a list', isArray(unknown(over([]))), true);
check('over over a list', isArray(unknown(over(over([])))), true);
check('over over over a list', isArray(unknown(over(over(over([ 1 ]))))), true);
check('over an object', isArray(unknown(over({}))), false);
check('over over an object', isArray(unknown(over(over({})))), false);
check('over the prototype', isArray(unknown(over(Array.prototype))), true);
check('over a function', isArray(unknown(over(() => 1))), false);
refused('gone', () => isArray(unknown(gone([]))));
refused('gone, not looked at', () => { Array.isArray(unknown(gone([]))); });
refused('over what is gone', () => isArray(unknown(over(gone([])))));
refused('frozen, gone', () => isFrozen(unknown(gone({}))));
refused('extensible, gone', () => isExtensible(unknown(gone({}))));

const asked = [], traps = {
  isExtensible(t) { asked.push('isExtensible'); return Reflect.isExtensible(t); },
  ownKeys(t) { asked.push('ownKeys'); return Reflect.ownKeys(t); },
  getOwnPropertyDescriptor(t, k) { asked.push('descriptor ' + k); return Reflect.getOwnPropertyDescriptor(t, k); },
  getPrototypeOf(t) { asked.push('getPrototypeOf'); return Map.prototype; }
};
const said = (name, got, want, list) => { check(name, got, want); check(name + ', asked', asked.splice(0).join(), list); };
said('open', isFrozen(unknown(over({ a: 1 }, traps))), false, 'isExtensible');
said('frozen', isFrozen(unknown(over(Object.freeze({ a: 1 }), traps))), true, 'isExtensible,ownKeys,descriptor a');
said('closed', isFrozen(unknown(over(Object.preventExtensions({ a: 1 }), traps))), false, 'isExtensible,ownKeys,descriptor a');
said('extensible', isExtensible(unknown(over({}, traps))), true, 'isExtensible');
said('not extensible', isExtensible(unknown(over(Object.freeze({}), traps))), false, 'isExtensible');
said('says it is a map', isMap(unknown(over({}, traps))), true, 'getPrototypeOf');
said('below one that says it', isMap(unknown(Object.create(over({}, traps)))), true, 'getPrototypeOf');
said('over a map', isMap(unknown(over(new Map()))), true, '');
said('over an object', isMap(unknown(over({}))), false, '');
said('an object', isMap(unknown({})), false, '');

console.log('fine');
