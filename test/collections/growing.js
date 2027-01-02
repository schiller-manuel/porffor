// maps and sets while they grow: there is room for 6 entries, then for 12, 24, 48 ...
function check(actual, expected, what) {
  if (!Object.is(actual, expected)) throw new Error(`${what}: got ${String(actual)}, expected ${String(expected)}`);
}
// not known when compiling
const one = JSON.parse('1'), sizes = [];
for (let n = one; n <= 100; n++) sizes.push(n);
for (const n of [ 192, 384, 768, 1536, 3072 ]) sizes.push(n, n + 1);

for (const n of sizes) {
  const set = new Set(), map = new Map(), named = new Map();
  for (let i = 0; i < n; i++) {
    set.add(i * 7);
    map.set(i * 7, { i });
    named.set('k' + i, i / 2);
    check(set.has(i * 7) && map.has(i * 7) && named.has('k' + i), true, `new entry ${i} of ${n}`);
  }
  check(set.size + map.size + named.size, 3 * n, `sizes with ${n}`);
  for (let i = 0; i < n; i++) {
    check(set.has(i * 7), true, `${i} of ${n} in the set`);
    check(map.get(i * 7).i, i, `${i} of ${n} in the map`);
    check(named.get('k' + i), i / 2, `${i} of ${n} by its name`);
    check(set.has(i * 7 + 1) || map.has(i * 7 + 1) || named.has('k-' + i), false, `another one than ${i} of ${n}`);
  }
  let i = 0;
  for (const x of set) check(x, i++ * 7, `order of ${n} in the set`);
  for (const [ key, value ] of map) { i--; check(key, value.i * 7, `pairs of ${n}`); }
  check(i, 0, `pairs of ${n}, how many`);
}

// those of the same size grow by turns, with lists as large as the entries they leave in between
{
  const sets = [], maps = [], lists = [];
  for (let k = 0; k < 5; k++) { sets.push(new Set()); maps.push(new Map()); }
  for (let i = 0; i < 400; i++) for (let k = 0; k < 5; k++) {
    sets[k].add(i * 10 + k);
    maps[k].set(`${i}/${k}`, [ i, k ]);
    if (i > 0 && i % 6 === 0) for (let n = i - 2; n < i + 1; n++) lists.push(Array.from({ length: n }, (_, at) => at + k + .5));
  }
  for (let k = 0; k < 5; k++) {
    let i = 0;
    for (const x of sets[k]) check(x, i++ * 10 + k, `set ${k} of some`);
    for (const [ name, [ x, y ] ] of maps[k]) check(name, `${x}/${y}`, `map ${k} of some`);
    for (i = 0; i < 400; i++) check(sets[k].has(i * 10 + k) && maps[k].get(`${i}/${k}`)[0] === i, true, `${i} in ${k} of some`);
  }
  for (const list of lists) for (let i = 1; i < list.length; i++) check(list[i], list[0] + i, 'lists in between');
}

// what is only held by old ones that have just grown, found by collections that look at what is new
{
  const sets = [], maps = [], weak = [], keys = [], lists = [], ballast = 'x'.repeat(12000000);
  let waste = null;
  for (let k = 0; k < 20; k++) { sets.push(new Set()); maps.push(new Map()); weak.push(new WeakMap()); keys.push([]); }
  for (let i = 0; i < 100; i++) {
    for (let k = 0; k < 20; k++) {
      sets[k].add({ i });
      maps[k].set({ k }, { i });
      for (let j = i % 3; j < i; j += 3) weak[k].set(keys[k][j], { i: i + j });
      keys[k].push({ i });
      weak[k].set(keys[k][i], { i });
    }
    lists.push(Array.from({ length: i }, (_, at) => ({ at })));
    if (i % 12 > 1 && i !== 6) continue;
    for (let j = 0; j < 8000; j++) waste = new Array((1024 >> j % 8) - 2).fill(j);
    for (let k = 0; k < 20; k++) for (let j = i % 3; j < i; j += 3) check(weak[k].get(keys[k][j]).i, i + j, `value ${j} of old map ${k}, round ${i}`);
  }
  for (let k = 0; k < 20; k++) {
    let i = 0;
    for (const x of sets[k]) check(sets[k].has(x) && x.i, i++, `object ${i} in old set ${k}`);
    for (const [ x, y ] of maps[k]) { i--; check(maps[k].get(x) === y && x.k === k && y.i, 99 - i, `object ${i} in old map ${k}`); }
  }
  for (const list of lists) for (let i = 0; i < list.length; i++) check(list[i].at, i, `object ${i} of ${list.length} in a list`);
  check(waste[1] + ballast.length, 12007999, 'waste');
}

// the values of a map without entries keep their room
{
  const map = new Map();
  for (const n of [ 5, 7, 13, 100, 6, 7, 12, 13, 60, 200, 30, 500 ]) {
    for (let i = 0; i < n; i++) map.set(i, { n, i });
    check(map.size, n, `size after clear, ${n}`);
    for (let i = 0; i < n; i++) { const x = map.get(i); check(x.n * 1000 + x.i, n * 1000 + i, `${i} of ${n} after clear`); }
    map.clear();
    check(map.has(0), false, `cleared with ${n}`);
  }
}

// with some of them deleted before
for (const n of [ 6, 12, 24, 48, 96, 1536 ]) for (const by of [ 1, 2, 3, 5, n ]) {
  const set = new Set(), map = new Map(), left = [];
  for (let i = 0; i < n; i++) { set.add(i); map.set(i, -i); }
  for (let i = 0; i < n; i++) if (i % by === 0) check(set.delete(i) && map.delete(i), true, `delete ${i} of ${n}`); else left.push(i);
  for (let i = n; i < 3 * n; i++) { set.add(i); map.set(i, -i); left.push(i); }
  check(set.size, left.length, `each ${by} of ${n} deleted`);
  let at = 0;
  for (const x of set) check(x, left[at++], `order without each ${by} of ${n}`);
  for (const [ x, y ] of map) check(x + y, 0, `pairs without each ${by} of ${n}`);
  for (const x of left) check(set.has(x) && map.get(x) === -x, true, `${x} without each ${by} of ${n}`);
  for (let i = 0; i < n; i += by) check(set.has(i) || map.has(i), false, `${i} is deleted`);
}

// while someone goes over them
{
  const set = new Set([ one ]), map = new Map([ [ one, 'v1' ] ]), byHand = map.entries();
  let last = 0;
  for (const x of set) {
    check(x, ++last, 'set that grows in its loop');
    if (x < 1000) { set.add(x + 1); set.add(x + 2); }
  }
  check(last, 1001, 'end of the set that grows');
  last = 0;
  map.forEach((value, key) => {
    check(value, 'v' + key, 'map that grows in forEach');
    check(key, ++last, 'key in forEach');
    if (key < 1000) map.set(key + 1, 'v' + (key + 1));
    if (key % 3 === 0) check(byHand.next().value[0], key / 3, 'next by hand');
  });
  check(last, 1000, 'end of the map that grows');
}

// keys nobody else holds are gone at any time
class Key { constructor(n) { this.n = n; } }
for (const most of [ 5, 13, 50, 400 ]) {
  const kept = [], map = new WeakMap(), set = new WeakSet();
  for (let i = 0; i < 20000; i++) {
    const key = new Key(i);
    map.set(key, { i, key });
    set.add(key);
    if (i % 50 < 2) { if (kept.length < most) kept.push(key); else kept[i % most] = key; }
    if (i % 500 === 0) for (const x of kept) check(map.get(x).i === x.n && map.get(x).key === x && set.has(x), true, `weak ones after ${i}`);
  }
}

console.log('ok');
