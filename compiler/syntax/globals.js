import { patternNames, varNames, lexicalNames } from '../modules.js';
import { isFunc } from './scope.js';

const keyOf = x => x.computed ? x.key.value : x.key.name ?? x.key.value;
const nameOf = x => x.computed ? x.property.value : x.property.name;

// which of `names` a program reads from the global object by a name of its own:
//   var root = freeGlobal || freeSelf || Function('return this')(); ... root.setTimeout
// goes after the object through variables, properties (all with one name are one), and what functions are given and return
export default (body, names) => {
  const goes = new Map(), comes = new Map();
  let scope = null, made = 0, result, plain = false;
  const add = (map, a, b) => map.has(a) ? map.get(a).push(b) : map.set(a, [ b ]);
  const flow = (a, b) => {
    if (!a || !b) return;
    add(goes, a, b);
    add(comes, b, a);
  };

  // where a value is kept: x@3 a variable of the third scope, .x a property or a global, f(0 a parameter, f() a result
  const place = x => {
    switch (x?.type) {
      case 'Identifier':
        for (let s = scope; s; s = s.above) if (s.names.has(x.name)) return x.name + '@' + s.id;
        return x.name.includes('#') ? x.name : '.' + x.name;
      case 'MemberExpression': {
        const name = nameOf(x);
        // each module has exports of its own
        return name == null ? null : name === 'exports' && x.object.name?.includes('#') ? x.object.name : '.' + name;
      }
      case 'CallExpression': case 'NewExpression': {
        const f = x.callee.type === 'SequenceExpression' ? x.callee.expressions.at(-1) : x.callee;
        // Function('return this')(), (0, eval)('this')
        if (f.callee?.name === 'Function' && /^\s*return this\b/.test(f.arguments.at(-1)?.value) || f.name === 'eval' && x.arguments[0]?.value === 'this') return '.globalThis';
        const at = place(f);
        return at && at + '()';
      }
    }
    return null;
  };

  const scoped = (own, fn) => {
    scope = { names: new Set(own), id: ++made, above: scope };
    fn();
    scope = scope.above;
  };
  const func = (fn, at, out, called = false) => {
    const before = [ result, plain ], arrow = fn.type === 'ArrowFunctionExpression', own = varNames(fn.body, arrow ? [] : [ 'arguments' ]);
    for (const x of fn.params) patternNames(x, own);
    if (fn.type === 'FunctionExpression' && fn.id) own.push(fn.id.name);
    scoped(own, () => {
      result = out;
      if (!arrow) plain = called;
      fn.params.forEach((x, i) => into(x, at && at + '(' + i));
      use(fn.body, result);
    });
    [ result, plain ] = before;
  };

  // `x`, an expression or a place, goes into a variable or what a pattern takes apart
  const into = (target, x) => {
    const put = at => typeof x === 'string' ? flow(x, at) : use(x, at);
    switch (target?.type) {
      case 'AssignmentPattern': into(target.left, target.right); return into(target.left, x);
      case 'RestElement': return into(target.argument);
      case 'ArrayPattern': put(); for (const y of target.elements) into(y); return;
      case 'ObjectPattern': {
        const all = '{' + ++made;
        put(all);
        for (const y of target.properties) {
          if (y.type === 'RestElement') { into(y.argument, all); continue; }
          if (y.computed) use(y.key);
          if (names.has(keyOf(y))) flow(all, '?' + keyOf(y));
          into(y.value, '.' + keyOf(y));
        }
        return;
      }
      case 'MemberExpression': use(target.object); if (target.computed) use(target.property);
    }
    put(place(target));
  };

  const use = (x, to) => {
    if (!x || typeof x !== 'object') return;
    if (Array.isArray(x)) { for (const y of x) use(y); return; }
    switch (x.type) {
      case 'Identifier': return flow(place(x), to);
      case 'ThisExpression': return plain && flow('.globalThis', to);
      case 'MemberExpression':
        use(x.object, names.has(nameOf(x)) ? '?' + nameOf(x) : undefined);
        if (x.computed) use(x.property);
        return flow(place(x), to);
      case 'BinaryExpression':
        use(x.left);
        return use(x.right, x.operator === 'in' && names.has(x.left.value) ? '?' + x.left.value : undefined);
      case 'ConditionalExpression': use(x.test); use(x.consequent, to); return use(x.alternate, to);
      case 'LogicalExpression': use(x.left, x.operator === '&&' ? undefined : to); return use(x.right, to);
      case 'SequenceExpression': x.expressions.forEach((y, i) => use(y, i === x.expressions.length - 1 ? to : undefined)); return;
      case 'ChainExpression': return use(x.expression, to);
      case 'VariableDeclarator': return x.init ? into(x.id, x.init) : undefined;
      case 'AssignmentExpression': into(x.left, x.right); return flow(place(x.left), to);
      case 'ReturnStatement': return use(x.argument, result);
      case 'Property': case 'PropertyDefinition': case 'MethodDefinition': case 'AccessorProperty':
        use(x.decorators);
        if (x.computed) use(x.key);
        return use(x.value, '.' + keyOf(x));
      case 'FunctionDeclaration': return func(x, x.id && place(x.id), x.id && place(x.id) + '()');
      case 'FunctionExpression': case 'ArrowFunctionExpression': return func(x, to, to && to + '()');
      case 'CallExpression': case 'NewExpression': {
        // (function (root) { ... })(globalThis), .call(this, globalThis)
        const given = x.callee.type === 'MemberExpression' && x.callee.property.name === 'call', f = given ? x.callee.object : x.callee, first = given ? 1 : 0;
        const at = isFunc(f) ? 'f@' + ++made : place(f);
        if (isFunc(f)) func(f, at, to, !given);
          else use(x.callee);
        x.arguments.forEach((y, i) => use(y, at && i >= first ? at + '(' + (i - first) : undefined));
        return flow(place(x), to);
      }
      case 'BlockStatement': return scoped(lexicalNames(x.body, []), () => use(x.body));
      case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': {
        const head = x.init ?? x.left;
        return scoped(head?.type === 'VariableDeclaration' && head.kind !== 'var' ? lexicalNames([ head ], []) : [], () => { for (const y of [ head, x.test, x.update, x.right, x.body ]) use(y); });
      }
    }
    for (const key in x) if (key[0] !== '_' && key !== 'start' && key !== 'end') use(x[key]);
  };
  use(body);

  const held = new Set([ '.globalThis', '.global' ]);
  for (const x of held) {
    for (const y of goes.get(x) ?? []) held.add(y);
    // what a function under another name gives and is given
    const at = x.lastIndexOf('('), f = x.slice(0, at), rest = x.slice(at);
    if (at !== -1) for (const y of (rest === '()' ? goes : comes).get(f) ?? []) if (y[0] !== '?') held.add(y + rest);
  }
  return new Set([ ...names ].filter(x => held.has('?' + x)));
};
