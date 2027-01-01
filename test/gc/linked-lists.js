// what a linked list leaves behind goes away, though numbers on the stack look like the addresses it had
const bad = [];
const megabytes = () => process.memoryUsage().heapUsed / 1e6;

class Entry {
  constructor(key, value) { this.key = key; this.value = value; this.next = this.before = null; }
}
class Queue {
  constructor() { this.head = this.tail = null; this.size = 0; }
  push(value) {
    const x = new Entry(0, value);
    if (this.tail === null) this.head = x;
      else this.tail.next = x;
    this.tail = x;
    this.size++;
  }
  shift() {
    const x = this.head;
    this.head = x.next;
    if (this.head === null) this.tail = null;
    this.size--;
    return x.value;
  }
}
function queue(rounds, most) {
  const q = new Queue();
  let sum = 0;
  for (let i = 0; i < rounds; i++) {
    q.push(i);
    if (q.size > most) sum += q.shift();
  }
  return sum;
}

// the oldest entry goes first, one that is asked for is the newest again
class Cache {
  constructor(most) {
    this.map = new Map();
    this.most = most;
    this.first = new Entry(-1, 0);
    this.last = new Entry(-1, 0);
    this.first.next = this.last;
    this.last.before = this.first;
  }
  out(x) { x.before.next = x.next; x.next.before = x.before; }
  in(x) { x.before = this.last.before; x.next = this.last; this.last.before.next = x; this.last.before = x; }
  get(key) {
    const x = this.map.get(key);
    if (x === undefined) return -1;
    this.out(x);
    this.in(x);
    return x.value;
  }
  set(key, value) {
    const x = new Entry(key, value);
    this.map.set(key, x);
    this.in(x);
    if (this.map.size > this.most) {
      const old = this.first.next;
      this.out(old);
      this.map.delete(old.key);
    }
  }
}
function cache(rounds, most) {
  const c = new Cache(most);
  let hits = 0;
  for (let i = 0; i < rounds; i++) {
    c.set(i, i * 3);
    if (c.get(i - most / 4) === (i - most / 4) * 3) hits++;
  }
  return hits;
}

// many frames with numbers of all sizes a small heap can have
const near = [];
for (let i = 0; i < 300; i++) near.push(65536 + i * 40960 + 64 * (i & 15) + JSON.parse('0'));
function deep(i, run) {
  const here = near[i], got = i + 1 < near.length ? deep(i + 1, run) : run();
  // (not a sum of both: half of a large double can be any address)
  if (here !== near[i]) bad.push('a number');
  return got;
}
const ROUNDS = 4000000;
if (deep(0, () => queue(ROUNDS, 1000)) !== (ROUNDS - 1000) * (ROUNDS - 1001) / 2) bad.push('queue');
if (megabytes() > 60) bad.push(`${megabytes()} MB for a queue of 1000`);
if (deep(0, () => cache(ROUNDS / 5, 100)) !== ROUNDS / 5 - 25) bad.push('cache');
if (megabytes() > 60) bad.push(`${megabytes()} MB for a cache of 100`);

if (bad.length) throw new Error(bad.join('\n'));
console.log('ok');
