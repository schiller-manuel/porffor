// add and set can be getters: they are asked for when the copy of a set or map has its room already.
// Here they let that room get old and then put new objects into the original
const { add } = Set.prototype, { set } = Map.prototype;
const make = JSON.parse('[1]').map(() => ({ set: x => new Set(x), map: x => new Map(x) }))[0];
const same = (what, got, want) => { if (!Object.is(got, want)) throw new Error(`${what}: got ${String(got)}, want ${String(want)}`); };

const ballast = 'x'.repeat(12000000); // what survives gets old at once only above 8 MB
const churn = [];
const collect = () => {
  for (let i = 0; i < 4000; i++) churn[i % 50] = new Array(1000).fill(i);
  for (let i = 0; i < 30000; i++) churn[i % 500] = { n: 'garbage' };
};

let original = null, from = 0, to = 0;
Object.defineProperty(Set.prototype, 'add', { get() {
  if (original) { collect(); for (let i = from; i < to; i++) add.call(original, { n: i }); }
  return add;
} });
Object.defineProperty(Map.prototype, 'set', { get() {
  if (original) { collect(); for (let i = from; i < to; i++) set.call(original, { n: i }, { n: -i }); }
  return set;
} });

for (const n of JSON.parse('[2,20,40,51,52,53,54,60,90,92,180]')) {
  const values = make.set(), pairs = make.map();
  from = n - 2; to = n;
  for (let i = 0; i < from; i++) { add.call(values, { n: i }); set.call(pairs, { n: i }, { n: -i }); }
  original = values;
  const copy = make.set(values);
  original = pairs;
  const second = make.map(pairs);
  original = null;
  values.clear(); pairs.clear();
  collect();
  let i = 0;
  for (const x of copy) same(`${n} values`, x.n, i++);
  same('values', i, n);
  i = 0;
  for (const [ k, v ] of second) { same(`${n} keys`, k.n, i); same(`${n} values of a map`, v.n, -i); i++; }
  same('pairs', i, n);
}
same('ballast', ballast.length, 12000000);
console.log('ok');
