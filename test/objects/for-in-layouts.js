// for...in over objects of several layouts, parsed ones and ones without a layout: which property each key is
const check = (got, want, what) => { if (got !== want) throw new Error(`${what}: got ${String(got).slice(0, 120)}, want ${String(want).slice(0, 120)}`); };
const lost = o => { o.gone = 1; o.last = 1; delete o.gone; delete o.last; return o; };
const has = Object.prototype.hasOwnProperty;
const fill = n => { let s = 0; for (let i = 0; i < n; i++) s += [ i, { i } ].length; return s; };
class P { constructor(x, y) { this.x = x; this.y = y; } }
class Q extends P { constructor(x, y, z) { super(x, y); this.z = z; } }

{
  // several known layouts
  const list = [];
  for (let i = 0; i < 12; i++) list.push(i % 3 === 0 ? new P(i, i * 0.5) : i % 3 === 1 ? { y: i, x: -i, w: 1 } : new Q(1, 2, i));
  let s = 0, t = '', last;
  for (const o of list) for (const k in o) { s += o[k]; t += k; last = k; }
  check(s, 69, 'sum');
  check(t, 'xyyxwxyz'.repeat(4), 'keys');
  check(last, 'z', 'the last key');
  for (const o of list) for (const k in o) { if (k === 'y') continue; if (k === 'z') break; o[k] = o[k] * 2; }
  check(list.map(o => o.x).join(), '0,-2,2,6,-8,2,12,-14,2,18,-20,2', 'written');
  check(list.map(o => o.y).join(), '0,1,2,1.5,4,2,3,7,2,4.5,10,2', 'left alone');
  let found = '';
  for (const o of list) { let k; for (k in o) if (o[k] > 5) break; found += k + o[k] + ' '; }
  check(found, 'y0 w2 z2 x6 w2 z5 x12 y7 z8 x18 y10 z11 ', 'the key it stopped at');
  // with the key of one in another
  let pairs = '';
  for (let i = 0; i < 5; i++) for (const k in list[i]) pairs += k + list[i + 1][k] + ',';
  check(pairs, 'x-2,y1,y2,x2,wundefined,x6,y1.5,zundefined,x-8,y4,y2,x2,wundefined,', 'the key of another');
}

{
  // known ones, parsed ones and ones without a layout in one list, whose sum gets a text on the way
  const make = [ i => new P(i, i * 65536), i => JSON.parse(`{"y":${i},"x":1}`), i => lost({ x: i, y: 2 }), i => ({ a: i, b: null, c: 'c' }), i => JSON.parse(`{"${i}":5,"b":${i},"a":[${i}]}`), i => Object.create({ up: 1 }, { own: { value: i, enumerable: true }, hidden: { value: 2 } }) ];
  const list = Array.from({ length: 36 }, (_, i) => make[i % 6](i));
  const names = [ 'x,y', 'y,x', 'x,y', 'a,b,c', null, 'own,up' ];
  const read = (list, n) => { let s = 0; for (const o of list) for (const k in o) { s += o[k]; if (n-- === 0) return s; } return s; };
  for (let round = 0; round < 3; round++) {
    list.forEach((o, i) => {
      const got = [], values = [];
      for (const k in o) { got.push(k); values.push(o[k]); }
      check(got.join(), names[i % 6] ?? `${i},b,a`, 'keys of ' + i);
      check(values.join(), [ `${i},${i * 65536}`, `${i},1`, `${i},2`, `${i},,c`, `5,${i},${i}`, `${i},1` ][i % 6], 'values of ' + i);
    });
    check(read(list, 8), 0 + 0 + 1 + 1 + 2 + 2 + 3 + null + 'c', 'a text among numbers');
    check(read(list.filter((_, i) => i % 6 < 3), 1000), 90 * 65539 + 36, 'numbers only');
    fill(20000);
  }
}

{
  // values of several types behind a question
  const rows = JSON.parse('[{"n":1,"t":"a"},{"n":"b","t":2},{"n":null,"t":[1]},{"n":2.5,"t":true}]');
  const sort = list => { let s = 0, t = '', other = 0; for (const o of list) for (const k in o) { const v = o[k]; if (typeof v === 'number') s += v; else if (typeof v === 'string') t += v; else other++; } return s + t + other; };
  const some = [ new P(1, 'p'), new P('q', 2), { x: 3, y: null, z: undefined } ];
  for (let round = 0; round < 3; round++) {
    check(sort(rows), '5.5ab3', 'parsed');
    check(sort(some), '6pq2', 'known');
    check(sort([ ...rows, ...some ]), '11.5abpq5', 'both');
  }
}

{
  // it changes while the loop runs
  const change = (o, f) => { let t = ''; for (const k in o) { t += k + '=' + o[k]; f(o, k); t += '/' + o[k] + ' '; } return t; };
  const make = [ () => ({ a: 1, b: 2, c: 3 }), () => JSON.parse('{"a":1,"b":2,"c":3}'), () => lost({ a: 1, b: 2, c: 3 }) ];
  for (const f of make) for (let round = 0; round < 3; round++) {
    check(change(f(), () => {}), 'a=1/1 b=2/2 c=3/3 ', 'nothing');
    check(change(f(), (o, k) => { o[k] = 'n'; }), 'a=1/n b=2/n c=3/n ', 'written');
    check(change(f(), (o, k) => { delete o[k]; }), 'a=1/undefined b=2/undefined c=3/undefined ', 'deleted');
    check(change(f(), o => { delete o.b; }), 'a=1/1 c=3/3 ', 'deleted before its turn');
    check(change(f(), (o, k) => { if (k === 'a') { delete o.b; o.b = 9; } }), 'a=1/1 b=9/9 c=3/3 ', 'deleted and added');
    check(change(f(), (o, k) => { o['new ' + k] = 1; }), 'a=1/1 b=2/2 c=3/3 ', 'added');
    check(change(f(), (o, k) => { if (k === 'a') Object.defineProperty(o, 'b', { get() { return this.c * 2; }, enumerable: true }); }), 'a=1/1 b=6/6 c=3/3 ', 'a getter');
    check(change(f(), (o, k) => { if (k === 'a') { Object.setPrototypeOf(o, { b: 'up' }); delete o.b; } }), 'a=1/1 b=up/up c=3/3 ', 'inherited meanwhile');
    let o = f(), t = '';
    for (const k in o) { t += k + o[k] + ' '; o = { a: 'x', c: o.c + 1 }; }
    check(t, 'a1 bundefined c5 ', 'another object');
    o = f(), t = '';
    for (const k in o) for (const l in o) { if (k === 'b' && l === 'b') delete o.c; t += k + l + o[l] + ' '; }
    check(t, 'aa1 ab2 ac3 ba1 bb2 ', 'loops in loops');
  }
}

{
  // the same layout with other prototypes, which change
  const up = { u: 1 }, plain = JSON.parse('{"a":1}'), child = Object.create(up), names = o => { let t = ''; for (const k in o) t += k + ' '; return t; };
  child.a = 1;
  for (let round = 0; round < 3; round++) {
    check(names(plain), 'a ', 'plain');
    check(names(child), 'a u ', 'inherited');
    check(names(new P(1, 2)), 'x y ', 'of a class');
    up.v = 2;
    check(names(child), 'a u v ', 'inherited, one more');
    delete up.v;
    P.prototype.late = 1;
    check(names(new P(1, 2)), 'x y late ', 'of a class, one more');
    delete P.prototype.late;
    Object.prototype.all = 1;
    check(names(plain) + names(child) + names(new P(1, 2)) + names(5) + names('ab') + names(null), 'a all a u all x y all all 0 1 all ', 'everywhere');
    delete Object.prototype.all;
    const bare = Object.setPrototypeOf(JSON.parse('{"a":1}'), null);
    check(names(bare), 'a ', 'no prototype');
    check(names(Object.setPrototypeOf(JSON.parse('{"a":1}'), up)), 'a u ', 'another prototype');
    check(names(plain) + names(5) + names('ab'), 'a 0 1 ', 'back to normal');
    if (round) fill(50000);
  }
}

{
  // asked whether they're its own
  const own = (o, other) => { let t = ''; for (const k in o) t += k + +has.call(o, k) + +has.call(other, k) + +Object.hasOwn(o, k) + +(k in other) + ' '; return t; };
  const a = JSON.parse('{"a":1,"b":2}'), b = JSON.parse('{"b":1,"a":2}'), c = JSON.parse('{"b":1}'), d = Object.create({ c: 1 });
  d.a = 1;
  for (let round = 0; round < 2; round++) {
    check(own(a, a), 'a1111 b1111 ', 'of itself');
    check(own(a, b), 'a1111 b1111 ', 'in another order');
    check(own(a, c), 'a1010 b1111 ', 'some');
    check(own(d, a), 'a1111 c0000 ', 'inherited');
    check(own(lost({ a: 1, b: 2 }), c), 'a1010 b1111 ', 'without a layout');
    check(own({ a: 1 }, new P(1, 2)), 'a1010 ', 'known');
    check(own(new P(1, 2), { x: 1 }), 'x1111 y1010 ', 'both known');
  }
  let asked = 0;
  const odd = { a: 1, b: 2, get hasOwnProperty() { if (asked++ === 1) delete this.b; return has; } };
  let t = '';
  for (const k in odd) t += k + odd.hasOwnProperty(k) + ' ';
  check(t, 'atrue bfalse hasOwnPropertytrue ', 'a getter that deletes');
}

{
  // it stops in the middle and goes on
  function* walk(list) { for (const o of list) for (const k in o) { const more = yield k + o[k]; if (more) o[k] = more; yield o[k]; } }
  const list = [ new P(1, 2), JSON.parse('{"a":"t","b":2}'), { b: 5, a: 6 }, lost({ q: 1 }) ], got = [];
  const g = walk(list);
  for (let x = g.next(), n = 0; !x.done; x = g.next(n++ % 4 ? 0 : 'n' + n)) { got.push(x.value); if (n === 5) list[1].c = 7; fill(100); }
  check(got.join(), 'x1,n1,y2,2,at,n5,b2,2,b5,n9,a6,6,q1,n13', 'yield');
  check(JSON.stringify(list), '[{"x":"n1","y":2},{"a":"n5","b":2,"c":7},{"b":"n9","a":6},{"q":"n13"}]', 'yield');
  const later = [];
  for (const o of list) for (const k in o) later.push(() => k + o[k]);
  list[0].x = 'z';
  check(later.map(f => f()).join(), 'xz,y2,an5,b2,c7,bn9,a6,qn13', 'functions of the loop');
}

{
  // lists and texts among them
  const all = [ [ 5, , 7 ], JSON.parse('{"0":1,"1":2}'), 'héy', new Uint8Array([ 8, 9 ]), Object.assign([ 1 ], { extra: 2 }), new String('s'), 5, null, undefined, true, Object.assign(() => 1, { f: 3 }), new Map([ [ 1, 2 ] ]) ];
  for (let round = 0; round < 2; round++) {
    let t = '';
    for (const o of all) { for (const k in o) t += k + o[k] + ' '; t += '.'; }
    check(t, '05 27 .01 12 .0h 1é 2y .08 19 .01 extra2 .0s .....f3 ..', 'anything');
  }
}
