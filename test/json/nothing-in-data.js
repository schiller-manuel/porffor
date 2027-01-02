// data from a text can have null where the program expects an object: reading, writing and calling say so like Node does
const input = JSON.parse('{"rows":[{"a":1,"list":[1,2]},null,{"a":{"b":2},"list":null}],"none":null,"text":"abc"}');
const many = process.argv.length > 50;
const said = f => { try { return `gave ${String(f())}`; } catch (e) { return `${e.constructor.name}: ${e.message}`; } };
const equal = (got, expected, what) => { if (got !== expected) throw new Error(`${what}: ${got} instead of ${expected}`); };

function name(x) { let n = 0; for (let i = 0; i < 3; i++) n += x.a; return n; }
function write(x) { for (let i = 0; i < 3; i++) x.a = i; return x.a; }
function at(x, k) { let n; for (let i = 0; i < 3; i++) n = x[k]; return n; }
function put(x, k) { for (let i = 0; i < 3; i++) x[k] = i; return x[k]; }
function size(x) { let n = 0; for (let i = 0; i < 3; i++) n += x.length; return n; }
function inner(x) { let n = 0; for (let i = 0; i < 2; i++) n += x.a.b; return n; }
function first(x) { let n = 0; for (let i = 0; i < 2; i++) n += x.list[0]; return n; }

const [full, none, half] = input.rows;
for (const [x, k] of [[none, 'an item'], [input.none, 'a property'], [input.missing, 'a missing one']]) {
  const nil = String(x);
  equal(said(() => name(x)), `TypeError: Cannot read properties of ${nil} (reading 'a')`, `${k}: read`);
  equal(said(() => write(x)), `TypeError: Cannot set properties of ${nil} (setting 'a')`, `${k}: write`);
  equal(said(() => at(x, 0)), `TypeError: Cannot read properties of ${nil} (reading '0')`, `${k}: read at 0`);
  equal(said(() => at(x, 'some')), `TypeError: Cannot read properties of ${nil} (reading 'some')`, `${k}: read by key`);
  equal(said(() => put(x, 1)), `TypeError: Cannot set properties of ${nil} (setting '1')`, `${k}: write at 1`);
  equal(said(() => put(x, 'some')), `TypeError: Cannot set properties of ${nil} (setting 'some')`, `${k}: write by key`);
  equal(said(() => size(x)), `TypeError: Cannot read properties of ${nil} (reading 'length')`, `${k}: length`);
  equal(said(() => x.a.b), `TypeError: Cannot read properties of ${nil} (reading 'a')`, `${k}: read twice`);
  equal(said(() => x.a()), `TypeError: Cannot read properties of ${nil} (reading 'a')`, `${k}: call`);
  equal(said(() => { const { a } = x; return a; }).slice(0, 10), 'TypeError:', `${k}: destructure`);
  equal(said(() => x?.a), 'gave undefined', `${k}: optional`);
}
equal(said(() => inner(full)), 'gave NaN', 'property of a number');
equal(said(() => inner(half)), 'gave 4', 'property of an object');
equal(said(() => inner({ a: input.none })), `TypeError: Cannot read properties of null (reading 'b')`, 'property of null in an object');
equal(said(() => first(full)), 'gave 2', 'list');
equal(said(() => first(half)), `TypeError: Cannot read properties of null (reading '0')`, 'list that is null');

// what came before the error happened
const log = [];
const key = k => { log.push(k); return k; };
const value = v => { log.push(v); return v; };
equal(said(() => input.rows[1][key('k')]), `TypeError: Cannot read properties of null (reading 'k')`, 'key first');
equal(said(() => { input.rows[1][key('w')] = value(1); }), `TypeError: Cannot set properties of null (setting 'w')`, 'key and value first');
equal(said(() => { input.rows[1].w = value(2); }), `TypeError: Cannot set properties of null (setting 'w')`, 'value first');
equal(said(() => { input.rows[1].w += value(3); }), `TypeError: Cannot read properties of null (reading 'w')`, 'read before the value');
equal(log.join(), 'k,w,1,2', 'order');

// a loop that meets null halfway keeps what it did
let sum = 0;
equal(said(() => { for (const row of input.rows) sum += row.a; }), `TypeError: Cannot read properties of null (reading 'a')`, 'loop');
equal(sum, 1, 'sum until null');
if (many) console.log(input);
