// writes checked at the site in a program with proxies, which code without them is compiled apart from
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};

let log = [];
const handler = { set(target, key, value, receiver) { log.push(key); return Reflect.set(target, key, value, receiver); } };
const set = (o, v) => o.v = v;

// receivers and prototypes at one site
{
  const target = { v: 0 }, p = new Proxy(target, handler);
  class P { constructor() { this.a = 1; } }
  Object.setPrototypeOf(P.prototype, new Proxy({}, handler));
  for (let i = 0; i < 30; i++) {
    const plain = { v: 0 }, empty = {}, child = new P();
    log = [];
    check(set(p, i) + set(plain, i) + set(empty, i), i * 3, 'value');
    check(target.v + plain.v + empty.v, i * 3, 'written');
    check(log.join(), 'v', 'one trap');
    set(child, i);
    check(log.join(), 'v,v', 'trap on the prototype');
    check(child.v, i, 'reached the object');
    set(child, i + 1);
    check(log.length + child.v, i + 3, 'own data does not reach the prototype');
  }
}

// a prototype becomes a proxy after a site cached that the key gets added
{
  const base = { a: 1 };
  for (let i = 0; i < 30; i++) { const o = Object.create(base); set(o, i); check(o.v, i, 'added'); }
  Object.setPrototypeOf(base, new Proxy({}, { set() { log.push('late'); return true; } }));
  log = [];
  for (let i = 0; i < 30; i++) { const o = Object.create(base); set(o, i); check(Object.keys(o).length, 0, 'trapped'); }
  check(log.length, 30, 'late proxy');
}

// setters next to proxies
{
  class S { set v(x) { this.w = x; } }
  const s = new S(), p = new Proxy(new S(), {});
  for (let i = 0; i < 30; i++) { set(s, i); set(p, i); set({ v: 1 }, i); }
  check(s.w + p.w, 58, 'setter');
}
