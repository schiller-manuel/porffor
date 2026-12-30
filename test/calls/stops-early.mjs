// what runs while compiling: lists that change while they are joined, and calls that throw
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const order = [ 1, { toString() { order[2] = 'new'; order.length = 3; return 'o'; } }, 3, 4 ];
say(String(order), order.length);
const t = s => { try { return 'a b'.split(s).length; } catch (e) { return e.constructor.name; } };
say(t(' '), t(Symbol('x')));
let r; try { r = (1.5).toFixed(200); } catch (e) { r = e.constructor.name; } say(r);
try { r = 'x'.repeat(-1); } catch (e) { r = e.constructor.name; } say(r);
try { r = `${Symbol('x')}`; } catch (e) { r = e.constructor.name; } say(r);
try { r = BigInt(1.5); } catch (e) { r = e.constructor.name; } say(r);
try { r = [ 1, 2 ].join(Symbol('x')); } catch (e) { r = e.constructor.name; } say(r);

const want = [
  '1,o,new, 3',
  '2 TypeError',
  'RangeError',
  'RangeError',
  'TypeError',
  'RangeError',
  'TypeError'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
