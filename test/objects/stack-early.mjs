const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')); };
const capture = "captureStackTrace" in Error ? Error.captureStackTrace : () => { throw 1; };
class E1 extends Error { constructor(m) { super(m); this.name = 'E1'; capture(this, E1); } }
say(typeof capture, "stackTraceLimit" in Error, typeof Error.stackTraceLimit, "nothing" in Error);
try { throw new E1('x'); } catch (e) { say(e.name, e.message, e instanceof E1, typeof e.stack); }

const want = [
  'function true number false',
  'E1 x true string'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
