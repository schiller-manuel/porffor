// typed arrays made from lists whose elements are known
const show = x => Object.is(x, -0) ? '-0' : typeof x === 'string' ? JSON.stringify(x) : String(x);
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`); };
const all = x => { const r = []; for (let i = 0; i < x.length; i++) r.push(show(x[i])); return `${x.constructor.name} ${r.join(' ')}`; };
const [ n, one, nothing ] = JSON.parse('[ 5, 1, 0 ]');

const steps = (n, by) => { const list = []; for (let i = 0; i < n; i++) list.push(i * by); return list; };
const bytes = n => new Uint8Array(steps(n, 77));
const signed = n => new Int8Array(steps(n, 77));
const words = n => new Uint32Array(steps(n, -3));
const halves = n => new Float32Array(steps(n, 0.1));
const doubles = n => new Float64Array(steps(n, 0.1));
check('bytes', all(bytes(n)), 'Uint8Array 0 77 154 231 52');
check('signed', all(signed(n)), 'Int8Array 0 77 -102 -25 52');
check('words', all(words(n)), 'Uint32Array 0 4294967293 4294967290 4294967287 4294967284');
check('halves', all(halves(n)), 'Float32Array 0 0.10000000149011612 0.20000000298023224 0.30000001192092896 0.4000000059604645');
check('doubles', all(doubles(n)), 'Float64Array 0 0.1 0.2 0.30000000000000004 0.4');
check('none', all(bytes(nothing)) + bytes(nothing).byteLength, 'Uint8Array 0');
check('many', String(bytes(n * 4000).reduce((x, y) => x + y, 0)), '2549552');
check('buffer', [ words(n).buffer.byteLength, words(n).byteOffset, words(n).byteLength ].join(), '20,0,20');

// every kind of number
const odd = x => {
  const list = [ 1.5, -1.5, 254.5, 255.5, 300, -0, NaN, Infinity, -Infinity, 2 ** 31, 2 ** 32 + 5, -(2 ** 40) - 3, 1e300, 1e-30 ];
  list.push(x);
  return [ new Uint8Array(list), new Int8Array(list), new Uint8ClampedArray(list), new Uint16Array(list), new Int16Array(list), new Int32Array(list), new Uint32Array(list), new Float32Array(list), new Float64Array(list) ];
};
const lines = odd(n).map(all);
check('integers', lines.slice(0, 3).join(', '), 'Uint8Array 1 255 254 255 44 0 0 0 0 0 5 253 0 0 5, Int8Array 1 -1 -2 -1 44 0 0 0 0 0 5 -3 0 0 5, Uint8ClampedArray 2 0 254 255 255 0 0 255 0 255 255 0 255 0 5');
check('wide integers', lines.slice(3, 7).join(', '), 'Uint16Array 1 65535 254 255 300 0 0 0 0 0 5 65533 0 0 5, Int16Array 1 -1 254 255 300 0 0 0 0 0 5 -3 0 0 5, Int32Array 1 -1 254 255 300 0 0 0 0 -2147483648 5 -3 0 0 5, Uint32Array 1 4294967295 254 255 300 0 0 0 0 2147483648 5 4294967293 0 0 5');
check('floats', lines.slice(7).join(', '), 'Float32Array 1.5 -1.5 254.5 255.5 300 -0 NaN Infinity -Infinity 2147483648 4294967296 -1099511627776 Infinity 1.0000000031710769e-30 5, Float64Array 1.5 -1.5 254.5 255.5 300 -0 NaN Infinity -Infinity 2147483648 4294967301 -1099511627779 1e+300 1e-30 5');

// the sign of zero, only floats have it
const zeros = n => { const list = []; for (let i = 0; i < n; i++) list.push(i * -1); return list; };
check('zeros', [ new Float32Array(zeros(n)), new Float64Array(zeros(n)), new Int32Array(zeros(n)) ].map(x => show(x[0])).join(), '-0,-0,0');
class Signs { constructor(x) { this.list = [ x ]; } floats() { return new Float64Array(this.list); } }
const minus = new Signs(one); minus.list.push(n > 1 ? -0 : 1);
check('zeros in a field', all(minus.floats()), 'Float64Array 1 -0');

// holes and what is no number
const gaps = x => { const list = [ x, , 3 ]; list[4] = x; return list; };
check('gaps', `${all(new Uint8Array(gaps(n)))}, ${all(new Float64Array(gaps(n)))}`, 'Uint8Array 5 0 3 0 5, Float64Array 5 NaN 3 NaN 5');
const mixed = x => [ x, undefined, null, true, false, '12', '0x10', 'x', '', ' 7.5 ' ];
check('mixed', `${all(new Uint8ClampedArray(mixed(n)))}, ${all(new Float64Array(mixed(n)))}`, 'Uint8ClampedArray 5 0 0 1 0 12 16 0 0 8, Float64Array 5 NaN 0 1 0 12 16 NaN 0 7.5');
const flags = x => { const list = []; for (let i = 0; i < x; i++) list.push(i % 2 === 0); return new Uint16Array(list); };
check('flags', all(flags(n)), 'Uint16Array 1 0 1 0 1');
const missing = x => { const list = [ undefined ]; for (let i = 0; i < x; i++) list.push(undefined); return new Float32Array(list); };
check('missing', all(missing(n)), 'Float32Array NaN NaN NaN NaN NaN NaN');
const texts = x => { const list = []; for (let i = 0; i < x; i++) list.push(`${i}.5`); return new Float32Array(list); };
check('texts', all(texts(n)), 'Float32Array 0.5 1.5 2.5 3.5 4.5');
// NaN from undefined is a number like any other
const back = x => { const f = new Float64Array(gaps(x)), list = []; let last; for (let i = 0; i < f.length; i++) { list.push(f[i]); last = f[i]; } return [ list.map(y => typeof y).join(), typeof last, list.includes(undefined), list.length ].join(); };
check('back', back(n), 'number,number,number,number,number,number,false,5');

// apart from the list afterwards, both ways
const apart = n => {
  const list = steps(n, 1), x = new Int32Array(list);
  list[0] = 50; list.push(60); x[1] = 70;
  return `${list.join()} ${all(x)}`;
};
check('apart', apart(n), '50,1,2,3,4,60 Int32Array 0 70 2 3 4');
const chosen = (n, x) => { const list = x ? steps(n, 1) : [ 0.5, 1.5 ]; return new Float64Array(list); };
check('chosen', `${all(chosen(n, one))}, ${all(chosen(n, nothing))}`, 'Float64Array 0 1 2 3 4, Float64Array 0.5 1.5');
class Lists { constructor(n) { this.list = steps(n, 2); } bytes() { return new Uint8Array(this.list); } add(x) { this.list.push(x); return this; } }
check('field', all(new Lists(n).add(9).bytes()), 'Uint8Array 0 2 4 6 8 9');

// objects are asked, in order
const log = [];
const speaks = x => ({ valueOf() { log.push(x); return x * 2; } });
check('objects', all(new Uint8Array([ speaks(n), n, speaks(one) ])) + log.join(), 'Uint8Array 10 5 25,1');
const nested = x => all(new Float64Array([ [ x ], [ x, x ], [] ]));
check('nested', nested(n), 'Float64Array 5 NaN 0');
const failing = f => { try { return all(f()); } catch (e) { return e instanceof TypeError ? 'TypeError' : e.message; } };
check('big', failing(() => new Uint8Array([ n, BigInt(n) ])), 'TypeError');
check('symbol', failing(() => new Uint8Array([ n, Symbol() ])), 'TypeError');
check('thrown', failing(() => new Uint8Array([ n, { valueOf() { throw new Error('from valueOf'); } } ])), 'from valueOf');
check('called', failing(() => Uint8Array(steps(n, 1))), 'TypeError');
check('BigInt', all(new BigInt64Array([ BigInt(n), -3n ])), 'BigInt64Array 5 -3');

// lists nobody knows
const known = JSON.parse('{ "list": [ 1, 2.5, null, "4", true ], "object": { "0": 5, "length": 2 }, "text": "3", "length": 3 }');
known.own = steps(n, 3);
check('unknown', `${all(new Uint8Array(known.list))}, ${all(new Uint8Array(known.object))}, ${all(new Uint8Array(known.text))}, ${all(new Uint8Array(known.length))}, ${all(new Uint8Array(known.own))}`, 'Uint8Array 1 2 0 4 1, Uint8Array 5 0, Uint8Array 0 0 0, Uint8Array 0 0 0, Uint8Array 0 3 6 9 12');
const either = x => new Uint8Array(x ? steps(n, 1) : known.length);
check('either', `${all(either(one))}, ${all(either(nothing))}`, 'Uint8Array 0 1 2 3 4, Uint8Array 0 0 0');
const copied = x => { const list = steps(x, 5); known.shared = list; const r = new Uint8Array(list); known.shared.push(1); return `${all(r)}, ${all(new Uint8Array(list))}`; };
check('copied', copied(n), 'Uint8Array 0 5 10 15 20, Uint8Array 0 5 10 15 20 1');
check('ignored', all(new Uint8Array(steps(n, 1), 2, 1)), 'Uint8Array 0 1 2 3 4');
