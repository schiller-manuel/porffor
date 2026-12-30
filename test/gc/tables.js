// maps, sets, weak maps and weak sets whose keys and values come and go between collections
const rounds = Number(process.argv[2] ?? 4000);
let state = 12345;
const random = n => {
  state = Math.imul(state ^ state >>> 15, 0x2C1B3C6D) + 0x9E3779B9 | 0;
  state ^= state >>> 12;
  return (state >>> 0) % n;
};
const check = (got, want, what) => { if (got !== want) throw new Error(`${what}: got ${got}, expected ${want}`); };

class Node { constructor(id) { this.id = id; } }
const make = id => id % 4 === 0 ? { id } : id % 4 === 1 ? new Node(id) : id % 4 === 2 ? Object.assign([ id ], { id }) : Object.assign(() => id, { id });

const weak = (what, alive, make) => {
  const values = new WeakMap(), seen = new WeakSet(), live = [], garbage = [];
  let next = 0;
  for (let i = 0; i < rounds; i++) {
    if (live.length < alive) {
      const key = make(next++), entry = { key, value: null, seen: false };
      live.push(entry);
    }
    const at = random(live.length), e = live[at], where = `${what} round ${i}`;
    check(values.has(e.key), e.value !== null, `${where} has`);
    check(seen.has(e.key), e.seen, `${where} seen`);
    if (e.value !== null) {
      const got = values.get(e.key);
      check(got.text, e.value, `${where} value`);
      check(got.of, e.key, `${where} key of the value`);
    } else check(values.get(e.key), undefined, `${where} no value`);
    switch (random(8)) {
      case 0: case 1: case 2:
        // the value refers to its key, which still has to go
        e.value = `value ${i}`;
        values.set(e.key, { text: `value ${i}`, of: e.key });
        break;
      case 3: case 4:
        e.seen = true;
        seen.add(e.key);
        break;
      case 5:
        check(values.delete(e.key), e.value !== null, `${where} delete`);
        check(seen.delete(e.key), e.seen, `${where} delete seen`);
        e.value = null;
        e.seen = false;
        break;
      case 6:
        live[at] = live[live.length - 1];
        live.pop();
        break;
    }
    garbage[i % 50] = new Array(100).fill(i);
  }
  for (const e of live) {
    check(values.has(e.key), e.value !== null, `${what} end`);
    if (e.value !== null) check(values.get(e.key).text, e.value, `${what} end value`);
    check(seen.has(e.key), e.seen, `${what} end seen`);
  }
};
weak('few', 5, id => ({ id }));
weak('class', 40, id => new Node(id));
weak('all kinds', 300, make);

// only the map knows its keys and values, the list just what they say
const strong = (what, count, keyOf, valueOf, textOf) => {
  const map = new Map(), set = new Set(), held = [], garbage = [];
  for (let i = 0; i < count; i++) held.push(null);
  let keys = [];
  for (let i = 0; i < rounds; i++) {
    const n = random(count), where = `${what} round ${i}`;
    if (held[n] === null) {
      const key = keyOf(n);
      keys[n] = key;
      map.set(key, valueOf(i));
      set.add(key);
      held[n] = i;
    } else {
      check(textOf(map.get(keys[n])), `value ${held[n]}`, `${where} value`);
      check(set.has(keys[n]), true, `${where} has`);
      if (random(3)) {
        map.set(keys[n], valueOf(i));
        held[n] = i;
      } else {
        check(map.delete(keys[n]) && set.delete(keys[n]), true, `${where} delete`);
        held[n] = keys[n] = null;
      }
    }
    garbage[i % 50] = new Array(100).fill(i);
    if (i % 500 === 499) {
      // as nothing else holds the keys for a while
      keys = null;
      garbage.length = 0;
      for (let j = 0; j < 50; j++) garbage.push(new Array(1000).fill(j));
      const found = new Map();
      let left = 0;
      for (const [ k, v ] of map) found.set(textOf(v), k), left++;
      let more = 0;
      for (const k of set) more += map.has(k) ? 1 : 0;
      check(more, left, `${where} same keys`);
      keys = held.map(x => x === null ? null : found.get(`value ${x}`));
      for (let j = 0; j < count; j++) check(keys[j] === undefined, false, `${where} key ${j}`);
    }
  }
};
for (const count of [ 4, 30, 500 ]) {
  strong(`objects ${count}`, count, n => ({ n }), i => ({ text: `value ${i}` }), v => v.text);
  strong(`texts ${count}`, count, n => `key ${n} of ${count}`, i => `value ${i}`, v => v);
  strong(`arrays ${count}`, count, n => [ n ], i => [ `value ${i}`, i ], v => v[0]);
  strong(`functions ${count}`, count, n => () => n, i => () => `value ${i}`, v => v());
  strong(`bigints ${count}`, count, n => BigInt(n) << 80n, i => BigInt(i) << 90n, v => `value ${v >> 90n}`);
}

// iterators only know the keys they started with, replaced several times since
let next = 0;
const waste = [];
for (let i = 0; i < rounds / 4; i++) {
  const map = new Map(), first = next, what = `iterator ${i}`;
  // nearly as many as fit before it grows
  for (let j = [ 6, 12, 48, 96, 192 ][random(5)] - random(3); j > 0; j--) map.set({ next }, { next: next++ });
  const entries = map.entries(), skip = random(2);
  if (skip) check(entries.next().value[1].next, first, `${what} first`);
  for (let j = 0; j < 5; j++) waste[random(1000)] = new Array(50).fill(j);
  for (let j = random(4); j > 0; j--) {
    if (random(2)) map.clear();
      else for (const k of map.keys()) if (random(10)) map.delete(k);
    for (let l = random(8); l > 0; l--) map.set({ next }, { next: next++ });
  }
  for (let j = 0; j < 5; j++) waste[random(1000)] = new Array(50).fill(j);
  for (const [ k, v ] of map) if (!skip || v.next !== first) {
    const e = entries.next().value;
    check(e[0], k, `${what} key`);
    check(e[1].next, k.next, `${what} value`);
  }
  check(entries.next().done, true, `${what} at the end`);
}

// reached only through another weak map
{
  const a = new WeakMap(), b = new WeakMap(), start = {};
  let key = start;
  for (let i = 0; i < 200; i++) {
    const next = { i };
    (i & 1 ? a : b).set(key, next);
    key = next;
  }
  for (let i = 0, junk = []; i < rounds; i++) junk[i & 15] = [ i, i, i ].map(x => ({ x }));
  key = start;
  for (let i = 0; i < 200; i++) {
    key = (i & 1 ? a : b).get(key);
    check(key.i, i, 'chain');
  }
}

for (const x of [ 1, 'a', null, undefined, true, 1n ]) {
  const map = new WeakMap(), set = new WeakSet();
  check(map.has(x), false, 'has');
  check(map.get(x), undefined, 'get');
  check(map.delete(x), false, 'delete');
  check(set.has(x), false, 'set has');
  check(set.delete(x), false, 'set delete');
  let thrown = 0;
  try { map.set(x, 1); } catch (e) { thrown += e instanceof TypeError; }
  try { set.add(x); } catch (e) { thrown += e instanceof TypeError; }
  check(thrown, 2, 'refused');
}
console.log('ok');
