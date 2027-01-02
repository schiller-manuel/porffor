// builtins written in javascript, a copy for each call so types stay known
import parse from '../syntax/parse.js';
import resolve from '../syntax/scope.js';
import { known } from './index.js';
import { children } from '../syntax/walk.js';
import { ANOTHER, CALLING } from '../library/names.js';
import { canMatch } from '../emit/regex.js';
import { O, NUM, NZ, NIL, U, S, SYM, UNDEF, ELEMENTS, TYPED, holdsBigs, isBot, isTyped, withFlags } from './value.js';
import { CUSTOM } from './effects.js';
import { regexOf, searches } from './natives.js';
import { handles } from './proxies.js';

const list = (n, name) => Array.from({ length: n }, (_, i) => name + i);
const each = (n, body) => list(n, 'x').map(body).join(' ');
const calls = argc => argc > 1 ? (x, i) => `f.call(t, ${x}, ${i}, this)` : (x, i) => `f(${x}, ${i}, this)`;
const loop = body => `const n = this.length; for (let i = 0; i < n && i < this.length; i++) { const x = AT(this, i); ${body} }`;
// goes on past the end when the array gets shorter
const seek = body => loop(body).replace('i < n && i < this.length', 'i < n').replace('const x = AT(this, i);', 'const x = i < this.length ? AT(this, i) : undefined;');
const gap = 'if (x === undefined && !(i in this))';
const inner = l => `for (let j = 0; j < ${l}.length; j++) { const z = AT(${l}, j); if (z === undefined && !(j in ${l})) continue; ADD(r, z); }`;
const set = body => loop(`${gap} continue; ${body}`);
const back = body => `for (let i = this.length - 1; i >= 0; i--) { const x = i < this.length ? AT(this, i) : undefined; ${body} }`;
const setBack = body => back(`${gap} continue; ${body}`);
// for arrays that never get shorter: they are at least as long as at the start
const lasting = text => text.replaceAll(' && i < this.length', '').replaceAll('i < this.length ? AT(this, i) : undefined', 'AT(this, i)').replace(' if (r.length < n) r.length = n;', '');
export const lasts = name => /^Array\.prototype\.(map|filter|forEach|some|every|find\w*|flat(Map)?|reduce\w*)$/.test(name);
const from = 'let i = s === undefined ? 0 : Math.trunc(s) || 0; if (i < 0) i = Math.max(n + i, 0);';

const callback = make => argc => `(f, t) { ${make(calls(argc))} }`;
// puts a in order. what is in order at the start stays so, when it goes down it is turned around. the rest is put together from parts of 8, then with the start
const order = argc => {
  // asked with the later one first, as V8 does: it matters when f gives no 0 for equal ones
  const after = argc ? '+f(y, x) < 0' : '(typeof x === \'string\' && typeof y === \'string\' ? x > y : `${x}` > `${y}`)';
  return `const n = a.length;
    let r = 1;
    if (n > 7) {
      let down = false;
      for (; r < n; r++) { const x = AT(a, r - 1), y = AT(a, r), c = ${after}; if (r === 1) down = c; else if (c !== down) break; }
      if (down) for (let i = 0, j = r - 1; i < j; i++, j--) { const x = AT(a, i); PUT(a, i, AT(a, j)); PUT(a, j, x); }
    }
    if (r < n) {
      const o = r > 7 ? r : 0;
      for (let s = o, k = o ? o + 1 : r; s < n; k = s + 1) {
        const e = Math.min(s + 8, n);
        for (; k < e; k++) {
          const y = AT(a, k); let i = k;
          for (; i > s; i--) { const x = AT(a, i - 1); if (!(${after})) break; PUT(a, i, x); }
          PUT(a, i, y);
        }
        s = e;
      }
      if (n > 8) { const b = ROOM(n); for (let w = 8, s = o, last = false; !last;) {
        let m = s + w | 0, e = Math.min(m + w | 0, n);
        if (m >= n) {
          w = w << 1; s = o;
          if (w < n - o) continue;
          if (o === 0) break;
          s = 0; m = o; e = n; last = true;
        }
        // from where on the two parts are mixed
        let i = s, j = m, k = m - 1 | 0;
        const y = AT(a, m);
        do { const x = AT(a, k); if (${after}) j = last ? k : s; else i = k + 1 | 0; k = (i + j) >> 1; } while (i < j);
        if (i < m) {
          const t = m - i | 0, z = Math.min(t, b.length);
          for (k = 0; k < z; k++) PUT(b, k, AT(a, i + k));
          for (; k < t; k++) ADD(b, AT(a, i + k));
          for (k = 0, j = m; k < t && j < e; i++) { const x = AT(b, k), y = AT(a, j); if (${after}) { PUT(a, i, y); j++; } else { PUT(a, i, x); k++; } }
          for (; k < t; k++) { PUT(a, i, AT(b, k)); i++; }
        }
        s = e;
      } }
    }`;
};
const ARRAY = {
  map: callback(f => `const r = ROOM(this.length); ${loop(`${gap} { GAP(r, this); r.length = i + 1; continue; } ADD(r, ${f('x', 'i')});`)} if (r.length < n) r.length = n; return r;`),
  filter: callback(f => `const r = []; ${set(`if (${f('x', 'i')}) ADD(r, x);`)} return r;`),
  forEach: callback(f => set(`${f('x', 'i')};`)),
  some: callback(f => `${set(`if (${f('x', 'i')}) return true;`)} return false;`),
  every: callback(f => `${set(`if (!${f('x', 'i')}) return false;`)} return true;`),
  find: callback(f => seek(`if (${f('x', 'i')}) return x;`)),
  findIndex: callback(f => `${seek(`if (${f('x', 'i')}) return i;`)} return -1;`),
  findLast: callback(f => back(`if (${f('x', 'i')}) return x;`)),
  findLastIndex: callback(f => `${back(`if (${f('x', 'i')}) return i;`)} return -1;`),
  flatMap: callback(f => `const r = []; ${set(`const y = ${f('x', 'i')}; if (Array.isArray(y)) { ${inner('y')} } else ADD(r, y);`)} return r;`),
  reduce: argc => argc > 1 ? `(f, r) { ${set('r = f(r, x, i, this);')} return r; }` :
    `(f) { let s = 0; while (s < this.length && AT(this, s) === undefined && !(s in this)) s++; if (s >= this.length) throw new TypeError('Reduce of empty array with no initial value'); let r = AT(this, s); const n = this.length; for (let i = s + 1; i < n && i < this.length; i++) { const x = AT(this, i); ${gap} continue; r = f(r, x, i, this); } return r; }`,
  reduceRight: argc => argc > 1 ? `(f, r) { ${setBack('r = f(r, x, i, this);')} return r; }` : null,
  includes: () => `(v, s) { const n = this.length; ${from} for (; i < n; i++) { const x = AT(this, i); if (x === v || x !== x && v !== v) return true; } return false; }`,
  indexOf: () => `(v, s) { const n = this.length; ${from} for (; i < n; i++) if (AT(this, i) === v && (v !== undefined || i in this)) return i; return -1; }`,
  lastIndexOf: argc => argc > 1 ? null : `(v) { ${back('if (x === v && (v !== undefined || i in this)) return i;')} return -1; }`,
  at: () => `(s) { let i = Math.trunc(s) || 0; if (i < 0) i += this.length; return i >= 0 && i < this.length ? AT(this, i) : undefined; }`,
  concat: argc => `(${list(argc, 'x')}) { const r = this.slice(); ${each(argc, x => `if (Array.isArray(${x})) { for (let i = 0; i < ${x}.length; i++) r.push(AT(${x}, i)); } else r.push(${x});`)} return r; }`,
  flat: argc => argc ? null : `() { const r = []; ${set('if (Array.isArray(x)) { ' + inner('x') + ' } else ADD(r, x);')} return r; }`,
  fill: argc => argc === 1 ? '(v) { for (let i = 0; i < this.length; i++) PUT(this, i, v); return this; }' : null,
  reverse: () => '() { for (let i = 0, j = this.length - 1; i < j; i++, j--) { const x = AT(this, i); PUT(this, i, AT(this, j)); PUT(this, j, x); } return this; }',
  toReversed: () => '() { const r = ROOM(this.length); for (let i = this.length - 1; i >= 0; i--) ADD(r, AT(this, i)); return r; }',
  unshift: argc => argc ? `(${list(argc, 'x')}) { const n = this.length; ${each(argc, x => `this.push(${x});`)} for (let i = n - 1; i >= 0; i--) PUT(this, i + ${argc}, AT(this, i)); ${list(argc, 'x').map((x, i) => `PUT(this, ${i}, ${x});`).join(' ')} return n + ${argc}; }` : null,
  splice: argc => {
    const k = Math.max(argc - 2, 0);
    return `(s, d${list(k, 'x').map(x => ', ' + x).join('')}) { const n = this.length; s = Math.trunc(s) || 0; s = s < 0 ? Math.max(n + s, 0) : Math.min(s, n);
      d = ${argc === 0 ? '0' : argc === 1 ? 'n - s' : 'Math.min(Math.max(Math.trunc(d) || 0, 0), n - s)'};
      const r = []; for (let i = 0; i < d; i++) { const x = AT(this, s + i); if (x === undefined && !(s + i in this)) { GAP(r, this); r.length++; } else ADD(r, x); }
      if (d > ${k}) { for (let i = s + d; i < n; i++) PUT(this, i - d + ${k}, AT(this, i)); for (let i = d - ${k}; i > 0; i--) this.pop(); }
      ${k ? `else if (d < ${k}) { for (let i = ${k} - d; i > 0; i--) this.push(x0); for (let i = n - 1; i >= s + d; i--) PUT(this, i - d + ${k}, AT(this, i)); }
      ${list(k, 'x').map((x, i) => `PUT(this, s + ${i}, ${x});`).join(' ')}` : ''} return r; }`;
  },
  // the function can change the array, so it works on a copy
  sort: argc => `(f) { const l = this.length, a = ROOM(l);
    let u = 0, h = 0;
    for (let i = 0; i < l; i++) { const x = AT(this, i); if (x !== undefined) ADD(a, x); else if (i in this) u = u + 1 | 0; else h = h + 1 | 0; }
    ${order(argc)}
    const m = Math.min(n, this.length), e = n + u | 0;
    for (let i = 0; i < m; i++) PUT(this, i, AT(a, i));
    for (let i = m; i < n; i++) this.push(AT(a, i));
    if (u) for (let i = n; i < e; i++) if (i < this.length) PUT(this, i, undefined); else this.push(undefined);
    // gaps go last, what the function added stays behind them
    if (h) {
      const k = this.length, b = ROOM(k - l);
      for (let i = l; i < k; i++) ADD(b, AT(this, i));
      this.length = e; this.length = k;
      for (let i = l; i < k; i++) { const x = AT(b, i - l); if (x !== undefined) PUT(this, i, x); }
    }
    return this; }`,
  toSorted: argc => `(f) { const l = this.length, a = ROOM(l);
    let u = 0;
    for (let i = 0; i < l; i++) { const x = AT(this, i); if (x !== undefined) ADD(a, x); else u++; }
    ${order(argc)}
    for (; u > 0; u--) ADD(a, undefined);
    return a; }`
};
// what it is made from is no more than its room here
const fill = add => () => `(x) { const r = new this(undefined, x); if (x !== undefined && x !== null) for (const v of x) ${add} return r; }`;
const pair = `{ if ((typeof v !== 'object' || v === null) && typeof v !== 'function') throw new TypeError('Iterator contains non-object'); r.set(v[0], v[1]); }`;
const NEW = { Set: fill('r.add(v);'), WeakSet: fill('r.add(v);'), Map: fill(pair), WeakMap: fill(pair) };
const from_ = (argc, x, i) => argc > 2 ? `f.call(t, ${x}, ${i})` : argc > 1 ? `f(${x}, ${i})` : x;
// what can't be gone over, in the words of the library
const unless = text => `if (x === undefined || x === null) throw new TypeError(${text}); `;
const ITERATED = unless(`(x === null ? 'object null' : 'undefined') + ' is not iterable (cannot read property Symbol(Symbol.iterator))'`);
// one of another kind, the library says which of the empty ones have lost their memory
const converted = '(x) { const n = x.length; if (n === 0) return new this(x); const r = new this(n); for (let i = 0; i < n; i++) r[i] = x[i]; return r; }';
const FROM = {
  __proto__: null,
  'Array.from over': argc => argc < 1 ? null : `(x, f, t) { ${ITERATED}const r = []; let i = 0; for (const v of x) { ADD(r, ${from_(argc, 'v', 'i')}); i++; } return r; }`,
  'Array.from length': argc => argc < 1 ? null : `(x, f, t) { const n = Math.trunc(x.length); if (n > 4294967295) throw new RangeError('Invalid array length'); const r = ROOM(n); for (let i = 0; i < n; i++) ADD(r, ${from_(argc, 'undefined', 'i')}); return r; }`,
  // all values are there before the first call
  'TypedArray.from list': () => '(x) { return new this(x); }',
  'TypedArray.from over': argc => `(x, f, t) { ${unless(`'Argument cannot be nullish'`)}const v = [ ...x ], n = v.length, r = new this(n); for (let i = 0; i < n; i++) r[i] = ${from_(argc, 'AT(v, i)', 'i')}; return r; }`,
  // of at most as many characters
  'TypedArray.from text': argc => `(x, f, t) { const r = new this(x.length); let i = 0; for (const v of x) { r[i] = ${from_(argc, 'v', 'i')}; i++; } if (i === x.length) return r; const s = new this(i); for (let j = 0; j < i; j++) s[j] = r[j]; return s; }`,
  'TypedArray.from length': argc => `(x, f, t) { const n = Math.max(Math.trunc(x.length) || 0, 0), r = new this(n); for (let i = 0; i < n; i++) r[i] = ${from_(argc, 'undefined', 'i')}; return r; }`,
  'TypedArray.of': argc => `(${list(argc, 'x')}) { const r = new this(${argc}); ${each(argc, (x, i) => `r[${i}] = ${x};`)} return r; }`,
  'Object.groupBy': () => `(x, f) { ${unless(`'Object.groupBy called on null or undefined'`)}const r = { __proto__: null }; let i = 0; for (const v of x) (r[f(v, i++)] ??= []).push(v); return r; }`,
  // the second one without a name
  'Proxy.revocable': () => '(x, h) { const proxy = new Proxy(x, h); return { proxy, revoke: (0, () => { REVOKE(proxy); }) }; }',
  'Map.groupBy': () => `(x, f) { ${unless(`'Map.groupBy called on null or undefined'`)}const r = new this(); let i = 0; for (const v of x) { const k = f(v, i++), l = r.get(k); if (l) l.push(v); else r.set(k, [ v ]); } return r; }`
};
for (const x of TYPED) FROM[x + ' typed'] = () => converted;
// what goes over a list, map, set or text is an object like those of the program, with a function for each step. $name: a field only these know
const TEXT = 'String.prototype.Symbol.iterator';
const GOES = {
  [TEXT]: 'Porffor.text.point(s, i)',
  'Array.prototype.values': 'AT(l, i)', 'Array.prototype.keys': 'i', 'Array.prototype.entries': '[ i, AT(l, i) ]',
  'Map.prototype.keys': 'KEY(m, i)', 'Map.prototype.values': 'VALUE(m, i)', 'Map.prototype.entries': '[ KEY(m, i), VALUE(m, i) ]',
  'Set.prototype.values': 'KEY(m, i)', 'Set.prototype.entries': '[ KEY(m, i), KEY(m, i) ]'
};
const ended = '{ this.$at = -1; return { value: undefined, done: true }; }';
for (const k in GOES) {
  const gives = `this.$at = i + ${k === TEXT ? 'Porffor.text.points(s, i)' : '1'} | 0; return { value: ${GOES[k]}, done: false };`;
  if (k === TEXT) {
    FROM[k] = () => '() { return { $text: this, $at: 0 }; }';
    FROM[k + ' next'] = () => `() { const s = this.$text, i = this.$at; if (i < 0 || i >= s.length) ${ended} ${gives} }`;
  } else if (k[0] === 'A') {
    FROM[k] = () => '() { return { $list: this, $at: 0 }; }';
    FROM[k + ' next'] = () => `() { const l = this.$list, i = this.$at; if (i < 0 || i >= l.length) ${ended} ${gives} }`;
  } else {
    FROM[k] = () => '() { return { $map: this, $keys: KEYS(this), $at: FIRST(this) }; }';
    // the keys can have moved to another list, where i is another one
    FROM[k + ' next'] = () => `() { const m = this.$map, k = KEYS(m); let i = this.$at;
      if (i >= 0) { if (k !== this.$keys) { i = FORWARD(m, this.$keys, i); this.$keys = k; } i = NEXT(m, i); } if (i < 0) ${ended} ${gives} }`;
  }
  FROM[k + ' self'] = () => '() { return this; }';
}
export const goes = name => Object.hasOwn(GOES, name);
// the function can add entries and take some away
const entries = value => callback(f => `let k = KEYS(this); for (let i = NEXT(this, FIRST(this)); i >= 0; i = NEXT(this, i)) { ${f(value, 'KEY(this, i)')}; const l = KEYS(this); i = i + 1 | 0; if (l !== k) { i = FORWARD(this, k, i); k = l; } }`);
FROM['Map.prototype.forEach'] = entries('VALUE(this, i)');
FROM['Set.prototype.forEach'] = entries('KEY(this, i)');
// the table of a map or set is the same whatever is done with it
export const overTable = name => /^(Map|Set)\.prototype\./.test(name) && Object.hasOwn(FROM, name);
const within = (argc, store) => { const args = list(argc, 'x').join(', '); return `(${store}f${args && ', ' + args}) { const outer = __Porffor_promise_getContext(); this.enterWith(${store ? 's' : 'undefined'}); try { return f(${args}); } finally { __Porffor_promise_setContext(outer); } }`; };
// replace with a function, a: where something was found, o: the new text up to there
const turned = args => `const v = \`\${f(${args.join(', ')})}\`;`;
const put = 'o = Porffor.text.add(o, s, s, last, a); o = Porffor.text.add(o, s, v, 0, v.length);';
const done = 'return at === 0 ? s : Porffor.text.add(o, s, s, last, s.length);';
// read before the function runs, it can use expressions too
const found = (n, names) => `const a = Porffor.regex.capture(0), b = Porffor.regex.capture(1), x0 = Porffor.text.sub(s, a, b)${list(+n, 'x').map((_, k) => `, x${k + 1} = Porffor.regex.group(r, s, ${k + 1})`).join('')};
  ${turned([ ...list(+n + 1, 'x'), 'a', 's', ...names.length ? [ `{ __proto__: null, ${names.map(x => x.replace(/(\d+):(.*)/, '$2: x$1')).join(', ')} }` ] : [] ])}`;
const REPLACE = {
  text: () => `(p, f) { const s = this, m = \`\${p}\`, a = Porffor.text.index(s, m, 0); if (a < 0) return s; ${turned([ 'm', 'a', 's' ])} return Porffor.text.put(s, a, a + m.length, v); }`,
  texts: () => `(p, f) { const s = this, m = \`\${p}\`, n = m.length; let o = '', last = 0, at = 0;
    while (at <= s.length) { const a = Porffor.text.index(s, m, at); if (a < 0) break; ${turned([ 'm', 'a', 's' ])} ${put} last = a + n; at = n === 0 ? last + 1 : last; } ${done} }`,
  first: (n, ...names) => `(r, f) { const s = this; if (!Porffor.regex.find(r, s, 0)) return s; ${found(n, names)} return Porffor.text.put(s, a, b, v); }`,
  all: (n, ...names) => `(r, f) { const s = this; let o = '', last = 0, at = 0; r.lastIndex = 0;
    while (at <= s.length && Porffor.regex.find(r, s, at)) { ${found(n, names)} ${put} last = b; at = a === b ? b + 1 : b; } ${done} }`
};
const CONTEXT = { run: argc => argc < 2 ? null : within(argc - 2, 's, '), exit: argc => argc < 1 ? null : within(argc - 1, '') };
const IN_CONTEXT = '__Porffor_AsyncLocalStorage.prototype.';
const COLLECTIONS = new Set(Object.keys(NEW));
export const constructs = name => COLLECTIONS.has(name) || name in ELEMENTS;

// without the program seeing it, or by a method of its own
const goneOver = (a, v) => !(v.f & ~S) && (v.f | v.o.length) > 0 && v.o.every(x => x.kind === 'array' ? known(x) : x.kind === 'host' ? x.type in ELEMENTS || !x.leaked && (x.gives || (x.type === 'Set' || x.type === 'Map') && !x.loose) :
  isTyped(x) && !a.gotten(x, a.ITERATOR) && (f => !f.f && f.o.length > 0 && f.o.every(y => y.kind === 'func'))(a.lookup(x, a.ITERATOR)));
// also when it can be missing, which throws. only missing so far: what it is can still come
const orMissing = (a, v) => { const x = withFlags(v, ~NIL); return isBot(x) || goneOver(a, x); };
const builtin = (a, type, key) => { const p = a.clsOf(a.realm[type + 'Prototype']), f = a.lookup(p, key); return !f.f && f.o.length === 1 && f.o[0].native === `${type}.prototype.${key}` && !a.gotten(p, key); };
// made from another one of the same type nothing has to be looked up or called
export const copies = (a, type, v) => !type.startsWith('Weak') && !v.f && v.o.length > 0 && v.o.every(x => x.type === type && x.held && !x.leaked && !x.loose && !a.goneOver(x)) && builtin(a, type, type === 'Map' ? 'set' : 'add');
const justLength = (a, x) => isTyped(x) && x.kind === 'object' && a.listing(x) && !x.extra && !x.accessors && !x.insts.some(o => o.props.size > 1) && [ ...x.fields.values() ].every(f => !f.exists || f.name === 'length') && !a.has(x, a.ITERATOR) && !a.finds(x, a.ITERATOR) &&
  (l => (l.f & NUM) !== 0 && !(l.f & ~(NUM | NZ)) && !l.o.length)(a.lookup(x, 'length'));
const goesBy = (a, x, native) => { const f = a.lookup(x, a.ITERATOR); return !f.f && f.o.length === 1 && f.o[0].native === native; };
const otherKinds = (x, name) => !x.f && x.o.length > 0 && x.o.every(y => y.kind === 'host' && y.type in ELEMENTS && y.type !== name && holdsBigs(y.type) === holdsBigs(name));
const typed = (v, kinds) => v.o.every(x => isTyped(x) && kinds.includes(x.kind));
const callable = (a, f) => f !== undefined && !f.f && f.o.length > 0 && !a.callsAny(f) && f.o.every(x => x.kind === 'func' || x.kind === 'native');
// the function and what it gets as this, by f.call
const called = (a, f, t) => callable(a, f) && (t === undefined || builtin(a, 'Function', 'call'));
const given = (a, key, args) => called(a, args[0], key.startsWith('reduce') ? undefined : args[1]);
// these only look at the array, the same for arrays of the general form
const LOOKS = /^(map|filter|forEach|some|every|find\w*|reduce\w*|includes|indexOf|at)$/;
// and these go over it once or twice, what they put in order is a list of their own
const SORTS = /^(sort|toSorted)$/;
const forAny = key => LOOKS.test(key) || SORTS.test(key);
// the methods these call
const CALLS = { __proto__: null, concat: [ 'slice', 'push' ], unshift: [ 'push' ], splice: [ 'push', 'pop' ], sort: [ 'push' ] };

// how to replace
const replaces = (a, key, thisv, [ by, to ]) => {
  if (thisv.f !== S || thisv.o.length || !callable(a, to) || a.customizes(by, CUSTOM[key])) return false;
  if (!by.o.length) return !(by.f & (O | SYM)) && (key === 'replace' ? 'text' : 'texts');
  if (by.f || !by.o.every(isTyped) || !searches(a, by)) return false;
  const how = by.o.map(o => {
    const { source, flags } = regexOf(o), re = canMatch(source, flags);
    return re && !flags.includes('y') && (key === 'replace' || flags.includes('g')) && !re.names.has('__proto__') && [ flags.includes('g') ? 'all' : 'first', re.count, ...[ ...re.names ].map(([ x, k ]) => `${k}:${x}`) ].join(' ');
  });
  return how.every(x => x === how[0]) && how[0];
};

export const covers = (a, name, thisv, args) => {
  if (name === 'String.prototype.replace' || name === 'String.prototype.replaceAll') {
    const how = args.length > 1 && replaces(a, name.slice(17), thisv, args);
    return how && `${name} ${how}`;
  }
  if (name === TEXT) return thisv.f === S && !thisv.o.length && a.plainIterators();
  if (name.startsWith('Array.prototype.')) {
    const key = name.slice(16);
    if (goes(name)) return !thisv.f && thisv.o.length > 0 && typed(thisv, [ 'array' ]) && a.plainIterators();
    if (!Object.hasOwn(ARRAY, key) || thisv.f || !thisv.o.length || !typed(thisv, [ 'array' ]) && !(forAny(key) && a.above.length === 0 && thisv.o.every(x => x.kind === 'array' && known(x)))) return false;
    if (ANOTHER.test(key) && !a.makesArrays(thisv) || CALLS[key]?.some(k => !builtin(a, 'Array', k))) return false;
    if (CALLING.has(key)) return given(a, key, args);
    switch (key) {
      case 'sort': case 'toSorted': return !args.length || callable(a, args[0]);
      case 'includes': case 'indexOf': case 'lastIndexOf': case 'at': case 'splice': return args.every((x, i) => !(i < 2 && key === 'splice' || i > 0 || key === 'at') || !(x.f & ~(NUM | U)) && !x.o.length);
      case 'concat': return [ thisv, ...args ].every(x => !(x.f & O) && x.o.every(isTyped) && !a.spreads(x));
    }
    return true;
  }
  if (overTable(name)) return !thisv.f && thisv.o.length > 0 && thisv.o.every(x => x.kind === 'host' && x.type === name.slice(0, 3)) && (goes(name) ? a.plainIterators() : called(a, args[0], args[1]));
  if (COLLECTIONS.has(name)) return args.length === 1 && builtin(a, name, name.endsWith('Map') ? 'set' : 'add') && !copies(a, name, args[0]) && goneOver(a, withFlags(args[0], ~NIL));
  if (name in ELEMENTS) return args.length === 1 && otherKinds(args[0], name) && name + ' typed';
  if (/^(Object|Map)\.groupBy$/.test(name)) return args.length > 1 && orMissing(a, args[0]) && callable(a, args[1]) && builtin(a, 'Array', 'push') && (name[0] === 'O' || [ 'get', 'set' ].every(k => builtin(a, 'Map', k)));
  if (name === 'Array.from') {
    if (thisv.f || !thisv.o.length || !args.length || thisv.o.some(x => x !== a.clsOf(a.realm.globals.get('Array'))) || args.length > 1 && !called(a, args[1], args[2])) return false;
    return orMissing(a, args[0]) ? 'Array.from over' : !args[0].f && args[0].o.length > 0 && args[0].o.every(x => justLength(a, x)) && 'Array.from length';
  }
  if (/^\w+Array\.(from|of)$/.test(name)) {
    if (thisv.f || !thisv.o.length || !thisv.o.every(x => x.kind === 'native' && x.native in ELEMENTS)) return false;
    if (name.endsWith('.of')) return 'TypedArray.of';
    const [ x, f ] = args;
    if (!x || f && !called(a, f, args[2])) return false;
    if (!f && !x.f && x.o.length && x.o.every(y => y.kind === 'array' ? known(y) && goesBy(a, y, 'Array.prototype.values') : y.kind === 'host' && y.type in ELEMENTS && thisv.o.every(z => holdsBigs(z.native) === holdsBigs(y.type)) && !a.goneOver(y))) return 'TypedArray.from list';
    if (f && x.f === S && !x.o.length && goesBy(a, a.clsOf(a.realm.StringPrototype), 'String.prototype.Symbol.iterator')) return 'TypedArray.from text';
    return orMissing(a, x) ? 'TypedArray.from over' : !x.f && x.o.length > 0 && x.o.every(y => justLength(a, y)) && 'TypedArray.from length';
  }
  if (name === 'Proxy.revocable') return handles(a, args[1] ?? UNDEF) && (f => !f.f && f.o.length === 1 && f.o[0].native === 'Proxy')(a.lookup(a.global, 'Proxy'));
  if (name.startsWith(IN_CONTEXT)) return Object.hasOwn(CONTEXT, name.slice(IN_CONTEXT.length)) && !thisv.f && thisv.o.length > 0 && thisv.o.every(x => x.type === '__Porffor_AsyncLocalStorage' && !x.loose) && callable(a, args[name.endsWith('run') ? 1 : 0]);
  return false;
};

// on arrays nothing is known about
export const looks = (a, key, args) => a.above.length === 0 && (CALLING.has(key) && LOOKS.test(key) && given(a, key, args) || SORTS.test(key) && callable(a, args[0]) && builtin(a, 'Array', 'push'));

// what x.bind(this, …) gives can be written out, not for a function bound again and again
// others than constructors don't say whether something is an instance, only generators have any
export const binds = (a, x) => x.kind === 'func' && !(x.fn.bound > 2) && !x.fn.titled && !x.anyName && (!x.leaked || isBot(a.read(a.fnNames))) && (!x.fn.generator || isBot(a.read(a.instances))) &&
  (x.fn.constructs ? [ 'name', 'length' ] : [ 'name', 'length', 'prototype' ]).every(k => { const f = a.field(x, k); a.read(f); return !f.exists; });
export const binder = (fn, n, unit) => {
  const own = fn.usesArguments || fn.rest !== null ? [ '...y' ] : list(Math.max(fn.node.params.length - n, +fn.constructs), 'y');
  const given = list(n, 'x'), all = [ ...given, ...own ].join(', '), call = `Porffor.callThis(${[ 'f', 't', ...given, ...own ].join(', ')})`;
  const ast = parse(`(function bind(${[ 't', ...given ].join(', ')}) { const f = this; return ${!fn.constructs ? `(${own.join(', ')}) => ${call}` :
    `function b(${own.join(', ')}) { return new.target === undefined ? ${call} : Porffor.asks(new.target) ? ${own[0] === '...y' ? 'y[0]' : 'y0'} instanceof f ? b : undefined : new.target === b ? new f(${all}) : Reflect.construct(f, [ ${all} ], new.target); }`}; });`);
  resolve(ast, { module: true });
  const f = ast.body[0].expression._f, b = f.node.body.body[1].argument._f;
  f.unit = unit;
  b.name = 'bound ' + fn.jsName;
  b.length = Math.max(fn.length - n, 0);
  b.bound = (fn.bound ?? 0) + 1;
  return f;
};

// the same for f.call.bind(g), which takes what g uses and its this
export const caller = (takes, unit) => {
  const own = takes === Infinity ? '...y' : list(takes, 'y').join(', '), all = `u${own && ', ' + own}`;
  const ast = parse(`(function bind(t) { return (${all}) => Porffor.callThis(t, ${all}); });`);
  resolve(ast, { module: true });
  const f = ast.body[0].expression._f, b = f.node.body.body[0].argument._f;
  f.unit = unit;
  b.name = 'bound call';
  b.length = 0;
  b.bound = 1;
  return f;
};

const MAKING = { __proto__: null, ROOM: 'room', ADD: 'push', GAP: 'gap', REVOKE: 'revoke', KEYS: 'tablekeys', FIRST: 'tablefirst', FORWARD: 'tableforward', NEXT: 'tablenext', KEY: 'tablekey', VALUE: 'tablevalue' };
const texts = new Map();
export const instance = (name, argc, unit) => {
  const key = `${name} ${argc}`, [ own, how, ...rest ] = name.split(' ');
  let ast = texts.get(key);
  if (ast === undefined) {
    const short = goes(own) && how || own.slice(own.lastIndexOf('.') + 1);
    const make = Object.hasOwn(FROM, name) ? FROM[name](argc) : name.startsWith('String.') ? REPLACE[how](...rest) : (name.startsWith('Array.') ? ARRAY : COLLECTIONS.has(name) ? NEW : CONTEXT)[short](argc);
    texts.set(key, ast = make === null ? null : parse(`(function ${own.includes('.') ? short : ''}${how === 'lasting' ? lasting(make) : make});`));
  }
  if (!ast) return null;
  ast = structuredClone(ast);
  let asks = 0;
  const mark = node => {
    children(node, mark);
    const named = !goes(own) ? null : node.type === 'MemberExpression' && !node.computed ? node.property : node.type === 'Property' ? node.key : null;
    if (named?.name?.[0] === '$') named.name = '\x000#' + named.name.slice(1);
    if (node.type === 'CallExpression' && (node.callee.object ?? node.callee).name === 'f') asks++;
    // AT(a, i), PUT(a, i, x): an element that is there
    if (node.type === 'CallExpression' && (node.callee.name === 'AT' || node.callee.name === 'PUT')) {
      const [ object, property, right ] = node.arguments, element = { type: 'MemberExpression', computed: true, optional: false, object, property, _sure: true };
      delete node.callee;
      delete node.arguments;
      Object.assign(node, right ? { type: 'AssignmentExpression', operator: '=', left: element, right } : element);
    }
    // ROOM(n), ADD(r, x): an array with room for n, one more for an array only this has. GAP(r, a): r lacks what a lacks.
    // REVOKE(p): the proxy p can't be used any more. Of a map or set m, KEYS(m): the list its keys are in, FIRST(m): where to
    // start, FORWARD(m, k, i): where what was at i in the list k is now, NEXT(m, i): the next one from i on that isn't deleted
    // or -1, KEY(m, i), VALUE(m, i): what is there
    if (node.type === 'CallExpression' && Object.hasOwn(MAKING, node.callee.name)) {
      const { callee, arguments: expressions } = node;
      delete node.callee;
      delete node.arguments;
      Object.assign(node, { type: 'SequenceExpression', expressions, _rt: MAKING[callee.name] });
    }
  };
  mark(ast);
  resolve(ast, { module: true });
  const fn = ast.body[0].expression._f;
  fn.unit = unit;
  fn.written = name;
  if (asks === 1 && !fn.hasTry) fn.asks = fn.params.findIndex(b => b.name === 'f');
  fn.goesOver = COLLECTIONS.has(name) || /^((Typed)?Array\.from (over|list)|\S+ typed|(Object|Map)\.groupBy|Proxy\.revocable)$/.test(name) || own.startsWith('Array.prototype.') && forAny(own.slice(16));
  return fn;
};
