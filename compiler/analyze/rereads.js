// What a condition says about an element, a property or a captured variable also holds when it is read again, as in
// typeof a[i] === 'number' ? sum + a[i] : sum, as long as nothing in between can have changed it. Which reads these are and
// what comes in between is found once for each function, what that can do is judged by the values it gets
import { Instr, itself } from './build.js';
import { once } from '../syntax/scope.js';
import { ARGS, AV, BOT, ELEMENTS, NIL, NUM, NZ, O, S, SYM, UNDEF, constOf, covers, isPrivate, isStatic, isSymbolName, isTyped, join } from './value.js';

const NEG = { __proto__: null, '==': '!=', '!=': '==', '===': '!==', '!==': '===', '<': '!<', '>': '!>', '<=': '!<=', '>=': '!>=' };
const FLIP = { __proto__: null, '==': '==', '!=': '!=', '===': '===', '!==': '!==', '<': '>', '>': '<', '<=': '>=', '>=': '<=' };
const EQUALS = /^[!=]==?$/, COUNTS = /^([-+*/%&|^]|\*\*|<<|>>>?)$/, ENVS = /^(new|copy|make)env$/, NUMBERED = /^(-?(\d|Infinity$)|NaN$)/;

// a length is a number anyway
const isRead = v => v.op === 'getelem' || v.op === 'getprop' && v.x !== 'length' || v.op === 'getvar';
const loads = v => v.op === 'getelem' || v.op === 'getprop' || v.op === 'getvar';
// what a conversion is given, with what is known of it there
const inner = v => {
  for (;;) {
    const x = itself(v);
    if (x.op !== 'toprim') return v;
    [ v ] = x.a;
  }
};
const isNil = v => (v = itself(v)).op === 'const' && v.x == null;

// what instructions can do to what q reads: nothing, something depending on what they are given, anything
// (a handler can be entered from anywhere in its try block: catch is the last)
const NOTHING = 0, MAYBE = 1, ANYTHING = 2;
const QUIET = new Set([ 'const', 'refine', 'typeof', 'param', 'this', 'self', 'newtarget', 'env', 'envof', 'getvar', 'getmem', 'setmem', 'closure', 'object', 'array', 'regexp', 'arguments', 'tdz', 'br', 'jmp', 'trypush', 'trypop' ]);
const JUDGED = new Set([ 'toprim', 'getprop', 'getelem', 'setprop', 'setelem', 'in', 'instanceof', 'global', 'call', 'callm' ]);
const does = (j, q) => {
  const own = q.op === 'getvar';
  if (j.op === 'setvar') return own && j.x === q.x ? ANYTHING : NOTHING;
  if (ENVS.test(j.op)) return own && j.x.env.includes(q.x) ? ANYTHING : NOTHING;
  if (own && once(q.x)) return NOTHING;
  switch (j.op) {
    case 'un': return j.x === '!' ? NOTHING : MAYBE;
    case 'bin': return EQUALS.test(j.x) && (j.x.length === 3 || j.a.some(isNil)) ? NOTHING : MAYBE;
    case 'rt': return j.x.name === 'coercible' || j.x.name === 'template' ? NOTHING : j.x.name === 'tokey' ? MAYBE : ANYTHING;
  }
  return QUIET.has(j.op) ? NOTHING : JUDGED.has(j.op) ? MAYBE : ANYTHING;
};

// what conditions say about reads, as instructions of no block: b is where it holds
const testsOf = blocks => {
  const tests = new Map();
  const add = (x, b, how, ...others) => {
    x = itself(x);
    if (!isRead(x)) return;
    const t = new Instr('refine', [ x, ...others ], how, b), l = tests.get(x);
    if (l) l.push(t); else tests.set(x, [ t ]);
    // a property tells which object it is of
    if (x.op === 'getprop' && typeof how === 'string' && !/[<>]|instanceof/.test(how) && !isPrivate(x.x)) add(x.a[0], b, { of: x.x, how, maybe: false }, ...others);
  };
  const asks = (v, yes, is, b) => {
    if (v.op === 'callm' && typeof v.x.key !== 'string') return;
    const first = v.op === 'call' ? 2 : 1;
    for (let n = 0; n < 2 && first + n < v.a.length; n++) add(v.a[first + n], b, { at: n, yes, is, key: v.op === 'callm' ? v.x.key : null }, v.a[0]);
  };
  const says = (v, yes, b) => {
    v = itself(v);
    if (isRead(v)) return add(v, b, yes ? 'truthy' : 'falsy');
    switch (v.op) {
      case 'un': if (v.x === '!') says(v.a[0], !yes, b); return;
      case 'instanceof': return add(v.a[0], b, yes ? 'instanceof' : '!instanceof', v.a[1]);
      case 'in': return add(v.a[1], b, { in: yes }, v.a[0]);
      case 'call': case 'callm': return asks(v, yes, undefined, b);
      case 'bin': break;
      default: return;
    }
    if (!(v.x in NEG)) return;
    const equal = EQUALS.test(v.x), same = v.x[0] === '=' === yes, [ l, r ] = v.a.map(x => itself(equal ? x : inner(x)));
    for (const [ x, how, y ] of [ [ l, yes ? v.x : NEG[v.x], r ], [ r, yes ? FLIP[v.x] : NEG[FLIP[v.x]], l ] ]) {
      add(x, b, how, y);
      if (!equal) continue;
      if (x.op === 'typeof') add(x.a[0], b, same ? 'typeof' : '!typeof', y);
      // f(x) === false
      if (y.op !== 'const' || typeof y.x !== 'boolean' || v.x.length < 3) continue;
      if (x.op === 'call' || x.op === 'callm') asks(x, same, y.x, b);
        else if (x.op === 'un' && x.x === '!' || x.op === 'instanceof' || x.op === 'in' || x.op === 'bin' && x.x in NEG) says(x, same === y.x, b);
    }
  };
  for (const b of blocks) {
    const last = b.last();
    if (last.op === 'br') b.succs.forEach((s, n) => { if (s.preds.length === 1) says(last.a[0], n === 0, s); });
  }
  return tests;
};

// the same number for all that read the same from the same, when nothing comes in between
const numbersOf = instrs => {
  const ids = new Int32Array(instrs.length), names = new Map();
  const of = v => ids[itself(inner(v)).id];
  // the environment that has the variable, as far as that is known
  const owner = (v, x) => {
    for (;;) {
      v = itself(v);
      if (!ENVS.test(v.op) || v.x.env.includes(x)) return v.id;
      v = v.a[v.op === 'makeenv' ? 1 : 0];
    }
  };
  for (const i of instrs) {
    let name = null;
    switch (i.op) {
      case 'const': if (i.x == null || /^(string|number|boolean|bigint)$/.test(typeof i.x)) name = `${typeof i.x} ${Object.is(i.x, -0) ? '-0' : i.x}`; break;
      case 'this': name = 'this'; break;
      case 'getvar': name = `var ${i.x.id} ${owner(i.a[0], i.x)}`; break;
      case 'getprop': name = `. ${of(i.a[0])} ${i.x}`; break;
      case 'getelem': name = `[] ${of(i.a[0])} ${of(i.a[1])}`; break;
      case 'un': if (i.x !== '!') name = `${i.x}${i.steps ? 's' : ''} ${of(i.a[0])}`; break;
      case 'bin': if (COUNTS.test(i.x)) name = `${i.x}${i.steps ? 's' : ''} ${of(i.a[0])} ${of(i.a[1])}`; break;
    }
    if (name === null) { ids[i.id] = -1 - i.id; continue; }
    let n = names.get(name);
    if (n === undefined) names.set(name, n = names.size + 1);
    ids[i.id] = n;
  }
  return ids;
};

// whether all ways to one block go through another
const dominance = blocks => {
  const up = new Int32Array(blocks.length).fill(-1);
  const common = (x, y) => {
    while (x !== y) { while (x > y) x = up[x]; while (y > x) y = up[y]; }
    return x;
  };
  up[0] = 0;
  for (let changed = true; changed;) {
    changed = false;
    for (const b of blocks) if (b.id) {
      let n = -1;
      for (const p of b.preds) if (up[p.id] >= 0) n = n < 0 ? p.id : common(p.id, n);
      if (up[b.id] !== n) { up[b.id] = n; changed = true; }
    }
  }
  return (x, y) => { while (y > x) y = up[y]; return x === y; };
};

// more than this isn't worth looking at
const BLOCKS = 64, WAYS = 16, INSTRS = 250, ACTS = 24, DEPTH = 6, NEAREST = 4;

export const rereads = ssa => {
  const { blocks, instrs } = ssa, tests = testsOf(blocks);
  if (!tests.size) return;
  const ids = numbersOf(instrs), tested = new Map();
  for (const x of [ ...tests.keys() ].sort((x, y) => y.id - x.id)) { const l = tested.get(ids[x.id]); if (l) l.push(x); else tested.set(ids[x.id], [ x ]); }
  let dominates = null;

  // what was said about x before i on each of the ways there, null when there is one without
  const waysTo = (x, i) => {
    const all = tests.get(x), out = [], seen = new Set([ i.b ]);
    for (const b of seen) {
      if (b === x.b || !b.preds.length || seen.size > BLOCKS) return null;
      if (!all.some(t => t.b === b)) { for (const p of b.preds) seen.add(p); continue; }
      dominates ??= dominance(blocks);
      out.push(all.filter(t => dominates(t.b.id, b.id)));
      if (out.length > WAYS) return null;
    }
    return out;
  };
  // what can change what last reads on all ways there from first, null when something surely can
  const between = (first, last) => {
    const acts = [];
    let left = INSTRS;
    const over = (b, from, to) => {
      for (let n = from; n < to; n++) {
        const j = b.ins[n], what = does(j, last);
        if (!left-- || what === ANYTHING) return false;
        if (what === MAYBE) acts.push(j);
      }
      return acts.length <= ACTS;
    };
    const from = first.b.ins.indexOf(first) + 1, to = last.b.ins.indexOf(last);
    if (first.b === last.b) return over(first.b, from, to) ? acts : null;
    if (!over(last.b, 0, to)) return null;
    const seen = new Set(), work = [ last.b ];
    while (work.length) {
      const b = work.pop();
      if (!b.preds.length) return null;
      for (const p of b.preds) if (!seen.has(p)) {
        seen.add(p);
        if (!over(p, p === first.b ? from : p === last.b ? to : 0, p.ins.length)) return null;
        if (p !== first.b && p !== last.b) work.push(p);
      }
    }
    return acts;
  };
  const found = (x, i) => {
    const ways = waysTo(x, i);
    if (!ways) return null;
    const needs = [], keys = [], seen = new Set();
    // these have the same number, the one that runs first has the smaller id
    const alike = (p, q, depth) => {
      const x = itself(p), y = itself(q), id = `${x.id} ${y.id}`;
      if (x === y || seen.has(id)) return true;
      seen.add(id);
      if (depth > DEPTH || needs.length > DEPTH) return false;
      if (loads(x)) {
        const [ first, last ] = x.id < y.id ? [ x, y ] : [ y, x ], acts = between(first, last);
        if (!acts) return false;
        needs.push({ last, acts });
      }
      return x.op === 'getvar' || x.a.every((_, n) => {
        const k = inner(x.a[n]), l = inner(y.a[n]);
        if (n || !loads(x)) keys.push([ k, l ]);
        return alike(k, l, depth + 1);
      });
    };
    return alike(x, i, 0) ? { of: x, ways, needs, keys } : null;
  };

  for (const i of instrs) if (isRead(i)) {
    const list = tested.get(ids[i.id]);
    if (!list) continue;
    const at = list.findIndex(x => x.id < i.id);
    for (let n = at; n >= 0 && n < list.length && n < at + NEAREST; n++) {
      const r = found(list[n], i);
      if (!r) continue;
      (ssa.again ??= new Map()).set(i, r);
      // what it has to be looked at again for
      const on = new Set([ r.of ]), all = l => { for (const x of l) on.add(x); };
      for (const w of r.ways) for (const t of w) all(t.a);
      for (const { last, acts } of r.needs) {
        all(last.a);
        for (const j of acts) { all(j.a); if (j.op === 'global') on.add(j); }
      }
      r.keys.forEach(all);
      for (const x of on) if (x.op !== 'const') { const l = (ssa.wakes ??= new Map()).get(x); if (!l) ssa.wakes.set(x, [ i ]); else if (!l.includes(i)) l.push(i); }
      break;
    }
  }
};

// nothing of these runs code of the program when it is converted. that is also true of what isn't reached yet
const simple = v => !(v.f & (O | ARGS)) && !v.o.length;
const numbers = v => !(v.f & ~(NUM | NZ)) && !v.o.length;
// __proto__ is one that only looks
const getters = o => { for (const [ key, p ] of o.props) if (p.get && key !== '__proto__') return true; return false; };
// no getter and no proxy on the way to what x has as key
const still = (a, x, key) => {
  if (isSymbolName(key)) return false;
  for (let p = x; p; p = p.proto) {
    if (p.protoSlot || p.moved || p.anyAccess || p.gives || (p.realm ? !p.single || p.single.unknown?.has(key) : !isTyped(p))) return false;
    const given = p.realm && p.single.props.get(key), f = a.field(p, key);
    a.read(f);
    a.asking(p);
    if (f.accessor || given?.get) return false;
    if (given || f.exists && !f.absent) return true;
  }
  return true;
};
const keeps = (x, key) => x.kind === 'array' && key === 'length' || x.kind === 'host' && !x.moved &&
  (x.type in ELEMENTS ? /^(length|byteLength|byteOffset)$/.test(key) : key === 'size' && (x.type === 'Map' || x.type === 'Set'));
// whether reading this only looks at it
const quietly = (a, o, key) => key !== '__proto__' && !(o.f & O) && !(o.f & ARGS && key !== 'length') &&
  a.primitiveProto(key === 'length' ? o.f & ~S : o.f).every(p => still(a, p, key)) && o.o.every(x => keeps(x, key) || still(a, x, key));
const looks = (a, o, k) => {
  if (!simple(k) || k.f & SYM || o.f & (O | ARGS)) return false;
  const key = constOf(k)?.v;
  if (typeof key === 'string' && !NUMBERED.test(key)) return quietly(a, o, key);
  if (o.f & ~NIL && !(numbers(k) && a.besides() === UNDEF)) return false;
  return o.o.every(x => {
    if (x.kind === 'host') return x.type in ELEMENTS && numbers(k);
    if (!isTyped(x)) return false;
    if (x.kind === 'array') return numbers(k) && a.gapOf() === UNDEF;
    return a.chain(x).every(p => {
      a.asking(p);
      return !p.accessors && !p.anyAccess && !p.protoSlot && !p.moved && !p.gives && (p.realm ? p.single && !getters(p.single) : isTyped(p));
    });
  });
};
// nothing it inherits from is a proxy
const chained = (a, x) => a.chain(x).every(p => {
  a.asking(p);
  return !p.protoSlot && !p.moved && (p.realm || isTyped(p) || p.kind === 'error' || p.kind === 'host' && typeof p.type === 'string');
});
// whether writing key, null for a number, to these leaves alone what q reads
const stays = (a, c, q, list, key) => {
  if (q.op === 'getvar') return true;
  const o = c.vals[q.a[0].id], k = q.op === 'getelem' ? c.vals[q.a[1].id] : null;
  if (k === null) { if (key === null || key === 'length' ? q.x !== 'length' && !NUMBERED.test(q.x) : q.x !== key) return true; }
    else if (key !== null && key !== 'length' && !NUMBERED.test(key) && numbers(k)) return true;
  return (k === null ? a.recv(o, q) : a.recv(o, q, k)).o.every(x => a.chain(x).every(p => !list.includes(p)));
};
// these look at what they're given, or compute with it
const ASKS = /^(Array\.isArray|Number\.is\w+|Object\.is|ArrayBuffer\.isView|Boolean)$/;
const COMPUTES = /^(Math\.(?!sumPrecise)\w+|Number|Number\.parse\w+|String|String\.from\w+|Date\.now|performance\.now|parseInt|parseFloat|isNaN|isFinite|(Number|Boolean|BigInt)\.prototype\.to(String|Fixed|Precision|Exponential)|String\.prototype\.(at|charAt|charCodeAt|codePointAt|concat|startsWith|endsWith|includes|indexOf|lastIndexOf|localeCompare|pad\w+|repeat|slice|substr|substring|toLowerCase|toUpperCase|toString|trim\w*))$/;
const only = (a, c, q, f, on, args) => !f.f && f.o.every(x => {
  if (x.kind !== 'native' || x.bound) return false;
  if (ASKS.test(x.native)) return true;
  if (COMPUTES.test(x.native)) return args.every(simple) && (!x.native.includes('.prototype.') || simple(on));
  return x.native === 'Array.prototype.push' && !on.f && on.o.every(y => isTyped(y) && y.kind === 'array') && a.gapOf() === UNDEF && stays(a, c, q, on.o, null);
});
// whether j leaves alone what q reads
const harmless = (a, c, j, q) => {
  const val = n => c.vals[j.a[n].id];
  switch (j.op) {
    case 'toprim': case 'un': case 'bin': case 'rt': return j.a.every(x => simple(c.vals[x.id]));
    case 'global': return c.vals[j.id] === BOT || isStatic(c.vals[j.id]);
    case 'getprop': return quietly(a, a.recv(val(0), j), j.x);
    case 'getelem': return looks(a, a.recv(val(0), j, val(1)), val(1));
    case 'in': return simple(val(0)) && !(val(1).f & (O | ARGS)) && val(1).o.every(x => chained(a, x));
    case 'instanceof': return !((val(0).f | val(1).f) & O) && val(1).o.every(x => x.kind === 'func' || x.kind === 'native') && !a.decides(val(1)) && val(0).o.every(x => chained(a, x));
    case 'setprop': {
      const o = a.recv(val(0), j);
      return !(o.f & ~NIL) && j.x !== '__proto__' && o.o.every(x => isTyped(x) && (x.kind === 'array' && j.x === 'length' ? simple(val(1)) : a.accessorOn(x, j.x) === null)) && stays(a, c, q, o.o, j.x);
    }
    case 'setelem': {
      const o = a.recv(val(0), j, val(1)), lists = o.o.filter(x => x.kind !== 'host');
      return numbers(val(1)) && !(o.f & ~NIL) && o.o.every(x => x.kind === 'host' ? x.type in ELEMENTS && simple(val(2)) : isTyped(x) && x.kind === 'array' && a.gapOf() === UNDEF) && stays(a, c, q, lists, null);
    }
    case 'call': return only(a, c, q, val(0), val(1), j.a.slice(2).map(x => c.vals[x.id]));
    case 'callm':
      if (typeof j.x.key !== 'string' || val(0).f & (O | ARGS)) return false;
      return a.methods(c, a.recv(val(0), j), j.x.key).every(([ on, f ]) => only(a, c, q, f, on, j.a.slice(1).map(x => c.vals[x.id])));
  }
  return false;
};
// whether q finds what is there. others can write to the bytes of typed arrays
const finds = (a, c, q) => {
  if (q.op === 'getvar') return true;
  const o = c.vals[q.a[0].id];
  if (q.op === 'getprop') return quietly(a, a.recv(o, q), q.x);
  const k = c.vals[q.a[1].id], on = a.recv(o, q, k);
  return looks(a, on, k) && on.o.every(x => x.kind !== 'host');
};

// what is left of v, which i reads, after what was said about it
export const reread = (a, c, i, v) => {
  // tests.js tries functions with values it makes up
  if (!(v instanceof AV) || v === BOT || c.id < 0) return v;
  const { of, ways, needs, keys } = c.ssa.again.get(i), x = c.vals[of.id], from = covers(v, x) ? x : v;
  const r = ways.reduce((r, way) => join(r, way.reduce((r, t) => a.refined(c, t, r), from)), BOT);
  if (covers(r, v)) return v;
  return keys.every(([ k, l ]) => simple(c.vals[k.id]) || simple(c.vals[l.id])) && needs.every(({ last, acts }) => finds(a, c, last) && acts.every(j => harmless(a, c, j, last))) ? r : v;
};
