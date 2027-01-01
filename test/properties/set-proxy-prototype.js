// proxies can only see assignments to other objects once one is a prototype
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};

let log = [];
const proxy = new Proxy({}, { set(target, key, value, receiver) { log.push(key); return Reflect.set(target, key, value, receiver); } });
class Base {}
class Sub extends Base {}
const before = new Sub(), plain = {};
const add = (o, key) => o[key] = 1;

// none is
before.a = 1;
add(before, 'b');
check(log.join() + Object.keys(before), 'a,b', 'no proxy prototype');

// the prototype of an existing object's prototype
Object.setPrototypeOf(Base.prototype, proxy);
before.c = 1;
add(before, 'd');
before.a = 2;
check(log.join(), 'c,d', 'existing object');
check(Object.keys(before).join(), 'a,b,c,d', 'keys of the existing object');

// the other ways to get one
const objects = { new: new Sub(), create: Object.create(proxy), literal: { __proto__: proxy }, assigned: {}, array: [], func() {} };
objects.assigned.__proto__ = proxy;
Object.setPrototypeOf(objects.array, proxy);
Reflect.setPrototypeOf(objects.func, proxy);
for (const name in objects) {
  log = [];
  objects[name].e = 1;
  add(objects[name], 'f');
  check(log.join(), 'e,f', name);
  check(Object.keys(objects[name]).join(), 'e,f', 'keys of ' + name);
}

// objects without one in their chain
log = [];
plain.a = 1;
add(plain, 'b');
check(log.length + Object.keys(plain).join(), '0a,b', 'plain object');
