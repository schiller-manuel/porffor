// Reading the tag is enough for functions that wait to have the prototype it comes from, also behind proxies and where the symbol isn't called by its name.
const n = Math.random() < 2 ? 2 : 0;
const hide = x => new Proxy({ x }, {}).x;
const wait = async () => n, list = function* () { yield n; }, both = async function* () { yield n; }, plain = () => n;
const isAsync = f => f[Symbol.toStringTag] === 'AsyncFunction';
const said = [];
const say = (name, got, want) => { if (got !== want) said.push(`${name}: ${got} instead of ${want}`); };

say('known', `${isAsync(wait)} ${isAsync(list)} ${isAsync(both)} ${isAsync(plain)}`, 'true false false false');
say('tags', `${wait[Symbol.toStringTag]} ${list[Symbol.toStringTag]} ${both[Symbol.toStringTag]} ${plain[Symbol.toStringTag]}`, 'AsyncFunction GeneratorFunction AsyncGeneratorFunction undefined');
const [ a, b, c, d ] = hide([ wait, list, both, plain ]);
say('unknown', `${isAsync(a)} ${isAsync(b)} ${isAsync(c)} ${isAsync(d)}`, 'true false false false');
a.own = 1;
say('with a property', `${isAsync(a)} ${Object.prototype.toString.call(a)} ${isAsync(wait)}`, 'true [object AsyncFunction] true');

// a proxy asks its target, unless it has an answer of its own
let asked = '';
const through = new Proxy(wait, {}), twice = new Proxy(through, {}), silent = new Proxy(wait, { get(t, key) { asked += typeof key; } }), other = new Proxy(plain, {});
const str = x => Object.prototype.toString.call(x);
say('behind proxies', `${str(through)} ${str(twice)} ${str(silent)} ${str(other)} ${asked}`, '[object AsyncFunction] [object AsyncFunction] [object Function] [object Function] symbol');

if (said.length) throw new Error(said.join('\n'));
console.log('ok');
