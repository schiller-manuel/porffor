// what depends on prototypes that code nothing is known about has changed before
const n = process.argv.length; // 2, only known when it runs
let failed = 0;
const check = (name, got, want) => {
  if (got === want) return;
  failed++;
  console.log(`${name}: got ${got}, expected ${want}`);
};
const unknown = JSON.parse('{}'); // nothing is known about what is read from it
const name = [ 'x', 'y', 'it' ][n];
const change = (o, proto) => {
  unknown[name] = o;
  unknown[name].__proto__ = proto;
};

const f = () => n, g = () => n;
change(g, { call() { return 'called'; } });
check('function', f instanceof Function, true);
check('changed function', g instanceof Function, false);

class A {}
class B extends A {}
const kept = new B(), a = new B(), b = new B(), c = { own: 1 };
change(a, A.prototype);
change(b, null);
change(c, B.prototype);
check('instance', kept instanceof B, true);
check('instance of the parent only', a instanceof B, false);
check('instance of the parent', a instanceof A, true);
check('instance without prototype', b instanceof Object, false);
check('literal as instance', c instanceof A, true);
check('its prototype', Object.getPrototypeOf(c) === B.prototype, true);
check('no prototype', Object.getPrototypeOf(b), null);
check('kept prototype', Object.getPrototypeOf(kept) === B.prototype, true);

class Other { constructor() { this.made = 'other'; } name() { return 'other'; } }
class First { constructor() { this.made = 'first'; } name() { return 'first'; } }
class Child extends First { name() { return super.name() + '!'; } }
change(Child, Other);
check('constructor of the new parent', new Child().made, 'other');
check('method of the old parent', new Child().name(), 'first!');
change(Child.prototype, Other.prototype);
check('method of the new parent', new Child().name(), 'other!');

if (failed) throw new Error(`${failed} failed`);
console.log('ok');
