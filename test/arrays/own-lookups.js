// named and symbol lookups on arrays that have properties, a prototype or limits of their own
const run = process.argv.length > 0;
const text = v => typeof v === 'string' ? v : JSON.stringify(v) ?? String(v);
function is(name, f, expected) {
  // more than once, for what call sites remember
  for (let i = 0; i < 3; i++) {
    let actual;
    try { actual = text(f()); } catch (e) { actual = e instanceof Error ? e.constructor.name : 'threw ' + String(e); }
    if (actual !== expected) throw new Error(name + ': got ' + actual + ', expected ' + expected);
  }
}
const S = Symbol('s'), T = Symbol('t');
class Sub extends Array { get last() { return this[this.length - 1]; } sum() { let s = 0; for (const x of this) s += x; return s; } }
class Deep extends Sub { get first() { return this[0]; } [S]() { return 'deep'; } }
const template = parts => parts, on = (a, proto) => Object.setPrototypeOf(a, proto);
const makers = {
  plain: () => [ 1, 2 ], frozen: () => Object.freeze([ 1, 2 ]), sealed: () => Object.seal([ 3 ]), closed: () => Object.preventExtensions([ 4 ]), named: () => Object.assign([ 5 ], { own: 'own', extra: 1 }), symbol: () => Object.assign([ 6 ], { [S]: 'symbol' }),
  getter: () => Object.defineProperty([ 7 ], 'own', { get() { return this.length; } }), hidden: () => Object.defineProperty([ 8 ], 'own', { value: 'hidden' }), sub: () => Sub.from([ 1, 2, 3 ]), deep: () => Deep.of(4, 5), 'frozen deep': () => Object.freeze(Deep.of(8)),
  match: () => /b(?<g>c)?/.exec('abcd'), 'text match': () => 'xyx'.match(/y/), template: () => template`a${1}b`, deleted: () => { const a = Object.assign([ 9 ], { own: 1 }); delete a.own; return a; }, dictionary: () => { const a = [ 10 ]; for (let i = 0; i < 100; i++) a['k' + i] = i; return a; },
  'on nothing': () => on([ 11 ], null), 'on an object': () => on([ 12 ], { own: 'inherited', last: 'l' }), 'on an array': () => on([ 13 ], Object.assign([ 1 ], { own: 'of an array' })), 'on a function': () => on([ 14 ], Object.assign(() => 1, { own: 'of a function' })),
  object: () => ({ length: 2, own: 'o' }), 'function': () => Object.assign(() => 1, { own: 'f' }), text: () => 'text', set: () => new Set()
};
const reads = [ x => x.own, x => x[S], x => x[T], x => x.last, x => x.first, x => x.sum, x => x.index, x => x.input, x => x.groups?.g, x => x.raw?.length, x => x.length, x => x.k7, x => x.none, x => x.extra, x => x.map, x => x.constructor, x => x.hasOwnProperty ];
const show = v => typeof v === 'function' ? v.name + '()' : v === undefined ? '-' : String(v);
const things = {};
for (const name in makers) things[name] = run ? makers[name]() : null;
// one site for all of them, again and again
const line = name => reads.map(f => show(f(things[name]))).join(' ');
const each = () => Object.keys(things).map(name => name + ': ' + line(name)).join('\n');
const twice = () => { const first = each(); for (let i = 0; i < 3; i++) if (each() !== first) return 'changes'; return first; };
const short = f => { const before = each().split('\n'); f(); const after = twice().split('\n'); return after.filter((x, i) => x !== before[i]); };

is('plain', () => line('plain'), '- - - - - - - - - - 2 - - - map() Array() hasOwnProperty()');
is('frozen', () => line('frozen'), '- - - - - - - - - - 2 - - - map() Array() hasOwnProperty()');
is('sealed', () => line('sealed'), '- - - - - - - - - - 1 - - - map() Array() hasOwnProperty()');
is('closed', () => line('closed'), '- - - - - - - - - - 1 - - - map() Array() hasOwnProperty()');
is('named', () => line('named'), 'own - - - - - - - - - 1 - - 1 map() Array() hasOwnProperty()');
is('symbol', () => line('symbol'), '- symbol - - - - - - - - 1 - - - map() Array() hasOwnProperty()');
is('getter', () => line('getter'), '1 - - - - - - - - - 1 - - - map() Array() hasOwnProperty()');
is('hidden', () => line('hidden'), 'hidden - - - - - - - - - 1 - - - map() Array() hasOwnProperty()');
is('sub', () => line('sub'), '- - - 3 - sum() - - - - 3 - - - map() Sub() hasOwnProperty()');
is('deep', () => line('deep'), '- [s]() - 5 4 sum() - - - - 2 - - - map() Deep() hasOwnProperty()');
is('frozen deep', () => line('frozen deep'), '- [s]() - 8 8 sum() - - - - 1 - - - map() Deep() hasOwnProperty()');
is('match', () => line('match'), '- - - - - - 1 abcd c - 2 - - - map() Array() hasOwnProperty()');
is('text match', () => line('text match'), '- - - - - - 1 xyx - - 1 - - - map() Array() hasOwnProperty()');
is('template', () => line('template'), '- - - - - - - - - 2 2 - - - map() Array() hasOwnProperty()');
is('deleted', () => line('deleted'), '- - - - - - - - - - 1 - - - map() Array() hasOwnProperty()');
is('dictionary', () => line('dictionary'), '- - - - - - - - - - 1 7 - - map() Array() hasOwnProperty()');
is('on nothing', () => line('on nothing'), '- - - - - - - - - - 1 - - - - - -');
is('on an object', () => line('on an object'), 'inherited - - l - - - - - - 1 - - - - Object() hasOwnProperty()');
is('on an array', () => line('on an array'), 'of an array - - - - - - - - - 1 - - - map() Array() hasOwnProperty()');
is('on a function', () => line('on a function'), 'of a function - - - - - - - - - 1 - - - - Function() hasOwnProperty()');
is('object', () => line('object'), 'o - - - - - - - - - 2 - - - - Object() hasOwnProperty()');
is('function', () => line('function'), 'f - - - - - - - - - 0 - - - - Function() hasOwnProperty()');
is('text', () => line('text'), '- - - - - - - - - - 4 - - - - String() hasOwnProperty()');
is('set', () => line('set'), '- - - - - - - - - - - - - - - Set() hasOwnProperty()');
is('all again', () => twice().length, '1655');
is('in', () => Object.keys(things).filter(name => typeof things[name] === 'object').map(name => [ 'own' in things[name], S in things[name], 'none' in things[name], Object.hasOwn(things[name], 'own') ].map(Number).join('')).join(' '), '0000 0000 0000 0000 1001 0100 1001 1001 0000 0100 0100 0000 0000 0000 0000 0000 0000 1000 1000 1000 1001 0000');

// what changes later
is('on Array.prototype', () => { const out = short(() => { Array.prototype.none = 'arrays'; }); delete Array.prototype.none; return out.length + ' ' + out[1]; }, '17 frozen: - - - - - - - - - - 2 - arrays - map() Array() hasOwnProperty()');
is('on Object.prototype', () => { const out = short(() => { Object.prototype.none = 'root'; Object.prototype[T] = 'root'; }); delete Object.prototype.none; delete Object.prototype[T]; return out.length + ' ' + out[2]; }, '23 sealed: - - root - - - - - - - 1 - root - map() Array() hasOwnProperty()');
is('gone again', () => short(() => {}).length + ' ' + each().includes('root'), '0 false');
is('own ones', () => { const out = short(() => { things.named.own = 'changed'; things.plain.none = 'new'; things.sealed.none = 'refused'; things.plain[T] = 't'; things.frozen.own = 'refused'; }); things.named.own = 'own'; delete things.plain.none; delete things.plain[T]; return out; }, '["plain: - - t - - - - - - - 2 - new - map() Array() hasOwnProperty()","named: changed - - - - - - - - - 1 - - 1 map() Array() hasOwnProperty()"]');
is('of the class', () => { const out = short(() => { Sub.prototype.own = 'of the class'; Deep.prototype.last = 'replaced'; }); delete Sub.prototype.own; delete Deep.prototype.last; return out; }, '["sub: of the class - - 3 - sum() - - - - 3 - - - map() Sub() hasOwnProperty()","deep: of the class [s]() - 5 4 sum() - - - - 2 - - - map() Deep() hasOwnProperty()","frozen deep: of the class [s]() - 8 8 sum() - - - - 1 - - - map() Deep() hasOwnProperty()"]');
is('below arrays', () => { const out = short(() => { Object.setPrototypeOf(Array.prototype, { own: 'below', [T]: 'below' }); }); Object.setPrototypeOf(Array.prototype, Object.prototype); return out.length + ' ' + out[0]; }, '17 plain: below - below - - - - - - - 2 - - - map() Array() hasOwnProperty()');
is('another prototype', () => { const kept = Object.getPrototypeOf(things.frozen), a = things.plain, out = short(() => { on(a, { own: 'mine', none: 1 }); }); on(a, kept); return [ out, short(() => {}).length ]; }, '[["plain: mine - - - - - - - - - 2 - 1 - - Object() hasOwnProperty()"],0]');
is('frozen in between', () => { const list = [ [ 1 ], [ 2 ], [ 3 ] ], out = []; for (const x of list) { x.push(4); if (x[0] !== 2) Object.freeze(x); } for (let r = 0; r < 3; r++) for (const x of list) out.push(show(x.own), show(x[S]), x.length, x.join('-')); return out.join(' '); }, '- - 2 1-4 - - 2 2-4 - - 2 3-4 - - 2 1-4 - - 2 2-4 - - 2 3-4 - - 2 1-4 - - 2 2-4 - - 2 3-4');
is('one shape in several things', () => { const like = [ { own: 1 }, Object.assign([ 1 ], { own: 2 }), Object.assign(() => 1, { own: 3 }), { own: 4 }, Object.assign([ 1 ], { own: 5 }) ], out = []; for (let r = 0; r < 4; r++) for (const x of like) out.push(x.own); return out.join(''); }, '12345123451234512345');
