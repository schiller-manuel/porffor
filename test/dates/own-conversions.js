// dates that convert themselves, next to others that don't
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
const five = '5,5,-5,5,5,true,true,false,Thu Jan 01 1970,Thu Jan 01 1970';
changed('valueOf', d => { d.valueOf = () => 5; }, five);
changed('defined valueOf', d => { Object.defineProperty(d, 'valueOf', { value: () => 5 }); }, five);
changed('valueOf as a getter', d => { Object.defineProperties(d, { valueOf: { get: () => () => 5 } }); }, five);
changed('assigned valueOf', d => { Object.assign(d, { valueOf() { return 5; } }); }, five);
changed('computed valueOf', d => { d[[ 'x', 'y', 'value' ][n] + 'Of'] = () => 5; }, five);
changed('toString', d => { d.toString = () => 'text'; }, '2,2,-2,2,2,true,false,false,text,text1');
changed('no number', d => { d.valueOf = () => ({}); d.toString = () => '6'; }, '6,6,-6,6,6,true,true,false,6,61');
changed('toPrimitive', d => { Object.defineProperty(d, Symbol.toPrimitive, { value: hint => hint === 'number' ? 7 : 'as ' + hint }); }, '7,7,-7,7,7,true,true,false,as string,as default1');
changed('another property', d => { d.name = 'x'; }, plain);
changed('prototype', d => { Object.setPrototypeOf(d, { valueOf: () => 8, toString: () => 'eight' }); }, '8,8,-8,8,8,true,true,false,eight,9');

class Day extends Date { valueOf() { return 10; } }
class Night extends Date {}
const day = new Day(n), night = new Night(n);
unknown.day = day;
unknown.night = night;
check('subclass', use(day), '10,10,-10,10,10,true,true,false,Thu Jan 01 1970,Thu Jan 01 1970');
check('unknown subclass', use(unknown.day), '10,10,-10,10,10,true,true,false,Thu Jan 01 1970,Thu Jan 01 1970');
check('empty subclass', use(night), plain);
check('unknown empty subclass', use(unknown.night), plain);
others('subclasses');

if (failed) throw new Error(`${failed} failed`);
console.log('ok');
