// iterators and loops over maps and sets that change meanwhile, compared with a model that never drops deleted entries
function check(name, actual, expected) {
  if (!Object.is(actual, expected)) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}

let seed = 777;
const random = n => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >>> 8) % n; };

class Model {
  constructor() { this.entries = []; }
  find(key) { return this.entries.find(e => !e.gone && (e.key === key || (key !== key && e.key !== e.key))); }
  set(key, value) {
    const e = this.find(key);
    if (e) e.value = value;
      else this.entries.push({ key: key === 0 ? 0 : key, value, gone: false });
  }
  delete(key) {
    const e = this.find(key);
    if (!e) return false;
    e.gone = true;
    return true;
  }
  clear() { for (const e of this.entries) e.gone = true; }
  get size() { let n = 0; for (const e of this.entries) if (!e.gone) n++; return n; }
}
// next() of an iterator of the model
class Walk {
  constructor(model) { this.model = model; this.at = 0; this.over = false; }
  next() {
    if (this.over) return null;
    const { entries } = this.model;
    while (this.at < entries.length && entries[this.at].gone) this.at++;
    if (this.at < entries.length) return entries[this.at++];
    this.over = true;
    return null;
  }
}

const objects = [];
for (let i = 0; i < 40; i++) objects.push({ i });
const key = range => {
  const k = random(range);
  switch (random(4)) {
    case 0: return k;
    case 1: return 'key ' + k;
    case 2: return objects[k % 40];
    default: return k & 1 ? k / 2 : [ NaN, undefined, null, true, false, -0, '', 'a' ][k % 8];
  }
};

// the ways to step, each gives [ key, value ] or null at the end
const steppers = [
  (map, set) => { const it = map[Symbol.iterator](); return () => { const r = it.next(); return r.done ? null : r.value; }; },
  (map, set) => { const it = map.entries(); return () => { const r = it.next(); return r.done ? null : r.value; }; },
  (map, set) => { const it = map.keys(); return () => { const r = it.next(); return r.done ? null : [ r.value ]; }; },
  (map, set) => { const it = map.values(); return () => { const r = it.next(); return r.done ? null : [ , r.value ]; }; },
  (map, set) => { const it = set.values(); return () => { const r = it.next(); return r.done ? null : [ r.value ]; }; },
  (map, set) => { const it = set.entries(); return () => { const r = it.next(); return r.done ? null : [ r.value[0] ]; }; },
  // loops kept open by a generator
  (map, set) => { const it = (function* () { for (const [ k, v ] of map) yield [ k, v ]; })(); return () => { const r = it.next(); return r.done ? null : r.value; }; },
  (map, set) => { const it = (function* () { for (const k of map.keys()) yield [ k ]; })(); return () => { const r = it.next(); return r.done ? null : r.value; }; },
  (map, set) => { const it = (function* (x) { for (const k of x) yield [ k ]; })(set); return () => { const r = it.next(); return r.done ? null : r.value; }; },
  (map, set) => { const it = (function* (x) { for (const [ , v ] of x.entries()) yield [ , v ]; })(map); return () => { const r = it.next(); return r.done ? null : r.value; }; }
];

const run = (range, steps, weights) => {
  const map = new Map(), set = new Set(), model = new Model();
  const open = [];
  const total = weights.reduce((a, b) => a + b, 0);
  for (let s = 0; s < steps; s++) {
    const at = ' at step ' + s + ' of ' + range + '/' + weights;
    let w = random(total), op = 0;
    while (w >= weights[op]) w -= weights[op++];
    const k = key(range);
    switch (op) {
      case 0:
        map.set(k, s);
        set.add(k);
        model.set(k, s);
        break;
      case 1: {
        const gone = model.delete(k);
        check('map delete' + at, map.delete(k), gone);
        check('set delete' + at, set.delete(k), gone);
        break;
      }
      case 2: {
        // the first or last one, as queues and stacks do
        const live = model.entries.filter(e => !e.gone);
        if (live.length === 0) break;
        const e = random(2) ? live[0] : live[live.length - 1];
        check('map delete end' + at, map.delete(e.key), true);
        check('set delete end' + at, set.delete(e.key), true);
        model.delete(e.key);
        break;
      }
      case 3:
        map.clear();
        set.clear();
        model.clear();
        break;
      case 4: {
        const way = random(steppers.length);
        const it = { way, step: steppers[way](map, set), walk: new Walk(model) };
        if (open.length < 6) open.push(it);
          else open[random(6)] = it;
        break;
      }
      case 5:
        for (const it of open) {
          for (let n = random(4); n > 0; n--) {
            const got = it.step(), e = it.walk.next();
            check('done of way ' + it.way + at, got === null, e === null);
            if (e === null) break;
            if (0 in got) check('key of way ' + it.way + at, got[0], e.key);
            if (1 in got) check('value of way ' + it.way + at, got[1], e.value);
          }
        }
        break;
      case 6: {
        // a loop whose body changes the map it is over
        const walk = new Walk(model);
        let left = 30;
        for (const [ k, v ] of map) {
          const e = walk.next();
          check('loop goes on' + at, e !== null, true);
          check('loop key' + at, k, e.key);
          check('loop value' + at, v, e.value);
          if (--left === 0) break;
          if (random(3) === 0) model.delete(k), map.delete(k), set.delete(k);
          if (random(4) === 0) {
            const added = key(range);
            map.set(added, s);
            set.add(added);
            model.set(added, s);
          }
          if (random(60) === 0) map.clear(), set.clear(), model.clear();
        }
        if (left > 0) check('loop ends' + at, walk.next(), null);
        break;
      }
      case 7: {
        const walk = new Walk(model);
        set.forEach((x, y, all) => {
          const e = walk.next();
          check('forEach key' + at, x, e.key);
          check('forEach of itself' + at, all, set);
          if (random(5) === 0) model.delete(x), map.delete(x), set.delete(x);
        });
        check('forEach ends' + at, walk.next(), null);
        break;
      }
    }
    const e = model.find(k);
    check('has' + at, map.has(k), e !== undefined);
    check('set has' + at, set.has(k), e !== undefined);
    check('get' + at, map.get(k), e?.value);
    if (s % 16 === 0) check('size' + at, map.size + ' ' + set.size, model.size + ' ' + model.size);
    // the model grows, start over with what is alive once nothing is open
    if (model.entries.length > 1500) {
      open.length = 0;
      model.entries = model.entries.filter(e => !e.gone);
    }
  }
};

//        set del end clear open step loop forEach
run(3, 3000, [ 8, 4, 4, 1, 3, 8, 1, 1 ]);
run(6, 3000, [ 8, 4, 2, 0.2, 2, 8, 1, 1 ]);
run(14, 4000, [ 9, 4, 3, 0.1, 2, 6, 1, 0.5 ]);
run(60, 5000, [ 10, 3, 5, 0.02, 1, 5, 0.3, 0.2 ]);
run(400, 5000, [ 10, 2, 3, 0.01, 1, 5, 0.1, 0.05 ]);
// queues: many entries come and go while the iterators stay
run(100000, 6000, [ 5, 0.1, 5, 0.01, 0.3, 1, 0.02, 0.02 ]);
run(100000, 6000, [ 6, 0.1, 5.5, 0, 0.1, 0.3, 0, 0 ]);

// deleting the last entry while iterators stand right behind it, then adding again
for (const size of [ 1, 2, 7, 8, 9, 20 ]) {
  const map = new Map();
  for (let i = 0; i < size; i++) map.set(i, i);
  const it = map.keys(), late = map.keys();
  for (let i = 0; i < size; i++) check('up to the end', it.next().value, i);
  map.delete(size - 1);
  map.set('new', 1);
  check('the new entry of ' + size, it.next().value, 'new');
  check('then the end of ' + size, it.next().done, true);
  map.set('newer', 1);
  check('and it stays the end of ' + size, it.next().done, true);
  check('the other one of ' + size, [ ...late ].join(), [ ...map.keys() ].join());
}

// cleared and filled again under an iterator
for (const size of [ 1, 8, 9, 3000 ]) {
  const set = new Set();
  for (let i = 0; i < size; i++) set.add(i);
  const it = set.values(), untouched = set.values();
  for (let i = 0; i < size / 2; i++) it.next();
  set.clear();
  for (let i = 0; i < 12; i++) set.add('again ' + i);
  check('after a clear of ' + size, [ ...it ].join(), [ ...set ].join());
  check('one that had not started, ' + size, [ ...untouched ].join(), [ ...set ].join());
}

// a cache that drops what was used longest ago
{
  const cache = new Map();
  let hits = 0, evicted = 0;
  for (let i = 0; i < 30000; i++) {
    const k = i % 3 === 0 ? i % 97 : (i * 7919) % 700;
    const v = cache.get(k);
    if (v !== undefined) {
      hits++;
      cache.delete(k);
      cache.set(k, v);
      check('value', v, 'v' + k);
    } else {
      if (cache.size >= 100) {
        const oldest = cache.keys().next().value;
        check('the oldest one is there', cache.delete(oldest), true);
        evicted++;
      }
      cache.set(k, 'v' + k);
    }
  }
  check('size of the cache', cache.size, 100);
  check('hits and misses', hits + evicted + 100, 30000);
}

console.log('ok');
