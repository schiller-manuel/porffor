// what functions that only look at what they are given tell about it: isObject(x), isString(x), Array.isArray(x)
import { Instr } from './build.js';
import { Clone, isTyped, Slot } from './index.js';
import { constOf, constAV, hooks, join, mayFalse, mayTrue, refine, symbolName, withFlags, ANY as ANYTHING, BIG, BOOLEAN, BOT, F, FALSE, N, NIL, NUM, NZ, O, objOf, S, SYM, T, U, UNDEF } from './value.js';

const isFunc = x => x?.type === 'FunctionDeclaration' || x?.type === 'FunctionExpression' || x?.type === 'ArrowFunctionExpression';
const ANY = [ 'any' ]; // true or false, but not known when
const NOTHING = [ 'like', false ]; // what a function without a result gives
const FLIP = { '===': '!==', '!==': '===', '==': '!=', '!=': '==', typeof: '!typeof', '!typeof': 'typeof' };
const MOST = 6;

const only = x => {
  while (x.type === 'ParenthesizedExpression' || x.type === 'ChainExpression') x = x.expression;
  return x;
};
const literal = x => x.type === 'Literal' && !x.regex ? constAV(x.value) :
  x.type === 'Identifier' && x.name === 'undefined' && !x._b || x.type === 'UnaryExpression' && x.operator === 'void' && x.argument.type === 'Literal' ? constAV(undefined) : null;

// the function a variable always holds
const holds = b => {
  if (!b) return null;
  if (b.holds !== undefined) return b.writes < 2 ? b.holds : null;
  const x = b.writes === 1 && b.sets?.length === 1 ? b.sets[0] : null;
  return isFunc(x) ? x._f ?? null : x?.type === 'Identifier' && x._b !== b && x._b?.kind !== 'var' ? holds(x._b) : null;
};

// A test is null (not known), true or false, or a list:
//   ['any'] for true or false, ['like', true or false] for a constant that only counts as it, ['is', b, how, c] b compared with the constant c or only its truth, ['not', x], ['if', x, yes, no],
//   ['call', the variable with the function, its arguments' variables], ['array', b], ['same', x, true or false] for x === true
const testOf = (x, f) => {
  x = only(x);
  const variable = y => (y = only(y)).type === 'Identifier' && y._b && f.params.includes(y._b) && !y._b.writes ? y._b : null;
  const c = literal(x);
  if (c) { const { v } = constOf(c); return typeof v === 'boolean' ? v : [ 'like', !!v ]; }
  switch (x.type) {
    case 'Identifier': return variable(x) && [ 'is', x._b, 'truthy' ];
    case 'UnaryExpression': return x.operator === '!' ? [ 'not', testOf(x.argument, f) ] : x.operator === 'delete' ? ANY : null;
    case 'LogicalExpression': {
      if (x.operator === '??') return null;
      // a && b && c as a && (b && c), so each is only looked at twice
      const { operator } = x, list = [];
      let y = x;
      for (; y.type === 'LogicalExpression' && y.operator === operator; y = only(y.left)) list.unshift(testOf(y.right, f));
      list.unshift(testOf(y, f));
      return list.every(z => z === null) ? null : list.reduceRight((r, l) => operator === '&&' ? [ 'if', l, r, false, true ] : [ 'if', l, true, r, true ]);
    }
    case 'ConditionalExpression': return [ 'if', testOf(x.test, f), testOf(x.consequent, f), testOf(x.alternate, f) ];
    case 'BinaryExpression': {
      if (!FLIP[x.operator]) return /^([<>]=?|in|instanceof)$/.test(x.operator) ? ANY : null;
      let l = only(x.left), r = only(x.right);
      if (literal(l)) [ l, r ] = [ r, l ];
      const c = literal(r), same = x.operator[0] === '=';
      if (!c) return ANY;
      if (variable(l)) return [ 'is', l._b, x.operator, c ];
      // var type = typeof x
      const set = l.type === 'Identifier' && l._b?.writes === 1 ? l._b.sets?.[0] : null;
      if (set?.type === 'UnaryExpression' && set.start < l.start && f.node.body.body?.some(y => y.type === 'VariableDeclaration' && y.declarations.some(z => z.init === set))) l = set;
      if (l.type === 'UnaryExpression' && l.operator === 'typeof') return variable(l.argument) ? [ 'is', only(l.argument)._b, same ? 'typeof' : '!typeof', c ] : ANY;
      const is = constOf(c).v, t = typeof is === 'boolean' && x.operator.length === 3 ? testOf(l, f) : null;
      return t === null ? ANY : same ? [ 'same', t, is ] : [ 'not', [ 'same', t, is ] ];
    }
    case 'CallExpression': {
      if (x.optional || x.arguments.some(y => y.type === 'SpreadElement')) return null;
      const args = x.arguments.map(variable), of = only(x.callee);
      if (!args.some(y => y)) return null;
      if (of.type === 'Identifier') return of._b ? [ 'call', of._b, args ] : null;
      return of.type === 'MemberExpression' && !of.computed && of.property.name === 'isArray' && of.object.type === 'Identifier' && of.object.name === 'Array' && !of.object._b && args[0] ? [ 'array', args[0] ] : null;
    }
  }
  return null;
};

const returns = x => {
  if (!x || typeof x !== 'object' || isFunc(x) || /^Class/.test(x.type)) return false;
  if (Array.isArray(x)) return x.some(returns);
  if (x.type === 'ReturnStatement') return true;
  for (const k in x) if (k[0] !== '_' && returns(x[k])) return true;
  return false;
};
const listOf = x => x.type === 'BlockStatement' ? x.body : [ x ];
const ends = x => x?.type === 'ReturnStatement' || x?.type === 'ThrowStatement';

const blockOf = (list, f, n = 0) => {
  for (let k = n; k < list.length; k++) {
    const x = list[k];
    if (x.type === 'ReturnStatement') return x.argument ? testOf(x.argument, f) : NOTHING;
    if (x.type === 'ThrowStatement') return [ 'never' ];
    if (x.type === 'IfStatement' && returns(x)) {
      const yes = listOf(x.consequent), no = x.alternate ? listOf(x.alternate) : [];
      if (!ends(yes.at(-1)) && yes.some(returns) || !ends(no.at(-1)) && no.some(returns)) return null;
      return [ 'if', testOf(x.test, f), blockOf(ends(yes.at(-1)) ? yes : list, f, ends(yes.at(-1)) ? 0 : k + 1), blockOf(ends(no.at(-1)) ? no : list, f, ends(no.at(-1)) ? 0 : k + 1) ];
    }
    if (returns(x)) return null;
  }
  return NOTHING;
};

// what a function answers, asked for before its source is dropped
export const tests = f => {
  if (f.tests !== undefined) return f.tests;
  const { node } = f;
  f.tests = null;
  if (!isFunc(node) || !f.params.length || f.async || f.generator || f.usesArguments || node.params.some(x => x.type !== 'Identifier') || node.end - node.start > 1500) return null;
  return f.tests = node.body.type === 'BlockStatement' ? blockOf(node.body.body, f) : testOf(node.body, f);
};

// true or false, nothing else
const decides = (t, depth) => {
  if (typeof t === 'boolean') return true;
  if (!t) return false;
  switch (t[0]) {
    case 'like': return false;
    case 'is': return t[2] !== 'truthy';
    case 'if': return decides(t[2], depth) && decides(t[3], depth) && (!t[4] || decides(t[1], depth));
    case 'call': { const f = depth < MOST ? holds(t[1]) : null; return !!f && decides(tests(f), depth + 1); }
  }
  return true;
};

// objects made by classes that extend Array are leaked
export const canBeArray = o => o.kind === 'array' || !!o.realm || !!o.leaked && o.kind === 'object';
const arrays = (v, yes) => yes ? withFlags(v, O, v.o.filter(canBeArray)) :
  withFlags(v, -1, v.o.filter(o => o.kind !== 'array' || o.single?.isArguments));

// the value v of variable b when the test comes out as yes
let steps = 0;
const when = (t, yes, v, b, depth) => {
  if (v === BOT || t === null || ++steps > 5000) return v;
  if (typeof t === 'boolean') return t === yes ? v : BOT;
  switch (t[0]) {
    case 'never': return BOT;
    case 'like': return t[1] === yes ? v : BOT;
    case 'is': return t[1] !== b ? v : t[2] === 'truthy' ? refine(yes ? 'truthy' : 'falsy', v) : refine(yes ? t[2] : FLIP[t[2]], v, t[3]);
    case 'not': return when(t[1], !yes, v, b, depth);
    case 'if': return join(when(t[2], yes, when(t[1], true, v, b, depth), b, depth), when(t[3], yes, when(t[1], false, v, b, depth), b, depth));
    // when it isn't true it can be anything, unless it is always true or false
    case 'same': return t[1] !== null && (yes || decides(t[1], depth)) ? when(t[1], yes === t[2], v, b, depth) : v;
    case 'array': return t[1] === b ? arrays(v, yes) : v;
    case 'call': {
      const f = depth < MOST ? holds(t[1]) : null;
      if (f) for (let n = 0; n < t[2].length; n++) if (t[2][n] === b) v = passed(f, n, yes, v, depth + 1);
      return v;
    }
  }
  return v;
};

const passed = (f, at, yes, v, depth, is) => {
  const b = f.params[at], t = b ? tests(f) : null;
  return b ? when(is === undefined ? t : [ 'same', t, is ], yes, v, b, depth) : v;
};

// the value v of an argument after a call said yes or no, or was equal to is or not
export const told = (o, { at, yes, is }, v) => {
  steps = 0;
  if (o.kind === 'func' && o.fn) return passed(o.fn, at, yes, v, 0, is);
  if (at || o.native !== 'Array.isArray' && o.native !== 'Boolean') return v;
  yes = is === undefined ? yes : yes === is;
  return o.native === 'Boolean' ? refine(yes ? 'truthy' : 'falsy', v) : arrays(v, yes);
};

// what is left of the result v of a call when what it tells about these arguments can't be
export const answers = (f, args, v) => {
  if (f.tests && mayTrue(v) && mayFalse(v)) for (const yes of [ true, false ]) {
    steps = 0;
    if (f.params.some((_, n) => passed(f, n, yes, args[n] ?? UNDEF, 0) === BOT)) return refine(yes ? 'falsy' : 'truthy', v);
  }
  return v;
};

const LONG = 64;
const SIMPLE = new Set([ 'const', 'env', 'envof', 'phi', 'getvar', 'tdz', 'un', 'typeof', 'bin', 'refine', 'instanceof', 'global' ]);

// a version that only shows what the function gives, null when that takes more than going through it once
const trial = (a, fn) => {
  let c = a.trials.get(fn);
  if (c === undefined) {
    const s = fn.async || fn.generator || fn.usesArguments || fn.rest !== null || fn.cls || !fn.node && !fn.tests && fn.library ? null : a.ssaOf(fn);
    c = s && s.instrs.length <= LONG && !s.ops.has('newenv') && s.blocks.every(b => b.preds.every(p => p.id < b.id)) ? new Clone(-1, null, fn, s) : null;
    a.trials.set(fn, c);
  }
  return c;
};

const field = (a, v, key) => {
  let r = v.f & O ? ANYTHING : BOT;
  if (v.f & S && key === 'length' || /^\d/.test(key) || v.f & ~(NIL | NUM | NZ | BIG | SYM | S | T | F)) return ANYTHING;
  for (const p of [ ...a.primitiveProto(v.f), ...v.o ]) r = join(r, a.lookup(p, key));
  return r;
};

const running = new Set();
// sees each instruction gone through, nothing for what isn't known
let watch = null;
const lost = () => { watch?.(); return ANYTHING; };
// what a function without loops gives for these arguments, apart from what else it does
const outcome = (a, x, thisv, args, depth) => {
  if (x.bound && !x.leaked && x.bound.f && !x.bound.takes) {
    a.asking(x);
    const f = a.read(x.bound.f), self = a.read(x.bound.self), all = [ ...x.bound.args.map(s => a.read(s)), ...args ];
    return f.f & O ? lost() : f.o.reduce((r, y) => join(r, outcome(a, y, self, all, depth + 1)), BOT);
  }
  if (x.kind === 'native' && x.native === 'Array.isArray' && args[0]) {
    const v = args[0], yes = v.o.some(o => o.kind === 'array'), no = v.f || v.o.some(o => o.kind !== 'array');
    if (v.f & O || v.o.some(o => !isTyped(o))) lost();
    return v.f & O || v.o.some(o => !/^(array|object|func|regexp|error)$/.test(o.kind) || o.kind !== 'array' && canBeArray(o)) || yes && no ? BOOLEAN : constAV(yes);
  }
  const c = x.kind === 'func' && depth < MOST ? trial(a, x.fn) : null;
  if (!c || running.has(c) || running.size > MOST || (steps += c.vals.length) > 5000) return lost();
  running.add(c);
  try { return run(a, x, c, thisv, args, depth); } finally { running.delete(c); }
};
const run = (a, x, c, thisv, args, depth) => {
  const s = c.ssa;
  c.env = x.env;
  c.vals.fill(BOT);
  c.edges.fill(0);
  c.reach.fill(0);
  const go = (from, to) => { c.reach[to.id] = 1; to.preds.forEach((p, n) => { if (p === from) c.edges[to.first + n] = 1; }); };
  let r = BOT;
  c.reach[s.blocks[0].id] = 1;
  for (const b of s.blocks) if (c.reach[b.id]) for (const i of [ ...b.phis, ...b.ins ]) {
    const val = n => c.vals[i.a[n].id];
    let v = ANYTHING;
    if (SIMPLE.has(i.op)) v = i.op === 'const' ? a.constant(i) : a.eval(c, i);
    else switch (i.op) {
      case 'param': v = args[i.x] ?? UNDEF; break;
      case 'this': v = a.givenThis(c, thisv); break;
      case 'self': v = objOf(x, x.single); break;
      case 'newtarget': v = UNDEF; break;
      case 'asks': v = FALSE; break;
      case 'jmp': go(b, b.succs[0]); continue;
      case 'br': if (mayTrue(val(0))) go(b, b.succs[0]); if (mayFalse(val(0))) go(b, b.succs[1]); continue;
      case 'ret': r = join(r, val(0)); continue;
      case 'throw': lost(); continue;
      case 'getprop': v = field(a, val(0), i.x); break;
      case 'getelem': { const k = val(1), key = k.sym ? symbolName(k.sym) : k.f === S && k.s?.length === 1 ? k.s[0] : null; if (key !== null) v = field(a, val(0), key); break; }
      case 'call': case 'callm': {
        const f = i.op === 'call' ? val(0) : typeof i.x.key === 'string' ? field(a, val(0), i.x.key) : ANYTHING;
        if (f.f) lost();
        if (f.f & O) break;
        const given = i.a.slice(i.op === 'call' ? 2 : 1).map(y => c.vals[y.id]);
        v = f.o.reduce((r, y) => join(r, outcome(a, y, i.op === 'call' ? val(1) : val(0), given, depth + 1)), BOT);
      }
    }
    if (v === undefined || v === null) return lost();
    c.vals[i.id] = v;
    watch?.(c, i);
  }
  return r;
};

// unsure: gives what to answer instead when it only holds without one of the secrets
const quietly = (a, run, unsure) => {
  const { frozen, quiet, secrets } = a, { mixed } = hooks;
  a.quiet ||= frozen ? 2 : 1;
  a.frozen = true;
  if (secrets !== null) { secrets.muddled = false; hooks.mixed = sym => secrets.reveal(sym); }
  try {
    const r = run();
    return secrets !== null && secrets.muddled ? unsure() : r;
  } finally { a.frozen = frozen; a.quiet = quiet; hooks.mixed = mixed; }
};

// what a function gives when argument at is v and the others are anything, or for this v without arguments.
// Kept, and worked out again when something it looked at changes
const answer = (a, x, at, v) => {
  const args = at === 'this' ? [] : Array.from(x.fn.params, (_, n) => n === at ? v : ANYTHING);
  const work = () => quietly(a, () => { steps = 0; return outcome(a, x, at === 'this' ? v : ANYTHING, args, 0); }, () => ANYTHING);
  const all = x.answers ??= new Map(), key = `${at} ${v.o.length ? v.o[0].id : 'type ' + v.f}`;
  let s = all.get(key);
  if (!s) {
    if (a.frozen && a.quiet !== 1) return work();
    // prints: that it reads something doesn't matter for how it is stored
    all.set(key, s = new Slot('answer'));
    s.place = true;
    const i = new Instr('answer', [], () => { const r = work(); a.now = null; a.write(s, r); }, a.main.ssa.blocks[0]), n = { c: a.main, i, queued: false, general: false, last: null };
    i.id = a.main.vals.length;
    i.uses = n.prints = [];
    const { now } = a;
    a.now = n;
    s.av = work();
    a.now = now;
  }
  return a.read(s);
};

// whether only the types of the arguments matter
const exact = (t, depth = 0) => {
  if (!t) return t === false;
  switch (t[0]) {
    case 'any': return false;
    case 'not': case 'same': return exact(t[1], depth);
    case 'if': return exact(t[1], depth) && exact(t[2], depth) && exact(t[3], depth);
    case 'call': { const f = depth < MOST ? holds(t[1]) : null; return !!f && exact(tests(f), depth + 1); }
  }
  return true;
};

const TYPES = [ U, N, T, F, S, NUM | NZ, BIG, SYM ];
const ALL = TYPES.reduce((r, t) => r | t);
// the part of v for which the function gives what was found
export const passing = (a, x, { at, yes, is }, v) => {
  if (v.f & ~ALL || TYPES.reduce((n, t) => v.f & t ? n + 1 : n, v.o.length) < 2 || x.kind !== 'func' || !x.fn || at >= x.fn.params.length || !trial(a, x.fn) || (x.fn.exact ??= exact(tests(x.fn)))) return v;
  const keeps = p => {
    const r = answer(a, x, at, p);
    return is === undefined ? yes ? mayTrue(r) : mayFalse(r) : refine(yes ? '===' : '!==', r, constAV(is)) !== BOT;
  };
  let { f } = v;
  for (const t of TYPES) if (f & t && !keeps(withFlags(ANYTHING, t, []))) f &= ~t;
  const o = v.o.filter(o => keeps(objOf(o, o.single)));
  return f === v.f && o.length === v.o.length ? v : withFlags(v, f, o);
};

// what calling these for one of these objects gives, null when it can't be told
export const outcomes = (a, f, thisv) => {
  if ((f.f | thisv.f) & O) return null;
  let r = BOT;
  for (const x of f.o) for (const o of thisv.o) r = join(r, answer(a, x, 'this', objOf(o, o.single)));
  return r.f & O ? null : r;
};

// goes through all that calling these with such arguments does
export const watched = (a, f, thisv, args, seen) => {
  if (f.f || !f.o.length) return seen();
  watch = seen;
  steps = 0;
  try { quietly(a, () => f.o.forEach(x => outcome(a, x, thisv, args, 0)), seen); } finally { watch = null; }
};
