// getters found by keys only the running program knows
const run = process.argv.length > 0;
let count = 0;
const is = (what, got, want) => {
  count++;
  if (!Object.is(got, want)) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const get = (o, k) => o[k];
const cut = s => ('#' + s).slice(1);
const err = f => { try { return String(f()); } catch (e) { return e.constructor.name; } };
const hidden = Symbol('hidden');

const fill = o => Object.defineProperties(o, {
  self: { get() { return this; }, enumerable: true, configurable: true },
  given: { get() { return arguments.length; }, configurable: true },
  rest: { get(...all) { return all.length; }, configurable: true },
  arrow: { get: () => 'arrow', configurable: true },
  setter: { set(v) { throw new Error('ran'); }, configurable: true },
  both: { get() { return this.count = (this.count ?? 0) + 1; }, set(v) { throw new Error('ran'); }, configurable: true },
  text: { get() { let s = ''; for (let i = 0; i < 40; i++) s += i; return s; }, configurable: true },
  nothing: { get() {}, configurable: true },
  big: { get() { return 2n ** 70n; }, configurable: true },
  fails: { get() { throw new TypeError('own'); }, configurable: true },
  count: { value: 0, writable: true, configurable: true },
  7: { get() { return 'seven'; }, configurable: true },
  [hidden]: { get() { return 'symbol'; }, configurable: true }
});
const many = () => { const o = {}; for (let i = 0; i < 40; i++) o['k' + i] = i; delete o.k3; return o; };
class Up { get up() { return this; } static get made() { return this; } }
class Down extends Up { #own = 1; get down() { return this.#own; } }
const digits = Array.from({ length: 40 }, (_, i) => i).join('');

for (const [ name, make ] of [
  [ 'shape', () => fill({}) ],
  [ 'dictionary', () => fill(many()) ],
  [ 'inherited', () => Object.create(fill({})) ],
  [ 'inherited dictionary', () => Object.create(fill(many())) ],
  [ 'below a dictionary', () => Object.assign(Object.create(fill({})), many()) ],
  [ 'null as prototype', () => fill(Object.create(null)) ],
  [ 'instance', () => fill(new Down()) ],
  [ 'array', () => fill([ 1, 2 ]) ],
  [ 'function', () => fill(function () {}) ],
  [ 'frozen', () => Object.freeze(Object.create(fill({}))) ],
  [ 'bytes', () => Object.create(fill({}), { length: { value: 1 } }) ]
]) {
  const o = run ? make() : {}, check = k => {
    is(name + ' self', get(o, k('self')), o);
    is(name + ' given', get(o, k('given')), 0);
    is(name + ' rest', get(o, k('rest')), 0);
    is(name + ' arrow', get(o, k('arrow')), 'arrow');
    is(name + ' setter', get(o, k('setter')), undefined);
    is(name + ' text', get(o, k('text')), digits);
    is(name + ' nothing', get(o, k('nothing')), undefined);
    is(name + ' big', get(o, k('big')), 1180591620717411303424n);
    is(name + ' fails', err(() => get(o, k('fails'))), 'TypeError');
    is(name + ' 7', get(o, k('7')), 'seven');
    is(name + ' absent', get(o, k('absent')), undefined);
  };
  // the same key again, another text of the same
  for (let i = 0; i < 4; i++) {
    check(k => k);
    check(cut);
    is(name + ' number', get(o, 7), 'seven');
    is(name + ' symbol', get(o, hidden), 'symbol');
    if (name !== 'frozen') is(name + ' both', get(o, 'both'), i + 1);
  }
  if (name === 'instance') for (let i = 0; i < 4; i++) {
    is('up', get(o, 'up'), o);
    is('down', get(o, cut('down')), 1);
    is('static', get(Down, 'made'), Down);
    is('no own', err(() => get(Object.create(o), 'down')), 'TypeError');
  }
}

// functions of every kind
{
  const log = [], o = {}, d = many(), target = { is: 'target' };
  const kinds = {
    bound: [ function () { return this; }.bind(target), () => target ],
    proxy: [ new Proxy(function () { return this; }, {}), o => o ],
    trap: [ new Proxy(function () {}, { apply: (f, self, args) => [ self, args.length ] }), (o, got) => got[0] === o && got[1] === 0 ? got : 'wrong' ],
    async: [ async function () { return this; }, (o, got) => (got.then(x => log.push(x === o)), got instanceof Promise ? got : 'wrong') ],
    steps: [ function* () { yield this; }, (o, got) => got.next().value === o ? got : 'wrong' ],
    builtin: [ Object.prototype.valueOf, o => o ],
    sloppy: [ Function('return typeof this'), () => 'object' ],
    inner: [ (() => { let n = 0; return function () { return this === o || this === d ? ++n : -1; }; })(), (o, got) => got > 0 ? got : 'wrong' ]
  };
  for (const x of [ o, d ]) for (const k in kinds) Object.defineProperty(x, k, { get: kinds[k][0], configurable: true });
  for (let i = 0; i < 4; i++) for (const x of [ o, d ]) for (const k in kinds) {
    const got = get(x, i & 1 ? cut(k) : k);
    is(k, got, kinds[k][1](x, got));
  }
  Promise.resolve().then(() => {}).then(() => { if (log.length !== 8 || log.includes(false)) throw new Error('async ' + log); });
}

// getters that change what they are read from
for (const make of [ () => ({}), many ]) {
  const o = make();
  Object.defineProperty(o, 'once', { get() { delete this.once; return 'first'; }, configurable: true });
  is('once', get(o, 'once') + get(o, 'once'), 'firstundefined');
  Object.defineProperty(o, 'lazy', { get() { Object.defineProperty(this, 'lazy', { value: 'kept' }); return 'made'; }, configurable: true });
  is('lazy', get(o, 'lazy') + get(o, 'lazy') + get(o, cut('lazy')), 'madekeptkept');
  Object.defineProperty(o, 'grows', { get() { for (let i = 0; i < 80; i++) this['g' + i] = i; return this.g79; }, configurable: true });
  is('grows', get(o, 'grows') + get(o, 'grows') + get(o, 'g5'), 163);
  Object.defineProperty(o, 'grows', { get() { return 'another'; }, configurable: true });
  is('another', get(o, 'grows') + get(o, cut('grows')), 'anotheranother');
}

// data and getters in turn, against a list of what is there
{
  const up = {}, o = Object.create(up), names = Array.from({ length: 50 }, (_, i) => 'n' + i % 25), own = new Map(), above = new Map();
  let seed = 5;
  for (let i = 0; i < 6000; i++) {
    seed = seed * 16807 % 2147483647;
    const k = seed % 5 ? names[seed % 25] : cut(names[seed % 25]), there = seed % 3 ? o : up, all = seed % 3 ? own : above;
    if (seed % 7 === 0) { Object.defineProperty(there, k, { get() { return this === o ? i : -i; }, configurable: true }); all.set(k, [ i ]); }
      else if (seed % 11 === 0) { Object.defineProperty(there, k, { value: i, writable: true, configurable: true }); all.set(k, i); }
      else if (seed % 13 === 0) { delete there[k]; all.delete(k); }
      else if (seed % 17 === 0) { Object.defineProperty(there, k, { get: undefined, set(v) {}, configurable: true }); all.set(k, undefined); }
    const x = own.has(k) ? own.get(k) : above.get(k), y = above.get(k);
    is('step ' + i, get(o, k), Array.isArray(x) ? x[0] : x);
    is('step ' + i + ', above', get(up, k), Array.isArray(y) ? -y[0] : y);
  }
}

// goes round forever
{
  const key = run ? 'round' : '', round = { get round() { return this[key]; } }, dictionary = many();
  Object.defineProperty(dictionary, 'round', { get() { return get(this, key); } });
  class Around { get round() { return get(this, key); } }
  const first = { get round() { return get(second, key); } }, second = { get round() { return get(first, cut(key)); } };
  for (const o of [ round, dictionary, new Around(), Object.create(round), first ]) is('round', err(() => get(o, key)), 'RangeError');
}
if (count < 13000) throw new Error('only ' + count);
