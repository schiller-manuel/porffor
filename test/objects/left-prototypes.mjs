// properties set while compiling on objects whose prototype gets a setter or a proxy when it runs
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const plain1 = { greet() { return 'hi'; } }, log1 = [];
const set1 = (o, v) => { o.p1 = v; };
const make1 = () => { const o = Object.create(plain1); o.a = 1; return o; };
Object.defineProperty(plain1, 'p1', { set(v) { log1.push(v); }, configurable: true });
for (let i = 0; i < 3; i++) set1(make1(), i);
say(log1.join());

const plain2 = { greet() { return 'hi'; } };
let log2 = '';
const set2 = (o, v) => { o.p2 = v; };
const make2 = () => { const o = Object.create(plain2); o.a = 1; return o; };
set2(make2(), 0); set2({ b: 1 }, 1);
Object.setPrototypeOf(plain2, new Proxy({}, { set(t, key, v, receiver) { log2 += key + v; return Reflect.set(t, key, v, receiver); } }));
for (let i = 0; i < 3; i++) set2(make2(), i);
Object.setPrototypeOf(plain2, Object.prototype);
set2(make2(), 5);
say(log2);

const plain3 = { greet() { return 'hi'; } };
let log3 = '';
const o3 = Object.create(plain3);
Object.setPrototypeOf(plain3, new Proxy({}, { set(t, key, v, receiver) { log3 += key + v; return Reflect.set(t, key, v, receiver); }, get(t, key) { return 'g' + key; } }));
o3.a = 1;
say(log3, o3.zz, plain3.yy, o3.greet());

const plain4 = { greet() { return 'hi'; } }, late4 = Date.now() > 5 ? { set b(v) { log4 += 'b' + v; }, get zz() { return 'gz'; } } : null;
let log4 = '';
const o4 = Object.create(plain4);
Object.setPrototypeOf(plain4, late4);
o4.b = 1;
say(log4, o4.zz, plain4.yy, o4.greet(), Object.keys(o4).length);

const want = [
  '0,1,2',
  'a1p20a1p21a1p22',
  'a1 gzz gyy hi',
  'b1 gz undefined hi 0'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
