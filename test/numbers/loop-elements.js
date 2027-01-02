// loops over fields of elements and over rows of lists of lists
const lines = [];
const print = (...values) => {
  lines.push(values.map(x => Object.is(x, -0) ? '-0' : typeof x === 'object' && x !== null && !Array.isArray(x) ? JSON.stringify(x) : String(x)).join(' '));
};

const pts = [];
for (let i = 0; i < 100; i++) pts.push({ x: i, y: i * 2, z: 0.5 });
const sum = () => {
  let s = 0;
  for (let i = 0; i < pts.length; i++) s += pts[i].x * pts[i].y + pts[i].z;
  return s;
};
print(sum());
const move = list => {
  for (let i = 0; i < list.length; i++) {
    list[i].x += 1;
    list[i].z = list[i].x / 2;
  }
};
move(pts);
print(sum());
// another shape in the middle, then one with an accessor, a frozen one, a dictionary and a missing one
pts[10] = { y: 3, x: 4, z: 5 };
pts[11] = { a: 1, x: 4, y: 1, z: 5 };
print(sum());
move(pts);
print(sum(), JSON.stringify([pts[10], pts[11]]));
let gets = 0;
pts[20] = { get x() { return ++gets; }, set x(v) { gets += v; }, y: 1, z: 2 };
print(sum(), JSON.stringify([gets]));
move(pts);
print(sum(), JSON.stringify([gets, pts[20].z]));
pts[30] = Object.freeze({ x: 1, y: 2, z: 3 });
print(sum());
try { move(pts); } catch (e) { print(e.name); }
print(sum(), JSON.stringify([pts[30], pts[31]]));
pts[30] = { x: 'a', y: 2, z: 3 };
print(sum());
pts[30] = { x: '7', y: 2, z: 3 };
print(sum());
pts[30] = { x: true, y: 2, z: null };
print(sum());
move(pts);
print(sum(), JSON.stringify([pts[30]]));
const proto = { x: 9, y: 8, z: 7 };
pts[40] = Object.create(proto);
print(sum());
move(pts);
print(sum(), JSON.stringify([pts[40], proto]));
pts[50] = undefined;
try { print(sum()); } catch (e) { print(e.name); }
try { move(pts); } catch (e) { print(e.name); }
print(JSON.stringify([pts[49], pts[51]]));

{
  const show = (name, ...x) => print(name, JSON.stringify(x));
  const make = (n, f) => { const out = []; for (let i = 0; i < n; i++) out.push(f(i)); return out; };
  // the same object under several names
  const pull = x => {
    for (let i = 0; i < x.length - 1; i++) {
      const j = i + 1;
      x[i].v += x[j].v * 0.5;
      x[j].v -= x[i].v * 0.25;
      x[i].w = x[i].v + x[j].v;
    }
  };
  {
    const a = make(20, i => ({ v: i, w: 0 }));
    a[5] = a[4]; a[7] = a[8] = a[9];
    pull(a); pull(a);
    show('pull', a);
  }
  // a holder that is in the list too
  class Sum {
    constructor() { this.total = 1; this.v = 2; this.w = 3; }
    add(list) {
      for (let i = 0; i < list.length; i++) this.total += list[i].v;
      return this.total;
    }
    weird(list) {
      for (let i = 0; i < list.length; i++) { this.v += list[i].v; list[i].w = this.v + this.w; }
      return this.v;
    }
  }
  {
    const s = new Sum(), l = make(10, i => ({ total: 5, v: i, w: 1 }));
    show('holder', s.add(l), s.weird(l), l);
    l[3] = s; l[6] = s;
    show('holder in list', s.add(l), s.weird(l), l, s);
    show('holder again', s.weird(l), s);
  }
  // a list that gets numbers
  const eat = list => {
    let s = 0;
    for (let i = 0; i < list.length; i++) {
      s += list[i].v;
      list[i] = s;
      if (i > 3) s += list[i - 2];
    }
    return s;
  };
  {
    const l = make(12, i => ({ v: i * 1.5 }));
    l[8] = l[7];
    show('eat', eat(l), l);
    const m = make(12, i => ({ v: i * 1.5 }));
    try { show('eat', eat(m), eat(m)); } catch (e) { show('eat', e.name, m); }
  }
  // two loops
  const force = (p, n) => {
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const dx = p[i].x - p[j].x, dy = p[i].y - p[j].y, d = 1 / (dx * dx + dy * dy + 0.1);
        p[i].vx -= dx * d;
        p[i].vy -= dy * d;
      }
    }
    for (let i = 0; i < n; i++) { p[i].x += p[i].vx * 0.01; p[i].y += p[i].vy * 0.01; }
  };
  {
    const p = make(9, i => ({ x: Math.cos(i), y: Math.sin(i), vx: 0, vy: 0 }));
    for (let k = 0; k < 5; k++) force(p, p.length);
    show('force', p.map(x => [ x.x.toFixed(9), x.y.toFixed(9), x.vx.toFixed(9) ]));
    p[4] = { vy: 1, vx: 2, y: 3, x: 4 };
    for (let k = 0; k < 5; k++) force(p, p.length);
    show('force', p.map(x => [ x.x.toFixed(9), x.y.toFixed(9), x.vx.toFixed(9) ]));
    p[5] = p[4];
    force(p, p.length);
    show('force', p.map(x => [ x.x.toFixed(9), x.y.toFixed(9), x.vx.toFixed(9) ]));
  }
  // some only have what they need
  const area = s => {
    let a = 0;
    for (let i = 0; i < s.length; i++) {
      if (s[i].kind === 0) a += s[i].r * s[i].r * 3;
      else if (s[i].kind === 1) a += s[i].w * s[i].h;
      else a += s[i].none;
    }
    return a;
  };
  {
    const s = make(30, i => i % 3 === 0 ? { kind: 0, r: i } : i % 3 === 1 ? { kind: 1, w: i, h: 2 } : { kind: 1, h: 3, w: i });
    show('area', area(s));
    s[7] = { kind: 2, none: 0.5 };
    show('area', area(s));
    s[8] = { kind: 2 };
    show('area', area(s));
  }
  // rows
  const grid = make(6, i => make(7, j => ({ v: i * j, on: (i + j) % 3 === 0, idx: (i * 3 + j) % 7 })));
  const walk = g => {
    let s = 0, n = 0;
    for (let i = 0; i < g.length; i++) {
      for (let j = 0; j < g[i].length; j++) {
        s += g[i][j].v;
        if (g[i][j].on) n++;
        g[i][j].on = g[i][j].v > 5;
        g[i][j].v = n;
      }
    }
    return [ s, n ];
  };
  show('grid', walk(grid), walk(grid), walk(grid), grid);
  grid[2] = [ 1, 2, 3 ];
  show('grid', walk(grid), grid);
  grid[2] = null;
  try { walk(grid); } catch (e) { show('grid', e.name, grid); }
  // indices
  const pick = (t, x) => {
    let s = 0;
    for (let i = 0; i < x.length; i++) s += t[x[i].idx] * (x[i].idx & 3);
    return s;
  };
  {
    const t = [ 1.5, 2, 3, 4, 5, 6, 7 ], x = make(15, i => ({ idx: i % 7 }));
    show('pick', pick(t, x));
    x[4].idx = 2.5; show('pick', pick(t, x));
    x[4].idx = -0; show('pick', pick(t, x));
    x[4].idx = -1; show('pick', pick(t, x));
    x[4].idx = '3'; show('pick', pick(t, x));
    x[4].idx = 7; show('pick', pick(t, x));
  }
  // inherited
  class P { get twice() { return this.a * 2; } }
  P.prototype.b = 5;
  const inh = l => { let s = 0; for (let i = 0; i < l.length; i++) { s += l[i].a; if (i & 1) s += l[i].b; else s += l[i].twice; } return s; };
  {
    const l = make(9, i => { const p = new P; p.a = i; if (i % 4 === 1) p.b = 100; return p; });
    show('inherited', inh(l), inh(l));
  }
  // others
  const other = l => { let s = 0; for (let i = 0; i < l.length; i++) s += l[i].size + l[i].name; return s; };
  show('others', other([ { size: 1, name: 2 }, new Map, [ 1, 2 ], 'text', 5, Symbol, x => x, { size: 5n, name: 1n } ].slice(0, 7)));
  try { other([ { size: 5n, name: 1n } ]); } catch (e) { show('others', e.name); }
  for (const x of [ null, undefined ]) try { other([ { size: 1, name: 2 }, x ]); } catch (e) { show('others', e.name); }
}

{
  const show = (name, ...x) => print(name, JSON.stringify(x));
  // straight code
  const mid = (o, a, b) => {
    o[0].x = (a[0].x + b[0].x) / 2;
    o[0].y = (a[0].y + b[0].y) / 2;
    o[1].x = (a[1].x + b[1].x) / 2;
    o[1].y = (a[1].y + b[1].y) / 2;
    return o[0].x * o[1].y - o[0].y * o[1].x;
  };
  const pair = i => [ { x: i, y: i + 1 }, { x: i * 2, y: i - 3 } ];
  {
    const o = pair(0), a = pair(5), b = pair(7);
    show('mid', mid(o, a, b), o, a, b);
    show('mid', mid(a, a, b), o, a, b);
    o[1] = o[0];
    show('mid', mid(o, a, b), o, a, b);
    o[1] = { y: 1, x: 2 };
    show('mid', mid(o, a, b), o, a, b);
    a[1] = { y: '1', x: 2 };
    show('mid', mid(o, a, b), o, a, b);
    a[1] = { y: 3 };
    show('mid', mid(o, a, b), o, a, b);
    o[1] = Object.freeze({ x: 1, y: 1 });
    show('mid', mid(o, a, b), o, a, b);
    a.length = 1;
    try { mid(o, a, b); } catch (e) { show('mid', e.name, o); }
  }
  // fields that are arrays, functions, texts
  const count = l => {
    let n = 0;
    for (let i = 0; i < l.length; i++) if (l[i].list) n += 1; else n += 100;
    return n;
  };
  show('count', count([ { list: [] }, { list: null }, { list: 'a' }, { list: '' }, { list: 0 }, { list: NaN }, { list: -0 }, { list: 5 }, { list: {} }, { list: x => x }, { list: undefined }, {}, { list: 0n }, { list: 7n }, { list: false }, { list: true }, { get list() { return 1; } } ]));
  // prototypes and objects whose values are kept elsewhere
  const base = { v: 1, w: 2 }, kid = Object.create(base);
  const get = () => kid.v + kid.w;
  const bump = l => { for (let i = 0; i < l.length; i++) { l[i].v += 1; l[i].w = l[i].v * 2; } };
  show('proto', get(), get());
  bump([ base, { v: 3, w: 4 }, base ]);
  show('proto', get(), base, kid.v);
  const mod = { count: 0, v: 5, w: 6 };
  const inc = () => { mod.count += mod.v; return mod.count; };
  inc(); inc();
  bump([ mod, mod ]);
  show('kept', inc(), mod);
  // deletes, dictionaries, more keys later
  const big = {}; for (let i = 0; i < 200; i++) big[`k${i}`] = i; big.v = 1; big.w = 2;
  const gone = { a: 1, v: 2, w: 3 }; delete gone.a;
  const grown = { v: 1, w: 1 }; grown.x1 = 1; grown.x2 = 2; grown.x3 = 3; grown.x4 = 4; grown.x5 = 5; grown.x6 = 6; grown.x7 = 7;
  {
    const l = [ { v: 0, w: 0 }, big, gone, grown, { v: 0, w: 0 } ];
    bump(l); bump(l);
    show('kinds', l.map(x => [ x.v, x.w ]), Object.keys(gone), grown);
  }
  // what a loop throws in the middle
  const throws = (l, n) => { for (let i = 0; i < n; i++) { l[i].v = i; l[i].w = l[i].v; } };
  {
    const l = [ { v: 9, w: 9 }, { v: 9, w: 9 }, 5, { v: 9, w: 9 } ];
    throws(l, 4);
    show('number', l);
    l[2] = null;
    try { throws(l, 4); } catch (e) { show('null', e.name, l); }
    try { throws(l.slice(0, 2), 4); } catch (e) { show('end', e.name, l); }
  }
  // steps
  const steps = l => { let i = 0, s = 0; while (i < l.length) { s += l[i++].v; if (i < l.length) s -= l[i].v; } return s; };
  show('steps', steps([ { v: 1 }, { v: 2 }, { v: 4 }, { v: 8 } ]));
  const back = l => { let s = 0; for (let i = l.length; i--;) { l[i].v = s; s += l[i].w; } return s; };
  { const l = [ { v: 1, w: 1 }, { v: 2, w: 1 }, { v: 4, w: 1 }, { v: 8, w: 1 } ]; show('back', back(l), l); }
  // growing a list while going over it
  const grow = (l, out) => { for (let i = 0; i < l.length; i++) { out[i] = l[i].v; l[i].v = out.length; } return out; };
  { const l = []; for (let i = 0; i < 300; i++) l.push({ v: i }); const o = grow(l, []); show('grow', o.length, o[299], l[299], l[0]); }
}

{
  const cube = (n, f) => { const a = []; for (let i = 0; i < n; i++) { a.push([]); for (let j = 0; j < n; j++) { a[i].push([]); for (let k = 0; k < n; k++) a[i][j].push(f(i, j, k)); } } return a; };
  const add = (g, n) => {
    let s = 0;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        for (let k = 0; k < n; k++) { g[i][j][k] += i * j + k; s += g[i][j][k]; }
    return s;
  };
  const mul = (c, a, b, n) => {
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        let s = 0;
        for (let k = 0; k < n; k++) s += a[i][k] * b[k][j];
        c[i][j] = s;
      }
  };
  const g = cube(5, (i, j, k) => i + j * k);
  print(add(g, 5), add(g, 5), JSON.stringify(g));
  g[2] = g[1]; g[3] = [ g[1][0], g[1][1], g[4][1], g[1][3], g[1][4] ];
  print(add(g, 5), add(g, 5), JSON.stringify(g));
  const m = cube(4, (i, j, k) => i * j - k);
  mul(m[0], m[1], m[2], 4); mul(m[3], m[3], m[3], 4); mul(m[2], m[2], m[1], 4);
  print(JSON.stringify(m));
  // a row that is the list
  const odd = [ [ 1, 2, 3 ], [ 4, 5, 6 ], [ 7, 8, 9 ] ];
  const fill = (a, n) => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) a[i][j] = i * 10 + j; };
  odd[1] = odd;
  try { fill(odd, 3); } catch (e) { print(e.name); }
  print(JSON.stringify(odd));
  const deep = cube(3, (i, j, k) => i + j + k);
  deep[1][1] = deep[1];
  const fill3 = (a, n) => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) a[i][j][k] = i * 100 + j * 10 + k; };
  try { fill3(deep, 3); } catch (e) { print(e.name); }
  print(JSON.stringify(deep));
  const deeper = cube(3, (i, j, k) => i + j + k);
  deeper[2][0] = deeper[2]; deeper[0][2] = deeper[2];
  try { fill3(deeper, 3); } catch (e) { print(e.name); }
  print(JSON.stringify(deeper));
}

{
  const seen = [];
  function note(i) { seen.push({ i }); return seen.length; }
  function f(n) {
    let s = 0, t = 0;
    for (let i = 0; i < n; i++) {
      let x;
      if (i % 10 === 5) { x = 5; note(i); }
      if (x > 3) s++;
      t += i;
    }
    return s + ':' + t;
  }
  function g(n) {
    let s = 0, t = 0;
    for (let i = 0; i < n; i++) {
      let x;
      if (i % 10 === 5) { x = 7; note(i); }
      s += x > 0 ? x : 1;
      t += i;
    }
    return s + ':' + t;
  }
  function h(n) {
    let s = 0, t = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 4; j++) {
        let x;
        if ((i + j) % 10 === 5) { x = 7; note(i); }
        s += x > 0 ? x : 1;
      }
      t += i;
    }
    return s + ':' + t;
  }
  for (let r = 0; r < 3; r++) print(f(1000), g(1000), h(1000), seen.length);
}

const expected = [
  '656750',
  '669125',
  '668655.5',
  '678561.5 [{"y":3,"x":5,"z":2.5},{"a":1,"x":5,"y":1,"z":2.5}]',
  '677673.5 [1]',
  '687552 [7,3]',
  '685561.5',
  '695392.5 [{"x":1,"y":2,"z":3},{"x":35,"y":62,"z":17.5}]',
  'NaN',
  '695406.5',
  '695392.5',
  '705251.5 [{"x":2,"y":2,"z":1}]',
  '701709',
  '711537 [{"x":10,"z":5},{"x":9,"y":8,"z":7}]',
  'TypeError',
  'TypeError',
  '[{"x":56,"y":98,"z":28},{"x":57,"y":102,"z":28.5}]',
  'pull [[{"v":1.4375,"w":2.953125},{"v":3.03125,"w":5.3046875},{"v":4.39453125,"w":7.5380859375},{"v":6.2969970703125,"w":11.029632568359375},{"v":9.78585433959961,"w":16.262669563293457},{"v":9.78585433959961,"w":16.262669563293457},{"v":13.26043713092804,"w":23.512571662664413},{"v":19.0294522899203,"w":26.38027826382313},{"v":19.0294522899203,"w":26.38027826382313},{"v":19.0294522899203,"w":26.38027826382313},{"v":14.337302343104966,"w":24.725929495733},{"v":17.8920080603275,"w":28.425767860644555},{"v":18.65791457339219,"w":30.24174547619441},{"v":20.302792209533436,"w":32.66501677061251},{"v":21.68248423439627,"w":34.902382522431594},{"v":23.139833369706025,"w":37.19474519062092},{"v":24.57492805049722,"w":39.471228497037565},{"v":26.016296389144763,"w":41.75221417706741},{"v":22.45591880227154,"w":30.281941130401446},{"v":7.8260223281299055,"w":0}]]',
  'holder [46,47,[{"total":5,"v":0,"w":5},{"total":5,"v":1,"w":6},{"total":5,"v":2,"w":8},{"total":5,"v":3,"w":11},{"total":5,"v":4,"w":15},{"total":5,"v":5,"w":20},{"total":5,"v":6,"w":26},{"total":5,"v":7,"w":33},{"total":5,"v":8,"w":41},{"total":5,"v":9,"w":50}]]',
  'holder in list [176,242,[{"total":5,"v":0,"w":50},{"total":5,"v":1,"w":51},{"total":5,"v":2,"w":53},{"total":176,"v":242,"w":321},{"total":5,"v":4,"w":207},{"total":5,"v":5,"w":212},{"total":176,"v":242,"w":321},{"total":5,"v":7,"w":546},{"total":5,"v":8,"w":554},{"total":5,"v":9,"w":563}],{"total":176,"v":242,"w":321}]',
  'holder again [1022,{"total":176,"v":1022,"w":1809}]',
  'eat [543,[0,1.5,4.5,9,15,27,45,70.5,108,166.5,252,376.5]]',
  'eat [547.5,null]',
  'force [[["0.442501728","0.099921055","-19.498190120"],["0.334663987","0.318057685","-8.225424564"],["0.130299479","0.507251619","17.965755602"],["-0.349263907","0.184417632","23.002521932"],["-0.242068328","-0.280271862","14.767553420"],["0.233273016","-0.318714354","-1.996955191"],["0.482894994","0.202717992","-17.902480846"],["0.265979372","0.377379980","-16.076168534"],["0.034473703","0.452331251","7.963388301"]]]',
  'force [[["-0.481589178","0.477088640","-10.553589289"],["-0.150270999","-0.136614748","-5.936392236"],["0.504541177","-0.493225501","-2.257806518"],["1.240874162","0.199274763","24.047669410"],["3.896261026","2.901074470","-4.778337814"],["0.027314801","1.247080890","-6.055193052"],["-0.550920543","0.417365515","-12.912297267"],["-0.102907893","-0.177718824","0.196671616"],["0.553142148","-0.415871728","5.481721731"]]]',
  'force [[["-0.563123620","0.479106970","-8.153444176"],["-0.187725793","-0.136145526","-3.745479416"],["0.465217107","-0.593786390","-3.932407016"],["1.447380758","0.159062986","20.650659574"],["3.755127027","2.785278667","-7.056699966"],["3.755127027","2.785278667","-7.056699966"],["-0.640343164","0.350985436","-8.942262168"],["-0.086425484","-0.223407398","1.648240894"],["0.581332467","-0.498550710","2.819031907"]]]',
  'area [8450]',
  'area [8436.5]',
  'area [null]',
  'grid [[315,14],[315,20],[273,27],[[{"v":0,"on":false,"idx":0},{"v":0,"on":false,"idx":1},{"v":0,"on":false,"idx":2},{"v":0,"on":false,"idx":3},{"v":0,"on":false,"idx":4},{"v":0,"on":false,"idx":5},{"v":0,"on":false,"idx":6}],[{"v":0,"on":false,"idx":3},{"v":0,"on":false,"idx":4},{"v":0,"on":false,"idx":5},{"v":0,"on":false,"idx":6},{"v":0,"on":false,"idx":0},{"v":0,"on":false,"idx":1},{"v":0,"on":false,"idx":2}],[{"v":0,"on":false,"idx":6},{"v":1,"on":false,"idx":0},{"v":2,"on":false,"idx":1},{"v":3,"on":false,"idx":2},{"v":4,"on":false,"idx":3},{"v":5,"on":false,"idx":4},{"v":6,"on":false,"idx":5}],[{"v":7,"on":false,"idx":2},{"v":8,"on":false,"idx":3},{"v":9,"on":true,"idx":4},{"v":10,"on":true,"idx":5},{"v":11,"on":true,"idx":6},{"v":12,"on":true,"idx":0},{"v":13,"on":true,"idx":1}],[{"v":14,"on":true,"idx":5},{"v":15,"on":true,"idx":6},{"v":16,"on":true,"idx":0},{"v":17,"on":true,"idx":1},{"v":18,"on":true,"idx":2},{"v":19,"on":true,"idx":3},{"v":20,"on":true,"idx":4}],[{"v":21,"on":true,"idx":1},{"v":22,"on":true,"idx":2},{"v":23,"on":true,"idx":3},{"v":24,"on":true,"idx":4},{"v":25,"on":true,"idx":5},{"v":26,"on":true,"idx":6},{"v":27,"on":true,"idx":0}]]]',
  'grid [[null,19],[[{"v":0,"on":false,"idx":0},{"v":0,"on":false,"idx":1},{"v":0,"on":false,"idx":2},{"v":0,"on":false,"idx":3},{"v":0,"on":false,"idx":4},{"v":0,"on":false,"idx":5},{"v":0,"on":false,"idx":6}],[{"v":0,"on":false,"idx":3},{"v":0,"on":false,"idx":4},{"v":0,"on":false,"idx":5},{"v":0,"on":false,"idx":6},{"v":0,"on":false,"idx":0},{"v":0,"on":false,"idx":1},{"v":0,"on":false,"idx":2}],[1,2,3],[{"v":0,"on":true,"idx":2},{"v":0,"on":true,"idx":3},{"v":1,"on":true,"idx":4},{"v":2,"on":true,"idx":5},{"v":3,"on":true,"idx":6},{"v":4,"on":true,"idx":0},{"v":5,"on":true,"idx":1}],[{"v":6,"on":true,"idx":5},{"v":7,"on":true,"idx":6},{"v":8,"on":true,"idx":0},{"v":9,"on":true,"idx":1},{"v":10,"on":true,"idx":2},{"v":11,"on":true,"idx":3},{"v":12,"on":true,"idx":4}],[{"v":13,"on":true,"idx":1},{"v":14,"on":true,"idx":2},{"v":15,"on":true,"idx":3},{"v":16,"on":true,"idx":4},{"v":17,"on":true,"idx":5},{"v":18,"on":true,"idx":6},{"v":19,"on":true,"idx":0}]]]',
  'grid ["TypeError",[[{"v":0,"on":false,"idx":0},{"v":0,"on":false,"idx":1},{"v":0,"on":false,"idx":2},{"v":0,"on":false,"idx":3},{"v":0,"on":false,"idx":4},{"v":0,"on":false,"idx":5},{"v":0,"on":false,"idx":6}],[{"v":0,"on":false,"idx":3},{"v":0,"on":false,"idx":4},{"v":0,"on":false,"idx":5},{"v":0,"on":false,"idx":6},{"v":0,"on":false,"idx":0},{"v":0,"on":false,"idx":1},{"v":0,"on":false,"idx":2}],null,[{"v":0,"on":true,"idx":2},{"v":0,"on":true,"idx":3},{"v":1,"on":true,"idx":4},{"v":2,"on":true,"idx":5},{"v":3,"on":true,"idx":6},{"v":4,"on":true,"idx":0},{"v":5,"on":true,"idx":1}],[{"v":6,"on":true,"idx":5},{"v":7,"on":true,"idx":6},{"v":8,"on":true,"idx":0},{"v":9,"on":true,"idx":1},{"v":10,"on":true,"idx":2},{"v":11,"on":true,"idx":3},{"v":12,"on":true,"idx":4}],[{"v":13,"on":true,"idx":1},{"v":14,"on":true,"idx":2},{"v":15,"on":true,"idx":3},{"v":16,"on":true,"idx":4},{"v":17,"on":true,"idx":5},{"v":18,"on":true,"idx":6},{"v":19,"on":true,"idx":0}]]]',
  'pick [80]',
  'pick [null]',
  'pick [80]',
  'pick [null]',
  'pick [92]',
  'pick [null]',
  'inherited [286,286]',
  'others ["NaNundefinedSymbolundefined"]',
  'others ["TypeError"]',
  'others ["TypeError"]',
  'others ["TypeError"]',
  'mid [-66,[{"x":6,"y":7},{"x":12,"y":3}],[{"x":5,"y":6},{"x":10,"y":2}],[{"x":7,"y":8},{"x":14,"y":4}]]',
  'mid [-66,[{"x":6,"y":7},{"x":12,"y":3}],[{"x":6,"y":7},{"x":12,"y":3}],[{"x":7,"y":8},{"x":14,"y":4}]]',
  'mid [0,[{"x":13,"y":3.5},{"x":13,"y":3.5}],[{"x":6,"y":7},{"x":12,"y":3}],[{"x":7,"y":8},{"x":14,"y":4}]]',
  'mid [-74.75,[{"x":6.5,"y":7.5},{"y":3.5,"x":13}],[{"x":6,"y":7},{"x":12,"y":3}],[{"x":7,"y":8},{"x":14,"y":4}]]',
  'mid [-14.5,[{"x":6.5,"y":7.5},{"y":7,"x":8}],[{"x":6,"y":7},{"y":"1","x":2}],[{"x":7,"y":8},{"x":14,"y":4}]]',
  'mid [null,[{"x":6.5,"y":7.5},{"y":3.5,"x":null}],[{"x":6,"y":7},{"y":3}],[{"x":7,"y":8},{"x":14,"y":4}]]',
  'mid [-1,[{"x":6.5,"y":7.5},{"x":1,"y":1}],[{"x":6,"y":7},{"y":3}],[{"x":7,"y":8},{"x":14,"y":4}]]',
  'mid ["TypeError",[{"x":6.5,"y":7.5},{"x":1,"y":1}]]',
  'count [908]',
  'proto [3,3]',
  'proto [9,{"v":3,"w":6},3]',
  'kept [17,{"count":17,"v":7,"w":14}]',
  'kinds [[[2,4],[3,6],[4,8],[3,6],[2,4]],["v","w"],{"v":3,"w":6,"x1":1,"x2":2,"x3":3,"x4":4,"x5":5,"x6":6,"x7":7}]',
  'number [[{"v":0,"w":0},{"v":1,"w":1},5,{"v":3,"w":3}]]',
  'null ["TypeError",[{"v":0,"w":0},{"v":1,"w":1},null,{"v":3,"w":3}]]',
  'end ["TypeError",[{"v":0,"w":0},{"v":1,"w":1},null,{"v":3,"w":3}]]',
  'steps [1]',
  'back [4,[{"v":3,"w":1},{"v":2,"w":1},{"v":1,"w":1},{"v":0,"w":1}]]',
  'grow [300,299,{"v":300},{"v":1}]',
  '1500 2250 [[[0,2,4,6,8],[0,3,6,9,12],[0,4,8,12,16],[0,5,10,15,20],[0,6,12,18,24]],[[1,3,5,7,9],[3,6,9,12,15],[5,9,13,17,21],[7,12,17,22,27],[9,15,21,27,33]],[[2,4,6,8,10],[6,9,12,15,18],[10,14,18,22,26],[14,19,24,29,34],[18,24,30,36,42]],[[3,5,7,9,11],[9,12,15,18,21],[15,19,23,27,31],[21,26,31,36,41],[27,33,39,45,51]],[[4,6,8,10,12],[12,15,18,21,24],[20,24,28,32,36],[28,33,38,43,48],[36,42,48,54,60]]]',
  '2990 4580 [[[0,4,8,12,16],[0,5,10,15,20],[0,6,12,18,24],[0,7,14,21,28],[0,8,16,24,32]],[[1,9,17,25,33],[15,24,33,42,51],[17,25,33,41,49],[43,54,65,76,87],[57,69,81,93,105]],[[1,9,17,25,33],[15,24,33,42,51],[17,25,33,41,49],[43,54,65,76,87],[57,69,81,93,105]],[[1,9,17,25,33],[15,24,33,42,51],[32,39,46,53,60],[43,54,65,76,87],[57,69,81,93,105]],[[4,8,12,16,20],[32,39,46,53,60],[36,42,48,54,60],[52,59,66,73,80],[68,76,84,92,100]]]',
  '[[[-28,-22,-16,-10],[-16,-14,-12,-10],[-4,-6,-8,-10],[8,2,-4,-10]],[[0,-1,-2,-3],[1,0,-1,-2],[2,1,0,-1],[3,2,1,0]],[[-14,6,19,11],[-2,0,3,3],[10,-6,-13,-5],[22,-12,-29,-13]],[[-42,6,61,291],[-114,-675,-7625,-56049],[-771,-7957,60625131,627632943],[-6633,-100849,1192944971,748731568636335100]]]',
  '[10,11,[20,21,22]]',
  '[[[0,1,2],[10,11,12],[20,21,22]],[110,111,[120,121,122]],[[200,201,202],[210,211,212],[220,221,222]]]',
  '[[[0,1,2],[10,11,12],[20,21,22]],[[100,101,102],[110,111,112],[120,121,122]],[20,21,22]]',
  '100:499500 1600:499500 6400:499500 600',
  '100:499500 1600:499500 6400:499500 1200',
  '100:499500 1600:499500 6400:499500 1800'
];
const failed = expected.flatMap((x, i) => lines[i] === x ? [] : [ `${lines[i]}, expected ${x}` ]);
if (failed.length > 0 || lines.length !== expected.length) throw new Error(`${lines.length} of ${expected.length} lines\n${failed.join('\n')}`);
console.log('ok');
