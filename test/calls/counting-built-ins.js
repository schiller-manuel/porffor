// built-ins that tell a missing argument from undefined, however they are called
const late = process.argv.length > 1;
const opaque = f => late ? f : null;
const same = (got, want, what) => { if (!Object.is(got, want)) throw new Error(`${what}: got ${String(got)}, expected ${String(want)}`); };

const day = new Date(NaN);
const at = (method, ...args) => { day.setTime(Date.UTC(2024, 4, 6, 7, 8, 9, 10)); method(...args); return day.getTime(); };
const list = () => late ? [ 5, 'b', 5, 7 ] : [];
const bytes = () => new Uint8Array(late ? [ 5, 6, 5, 7 ] : []);
const outcome = f => { try { return String(f()); } catch (e) { return e.name; } };

const cases = [
  [ 'UTC', () => Date, Date.UTC, [ [ 2024 ], [ 2024, 1, 3 ], [ 2024, 1, 3, 4, 5, 6, 7 ], [ 2024, 1, 3, 4, 5, 6, 7, 8, 9 ] ], x => x ],
  [ 'setUTCHours', () => day, Date.prototype.setUTCHours, [ [ 3 ], [ 3, undefined ], [ 3, 4 ], [ 3, 4, 5, 6 ], [] ], x => x ],
  [ 'setUTCMonth', () => day, Date.prototype.setUTCMonth, [ [ 3 ], [ 3, undefined ], [ 3, 4 ] ], x => x ],
  [ 'splice', list, Array.prototype.splice, [ [], [ 1 ], [ 1, undefined ], [ 1, 1 ], [ 1, 1, 'x' ], [ undefined ], [ 0, 9, 1, 2, 3, 4, 5, 6, 7, 8 ] ], (x, self) => x.join() + '|' + self.join() ],
  [ 'toSpliced', list, Array.prototype.toSpliced, [ [], [ 1 ], [ 1, undefined ], [ 1, 1 ], [ 1, 1, 'x', 'y' ] ], x => x.join() ],
  [ 'lastIndexOf', list, Array.prototype.lastIndexOf, [ [ 5 ], [ 5, undefined ], [ 5, 1 ], [] ], x => x ],
  [ 'lastIndexOf of bytes', bytes, Uint8Array.prototype.lastIndexOf, [ [ 5 ], [ 5, undefined ], [ 5, 1 ], [] ], x => x ],
  [ 'reduce', list, Array.prototype.reduce, [ [ (a, b) => a + '-' + b ], [ (a, b) => a + '-' + b, undefined ], [ (a, b) => a + '-' + b, 0 ] ], x => x ],
  [ 'reduce of nothing', () => [], Array.prototype.reduce, [ [ (a, b) => a ], [ (a, b) => a, undefined ], [ (a, b) => a, 3, 4, 5, 6, 7, 8 ] ], x => x ],
  [ 'reduceRight of bytes', bytes, Uint8Array.prototype.reduceRight, [ [ (a, b) => a + '-' + b ], [ (a, b) => a + '-' + b, undefined ] ], x => x ],
  [ 'String', () => undefined, String, [ [], [ undefined ], [ null ], [ 12 ], [ 'a', 'b' ] ], x => `<${x}>` ]
];

const expected = {
  UTC: [ 1704067200000, 1706918400000, 1706933106007, 1706933106007 ],
  setUTCHours: [ 1714964889010, NaN, 1714964649010, 1714964645006, NaN ],
  setUTCMonth: [ 1712387289010, NaN, 1712214489010 ],
  splice: [ '|5,b,5,7', 'b,5,7|5', '|5,b,5,7', 'b|5,5,7', 'b|5,x,5,7', '5,b,5,7|', '5,b,5,7|1,2,3,4,5,6,7,8' ],
  toSpliced: [ '5,b,5,7', '5', '5,b,5,7', '5,5,7', '5,x,y,5,7' ],
  lastIndexOf: [ 2, 0, 0, -1 ],
  'lastIndexOf of bytes': [ 2, 0, 0, -1 ],
  reduce: [ '5-b-5-7', 'undefined-5-b-5-7', '0-5-b-5-7' ],
  'reduce of nothing': [ 'TypeError', undefined, 3 ],
  'reduceRight of bytes': [ '7-5-6-5', 'undefined-7-5-6-5' ],
  String: [ '<>', '<undefined>', '<null>', '<12>', '<a>' ]
};

const ways = {
  call: (f, self, args) => f.call(self, ...args),
  apply: (f, self, args) => f.apply(self, args),
  'Reflect.apply': (f, self, args) => Reflect.apply(f, self, args),
  bound: (f, self, args) => f.bind(self)(...args),
  'bound with one': (f, self, args) => args.length ? f.bind(self, args[0])(...args.slice(1)) : f.bind(self)(),
  'in registers': (f, self, args) => {
    const o = { f: opaque(f) };
    switch (args.length) {
      case 0: return f.call(self);
      case 1: return f.call(self, args[0]);
      case 2: return f.call(self, args[0], args[1]);
      case 3: return f.call(self, args[0], args[1], args[2]);
      default: return o.f.call(self, ...args);
    }
  }
};
for (const [ name, self, f, lists, show ] of cases) for (const way in ways) lists.forEach((args, i) => {
  day.setTime(Date.UTC(2024, 4, 6, 7, 8, 9, 10));
  const o = self();
  let got;
  try { got = show(ways[way](opaque(f), o, args), o); } catch (e) { got = e.name; }
  same(got, expected[name][i], `${name}(${args.map(String)}) through ${way}`);
});

// written down in the program
const a = list(), u = bytes(), add = (x, y) => x + '-' + y;
same(a.lastIndexOf(5), 2, 'one argument');
same(a.lastIndexOf(5, undefined), 0, 'two arguments');
same(u.lastIndexOf(5), 2, 'one argument, bytes');
same(u.lastIndexOf(5, undefined), 0, 'two arguments, bytes');
same(a.reduce(add), '5-b-5-7', 'reduce');
same(a.reduce(add, undefined), 'undefined-5-b-5-7', 'reduce from undefined');
same(a.reduceRight(add), '7-5-b-5', 'reduceRight');
same(u.reduce(add, undefined), 'undefined-5-6-5-7', 'reduce of bytes from undefined');
same(a.toSpliced(1).join(), '5', 'toSpliced');
same(a.toSpliced(1, undefined).join(), '5,b,5,7', 'toSpliced by undefined');
same(a.splice(3, undefined).length, 0, 'splice by undefined');
same(a.splice(3).join(), '7', 'splice');
same(a.length, 3, 'length');
same(String(), '', 'String()');
same(String(late ? undefined : 1), 'undefined', 'String(undefined)');
same(new String().length, 0, 'new String()');
same(new String(late ? undefined : 1).length, 9, 'new String(undefined)');
same(Reflect.construct(String, []).length, 0, 'Reflect.construct without arguments');
same(Reflect.construct(String, [ undefined ]).length, 9, 'Reflect.construct with undefined');
same([ 1, null, undefined ].map(String).join(), '1,null,undefined', 'map(String)');
same(Date.UTC(late ? 2024 : 0), 1704067200000, 'UTC of a year');
same(at(h => day.setUTCHours(h), 3), Date.UTC(2024, 4, 6, 3, 8, 9, 10), 'setUTCHours');
same(at((h, m) => day.setUTCHours(h, m), 3), NaN, 'setUTCHours with undefined');
same(at(m => day.setUTCMinutes(m), 3), Date.UTC(2024, 4, 6, 7, 3, 9, 10), 'setUTCMinutes');
same(at((s, ms) => day.setUTCSeconds(s, ms), 3), NaN, 'setUTCSeconds with undefined');
console.log('ok');
