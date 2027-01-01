// which of several texts something is: all ways to ask, for texts of all lengths and everything that is none
const n = process.argv.length > 5 ? 2 : 1;
const same = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${got} instead of ${want}`); };

const names = JSON.parse('["","a","b","é","ab","ba","div","dix","span","children","childrem","checked!","onMouseEnter","onMouseLeave","xnMouseEnter","sixteen letters!","sixteen letters?","seventeen letters","contentEditableAndMore","contentEditableAndMorf","xontentEditableAndMore","a\\u0000","\\u0000","日本","日本語の長いテキスト","日","other","chil","onMouseEnterx"]');
// the same as parts of others, also of wide ones
const parts = names.map(x => `<${x}>`.slice(n, -n)), wides = names.map(x => `日${x}日`.slice(n, -n));
const others = [ undefined, null, 0, n, NaN, true, false, {}, [ 'a' ], new String('a'), 5n, Symbol.iterator, () => 'a' ];
const everything = [ ...names, ...parts, ...wides, ...others ];

// compared one by one, each in a call of its own
const is = (x, text) => x === text;
const among = (x, ...texts) => texts.findIndex(t => is(x, t));

function plain(x) {
  switch (x) {
    case '': return 0;
    case 'a': return 1;
    case 'é': return 2;
    case 'ab': return 3;
    case 'div': return 4;
    case 'children': return 5;
    case 'onMouseEnter': return 6;
    case 'onMouseLeave': return 7;
    case 'sixteen letters!': return 8;
    case 'seventeen letters': return 9;
    case 'contentEditableAndMore': return 10;
    case 'a\0': return 11;
    case '日本': return 12;
    case '日本語の長いテキスト': return 13;
  }
  return -1;
}
for (const x of everything) same(plain(x), among(x, '', 'a', 'é', 'ab', 'div', 'children', 'onMouseEnter', 'onMouseLeave', 'sixteen letters!', 'seventeen letters', 'contentEditableAndMore', 'a\0', '日本', '日本語の長いテキスト'), `plain ${String(x)}`);

// only ever texts, and the last of them
function texts(x) { return x === 'span' ? 0 : x === 'dix' ? 1 : x === 'sixteen letters?' ? 2 : x === 'contentEditableAndMorf' ? 3 : x === '\0' ? 4 : -1; }
for (const x of [ ...names, ...parts, ...wides ]) same(texts(x), among(x, 'span', 'dix', 'sixteen letters?', 'contentEditableAndMorf', '\0'), `texts ${x}`);

// one goes on into the next, one is there twice, default stands in the middle, others are no texts
function through(x) {
  let r = '';
  switch (x) {
    case 'a': r += 'a';
    case 'b': r += 'b'; break;
    case 1: r += 'n'; break;
    default: r += 'd';
    case 'div': r += 'v';
    case 'a': r += 'A'; break;
    case null: r += 'N';
    case 'span': r += 's';
  }
  return r;
}
const throughs = { a: 'ab', b: 'b', div: 'vA', span: 's' };
for (const x of everything) same(through(x), typeof x === 'string' ? Object.hasOwn(throughs, x) ? throughs[x] : 'dvA' : x === null ? 'Ns' : x === 1 ? 'n' : 'dvA', `through ${String(x)}`);

// together, from both sides, and turned round
function together(x) {
  let r = '';
  if (x === 'a' || 'b' === x || x === 'div' || x === 'span') r += 1;
  if (x !== 'a' && 'children' !== x && x !== 'checked!') r += 2;
  else if (!(x === 'a')) r += 3;
  const no = x !== 'div' && x !== 'a', yes = x === 'a' || x === 'checked!';
  return r + (no ? 'n' : '') + (yes ? 'y' : '') + (x === 'span' ? 4 : 5);
}
for (const x of everything) {
  const k = among(x, 'a', 'b', 'div', 'span', 'children', 'checked!');
  same(together(x), (k >= 0 && k < 4 ? '1' : '') + (k === 0 || k > 3 ? k ? '3' : '' : '2') + (k === 0 || k === 2 ? '' : 'n') + (k === 0 || k === 5 ? 'y' : '') + (k === 3 ? 4 : 5), `together ${String(x)}`);
}

// with two signs objects become texts
function loosely(x) { return x == 'a' ? 1 : x == 'b' ? 2 : x == 'ab' ? 3 : x == null ? 4 : x != 'div' ? 5 : 6; }
same(everything.map(loosely).join(''), names.concat(parts, wides).map(x => among(x, 'a', 'b', 'ab', '', 'div') === 3 ? 5 : [ 5, 1, 2, 3, 5, 6 ][among(x, 'a', 'b', 'ab', '', 'div') + 1]).join('') + '4455555511555', 'loosely');

// what is read again may have changed
function again(o, change) {
  let r = '';
  if (o.kind === 'a') r += 1; else if (o.kind === 'b') r += 2; else if (o.kind === 'div') r += 3;
  change(o);
  if (o.kind === 'a') r += 4; else if (o.kind === 'b') r += 5; else if (o.kind === 'div') r += 6;
  o.kind = o.kind === 'b' ? 'div' : 'b';
  if (o.kind === 'a' || o.kind === 'b' || o.kind === 'div') r += o.kind;
  return r;
}
same(again({ kind: 'a' }, o => { o.kind = 'b'; }) + again({ kind: 'b' }, () => {}) + again({ kind: 'div' }, o => { o.kind = 'a'; }) + again({ kind: '' + n }, o => { o.kind = 'div'; }), '15div25div34b6b', 'again');
let asked = 0;
const lazy = { get kind() { return [ 'a', 'b', 'div', 'span' ][asked++]; } };
same((lazy.kind === 'x' || lazy.kind === 'b' || lazy.kind === 'y' ? 1 : 2) + ' ' + asked, '1 2', 'getter');

function captured(x) {
  let now = x, r = '';
  const next = () => { now = now === 'a' ? 'b' : now === 'b' ? 'div' : 'a'; };
  for (let i = 0; i < 4; i++) {
    if (now === 'a') { r += 'a'; next(); }
    if (now === 'b') r += 'b';
    else if (now === 'div') r += 'd';
    else if (now === 'a') r += 'A';
    next();
  }
  return r;
}
same(captured('a') + ' ' + captured('b') + ' ' + captured('div') + ' ' + captured('x'), 'abdabd bdabd dabdab abdab', 'captured');

// in loops, with counters that become too large for whole numbers
function loops(list) {
  let big = 2147483000, r = '';
  for (const x of list) {
    big += big;
    switch (x) { case 'a': case 'b': continue; case 'div': r += 'd'; break; case 'other': return r + (x === 'other' ? '!' : '?') + big; }
    big += 1;
    r += x === 'div' ? 'D' : x === 'span' ? 'S' : x === 'a' ? 'never' : x.length;
  }
  return r;
}
same(loops([ 'a', 'div', 'span', 'children', 'b', 'other' ].map(x => `${x}`)), 'dDS8!137438912028', 'loops');

// something else runs in between
function* steps(x) {
  if (x === 'a') yield 1; else if (x === 'b') yield 2;
  x = yield 3;
  if (x === 'a') yield 4; else if (x === 'b') { const y = yield 5; if (x === 'b' || x === 'a' || y === 'b') yield 6; } else if (x === 'div') yield 7;
}
const all = (g, give) => { const r = []; for (let x = g.next(); !x.done; x = g.next(give)) r.push(x.value); return r.join(''); };
same(all(steps('a'), 'b') + ' ' + all(steps('b'), 'div') + ' ' + all(steps('c'), 'a') + ' ' + all(steps('a'), 'c'), '1356 237 34 13', 'steps');

function caught(x) {
  let r = '';
  for (let i = 0; i < 3; i++) {
    try {
      if (x === 'a') throw new Error(x);
      if (x === 'b') r += 'b'; else if (x === 'div') throw x;
      x = 'div';
    } catch (e) {
      r += x === 'a' ? 1 : x === 'b' ? 2 : x === 'div' ? 3 : 4;
      x = 'b';
    } finally { r += x === 'b' || x === 'a' || x === 'div' ? '.' : ','; }
  }
  return r;
}
same([ 'a', 'b', 'div', 'x' ].map(caught).join(' '), '1.b.3. b.3.b. 3.b.3. .3.b.', 'caught');

// of the few it can be, others don't have to be asked for
const few = names.map(x => x === 'a' ? 'first' : x === 'b' ? 'second' : x === 'ab' ? 'third!' : 'fourth');
function known(x) { return x === 'first' ? 1 : x === 'second' ? 2 : x === 'fourth' ? 4 : x === 'third!' ? 3 : x === 'fifth' ? 5 : 0; }
same(few.map(known).join(''), names.map(x => among(x, 'a', 'b', 'ab')).map(k => k < 0 ? 4 : k + 1).join(''), 'known');

// parts of texts, characters, groups of a match
let found = '';
for (const line of [ 'get a', 'set b', 'let c', 'get', ' set', 'get日' ]) {
  const word = line.slice(0, 3);
  found += word === 'get' ? 1 : word === 'set' ? 2 : word === 'let' ? 3 : 4;
  const m = /^(\w+)(?: (\w))?/.exec(line), w = m && m[1];
  found += w === 'get' ? 1 : w === 'set' ? 2 : w === 'let' ? 3 : 4;
  const c = line[4];
  found += c === 'a' ? 1 : c === 'b' ? 2 : c === 'c' ? 3 : c === undefined ? 4 : 5;
}
same(found, '111222333114444114', 'parts');

// a loop over a list between two questions
function* counted(x, list) {
  let n = 0;
  if (x === 'a') n++;
  for (const y of list) n += y;
  if (x === 'b') n += 100; else if (x === 'c') n += 200;
  yield n + (x === 'd' ? 1000 : 0);
}
same([ 'a', 'b', 'c', 'd', 'e' ].map((x, i) => [ ...counted(x, [ i, 10 ]) ]).join(), '11,111,212,1013,14', 'counted');

(async () => {
  let r = '';
  for (const x of [ 'a', 'b', 'div', 'span' ]) {
    if (x === 'a') r += 1; else if (x === 'b') { await 0; r += 2; } else if (x === 'div') r += 3;
    r += await x === 'span' ? 's' : x === 'a' ? 'a' : x === 'b' ? 'b' : 'd';
  }
  same(r, '1a2b3ds', 'async');
  console.log('ok');
})().catch(e => { console.log(e); process.exitCode = 1; });
