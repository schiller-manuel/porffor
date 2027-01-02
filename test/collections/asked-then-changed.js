// a call on a map or set goes on with the entry the one before it found for the same key
function check(actual, expected, what) {
  if (!Object.is(actual, expected)) throw new Error(`${what}: got ${String(actual)}, expected ${String(expected)}`);
}

// not known when compiling
const zero = process.argv.length > 100 ? 1 : 0, text = x => (x + '!').slice(0, -1);
const object = { n: zero }, other = { n: 2 }, symbol = Symbol('s');
const show = x => typeof x === 'object' && x ? `{${x.n}}` : typeof x === 'bigint' ? `${x}n` : typeof x === 'string' ? `'${x}'` : Object.is(x, -0) ? '-0' : String(x);
const all = x => [ ...x ].map(y => Array.isArray(y) ? `${show(y[0])}:${show(y[1])}` : show(y)).join(' ');

const count = keys => {
  const map = new Map();
  for (const k of keys) map.set(k, (map.get(k) || 0) + 1);
  return all(map);
};
const countFrom = keys => {
  const map = new Map();
  for (let i = 0; i < keys.length; i++) map.set(keys[i], (map.get(keys[i]) ?? 10) + 1);
  return all(map);
};
const group = keys => {
  const map = new Map();
  for (const k of keys) {
    const l = map.get(k);
    if (l) l.push(map.size); else map.set(k, [ map.size ]);
  }
  return [ ...map ].map(([ k, l ]) => `${show(k)}:${l.join('')}`).join(' ');
};
const once = keys => {
  const set = new Set();
  let again = '';
  for (const k of keys) if (!set.has(k)) set.add(k); else again += show(k);
  return `${all(set)} ${again}`;
};
const toggle = keys => {
  const set = new Set();
  let out = '';
  for (const k of keys) out += set.has(k) ? set.delete(k) && !set.has(k) ? '-' : '?' : set.add(k).has(k) ? '+' : '?';
  return `${all(set)} ${out}`;
};
const node = keys => {
  const map = new Map(), at = { k: keys[0], in: { k: keys[1] } };
  let out = '';
  for (const k of keys) {
    at.k = k;
    if (map.has(at.k)) out += show(map.get(at.k)); else map.set(at.k, out.length);
    if (!map.has(at.in.k)) map.set(at.in.k, -1);
    at.in.k = k;
  }
  return `${all(map)} ${out}`;
};
const run = (name, keys, ...expected) => [ count, countFrom, group, once, toggle, node ].forEach((f, n) => check(f(keys), expected[n], `${f.name} ${name}`));
run('integers', [ 1, 2, 1 + zero, 3, 2, 1 ],
  '1:3 2:2 3:1',
  '1:13 2:12 3:11',
  '1:023 2:13 3:2',
  '1 2 3 121',
  '3 1 ++-+-+',
  '1:0 2:-1 3:3 -10-10');
run('numbers', [ 0, -0, NaN, 1.5, zero, -zero, zero / zero, 3 / 2 ],
  '0:4 NaN:2 1.5:2',
  '0:14 NaN:12 1.5:12',
  '0:0133 NaN:13 1.5:23',
  '0 NaN 1.5 -00-0NaN1.5',
  ' +-+++---',
  '0:0 NaN:1 1.5:1 00011');
run('texts', [ 'a', 'text', text('a'), '', text('text'), text(''), 'a' ],
  "'a':3 'text':2 '':2",
  "'a':13 'text':12 '':12",
  "'a':023 'text':13 '':23",
  "'a' 'text' '' 'a''text''''a'",
  "'a' ++-+--+",
  "'a':0 'text':-1 '':3 -10-130");
run('objects', [ object, other, object, object ],
  '{0}:3 {2}:1',
  '{0}:13 {2}:11',
  '{0}:022 {2}:1',
  '{0} {2} {0}{0}',
  '{2} {0} ++-+',
  '{0}:0 {2}:-1 -100');
run('big integers', [ 1n, BigInt(1 + zero), 2n ** 70n, 2n ** 70n + BigInt(zero), 1 ],
  '1n:2 1180591620717411303424n:2 1:1',
  '1n:12 1180591620717411303424n:12 1:11',
  '1n:01 1180591620717411303424n:12 1:2',
  '1n 1180591620717411303424n 1 1n1180591620717411303424n',
  '1 +-+-+',
  '1n:0 1180591620717411303424n:1 1:2 01');
run('all kinds', [ 0, 'a', object, undefined, null, true, NaN, 1n, symbol, text('0'), -zero, text('a'), object, undefined, null, true, NaN, BigInt(1), symbol, '0' ],
  "0:2 'a':2 {0}:2 undefined:2 null:2 true:2 NaN:2 1n:2 Symbol(s):2 '0':2",
  "0:12 'a':12 {0}:12 undefined:12 null:12 true:12 NaN:12 1n:12 Symbol(s):12 '0':12",
  "0:010 'a':110 {0}:210 undefined:310 null:410 true:510 NaN:610 1n:710 Symbol(s):810 '0':910",
  "0 'a' {0} undefined null true NaN 1n Symbol(s) '0' -0'a'{0}undefinednulltrueNaN1nSymbol(s)'0'",
  ' ++++++++++----------',
  "0:0 'a':-1 {0}:2 undefined:2 null:2 true:2 NaN:2 1n:2 Symbol(s):2 '0':2 -10-122222222");
