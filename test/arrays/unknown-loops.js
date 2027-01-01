// loops over what JSON.parse gives run a copy that expects everything to be plain. here one thing isn't: a hole, a text, a
// getter, a proxy, a zero, a list that changes meanwhile. each loop has to go on from there as if nothing had been expected
const data = () => JSON.parse(`{"rows":[[1,2,3,4],[5,6,7,8],[9,10,11,12]],"other":[[1,0,2,1],[3,1,0,2],[2,2,1,3],[1,4,1,0]],"list":[3,1,4,1.5,5,9,2,6],"to":[0,1,2,3,4,5,6,7],
  "things":[{"x":1,"y":2,"m":3,"list":[1,2]},{"x":4,"y":5,"m":6,"list":[3]},{"x":7,"y":8,"m":9,"list":[]}],"texts":["a","bc","a","def"],"at":[2,0,1]}`);
const show = (v, depth = 0) => {
  if (typeof v === 'number') return Object.is(v, -0) ? '-0' : String(Number.isInteger(v) ? v : +v.toPrecision(12));
  if (typeof v === 'bigint') return v + 'n';
  if (v === null || typeof v !== 'object') return typeof v === 'function' ? 'function' : String(v);
  if (depth > 4) return '…';
  if (Array.isArray(v)) { let s = ''; for (let i = 0; i < v.length; i++) s += (i ? ' ' : '') + (i in v ? show(v[i], depth + 1) : '_'); return `[${s}]`; }
  return `{${Object.keys(v).map(k => k + ':' + show(v[k], depth + 1)).join(' ')}}`;
};
let trace = '';

const loops = {
  multiply({ rows: a, other: b }) {
    const out = [];
    for (let i = 0; i < a.length; i++) {
      const row = [];
      for (let j = 0; j < b[0].length; j++) {
        let s = 0;
        for (let k = 0; k < b.length; k++) s += a[i][k] * b[k][j];
        row.push(s);
      }
      out.push(row);
    }
    return out;
  },
  // what was read is still needed after the loop
  ends({ list }) {
    let least = list[0], most = list[0], last, before = null, n = 0;
    for (let i = 1; i < list.length; i++) {
      before = last;
      last = list[i];
      if (last < least) least = last;
      if (last > most) most = last;
      n += last * 2;
    }
    return [ least, most, last, before, n ];
  },
  columns({ rows }) {
    const out = [];
    for (let c = 0; c < rows[0].length; c++) {
      let s = 0, high = -Infinity, low = Infinity;
      for (let r = 0; r < rows.length; r++) { const v = rows[r][c]; s += v; high = Math.max(high, v); low = Math.min(low, v, 100); }
      out.push(s / rows.length, high, low);
    }
    return out;
  },
  pull({ things }) {
    for (let i = 0; i < things.length; i++) {
      const a = things[i];
      for (let j = i + 1; j < things.length; j++) {
        const b = things[j], d = a.x - b.x, e = a.y - b.y, far = Math.sqrt(d * d + e * e);
        a.x -= d * b.m / far; a.y -= e * b.m;
        b.x += d * a.m / far; b.y += e * a.m;
      }
    }
    return things.length;
  },
  fill({ list, to, at }) {
    for (let i = 0; i < at.length; i++) {
      const w = at[i], v = list[i];
      for (let c = to.length - 1; c >= w; c--) { const other = to[c - w] + v; if (other > to[c]) to[c] = other; }
    }
    return to[to.length - 1];
  },
  order({ list }) {
    let moves = 0;
    for (let i = 1; i < list.length; i++) {
      const v = list[i];
      let j = i - 1;
      while (j >= 0 && list[j] > v) { list[j + 1] = list[j]; j--; moves++; }
      list[j + 1] = v;
    }
    return moves;
  },
  // anything, also over itself
  move({ rows, texts, at }) {
    let n = 0;
    for (let r = 0; r < rows.length; r++) for (let i = 0; i < at.length; i++) { const was = rows[r]; was[i] = texts[at[i]]; texts[at[i]] = was[i + 1]; n++; }
    return n;
  },
  // both lists can be the same one
  twice({ rows }) {
    let s = 0;
    for (let i = 0; i < 2; i++) { const a = rows[i], b = rows[i + 1]; for (let j = 0; j < 3; j++) { const v = a[j]; b[j + 1] = v + 1; s += a[j] - v; b[j] = s; s += a[j + 1]; } }
    return s;
  },
  each({ rows, things }) {
    let s = 0, n = 0;
    for (const row of rows) {
      for (const v of row) { if (v % 2 === 0) continue; if (v > 9) break; s += v; }
      for (const { x, list } of things) for (const v of list) { s += v * x; n++; }
    }
    return [ s, n ];
  },
  find({ things, texts }) {
    let n = 0;
    for (const thing of things) for (const v of thing.list) { n += v; if (v === 3) return [ thing.y, v, n ]; }
    for (const t of texts) n += t.length;
    return n;
  },
  // the loop in the middle never has a second round
  first({ rows, list }) {
    let s = 0;
    for (let i = 0; i < 4; i++) {
      for (const v of list) { s += v; if (s > 1e6) return 'much'; break; }
      for (const row of rows) { s += row[i]; if (i > 2) return [ s, row ]; }
    }
    return s;
  },
  bits({ list, at }) {
    let h = 7;
    for (let i = 0; i < list.length; i++) { h = (h << 5) - h + list[i] | 0; h ^= ~list[i] >>> at[i % 3]; h = -h % 1e6; }
    return h;
  },
  // whoever asks for the type expects others too
  asks({ list, rows, texts }) {
    let s = 0, n = 0, last;
    for (let i = 0; i < list.length; i++) if (typeof list[i] === 'number') s += list[i]; else n++;
    for (const row of rows) for (let i = 0; i < row.length; i++) { const v = row[i]; if (typeof v !== 'number') { n += 16; continue; } s += v * row[0]; last = v; }
    for (let i = 0; i < texts.length; i++) { const v = texts[i]; n += typeof v === 'string' ? v.length : typeof v === 'number' ? v : 100; }
    return [ s, n, last ];
  },
  lengths({ rows, things }) {
    let n = 0;
    for (let i = 0; i < rows.length; i++) { n += rows[i].length; for (let j = 0; j < things.length; j++) n += things[j].list.length * rows[i].length; }
    return n;
  },
  // nobody uses what the loops give
  passes({ list, rows, at }) {
    let n = 0;
    for (const x of list) n++;
    for (const row of rows) for (const x of at) n += row.length;
    return n;
  },
  counts({ things, at }) {
    for (let k = 0; k < 3; k++) for (let i = 0; i < at.length; i++) { const t = things[at[i]]; t.m++; t.x += t.m; t.y = t.x - t.y; }
    return things[0].m;
  },
  // several entries at once, some aren't there
  around({ rows, other }) {
    const out = [];
    for (let y = 0; y < 3; y++) {
      const up = other[y], row = rows[y], down = other[y + 1];
      for (let x = 0; x < 4; x++) {
        const n = up[x] + down[x] * 3 - row[x];
        out.push(n, x > 0 && x < 3 ? up[x - 1] + up[x] + up[x + 1] + row[x - 1] * 2 + row[x + 1] + down[x - 1] + down[x] + down[x + 1] : row[x + 1] + 1);
        row[x] = n === 2 ? 0 : n;
      }
    }
    return out;
  },
  // known places, read and written in turns
  turns({ rows, list }) {
    let s = 0;
    for (let i = 0; i < 6; i++) {
      const a = rows[i % 3], b = rows[(i + 1) % 3], p = a[0], q = a[1];
      b[0] = p * 2;
      b[1] = q - a[0];
      s += a[2] * b[2] + b[1];
      b[2] = a[3];
      a[3] = list[0];
      list[1] = a[3] === b[2] ? s : b[0];
      a[1] = b[2] - a[1] * b[0];
    }
    return s;
  },
  // zeros of the program next to numbers from outside
  means({ rows, at }) {
    const sums = rows.map(row => row.map(() => 0)), count = rows.map(() => 0);
    for (let k = 0; k < 2; k++) rows.forEach((row, i) => {
      const c = at[i];
      count[c]++;
      for (let j = 0; j < row.length; j++) sums[c][j] += row[j];
    });
    return sums.map((row, c) => row.map(v => v / count[c]));
  }
};

const entry = f => [ d => f(d.rows[1], 2, d), d => f(d.list, 3, d), d => f(d.other[2], 1, d), d => f(d.to, 4, d), d => f(d.at, 1, d) ];
const field = f => [ d => f(d.things[1], 'x', d), d => f(d.things[2], 'm', d), d => f(d.things[0], 'y', d) ];
const both = f => [ ...entry(f), ...field(f) ];
const put = v => both((o, k) => { o[k] = v; });
const lists = f => [ d => { d.rows[1] = f(d.rows[1], d); }, d => { d.list = f(d.list, d); }, d => { d.other[1] = f(d.other[1], d); }, d => { d.rows = f(d.rows, d); }, d => { d.things[1].list = f(d.things[1].list, d); }, d => { d.things = f(d.things, d); } ];
const cases = {
  'a text': put('7'), 'another text': put('abc'), 'no text': put(''), undefined: put(undefined), null: put(null), true: put(true), '-0': put(-0), 0: put(0), NaN: put(NaN), 'the least number': put(5e-324),
  'a small number': put(-1e-200), Infinity: put(Infinity), 'a bigint': put(3n), 'an object': put({}), 'a list': put([ 2 ]),
  'a valueOf': both((o, k) => { o[k] = { valueOf() { trace += 'v'; return 2; } }; }),
  'a valueOf that changes the list': both((o, k, d) => { o[k] = { valueOf() { trace += 'c'; d.list[4] = 50; d.rows[1][3] = 'x'; d.things[2].m = 0.5; d.to.length = 6; return 1; } }; }),
  'a hole': both((o, k) => { delete o[k]; }),
  'a getter': both((o, k) => { Object.defineProperty(o, k, { get() { trace += 'g'; return 4; }, set(v) { trace += 's' + show(v) + ' '; }, configurable: true, enumerable: true }); }),
  'a getter without a setter': both((o, k) => { Object.defineProperty(o, k, { get() { return 4; }, configurable: true, enumerable: true }); }),
  'not writable': both((o, k) => { Object.defineProperty(o, k, { writable: false }); }),
  frozen: both(o => { Object.freeze(o); }), sealed: both(o => { Object.seal(o); }),
  shorter: lists(l => { l.length = 1; return l; }), popped: lists(l => { l.pop(); return l; }), longer: lists(l => { l.length += 2; return l; }), empty: lists(() => []), none: lists(() => null), number: lists(() => 5),
  'a text as a list': lists(() => '123'), 'bytes as a list': lists(l => Array.isArray(l[0]) || typeof l[0] === 'object' ? l : Uint8Array.from(l)), 'numbers as a list': lists(l => typeof l[0] === 'object' ? l : new Float64Array(l)),
  'a proxy': lists(l => new Proxy(l, { get(o, k, r) { trace += typeof k === 'symbol' ? '@' : k[0]; return Reflect.get(o, k, r); } })),
  'a list with a prototype of its own': lists(l => Object.setPrototypeOf(l, { __proto__: Array.prototype, get 2() { trace += 'p'; return 8; } })),
  'an iterator of its own': lists(l => { l[Symbol.iterator] = function* () { trace += 'i'; yield this[0]; }; return l; }),
  'an object as a list': lists(l => ({ ...l, length: 3 })),
  'the same list twice': [ d => { d.rows[1] = d.rows[0]; }, d => { d.rows[2] = d.rows[1]; }, d => { d.to = d.list; }, d => { d.at = d.list; }, d => { d.other = d.rows; }, d => { d.rows[2] = d.rows; } ],
  'the same thing twice': [ d => { d.things[1] = d.things[0]; }, d => { d.things[2] = d.things[1]; } ],
  'another shape': [ d => { d.things[1] = { m: 1, y: 2, list: [ 1 ], x: 3 }; }, d => { d.things[2] = Object.create(d.things[0]); }, d => { d.things[0].z = 1; }, d => { d.things[1] = Object.assign(new class Thing { m = 2; }, { x: 1, y: 2, list: [ 4, 3 ] }); } ],
  'a proxy as a thing': [ d => { d.things[1] = new Proxy(d.things[1], { set(o, k, v) { trace += '=' + k; o[k] = v; return true; } }); } ],
  'a function as a thing': [ d => { d.things[1] = Object.assign(() => 1, d.things[1]); } ], 'nothing as a thing': [ d => { d.things[1] = null; }, d => { d.things[2] = undefined; }, d => { d.things[0] = 'text'; } ]
};
const run = (name, d) => { trace = ''; let r; try { r = show(loops[name](d)); } catch (e) { r = e.constructor.name; } return `${r} ${trace} ${show(d)}`; };
const short = s => { let h = 0; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) + i | 0; return (h >>> 0).toString(36); };
for (const name of Object.keys(loops)) { const d = data(); console.log(name, show(loops[name](d)), short(show(d)), run(name, data()) === run(name, data())); }
for (const what of Object.keys(cases)) for (const change of cases[what]) {
  const out = [];
  for (const name of Object.keys(loops)) {
    const d = data();
    change(d);
    const s = run(name, d);
    out.push(s.length > 60 ? s.slice(0, s.indexOf(' ')).slice(0, 20) + '~' + short(s) : s, run(name, data()) === run(name, data()));
  }
  console.log(what, out.join(' ').replaceAll(' true', ''));
}
// at last for all lists
Object.defineProperty(Array.prototype, 2, { value: 3, writable: true, configurable: true });
const out = [];
for (const change of cases['a hole']) for (const name of Object.keys(loops)) { const d = data(); change(d); out.push(name + ' ' + short(run(name, d))); }
delete Array.prototype[2];
console.log(out.join('\n'));
