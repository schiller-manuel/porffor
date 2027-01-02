// proxies as constructors and as prototypes
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const protoOf = Object.getPrototypeOf;
const make = C => new C();

// a function's prototype is writable, so the trap may answer something else
function A() { this.a = 1; }
const log = [];
const other = { other: true };
const P = new Proxy(A, { get(target, key, receiver) {
  log.push(String(key));
  return key === 'prototype' ? other : Reflect.get(target, key, receiver);
} });
for (let i = 0; i < 4; i++) {
  check(protoOf(make(A)), A.prototype, 'target');
  const p = make(P);
  check(p.a, 1, 'field');
  check(protoOf(p), other, 'prototype from the get trap');
}
check([ ...new Set(log) ].join(), 'prototype', 'get trap keys');

const constructed = new Proxy(A, { construct: () => ({ made: 1 }) });
for (let i = 0; i < 3; i++) check(make(constructed).made, 1, 'construct trap');

function F() { this.x = 1; }
const seen = [];
F.prototype = new Proxy({}, { set(target, key, value, receiver) {
  seen.push(key);
  return Reflect.defineProperty(receiver, key, { value: value + 1, writable: true, enumerable: true, configurable: true });
} });
for (let i = 0; i < 3; i++) check(new F().x, 2, 'set trap of a proxy prototype');
check(seen.join(), 'x,x,x', 'set trap calls');
