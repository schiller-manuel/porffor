// indexes picked by comparing what is there, which is read again right after
const text = x => Object.is(x, -0) ? '-0' : String(x);
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`); };
const P = JSON.parse('{ "n": [ 5, 3, 8, 1, 9, 2, 7, 3 ], "d": [ 2.5, -0.0, 0, 1e300, -7.25, 0.1, 3, -0.0 ], "at": [ 4, 0, 3, 3, 7, 1, 2, 6 ] }');
const ints = () => { const a = []; for (let i = 0; i < 8; i++) a.push(P.n[i] | 0); return a; };
const doubles = () => { const a = []; for (let i = 0; i < 8; i++) a.push(+P.d[i]); return a; };

const signs = () => {
  const a = doubles();
  let m = 1, s = '';
  for (let i = 0; i < 8; i++) { if (a[i] >= a[m]) m = i; s += text(a[m]) + ' '; if (a[m] > 1e200) a[m] = -a[1]; }
  return s;
};
check('signs', signs(), '2.5 2.5 2.5 1e+300 0 0.1 3 3 ');
const sorted = () => {
  const a = ints(), b = doubles();
  for (let i = 0; i < 7; i++) {
    let m = i;
    for (let k = i + 1; k < 8; k++) if (a[k] < a[m]) m = k;
    const t = a[i]; a[i] = a[m]; a[m] = t;
  }
  for (let i = 0; i < 7; i++) {
    let m = i;
    for (let k = i + 1; k < 8; k++) if (b[k] < b[m]) m = k;
    if (m === i) continue;
    [ b[i], b[m] ] = [ b[m], b[i] ];
  }
  return a.join() + ' ' + b.map(text).join();
};
check('sorted', sorted(), '1,2,3,3,5,7,8,9 -7.25,-0,0,-0,0.1,2.5,3,1e+300');
const heap = rounds => {
  const a = [];
  let out = '';
  const push = x => {
    let i = a.length;
    a.push(x);
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (a[up].cost <= a[i].cost) break;
      const t = a[up]; a[up] = a[i]; a[i] = t;
      i = up;
    }
  };
  const pop = () => {
    const top = a[0], last = a.pop();
    if (!a.length) return top;
    a[0] = last;
    for (let i = 0; ;) {
      let m = i;
      const l = 2 * i + 1, r = l + 1;
      if (l < a.length && a[l].cost < a[m].cost) m = l;
      if (r < a.length && a[r].cost < a[m].cost) m = r;
      if (m === i) break;
      const t = a[m]; a[m] = a[i]; a[i] = t;
      if (a[m].cost === 8) a[i].cost++;
      i = m;
    }
    return top;
  };
  for (let i = 0; i < rounds; i++) push({ cost: P.n[i & 7] * (i & 3) + 1, name: i });
  while (a.length) { const x = pop(); out += x.cost + '.' + x.name + ' '; }
  return out;
};
check('heap', heap(20), '1.0 1.4 1.8 1.16 1.12 3.5 3.13 4.17 4.19 4.3 4.1 4.9 4.11 10.15 10.7 15.14 15.6 17.2 17.10 17.18 ');
const tree = () => {
  let root = null, n = 0, s = '';
  const add = key => {
    const x = { key, left: null, right: null, count: 1 };
    if (!root) { root = x; return; }
    let at = root;
    for (;;) {
      n++;
      if (key === at.key) { at.count++; return; }
      const next = key < at.key ? at.left : at.right;
      if (!next) { if (key < at.key) at.left = x; else at.right = x; return; }
      at = next;
    }
  };
  for (let i = 0; i < 40; i++) add(P.n[i & 7] * (i % 5) % 11);
  for (let at = root; at; at = at.key < 5 ? at.right : at.left) s += at.key + '.' + at.count + ' ';
  return s + n;
};
check('tree', tree(), '0.8 3.5 5.3 4.3 127');

// gaps, null and guesses that fail
const gaps = () => {
  const a = ints();
  a[11] = 0;
  let m = 0, s = '';
  for (let i = 0; i < 14; i++) { if (!(a[i] >= a[m])) m = i; s += a[m] + ' '; }
  return s;
};
check('gaps', gaps(), '5 3 3 1 1 1 1 1 undefined undefined undefined 0 undefined undefined ');
const missing = () => {
  const a = [ 5, 3, 8, 1, 9, 2, 7, P.n[7] | 0 ];
  a[11] = 4;
  let m = 0, s = 0;
  for (let i = 0; i < 24; i++) {
    s = s * 3 + (a[m] + 1) | 0;
    if (i % 5 === 1) m = i;
    if (a[m] === undefined) s++;
  }
  return s;
};
check('missing', missing(), 1);
const nulls = () => {
  const a = [];
  for (let i = 0; i < 8; i++) a.push(P.at[i] === 3 ? null : { cost: P.n[i] | 0, name: i });
  let m = 0, s = '';
  for (let i = 1; i < 9; i++) {
    if (a[i] && a[i].cost < a[m].cost) m = i;
    s += a[m].name;
    if (i === 5) a[m] = a[1];
  }
  a[m] = null;
  try { for (let i = 0; i < 8; i++) if (a[m].cost > i) m = i; } catch (e) { s += e.name; }
  return s;
};
check('nulls', nulls(), '11115111TypeError');
const midway = () => {
  const a = ints(), b = [];
  for (let i = 0; i < 9; i++) b.push(i < 7 ? i : i === 7 ? 2.5 : undefined);
  let m = 0, s = '';
  for (let i = 0; i < 9; i++) {
    if (a[i] < a[m]) m = i;
    const v = b[i] * 2;
    a[m] += i & 1;
    s += a[m] + (v + 1) + ' ';
    if (i === 6) a[m] = 1.5;
  }
  return s;
};
check('midway', midway(), '6 7 9 9 11 14 16 8.5 NaN ');
const jumps = () => {
  const a = ints(), b = doubles();
  let m = 0, k = 1, s = 0;
  rounds: for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 8; j++) {
      if (a[j] === i) continue rounds;
      if (a[j] > a[m]) m = j; else if (a[j] < a[k]) k = j;
      switch (j & 3) {
        case 0: s += a[m];
        case 1: s -= a[k]; break;
        case 2: if (a[m] > 30) break rounds; k = m;
        default: a[k]++;
      }
      if (b[m] > b[k]) { m = k; continue; }
      s = s * 3 + a[m] + (b[m] > 1) | 0;
    }
  }
  return [ s, m, k, a.join() ].join(' ');
};
check('jumps', jumps(), '1645629027 4 7 5,3,23,10,10,2,7,9');

// changed meanwhile, by another index, another name or code that is called
const others = () => {
  const a = ints();
  let m = 0, s = 0;
  for (let i = 0; i < 40; i++) {
    const k = i & 7, l = P.at[k] | 0;
    if (a[k] < a[m]) m = k;
    a[l] = i;
    s = s * 7 + a[m] | 0;
    if (a[m] > a[l]) m = l;
    s = s * 7 + a[m] | 0;
  }
  return s;
};
check('another index', others(), -1580285533);
const named = () => {
  const a = [], b = [], cell = (cost, name) => ({ cost, name });
  for (let i = 0; i < 8; i++) { const x = cell(P.n[i] | 0, i); a.push(x); b.push(i & 1 ? x : cell(i, i)); }
  let m = 0, s = 0;
  for (let i = 0; i < 24; i++) {
    const k = i & 7, x = b[k];
    if (a[k].cost < a[m].cost) m = k;
    x.cost = i;
    s = s * 3 + a[m].cost | 0;
    if (a[m] === x) x.cost--;
    s = s * 3 + a[m].cost | 0;
    if (i === 9) a[m] = b[2];
    if (i === 13) { b[2].cost = -3; b[1] = a[m]; }
  }
  return s + ' ' + m;
};
check('another name', named(), '-562310795 6');
const called = () => {
  const a = ints(), b = [];
  let m = 0, far = 0, s = 0;
  for (let i = 0; i < 8; i++) b.push({ cost: P.n[i] | 0 });
  const lower = i => { if (i % 3 === 0) a[far] -= 9; if (i % 4 === 1) b[far].cost -= 7; if (i % 5 === 2) far = i & 7; };
  for (let i = 0; i < 30; i++) {
    const k = i & 7;
    if (a[k] < a[m]) m = k;
    if (b[k].cost < b[far].cost) far = k;
    s = s * 3 + a[m] + b[far].cost | 0;
    lower(i);
    s = s * 3 + a[m] + b[far].cost | 0;
    a[m] = { valueOf() { a[far] = 40; return i; } } - 1;
    s = s * 3 + a[m] + a[far] | 0;
  }
  return s;
};
check('called', called(), -157306182);
let place = 0, cells = [];
const outside = () => {
  let s = 0;
  cells = ints();
  for (let i = 0; i < 24; i++) {
    const k = i & 7;
    if (cells[k] < cells[place]) place = k;
    cells[place]++;
    s = s * 3 + cells[place] | 0;
    if (i === 12) cells = ints();
    if (i === 15) moveOn();
    s = s * 3 + cells[place] | 0;
  }
  return s + ' ' + place;
};
const moveOn = () => { place = (place + 1) & 7; };
check('outside', outside(), '86757025 7');
const shared = () => {
  const a = new Int32Array(8), b = new Uint8Array(a.buffer), c = new Uint8ClampedArray(8), d = new Float32Array(8);
  for (let i = 0; i < 8; i++) { a[i] = P.n[i]; c[i] = P.n[i] * 40; d[i] = P.d[i]; }
  let m = 0, k = 0, l = 0, s = 0;
  for (let i = 0; i < 32; i++) {
    const at = i & 7;
    if (a[at] < a[m]) m = at;
    b[m * 4 + 1] = at;
    s = s * 3 + a[m] | 0;
    if (c[at] > c[k]) k = at;
    c[k] = c[k] * 3 - 400;
    s = s * 3 + c[k] | 0;
    if (d[at] < d[l]) l = at;
    d[l] = d[l] / 3 + 1;
    s = s * 3 + d[l] * 1000 | 0;
    a[m] = 2 ** 33 + i;
    s = s * 3 + a[m] | 0;
  }
  return s;
};
check('same bytes', shared(), -36329975);

// read last in a round and first in the next one. each with lists of its own
const lists = () => {
  let a = [ 5, 3, 8, 1, 9, 2, 7, P.n[7] | 0 ], b = [ 6, 4, 9, 2, 1, 3, 8, P.n[7] | 0 ], m = 0, s = 0;
  const first = () => a[0];
  for (let i = 0; i < 24; i++) {
    const k = i & 7;
    if (a[k] < a[m]) m = k;
    s = s * 3 + a[m] | 0;
    const t = a; a = b; b = t;
  }
  return s + first();
};
check('two lists', lists(), 1118841429);
const steps = () => {
  const a = [ 5, 3, 8, 1, 9, 2, 7, P.n[7] | 0 ], at = [ 5, 3, 8, 1, 9, 2, 7, P.n[7] | 0 ];
  let m = 0, s = 0;
  for (let i = 0; i < 24; i++) {
    const j = i & 7, k = at[j];
    at[j] = i * 3;
    if (a[m + k & 7] < a[m]) m = m + k & 7;
    s = s * 3 + a[m + k & 7] | 0;
  }
  return s;
};
check('steps', steps(), -249865405);
const before = () => {
  const a = [ 5, 3, 8, 1, 9, 2, 7, P.n[7] | 0 ], at = [ 5, 3, 8, 1, 9, 2, 7, P.n[7] | 0 ];
  let m = 0, s = 0;
  for (let i = 0; i < 24; i++) {
    const j = i & 7, k = at[3];
    at[3] = i * 3;
    if (a[j + at[3] & 7] < a[m + at[3] & 7]) m = j;
    s = s * 3 + a[m + k & 7] | 0;
  }
  return s;
};
check('an index from before', before(), 1447454335);
const sides = () => {
  const a = [ 5, 3, 8, 1, 9, 2, 7, P.n[7] | 0 ];
  let m = 1, s = 0;
  for (let i = 0; i < 24; i++) {
    s = s * 3 + a[m + 1 & 7] | 0;
    if (a[i & 7] < a[m]) m = i & 7;
    s = s * 3 + a[m + 1 & 7] | 0;
    s = s * 3 + a[m - 1 & 7] | 0;
  }
  return s;
};
check('both sides', sides(), 1400568382);
const converted = () => {
  const a = [ 5, 3, 8, 1, 9, 2, 7, P.n[7] | 0 ], bytes = new Uint8Array(8);
  let m = 0, s = 0, at = 0;
  const late = { valueOf() { a[at] += 5; return 3; } };
  for (let i = 0; i < 24; i++) {
    const k = i & 7;
    if (a[k] < a[m]) m = k;
    s = s * 3 + a[m] | 0;
    at = m;
    bytes[k] = late;
  }
  return s;
};
check('converted', converted(), -416623399);
const setters = () => {
  const a = [ 5, 3, 8, 1, 9, 2, 7, P.n[7] | 0 ], late = { set at(i) { a[i] += 5; } };
  let m = 0, s = 0;
  for (let i = 0; i < 24; i++) {
    const k = i & 7;
    if (a[k] < a[m]) m = k;
    s = s * 3 + a[m] | 0;
    late.at = m;
  }
  return s;
};
check('setters', setters(), -416623399);
const tried = () => {
  const a = [ 5, 3, 8, 1, 9, 2, 7, P.n[7] | 0 ];
  let m = 0, s = 0;
  for (let i = 0; i < 24; i++) {
    const k = i & 7;
    if (a[k] < a[m]) m = k;
    s = s * 3 + a[m] | 0;
    try { a[m] = i; if (k !== 4) throw i; s++; } catch (e) { s += e; }
  }
  return s;
};
check('tried', tried(), -1467512537);
const frozen = () => {
  const a = [];
  for (let i = 0; i < 8; i++) a.push({ cost: P.n[i] | 0 });
  Object.freeze(a[3]);
  let m = 0, s = 0;
  for (let i = 0; i < 24; i++) {
    const k = i & 7;
    if (a[k].cost < a[m].cost) m = k;
    s = s * 3 + a[m].cost | 0;
    a[m].cost = i;
  }
  return s;
};
check('frozen', frozen(), 1075119491);
const rounded = () => {
  const a = new Float32Array([ .1, .2, .3, .4, .5, .6, .7, P.n[7] | 0 ]);
  let m = 0, s = 0;
  for (let i = 0; i < 24; i++) {
    const k = i & 7;
    s = s / 2 + a[m];
    if (a[k] > a[m]) m = k;
    a[m] = k * .1;
  }
  return s;
};
check('rounded', rounded(), 1.0125489147971658);
const unused = () => {
  const a = [ 5, 3, 8, 1, 9, 2, 7, P.n[7] | 0 ];
  let m = 0, s = 0;
  for (let i = 0; i < 24; i++) {
    const k = i & 7;
    if (a[k] < a[m]) m = k;
    s = s * 3 + m | 0;
    a[m];
  }
  return s;
};
check('not needed', unused(), 1697367767);
