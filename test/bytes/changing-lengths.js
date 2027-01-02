// typed arrays that ask their buffer how long they are, in the same functions as those that know it
const data = JSON.parse('{"sizes":[8,3,0,16,5],"list":[3,1,4,1,5,2,6,0],"texts":["a","b"],"most":16}');
let failed = false;
const check = (name, got, want) => {
  if (Object.is(got, want)) return;
  failed = true;
  console.log(name, 'got', got, 'want', want);
};

let calls = 0;
const called = () => { calls++; };

const get = (u, i) => u[i];
const put = (u, i, x) => { u[i] = x; };
const swap = (u, i, j) => { const t = u[i]; u[i] = u[j]; u[j] = t; };
const sum = (u, n) => {
  let s = 0;
  for (let i = 0; i < n; i++) s += u[i];
  return s;
};
const all = u => {
  let s = 0;
  for (let i = 0; i < u.length; i++) s += u[i] * i;
  return s;
};
const each = u => {
  let s = 1;
  for (const x of u) s = (s * 3 + x) | 0;
  return s;
};
const fill = (u, n) => {
  for (let i = 0; i < n; i++) u[i] = i * 3 + 1;
  return u[n - 1];
};
const reverse = u => {
  for (let i = 0, j = u.length - 1; i < j; i++, j--) swap(u, i, j);
  return u[0];
};
const sort = (u, n) => {
  for (let i = 1; i < n; i++) {
    const x = u[i];
    let k = i - 1;
    while (k >= 0 && u[k] > x) { u[k + 1] = u[k]; k--; }
    u[k + 1] = x;
  }
  return u[n >> 1];
};
// one tells where to go in the other
const walk = (u, own, n) => {
  let at = 0, seen = 0;
  for (let i = 0; i < n; i++) {
    own[at & 7] = i;
    const x = u[at];
    if (x === undefined) { seen += 100; at = 0; continue; }
    seen += own[x & 7];
    at = (at + x) % 9;
  }
  return seen;
};
// what was done before isn't done again
const count = (u, own, n) => {
  let s = 0;
  for (let i = 0; i < n; i++) {
    own[i & 3]++;
    u[i] = own[i & 3];
    own[4]++;
    s += u[i] | 0;
    called();
    u[i] = own[4];
  }
  return s;
};
// what only texts need isn't there while they are numbers
const late = (u, own, list, n) => {
  let last = 'none';
  for (let i = 0; i < n; i++) {
    const x = list[i], y = x + 1;
    own[i & 7] = x * 2;
    called();
    const more = own[i & 7] * 3 + i;
    called();
    u[i] = y;
    if (typeof y === 'string') last = more + y;
  }
  return last;
};
// with calls that can change the length
const during = (u, n, at, then) => {
  let s = 0;
  for (let i = 0; i < n; i++) {
    if (i === at) then();
    const x = u[i];
    s = s * 2 + (x === undefined ? 1 : x & 1);
    u[i] = i;
  }
  return s + ' ' + u.length;
};

const look = u => [ get(u, 0), get(u, 2), get(u, 7), get(u, -1), get(u, 1.5), sum(u, u.length), sum(u, 6), all(u), each(u) ].join();
const steps = {
  look,
  put: u => { put(u, 0, 5); put(u, 2, 300); put(u, 7, 2.5); put(u, 40, 1); put(u, -1, 1); return look(u); },
  fill: u => fill(u, 6) + ' ' + look(u),
  swap: u => { swap(u, 0, 2); swap(u, 1, 6); return look(u); },
  reverse: u => reverse(u) + ' ' + look(u),
  sort: u => sort(u, u.length) + ' ' + look(u),
  walk: u => { const own = new Uint8Array(8); return walk(u, own, 20) + ' ' + own.join() + ' ' + walk(own, u, 20) + ' ' + look(u); },
  count: u => { const own = new Uint8Array(8); return [ count(u, own, 6), own, look(u) ].join(); },
  late: u => { const own = new Uint8Array(8); return [ late(u, own, data.list, 6), own, look(u) ].join(); }
};

const kinds = [ Uint8Array, Int8Array, Uint8ClampedArray, Uint16Array, Int32Array, Float32Array, Float64Array ];
const done = (f, u) => {
  calls = 0;
  return f(u) + ' calls ' + calls;
};
for (const Kind of kinds) {
  const size = Kind.BYTES_PER_ELEMENT, b = new ArrayBuffer(4 * size, { maxByteLength: data.most * size });
  const whole = new Kind(b), behind = new Kind(b, size), part = new Kind(b, size, 3);
  for (const n of data.sizes) {
    b.resize(n * size);
    check(`${Kind.name} ${n} length`, whole.length, n);
    check(`${Kind.name} ${n} length behind`, behind.length, Math.max(n - 1, 0));
    check(`${Kind.name} ${n} length of a part`, part.length, n < 4 ? 0 : 3);
    for (const [ name, u ] of Object.entries({ whole, behind, part })) {
      if (n < (name === 'part' ? 4 : name === 'behind' ? 1 : 0)) {
        put(u, 0, 1);
        swap(u, 0, 1);
        check(`${Kind.name} ${n} ${name}`, [ fill(u, 4), get(u, 0), get(u, 1), sum(u, 3), all(u) ].join(), ',,,NaN,0');
        continue;
      }
      for (const x in steps) {
        const fixed = new Kind(u), want = done(steps[x], fixed);
        check(`${Kind.name} ${n} ${name} ${x}`, done(steps[x], u), want);
        check(`${Kind.name} ${n} ${name} ${x} elements`, u.join(), fixed.join());
      }
    }
  }
}

const b = new ArrayBuffer(8, { maxByteLength: 16 }), u = new Uint8Array(b), own = new Uint8Array(8);
fill(u, 8);
check('elements', look(u), '1,7,22,,,92,51,448,14749');
check('texts', late(u, own, [ ...data.list.slice(0, 3), ...data.texts ], 5), '4b1');
check('shorter', during(u, 8, 3, () => b.resize(5)), '39 5');
check('longer', during(u, 8, 3, () => b.resize(9)), '80 9');
check('gone', during(u, 8, 0, () => b.resize(0)), '255 0');
check('back', during(u, 4, 2, () => b.resize(8)), '12 8');
check('cleared', u.join(), '0,0,2,3,0,0,0,0');

const { transferToImmutable } = ArrayBuffer.prototype;
if (transferToImmutable) {
  const kept = new Uint8Array(transferToImmutable.call(new Uint8Array([ 4, 3, 2, 1 ]).buffer));
  check('immutable', [ kept.length, sum(kept, 4), all(kept), each(kept) ].join(), '4,10,10,223');
  put(kept, 0, 9);
  swap(kept, 1, 2);
  fill(kept, 4);
  sort(kept, 4);
  check('still the same', kept.join(), '4,3,2,1');
}
if (failed) throw new Error('failed');
