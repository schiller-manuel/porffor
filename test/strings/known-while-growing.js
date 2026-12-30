// a text that grows and is known to be one of some constants on a way: what is added later isn't written into the constant
const same = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${got} instead of ${want}`); };
const constants = [ 'the qui', 'the quick brown', 'ab', 'abc' ];
const unchanged = what => same(constants.map(x => x.length + x).join(), '7the qui,15the quick brown,2ab,3abc', what);

const choose = z => {
  let r = '', x = '';
  for (let j = 0; j < z.length; j++) {
    x += z[j];
    switch (x) {
      case 'the quick brown': if (x === 'the quick brown f') r += '-';
      case 'the qui': if (x === 'the quick brown fox') return r; break;
    }
    r += x === 'the quick brown' || x === 'the qui' ? 1 : 0;
  }
  return r + x;
};
const test = z => {
  let x = '', n = 0;
  for (const c of z) {
    x += c;
    if (x === 'ab' || x === 'abc') { if (x === 'abcd') return -1; n += x.length; }
    n += x === 'abc' ? 10 : 0;
  }
  return n + x;
};
const caught = z => {
  let x = '', n = 0;
  for (const c of z) {
    try {
      x += c;
      if (x === 'ab' || x === 'abc') { if (x === 'abcd') return -1; throw x; }
    } catch (e) { n += e.length + x.length; }
    n += x === 'abc' ? 100 : 0;
  }
  return n + x;
};
const last = (z, more) => {
  let x = '';
  for (const c of z) x += c;
  if (x === 'ab' || x === 'abc') { if (x === 'abcd') return -1; }
  for (let i = 0; i < more; i++) x += i;
  return x;
};

for (const z of JSON.parse('["the quick brown fox jumps","the quick","the quick brown fox"]')) {
  same(choose(z), [ ...z ].map((c, i) => i === 6 || i === 14 ? 1 : 0).join('') + z, 'switch');
  unchanged('after switch');
}
for (const z of JSON.parse('["abcdefghijklmnop","abcabc"]')) {
  same(test(z), 15 + z, 'if');
  unchanged('after if');
  same(caught(z), 110 + z, 'try');
  unchanged('after try');
}
for (const z of JSON.parse('["abc","ab","abcd"]')) {
  same(last(z, 3), z + '012', 'after the loop');
  unchanged('after the loop');
}
console.log('ok');
