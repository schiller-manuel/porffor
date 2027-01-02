// arrays that aren't plain keep their constructor, spreadability and inherited elements when they are copied, also when that changes later
const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};
const fails = (name, fn, want) => {
  let got = 'nothing';
  try { fn(); } catch (e) { got = e.name; }
  check(name, got, want);
};
const show = a => {
  let out = a.length + ':';
  for (const k of Object.keys(a)) out += ` ${k}=${String(a[k])}`;
  return out;
};
const slice = a => a.slice(0, 2);
const concat = (a, b) => a.concat(b);
const removed = a => a.splice(0, 1);
const makers = [ [ 'slice', slice ], [ 'concat', a => concat(a, 3) ], [ 'splice', removed ] ];
const each = (name, make, test) => {
  for (const [ kind, run ] of makers) test(`${name}, ${kind}`, run(make()));
};
const plain = (name, got) => check(name, `${got.constructor === Array} ${got instanceof Array} ${got.length > 0}`, 'true true true');

each('before anything changed', () => [ 1, 2 ], plain);

class Sub extends Array { }
each('subclass', () => new Sub(3, 2), (name, got) => check(name, got instanceof Sub, true));
class Back extends Array { static get [Symbol.species]() { return Array; } }
each('subclass with the array species', () => new Back(3, 2), (name, got) => check(name, got instanceof Back, false));

const own = constructor => () => {
  const a = [ 1, 2 ];
  a.constructor = constructor;
  return a;
};
each('own constructor', own({ [Symbol.species]: Sub }), (name, got) => check(name, got instanceof Sub, true));
each('own constructor without a species', own({}), (name, got) => check(name, Array.isArray(got), true));
each('own constructor null species', own({ [Symbol.species]: null }), (name, got) => check(name, Array.isArray(got), true));
each('undefined constructor', own(undefined), (name, got) => check(name, Array.isArray(got), true));
fails('constructor that is no object', () => slice(own(5)()), 'TypeError');
class Filled { constructor() { this.length = 9; this[1] = 'filled'; } }
const intoFilled = (name, run, want) => check(name, show(run(own({ [Symbol.species]: Filled })())), want);
intoFilled('slice into another object', slice, '2: 0=1 1=2 length=2');
intoFilled('concat into another object', a => concat(a, 3), '3: 0=1 1=2 2=3 length=3');
const taken = [ 5, 6, 7, 8 ];
const reuse = own({ [Symbol.species]: function () { return taken; } });
check('slice into an existing array', `${slice(reuse()) === taken} ${show(taken)}`, 'true 2: 0=1 1=2');
check('concat into an existing array', `${concat(reuse(), [ , 4 ]) === taken} ${show(taken)}`, 'true 4: 0=1 1=2 3=4');

const { constructor } = Array.prototype;
Array.prototype.constructor = Sub;
each('replaced constructor', () => [ 1, 2 ], (name, got) => check(name, Object.getPrototypeOf(got) === Sub.prototype, true));
Array.prototype.constructor = constructor;
each('constructor put back', () => [ 1, 2 ], plain);
let asked = 0;
Object.defineProperty(Array.prototype, 'constructor', { get() { asked++; return Sub; }, configurable: true });
each('constructor getter', () => [ 1, 2 ], (name, got) => check(name, Object.getPrototypeOf(got) === Sub.prototype, true));
check('getter calls', asked, 3);
delete Array.prototype.constructor;
Object.prototype.constructor = Sub;
each('inherited constructor', () => [ 1, 2 ], (name, got) => check(name, Object.getPrototypeOf(got) === Sub.prototype, true));
Object.prototype.constructor = Object;
Object.defineProperty(Array.prototype, 'constructor', { value: constructor, writable: true, configurable: true });
each('constructor defined again', () => [ 1, 2 ], plain);

const spreadable = Symbol.isConcatSpreadable;
const lengths = () => `${concat([ 1 ], [ 2, 3 ]).length} ${concat([ 1 ], { length: 4 }).length}`;
check('spreadable', lengths(), '3 2');
Array.prototype[spreadable] = false;
check('arrays not spreadable', lengths(), '2 2');
Array.prototype[spreadable] = undefined;
check('spreadable undefined', lengths(), '3 2');
Array.prototype[spreadable] = 0;
check('spreadable zero', lengths(), '2 2');
delete Array.prototype[spreadable];
check('spreadable again', lengths(), '3 2');
Object.prototype[spreadable] = true;
check('everything spreadable', lengths(), '3 5');
Object.prototype[spreadable] = false;
check('nothing spreadable', lengths(), '2 2');
delete Object.prototype[spreadable];
check('spreadable as before', lengths(), '3 2');
asked = 0;
Object.defineProperty(Array.prototype, spreadable, { get() { asked++; return true; }, configurable: true });
check('spreadable getter', `${lengths()} ${asked}`, '3 2 3');
delete Array.prototype[spreadable];
const loose = Object.setPrototypeOf([ 1, 2 ], null);
check('without a prototype', Array.prototype.concat.call([ 0 ], loose).length, 3);

// elements of the prototypes show through holes, setters there are for assignments only
const inherit = (name, on, want) => {
  let set = 0;
  Object.defineProperty(on, 1, { get: () => 'proto', set() { set++; }, configurable: true });
  const holes = [ 1, , 3 ];
  check(name, [
    show(slice(holes)), show(concat([ 0 ], holes)), show([ ...holes, 4 ]), show(Array.from(holes)), show((([ a, ...rest ]) => rest)(holes)),
    holes.indexOf('proto'), holes.includes('proto'), holes.includes(undefined), set
  ].join('; '), want);
  delete on[1];
};
const inherited = '2: 0=1 1=proto; 4: 0=0 1=1 2=proto 3=3; 4: 0=1 1=proto 2=3 3=4; 3: 0=1 1=proto 2=3; 2: 0=proto 1=3; 1; true; false; 0';
inherit('Array.prototype', Array.prototype, inherited);
inherit('Object.prototype', Object.prototype, inherited);
check('after inherited elements', `${show(slice([ 1, , 3 ]))} ${show([ ...[ , 1 ] ])}`, '2: 0=1 2: 0=undefined 1=1');
