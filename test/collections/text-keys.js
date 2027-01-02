// texts as keys: most are found and added with one look at the table, the rest has to give the same
function check(actual, expected, what) {
  if (!Object.is(actual, expected)) throw new Error(`${what}: got ${String(actual)}, expected ${String(expected)}`);
}
// not known when compiling
const zero = JSON.parse('0'), letters = JSON.parse('"abcdefghijklmnopqrstuvwxyz"'), sign = JSON.parse('"\\u4f60"');

// every length, with another letter at every place. each time the text is made anew
const lengths = [];
for (let n = zero; n <= 20; n++) for (let at = 0; at < n || at === 0; at++) for (let k = 0; k < 3; k++) if (n > 0 || k === 0) lengths.push([ n, at, k ]);
const made = ([ n, at, k ]) => n === 0 ? '' : 'z'.repeat(at) + letters[k] + 'z'.repeat(n - at - 1);
// the same with two bytes for a character, and one that needs them in front
const roomy = x => (made(x) + sign).slice(0, -1), signed = x => sign + made(x);
const texts = (what, first, second) => {
  const map = new Map(), set = new Set();
  for (let i = 0; i < lengths.length; i++) {
    const key = first(lengths[i]);
    check(map.has(key) || set.has(key), false, `${what}, has ${key} before`);
    map.set(key, i);
    set.add(key).add(second(lengths[i]));
    check(map.size + set.size, 2 * i + 2, `${what}, size with ${key}`);
  }
  for (let i = 0; i < lengths.length; i++) {
    const key = second(lengths[i]);
    check(map.get(key), i, `${what}, get ${key}`);
    check(set.has(key), true, `${what}, has ${key}`);
    check(map.has(key + '!') || set.has('!' + key), false, `${what}, has another than ${key}`);
    map.set(key, -i);
  }
  let i = 0;
  for (const [ key, value ] of map) {
    check(key, first(lengths[i]), `${what}, key ${i} in order`);
    check(value, -i, `${what}, value ${i} in order`);
    i++;
  }
  check(i, lengths.length, `${what}, entries`);
};
texts('one byte', made, made);
texts('two bytes', roomy, roomy);
texts('one byte, then two', made, roomy);
texts('two bytes, then one', roomy, made);
texts('a sign in front', signed, signed);

// the bytes of these pairs are the same, but the first has two for a character
for (let i = zero; i < 500; i++) {
  const map = new Map(), set = new Set(), twins = [];
  for (let n = 4; n <= 12; n += 2) {
    const half = [];
    for (let k = 0; k < n / 2; k++) half.push(97 + (i * 7 + k * n) % 26);
    const wide = String.fromCharCode(...half) + sign.repeat(n / 2);
    twins.push(half.map(c => String.fromCharCode(c) + '\0').join(''));
    map.set(wide, n);
    set.add(wide);
  }
  for (const twin of twins) {
    check(map.get(twin), undefined, `twin ${i}`);
    check(set.has(twin), false, `twin ${i} in a set`);
    set.add(twin);
  }
  check(set.size, 10, `twins ${i}`);
}

// keys that are written in the program, next to others that nearly look like them, and what these begin with
for (let i = zero; i < 800; i++) {
  const map = new Map(), set = new Set(), nears = [];
  for (let k = 0; k < 5; k++) {
    const c = String.fromCharCode(0x4e00 + i * 5 + k), n = i * 5 + k + 1000;
    const near = [ 'key ' + n, n + ' is a longer text', 'abc' + c + c + 'x', c + ' and a longer text' ][(i + k) % 4];
    nears.push(near);
    map.set(near, k);
    set.add(near);
  }
  for (const near of nears) check(map.has(near.slice(0, -1)) || map.has(near.slice(0, -2)) || set.has(near + '\0') || set.has(near + '\0\0'), false, `not ${near}`);
  check(map.get('key one') ?? map.get('one is a longer text') ?? map.get('abc\u4f60\u4f61x') ?? map.get('\u4f60 and a longer text'), undefined, `others only ${i}`);
  check(set.has('key one') || set.has('one is a longer text') || set.has('abc\u4f60\u4f61x') || set.has('\u4f60 and a longer text'), false, `others only ${i} in a set`);
  map.set('key one', i).set('one is a longer text', i + 1).set('abc\u4f60\u4f61x', i + 2).set('\u4f60 and a longer text', i + 3);
  set.add('key one').add('one is a longer text').add('abc\u4f60\u4f61x').add('\u4f60 and a longer text');
  check(map.size + set.size, 18, `size with ${i}`);
  check([ map.get('key one'), map.get('one is a longer text'), map.get('abc\u4f60\u4f61x'), map.get('\u4f60 and a longer text') ].join(), [ i, i + 1, i + 2, i + 3 ].join(), `values ${i}`);
  check(map.get('key ' + letters.slice(14, 15) + 'ne') + map.get(sign + ' and a longer text'), 2 * i + 3, `the same text ${i}`);
}

// enough for every way through the table, short and long ones, and the table is made anew many times
const large = (what, count, make) => {
  const map = new Map(), set = new Set();
  let sum = 0;
  for (let i = 0; i < count; i++) {
    map.set(make(i), i);
    set.add(make(i));
  }
  check(map.size + set.size, 2 * count, `${what}, size`);
  for (let i = 0; i < count; i++) {
    if (map.get(make(i)) !== i || !set.has(make(i))) check(map.get(make(i)), i, `${what}, get ${i}`);
    if (map.has(make(i + count)) || set.has(make(-i - 1))) throw new Error(`${what}, has what isn't there: ${i}`);
  }
  for (let i = 0; i < count; i += 3) sum += map.delete(make(i)) + set.delete(make(i));
  check(sum, 2 * Math.ceil(count / 3), `${what}, deleted`);
  for (let i = count - 1; i >= 0; i -= 2) {
    map.set(make(i), -i);
    set.add(make(i));
  }
  let left = 0;
  for (let i = 0; i < count; i++) {
    const again = (count - 1 - i) % 2 === 0, there = again || i % 3 !== 0;
    left += there;
    if (map.has(make(i)) !== there || set.has(make(i)) !== there) check(map.has(make(i)), there, `${what}, has ${i} at the end`);
    if (map.get(make(i)) !== (again ? -i : there ? i : undefined)) check(map.get(make(i)), again ? -i : there ? i : undefined, `${what}, get ${i} at the end`);
  }
  check(map.size + set.size, 2 * left, `${what}, size at the end`);
  check([ ...set ].join(), [ ...map.keys() ].join(), `${what}, the same order`);
  return [ ...map.keys() ];
};
const order = large('short', 9000, i => 'user:' + i);
check(order[0], 'user:1', 'the first');
check(order.at(-1), 'user:3', 'added last');
large('long', 3000, i => `a longer text with ${i} in it`);
large('digits', 9000, i => String(i));
large('in a word', 3000, i => 'k' + i * 7919 + 'k');
large('wide', 3000, i => sign + i);

// numbers and other things take the same way, and next to each other
const things = [];
for (let i = zero; i < 700; i++) things.push(i, i + .5, -i - 1, i * 2 ** 33 + 2 ** 40, String(i), `${sign}${i}`, { i }, { same: true });
things.push(NaN, null, undefined, true, false, '', 'NaN', 'null', 'undefined', 'true', 'false', Infinity, 'Infinity');
const mixed = new Map(), all = new Set();
for (let i = 0; i < things.length; i++) mixed.set(things[i], i), all.add(things[i]).add(things[i]);
check(mixed.size, things.length, 'size of all kinds');
check(all.size, things.length, 'size of all kinds in a set');
for (let i = 0; i < things.length; i++) {
  const same = typeof things[i] === 'string' ? (things[i] + sign).slice(0, -1) : things[i];
  check(mixed.get(same), i, `get of ${String(same)}`);
  check(all.has(same), true, `has of ${String(same)}`);
}
mixed.set(-zero, 'zero');
check(mixed.get(0), 'zero', '-0 and 0');
check(Object.is([ ...mixed.keys() ][0], 0), true, 'the key stays 0');
check(mixed.size, things.length, 'size after -0');

// counts, where the entry is looked up once for both
const counts = new Map();
for (let i = 0; i < 30000; i++) {
  const word = (i % 17 < 3 ? sign : '') + letters[i % 26] + letters[i % 7] + (i % 11 < 3 ? sign : '') + (i % 5 === 0 ? 'and some more letters' : '');
  counts.set(word, (counts.get(word) ?? 0) + 1);
}
let total = 0;
for (const n of counts.values()) total += n;
check(total, 30000, 'counted');
check(counts.size, new Set(counts.keys()).size, 'words');
for (const word of [ 'aa', sign + 'aa', sign + 'aa' + sign, 'aa' + sign + 'and some more letters', sign + 'aaand some more letters' ]) {
  let n = 0;
  for (const key of counts.keys()) if (key === word) n++;
  check(n, 1, `once: ${word}`);
  check(counts.get((word + sign).slice(0, -1)) > 0, true, `there: ${word}`);
}

console.log('ok');
