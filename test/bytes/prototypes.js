// typed arrays with a prototype of their own: what one of them gets no other one with the same prototype has
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };
const throws = (f, type, what) => {
  try { f(); } catch (e) { eq(e instanceof type, true, what + ' (' + e + ')'); return; }
  throw new Error(what + ': did not throw');
};
const keysOf = x => Reflect.ownKeys(x).map(String).join();

class Bytes extends Uint8Array {
  get first() { return this[0]; }
  set first(x) { this[0] = x; }
  sum() { let n = 0; for (const x of this) n += x; return n; }
}
Bytes.prototype.label = 'bytes';
class More extends Bytes {
  sum() { return super.sum() + 1000; }
}
class Noted extends Uint8Array {
  note = 'none';
  constructor(n) { super(n); this.made = n; }
}
const other = { label: 'other', sum() { return -1; }, first: 7 };

{
  const a = new Bytes([ 1, 2, 3 ]), b = new Bytes([ 4, 5, 6 ]), c = Object.setPrototypeOf(new Uint8Array([ 7, 8, 9 ]), Bytes.prototype);
  const all = () => [ a, b, c ].map(x => `${x.label} ${x.first} ${x.sum()} ${keysOf(x)} ${Object.getPrototypeOf(x) === Bytes.prototype} ${Object.isExtensible(x)} ${'extra' in x}`).join(';');
  const start = 'bytes 1 6 0,1,2 true true false;bytes 4 15 0,1,2 true true false;bytes 7 24 0,1,2 true true false';
  eq(all(), start, 'start');
  b.extra = 1;
  eq(all(), start.replace('15 0,1,2 true true false', '15 0,1,2,extra true true true'), 'own property');
  delete b.extra;
  eq(all(), start, 'deleted');
  b.label = 'mine';
  eq(all(), start.replace('bytes 4 15 0,1,2', 'mine 4 15 0,1,2,label'), 'in front of the prototype');
  delete b.label;
  Object.defineProperty(c, 'first', { get() { return 'got'; }, configurable: true });
  eq(all(), start.replace('bytes 7 24 0,1,2', 'bytes got 24 0,1,2,first'), 'own getter');
  delete c.first;
  a.first = 41;
  eq(all(), start.replace('bytes 1 6', 'bytes 41 46'), 'setter');
  a.first = 1;
  Object.preventExtensions(a);
  eq(all(), start.replace('true true', 'true false'), 'not extensible');
  throws(() => { 'use strict'; a.extra = 1; }, TypeError, 'property of one that is not extensible');
  throws(() => Object.setPrototypeOf(a, other), TypeError, 'prototype of one that is not extensible');
  eq(Object.setPrototypeOf(a, Bytes.prototype), a, 'the same prototype again');
  Object.setPrototypeOf(b, other);
  eq([ b.label, b.first, b.sum(), b instanceof Bytes, b instanceof Uint8Array, b[1] ].join(), 'other,7,-1,false,false,5', 'another prototype');
  eq([ a.label, c.label, c.sum(), c instanceof Bytes ].join(), 'bytes,bytes,24,true', 'the others then');
  Object.setPrototypeOf(b, null);
  eq([ b.label, b.sum, Object.getPrototypeOf(b), b[2] ].join(), ',,,6', 'none');
  Object.setPrototypeOf(b, Bytes.prototype);
  Object.setPrototypeOf(c, More.prototype);
  eq([ a.sum(), b.sum(), c.sum() ].join(), '6,15,1024', 'back again');
  Object.setPrototypeOf(c, Uint8Array.prototype);
  eq([ a.label, b.label, c.label, c.length, c.join() ].join(), 'bytes,bytes,,3,7,8,9', 'as it was made');
}

// one site, all kinds of receivers, while their prototypes change
{
  const label = x => x.label, sum = x => x.sum, first = x => x.first, none = x => x.nothing, own = x => x.own, at = (x, key) => x[key];
  const grows = Object.setPrototypeOf(new Uint8Array(new ArrayBuffer(2, { maxByteLength: 8 })), Bytes.prototype);
  const owner = new Bytes(1);
  owner.own = 'yes';
  const wide = Object.setPrototypeOf(new Float64Array([ 1.5 ]), Bytes.prototype);
  const list = [ new Bytes([ 1 ]), new More([ 2 ]), new Uint8Array([ 3 ]), Object.setPrototypeOf(new Uint8Array([ 4 ]), other), grows, owner, new Bytes([ 5 ]), wide, Object.create(Bytes.prototype), { label: 'plain', own: 1 }, new Bytes([ 6 ]) ];
  const look = f => {
    let out = '';
    for (let round = 0; round < 3; round++) {
      out = '';
      for (const x of list) out += (typeof f(x) === 'function' ? f(x).call([ round ]) : f(x)) + ' ';
    }
    return out.trim();
  };
  const firsts = [ ...list ];
  firsts.splice(8, 1);
  eq(look(label), 'bytes bytes undefined other bytes bytes bytes bytes bytes plain bytes', 'labels');
  eq(firsts.map(first).join(), '1,2,,7,0,0,5,1.5,,6', 'getter');
  eq(look(own), 'undefined undefined undefined undefined undefined yes undefined undefined undefined 1 undefined', 'own');
  eq(look(none), list.map(() => 'undefined').join(' '), 'missing');
  eq(list.map(x => typeof sum(x)).join(), 'function,function,undefined,function,function,function,function,function,function,undefined,function', 'methods');
  Bytes.prototype.label = 'changed';
  eq(look(label), 'changed changed undefined other changed changed changed changed changed plain changed', 'changed value');
  More.prototype.label = 'more';
  eq(look(label), 'changed more undefined other changed changed changed changed changed plain changed', 'nearer value');
  Uint8Array.prototype.nothing = 'something';
  eq(look(none), 'something something something undefined something something something something something undefined something', 'added to Uint8Array.prototype');
  delete Uint8Array.prototype.nothing;
  delete Bytes.prototype.label;
  eq(look(label), 'undefined more undefined other undefined undefined undefined undefined undefined plain undefined', 'deleted value');
  Object.defineProperty(Bytes.prototype, 'label', { get() { return 'got ' + this.length; }, configurable: true });
  list.splice(8, 1);
  eq(look(label), 'got 1 more undefined other got 2 got 1 got 1 got 1 plain got 1', 'getter instead');
  delete More.prototype.label;
  delete Bytes.prototype.label;
  Bytes.prototype.label = 'bytes';

  // numbers never come from the prototype
  Bytes.prototype['1.5'] = Bytes.prototype['-0'] = Bytes.prototype[9] = 'wrong';
  Bytes.prototype['01'] = 'right';
  for (let i = 0; i < 3; i++) for (const key of [ '1.5', '-0', 9, '9', 'NaN' ]) eq(at(list[0], key), undefined, 'key ' + key);
  eq(at(list[0], '01'), 'right', 'no number');
  eq(list[0]['1.5'], undefined, 'written out');
  for (const key of [ '1.5', '-0', 9, '01' ]) delete Bytes.prototype[key];
}

// writes: each gets its own
{
  const list = [];
  for (let i = 0; i < 50; i++) list.push(i % 3 === 0 ? new Bytes(2) : i % 3 === 1 ? new More(2) : Object.setPrototypeOf(new Uint8Array(2), other));
  for (let i = 0; i < 50; i++) if (i % 2 === 0) list[i].id = i;
  for (let i = 0; i < 50; i++) {
    eq(list[i].id, i % 2 === 0 ? i : undefined, 'id ' + i);
    eq(list[i].label, i % 3 === 2 ? 'other' : 'bytes', 'label ' + i);
    eq(keysOf(list[i]), i % 2 === 0 ? '0,1,id' : '0,1', 'keys ' + i);
  }
  const symbol = Symbol('s');
  list[1][symbol] = 5;
  eq(list[1][symbol] + ' ' + list[4][symbol], '5 undefined', 'symbol');
  const frozen = Object.setPrototypeOf(new Uint8Array(1), Object.freeze({ fixed: 1 })), beside = Object.setPrototypeOf(new Uint8Array(1), Object.getPrototypeOf(frozen));
  throws(() => { 'use strict'; frozen.fixed = 2; }, TypeError, 'read-only in the prototype');
  frozen.free = 3;
  eq([ frozen.fixed, frozen.free, beside.fixed, beside.free ].join(), '1,3,1,', 'beside a frozen prototype');
}
{
  const a = new Noted(2), b = new Noted(3);
  a.note = 'some';
  eq([ a.note, a.made, b.note, b.made, keysOf(b) ].join(), 'some,2,none,3,0,1,2,note,made', 'fields');
  let names = '';
  for (const key in b) names += key + ' ';
  eq(names, '0 1 2 note made ', 'for in');
  eq(JSON.stringify(b), '{"0":0,"1":0,"2":0,"note":"none","made":3}', 'as JSON');
}

// what they are made from keeps the prototype
{
  const a = new More([ 3, 1, 2 ]);
  for (const x of [ a.subarray(1), a.slice(1), a.map(x => x), a.filter(() => true), More.from([ 1 ]), More.of(1, 2) ]) eq([ x instanceof More, x.label, x.sum() > 1000, keysOf(x) === [ ...x.keys() ].join() ].join(), 'true,bytes,true,true', 'made from another');
  eq(a.toSorted() instanceof More, false, 'toSorted');
}

// loops of prototypes
{
  const view = new Uint8Array(1), child = Object.create(view), grandchild = Object.create(child);
  throws(() => Object.setPrototypeOf(view, child), TypeError, 'loop');
  throws(() => Object.setPrototypeOf(view, grandchild), TypeError, 'longer loop');
  throws(() => Object.setPrototypeOf(view, view), TypeError, 'itself');
  const a = {}, b = Object.create(a), c = Object.create(b);
  throws(() => Object.setPrototypeOf(a, c), TypeError, 'loop of objects');
  throws(() => Object.setPrototypeOf(a, a), TypeError, 'object itself');
  eq(Reflect.setPrototypeOf(a, c), false, 'Reflect.setPrototypeOf');
  Object.setPrototypeOf(c, null);
  eq(Object.setPrototypeOf(a, c), a, 'no loop any more');
  eq(Object.getPrototypeOf(a), c, 'its prototype');
  const list = [];
  eq(Object.getPrototypeOf(Object.setPrototypeOf(view, Object.create(list))) instanceof Array, true, 'array in the chain');
  throws(() => Object.setPrototypeOf(list, view), TypeError, 'loop through an array');
  throws(() => Object.setPrototypeOf(Object.prototype, {}), TypeError, 'Object.prototype');
}

// many prototypes, few views of each
{
  const kept = [];
  for (let i = 0; i < 3000; i++) {
    const proto = { id: i, half() { return this.id / 2 + this[0]; } };
    for (let j = 0; j < 3; j++) {
      const x = Object.setPrototypeOf(new Uint8Array([ j ]), proto);
      if (i % 100 === 0) kept.push(x);
      if (x.id !== i || x.half() !== i / 2 + j) throw new Error('prototype ' + i);
    }
  }
  for (let i = 0; i < kept.length; i++) eq(kept[i].half(), Math.floor(i / 3) * 50 + i % 3, 'kept ' + i);
}

console.log('ok');
