// functions of strict code that are only called have no this
let failed = 0;
const test = (what, want, run) => {
  let got;
  try { got = String(run()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${what}: ${got}, not ${want}`); }
};
function outer() { return typeof this; }
test('of a module', 'undefined', () => outer());

const inner = () => {
  function kind() { return typeof this; }
  function self() { return this; }
  function optional() { return this?.x; }
  function either() { return this || 'none'; }
  function is() { return this === undefined; }
  function read() { return this.x; }
  function write() { this.x = 1; }
  test('typeof', 'undefined', () => kind());
  test('value', 'undefined', () => self());
  test('optional', 'undefined', () => optional());
  test('or', 'none', () => either());
  test('compared', 'true', () => is());
  test('read', 'TypeError', () => read());
  test('written', 'TypeError', () => write());
};
inner();

class A {
  m() {
    function kind() { return typeof this; }
    const held = function () { return this?.constructor.name ?? typeof this; };
    return [ kind(), held(), held.call(this), typeof this ];
  }
}
test('in a method', 'undefined,undefined,A,object', () => new A().m());
if (failed > 0) throw new Error(failed + ' failed');
