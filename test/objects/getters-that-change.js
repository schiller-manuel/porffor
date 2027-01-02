// getters can change what is listed or copied after them
const check = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${got} instead of ${want}`); };
const name = Symbol('name'), last = Symbol('last'), log = [];
const make = () => ({
  z: 1,
  get a() { log.push('a'); delete this.gone; Object.defineProperty(this, 'hidden', { enumerable: false }); this.changed = 'new'; this.added = 1; delete this[last]; return 2; },
  gone: 3, hidden: 4, changed: 5,
  get 7() { log.push('7'); return 'seven'; },
  get [name]() { log.push('name'); return 'symbol'; },
  [last]: 6
});
const text = o => Reflect.ownKeys(o).map(k => `${String(k)}=${o[k]}`).join();
const ran = want => { check(log.join(), want, 'order of getters'); log.length = 0; };
const all = when => {
  check(Object.values(make()).join(), 'seven,1,2,new', when + ', values');
  ran('7,a');
  check(Object.entries(make()).join(';'), '7,seven;z,1;a,2;changed,new', when + ', entries');
  ran('7,a');
  const copied = '7=seven,z=1,a=2,changed=new,Symbol(name)=symbol';
  check(text({ ...make() }), copied, when + ', spread');
  ran('7,a,name');
  check(text(Object.assign({}, make())), copied, when + ', assign');
  ran('7,a,name');
  const { z, ...rest } = make();
  check(text(rest), '7=seven,a=2,changed=new,Symbol(name)=symbol', when + ', rest');
  ran('7,a,name');
  let other;
  ({ a: other, ...other } = make());
  check(text(other), '7=seven,z=1,changed=new,added=1,Symbol(name)=symbol', when + ', rest after the getter');
  ran('a,7,name');
  const list = { one: { value: 1 }, get two() { delete this.three; return { value: 2 }; }, three: { value: 3 } };
  check(Object.getOwnPropertyNames(Object.defineProperties({}, list)).join(), 'one,two', when + ', defineProperties');
  const from = { get x() { return 'x'; }, y: 'y' };
  check(text(Object.assign({ set x(v) { delete from.y; } }, from)), 'x=undefined', when + ', assign to a setter');
  const array = [ 1, 2, 3 ];
  Object.defineProperty(array, 'more', { get() { return array.pop(); }, enumerable: true });
  array.end = 'end';
  check(Object.values(array).join(), '1,2,3,3,end', when + ', array');
};
all('before it runs');
if (process.argv.length) all('at run time');
