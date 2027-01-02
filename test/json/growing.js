// the memory a text is written to grows while it is written: at every place of a value, with every kind of line

// after a long text it starts small again
const long = JSON.rawJSON(`"${'x'.repeat(1100000)}"`), small = 4112;
const more = 'm'.repeat(5000);

const deep = (n, last) => n ? n % 3 ? { k: deep(n - 1, last), l: n } : [ n, deep(n - 1, last) ] : last;
class Point { constructor(x) { this.x = x; } toJSON(key) { return { at: key, x: this.x }; } }
const values = {
  nested: { a: { b: { c: [ [ { d: {} } ], [] ] }, e: 1.5 }, f: [ { g: 'text', h: null }, { h: true }, {} ] },
  'nothing in between': { a: undefined, b: 1, c: { d: undefined }, e: [ undefined, { f: undefined, g: () => 1 } ], h: undefined },
  others: { short: 'text', escaped: '"\n\u0001', long: 'l'.repeat(20), wide: '\u4e2d', 'wide \u4e2d': [ 1e100 ], 'a key that is longer than 28 characters': 0, 'quoted "': [ -1.5, [ 2, 3 ] ] },
  'with a toJSON': [ new Point(1), { p: new Point([ 2 ]), q: { toJSON() {} }, r: { toJSON: () => JSON.stringify([ more, { inner: 1 } ]).length } } ],
  deep: deep(8, { a: 1, b: undefined, c: [] })
};
const keys = [ 'f', 'g', 'a', 'k', 'l', 'x', 'p', 'at', 'long' ], replacer = (key, value) => value;
const fixed = (before, gap) => JSON.stringify([ before, { a: { b: { c: [ { d: 1, e: 'text' }, { d: 2.5, e: '"' } ] }, f: true }, g: [ 1, 2 ], h: before.length < 0 ? 1 : undefined, i: { j: { k: {} } } } ], null, gap);

let hash = 0;
const grow = (name, gap, step, write) => {
  const lined = l => JSON.stringify([ l ], null, gap).length, each = lined([ 1, 1 ]) - lined([ 1 ]);
  const before = n => {
    const list = [];
    for (; n > 30; n -= each) list.push(1);
    list.push('p'.repeat(n >> 1), 'p'.repeat(n - (n >> 1)));
    return list;
  };
  const text = write(before(0));
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  for (let n = small - text.length - 50; n < small; n += step) {
    const list = before(n), want = write(list);
    JSON.stringify(long);
    const got = write(list);
    if (got !== want) throw new Error(`${name}, gap ${JSON.stringify(gap)}, after ${n}: got ${got.slice(-text.length)}, expected ${want.slice(-text.length)}`);
  }
};
const gaps = [ '', '  ', '\t\u2003', '0123456789' ];
for (let i = 0; i < 4; i++) {
  const gap = gaps[i], step = [ 1, 2, 2, 7 ][i];
  for (const name in values) {
    grow(name, gap, step, before => JSON.stringify([ before, values[name] ], null, gap));
    grow(name + ' with a list of keys', gap, step * 9, before => JSON.stringify([ before, values[name] ], keys, gap));
    grow(name + ' with a replacer', gap, step * 9, before => JSON.stringify([ before, values[name] ], replacer, gap));
  }
  grow('fixed layout', gap, step, before => fixed(before, gap));
}

if (hash !== -813540849) throw new Error(`different texts: ${hash}`);
console.log('ok');
