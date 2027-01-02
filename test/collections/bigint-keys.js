// small BigInts are stored in the value itself, so their bits are no address
function check(name, actual, expected) {
  if (!Object.is(actual, expected)) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}

const kinds = {
  small: i => BigInt(i) * 200000001n,
  'largest small': i => 4294967295n - BigInt(i),
  'around 2 ** 32': i => 4294967280n + BigInt(i),
  negative: i => -1n - BigInt(i) * 200000001n,
  large: i => (BigInt(i) << 70n) + 1n
};

for (const kind of Object.keys(kinds)) {
  const make = kinds[kind], map = new Map(), set = new Set();
  // hashes are only used from the ninth entry on
  for (let i = 0; i < 40; i++) {
    map.set(make(i), i);
    set.add(make(i)).add(make(i));
    check(kind + ', size with ' + i, map.size + set.size, i * 2 + 2);
    for (let j = 0; j <= i; j++) check(kind + ', get ' + j + ' of ' + i, map.get(make(j)), j);
    check(kind + ', has the next of ' + i, map.has(make(i + 1)) || set.has(make(i + 1)), false);
  }
  for (let i = 0; i < 40; i += 2) check(kind + ', delete ' + i, map.delete(make(i)) && set.delete(make(i)), true);
  for (let i = 0; i < 40; i++) {
    check(kind + ', get after delete ' + i, map.get(make(i)), i % 2 ? i : undefined);
    check(kind + ', has after delete ' + i, set.has(make(i)), i % 2 === 1);
  }
}

// next to numbers and texts that look the same
const mixed = new Map();
for (let i = 0; i < 30; i++) {
  const n = i * 100000007;
  mixed.set(BigInt(n), 'bigint ' + i).set(n, 'number ' + i).set(String(n), 'text ' + i).set('\u2713' + n, 'wide ' + i);
}
check('mixed size', mixed.size, 120);
for (let i = 0; i < 30; i++) {
  const n = i * 100000007;
  check('mixed bigint', mixed.get(BigInt(n)), 'bigint ' + i);
  check('mixed number', mixed.get(n), 'number ' + i);
  check('mixed text', mixed.get(String(n)), 'text ' + i);
  check('mixed wide', mixed.get('\u2713' + n), 'wide ' + i);
}

check('from a list', new Set(Array.from({ length: 50 }, (_, i) => BigInt(i % 25) * 123456789n)).size, 25);
