// loops that come after a yield or an await, or late in a long top level, read the lists of before
const P = JSON.parse('{"n":4}');
const N = P.n | 0;
let wrong = 0;
const check = (name, got, want) => {
  if (got === want) return;
  wrong++;
  console.log(name, 'gives', got, 'not', want);
};

const list = (n, k) => {
  if (n < 0) return null;
  const r = [];
  for (let i = 0; i < n; i++) r.push(k * (i + 1));
  return r;
};
const bytes = (n, k) => {
  if (n < 0) return null;
  const r = new Uint8Array(n);
  for (let i = 0; i < n; i++) r[i] = k * (i + 1);
  return r;
};
// two that take turns: one that lost something finds what the other left
const turns = (...l) => {
  const out = l.map(() => '');
  for (let left = l.length; left;) {
    for (let k = 0; k < l.length; k++) {
      if (!l[k]) continue;
      const r = l[k].next();
      out[k] += r.done ? `= ${r.value}` : `${r.value} `;
      if (!r.done) continue;
      l[k] = null;
      left--;
    }
  }
  return out.join(' / ');
};

// a variable that changes meanwhile
{
  let v = list(N, 1);
  const set = x => { v = x; };
  function* rounds() {
    const a = v;
    set(list(N + 1, 10));
    let s = 0;
    for (let i = 0; i < a.length; i++) {
      yield i;
      for (let k = 0; k < N + 1; k++) s += a[k] ?? 0.5;
    }
    return s;
  }
  check('list of a variable', turns(rounds(), rounds()), '0 1 2 3 = 42 / 0 1 2 3 4 = 750');
}
{
  let v = bytes(N, 1);
  const set = x => { v = x; };
  function* rounds() {
    const a = v;
    set(bytes(N + 1, 10));
    let s = 0;
    for (let i = 0; i < a.length; i++) {
      yield i;
      for (let k = 0; k < N + 1; k++) s += a[k] ?? 0.5;
    }
    return s;
  }
  check('bytes of a variable', turns(rounds(), rounds()), '0 1 2 3 = 42 / 0 1 2 3 4 = 750');
}

// what was tested before
{
  function* rounds(n, k) {
    const a = list(n, k);
    if (!a) return 'none';
    yield 'made';
    let s = 0;
    for (let i = 0; i < a.length; i++) s += a[i];
    return s;
  }
  check('tested list', turns(rounds(N, 1), rounds(N + 1, 10), rounds(-N, 1)), 'made = 10 / made = 150 / = none');
}
{
  function* rounds(n, k) {
    const a = bytes(n, k);
    if (!a) return 'none';
    yield 'made';
    let s = 0;
    for (let i = 0; i < a.length; i++) {
      s += a[i];
      if (i === 1) yield s;
      for (const x of a) s += x;
      for (let k = 1; k <= a.length; k++) s += a[a.length - k];
    }
    return s;
  }
  check('tested bytes', turns(rounds(N, 1), rounds(N + 1, 10), rounds(-N, 1)), 'made 23 = 90 / made 330 = 1650 / = none');
}
{
  function* rounds(n, k) {
    const a = n < 0 ? null : new DataView(bytes(n, k).buffer);
    if (!a) return 'none';
    yield 'made';
    let s = 0;
    for (let i = 0; i < n; i++) s += a.getUint8(i);
    return s;
  }
  check('tested view', turns(rounds(N, 1), rounds(N + 1, 10), rounds(-N, 1)), 'made = 10 / made = 150 / = none');
}

// loops up to what was computed before
{
  function* rounds(a, x, y) {
    const n = x | 0, end = n + 3, half = y * 2;
    yield end;
    let s = '';
    for (let i = 0; i < end; i++) s += `${a[i]} `;
    for (let i = n; i < half; i++) s += `${a[i]},`;
    return s;
  }
  check('up to a sum', turns(rounds(bytes(9, 1), N, N), rounds(bytes(3, 10), -1, 1)), '7 = 1 2 3 4 5 6 7 5,6,7,8, / 2 = 10 20 undefined,10,20,');
  check('up to a sum, beyond', turns(rounds(bytes(5, 1), N, 3), rounds(bytes(3, 10), -1, 1)), '7 = 1 2 3 4 5 undefined undefined 5,undefined, / 2 = 10 20 undefined,10,20,');
}
{
  function* rounds(a, x, y) {
    const n = x | 0, k = y | 0, end = n * 2;
    yield end;
    let s = 0;
    for (let i = 0; i < end; i += 3) if (end - i + k < a.length) s += a[end - i + k] ?? 0.5;
    return s;
  }
  check('down from a product', turns(rounds(bytes(9, 1), N, N - 7), rounds(bytes(9, 10), N - 1, N - 2)), '8 = 9.5 / 6 = 150');
}

// a variable of each round
{
  function* rounds(k) {
    const all = [];
    let s = 0;
    for (let j = 1; j < 4; j++) {
      let a = null;
      all.push(() => a);
      if (j < N) a = bytes(N, j * k);
      const b = a;
      yield j;
      for (let i = 0; i < b.length; i++) s = s * 3 % 1009 + b[i];
    }
    for (const f of all) for (let i = 0; i < N; i++) s = s * 3 % 1009 + f()[i];
    return s;
  }
  check('a variable of each round', turns(rounds(1), rounds(10)), '1 2 3 = 876 / 1 2 3 = 688');
}

// in place
{
  function* rounds(n, k) {
    const a = list(n, k);
    if (!a) return;
    yield a.length;
    for (let i = 0; i < a.length; i++) yield a[i];
  }
  const sum = (n, m) => {
    let s = 0;
    for (const x of rounds(n, 1)) {
      s = s * 10 + x;
      for (const y of rounds(m, 2)) s += y;
    }
    return s;
  };
  check('in place', sum(N, N + 1), 430119);
  check('in place, nothing', sum(N, -N), 41234);
}

const waits = async () => {
  const later = async x => {
    await null;
    return x;
  };
  const both = async (...l) => (await Promise.all(l)).join(' / ');
  {
    const sum = async (n, k) => {
      const a = list(n, k);
      if (!a) return 'none';
      await later(1);
      let s = 0;
      for (let i = 0; i < a.length; i++) s += a[i];
      return s;
    };
    check('await, tested list', await both(sum(N, 1), sum(N + 1, 10), sum(-N, 1)), '10 / 150 / none');
  }
  {
    const sum = async o => {
      const { bytes } = o;
      if (bytes === null) return 'none';
      let s = 0;
      try {
        s += await later(1);
        for (let i = 0; i < bytes.length; i++) s += bytes[i];
        await later(2);
        if (s > 90) throw s;
      } catch (e) {
        for (let i = 0; i < bytes.length; i++) s -= bytes[i] * 2;
      }
      return s;
    };
    check('await, tested bytes', await both(sum({ bytes: bytes(N, 1) }), sum({ bytes: bytes(N + 1, 10) }), sum({ bytes: bytes(-N, 1) })), '11 / -149 / none');
  }
  {
    const text = async (a, x) => {
      const n = x | 0, end = n + 3;
      let s = '';
      for (let j = 0; j < 2; j++) {
        s += await later('/');
        for (let i = 0; i < end; i++) s += `${a[i]} `;
      }
      return s;
    };
    check('await, up to a sum', await both(text(bytes(5, 1), N), text(bytes(9, 10), N), text(bytes(3, 10), -1)), '/1 2 3 4 5 undefined undefined /1 2 3 4 5 undefined undefined  / /10 20 30 40 50 60 70 /10 20 30 40 50 60 70  / /10 20 /10 20 ');
  }
};

// one this long is cut into several functions
{
  const a = bytes(5, 1), n = P.n | 0, end = n + 3;
  let t = n;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++; t++;
  let s = '';
  for (let i = 0; i < end; i++) s += `${a[i]} `;
  check('a long top level', s + t, '1 2 3 4 5 undefined undefined 644');
}

waits().then(() => { if (wrong) throw new Error(`${wrong} wrong`); });
