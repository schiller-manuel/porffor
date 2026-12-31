// accessors and methods of objects that come to the same place as typed arrays with a known length
const later = process.argv.length > 100;
const check = (actual, expected, what) => { if (!Object.is(actual, expected)) throw new Error(`${what}: ${String(actual)} instead of ${String(expected)}`); };

class Getter { get kind() { return later ? 'a' : 'd'; } }
class Own { constructor() { this.n = later ? 1 : 2; } get kind() { return this.n; } }
class Setter { set kind(x) { seen = later ? 0 : x; } }
class Method { kind() { return later ? 'a' : 'm'; } }
let seen = null;

function read(x) {
  if (x.length === 'a') return 1;
  return x.kind;
}
check(read(new Uint8Array(3)), undefined, 'a typed array has no kind');
check(read({ kind: 'a', v: 4 }), 'a', 'a field');
check(read(new Getter()), 'd', 'a getter that needs no this');
check(read(new Own()), 2, 'a getter that needs its this');

function write(x) {
  if (x.length === 'a') return 1;
  x.kind = later ? 1 : 7;
  return x.kind;
}
check(write(new Float64Array(5)), 7, 'a typed array gets a kind');
check(write({ kind: 'a', v: 4 }), 7, 'a field is written');
check(write(new Setter()), undefined, 'a setter without a getter');
check(seen, 7, 'what the setter got');

function call(x) {
  if (x.length === 'a') return 1;
  return x.kind?.();
}
check(call(new Uint8Array(3)), undefined, 'a typed array has no such method');
check(call({ kind: () => 'f' }), 'f', 'a function in a field');
check(call(new Method()), 'm', 'a method');

const each = [ new Int16Array(4), new Getter(), new Uint8Array([ 1, 2 ]), new Own() ];
let text = '';
for (const x of each) { if (x.length !== 4) text += x.kind; else text += x[3]; }
check(text, '0dundefined2', 'in a list of both');
