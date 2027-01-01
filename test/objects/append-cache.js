// adding a property through a cached site must still respect what is on the prototype chain
'use strict';

const check = (name, got, want) => {
  if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`);
};
const throwsType = fn => {
  try { fn(); } catch (e) { return e instanceof TypeError; }
  return false;
};

const log = [];
const proto = () => ({ own: 1 });
const make = p => Object.create(p);

// one site per property name, warmed up by the caller
const setA = (o, v) => { o.a = v; };
const setB = (o, v) => { o.b = v; };
const setC = (o, v) => { o.c = v; };
const setD = (o, v) => { o.d = v; };
const setE = (o, v) => { o.e = v; };
const setF = (o, v) => { o.f = v; };
const setG = (o, v) => { o.g = v; };
const setH = (o, v) => { o.h = v; };
const setI = (o, v) => { o.i = v; };
const warm = (set, p) => {
  for (let i = 0; i < 6; i++) {
    const o = make(p);
    set(o, i);
  }
};

{
  const p = proto();
  warm(setA, p);
  Object.defineProperty(p, 'a', { set(v) { log.push(v); }, configurable: true });
  const o = make(p);
  setA(o, 7);
  check('setter added later', log.join() + Object.keys(o).length, '70');
}

{
  const p = proto();
  warm(setB, p);
  Object.defineProperty(p, 'b', { value: 1, writable: false, configurable: true });
  const o = make(p);
  check('read-only added later', throwsType(() => setB(o, 2)), true);
  check('read-only keeps', o.b + ' ' + Object.hasOwn(o, 'b'), '1 false');
}

{
  const p = proto();
  p.c = 'shared';
  warm(setC, p);
  const o = make(p);
  setC(o, 3);
  check('writable data is shadowed', `${o.c} ${p.c} ${Object.hasOwn(o, 'c')}`, '3 shared true');
  Object.defineProperty(p, 'c', { writable: false });
  check('data turned read-only', throwsType(() => setC(make(p), 4)), true);
}

{
  let got = 0;
  const far = { set d(v) { got = v; } };
  const near = Object.create(far, { d: { value: 0, writable: true, configurable: true } });
  warm(setD, near);
  check('near data hides a far setter', got, 0);
  delete near.d;
  const o = make(near);
  setD(o, 5);
  check('delete exposes the far setter', `${got} ${Object.hasOwn(o, 'd')}`, '5 false');
}

{
  const p = proto();
  warm(setE, p);
  let got = 0;
  Object.setPrototypeOf(p, { set e(v) { got = v; } });
  const o = make(p);
  setE(o, 6);
  check('new prototype with a setter', `${got} ${Object.hasOwn(o, 'e')}`, '6 false');
}

{
  const p = proto();
  warm(setF, p);
  for (const seal of [ Object.freeze, Object.seal, Object.preventExtensions ])
    check('not extensible', throwsType(() => setF(seal(make(p)), 1)), true);
}

{
  warm(setG, null);
  warm(setG, Object.prototype);
  let got = 0;
  Object.defineProperty(Object.prototype, 'g', { set(v) { got = v; }, configurable: true });
  const o = make(Object.prototype), n = make(null);
  setG(o, 8);
  setG(n, 9);
  check('setter on Object.prototype', `${got} ${Object.hasOwn(o, 'g')} ${n.g}`, '8 false 9');
  delete Object.prototype.g;
}

{
  const p = proto();
  let calls = 0;
  Object.defineProperty(p, 'i', { set(value) {
    calls++;
    Object.defineProperty(this, 'i', { value, writable: true, enumerable: true, configurable: true });
  } });
  warm(setI, p);
  check('setter that defines the property itself', calls, 6);
}

// some of these sizes leave no room: the object grows, but the same rules hold
for (let n = 0; n < 40; n++) {
  const p = proto();
  const filled = () => {
    const o = make(p);
    for (let i = 0; i < n; i++) o['k' + i] = i;
    return o;
  };
  for (let r = 0; r < 3; r++) {
    const o = filled();
    setH(o, { n });
    check('grown', o.h.n, n);
    for (let i = 0; i < n; i++) check('kept', o['k' + i], i);
  }
  check('grown but not extensible', throwsType(() => setH(Object.preventExtensions(filled()), 1)), true);
  let got = 0;
  Object.defineProperty(p, 'h', { set(v) { got = v; } });
  setH(filled(), n + 1);
  check('setter on a grown object', got, n + 1);
}

// the same through constructors, name/value and width/height share filter bits with builtin accessors
class Item { constructor(name, value) { this.name = name; this.value = value; } }
class Box { constructor(w, h) { this.width = w; this.height = h; } }
for (let i = 0; i < 6; i++) {
  const a = new Item('n' + i, i), b = new Box(i, i + 1);
  check('fields', `${a.name} ${a.value} ${b.width} ${b.height}`, `n${i} ${i} ${i} ${i + 1}`);
}
let widths = 0;
Object.defineProperty(Box.prototype, 'width', { set(v) { widths += v; } });
const box = new Box(5, 6);
check('setter for a field', `${widths} ${Object.keys(box)}`, '5 height');
