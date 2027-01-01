// direct eval and with only matter for the fields of functions they are in
function check(name, actual, expected) {
  if (actual !== expected) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}

// one somewhere else
check('eval', eval('1 + 1'), 2);
function Pair(a, b) { this.a = a; this.b = b; }
let sum = 0;
for (let i = 0; i < 100; i++) {
  const pair = new Pair(i, new Pair(i + 1, null));
  sum += pair.a + pair.b.a;
  check('null', pair.b.b, null);
}
check('pairs', sum, 10000);

// evaluated code can keep a function that writes a variable, called by a setter between two fields
let write;
function Hooked(a, b) {
  eval('write = v => { b = v; }');
  this.a = a;
  this.b = b;
}
for (let i = 0; i < 100; i++) {
  if (i === 50) Object.defineProperty(Hooked.prototype, 'a', { set(v) { write(v * 2); }, configurable: true });
  const hooked = new Hooked(i, -1);
  check('hooked ' + i, hooked.b, i < 50 ? -1 : i * 2);
  check('own ' + i, Object.keys(hooked).join(), i < 50 ? 'a,b' : 'b');
}

// or declare one between a function and the one it is from
let change;
function outer(x) {
  return function Inner(y) {
    eval('var x = y + 1; change = v => { x = v; }');
    this.first = x;
    this.second = y;
    this.third = x;
  };
}
const Inner = outer('outer');
for (let i = 0; i < 100; i++) {
  if (i === 50) Object.defineProperty(Inner.prototype, 'second', { set(v) { change(v * 10); }, configurable: true });
  const inner = new Inner(i);
  check('inner ' + i, inner.first + ',' + inner.second + ',' + inner.third, i < 50 ? (i + 1) + ',' + i + ',' + (i + 1) : (i + 1) + ',undefined,' + i * 10);
}

// a scope object can have a variable's name, and get it by a setter
const names = { b: 'names' };
function Within(a, b) {
  with (names) {
    this.a = a;
    this.b = b;
    this.c = c;
  }
  this.d = b;
}
var c = 'global';
Object.defineProperty(Within.prototype, 'a', { set(v) { if (v % 2) names.c = v; else delete names.c; }, configurable: true });
for (let i = 0; i < 100; i++) {
  const within = new Within(i, 'param');
  check('within ' + i, within.b + ',' + within.c + ',' + within.d, 'names,' + (i % 2 ? i : 'global') + ',param');
}
