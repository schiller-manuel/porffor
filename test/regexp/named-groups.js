// the named groups of a match: read from the text it was found in, or an object without a prototype
const later = process.argv[9] ?? '';
const is = (got, want, what) => {
  if (!Object.is(got, want)) throw new Error(`${what}: ${String(got)} instead of ${String(want)}`);
};
const all = (got, want, what) => is(JSON.stringify(got), JSON.stringify(want), what);
const thrown = f => { try { f(); } catch (e) { return e.constructor.name; } return 'nothing'; };

// only read
function sum(s) {
  const m = /(?<y>\d+)-(?<m>\d+)-(?<d>\d+)/.exec(s);
  if (!m) return -1;
  return m.groups.y.length + Number(m.groups.m) + Number(m.groups.d);
}
all([ 'on 2020-10-11', '1999-01-02', 'none', '\u20ac 7-8-9 \u20ac' ].map(s => sum(s + later)), [ 25, 7, -1, 18 ], 'read');

function parts(s) {
  const { year, month } = /(?<year>\d{4})(?:-(?<month>\d\d))?/.exec(s).groups;
  return [ year, String(month), month === undefined, month ? month.length : 0 ];
}
all(parts('2020-10' + later), [ '2020', '10', false, 2 ], 'both');
all(parts('2020' + later), [ '2020', 'undefined', true, 0 ], 'one is missing');
is(thrown(() => parts('x' + later)), 'TypeError', 'groups of no match');

function fields(s) {
  const { index, groups: { key, value }, 0: whole } = s.match(/(?<key>\w+)=(?<value>\w*)/) ?? { index: -1, groups: { key: 'no', value: 'none' }, 0: '' };
  return index + key + value + whole;
}
all([ '  a=b', 'xyz=', '' ].map(s => fields(s + later)), [ '2aba=b', '0xyzxyz=', '-1nonone' ], 'taken apart');

const optional = s => /(?<a>x+)(?<b>y+)?/.exec(s)?.groups?.b ?? 'nothing';
all([ 'xxyy', 'xx', 'zz' ].map(s => optional(s + later)), [ 'yy', 'nothing', 'nothing' ], 'perhaps there');

function twice(s) {
  const m = /<(?<tag>\w+)>/.exec(s);
  if (m === null) return null;
  return [ m.groups.tag + '/', m.groups.tag, m[1], m[0], m.index, m.groups.tag === m[1], typeof m.groups.none, typeof m.groups.toString ];
}
all(twice('  <div>' + later), [ 'div/', 'div', 'div', '<div>', 2, true, 'undefined', 'undefined' ], 'by name and by number');
is(twice(later), null, 'no match');

function loop(s) {
  const re = /(?<k>\w)(?<v>\d*)/g;
  let m, n = 0, last = null;
  while ((m = re.exec(s)) !== null) { const { k, v } = m.groups; if (k === 'a') n += +v; else if (v) last = v; }
  return n + ':' + last;
}
is(loop('a1 b22 a30 c a4 d5' + later), '35:5', 'one after the other');

// the match of the round before
function before(s) {
  const re = /(?<w>\w+)/g;
  let old = null, m, r = '';
  while ((m = re.exec(s))) { if (old) r += old.groups.w + '<' + m.groups.w + ' '; old = m; }
  return r;
}
is(before('a bc def g' + later), 'a<bc bc<def def<g ', 'kept for the next round');

// names that the match itself has too
function same(s) {
  const m = /(?<index>a+)(?<input>b*)(?<length>c*)(?<groups>d*)/.exec(s);
  return m && [ m.index, m.input, m.length, m.groups.index, m.groups.input, m.groups.length, m.groups.groups ];
}
all(same('__aabcccd' + later), [ 2, '__aabcccd', 5, 'aa', 'b', 'ccc', 'd' ], 'names of the match');

// several expressions, their names have other numbers or are missing
const units = [ /(?<n>\d+)(?<u>px|em)/, /(?<u>\$|\u20ac)(?<n>\d+)/, /(?<n>\w+)/, /(\w)/, undefined ];
function unit(s, k) {
  const m = s.match(units[k]);
  if (!m) return null;
  return m.groups ? [ String(m.groups.n), String(m.groups.u), Object.keys(m.groups).join() ] : m.groups === undefined ? m.length : 'wrong';
}
all([ 0, 1, 2, 3, 4 ].map(k => unit('12px' + later, k)), [ [ '12', 'px', 'n,u' ], null, [ '12px', 'undefined', 'n' ], 2, 1 ], 'one of several');
all([ 0, 1, 2, 3, 4 ].map(k => unit('\u20ac5' + later, k)), [ null, [ '5', '\u20ac', 'u,n' ], [ '5', 'undefined', 'n' ], 2, 1 ], 'another one of them');
const turned = [ /(?<a>\w)(?<b>\d)/, /(?<b>\w)(?<a>\d)/ ];
const either = (s, k) => { const m = turned[k].exec(s); return m && m.groups.a + '-' + m.groups.b; };
all([ 0, 1 ].map(k => either('x1' + later, k)), [ 'x-1', '1-x' ], 'other numbers');
const some = [ /(?<a>\w)/, /(\w)/ ];
const perhaps = (s, k) => { const m = some[k].exec(s); return m && (m.groups ? m.groups.a : 'none'); };
all([ 0, 1 ].map(k => perhaps('x1' + later, k)), [ 'x', 'none' ], 'one has names');
is(thrown(() => some[1].exec('x' + later).groups.a), 'TypeError', 'the other has none');
const names = (s, k) => { const m = s.match(k ? /(?<n>\w)(?<z>\d)?/ : /(?<k>\w)/); return m.length + Object.keys(m.groups).join(); };
all([ 0, 1 ].map(k => names('x1' + later, k)), [ '2k', '3n,z' ], 'other names');
const single = [ /(?<n>\d)/ ];
const outside = (s, k) => { const m = s.match(single[k]); return m === null ? 'null' : m.groups === undefined ? 'none' : m.groups.n + Object.keys(m.groups); };
all([ 0, 1 ].map(k => outside('x1' + later, k)), [ '1n', 'none' ], 'no expression');

// an object of its own, without a prototype
function kept(s) {
  const m = /(?<w>\w+) (?<z>\w+)(?<q>!)?/.exec(s);
  is(Object.entries(m.groups).length, 3, 'before one is added');
  m.groups.w += '!';
  m.groups.more = m.groups.z.length;
  m[2] = 'changed';
  return m;
}
const k = kept('hello world' + later);
all([ k.groups.w, k[1], k.groups.z, k[2], k.groups.more ], [ 'hello!', 'hello', 'world', 'changed', 5 ], 'both can be changed');
is(k.groups, k.groups, 'the same object');
const grown = s => { const m = /(?<w>\w+) (?<z>\w+)/.exec(s), n = Object.entries(m.groups).length; m.groups.more = 'x'; return n + m.groups.more + m.groups.w; };
is(grown('hello world' + later), '2xhello', 'one more than before');
const both = (s, k) => { const m = /(?<n>\w)(\d)/.exec(s), { groups } = m; if (k) { m.a = 'x' + s; groups.n = 'new'; } return [ String(m.a), m[1], groups.n ]; };
all([ 0, 1 ].map(k => both('a1' + later, k)), [ [ 'undefined', 'a', 'a' ], [ 'xa1', 'a', 'new' ] ], 'the match has something of its own');
is(Object.getPrototypeOf(k.groups), null, 'its prototype');
all([ k.groups.hasOwnProperty, k.groups.__proto__, k.groups.constructor ].map(x => typeof x), [ 'undefined', 'undefined', 'undefined' ], 'nothing inherited');
is(k.groups instanceof Object, false, 'not an instance');
all([ 'q' in k.groups, 'nope' in k.groups, 'toString' in k.groups, Object.hasOwn(k.groups, 'q') ], [ true, false, false, true ], 'in');
all(Object.keys(k.groups), [ 'w', 'z', 'q', 'more' ], 'keys');
all(Object.entries({ ...k.groups, last: 1 }), [ [ 'w', 'hello!' ], [ 'z', 'world' ], [ 'q', null ], [ 'more', 5 ], [ 'last', 1 ] ], 'spread');
let seen = '';
for (const x in k.groups) seen += x + k.groups[x] + ' ';
is(seen, 'whello! zworld qundefined more5 ', 'for in');
all([ k, k.groups, k.length, Object.keys(k) ], [ [ 'hello world', 'hello', 'changed', null ], { w: 'hello!', z: 'world', more: 5 }, 4, [ '0', '1', '2', '3', 'index', 'input', 'groups' ] ], 'as JSON');
delete k.groups.z;
all([ Object.keys(k.groups), k.groups.z === undefined ], [ [ 'w', 'q', 'more' ], true ], 'deleted');

// general from here on
const by = (s, name) => { const m = /(?<y>\d+)-(?<m>\d+)?/.exec(s); return [ String(m.groups[name]), name in m.groups ]; };
all([ 'y', 'm', 'z', 'toString', '__proto__' ].map(x => by('12-' + later, x + later)), [ [ '12', true ], [ 'undefined', true ], [ 'undefined', false ], [ 'undefined', false ], [ 'undefined', false ] ], 'names only known now');
const set = (s, name, v) => { const m = /(?<y>\d+)-(?<m>\d+)?/.exec(s); m.groups[name] = v; return m.groups; };
all([ set('1-2' + later, 'y' + later, 5), set('1-2' + later, 'n' + later, [ 1 ]) ], [ { y: 5, m: '2' }, { y: '1', m: '2', n: [ 1 ] } ], 'set by such names');
const other = s => { const m = /(?<y>\d+)/.exec(s), was = m.groups; m.groups = { y: 1, z: 2 }; return [ m.groups.y, m.groups.z, m.groups === was, was.y ]; };
all(other('7' + later), [ 1, 2, false, '7' ], 'replaced');
const parent = s => { const { groups } = /(?<y>\d+)/.exec(s); Object.setPrototypeOf(groups, { above: 'yes', y: 'hidden' }); return [ groups.above, groups.y, Object.keys(groups) ]; };
all(parent('7' + later), [ 'yes', '7', [ 'y' ] ], 'given a prototype');
const getter = s => { const m = /(?<y>\d+)/.exec(s); Object.defineProperty(m.groups, 'y', { get: () => 'got' }); return [ m.groups.y, m[1] ]; };
all(getter('7' + later), [ 'got', '7' ], 'a getter');
const method = s => { const m = /(?<y>\d+)/.exec(s); m.groups.f = function () { return this.y + this.f.length; }; return m.groups.f(); };
is(method('7' + later), '70', 'a method');
const given = JSON.parse(process.argv[9] ?? '[ null, { "y": 1 } ]');
const mixed = s => { given[2] = /(?<y>\d+)/.exec(s); return given.concat([ given[2].groups ]).map(x => x?.groups?.y ?? x?.y ?? 'none'); };
all(mixed('7' + later), [ 'none', 1, '7', '7' ], 'among others');

// held by something old while it is collected
const old = [], churn = [];
for (let n = 0; n < 3000; n++) {
  const m = /^(?<name>\w+):(?<value>.*)$/.exec(`key${n}:${'v'.repeat(n % 50)}${later}`);
  m.groups.n = `n${n}`;
  old.push(n % 2 ? m : { groups: m.groups });
  churn[n % 100] = 'x'.repeat(20000 + n);
}
old.forEach((x, n) => all(x.groups, { name: `key${n}`, value: 'v'.repeat(n % 50), n: `n${n}` }, `the ${n}th`));
is(churn.length, 100, 'what was made meanwhile');
console.log('ok');
