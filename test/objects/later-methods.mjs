// methods an object of the language gets after it was made hide the ones it came with
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const n = process.argv.length > 0 ? 5 : 6, results = [];
const expect = (name, value) => { results.push(name + ' ' + String(value)); };

// given to one object
const d1 = new Date(n);
Object.assign(d1, { getTime() { return 'assigned'; } });
expect('date assign', d1.getTime());
const d2 = new Date(n);
Object.defineProperty(d2, 'getTime', { value: () => 'defined' });
expect('date define', d2.getTime());
expect('date plain', new Date(n).getTime());
const m = new Map([ [ 1, n ] ]);
Object.assign(m, { get(k) { return 'own ' + k; } });
expect('map', m.get(1));
const p = Promise.resolve(n);
Object.assign(p, { then(f) { return 'then ' + typeof f; } });
expect('promise', p.then(() => 1));
const w = new WeakMap();
Object.assign(w, { has() { return 'weak'; } });
expect('weakmap', w.has({}));
const v = new DataView(new ArrayBuffer(8));
Object.assign(v, { getInt8() { return 'view'; } });
expect('view', v.getInt8(0));
const u = new Uint8Array(4);
Object.assign(u, { fill() { return 'bytes'; } });
expect('bytes', u.fill(0));

// from another prototype
const d3 = new Date(n);
Object.setPrototypeOf(d3, { getTime() { return 'inherited'; } });
expect('date prototype', d3.getTime());
const d4 = new Date(n);
d4.__proto__ = { getTime() { return 'by name'; }, __proto__: Date.prototype };
expect('date __proto__', d4.getTime());
expect('date still', d4.getMilliseconds());
const loud = Object.create(Array.prototype);
loud.push = function (...a) { return 'loud ' + Array.prototype.push.apply(this, a); };
const a1 = JSON.parse('[1,2]');
a1.__proto__ = loud;
expect('array __proto__', a1.push(3, 4));
const a2 = [ n ];
Object.setPrototypeOf(a2, loud);
expect('array prototype', a2.push(3));

// from a class
class Day extends Date {
  getTime() { return 'day'; }
  get noon() { return 12; }
  same() { return super.getTime(); }
}
const day = new Day(n);
expect('class', [ day.getTime(), day.noon, day.same(), day.getMilliseconds(), day instanceof Day, day instanceof Date ]);
class Problem extends Error {
  toString() { return 'problem: ' + this.message; }
}
expect('error', new Problem('a').toString());
expect('error text', `${new Problem('b')}`);

for (const x of results) say(x);

const want = [
  'date assign assigned',
  'date define defined',
  'date plain 5',
  'map own 1',
  'promise then function',
  'weakmap weak',
  'view view',
  'bytes bytes',
  'date prototype inherited',
  'date __proto__ by name',
  'date still 5',
  'array __proto__ loud 4',
  'array prototype loud 2',
  'class day,12,5,5,true,true',
  'error problem: a',
  'error text problem: b'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
