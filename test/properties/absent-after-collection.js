// what texts, numbers, symbols, arrays and functions lack: places that read it remember that over collections, and have to
// forget it when a prototype gets the name
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const show = x => typeof x === 'function' ? 'function' : Array.isArray(x) ? `[${x}]` : String(x);
const values = any({
  text: 'text', wide: 'wide \u20ac', empty: '', number: 5, half: .5, truth: true, symbol: Symbol('q'), list: [ 1, 2 ], holes: [ , 1 ],
  func: function () {}, arrow: () => 1, async: async () => 1, generator: function* () {}, asyncGenerator: async function* () {}, klass: class {}
});
const keys = Object.keys(values);
const asyncFunctions = Object.getPrototypeOf(async () => {}), generators = Object.getPrototypeOf(function* () {}), asyncGenerators = Object.getPrototypeOf(async function* () {});

// each way has places of its own. some repeat, so they ask in place
const ways = {
  once: o => o.extra,
  repeated(o) {
    let r;
    for (let i = 0; i < 4; i++) r = o.extra;
    return r;
  },
  condition: o => o.extra ? o.extra : undefined,
  called: o => typeof o.extra === 'function' ? o.extra() : o.extra,
  symbol: o => o[Symbol.for('extra')]
};

const names = Object.keys(ways);

const junk = [];
const collect = () => {
  for (let i = 0; i < 60000; i++) junk[i % 500] = { i, text: 'x' + i, list: [ i ] };
};

// functions have no object for properties until something asks them for one
let fresh = { func: () => function () {}, async: () => async () => 1, generator: () => function* () {}, asyncGenerator: () => async function* () {} };
const all = way => {
  let r = '';
  for (let n = 0; n < 3; n++) {
    r = '';
    for (const k in fresh) if (Object.hasOwn(fresh, k)) values[k] = fresh[k]();
    for (const k of keys) r += `${k} ${show(ways[way](values[k]))}, `;
  }
  return r;
};
const check = (what, has) => {
  for (const way of names) {
    let want = '';
    for (const k of keys) want += `${k} ${has(k, way)}, `;
    const got = all(way);
    if (got !== want) throw new Error(`${what}, ${way}:\n  ${got}\ninstead of\n  ${want}`);
  }
};
const nothing = () => 'undefined';

const texts = [ 'text', 'wide', 'empty' ], numbers = [ 'number', 'half' ], lists = [ 'list', 'holes' ];
const functions = [ 'func', 'arrow', 'async', 'generator', 'asyncGenerator', 'klass' ];
const prototypes = [
  [ 'String', String.prototype, texts ], [ 'Number', Number.prototype, numbers ], [ 'Boolean', Boolean.prototype, [ 'truth' ] ],
  [ 'Symbol', Symbol.prototype, [ 'symbol' ] ], [ 'Array', Array.prototype, lists ], [ 'Function', Function.prototype, functions ],
  [ 'AsyncFunction', asyncFunctions, [ 'async' ] ], [ 'GeneratorFunction', generators, [ 'generator' ] ],
  [ 'AsyncGeneratorFunction', asyncGenerators, [ 'asyncGenerator' ] ], [ 'Object', Object.prototype, keys ]
];

check('before', nothing);
collect();
check('after a collection', nothing);

for (const [ name, proto, who ] of prototypes) {
  proto.extra = proto[Symbol.for('extra')] = name;
  const has = k => who.includes(k) ? name : 'undefined';
  check(`${name} got it`, has);
  collect();
  check(`${name} got it, after a collection`, has);
  delete proto.extra;
  delete proto[Symbol.for('extra')];
  check(`${name} lost it`, nothing);
  collect();
  check(`${name} lost it, after a collection`, nothing);
}

// a prototype in between that nobody has anywhere else
for (const [ name, proto, who ] of prototypes.slice(0, 6)) {
  Object.setPrototypeOf(proto, { extra: name + ' behind', [Symbol.for('extra')]: name + ' behind' });
  const has = k => who.includes(k) ? name + ' behind' : 'undefined';
  check(`behind ${name}`, has);
  collect();
  check(`behind ${name}, after a collection`, has);
  Object.setPrototypeOf(proto, {});
  check(`no longer behind ${name}`, nothing);
  collect();
  Object.getPrototypeOf(proto).extra = Object.getPrototypeOf(proto)[Symbol.for('extra')] = name + ' later';
  check(`later behind ${name}`, k => who.includes(k) ? name + ' later' : 'undefined');
  Object.setPrototypeOf(proto, Object.prototype);
  check(`${name} as before`, nothing);
}

// a name only some kinds of functions have
const tags = { func: undefined, arrow: undefined, async: 'AsyncFunction', generator: 'GeneratorFunction', asyncGenerator: 'AsyncGeneratorFunction' };
const tagOf = [ o => o[Symbol.toStringTag], o => {
  let r;
  for (let i = 0; i < 4; i++) r = o[Symbol.toStringTag];
  return r;
} ];
for (let n = 0; n < 4; n++) {
  for (const k of Object.keys(tags)) for (const ask of tagOf) {
    const f = fresh[k] ? fresh[k]() : () => 1;
    if (ask(f) !== tags[k]) throw new Error(`tag of ${k}: ${ask(f)}`);
  }
  if (n % 2) collect();
}

// getters, and properties of one value only
collect();
Object.defineProperty(String.prototype, 'extra', { get() { return `of ${this.length}`; }, configurable: true });
Object.defineProperty(String.prototype, Symbol.for('extra'), { get() { return `of ${this.length}`; }, configurable: true });
check('a getter', k => texts.includes(k) ? `of ${values[k].length}` : 'undefined');
delete String.prototype.extra;
delete String.prototype[Symbol.for('extra')];
check('no getter', nothing);
collect();
fresh = {};
for (const k of [ 'list', 'func', 'async' ]) values[k].extra = values[k][Symbol.for('extra')] = 'own ' + k;
const own = k => k === 'list' || k === 'func' || k === 'async' ? 'own ' + k : 'undefined';
check('own', own);
collect();
check('own, after a collection', own);
for (const k of [ 'list', 'func', 'async' ]) {
  delete values[k].extra;
  delete values[k][Symbol.for('extra')];
}
check('no longer own', nothing);

// lists and functions that inherit from something else
collect();
values.list = Object.setPrototypeOf([ 1, 2 ], Object.assign(Object.create(Array.prototype), { extra: 'more', [Symbol.for('extra')]: 'more' }));
values.klass = class extends any(class { static extra = 'base'; static [Symbol.for('extra')] = 'base'; }) {};
const inherited = k => k === 'list' ? 'more' : k === 'klass' ? 'base' : 'undefined';
check('inherited', inherited);
collect();
check('inherited, after a collection', inherited);
console.log('fine');
