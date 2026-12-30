// dates, lists and functions given other prototypes where nothing is known about them
process.env.TZ = 'UTC';
const n = process.argv.length; // 2, only known when it runs
let failed = 0;
const check = (name, got, want) => {
  if (got === want) return;
  failed++;
  console.log(`${name}: got ${got}, expected ${want}`);
};
const unknown = JSON.parse('{}'); // nothing is known about what is read from it
const name = [ 'x', 'y', 'it' ][n];
const is = x => [ x instanceof Date, x instanceof Array, x instanceof Function, x instanceof Error, x instanceof Object ].map(Number).join('');

const kept = new Date(1), bare = new Date(2), own = new Date(3), error = new Date(4);
check('dates', [ kept, bare, own, error ].map(is).join(), '10001,10001,10001,10001');
unknown[name] = bare;
Object.setPrototypeOf(unknown[name], null);
unknown[name] = own;
Object.setPrototypeOf(unknown[name], { getTime() { return 'own'; } });
unknown[name] = error;
unknown[name].__proto__ = Error.prototype;
check('dates after', [ kept, bare, own, error ].map(is).join(), '10001,00000,00001,00011');
check('kept', kept.getTime(), 1);
check('kept its class', kept.constructor.name, 'Date');
check('without any', typeof bare.getTime, 'undefined');
check('another method', own.getTime(), 'own');
check('another class', error.constructor.name, 'Error');
check('without the method', typeof error.getTime, 'undefined');
check('a method of the other', error.message, '');

const list = [ n, 1 ], other = [ n, 1 ];
unknown[name] = other;
unknown[name].__proto__ = { push() { return 'pushed'; }, join() { return 'joined'; } };
check('list', list.push(5) + list.join(), '32,1,5');
check('list after', other.push(5) + other.join(), 'pushedjoined');
check('lists', is(list) + ',' + is(other), '01001,00001');

const f = () => n, g = () => n;
unknown[name] = g;
unknown[name].__proto__ = { call() { return 'called'; } };
check('function', f.call(null), 2);
check('function after', g.call(null), 'called');
check('functions', is(f) + ',' + is(g), '00101,00001');

if (failed) throw new Error(`${failed} failed`);
console.log('ok');
