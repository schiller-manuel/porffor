// what was read from a variable stays the same when the variable gets another value
const P = JSON.parse('{"n":4}');
const N = P.n | 0;
let wrong = 0;
const check = (name, got, want) => {
  if (got === want) return;
  wrong++;
  console.log(name, 'gives', got, 'not', want);
};

// sums are 10 * k, the index of a value that is there tells it
const bytes = k => {
  const r = new Uint8Array(N);
  for (let i = 0; i < N; i++) r[i] = k * (i + 1);
  return r;
};
const ints = k => {
  const r = [];
  for (let i = 0; i < N; i++) r.push(k * (i + 1));
  return r;
};
const halves = k => {
  const r = [];
  for (let i = 0; i < N; i++) r.push(k * (i + 1) + 0.5);
  return r;
};

{
  let v = bytes(1);
  const set = x => { v = x; };
  const assigned = other => {
    const b = v;
    v = other;
    let s = 0;
    for (let i = 0; i < N; i++) s += b[i];
    return s;
  };
  const called = other => {
    const b = v;
    set(other);
    let s = 0;
    for (let i = 0; i < N; i++) s += b[i];
    return s;
  };
  // both in a loop, and the variable in one before
  const both = other => {
    let s = 0;
    for (let i = 0; i < N; i++) s += v[i];
    const b = v;
    v = other;
    for (let i = 0; i < N; i++) s += b[i] * 100 + v[i] * 10000;
    return s;
  };
  const between = other => {
    let s = 0;
    const b = v;
    for (let r = 0; r < 3; r++) {
      for (let i = 0; i < N; i++) s += b[i];
      v = other;
      for (let i = 0; i < N; i++) s += v[i] * 1000;
    }
    return s;
  };
  const later = other => {
    let s = 0;
    for (let r = 0; r < 3; r++) {
      const b = v;
      for (let i = 0; i < N; i++) s = s + b[i] * (r + 1);
      if (r === 1) v = other;
      for (let i = 0; i < N; i++) s = s + b[i] * 1000;
    }
    return s;
  };
  const caught = other => {
    const b = v;
    let s = 0;
    try {
      v = other;
      if (N === 4) throw new Error('left');
    } catch {
      for (let i = 0; i < N; i++) s += b[i];
    }
    return s;
  };
  const converted = other => {
    const b = v, o = { valueOf() { v = other; return 1; } };
    let s = 0;
    for (let i = 0; i < N; i++) s += v[i] * 100 + (b[i] + o) + v[i] * 10000;
    return s;
  };
  const written = other => {
    const b = v;
    v = other;
    for (let i = 0; i < N; i++) b[i] = i + 5;
    return b.join() + ' ' + v.join();
  };
  const walked = other => {
    const b = v;
    v = other;
    let s = 0;
    for (const x of b) s += x;
    return s;
  };
  const maybe = (other, change) => {
    const b = v;
    if (change) v = other;
    let s = 0;
    for (let i = 0; i < N; i++) s += b[i] + v[i] * 100;
    return s;
  };
  check('bytes, assigned', assigned(bytes(2)), 10);
  check('bytes, called', called(bytes(3)), 20);
  check('bytes, both', both(bytes(4)), 403030);
  check('bytes, between', between(bytes(5)), 150120);
  check('bytes, later', later(bytes(6)), 160330);
  check('bytes, caught', caught(bytes(7)), 60);
  check('bytes, converted', converted(bytes(8)), 807974);
  check('bytes, written', written(bytes(9)), '5,6,7,8 9,18,27,36');
  check('bytes, walked', walked(bytes(10)), 90);
  check('bytes, maybe', maybe(bytes(11), false), 10100);
  check('bytes, maybe changed', maybe(bytes(12), true), 12100);
}

{
  let v = ints(1), w = halves(1);
  const set = x => { v = x; }, setHalves = x => { w = x; };
  const assigned = other => {
    const b = v;
    v = other;
    let s = 0;
    for (let i = 0; i < b.length; i++) s += b[i];
    return s;
  };
  const called = other => {
    const b = w;
    setHalves(other);
    let s = 0;
    for (let i = 0; i < b.length; i++) s += b[i];
    return s;
  };
  const both = other => {
    let s = 0;
    for (let i = 0; i < N; i++) s += v[i];
    const b = v;
    set(other);
    for (let i = 0; i < N; i++) s += b[i] * 100 + v[i] * 10000;
    return s;
  };
  const between = other => {
    let s = 0;
    const b = w;
    for (let r = 0; r < 3; r++) {
      for (let i = 0; i < N; i++) s += b[i];
      w = other;
      for (let i = 0; i < N; i++) s += w[i] * 1000;
    }
    return s;
  };
  const walked = () => {
    const b = v;
    v = [];
    let s = 0;
    for (const x of b) s = s * 100 + x;
    return s + ' ' + v.length;
  };
  const gone = () => {
    const b = w;
    w = null;
    let s = 0;
    for (let i = 0; i < b.length; i++) s += b[i];
    return s;
  };
  check('ints, assigned', assigned(ints(2)), 10);
  check('halves, called', called(halves(2)), 12);
  check('ints, both', both(ints(3)), 302020);
  check('halves, between', between(halves(4)), 126066);
  check('ints, walked', walked(), '3060912 0');
  check('halves, gone', gone(), 42);
}

// of a kind only known when it runs
{
  P.one = bytes(1);
  P.two = bytes(2);
  P.list = [ 5, 6, 7, 8 ];
  let v = P.one;
  const assigned = other => {
    const b = v;
    v = other;
    let s = 0;
    for (let i = 0; i < N; i++) s = s + b[i] * 10 | 0;
    for (let i = 0; i < N; i++) s = s + v[i] * 1000 | 0;
    return s;
  };
  check('anything, assigned', assigned(P.two), 20100);
  check('anything, assigned a list', assigned(P.list), 26200);
  check('anything, assigned bytes', assigned(P.one), 10260);
}

{
  let v = new DataView(bytes(1).buffer);
  const single = other => {
    const b = v;
    v = other;
    return b.getUint8(1) * 100 + v.getUint8(1);
  };
  const looped = other => {
    const b = v;
    v = other;
    let s = 0;
    for (let i = 0; i < N; i++) s += b.getUint8(i) + v.getUint8(i) * 100;
    return s;
  };
  const written = other => {
    const b = v;
    v = other;
    for (let i = 0; i < N; i++) b.setUint8(i, 9);
    b.setUint8(0, 7);
    return b.getUint8(0) + b.getUint8(3) * 10 + v.getUint8(0) * 100 + v.getUint8(3) * 1000;
  };
  check('views, single', single(new DataView(bytes(2).buffer)), 204);
  check('views, looped', looped(new DataView(bytes(3).buffer)), 3020);
  check('views, written', written(new DataView(bytes(4).buffer)), 16497);
}

// buffers that take turns, tables that grow, queues that are emptied
{
  let front = bytes(1), back = bytes(0);
  const turns = n => {
    for (let r = 0; r < n; r++) {
      const from = front;
      front = back;
      back = from;
      for (let i = 0; i < N; i++) front[i] = from[i] * 2 + 1;
    }
    return front.join() + ' ' + back.join();
  };
  check('turns', turns(3), '15,23,31,39 7,11,15,19');

  let keys = new Int32Array(4), counts = [ 0, 0, 0, 0 ], size = 0;
  const spot = k => {
    let at = k * 7 & keys.length - 1;
    while (keys[at] !== 0 && keys[at] !== k) at = at + 1 & keys.length - 1;
    return at;
  };
  const grow = () => {
    const old = keys, had = counts, n = old.length;
    keys = new Int32Array(2 * n);
    counts = [];
    for (let i = 0; i < 2 * n; i++) counts.push(0);
    for (let i = 0; i < n; i++) if (old[i] !== 0) {
      let at = old[i] * 7 & 2 * n - 1;
      while (keys[at] !== 0) at = at + 1 & 2 * n - 1;
      keys[at] = old[i];
      counts[at] = had[i];
    }
  };
  const count = k => {
    if (2 * (size + 1) > keys.length) grow();
    const at = spot(k);
    if (keys[at] === 0) { keys[at] = k; size++; }
    counts[at]++;
  };
  for (let i = 1; i < 200; i++) count((i % 40 + 1) * (N - 1));
  let all = 0, sum = 0;
  for (let i = 0; i < keys.length; i++) { all += counts[i]; sum += keys[i]; }
  check('table', [ size, keys.length, all, sum, counts[spot(6)], counts[spot(3)] ].join(), '40,128,199,2460,5,4');

  let queue = [];
  const empty = () => {
    const now = queue;
    queue = [];
    let s = '';
    for (let i = 0; i < now.length; i++) s += now[i] + ';';
    for (const x of now) s += x + '.';
    return s + queue.length;
  };
  queue.push(N, N + 1);
  check('queue', empty(), '4;5;4.5.0');
  queue.push(N + 2);
  check('queue again', empty() + empty(), '6;6.00');
}

// a variable of each round, and one of a function that waits
{
  const rounds = () => {
    const all = [];
    let s = 0;
    for (let v = bytes(1), r = 0; r < 3; r++) {
      all.push(x => { if (x) v = x; return v; });
      const b = v;
      v = bytes(r + 2);
      for (let i = 0; i < N; i++) s = s * 3 + b[i];
    }
    all[0](bytes(9));
    return s + ' ' + all.map(f => f()[0]).join();
  };
  check('rounds', rounds(), '390108 9,3,4');

  function* owner() {
    let v = bytes(1);
    yield it => {
      const b = v;
      it.next();
      let s = 0;
      for (let i = 0; i < N; i++) s += b[i] + v[i] * 100;
      return s;
    };
    v = bytes(2);
    yield 0;
  }
  const it = owner();
  check('owner that waits', it.next().value(it), 2010);

  let v = bytes(1);
  function* waiting() {
    const b = v;
    yield 0;
    let s = 0;
    for (let i = 0; i < N; i++) s += b[i] + v[i] * 100;
    return s;
  }
  const w = waiting();
  w.next();
  v = bytes(2);
  check('one that waits', w.next().value, 2010);
}

// what one test has shown is no longer known of another object
{
  let best = { v: 1.5, w: 2 };
  const put = x => { best = x; };
  const assigned = n => {
    let s = 0;
    for (let i = 0; i < n; i++) {
      s += best.v ?? 7;
      best = i % 3 === 0 ? { v: i + 0.5, w: 2 } : 0.1;
      s = s * 2 + (best.v ?? 9);
    }
    return s;
  };
  const called = n => {
    let s = 0;
    for (let i = 0; i < n; i++) {
      s += best.v ?? 7;
      put(i % 3 === 0 ? { v: i + 0.5, w: 2 } : 0.1);
      s = s * 2 + (best.v ?? 9);
    }
    return s;
  };
  check('objects, assigned', assigned(N + 3), 1182.5);
  put({ v: 1.5, w: 2 });
  check('objects, called', called(N + 3), 1182.5);
}

if (wrong) throw new Error(`${wrong} wrong`);
