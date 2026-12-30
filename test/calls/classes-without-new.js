// what calls functions it is given throws a TypeError for a class, also where nothing else needs the class
const n = process.argv.length;
class A { constructor(x) { this.x = x; } }
class B extends A { constructor(x) { super(x); } }
const got = f => { try { f(); return 'nothing'; } catch (e) { return `${e.constructor.name} ${e instanceof TypeError}`; } };
const check = (name, f) => { if (got(f) !== 'TypeError true') throw new Error(`${name}: ${got(f)}`); };
check('map', () => [ n ].map(class { constructor(x) { this.x = x; } }));
check('sort', () => [ n, 1, 2 ].sort(class {}));
check('getter', () => { const o = {}; o['k' + n] = 1; Object.defineProperty(o, 'x', { get: A }); return o.x; });
check('setter', () => { const o = {}; o['k' + n] = 1; Object.defineProperty(o, 'x', { set: class S { constructor(v) { this.v = v; } } }); o.x = 1; });
check('derived getter', () => { const o = {}; o['k' + n] = 1; Object.defineProperty(o, 'x', { get: class extends B {} }); return o.x; });
check('trap', () => new Proxy({}, { get: class {} }).x);
check('replace', () => ('a' + n).replace(/\d/, B));
Promise.resolve(n).then(class F {}).then(() => 'nothing', e => `${e.constructor.name} ${e.message.includes('F')}`)
  .then(s => { if (s !== 'TypeError true') throw new Error('then: ' + s); console.log('fine'); });
