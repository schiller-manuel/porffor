// where RegExp.prototype has its methods is remembered between calls, every way to change them has to be seen
const proto = RegExp.prototype;
const re = /b/;
const uses = [
  () => 'abc'.replace(re, 'x'),
  () => 'abc'.split(re).join(),
  () => 'abc'.match(re).index,
  () => 'abc'.search(re),
  () => re.test('abc')
];
const all = () => {
  let out = '';
  for (const use of uses) {
    let x;
    try { x = String(use()); } catch (e) { x = e.constructor.name; }
    out += x + ' ';
  }
  return out;
};
const same = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + got + ', want ' + want);
};

const normal = 'axc a,c 1 1 true ';
const changes = [
  (key, old) => { proto[key] = function (a, b) { return key === 'exec' ? null : 'own'; }; },
  (key, old) => { Object.defineProperty(proto, key, { configurable: true, get() { return key === 'exec' ? () => null : () => 'got'; } }); },
  (key, old) => { delete proto[key]; },
  (key, old) => { delete proto[key]; proto.other = old.value; },
  (key, old) => { proto[key] = undefined; },
  (key, old) => { delete proto[key]; Object.defineProperty(proto, key, old); }
];
const expected = {
  exec: [ 'abc abc TypeError -1 false ', 'abc abc TypeError -1 false ', normal, normal, normal, normal ],
  replace: [ 'own a,c 1 1 true ', 'got a,c 1 1 true ', 'abc a,c 1 1 true ', 'abc a,c 1 1 true ', 'abc a,c 1 1 true ', normal ],
  split: [ 'axc TypeError 1 1 true ', 'axc TypeError 1 1 true ', 'axc abc 1 1 true ', 'axc abc 1 1 true ', 'axc abc 1 1 true ', normal ],
  match: [ 'axc a,c undefined 1 true ', 'axc a,c undefined 1 true ', 'axc a,c TypeError 1 true ', 'axc a,c TypeError 1 true ', 'axc a,c TypeError 1 true ', normal ],
  search: [ 'axc a,c 1 own true ', 'axc a,c 1 got true ', 'axc a,c 1 TypeError true ', 'axc a,c 1 TypeError true ', 'axc a,c 1 TypeError true ', normal ]
};

same(all(), normal, 'before');
const keys = [ [ 'exec', 'exec' ], [ 'replace', Symbol.replace ], [ 'split', Symbol.split ], [ 'match', Symbol.match ], [ 'search', Symbol.search ] ];
for (let round = 0; round < 3; round++) {
  for (const [ name, key ] of keys) {
    const old = Object.getOwnPropertyDescriptor(proto, key);
    for (let i = 0; i < changes.length; i++) {
      all();
      changes[i](key, old);
      const got = all();
      delete proto.other;
      Object.defineProperty(proto, key, old);
      if (typeof GENERATE !== 'undefined') console.log(name, i, got);
        else same(got, expected[name][i], name + ' ' + i);
      same(all(), normal, name + ' ' + i + ' restored');
    }
  }
}
