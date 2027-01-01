// dates with a prototype of their own, next to others without
process.env.TZ = 'UTC';
const n = process.argv.length; // 2, only known when it runs
let failed = 0;
const check = (name, got, want) => {
  if (got === want) return;
  failed++;
  console.log(`${name}: got ${got}, expected ${want}`);
};
const use = d => [ d - 0, +d, d * -1, Number(d), Math.max(d, 1), d < 50, d >= 5, d == 5, `${d}`.slice(0, 15), String(d + 1).slice(0, 15) ].join();
const plain = '2,2,-2,2,2,true,false,false,Thu Jan 01 1970,Thu Jan 01 1970', next = '3,3,-3,3,3,true,false,false,Thu Jan 01 1970,Thu Jan 01 1970';
const unknown = JSON.parse('{}'); // nothing is known about what is read from it
const other = new Date(n + 1);
unknown.other = other;
const others = when => { check('another date after ' + when, use(other), next); check('an unknown one after ' + when, use(unknown.other), next); };
const changed = (name, change, want) => {
  const d = new Date(n);
  unknown.d = d;
  check('before ' + name, use(d), plain);
  change(d);
  check(name, use(d), want);
  check(name + ', unknown', use(unknown.d), want);
  others(name);
};
changed('one below Date.prototype', d => { Object.setPrototypeOf(d, Object.create(Date.prototype, { valueOf: { value: () => 9 } })); }, '9,9,-9,9,9,true,true,false,Thu Jan 01 1970,Thu Jan 01 1970');
changed('nothing more', d => { Object.setPrototypeOf(d, Object.create(Date.prototype)); }, plain);
changed('none', d => { Object.setPrototypeOf(d, null); d.toString = () => '7'; }, '7,7,-7,7,7,true,true,false,7,71');
changed('back again', d => { Object.setPrototypeOf(d, null); Object.setPrototypeOf(d, Date.prototype); }, plain);

if (failed) throw new Error(`${failed} failed`);
console.log('ok');
