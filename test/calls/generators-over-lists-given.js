// what goes over lists, texts and maps can be given more methods, yield* asks for them
const n = process.argv.length > 5 ? 2 : 1;
const is = (x, y, what) => { if (x !== y) throw new Error(`${what}: ${x} instead of ${y}`); };
const show = r => `${r.done} ${r.value}`;
const thrown = fn => { try { return show(fn()); } catch (e) { return e.constructor.name; } };
function* list() { const r = yield* [ n, 2, 3 ].values(); yield 'then ' + r; }
function* text() { yield* ('ab' + n)[Symbol.iterator](); }
function* map() { yield* new Map([ [ n, 2 ] ]).keys(); }

let g = list();
g.next();
is(thrown(() => g.throw(new RangeError('x'))), 'TypeError', 'without one');
Object.prototype.throw = function (e) { return { value: 'caught ' + e, done: false }; };
g = list();
g.next();
is(thrown(() => g.throw('x')), 'false caught x', 'one that goes on');
is(show(g.next()), 'false 2', 'and on');
g = text();
g.next();
is(thrown(() => g.throw('y')), 'false caught y', 'of a text');
Object.prototype.throw = e => ({ value: e, done: true });
g = list();
g.next();
is(thrown(() => g.throw('x')), 'false then x', 'one that ends it');
delete Object.prototype.throw;
g = map();
g.next();
is(thrown(() => g.throw('x')), 'TypeError', 'taken away');
