// what functions that only look at what they are given tell about it: isObject(x), isString(x), Array.isArray(x)
import { constOf, constAV, join, mayFalse, mayTrue, refine, withFlags, BOT, O, UNDEF } from './value.js';

const isFunc = x => x?.type === 'FunctionDeclaration' || x?.type === 'FunctionExpression' || x?.type === 'ArrowFunctionExpression';
const ANY = [ 'any' ]; // true or false, but not known when
const NOTHING = [ 'like', false ]; // what a function without a result gives
const FLIP = { '===': '!==', '!==': '===', '==': '!=', '!=': '==', typeof: '!typeof', '!typeof': 'typeof' };
const MOST = 6;

const only = x => {
  while (x.type === 'ParenthesizedExpression' || x.type === 'ChainExpression') x = x.expression;
  return x;
};
const literal = x => x.type === 'Literal' && !x.regex && x.bigint == null ? constAV(x.value) :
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

const arrays = (v, yes) => yes ? withFlags(v, O, v.o.filter(o => o.kind === 'array' || o.realm || o.loose && o.kind === 'object')) :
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
