// hasOwn and hasOwnProperty know the answer from the kind of object, or have to look
const same = (name, got, want) => { if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`); };
const attempt = fn => { try { return String(fn()); } catch (e) { return e.constructor.name; } };
const later = process.argv.length > 0;

class Point {
  #secret = 1;
  constructor(x) { this.x = x; if (x > 5 && later) this.late = 1; }
  get sum() { return this.x; }
  method() { return this.#secret; }
}
class Deep extends Point { constructor(x) { super(x); this.y = x; } }

const makes = {
  a: i => ({ a: i, kind: 2 }),
  b: i => ({ b: i }),
  undefinedValue: i => ({ a: undefined, i }),
  point: i => new Point(i),
  latePoint: i => new Point(i + 6),
  deep: i => new Deep(i),
  inherits: i => Object.create({ a: i }),
  hidden: i => Object.defineProperty({ b: i }, 'a', { value: i, enumerable: false }),
  getter: i => ({ get a() { return i; } }),
  deleted: i => { const o = { a: i, b: i }; delete o.a; return o; },
  added: i => { const o = { b: i }; if (later) o.a = i; return o; },
  dictionary: i => { const o = {}; for (let k = 0; k < 30; k++) o[k === 7 ? 'a' : 'k' + k] = i; return o; },
  list: i => [ i ],
  none: i => i < 0 ? { a: 1 } : undefined,
  nil: i => i < 0 ? { b: 1 } : null
};
const has = {
  a: 'a undefinedValue hidden getter added dictionary', b: 'b hidden deleted added', kind: 'a', x: 'point latePoint deep', late: 'latePoint', y: 'deep',
  sum: '', method: '', '#secret': '', constructor: '', toString: '', __proto__: '', length: 'list', 0: 'list', k3: 'dictionary'
};
const want = (key, kind) => kind === 'none' || kind === 'nil' ? 'TypeError' : String(has[key].split(' ').includes(kind));

// one kind after the other, each through its own calls
const fixed = {
  a: [ o => Object.hasOwn(o, 'a'), o => o.hasOwnProperty('a'), o => Object.prototype.hasOwnProperty.call(o, 'a') ],
  b: [ o => Object.hasOwn(o, 'b'), o => o.hasOwnProperty('b'), o => Object.prototype.hasOwnProperty.call(o, 'b') ],
  kind: [ o => Object.hasOwn(o, 'kind'), o => o.hasOwnProperty('kind') ],
  x: [ o => Object.hasOwn(o, 'x'), o => o.hasOwnProperty('x') ],
  late: [ o => Object.hasOwn(o, 'late') ],
  y: [ o => Object.hasOwn(o, 'y') ],
  sum: [ o => Object.hasOwn(o, 'sum') ],
  method: [ o => Object.hasOwn(o, 'method') ],
  '#secret': [ o => Object.hasOwn(o, '#secret') ],
  __proto__: [ o => Object.hasOwn(o, '__proto__') ],
  length: [ o => Object.hasOwn(o, 'length') ],
  0: [ o => Object.hasOwn(o, 0), o => o.hasOwnProperty('0') ]
};
for (const key of Object.keys(fixed)) for (const kind of Object.keys(makes)) for (let i = 0; i < 3; i++) {
  const o = makes[kind](i);
  fixed[key].forEach((f, n) => same(`${key} of ${kind}, ${n}`, attempt(() => f(o)), want(key, kind)));
}
for (const key of Object.keys(has)) for (const kind of Object.keys(makes)) same(`[${key}] of ${kind}`, attempt(() => Object.hasOwn(makes[kind](1), key)), want(key, kind));

// objects the compiler knows everything about
const known = i => i & 1 ? { a: i, kind: 2 } : { b: i };
const list = [];
for (let i = 0; i < 10; i++) list.push(known(i));
const count = n => {
  let t = 0;
  for (let i = 0; i < n; i++) {
    const o = list[i];
    if (Object.hasOwn(o, 'kind')) t++;
    if (o.hasOwnProperty('b')) t += 100;
  }
  return t;
};
same('known', count(10), 505);
same('past the end', attempt(() => count(11)), 'TypeError');
same('option', [ { x: 1 }, { y: 2, z: 1 }, { x: 3, y: 4 } ].map(o => (Object.hasOwn(o, 'x') ? o.x : 0) + (Object.hasOwn(o, 'y') ? o.y : 0)).join(), '1,2,7');

// the answer is the same for all of them, but there may be no object
const dots = [];
for (let i = 0; i < 10; i++) dots.push({ x: i });
const all = n => { let t = 0; for (let i = 0; i < n; i++) if (Object.hasOwn(dots[i], 'x')) t++; return t; };
const no = n => { let t = 0; for (let i = 0; i < n; i++) if (Object.hasOwn(dots[i], 'y')) t++; return t; };
const unused = n => { let t = 0; for (let i = 0; i < n; i++) { Object.hasOwn(dots[i], 'x'); t++; } return t; };
const unusedNo = n => { let t = 0; for (let i = 0; i < n; i++) { Object.prototype.hasOwnProperty.call(dots[i], 'y'); t++; } return t; };
same('all', `${all(10)} ${attempt(() => all(11))}`, '10 TypeError');
same('no', `${no(10)} ${attempt(() => no(11))}`, '0 TypeError');
same('unused', `${unused(10)} ${attempt(() => unused(11))}`, '10 TypeError');
same('unused no', `${unusedNo(10)} ${attempt(() => unusedNo(11))}`, '10 TypeError');

// some objects of a class never got a field, and nothing but the name is asked for
class Maybe { constructor(n) { if (n > 1) this.x = 1; this.y = 2; } }
class Lazy { constructor(n) { this.y = n; } fill() { this.x = 3; } }
function Old(n) { this.y = n; if (n > 1) this.x = n; }
const asked = 'x,y,z'.concat(later ? '' : ',x').split(',');
const answers = o => asked.map(k => `${o.hasOwnProperty(k)} ${Object.hasOwn(o, k)}`).join();
const filled = new Lazy(1);
filled.fill();
same('maybe', `${answers(new Maybe(2))} ${answers(new Maybe(0))}`, 'true true,true true,false false false false,true true,false false');
same('lazy', `${answers(filled)} ${answers(new Lazy(1))}`, 'true true,true true,false false false false,true true,false false');
same('old', `${answers(new Old(2))} ${answers(new Old(0))}`, 'true true,true true,false false false false,true true,false false');

// taken away after it was asked for
const gone = [];
for (let i = 0; i < 2; i++) {
  const o = { x: i, y: i };
  for (let j = 0; j < 2; j++) { gone.push(asked.map(k => o.hasOwnProperty(k)).join()); if (j < asked.length) delete o.x; }
}
class Drops { constructor() { this.x = 1; this.y = 2; } drop() { delete this.x; } }
const drops = new Drops(), whole = asked.map(k => Object.hasOwn(drops, k)).join();
drops.drop();
same('gone', gone.join(' '), 'true,true,false false,true,false true,true,false false,true,false');
same('dropped', `${whole} ${asked.map(k => Object.hasOwn(drops, k)).join()}`, 'true,true,false false,true,false');
