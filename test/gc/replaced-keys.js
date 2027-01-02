// iterators under way find the current keys of a map or set through those it had before, which keep nothing alive
const bad = [];
let seed = JSON.parse('5'), garbage = 0;
const random = n => {
  seed = Math.imul(seed, 1103515245) + 12345 >>> 0;
  return (seed >>> 8) % n;
};
const litter = n => { for (let i = 0; i < n; i++) garbage += ('some garbage ' + i).length; };

// entries never move here
const KEYS = 4096;
class Model {
  constructor() { this.keys = []; this.values = []; this.place = new Int32Array(KEYS); this.size = this.start = 0; }
  set(key, value) {
    const at = this.place[key];
    if (at) { this.values[at - 1] = value; return; }
    this.keys.push(key);
    this.values.push(value);
    this.place[key] = this.keys.length;
    this.size++;
  }
  delete(key) {
    const at = this.place[key];
    if (!at) return false;
    this.keys[at - 1] = -1;
    this.place[key] = 0;
    this.size--;
    return true;
  }
  clear() { for (let k = this.first(); k >= 0; k = this.first()) this.delete(k); }
  first() {
    while (this.start < this.keys.length && this.keys[this.start] < 0) this.start++;
    return this.start < this.keys.length ? this.keys[this.start] : -1;
  }
}
class Place {
  constructor(model) { this.model = model; this.at = 0; }
  // -1 for ever after the last one
  next() {
    if (this.at < 0) return -1;
    const keys = this.model.keys;
    while (this.at < keys.length && keys[this.at] < 0) this.at++;
    if (this.at === keys.length) return this.at = -1;
    return this.at++;
  }
}

function* pairs(map) { for (const [ k, v ] of map) yield k * 100000 + v; }
function* members(set) { for (const k of set) yield k * 100000; }

// several iterators from different times, some of them left alone for long
function maps(rounds, most, calm) {
  const map = new Map(), model = new Model(), own = [], other = [], made = [], places = [];
  for (let i = 0; i < 12; i++) { own.push(map.entries()); other.push(map.keys()); made.push(pairs(map)); places.push(new Place(model)); }
  for (let r = 0; r < rounds; r++) {
    const what = random(100);
    if (what < 45 || model.size < 3) {
      const key = random(KEYS);
      map.set(key, r % 100000);
      model.set(key, r % 100000);
    } else if (what < 70) {
      const key = random(KEYS);
      if (map.delete(key) !== model.delete(key)) bad.push('delete ' + r);
    } else if (what < 70 + 10) {
      const key = map.keys().next().value;
      if (key !== model.first()) bad.push('first ' + r);
      map.delete(key);
      model.delete(key);
    } else if (what < 98) {
      // the later ones are asked seldom
      const n = Math.min(random(12), random(12), random(12)), p = places[n].next();
      const a = own[n].next(), b = other[n].next(), c = made[n].next();
      if (p < 0) {
        if (!a.done || !b.done || !c.done) bad.push('end ' + r);
        own[n] = map.entries(); other[n] = map.keys(); made[n] = pairs(map); places[n] = new Place(model);
      } else {
        const key = model.keys[p], value = model.values[p];
        if (a.done || a.value[0] !== key || a.value[1] !== value) bad.push(`entry ${r} ${n}: ${a.value} ${key}`);
        if (b.done || b.value !== key) bad.push(`key ${r} ${n}: ${b.value} ${key}`);
        if (c.done || c.value !== key * 100000 + value) bad.push(`pair ${r} ${n}: ${c.value} ${key}`);
      }
    } else if (random(20) === 0) { map.clear(); model.clear(); }
    while (map.size > most) { const key = random(KEYS); map.delete(key); model.delete(key); }
    if (map.size !== model.size) bad.push('size ' + r);
    if (r % calm === 0) litter(2000);
    if (bad.length > 5) return;
  }
}
function sets(rounds, most, calm) {
  const set = new Set(), model = new Model(), own = [], made = [], places = [];
  for (let i = 0; i < 12; i++) { own.push(set.values()); made.push(members(set)); places.push(new Place(model)); }
  for (let r = 0; r < rounds; r++) {
    const what = random(100);
    if (what < 45 || model.size < 3) { const key = random(KEYS); set.add(key); model.set(key, 0); }
      else if (what < 80) { const key = what < 60 ? model.first() : random(KEYS); if (set.delete(key) !== model.delete(key)) bad.push('delete ' + r); }
      else if (what < 98) {
        const n = Math.min(random(12), random(12), random(12)), p = places[n].next(), a = own[n].next(), b = made[n].next();
        if (p < 0) {
          if (!a.done || !b.done) bad.push('end ' + r);
          own[n] = set.values(); made[n] = members(set); places[n] = new Place(model);
        } else if (a.value !== model.keys[p] || b.value !== model.keys[p] * 100000) bad.push(`member ${r} ${n}: ${a.value} ${b.value} ${model.keys[p]}`);
      } else if (random(20) === 0) { set.clear(); model.clear(); }
    while (set.size > most) { const key = random(KEYS); set.delete(key); model.delete(key); }
    if (r % calm === 0) litter(2000);
    if (bad.length > 5) return;
  }
}
for (const [ most, calm ] of [ [ 5, 7 ], [ 12, 9 ], [ 40, 11 ], [ 300, 13 ] ]) { maps(12000, most, calm); sets(12000, most, calm); }

// iterators that wait while keys are replaced many times. keys only grow, what is left for one are those behind its last
function waiting(size, rounds) {
  const map = new Map(), all = [];
  let key = 0;
  const check = i => {
    const { it, last } = all[i], next = all.pop();
    if (i < all.length) all[i] = next;
    const rest = [ ...it ].join(), want = [ ...map.keys() ].filter(k => k > last).join();
    if (rest !== want) bad.push(`waiting ${size}, behind ${last}: ${rest} ${want}`);
  };
  for (let r = 0; r < rounds; r++) {
    while (map.size < size) map.set(key++, r);
    // most of the keys replaced are nobody's
    for (let n = r % 15 === 0 ? 8 : 0; n > 0; n--) {
      const it = map.keys();
      let last = -1;
      for (let i = random(3) === 0 ? size : random(size); i > 0; i--) last = it.next().value;
      all.push({ it, last });
    }
    // some stay longer
    for (const k of [ ...map.keys() ]) if (random(k % 4 === 0 ? 8 : 2) === 0) map.delete(k);
    if (random(60) === 0) map.clear();
    litter(2000);
    if (all.length > 0 && random(2) === 0) check(random(all.length));
  }
  while (all.length > 0) check(0);
}
for (const size of [ 3, 6, 11, 30, 100 ]) waiting(size, 300);

// loops that change what they go over
function loops(size) {
  const map = new Map(), set = new Set(), model = new Model();
  for (let i = 0; i < size; i++) { map.set(i, i); set.add(i); model.set(i, i); }
  const way = [], want = [], place = new Place(model);
  let n = size;
  for (const [ key, value ] of map) {
    way.push(key + value);
    const p = place.next();
    want.push(model.keys[p] + model.values[p]);
    map.delete(key);
    model.delete(key);
    if (n < size * 9) for (let i = 0; i < 2; i++, n++) {
      map.set(n % KEYS, n);
      model.set(n % KEYS, n);
      const gone = n - random(size);
      map.delete(gone % KEYS);
      model.delete(gone % KEYS);
    }
    if (n % 5 === 0) litter(500);
  }
  if (place.next() !== -1 || way.join() !== want.join()) bad.push(`loop ${size}: ${way.length} ${want.length}`);

  // and forEach
  const seen = [], order = new Model(), at = new Place(order);
  for (let i = 0; i < size; i++) order.set(i, 0);
  let k = size, wrong = 0;
  set.forEach(x => {
    seen.push(x);
    if (order.keys[at.next()] !== x) wrong++;
    set.delete(x);
    order.delete(x);
    if (k < size * 9) for (let i = 0; i < 2; i++, k++) {
      set.add(k % KEYS);
      order.set(k % KEYS, 0);
      const gone = k - random(size);
      set.delete(gone % KEYS);
      order.delete(gone % KEYS);
    }
    if (k % 5 === 0) litter(500);
  });
  if (at.next() !== -1 || wrong || set.size !== 0) bad.push(`forEach ${size}: ${wrong} of ${seen.length}, ${set.size} left`);
  return Math.min(way.length, seen.length);
}
for (const size of [ 6, 13, 50, 200, 400 ]) if (loops(size) < size * 3) bad.push('too few for ' + size);

// numbers that look like the addresses of keys it had once
const near = [];
for (let i = 0; i < 100; i++) near.push(1048576 + i * 40960 + 64 * (i & 15) + JSON.parse('0'));
const long = 'the key of an entry '.repeat(12);
function queue(rounds, most) {
  const map = new Map();
  let sum = 0;
  for (let i = 0; i < rounds; i++) {
    map.set(long + i, i);
    if (map.size > most) {
      const first = map.keys().next().value;
      sum += map.get(first);
      map.delete(first);
    }
  }
  return sum;
}
function deep(i) {
  const here = near[i], sum = i + 1 < near.length ? deep(i + 1) : queue(400000, 300);
  return sum + here - near[i];
}
if (deep(0) + deep(0) !== 399700 * 399699) bad.push('sum');
const used = process.memoryUsage().heapUsed / 1e6;
if (used > 60) bad.push(`${used} MB for a queue of 300`);

if (bad.length) throw new Error(bad.slice(0, 10).join('\n'));
console.log('ok');
