// Date.prototype.valueOf replaced by a copy of another class's methods
process.env.TZ = 'UTC';
const n = process.argv.length; // 2, only known when it runs
let failed = 0;
const check = (name, got, want) => {
  if (got === want) return;
  failed++;
  console.log(`${name}: got ${got}, expected ${want}`);
};
const use = d => [ d - 0, +d, d * -1, Number(d), Math.max(d, 1), d < 50, d >= 5, d == 5, `${d}`.slice(0, 15), String(d + 1).slice(0, 15) ].join();
const plain = '2,2,-2,2,2,true,false,false,Thu Jan 01 1970,Thu Jan 01 1970';
const unknown = JSON.parse('{}'); // nothing is known about what is read from it
const known = new Date(n), other = new Date(n + 1);
unknown.d = known;
check('known, before', use(known), plain);
check('unknown, before', use(unknown.d), plain);
check('constructor', unknown.d.constructor.name, 'Date');
class Money { constructor(x) { this.x = x; } valueOf() { return 12; } }
unknown.money = new Money(n);
check('another class', unknown.money - n, 10);
Object.defineProperties(unknown.d.constructor.prototype, Object.getOwnPropertyDescriptors(Money.prototype));
check('known', use(known), '12,12,-12,12,12,true,true,false,Thu Jan 01 1970,Thu Jan 01 1970');
check('unknown', use(unknown.d), '12,12,-12,12,12,true,true,false,Thu Jan 01 1970,Thu Jan 01 1970');
check('the other', use(other), '12,12,-12,12,12,true,true,false,Thu Jan 01 1970,Thu Jan 01 1970');

if (failed) throw new Error(`${failed} failed`);
console.log('ok');
