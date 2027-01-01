// straight number code with aliases, closures, calls in between and values that aren't numbers
const failed = [];
const is = (name, expected, ...values) => {
  const text = values.map(x => Object.is(x, -0) ? '-0' : typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ');
  if (text !== expected) failed.push(`${name}: ${text}, expected ${expected}`);
};

// two names for the same array or object, and views of the same bytes
{
  const f = (a, b) => { a[0] = b[0] + 1; a[1] = b[0] * 2; b[2] = a[1] + b[1]; return a[0] + b[0] + a[2]; };
  const x = [ 1, 2, 3 ], y = [ 1, 2, 3 ];
  is('arrays', '12 [2,2,8] 11 [2,2,8] [1,2,4]', f(x, x), x, f(x, y), x, y);
  const bytes = new Uint8Array(16).fill(1), words = new Uint32Array(bytes.buffer), floats = new Float32Array(bytes.buffer, 4);
  is('views', '16843781 [2,4,1,1,1,1,1,1,5,1,1,1,1,1,1,1] 17236235 [393219,6,16843013,16843009] 7 [3,0,6,0,0,0,128,64,0,0,192,64,1,1,1,1]', f(bytes, words), Array.from(bytes), f(words, bytes), Array.from(words), f(floats, bytes), Array.from(bytes));
  const g = (p, q) => { p.x = q.x + 1; q.y = p.x * 2; p.y = q.x + q.y; return p.x + p.y * q.y; };
  const o = { x: 1, y: 2 }, u = { y: 1, x: 5 };
  is('objects', '38 {"x":6,"y":17} 210 {"x":6,"y":17} {"y":18,"x":6} 330 {"y":18,"x":6}', g(o, o), o, g(o, u), o, u, g(u, u), u);
  const h = (p, q) => { const t = p.x * 2; q.x = t + 1; const w = p.x * 3; p.x = w; return q.x + w; };
  is('field twice', '78 {"x":117,"y":17} 196 {"x":117,"y":17} {"y":18,"x":79}', h(o, o), o, h(o, u), o, u);
}

// calls between the statements see what was stored and can change what's read after
{
  const list = [ 1, 2, 3 ], o = { x: 1, y: 2 };
  let g = 3;
  const touch = v => { list[1] = list[1] + v; o.x = o.x + 1; g = g * 2; return list.length; };
  const f = k => {
    let a = list[0] * k + g, b = list[1] - o.x;
    a += touch(a * b) + o.x;
    b = list[1] * 2 + g;
    list[2] = a - b;
    touch(1);
    return a * b + g + o.x * list[1];
  };
  is('calls', '236 [1,79,-159] {"x":5,"y":2} 12 4223 [1,79,-159] {"x":5,"y":2} 48', f(2), list, o, g, f('2'), list, o, g);
  const grow = (a, i) => { const n = a[i] * 2 + 1; a[a.length] = n; a.push(n + 1); a[i] = a[a.length - 1] - n; return a.length * 10 + a[i]; };
  is('growing', '51 [1,79,-159,3,4] 31 NaN', grow(list, 0), list, grow([ 5 ], 0), grow([ 'x' ], 0));
}

// closures and variables outside of the function
{
  let total = 0, calls = 0;
  const add = (x, y) => { const d = x * y - 1; total += d; calls++; if (d > 10) { total = total * 2 - d; return total; } return d * calls; };
  is('outside', '5 29 15 0 34 4', add(2, 3), add(4, 5), add('2', 3), add(1, 1), total, calls);
  const make = (x, y) => {
    let a = x * y + 1, b = x - y * 2;
    const more = () => ++a + b;
    b = b * 3 + a;
    const first = more();
    a = a * 2 - b;
    return [ first, more(), a * b + 1 ];
  };
  is('captured', '[3,17,-109] [3,17,-109] [-4,4,-51.25]', make(2, 3), make('2', 3), make(-1, 0.5));
}

// statements that only sometimes find numbers
{
  const l = [ 2, 1, 0 ];
  const f = (a, b) => { const x = a + b, y = a * l[0]; let z = x - y; z = (z + b) * l[1]; return x + z + l[2]; };
  is('kinds', '6 12120 121020 3 NaN 0 120 abNaN0', f(1, 2), f('1', 2), f(1, '2'), f(null, 1), f(undefined, 1), f(true, false), f([], 1), f('a', 'b'));
  let thrown = '';
  for (const [ a, b ] of [ [ 1n, 2 ], [ 1, 2n ], [ Symbol('s'), 1 ], [ { valueOf() { return 4; } }, 2 ], [ { valueOf() { throw new Error('valueOf'); } }, 2 ] ]) {
    try { thrown += f(a, b) + ' '; } catch (e) { thrown += e.constructor.name + ' '; }
  }
  const h = (a, b) => { const x = a + b, y = a * b; if (l[0] - l[1] !== l[1] + l[2]) return x; const z = x - y; if (z > 5) return z; return x * z; };
  is('thrown', 'TypeError TypeError TypeError 6 Error  -35 bigint 13 -35', thrown, h(3n, 4n), typeof h(3n, 4n), h(-3n, 4n), h(3, 4));
  const g = (a, b) => { const x = (a - b) * l[1] + l[2]; if (a === b) return x + l[1]; if (a !== 3) return a * 2 > b; return a > 2 && b * 2 || x; };
  is('compared', '1 true 2 3 false 1 NaN false', g(1, 1), g('1', 1), g(3, 1), g(3, 0), g(NaN, NaN), g(0, -0), g(undefined, undefined), g('b', 'a'));
}

// thousands of calls whose copy fails, then again ones where it works, and back
{
  const f = (a, o) => { const x = a[0] * 2 + a[1], y = a[1] * o.x - x; a[0] = y - x; o.x = o.x + 0.5; return x * y; };
  const good = [ 1, 2, 3 ], bad = [ '1', '2', '3' ], o = { x: 1 };
  let s = 0;
  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < 1500; i++) { bad[0] = '1'; bad[1] = String(i & 7); s += f(bad, o); }
    for (let i = 0; i < 1500; i++) { good[0] = i & 3; s += f(good, o); }
    for (let i = 0; i < 3000; i++) { bad[0] = i & 1 ? 1 : '1'; bad[1] = i & 1 ? 2 : '2'; s += f(bad, o); if (i % 700 === 0) o.x = 1; }
  }
  is('many', '262031750 [3184,2,3] [192,2,"3"] {"x":100.5}', s, good, bad, o);
}

// comma, && and || as statements, conditions with assignments
{
  const f = (a, n) => {
    let x = n, y = 0;
    x > 2 && (y = x * 2), x++, y += x;
    x > 5 || (x = x * 3 - 1);
    n > 1 ? y-- : (y = y + 10);
    if ((x -= 2) > 3 && (y = x - 1) > 3) a[0] = y;
    if (n < 0 || (a[1] = x) > 100) return -x;
    return x * 100 + y + a[0];
  };
  const a = [ 7, 8 ];
  is('effects', '18 [8,9] 319 [8,9] 916 [8,9] 508 [8,9] 15 [8,9] -199 [8,9] 916 [8,9]', f(a, 0), a, f(a, 1), a, f(a, 3), a, f(a, 6), a, f(a, -5), a, f(a, 200), a, f(a, '3'), a);
}

// names that hide others, variables that keep their value over statements the copy can't have
{
  const l = new Uint8Array([ 2, 1 ]);
  const f = (x, y) => {
    const a = x * l[0];
    { const x = a + l[1], y = x * a; if (y > 50) return y - x; }
    let b = a + y;
    if (b > 5) { let a = b * 2; a -= x; b = a; }
    const o = { a, b };
    const c = o.a * 2 + a, d = b - c;
    return c * d + a;
  };
  is('scopes', '-10 -12 399 -12 104', f(1, 2), f(3, 4), f(10, 1), f('3', 4), f(1, 10));
  const g = (n, s) => {
    const a = n * n - 1, text = s + a;
    const b = text.length * a + n, c = b - a * 2;
    return text + (c > 10 ? b / c : c);
  };
  is('text between', 'x83 abc01 151.1094890510948905', g(3, 'x'), g(1, 'abc'), g('4', ''));
}

// new.target, generators, async functions and switch keep working
{
  function Point(x, y) { if (!new.target) return new Point(x, y); const d = x * y; this.x = x + d; this.y = y - d; if (d > 100) return { d }; }
  is('new', '{"x":8,"y":-3} {"d":200} true', Point(2, 3), new Point(20, 10), new Point(1, 1) instanceof Point);
  function* steps(x) { const a = x * 2, b = a * a - x; yield a + b; const c = b * 2 - a; yield c * x; return a - c; }
  is('generator', '[39,180] [39,180]', [ ...steps(3) ], [ ...steps('3') ]);
  const l = [ 1, 0 ];
  const pick = (k, x) => { const a = x * x - l[0] + l[1] * x; switch (k) { case 0: return a * 2; case 1: { const b = a - x; return b * b; } default: return a + k * x; } };
  is('switch', '16 25 14 11', pick(0, 3), pick(1, 3), pick(2, 3), pick('1', 3));
}

if (failed.length > 0) throw new Error(failed.join('\n'));
console.log('ok');
