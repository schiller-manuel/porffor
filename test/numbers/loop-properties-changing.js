// properties in number loops whose values, objects or elements change while they run
const failed = [];
const is = (name, value, expected) => {
  if (!Object.is(value, expected)) failed.push(`${name}: ${String(value)}, expected ${String(expected)}`);
};
const any = [ x => x, x => x ][Date.now() > 0 ? 0 : 1];
const text = x => JSON.stringify(x);

// the element that isn't a number comes late, so everything before it has to be written
const total = s => {
  for (s.i = 0; s.i < s.list.length; s.i++) s.sum += s.list[s.i];
  return s;
};
is('late text', text(total({ i: 0, sum: 0, list: [ 1, 2, 3, 'a', 4 ] })), '{"i":5,"sum":"6a4","list":[1,2,3,"a",4]}');
is('late hole', total({ i: 0, sum: 0, list: [ 1, 2, , 4 ] }).sum, NaN);
is('late object', total({ i: 0, sum: 0, list: [ 1, 2, { valueOf: () => 10 }, 4 ] }).sum, 17);
is('sum was text', total({ i: 0, sum: 'a', list: [ 1, 2 ] }).sum, 'a12');
is('sum was missing', total({ list: [ 1, 2 ] }).sum, NaN);
const strange = { i: 0, sum: 0, list: [ 1, 2, 3, 4 ] };
strange.list[2] = { valueOf() { strange.sum = 1000; strange.i = 3; return 5; } };
is('changed by an element', text(total(strange)), '{"i":4,"sum":8,"list":[1,2,{},4]}');

// numbers that leave the integers
const grow = (o, n) => { for (let i = 0; i < n; i++) o.x = o.x * 3 + 1; return o.x; };
is('large', grow({ x: 1 }, 50), 1.0768469815377789e+24);
const wrap = (o, n) => { for (let i = 0; i < n; i++) o.x = (o.x * 31 + i) | 0; return o.x; };
is('wrapped', wrap({ x: 7 }, 20), -1011389807);
const negate = (o, n) => { for (let i = 0; i < n; i++) o.x = -o.x; return o.x; };
is('negative zero', negate({ x: 0 }, 3), -0);
is('zero', negate({ x: 0 }, 4), 0);
is('not a number', negate({ x: NaN }, 3), NaN);
const up = (o, n) => { for (let i = 0; i < n; i++) o.x++; return o.x; };
is('up from half', up({ x: 0.5 }, 3), 3.5);
is('up from the last integer', up({ x: 2 ** 53 - 2 }, 5), 2 ** 53);
is('up from text', up({ x: '7' }, 3), 10);
is('up from true', up({ x: true }, 3), 4);
is('up a bigint', up({ x: 5n }, 3), 8n);
is('up once from text', up({ x: '7' }, 0), '7');

// flags
const flags = (o, list) => {
  for (let i = 0; i < list.length; i++) {
    if (list[i] > 2) o.large = true;
    o.last = list[i] === 5;
  }
  return o;
};
is('flags', text(flags({ large: false, last: false }, [ 1, 2, 3, 5 ])), '{"large":true,"last":true}');
is('flags, none', text(flags({ large: false, last: true }, [ 1, 2 ])), '{"large":false,"last":false}');
is('flags of numbers', text(flags({ large: 0, last: 0 }, [ 1, 5 ])), '{"large":true,"last":true}');
is('flags of texts', text(flags({ large: 'no', last: 'no' }, [ 3, 1 ])), '{"large":true,"last":false}');
is('flags without a loop', text(flags({ large: 0, last: 0 }, [])), '{"large":0,"last":0}');

// written in a branch only
const rare = (o, list) => {
  for (let i = 0; i < list.length; i++) {
    if (list[i] < 0) continue;
    if (list[i] > o.best) { o.best = list[i]; o.at = i; }
  }
  return o;
};
is('best', text(rare({ best: 0, at: -1 }, [ 3, -1, 7, 2, 7 ])), '{"best":7,"at":2}');
is('best, never', text(rare({ best: 10, at: null }, [ 3, -1, 7 ])), '{"best":10,"at":null}');
is('best, once', text(rare({ best: 0, at: null }, [ 3, 1 ])), '{"best":3,"at":0}');
is('best, added', text(rare({ best: 0 }, [ 3, 5 ])), '{"best":5,"at":1}');
is('best, not added', text(rare({ best: 9 }, [ 3, 5 ])), '{"best":9}');

// loops in loops
const grid = o => {
  for (let y = 0; y < o.height; y++) {
    o.rows++;
    for (let x = 0; x < o.width; x++) {
      o.sum += o.cells[y * o.width + x];
      if (o.cells[y * o.width + x] === 4) { o.fours++; break; }
    }
  }
  return `${o.rows} ${o.sum} ${o.fours}`;
};
is('grid', grid({ width: 3, height: 2, rows: 0, sum: 0, fours: 0, cells: [ 1, 2, 3, 4, 5, 6 ] }), '2 10 1');
is('grid of bytes', grid({ width: 3, height: 2, rows: 0, sum: 0, fours: 0, cells: new Uint8Array([ 1, 2, 3, 5, 4, 6 ]) }), '2 15 1');
is('grid with text', grid({ width: 3, height: 2, rows: 0, sum: 0, fours: 0, cells: [ 1, 2, 3, 'a', 5, 6 ] }), '2 6a56 0');
is('grid too small', grid({ width: 3, height: 2, rows: 0, sum: 0, fours: 0, cells: [ 1, 2, 3, 5 ] }), '2 NaN 0');
const chain = (s, at, limit) => {
  let best = 0, left = 16;
  do {
    let n = 0;
    while (n < 8 && s.window[at + n] === s.window[s.start + n]) n++;
    if (n > best) { s.match = at; best = n; if (n >= s.nice) break; }
  } while ((at = s.prev[at & s.mask]) > limit && --left !== 0);
  return best;
};
const window = new Uint8Array(64).map((x, i) => i % 7 === 0 ? 1 : i % 5), prev = new Uint16Array(64).map((x, i) => i > 3 ? i - 3 : 0);
for (const nice of [ 2, 4, 8, 100 ]) {
  const s = { window, prev, mask: 63, start: 40, match: -1, nice }, plain = { ...s, window: [ ...window ], prev: [ ...prev ] };
  is(`chain ${nice}`, chain(s, 37, 0), chain(plain, 37, 0));
  is(`chain ${nice}, match`, s.match, plain.match);
}

// elements written through a property, also behind the end
const push = (o, n) => { for (let i = 0; i < n; i++) o.items[o.n++] = i * o.scale; return o; };
is('push', text(push({ items: [], n: 0, scale: 2 }, 5)), '{"items":[0,2,4,6,8],"n":5,"scale":2}');
is('push from the middle', text(push({ items: [ 9, 9, 9 ], n: 1, scale: 0.5 }, 4)), '{"items":[9,0,0.5,1,1.5],"n":5,"scale":0.5}');
is('push into bytes', [ ...push({ items: new Uint8Array(3), n: 0, scale: 100 }, 5).items ].join(), '0,100,200');
is('push over texts', text(push({ items: [ 'a', 'b', 'c' ], n: 1, scale: 1 }, 1).items), '["a",0,"c"]');
const swap = (o, n) => {
  for (let i = 0; i < n; i++) {
    const x = o.a[i];
    o.a[i] = o.b[i];
    o.b[i] = x;
  }
  return o;
};
is('swap', text(swap({ a: [ 1, 2 ], b: [ 3, 4 ] }, 2)), '{"a":[3,4],"b":[1,2]}');
const same = [ 1, 2, 3 ];
is('swap with itself', text(swap({ a: same, b: same }, 3)), '{"a":[1,2,3],"b":[1,2,3]}');
const shift = (o, n) => { for (let i = 0; i < n; i++) o.to[i + 1] = o.from[i]; return o.to; };
is('shift in one array', text(shift({ from: same, to: same }, 3)), '[1,1,1,1]');

// the object or the array is another one in each iteration
const list = [ { x: 1, next: null }, { x: 2, next: null }, { x: 3, next: null } ];
list[0].next = list[1];
list[1].next = list[2];
const walk = o => { let sum = 0; for (; o !== null; o = o.next) sum += o.x; return sum; };
is('walk', walk(list[0]), 6);
const each = (list, n) => { for (let i = 0; i < n; i++) { const o = list[i]; o.x += i; } };
each(list, 3);
is('of elements', list.map(x => x.x).join(), '1,3,5');
const turns = (a, b, n) => {
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += a.x;
    a.x = i;
    const c = a;
    a = b;
    b = c;
  }
  return sum;
};
is('turns', turns({ x: 10 }, { x: 20 }, 5), 30 + 0 + 1 + 2);
const next = o => { let sum = 0; for (let i = 0; i < 3; i++) { sum += o.now[i]; o.now = o.then; } return sum; };
is('another array', next({ now: [ 1, 2, 3 ], then: [ 10, 20, 30 ] }), 51);
const inner = o => { for (let i = 0; i < 3; i++) o.p.x += o.p.y; return o.p.x; };
is('of a property', inner({ p: { x: 1, y: 2 } }), 7);
const replaced = o => { for (let i = 0; i < 3; i++) { o.p.x += 1; if (i === 1) o.p = o.q; } return o; };
is('of a changed property', text(replaced({ p: { x: 1 }, q: { x: 10 } })), '{"p":{"x":11},"q":{"x":10}}'.replace('"q":{"x":10}', '"q":{"x":11}'));

// known at compile time
const Size = Object.freeze({ width: 4, height: 3, square: false });
let area = 0;
const measure = n => { for (let i = 0; i < n; i++) if (!Size.square) area += Size.width * Size.height; };
measure(3);
is('constants', area, 36);

// in a function that runs in its own loop
const bits = {
  hold: 0, bits: 0, at: 0, data: new Uint8Array([ 0b10110100, 0b01101001, 0xff ]),
  take(n) {
    while (this.bits < n) {
      this.hold |= this.data[this.at++] << this.bits;
      this.bits += 8;
    }
    const x = this.hold & (1 << n) - 1;
    this.hold >>>= n;
    this.bits -= n;
    return x;
  }
};
is('bits', [ 3, 4, 1, 5, 11 ].map(n => bits.take(n)).join(), '4,6,1,9,2043');
is('bits left', `${bits.hold} ${bits.bits} ${bits.at}`, '0 0 3');
is('bits behind the end', bits.take(4), 0);

// with any values
is('of a number', up(any(5), 3), undefined);
is('of a text', up(any('abc'), 0), undefined);
is('length of a property', (o => { let n = 0; for (let i = 0; i < 3; i++) n += o.text.length; return n; })({ text: 'four' }), 12);

if (failed.length > 0) throw new Error(failed.join('\n'));
console.log('ok');
