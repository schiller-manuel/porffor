
// an object whose keys were all deleted takes indexes again, and only an index finds one
const unknown = x => Math.random() > 2 ? null : x;
const check = (name, got, want) => {
  if (got !== want) throw new Error(`${name}: ${got} instead of ${want}`);
};
const emptied = keys => {
  const o = unknown({});
  for (let i = 0; i < keys; i++) o['k' + i] = i;
  for (let i = 0; i < keys; i++) delete o['k' + i];
  return o;
};
// it gives every index its text, so nothing may be asked after it
const listed = o => Object.keys(o).map(k => `${k}=${o[k]}`).join();
const indexes = (from, count) => Array.from({ length: count }, (_, i) => `${from + i}=${(from + i) * 10}`).join();

for (let keys = 1; keys < 9; keys++) {
  for (const from of [ 0, 1, 7 ]) {
    for (const count of [ 1, 3, 4, 5, 8, 9, 40 ]) {
      const o = emptied(keys);
      for (let i = from; i < from + count; i++) o[i] = i * 10;
      check(`${count} from ${from} after ${keys} keys`, listed(o), indexes(from, count));
    }
  }
}

const filled = from => {
  const o = emptied(1);
  for (let i = from; i < from + 3; i++) o[i] = i * 10;
  return o;
};
for (const from of [ 0, 1, 2 ]) {
  for (const k of [ 0.5, 1.5, 2.25, 6.5, -1, -0.5, 4294967296, 4294967297, 1e300, NaN, Infinity, -Infinity ]) {
    const name = `${k} beside three from ${from}`;
    check(name + ', read', filled(from)[k], undefined);
    check(name + ', Reflect.get', Reflect.get(filled(from), k), undefined);
    check(name + ', in', k in filled(from), false);
    check(name + ', hasOwn', Object.hasOwn(filled(from), k), false);
    const less = filled(from);
    check(name + ', delete', delete less[k], true);
    check(name + ', deleted', listed(less), indexes(from, 3));
    const more = filled(from);
    more[k] = 'new';
    check(name + ', written', listed(more), `${indexes(from, 3)},${k}=new`);
    const set = filled(from);
    check(name + ', Reflect.set', Reflect.set(set, k, 'new'), true);
    check(name + ', set', listed(set), `${indexes(from, 3)},${k}=new`);
  }
}
{
  const o = filled(0);
  check('-0', o[unknown(-0)], 0);
  o[unknown(-0)] = 'zero';
  check('-0 written', listed(o), '0=zero,1=10,2=20');
}

console.log('fine');
