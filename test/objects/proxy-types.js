// proxies that are only made inside other values: their type has to be known to exist
const list = [ [ new Proxy(() => 1, {}), 'function' ], [ new Proxy({}, {}), 'object' ], [ new Proxy(class {}, {}), 'function' ] ];
for (const [ value, type ] of list) if (typeof value !== type) throw new Error(`${typeof value} instead of ${type}`);
if (list[0][0]() !== 1) throw new Error('call');
console.log('ok');
