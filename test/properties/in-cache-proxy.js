const check = (got, want, what) => { if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want)); };

// proxies as the object and in the prototype chain
let asked = '';
const proxy = new Proxy({ x: 1 }, { has(target, key) { asked += key; return key === 'y'; } });
const child = Object.create(proxy), own = Object.create(proxy, { x: { value: 1, enumerable: true, writable: true, configurable: true } });
const plain = new Proxy({ x: 1 }, {});
const x = o => 'x' in o, y = o => 'y' in o;
for (let i = 0; i < 20; i++) {
  asked = '';
  check(x(proxy), false, 'x in proxy');
  check(y(proxy), true, 'y in proxy');
  check(x(child), false, 'x in child');
  check(y(child), true, 'y in child');
  check(x(own), true, 'x in own');
  check(y(own), true, 'y in own');
  check(asked, 'xyxyy', 'traps');
  check(x(plain), true, 'x in a proxy without traps');
  check(y(plain), false, 'y in a proxy without traps');
  check(x({ x: 1 }), true, 'x in a plain object');
  check(y({ x: 1 }), false, 'y in a plain object');
}
