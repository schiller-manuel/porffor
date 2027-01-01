// a proxy on the prototype chain sees every property that is added below it
'use strict';

const check = (name, got, want) => {
  if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`);
};

const setA = (o, v) => { o.a = v; };
const setB = (o, v) => { o.b = v; };
const setC = (o, v) => { o.c = v; };

const seen = [];
const spy = (target = {}) => new Proxy(target, {
  set(t, key, value, receiver) {
    seen.push(`${String(key)}=${value}`);
    return Reflect.set(t, key, value, receiver);
  }
});

// cached while no proxy is a prototype anywhere
const plain = { own: 1 };
for (let i = 0; i < 6; i++) setA(Object.create(plain), i);
const first = Object.create(plain);
setA(first, 1);
check('no proxy involved', `${seen.length} ${first.a}`, '0 1');

// a proxy as an ordinary value changes nothing
const holder = Object.create(plain);
setA(holder, spy());
check('proxy as a value', `${seen.length} ${typeof holder.a}`, '0 object');

Object.setPrototypeOf(plain, spy());
const second = Object.create(plain);
setA(second, 2);
check('proxy put behind a cached prototype', `${seen} ${second.a}`, 'a=2 2');

seen.length = 0;
for (let i = 0; i < 6; i++) setB(Object.create(spy()), i);
check('proxy as the prototype', String(seen), 'b=0,b=1,b=2,b=3,b=4,b=5');

seen.length = 0;
class Base { constructor() { this.c = 1; } }
for (let i = 0; i < 6; i++) new Base();
Object.setPrototypeOf(Base.prototype, spy());
check('constructor', `${new Base().c} ${seen}`, '1 c=1');

// refused by the trap
const refuse = Object.create(new Proxy({}, { set: () => false }));
try { setC(refuse, 1); } catch {}
check('trap returning false', Object.hasOwn(refuse, 'c'), false);
