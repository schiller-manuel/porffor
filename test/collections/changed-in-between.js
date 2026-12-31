// what a call on a map or set found is only right for the next one while neither the map nor the key is another
function check(actual, expected, what) {
  if (!Object.is(actual, expected)) throw new Error(`${what}: got ${String(actual)}, expected ${String(expected)}`);
}

// not known when compiling
const late = process.argv.length > 100, keys = JSON.parse('["a","b","c","a",0,1,2]');
const filled = () => new Map([ [ 'a', 1 ], [ 'b', 2 ], [ 'c', 3 ] ]);
const all = m => [ ...m ].map(([ k, v ]) => `${k}${v}`).join(' ');

// other names for the same map or key
{
  const deleted = (m, n, k, l) => {
    if (!m.has(k)) return 'none';
    n.delete(l);
    const v = m.get(k);
    if (!m.has(k)) n.set(l, 5);
    m.set(k, (m.get(k) || 0) + 1);
    return `${v} ${all(m)}`;
  };
  const m = filled(), n = filled();
  check(deleted(m, m, 'a', keys[0]), 'undefined b2 c3 a6', 'one map, one key');
  check(deleted(m, n, 'a', keys[0]), '6 b2 c3 a7', 'two maps');
  check(deleted(m, m, 'b', keys[2]), '2 b3 a7', 'one map, two keys');
  const cleared = (m, n, k) => { const v = m.get(k); n.clear(); return `${v} ${m.get(k)} ${m.has(k)} ${all(m.set(k, 7))}`; };
  check(cleared(m, m, 'a'), '7 undefined false a7', 'cleared');
  check(cleared(filled(), m, 'a'), '1 1 true a7 b2 c3', 'another one cleared');
  const added = (s, t, k, l) => {
    if (s.has(k)) return 'there';
    t.add(l);
    const v = s.has(k);
    if (v) t.delete(l);
    s.add(k);
    return `${v} ${[ ...s ]} ${[ ...t ]}`;
  };
  const s = new Set([ 'b' ]);
  check(added(s, s, 'a', keys[0]), 'true b,a b,a', 'one set, one key');
  check(added(s, new Set(), 'c', keys[2]), 'false b,a,c c', 'two sets');
}

// entries that go where others were
{
  const moving = (m, k, n) => {
    const v = m.get(k);
    for (let i = 0; i < n; i++) m.set(`other${i}`, i);
    m.set(k, v + 1);
    for (let i = 0; i < n; i++) if (i % 7) m.delete(`other${i}`);
    m.set(k, m.get(k) + 1);
    return `${m.get(k)} ${m.size} ${[ ...m.values() ].reduce((x, y) => x + y)}`;
  };
  check(moving(filled(), 'c', 0), '5 3 8', 'nothing added');
  check(moving(filled(), 'b', 9), '4 5 15', 'some added');
  check(moving(filled(), 'a', 1000), '3 146 71079', 'many added');
  const again = (m, k) => {
    let out = '';
    for (let i = 0; i < 20; i++) {
      out += m.delete(k) ? '-' : '.';
      m.set(k, i);
      if (i % 3 === 0) m.delete(k);
      out += m.has(k) ? m.get(k) % 10 : '';
    }
    return `${out} ${all(m)}`;
  };
  check(again(filled(), 'b'), '-.1-2-.4-5-.7-8-.0-1-.3-4-.6-7-.9 a1 c3 b19', 'deleted and set');
}

// keys that are read from a place that's changed
{
  const inPlace = (m, o, list, i) => {
    let out = '';
    if (m.has(o.k)) { o.k = 'none'; out += m.get(o.k); }
    if (m.has(o.in.k)) { o.in = { k: 'c' }; out += m.get(o.in.k); }
    if (m.has(list[i])) { list[1] = 'none'; out += m.get(list[i]); }
    if (m.has(list[i + 1])) { i++; out += m.get(list[i + 1]); }
    m.set(m.size, i);
    m.set(m.size, i);
    return `${out} ${m.size}`;
  };
  check(inPlace(filled(), { k: 'a', in: { k: 'b' } }, [ 'c', 'b', 'a', 'b', 'c' ], late ? 0 : 1), 'undefined3undefined2 5', 'places');
  class Counter {
    counts = filled();
    key = 'a';
    next() { this.key = this.key === 'a' ? 'b' : 'c'; }
    twice() { this.counts.set(this.key, (this.counts.get(this.key) || 0) + 1); this.next(); this.counts.set(this.key, (this.counts.get(this.key) || 0) + 1); return all(this.counts); }
    other() { const v = this.counts.get(this.key); this.counts = new Map(); return `${v} ${this.counts.get(this.key)} ${this.counts.has(this.key)}`; }
  }
  const c = new Counter();
  check(c.twice(), 'a2 b3 c3', 'fields');
  check(c.twice(), 'a2 b4 c4', 'fields again');
  check(c.other(), '4 undefined false', 'another map');
}
let shared = 'a';
const share = x => { shared = x; };
{
  const m = filled();
  const found = m.has(shared);
  share('b');
  check(`${found} ${m.get(shared)}`, 'true 2', 'variables of the program');
}

// functions, constructors, accessors and conversions that change the map
{
  const drop = (m, k) => { m.delete(k); }, dropDeep = (m, k) => drop(m, k), look = (m, k) => m.get(k), keep = k => ({ k });
  class Drops { constructor(m, k) { m.delete(k); } }
  class Looks { constructor(m, k) { this.v = m.get(k); } drops(m, k) { m.delete(k); } }
  const called = (m, k, how) => {
    if (!m.has(k)) return 'none';
    if (how === 0) drop(m, k);
      else if (how === 1) dropDeep(m, k);
      else if (how === 2) look(m, k);
      else if (how === 3) keep(k);
      else if (how === 4) new Drops(m, k);
      else if (how === 5) new Looks(m, k);
      else new Looks(m, k).drops(m, k);
    return m.has(k) ? m.get(k) : 'gone';
  };
  check([ 0, 1, 2, 3, 4, 5, 6 ].map(how => called(filled(), 'b', how)).join(' '), 'gone gone 2 2 gone 2 gone', 'calls');
  const m = filled(), o = { get drops() { m.delete('a'); return 1; }, set sets(k) { m.set(k, 9); } };
  const v = m.get('a') + o.drops;
  check(`${v} ${m.has('a')}`, '2 false', 'a getter');
  const k = keys[6], had = m.has(k);
  o.sets = k;
  check(`${had} ${m.has(k)} ${m.get(k)}`, 'false true 9', 'a setter');
  const sums = (m, k, things) => {
    let sum = 0, out = '';
    for (const x of things) {
      const v = m.get(k);
      sum += x;
      out += `${v}${m.get(k)} `;
      m.set(k, x + (m.get(k) || 0));
    }
    return `${out}${sum} ${all(m)}`;
  };
  const n = filled();
  check(sums(n, 'a', [ 1, 2 ]), '11 22 3 a4 b2 c3', 'sums');
  check(sums(n, 'a', [ 1, { valueOf() { n.delete('a'); return 10; } }, 2 ]), '44 5undefined 1010 13 b2 c3 a12', 'an object that is added');
  const renews = { valueOf() { n.delete('a'); n.set('z', 1); n.set('a', 5); return 10; } };
  check(sums(n, 'a', [ 1, renews, renews, renews ]), '1212 135 155 155 31 b2 c3 z1 a15', 'objects that are added');
  check(sums(n, 'b', [ late ? 1 : '1', { toString() { n.set('b', 100); return '7'; } } ]), "22 12100 017 b7100 c3 z1 a15", 'texts that are added');
}

// general code goes on where fast code leaves
{
  const leaves = (m, k, data) => {
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      if (m.has(k)) { sum += data[i] * 2; m.set(k, m.get(k) + 1); } else { sum -= data[i]; m.set(k, i); }
      if (i === 5) m.delete(k);
    }
    return `${sum} ${all(m)}`;
  };
  check(leaves(filled(), 'b', JSON.parse('[1,2,3,4,"5",6,7,8.5,null,1]')), '54 a1 c3 b9', 'numbers and others');
  check(leaves(filled(), 'z', JSON.parse('[1,2,3,4,5,6,7,8]')), '48 a1 b2 c3 z7', 'only numbers');
}

// code that stops and goes on
{
  function* gives(m, k) { if (m.has(k)) { yield m.get(k); yield m.get(k); } m.set(k, 1); yield m.get(k); }
  const m = filled(), out = [];
  for (const x of gives(m, 'c')) { out.push(x); m.delete('c'); }
  check(out.join(), '3,,1', 'a generator');
  const tries = (m, k) => {
    let v = m.has(k);
    try { m.set(k, 1); m.delete(k); if (v) throw new Error('out'); } catch { v = `${m.has(k)} ${m.get(k)}`; } finally { m.set(k, 4); }
    return `${v} ${m.get(k)}`;
  };
  check(tries(filled(), 'a'), 'false undefined 4', 'a try');
  check(tries(filled(), 'x'), 'false 4', 'a try without a throw');
}
class Counts extends Map { get(k) { return super.get(k) ?? 0; } set(k, v) { return super.set(k, v * 2); } }
{
  const m = new Counts();
  for (const k of keys) m.set(k, m.get(k) + 1);
  check(all(m), 'a6 b2 c2 02 12 22', 'a class of maps');
}
