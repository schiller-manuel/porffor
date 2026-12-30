// maps and sets next to a list whose deleted entries stay, so what iterators see next is known
const first = Number(process.argv[2] ?? 1), last = Number(process.argv[3] ?? first + 1);
let state = 0;
const random = n => {
  state = Math.imul(state ^ state >>> 15, 0x2C1B3C6D) + 0x9E3779B9 | 0;
  state ^= state >>> 12;
  return (state >>> 0) % n;
};
const same = (a, b) => a === b || a !== a && b !== b;
const show = x => typeof x === 'object' && x ? JSON.stringify(x) : typeof x === 'symbol' ? x.toString() : `${typeof x} ${String(x)}`;
const check = (got, want, what) => {
  if (!same(got, want)) throw new Error(`${what}: got ${show(got)}, expected ${show(want)}`);
};

class Model {
  list = [];
  size = 0;
  find(key) {
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].live && same(this.list[i].key, key)) return this.list[i];
    return null;
  }
  set(key, value) {
    const e = this.find(key);
    if (e) e.value = value;
      else this.size++, this.list.push({ key, value, live: true });
  }
  delete(key) {
    const e = this.find(key);
    if (e) e.live = false, this.size--;
    return e !== null;
  }
  clear() {
    for (const e of this.list) e.live = false;
    this.size = 0;
  }
  next(it) {
    while (it.at < this.list.length && !this.list[it.at].live) it.at++;
    if (it.at < this.list.length) return this.list[it.at++];
    it.at = Infinity;
    return null;
  }
  left(it) {
    let n = 0;
    for (let i = it.at; i < this.list.length; i++) n += this.list[i].live;
    return n;
  }
}

const compare = (map, model, what) => {
  const it = { at: 0 };
  for (const [ k, v ] of map) {
    const e = model.next(it);
    if (!e) throw new Error(`${what}: one more, ${show(k)}`);
    check(k, e.key === 0 ? 0 : e.key, `${what} key`);
    if (Object.is(k, -0)) throw new Error(`${what}: -0 as a key`);
    check(v, e.value, `${what} value`);
  }
  if (model.next(it)) throw new Error(`${what}: too few`);
};

// each kind of key has its own copy of this, so that the kind is known when it is compiled
const run = (what, seed, count, steps, keyOf) => {
  state = seed * 7919 + count;
  const map = new Map(), set = new Set(), model = new Model(), its = [];
  for (let step = 0; step < steps; step++) {
    const key = keyOf(random(count)), at = `${what} ${seed}/${count} step ${step}`;
    switch (random(20)) {
      case 0: case 1: case 2: case 3: case 4: case 5: case 6:
        map.set(key, step);
        set.add(key);
        model.set(key, step);
        break;
      case 7: case 8: case 9: {
        const e = model.find(key);
        check(map.get(key), e ? e.value : undefined, `${at} get`);
        check(map.has(key), e !== null, `${at} has`);
        check(set.has(key), e !== null, `${at} set has`);
        break;
      }
      case 10: case 11: case 12: case 13: {
        const had = model.delete(key);
        check(map.delete(key), had, `${at} delete`);
        check(set.delete(key), had, `${at} set delete`);
        break;
      }
      case 14:
        its.push([ { at: 0 }, map.entries(), set.values() ]);
        if (its.length > 4) its.shift();
        break;
      case 15: case 16: case 17:
        // one step, or up to the last one without asking for more
        for (const [ it, entries, values ] of its) for (let n = random(3) ? 1 : model.left(it); n > 0; n--) {
          const e = model.next(it), a = entries.next(), b = values.next();
          check(a.done, e === null, `${at} entries done`);
          check(b.done, e === null, `${at} values done`);
          if (!e) continue;
          check(a.value[0], e.key, `${at} entries key`);
          check(a.value[1], e.value, `${at} entries value`);
          check(b.value, e.key, `${at} values`);
        }
        break;
      case 18: {
        // the oldest one, as a cache does it
        const e = model.next({ at: 0 }), k = map.keys().next();
        check(k.done, e === null, `${at} oldest`);
        if (!e) break;
        check(k.value, e.key, `${at} oldest`);
        for (let i = random(5); i >= 0; i--) {
          const f = model.next({ at: 0 });
          if (!f) break;
          model.delete(f.key);
          check(map.delete(map.keys().next().value), true, `${at} drop oldest`);
          check(set.delete(set.values().next().value), true, `${at} set drop oldest`);
        }
        break;
      }
      case 19: {
        const n = random(12);
        if (n === 0) {
          map.clear();
          set.clear();
          model.clear();
        } else if (n < 4) {
          // changed while it is walked
          const it = { at: 0 }, change = random(6), often = random(4) + 1;
          let i = 0;
          for (const [ k, v ] of map) {
            const e = model.next(it);
            check(k, e.key, `${at} loop key`);
            check(v, e.value, `${at} loop value`);
            if (i++ > 3 * count) break;
            if (i % often) continue;
            const other = keyOf(random(count));
            if (change === 0) map.delete(k), set.delete(k), model.delete(k);
              else if (change === 1) map.delete(other), set.delete(other), model.delete(other);
              else if (change === 2) map.set(other, i), set.add(other), model.set(other, i);
              else if (change === 3) map.delete(k), set.delete(k), model.delete(k), map.set(k, i), set.add(k), model.set(k, i);
              else if (change === 4 && i > count / 2) map.clear(), set.clear(), model.clear(), map.set(other, i), set.add(other), model.set(other, i);
          }
        } else if (n < 6) {
          const it = { at: 0 };
          let i = 0;
          map.forEach((v, k) => {
            const e = model.next(it);
            check(k, e.key, `${at} forEach key`);
            check(v, e.value, `${at} forEach value`);
            if (++i > count) return;
            const other = keyOf(random(count));
            if (i & 1) map.delete(other), set.delete(other), model.delete(other);
              else map.set(other, i), set.add(other), model.set(other, i);
          });
          check(model.next(it), null, `${at} forEach end`);
        } else {
          compare(map, model, at);
          const keys = [ ...set ], it = { at: 0 };
          for (const k of keys) check(k, model.next(it).key, `${at} spread`);
          check(model.next(it), null, `${at} spread end`);
        }
      }
    }
    check(map.size, model.size, `${at} size`);
    check(set.size, model.size, `${at} set size`);
  }
  compare(map, model, `${what} ${seed}/${count} end`);
};

const objects = [], symbols = [], classes = [];
class Point { constructor(x) { this.x = x; } }
for (let i = 0; i < 400; i++) {
  objects.push(i & 1 ? { i } : [ i ]);
  symbols.push(Symbol(`s${i}`));
  classes.push(new Point(i));
}
const special = [ undefined, null, true, false, 0, -0, NaN, 1, '1', '', 'NaN', 'undefined', 1n, 0n, 2n ** 70n, -(2n ** 70n), 1.5, -1.5, Infinity, '\0', '\0\0', Point, run, symbols[0], objects[0], 2 ** 31, 2 ** 32, 2 ** 53, -1, '\u0142', 'a\u0142' ];
const pieces = 'x'.repeat(300);

const sizes = [ [ 5, 200 ], [ 12, 300 ], [ 60, 400 ], [ 400, 1000 ] ];
for (let seed = first; seed < last; seed++) for (const [ count, steps ] of sizes) {
  run('int', seed, count, steps, i => i);
  run('spread int', seed, count, steps, i => Math.imul(i - 5, 1 << 20));
  run('double', seed, count, steps, i => i / 4 - 3);
  run('large', seed, count, steps, i => i * 2 ** 33);
  run('short text', seed, count, steps, i => `k${i}`);
  run('text', seed, count, steps, i => `a longer key, ${i} of them`);
  run('texts of all lengths', seed, count, steps, i => pieces.slice(0, i % 290) + (i < 290 ? '' : i));
  run('wide text', seed, count, steps, i => `\u0142${i}`);
  run('narrow text of wide', seed, count, steps, i => i & 1 ? `k${i}` : `k${i}\u0142`.slice(0, -1));
  run('object', seed, count, steps, i => objects[i]);
  run('class', seed, count, steps, i => classes[i]);
  run('symbol', seed, count, steps, i => symbols[i]);
  run('bigint', seed, count, steps, i => BigInt(i - 3) * (i % 3 === 0 ? 1n : i % 3 === 1 ? 0x123456789n : 0x123456789ABCDEF0123n));
  run('boolean', seed, count, steps, i => i > 2);
  run('special', seed, count, steps, i => special[i % special.length]);
  run('mixed', seed, count, steps, i => i % 7 === 0 ? i : i % 7 === 1 ? `${i}` : i % 7 === 2 ? i + .5 : i % 7 === 3 ? objects[i] : i % 7 === 4 ? BigInt(i) : i % 7 === 5 ? `\u4f60${i}` : special[i % special.length]);
}
console.log('ok');
