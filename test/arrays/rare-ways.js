// variables that keep their value on a way that can't be part of a loop's fast copy: the copy leaves them behind as they are
const show = x => {
  if (Object.is(x, -0)) return '-0';
  if (typeof x === 'string') return `'${x}'`;
  if (x === null || typeof x !== 'object') return String(x);
  let out = '';
  for (let i = 0; i < x.length; i++) out += (i > 0 ? ' ' : '') + (i in x ? show(x[i]) : '_');
  return `[${out}]`;
};
const digest = text => {
  let h = 7;
  for (let i = 0; i < text.length; i++) h = Math.imul(h, 31) + text.charCodeAt(i) | 0;
  return h;
};

const N = 40;
let log = [];
const note = x => {
  log.push(show(x));
  return x;
};

const rares = {
  never: () => 0, first: i => i === 0, second: i => i === 1, once: i => i === 17, some: i => i % 7 === 3, often: i => i % 3 === 2, always: () => 1
};
const numbers = i => (i * 29 + 5) % 19;
const lists = {
  plain: () => Array.from({ length: N }, (_, i) => numbers(i)),
  bytes: () => new Uint8Array(N).map((_, i) => numbers(i)),
  doubles: () => new Float64Array(N).map((_, i) => numbers(i) / 4 - 1),
  mixed: () => Array.from({ length: N }, (_, i) => i === 22 ? '5' : i === 30 ? undefined : numbers(i))
};

const loops = {
  // only used in the loop: nothing behind it asks for them
  withoutValue: (a, rare) => {
    let s = 0, t;
    for (let i = 0; i < N; i++) {
      if (!rare[i]) t = a[i];
        else note(i);
      s += t;
    }
    return s;
  },
  withValue: (a, rare) => {
    let s = 0, t = 3;
    for (let i = 0; i < N; i++) {
      if (rare[i]) note(i);
        else t = a[i];
      s = s * 2 + t;
      if (s > 1e6) s -= 1e6;
    }
    return s;
  },
  readFirst: (a, rare) => {
    let s = 0, t;
    for (let i = 0; i < N; i++) {
      if (i > 0) s += t;
      if (rare[i]) note(i);
        else t = a[i] + 1;
    }
    return s;
  },
  readThere: (a, rare) => {
    let s = 0, t;
    for (let i = 0; i < N; i++) {
      if (!rare[i]) t = a[i];
        else {
          note(t);
          s += t * 2;
        }
    }
    return s;
  },
  returned: (a, rare) => {
    let s = 0, t;
    for (let i = 0; i < N; i++) {
      if (rare[i] && note(i) > 4) return `${s} ${t}`;
      t = a[i];
      s += t;
    }
    return s;
  },
  behindTwo: (a, rare) => {
    let s = 0, t, u = 1;
    for (let i = 0; i < N; i++) {
      if (a[i] > 9) {
        t = a[i];
        u = i;
      } else if (rare[i]) note(u);
        else t = 1;
      s += t * u;
    }
    return s;
  },
  oneOfTwo: (a, rare) => {
    let s = 0, t, u;
    for (let i = 0; i < N; i++) {
      t = a[i];
      if (rare[i]) note(t);
        else u = t + 1;
      s += t - u;
    }
    return s;
  },
  previous: (a, rare) => {
    let s = 0, last = 0, now = 0;
    for (let i = 0; i < N; i++) {
      if (rare[i]) {
        note(now);
        continue;
      }
      last = now;
      now = a[i];
      s += now * 3 - last;
    }
    return s;
  },
  inUpdate: (a, rare) => {
    let s = 0, t;
    for (let i = 0; i < N; i++, s += t) {
      if (rare[i]) {
        note(i);
        continue;
      }
      t = a[i];
    }
    return s;
  },
  inTest: (a, rare) => {
    let i = 0, n = 0, t;
    do {
      n++;
      if (rare[i]) {
        note(i);
        continue;
      }
      t = a[i];
    } while (++i < N && t !== 7);
    return `${n} ${i}`;
  },
  signs: (a, rare) => {
    let s = 0, t = 1;
    for (let i = 0; i < N; i++) {
      if (rare[i]) note(t);
        else t = -a[i] * 0;
      s += t;
      if (1 / t < 0) s++;
    }
    return s;
  },
  // in loops in loops
  inNest: (a, rare) => {
    let s = 0, t;
    for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) {
      if (!rare[y * 8 + x]) t = a[y * 8 + x];
        else note(x);
      s += t;
    }
    return s;
  },
  madeInOuter: (a, rare) => {
    let s = 0;
    for (let y = 0; y < 5; y++) {
      let t;
      for (let x = 0; x < 8; x++) {
        if (!rare[y * 8 + x]) t = a[y * 8 + x];
          else note(t);
        s += t;
      }
    }
    return s;
  },
  madeInOuterWithValue: (a, rare) => {
    let s = 0;
    for (let y = 0; y < 5; y++) {
      let t = y;
      for (let x = 0; x < 8; x++) {
        if (!rare[y * 8 + x]) t += a[y * 8 + x];
          else note(x);
        s = s + t & 0xffff;
      }
    }
    return s;
  },
  behindInner: (a, rare) => {
    let s = 0, t;
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 8; x++) {
        if (rare[y * 8 + x]) {
          note(x);
          break;
        }
        t = a[y * 8 + x];
      }
      s = s * 3 + t;
    }
    return s;
  },
  outward: (a, rare) => {
    let s = 0, t, u = 0;
    outer: for (let y = 0; y < 5; y++, s += u) {
      for (let x = 0; x < 8; x++) {
        if (rare[y * 8 + x]) {
          note(t);
          continue outer;
        }
        t = a[y * 8 + x];
        u += t;
      }
      s = s * 2 + t;
    }
    return s;
  },
  innerSets: (a, rare) => {
    let s = 0, t;
    for (let y = 0; y < 5; y++) {
      if (rare[y]) note(y);
        else for (let x = 0; x < 8; x++) t = a[y * 8 + x];
      s = s * 2 + t;
    }
    return s;
  },
  // no iteration gets past the branch in the copy
  neverPast: (a, rare) => {
    let x = 0, y = 1;
    for (let i = 0; i < N; i++) {
      if (rare[i]) note(i);
        else note(-i);
      x = a[i] + y;
      y -= a[i];
      x ^= 1;
    }
    return x * 100 + y;
  },
  neverPastInner: (a, rare) => {
    let x = 0, y = 1, s = 0;
    for (let i = 0; i < N; i++) {
      s += a[i];
      if (a[i] > 7) {
        if (rare[i]) note(i);
          else note(-i);
        x = a[i] + y;
        y -= a[i];
        x ^= 1;
      }
    }
    return x * 100 + y + s;
  }
};

const want = {
  withoutValue: -2027600515, withValue: 17798158, readFirst: 675472447, readThere: -385633588, returned: 1104749688, behindTwo: -1161301785,
  oneOfTwo: 170576627, previous: 363486383, inUpdate: -2027600515, inTest: 2146274641, signs: 2080686243, inNest: -1236462033,
  madeInOuter: 1715303157, madeInOuterWithValue: 1218755791, behindInner: 1369068190, outward: -1082671534, innerSets: 1461163047,
  neverPast: 447381292, neverPastInner: -1167188811
};
const results = {};
let failed = '';
for (const name in loops) {
  let all = '';
  for (const list in lists) for (const when in rares) {
    log = [];
    const got = show(loops[name](lists[list](), Array.from({ length: N }, (_, i) => Number(rares[when](i)))));
    all += `${list} ${when}: ${got} ${log.join()}\n`;
  }
  results[name] = digest(all);
  // with the name of a loop: everything it gave
  if (typeof process === 'object' && process.argv[2] === name) console.log(all);
  if (results[name] !== want[name]) failed += ` ${name}`;
}
if (failed) throw new Error(`other results:${failed}`);
