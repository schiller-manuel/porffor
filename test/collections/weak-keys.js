// objects with a layout as keys of weak collections: found by which one it is, let go when nothing else holds them
const said = [];
const say = (...x) => { said.push(x.join(' ')); };
const part = (name, f) => { try { say(name, f()); } catch (e) { say(name, 'threw', e.constructor.name); } };
class Node { constructor(v) { this.v = v; this.next = null; } sum() { let s = 0; for (let n = this; n; n = n.next) s += n.v; return s; } }
class Data { constructor(owner, n) { this.owner = owner; this.n = n; this.list = [ n ]; } }
const data = new WeakMap(), odd = new WeakSet(), names = new WeakMap(), of = new WeakMap(), kept = [];
let lost = 0, found = 0;
for (let round = 0; round < 300; round++) {
  let first = null;
  for (let i = 0; i < 20; i++) {
    const n = new Node(i); n.next = first; first = n;
    data.set(n, new Data(n, i * round));
    if (i % 2) odd.add(n);
    if (i % 5 === 0) names.set(n, `n${i}:${round}`);
  }
  if (round % 10 === 0) kept.push(first);
  if (kept.length > 12) kept.shift();
  for (const k of kept) for (let n = k; n; n = n.next) {
    const d = data.get(n);
    if (!d || d.owner !== n || d.list[0] !== d.n || odd.has(n) !== (n.v % 2 === 1) || names.has(n) !== (n.v % 5 === 0)) lost++; else found += d.n;
  }
}
say('kept', kept.length, lost, found, kept[3].sum());
part('deleted', () => { const n = kept[0]; return `${data.delete(n)} ${data.delete(n)} ${data.has(n)} ${data.get(n)} ${data.has(n.next)}`; });
part('one after the other', () => { const n = kept[0]; data.set(n, new Data(n, 5)).set(n.next, new Data(n, 6)); return data.get(n).n + data.get(n.next).n; });
part('only a key holds the next', () => {
  const m = new WeakMap(), first = new Node(0);
  let k = first, s = 0;
  for (let i = 1; i < 500; i++) { const n = new Node(i); m.set(k, n); k = n; }
  for (let n = first; n; n = m.get(n)) s += n.v;
  return s;
});

// who isn't an object or a symbol isn't taken
part('number', () => data.set(5, 1));
part('undefined', () => odd.add(undefined));
part('text', () => names.set('abc', 1));
part('nothing', () => new WeakMap().set());
for (let i = 0; i < 4; i++) {
  const k = i % 2 ? new Node(i) : null, s = [ Symbol('x'), new Node(i), 'text', 7 ][i];
  part('null or one', () => { names.set(k, 'x' + i); return names.get(k); });
  part('null or one added', () => odd.add(k).has(k));
  part('null or one asked for', () => `${odd.has(k)} ${names.has(k)} ${names.get(k)} ${names.delete(k)}`);
  part('one of some', () => { of.set(s, i); return `${of.get(s)} ${of.has(s)}`; });
  part('one of some asked for', () => `${of.get(s)} ${of.has(s)} ${of.delete(s)}`);
  part('number or one', () => { const x = i ? new Node(1) : i; return new WeakSet().add(x).has(x); });
  part('truth or one', () => { const x = i ? new Node(1) : i > 5; return new WeakSet().add(x).has(x); });
  const any = [ new Node(i), [ i ], x => x + i, { i }, Symbol('s' + i), 'text', i, new Map([ [ i, i ] ]), new Data(null, i), /x/ ];
  for (let at = 0; at < any.length; at++) part('any ' + at, () => { of.set(any[at], at + i); return `${of.get(any[at])} ${of.has(any[at])}`; });
}

// what is a key stays as it was
for (let i = 1; i < 3; i++) {
  part('list', () => { const a = [ 1, 2, i ]; of.set(a, 'list'); a.push(4); return `${of.get(a)} ${of.has([ 1, 2, i, 4 ])} ${a}`; });
  part('function', () => { const f = x => x * i; of.set(f, 'f'); return of.get(f) + f(4); });
  part('itself', () => { const n = new Node(i); of.set(n, n); return `${of.get(n) === n} ${of.get(n).v}`; });
  part('from a list', () => { const a = new Node(i), b = { i }, m = new WeakMap([ [ a, 'a' ], [ b, 'b' ] ]), s = new WeakSet([ a ]); return `${m.get(a)} ${m.get(b)} ${s.has(a)} ${s.has(b)} ${a.v} ${b.i}`; });
  part('put in when missing', () => { const m = new WeakMap(), n = new Node(i); return `${m.getOrInsert(n, i + 5)} ${m.getOrInsert(n, 9)} ${m.getOrInsertComputed(new Node(i), k => k.sum())} ${n.v}`; });
  part('put in, null or one', () => { const m = new WeakMap(), k = i & 1 ? new Node(i) : null; return `${m.getOrInsert(k, 3)} ${m.has(k)}`; });
  part('by a name', () => { const m = new WeakMap(), n = new Node(i); return [ 'set', 'get', 'has', 'delete', 'has' ].map(k => k === 'set' ? m[k](n, i) === m : m[k](n)).join() + n.sum(); });
  part('of any collection', () => { const n = new Node(i), all = [ new WeakMap(), new Map() ]; for (const m of all) m.set(n, i); return all.map(m => m.get(n)).join() + n.sum(); });
  part('bound and called', () => { const m = new WeakMap(), n = new Node(i), set = m.set.bind(m); set(n, i + 1); return `${m.get(n)} ${WeakMap.prototype.get.call(m, n)} ${Reflect.apply(m.has, m, [ n ])} ${n.v}`; });
  part('arguments', () => (function () { const m = new WeakMap(); m.set(arguments, i); return `${m.get(arguments)} ${arguments.length}`; })(1, 2));
}

// private data
const hidden = new WeakMap();
class Account {
  constructor(n) { hidden.set(this, { total: n, log: [] }); this.id = n; }
  add(x) { const h = hidden.get(this); h.total += x; h.log.push(x); return this; }
  get total() { return hidden.get(this).total; }
  get count() { return hidden.get(this).log.length; }
}
let sum = 0;
for (let i = 0; i < 200; i++) { const a = new Account(i).add(1).add(i); sum += a.total * a.count + a.id; }
say('private', sum);

const want = [
  'kept 12 0 66994000 190',
  'deleted true false false undefined true',
  'one after the other 11',
  'only a key holds the next 124750',
  'number threw TypeError',
  'undefined threw TypeError',
  'text threw TypeError',
  'nothing threw TypeError',
  'null or one threw TypeError',
  'null or one added threw TypeError',
  'null or one asked for false false undefined false',
  'one of some 0 true',
  'one of some asked for 0 true true',
  'number or one threw TypeError',
  'truth or one threw TypeError',
  'any 0 0 true',
  'any 1 1 true',
  'any 2 2 true',
  'any 3 3 true',
  'any 4 4 true',
  'any 5 threw TypeError',
  'any 6 threw TypeError',
  'any 7 7 true',
  'any 8 8 true',
  'any 9 9 true',
  'null or one x1',
  'null or one added true',
  'null or one asked for true true x1 true',
  'one of some 1 true',
  'one of some asked for 1 true true',
  'number or one true',
  'truth or one true',
  'any 0 1 true',
  'any 1 2 true',
  'any 2 3 true',
  'any 3 4 true',
  'any 4 5 true',
  'any 5 threw TypeError',
  'any 6 threw TypeError',
  'any 7 8 true',
  'any 8 9 true',
  'any 9 10 true',
  'null or one threw TypeError',
  'null or one added threw TypeError',
  'null or one asked for false false undefined false',
  'one of some threw TypeError',
  'one of some asked for undefined false false',
  'number or one true',
  'truth or one true',
  'any 0 2 true',
  'any 1 3 true',
  'any 2 4 true',
  'any 3 5 true',
  'any 4 6 true',
  'any 5 threw TypeError',
  'any 6 threw TypeError',
  'any 7 9 true',
  'any 8 10 true',
  'any 9 11 true',
  'null or one x3',
  'null or one added true',
  'null or one asked for true true x3 true',
  'one of some threw TypeError',
  'one of some asked for undefined false false',
  'number or one true',
  'truth or one true',
  'any 0 3 true',
  'any 1 4 true',
  'any 2 5 true',
  'any 3 6 true',
  'any 4 7 true',
  'any 5 threw TypeError',
  'any 6 threw TypeError',
  'any 7 10 true',
  'any 8 11 true',
  'any 9 12 true',
  'list list false 1,2,1,4',
  'function f4',
  'itself true 1',
  'from a list a b true false 1 1',
  'put in when missing 6 6 1 1',
  'put in, null or one 3 true',
  'by a name true,1,true,true,false1',
  'of any collection 1,11',
  'bound and called 2 2 true 1',
  'arguments 1 2',
  'list list false 1,2,2,4',
  'function f8',
  'itself true 2',
  'from a list a b true false 2 2',
  'put in when missing 7 7 2 2',
  'put in, null or one threw TypeError',
  'by a name true,2,true,true,false2',
  'of any collection 2,22',
  'bound and called 3 3 true 2',
  'arguments 2 2',
  'private 99900'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
