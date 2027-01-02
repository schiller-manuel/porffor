// which calls in an es module ask a require made by node:module's createRequire, and from where: const r = createRequire(import.meta.url), f = () => r; f()('fs').
// a variable has the values of everything assigned to it anywhere, null when that isn't known
import { patternNames, lexicalNames, varNames, funcScopeNames, SKIP_KEYS } from './modules.js';

const MOST = 8, STEPS = 4000, DEEPEST = 12;
// variables whose value is still being worked out, in any module
const open = new Set();

// what of node's builtins leads to a require or says where the module is
const MEMBERS = {
  module: { default: 'module', Module: 'module', createRequire: 'createRequire' },
  process: { default: 'process', getBuiltinModule: 'getBuiltinModule' },
  url: { default: 'url', URL: 'URL', fileURLToPath: 'fileURLToPath', pathToFileURL: 'pathToFileURL' }
};
export const apiOf = (builtin, name) => !Object.hasOwn(MEMBERS, builtin) ? null : name === '*' ? builtin : Object.hasOwn(MEMBERS[builtin], name) ? MEMBERS[builtin][name] : null;

const uncast = x => { while (x && (x.type === 'ParenthesizedExpression' || x.type.startsWith('TS') && x.expression)) x = x.expression; return x; };
const nameOf = x => x.computed ? typeof x.property.value === 'string' ? x.property.value : null : x.property.name ?? null;

const is = value => [ { is: value } ];
const same = (a, b) => 'is' in a ? 'is' in b && Object.is(a.is, b.is) : 'require' in a ? 'require' in b && a.require === b.require :
  a.fn ? a.fn === b.fn && a.frame === b.frame : a.space ? a.space === b.space : a.api ? a.api === b.api : a.url != null ? a.url === b.url : a.promise != null && a.promise === b.promise;
const join = (a, b) => {
  if (a === null || b === null) return null;
  const out = a.slice();
  for (const x of b) if (!out.some(y => same(x, y))) out.push(x);
  return out.length > MOST ? null : out;
};
const truthy = x => 'is' in x ? !!x.is : true;
const typeOf = x => 'is' in x ? typeof x.is : 'require' in x || x.fn ? 'function' : x.space ? 'object' : x.api ? { module: 'function', process: 'object', url: 'object', meta: 'object' }[x.api] ?? 'function' : 'object';

const pathOf = url => { try { return decodeURIComponent(url.slice(7).replace(/[?#].*/s, '')); } catch { return null; } };
const urlOf = path => 'file://' + encodeURI(path).replace(/[?#]/g, encodeURIComponent);

class Scope {
  constructor(up, names) {
    this.up = up;
    this.own = new Map();
    for (const name of names) this.own.set(name, { name, top: !up, gives: [], reads: [], unknown: false, param: false, from: Infinity });
  }
  find(name) {
    for (let x = this; x; x = x.up) if (x.own.has(name)) return x.own.get(name);
  }
}

export default class Requires {
  // origin(imp) is what an import gives: { api, module }, { requires, name } of another module, { space } for a namespace, or null
  constructor(mod, origin) {
    this.mod = mod;
    this.origin = origin;
    this.bound = new Map(); // identifier -> what it names
    this.calls = [];
    this.asked = new Map(); // call -> { spec, from, quiet }
    this.scopes = new Map(); // function -> the scope of its parameters
    this.declared = new Map(); // function declaration -> its variable
    this.evals = false; // code that can name anything
    this.steps = STEPS;
    this.depth = 0;
    this.within = null; // the variables whose value the code looked at belongs to
    this.bases = new Set(); // the files requires were made for
    this.exported = new Set([ ...mod.exports.values() ].map(x => x.local));
    this.top = new Scope(null, [ ...lexicalNames(mod.body, varNames(mod.body, [])), ...mod.imports.map(x => x.local) ]);
    for (const imp of mod.imports) this.top.own.get(imp.local).imp = imp;
    this.look(mod.body, this.top);
  }

  // names, what they are given and the calls
  look(node, scope) {
    if (Array.isArray(node)) { for (const x of node) this.look(x, scope); return; }
    if (!node?.type) return;
    const inside = names => { scope = new Scope(scope, names); };
    switch (node.type) {
      case 'Identifier': {
        const x = scope.find(node.name);
        if (!x) return;
        this.bound.set(node, x);
        x.reads.push({ node, within: this.within });
        return;
      }
      case 'MemberExpression':
        this.look(node.object, scope);
        if (node.computed) this.look(node.property, scope);
        return;
      case 'Property': case 'MethodDefinition': case 'PropertyDefinition': case 'AccessorProperty':
        if (node.computed) this.look(node.key, scope);
        this.look(node.value, scope);
        this.look(node.decorators, scope);
        return;
      case 'LabeledStatement': return this.look(node.body, scope);
      case 'BreakStatement': case 'ContinueStatement': return;

      case 'VariableDeclarator':
        if (node.init) {
          this.give(node.id, { node: node.init, decl: node.id.type === 'Identifier' ? node : null }, scope);
          this.lookFor(node.id, node.init, scope);
        } else if (node.id.type === 'Identifier') scope.find(node.id.name)?.gives.push({ value: is(undefined) });
        this.lookTarget(node.id, scope);
        return;
      case 'AssignmentExpression':
        if (/^(?:|\?\?|\|\||&&)=$/.test(node.operator)) this.give(node.left, { node: node.right }, scope);
          else this.unknown(node.left, scope);
        this.lookTarget(node.left, scope);
        return this.lookFor(node.left, node.right, scope);
      case 'UpdateExpression':
        this.unknown(node.argument, scope);
        return this.look(node.argument, scope);

      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': {
        if (node.type === 'FunctionDeclaration' && node.id && !this.declared.has(node)) {
          const x = scope.find(node.id.name);
          this.declared.set(node, x);
          x?.gives.push({ value: [ { fn: node, frame: null, of: this } ], decl: node });
          return this.lookFor(node.id, node, scope);
        }
        if (node.type === 'FunctionExpression' && node.id) {
          inside([ node.id.name ]);
          scope.own.get(node.id.name).gives.push({ value: [ { fn: node, frame: null, of: this } ] });
        }
        inside(funcScopeNames(node));
        for (const p of node.params) for (const name of patternNames(p, [])) scope.own.get(name)[p.type === 'Identifier' ? 'param' : 'unknown'] = true;
        this.scopes.set(node, scope);
        this.lookTarget(node.params, scope);
        return this.look(node.body.type === 'BlockStatement' ? node.body.body : node.body, scope);
      }
      case 'ClassDeclaration': case 'ClassExpression':
        this.look(node.decorators, scope);
        if (node.id) {
          if (node.type === 'ClassDeclaration') this.unknown(node.id, scope);
          inside([ node.id.name ]);
          this.unknown(node.id, scope);
        }
        this.look(node.superClass, scope);
        return this.look(node.body, scope);
      case 'CatchClause':
        if (node.param) {
          inside(patternNames(node.param, []));
          this.unknown(node.param, scope);
          this.lookTarget(node.param, scope);
        }
        return this.look(node.body, scope);
      case 'BlockStatement': inside(lexicalNames(node.body, [])); break;
      case 'StaticBlock': inside(varNames(node.body, lexicalNames(node.body, []))); break;
      case 'SwitchStatement':
        this.look(node.discriminant, scope);
        inside(lexicalNames(node.cases.flatMap(x => x.consequent), []));
        return this.look(node.cases, scope);
      case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': {
        const head = node.init ?? node.left;
        if (head?.type === 'VariableDeclaration' && head.kind !== 'var') inside(lexicalNames([ head ], []));
        if (node.left) this.unknown(node.left.type === 'VariableDeclaration' ? node.left.declarations[0].id : node.left, scope);
        break;
      }
      case 'CallExpression':
        if (!node.optional && node.arguments.length === 1 && node.arguments[0].type !== 'SpreadElement') this.calls.push(node);
        if (node.callee.type === 'Identifier' && node.callee.name === 'eval' && !scope.find('eval')) {
          // eval('require') reads it
          const code = node.arguments[0]?.value, x = typeof code === 'string' && /^\s*[\w$]+\s*$/.test(code) ? scope.find(code.trim()) ?? null : undefined;
          if (x === undefined) this.evals = true;
            else x?.reads.push({ node, within: null });
        }
        break;
      case 'WithStatement': this.evals = true; break;
      default: if (node.type.startsWith('TS') && !node.expression) return;
    }
    for (const key in node) if (!SKIP_KEYS.has(key) && key[0] !== '_') this.look(node[key], scope);
  }

  // look at what a variable is given
  lookFor(target, node, scope) {
    const before = this.within, x = target.type === 'Identifier' && scope.find(target.name);
    if (x) this.within = { x, up: before };
    this.look(node, scope);
    this.within = before;
  }

  // what is read in something written to
  lookTarget(node, scope) {
    if (!node) return;
    if (Array.isArray(node)) { for (const x of node) this.lookTarget(x, scope); return; }
    switch (node.type) {
      case 'Identifier': {
        const x = scope.find(node.name);
        if (x) this.bound.set(node, x);
        return;
      }
      case 'ObjectPattern': for (const x of node.properties) {
        if (x.computed) this.look(x.key, scope);
        this.lookTarget(x.type === 'Property' ? x.value : x.argument, scope);
      } return;
      case 'ArrayPattern': return this.lookTarget(node.elements, scope);
      case 'AssignmentPattern': this.lookTarget(node.left, scope); return this.look(node.right, scope);
      case 'RestElement': return this.lookTarget(node.argument, scope);
    }
    this.look(node, scope);
  }

  give(target, from, scope) {
    if (target.type === 'Identifier') {
      const x = scope.find(target.name);
      if (!x) return;
      x.gives.push(from);
      if (from.node.end < x.from) x.from = from.node.end;
    } else if (target.type === 'ObjectPattern') for (const x of target.properties) {
      if (x.type === 'Property' && !x.computed && x.value.type !== 'AssignmentPattern') this.give(x.value, { ...from, keys: [ ...(from.keys ?? []), x.key.name ?? x.key.value ] }, scope);
        else this.unknown(x, scope);
    } else this.unknown(target, scope);
  }

  unknown(target, scope) {
    for (const name of patternNames(target.type === 'Property' ? target.value : target, [])) {
      const x = scope.find(name);
      if (x) x.unknown = true;
    }
  }

  valueOf(x, frame) {
    if (x.unknown || x.param && x.gives.length > 0) return null;
    for (let f = frame; f; f = f.up) if (f.values.has(x)) return f.values.get(x);
    if (x.param) return null;
    if (x.imp) {
      const from = this.origin(x.imp);
      return this.from(from);
    }
    if (!frame && x.value !== undefined) return x.value;
    if (x.now) {
      open.add(x);
      return x.now;
    }
    let value = [];
    for (let round = 0; ; round++) {
      x.now = value;
      let next = value;
      for (const { node, value: given, keys } of x.gives) {
        let v = given ?? this.evaluate(node, frame);
        for (const key of keys ?? []) v = this.read(v, key);
        next = join(next, v);
        if (next === null) break;
      }
      if (next === null || next.length === value.length) { value = next; break; }
      value = next;
      if (round > MOST) { value = null; break; }
      if (!open.has(x)) break;
    }
    x.now = undefined;
    open.delete(x);
    if (!frame && (open.size === 0 || value === null)) x.value = value;
    return value;
  }

  from(origin) {
    return !origin ? null : origin.space ? [ origin ] : origin.api ? [ { api: origin.api } ] : origin.requires ? origin.requires.exportedValue(origin.name) : null;
  }

  // for modules importing it
  exportedValue(name) {
    const x = this.top.own.get(name);
    return x ? this.valueOf(x, null) : null;
  }

  each(value, fn) {
    if (value === null) return null;
    let out = [];
    for (const x of value) if ((out = join(out, fn(x))) === null) return null;
    return out;
  }

  read(value, key) {
    return this.each(value, x => {
      if (x.space) return this.from(this.origin({ dep: x.space, name: key }));
      if (x.api === 'meta') {
        const file = this.mod.file;
        return file.startsWith('data:') ? null : key === 'url' ? is(urlOf(file)) : key === 'filename' ? is(file) : key === 'dirname' ? is(file.slice(0, file.lastIndexOf('/')) || '/') : null;
      }
      if (x.api) {
        const api = apiOf(x.api, key);
        return api ? [ { api } ] : null;
      }
      if (x.url != null) return key === 'href' ? is(x.url) : key === 'pathname' ? is(x.url.slice(7).replace(/[?#].*/s, '')) : null;
      // it throws
      if ('is' in x && x.is == null) return [];
      return null;
    });
  }

  // new URL(text, base)
  url(text, base) {
    if (typeof text !== 'string') return null;
    if (text.startsWith('file:///')) return text;
    if (/^[a-z][a-z\d+.-]*:|^\/\/|[\\\t\n\r]/i.test(text) || typeof base !== 'string' || !base.startsWith('file:///')) return null;
    const [ , path, rest ] = /^([^?#]*)(.*)$/s.exec(text);
    const parts = path[0] === '/' ? [] : base.slice(7).replace(/[?#].*/s, '').split('/').slice(1, -1), names = path.replace(/^\//, '').split('/');
    if (path === '') return null;
    for (const [ i, x ] of names.entries()) {
      if (/^(?:\.|%2e){2}$/i.test(x)) parts.pop();
        else if (!/^(?:\.|%2e)$/i.test(x)) { parts.push(x); continue; }
      if (i === names.length - 1) parts.push('');
    }
    return 'file:///' + encodeURI(parts.join('/')).replaceAll('%25', '%') + rest;
  }

  requireFrom(x) {
    const text = x.url ?? x.is;
    if (typeof text !== 'string') return [ { require: null } ];
    const path = text.startsWith('file:///') ? pathOf(text) : text;
    if (path?.[0] !== '/') return [ { require: null } ];
    const from = path.endsWith('/') ? path + 'noop.js' : path;
    this.bases.add(from);
    return [ { require: from } ];
  }

  called(f, args, frame) {
    if ('is' in f) return [];
    if (f.fn) return this.inside(f, args, (of, frame) => of.run(f.fn.body, frame));
    const [ a = is(undefined), b = is(undefined) ] = args;
    switch (f.api) {
      case 'createRequire': return a === null ? [ { require: null } ] : this.each(a, x => this.requireFrom(x));
      case 'getBuiltinModule': return this.each(a, x => {
        const name = typeof x.is === 'string' ? x.is.replace(/^node:/, '') : null;
        return Object.hasOwn(MEMBERS, name) ? [ { api: name } ] : null;
      });
      case 'fileURLToPath': return this.each(a, x => {
        const text = x.url ?? x.is, path = typeof text === 'string' && text.startsWith('file:///') ? pathOf(text) : null;
        return path === null ? null : is(path);
      });
      case 'pathToFileURL': return this.each(a, x => typeof x.is === 'string' && x.is[0] === '/' && !/[\\\n\r\t]|\/\.{0,2}(?:\/|$)/.test(x.is.slice(1)) ? [ { url: urlOf(x.is) } ] : null);
      // new URL()
      case 'URL': return this.each(a, x => this.each(b, y => {
        const url = this.url(x.url ?? x.is, y.url ?? y.is);
        return url === null ? null : [ { url } ];
      }));
    }
    // require('node:module')
    if ('require' in f) return this.each(a, x => typeof x.is === 'string' && Object.hasOwn(MEMBERS, x.is.replace(/^node:/, '')) ? [ { api: x.is.replace(/^node:/, '') } ] : null);
    return null;
  }

  // a function called with these values, in the module it is written in
  inside({ fn, frame, of }, args, go) {
    if (fn.async || fn.generator || this.depth >= DEEPEST) return null;
    const names = of.scopes.get(fn).own, values = new Map(), { steps, depth } = of;
    for (const [ i, p ] of fn.params.entries()) if (p.type === 'Identifier') values.set(names.get(p.name), args[i] === undefined ? is(undefined) : args[i]);
    of.steps = this.steps;
    of.depth = this.depth + 1;
    const out = go(of, { values, up: frame }), left = of.steps;
    of.steps = steps;
    of.depth = depth;
    this.steps = left;
    return out;
  }

  run(body, frame) {
    if (body.type !== 'BlockStatement') return this.evaluate(body, frame);
    const out = this.returned(body.body, frame);
    return out && (out.ends ? out.value : join(out.value, is(undefined)));
  }

  // what statements return, and whether they never get to their end. null when it isn't known
  returned(list, frame) {
    let value = [];
    for (const x of list) {
      const out = this.result(x, frame);
      if (out === null || (value = join(value, out.value)) === null) return null;
      if (out.ends) return { value, ends: true };
    }
    return { value, ends: false };
  }

  result(x, frame) {
    switch (x.type) {
      case 'ReturnStatement': {
        const value = x.argument ? this.evaluate(x.argument, frame) : is(undefined);
        return value && { value, ends: true };
      }
      case 'ThrowStatement': return { value: [], ends: true };
      case 'BlockStatement': return this.returned(x.body, frame);
      case 'IfStatement': {
        const [ yes, no ] = this.sides(x.test, frame);
        const a = yes ? this.result(x.consequent, frame) : { value: [], ends: true }, b = !no ? { value: [], ends: true } : x.alternate ? this.result(x.alternate, frame) : { value: [], ends: false };
        const value = a && b && join(a.value, b.value);
        return value && { value, ends: a.ends && b.ends };
      }
      case 'TryStatement': {
        const a = this.result(x.block, frame), b = x.handler ? this.result(x.handler.body, frame) : { value: [], ends: true }, last = x.finalizer ? this.result(x.finalizer, frame) : { value: [], ends: false };
        if (last === null || last.ends) return last;
        const value = a && b && join(join(a.value, b.value), last.value);
        return value && { value, ends: a.ends && b.ends };
      }
      case 'VariableDeclaration': case 'ExpressionStatement': case 'FunctionDeclaration': case 'ClassDeclaration': case 'EmptyStatement': return { value: [], ends: false };
    }
    return null;
  }

  // whether a condition can be true and whether it can be false
  sides(test, frame) {
    const v = this.evaluate(test, frame);
    return v === null ? [ true, true ] : [ v.some(truthy), v.some(x => !truthy(x)) ];
  }

  evaluate(node, frame) {
    node = uncast(node);
    if (this.steps-- <= 0) return null;
    switch (node.type) {
      case 'Literal': return node.regex || node.bigint != null ? null : is(node.value);
      case 'TemplateLiteral': {
        let out = is(node.quasis[0].value.cooked);
        for (const [ i, x ] of node.expressions.entries()) out = this.pairs(this.pairs(out, this.evaluate(x, frame), '+'), is(node.quasis[i + 1].value.cooked), '+');
        return out;
      }
      case 'Identifier': {
        const x = this.bound.get(node);
        if (!x) {
          if (!this.mod.esm) switch (node.name) {
            case '__filename': return is(this.mod.file);
            case '__dirname': return is(this.mod.file.slice(0, this.mod.file.lastIndexOf('/')) || '/');
            case 'require': return [ { require: this.mod.file } ];
          }
          return node.name === 'undefined' ? is(undefined) : node.name === 'process' || node.name === 'URL' ? [ { api: node.name } ] : null;
        }
        const v = this.valueOf(x, frame);
        // read before it is first given something
        return node.start < x.from && x.from !== Infinity && x.top ? join(v, is(undefined)) : v;
      }
      case 'FunctionExpression': case 'ArrowFunctionExpression': return [ { fn: node, frame, of: this } ];
      case 'MetaProperty': return node.meta.name === 'import' ? [ { api: 'meta' } ] : null;
      case 'MemberExpression': {
        const key = nameOf(node);
        return key === null ? null : this.read(this.evaluate(node.object, frame), key);
      }
      case 'ImportExpression': {
        const name = typeof node.source.value === 'string' && !node.options ? node.source.value.replace(/^node:/, '') : null;
        return Object.hasOwn(MEMBERS, name) ? [ { promise: name } ] : null;
      }
      case 'AwaitExpression': return this.each(this.evaluate(node.argument, frame), x => x.promise ? [ { api: x.promise } ] : [ x ]);
      case 'SequenceExpression': return this.evaluate(node.expressions.at(-1), frame);
      case 'AssignmentExpression': {
        const right = this.evaluate(node.right, frame);
        return node.operator === '=' ? right : /^(?:\?\?|\|\||&&)=$/.test(node.operator) && node.left.type === 'Identifier' ? this.either(node.operator.slice(0, 2), this.evaluate(node.left, frame), right) : null;
      }
      case 'ConditionalExpression': {
        const [ yes, no ] = this.sides(node.test, frame);
        return join(yes ? this.evaluate(node.consequent, frame) : [], no ? this.evaluate(node.alternate, frame) : []);
      }
      case 'LogicalExpression': {
        const left = this.evaluate(node.left, frame);
        return this.either(node.operator, left, left !== null && left.every(x => !this.goesOn(node.operator, x)) ? [] : this.evaluate(node.right, frame));
      }
      case 'UnaryExpression': {
        if (node.operator === 'void') return is(undefined);
        // node has no require in es modules
        const x = uncast(node.argument);
        if (node.operator === 'typeof' && x.type === 'Identifier' && this.mod.esm && !this.bound.has(x) && [ 'require', 'module', 'exports' ].includes(x.name)) return is('undefined');
        const v = node.operator === 'typeof' || node.operator === '!' ? this.evaluate(x, frame) : null;
        return this.each(v, y => is(node.operator === '!' ? !truthy(y) : typeOf(y)));
      }
      case 'BinaryExpression': return this.pairs(this.evaluate(node.left, frame), this.evaluate(node.right, frame), node.operator);
      case 'CallExpression': case 'NewExpression': {
        if (node.optional) return null;
        const f = this.evaluate(node.callee, frame);
        if (f === null || node.arguments.some(x => x.type === 'SpreadElement')) return null;
        if (node.type === 'NewExpression' !== f.every(x => x.api === 'URL')) return null;
        const args = node.arguments.map(x => this.evaluate(x, frame));
        return this.each(f, x => this.called(x, args, frame));
      }
    }
    return null;
  }

  goesOn(operator, x) {
    return operator === '&&' ? truthy(x) : operator === '||' ? !truthy(x) : 'is' in x && x.is == null;
  }

  either(operator, left, right) {
    return left === null ? null : join(left.filter(x => !this.goesOn(operator, x)), left.some(x => this.goesOn(operator, x)) ? right : []);
  }

  pairs(left, right, operator) {
    return this.each(left, a => this.each(right, b => {
      const plain = 'is' in a && 'is' in b;
      switch (operator) {
        case '===': case '!==':
          return !plain && !('is' in a) && !('is' in b) ? null : is((plain && a.is === b.is) === (operator === '==='));
        case '==': case '!=':
          return plain ? is((a.is == b.is) === (operator === '==')) : ('is' in a ? a : b).is == null && ('is' in a || 'is' in b) ? is(operator === '!=') : null;
        case '<': return plain ? is(a.is < b.is) : null;
        case '>': return plain ? is(a.is > b.is) : null;
        case '<=': return plain ? is(a.is <= b.is) : null;
        case '>=': return plain ? is(a.is >= b.is) : null;
        case '+': return plain ? is(a.is + b.is) : null;
      }
      return null;
    }));
  }

  // whether nobody notices when it isn't evaluated. writes gets the variables it changes
  quiet(node, frame, writes) {
    node = uncast(node);
    if (!node) return true;
    if (this.steps-- <= 0) return false;
    const all = list => list.every(x => this.quiet(x, frame, writes));
    switch (node.type) {
      case 'Literal': case 'FunctionExpression': case 'ArrowFunctionExpression': case 'MetaProperty': case 'Identifier': return true;
      case 'TemplateLiteral': return all(node.expressions) && this.evaluate(node, frame) !== null;
      case 'BinaryExpression': return all([ node.left, node.right ]) && this.evaluate(node, frame) !== null;
      case 'MemberExpression': return !node.computed && this.quiet(node.object, frame, writes) && (this.evaluate(node, frame)?.length ?? 0) > 0;
      case 'UnaryExpression': return [ 'typeof', '!', 'void' ].includes(node.operator) && this.quiet(node.argument, frame, writes);
      case 'SequenceExpression': return all(node.expressions);
      case 'AwaitExpression': return node.argument.type === 'ImportExpression' && this.evaluate(node, frame) !== null;
      case 'LogicalExpression': {
        const left = this.evaluate(node.left, frame);
        return this.quiet(node.left, frame, writes) && (left !== null && left.every(x => !this.goesOn(node.operator, x)) || this.quiet(node.right, frame, writes));
      }
      case 'ConditionalExpression': {
        const [ yes, no ] = this.sides(node.test, frame);
        return this.quiet(node.test, frame, writes) && (!yes || this.quiet(node.consequent, frame, writes)) && (!no || this.quiet(node.alternate, frame, writes));
      }
      case 'AssignmentExpression': {
        const x = this.bound.get(node.left);
        if (!x || !/^(?:|\?\?|\|\||&&)=$/.test(node.operator)) return false;
        writes.add(x);
        return this.quiet(node.right, frame, writes);
      }
      case 'CallExpression': case 'NewExpression': {
        const f = this.evaluate(node.callee, frame);
        if (f === null || f.length === 0 || !this.quiet(node.callee, frame, writes) || !all(node.arguments) || (this.evaluate(node, frame)?.length ?? 0) === 0) return false;
        const args = node.arguments.map(x => this.evaluate(x, frame));
        return f.every(x => {
          if (x.api === 'createRequire') return args[0] != null && args[0].every(y => this.requireFrom(y)[0].require !== null);
          if (x.api) return true;
          if (!x.fn?.params.every(p => p.type === 'Identifier')) return false;
          return this.inside(x, args, (of, frame) => x.fn.body.type === 'BlockStatement' ? of.quietly(x.fn.body.body, frame, writes) : of.quiet(x.fn.body, frame, writes)) ?? false;
        });
      }
    }
    return false;
  }

  quietly(list, frame, writes) {
    for (const x of list) {
      switch (x.type) {
        case 'ReturnStatement': return this.quiet(x.argument, frame, writes);
        case 'ExpressionStatement': if (!this.quiet(x.expression, frame, writes)) return false; break;
        case 'VariableDeclaration': if (x.kind.endsWith('using') || !x.declarations.every(d => d.id.type === 'Identifier' && this.quiet(d.init, frame, writes))) return false; break;
        case 'FunctionDeclaration': case 'EmptyStatement': break;
        case 'BlockStatement': if (!this.quietly(x.body, frame, writes)) return false; break;
        case 'IfStatement': {
          const [ yes, no ] = this.sides(x.test, frame);
          if (!this.quiet(x.test, frame, writes) || yes && !this.quietly([ x.consequent ], frame, writes) || no && x.alternate && !this.quietly([ x.alternate ], frame, writes)) return false;
          break;
        }
        default: return false;
      }
      if (this.result(x, frame)?.ends) return true;
    }
    return true;
  }

  // whether something is a require, node:module, or a function giving one
  carries(value, deep = true) {
    return value !== null && value.some(x => 'require' in x || x.api === 'module' || x.api === 'createRequire' || (deep && x.fn && this.carries(this.called(x, [], null), false)));
  }

  // whether an import has to do with requires
  concerns(from) {
    if (!from) return false;
    if (from.api) return [ 'module', 'createRequire', 'getBuiltinModule' ].includes(from.api);
    if (from.space) return Array.from(from.space.requires?.given.keys() ?? []).length > 0;
    return !!from.requires?.given.has(from.name);
  }

  // the calls with a known text. may(spec, from) tells whether one can be linked (from is null when it isn't known)
  find(may) {
    if (!this.evals) for (const call of this.calls) {
      this.steps = STEPS;
      // commonjs' own is the linker's
      if (call.callee.type === 'Identifier' && call.callee.name === 'require' && !this.bound.has(call.callee)) continue;
      const f = this.evaluate(call.callee, null), made = f?.filter(x => 'require' in x);
      if (!made?.length || !f.every(x => 'is' in x || 'require' in x)) continue;
      const text = this.evaluate(call.arguments[0], null), changes = new Set();
      if (text?.length !== 1 || typeof text[0].is !== 'string' || !this.quiet(call.arguments[0], null, changes) || changes.size > 0) continue;
      const spec = text[0].is, from = made.every(x => x.require === made[0].require) ? made[0].require : null;
      if (may(spec, from)) this.asked.set(call, { spec, from: from ?? this.mod.file, quiet: this.quiet(call.callee, null, changes), changes });
    }

    // changing a variable is only quiet when nobody else reads it
    let hidden;
    for (let more = true; more;) {
      more = false;
      this.dropped = new Set();
      for (const [ call, x ] of this.asked) if (x.quiet) this.namesIn(call.callee, this.dropped);
      hidden = this.hide();
      for (const x of this.asked.values()) if (x.quiet && Array.from(x.changes).some(y => !hidden.has(y))) {
        x.quiet = false;
        more = true;
      }
    }

    // what nobody asks for any more
    for (const x of hidden) if (this.held(x)) for (const { decl } of x.gives) this.drop(decl);

    // before the linker changes anything
    this.own = this.needs(this.mod.body, true);
    this.given = new Map();
    for (const { local } of this.mod.exports.values()) {
      const x = this.top.own.get(local);
      if (x && this.held(x)) this.given.set(local, { x, read: this.needs(x, false), used: this.needs(x, true) });
        else if (x && !x.imp && this.carries(this.valueOf(x, null))) this.given.set(local, null);
    }
  }

  drop(decl) {
    if (!decl) return;
    decl._dropped = true;
    if (decl.type === 'VariableDeclarator') decl.init = { type: 'Identifier', name: 'undefined' };
      else {
        decl.params = [];
        decl.body = { type: 'BlockStatement', body: [] };
      }
  }

  namesIn(node, out) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'Identifier') out.add(node);
    for (const key in node) if (key[0] !== '_' && key !== 'start' && key !== 'end') this.namesIn(node[key], out);
  }

  // known to hold requires (or functions), all given to it without anything to notice
  held(x) {
    if (x.held === undefined) {
      x.held = false;
      this.steps = STEPS;
      const changes = new Set();
      x.held = !x.unknown && !x.param && !x.imp && x.gives.length > 0 && x.gives.every(y => !y.keys && (y.value || y.decl) && (!y.decl || y.value || this.quiet(y.node, null, changes))) &&
        changes.size === 0 && this.carries(this.valueOf(x, null));
    }
    return x.held;
  }

  // the variables that are only read where nothing is evaluated
  hide() {
    const hidden = new Set(this.evals ? [] : this.bound.values());
    for (let more = true; more;) {
      more = false;
      for (const x of hidden) if (x.top && this.exported.has(x.name) || !x.reads.every(({ node, within }) => {
        if (this.dropped.has(node)) return true;
        for (let y = within; y; y = y.up) if (y.x === x || hidden.has(y.x) && this.held(y.x)) return true;
        return false;
      })) {
        hidden.delete(x);
        more = true;
      }
    }
    return hidden;
  }

  // what some code needs of node:module (module), whether a require is given to something not known here (links), and the requires of other modules it uses
  needs(from, used) {
    this.need = { module: false, links: false, uses: [], live: new Map() };
    this.queue = [];
    if (from.gives) this.reach(from, used);
      else this.visit(from, used);
    for (const [ x, used ] of this.queue) for (const { node, value } of x.gives) {
      if (node) this.visit(node, used);
        else if (value[0].fn) this.visit(value[0].fn.params, true), this.visit(value[0].fn.body, used);
    }
    return this.need;
  }

  reach(x, used) {
    const { live } = this.need;
    if (live.has(x) && (!used || live.get(x))) return;
    live.set(x, used);
    this.queue.push([ x, used ]);
  }

  reachFrom(from, used) {
    if (from?.requires) this.need.uses.push([ from, used ]);
    if (from?.module) {
      this.need.module = true;
      this.need.links ||= used && !!from.api;
    }
  }

  // used: whether what comes out may be called with anything
  visit(node, used) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { for (const x of node) this.visit(x, used); return; }
    this.steps = STEPS;
    switch (node.type) {
      case 'Identifier': {
        const x = this.bound.get(node);
        if (x?.imp) this.reachFrom(this.origin(x.imp), used);
          else if (x && (this.held(x) || x.gives.some(y => y.keys))) this.reach(x, used);
        return;
      }
      case 'FunctionDeclaration': {
        const x = this.declared.get(node);
        if (node._dropped || x && this.held(x)) return;
        break;
      }
      case 'FunctionExpression': case 'ArrowFunctionExpression':
        this.visit(node.params, true);
        return this.visit(node.body, used);
      case 'VariableDeclarator': {
        const x = this.bound.get(node.id);
        if (node._dropped || x && this.held(x)) return;
        this.visit(node.id, true);
        return this.visit(node.init, !!x || node.init && this.evaluate(node.init, null) === null);
      }

      case 'BlockStatement': case 'LabeledStatement': case 'ReturnStatement': case 'TryStatement': case 'CatchClause': case 'AwaitExpression': case 'ParenthesizedExpression':
        for (const key in node) if (!SKIP_KEYS.has(key) && key[0] !== '_') this.visit(node[key], used);
        return;
      case 'IfStatement': case 'ConditionalExpression':
        this.visit(node.test, false);
        this.visit(node.consequent, used);
        return this.visit(node.alternate, used);
      case 'LogicalExpression': this.visit(node.left, used); return this.visit(node.right, used);
      case 'SequenceExpression': for (const [ i, x ] of node.expressions.entries()) this.visit(x, used && i === node.expressions.length - 1); return;
      case 'ExpressionStatement': return this.visit(node.expression, false);
      case 'UnaryExpression': return this.visit(node.argument, ![ 'typeof', '!', 'void' ].includes(node.operator));
      case 'BinaryExpression': {
        const more = !/^[!=]==?$/.test(node.operator);
        this.visit(node.left, more);
        return this.visit(node.right, more);
      }

      case 'MemberExpression': {
        const key = nameOf(node), object = this.evaluate(node.object, null);
        if (node.computed) this.visit(node.property, true);
        // where a file is, without asking for it
        if (object?.every(x => 'require' in x) && (key === 'resolve' || key === 'main')) return this.visit(node.object, false);
        if (key !== null && object?.length === 1 && object[0].space && node.object.type === 'Identifier') return this.reachFrom(this.origin({ dep: object[0].space, name: key }), used);
        return this.visit(node.object, used || this.evaluate(node, null) === null);
      }
      case 'ImportExpression': case 'CallExpression': case 'NewExpression': {
        const asked = this.asked.get(node);
        if (asked) return asked.quiet ? undefined : this.visit(node.callee, false);
        if (this.evaluate(node, null)?.some(x => x.api === 'module' || x.promise === 'module')) {
          this.need.module = true;
          this.need.links ||= used;
        }
        if (node.type === 'ImportExpression') break;
        const f = this.evaluate(node.callee, null);
        this.visit(node.callee, used || f === null || f.some(x => 'require' in x));
        return this.visit(node.arguments, !f?.every(x => x.api));
      }

      case 'Property': case 'MethodDefinition': case 'PropertyDefinition': case 'AccessorProperty':
        if (node.computed) this.visit(node.key, true);
        this.visit(node.decorators, true);
        return this.visit(node.value, true);
    }
    for (const key in node) if (!SKIP_KEYS.has(key) && key[0] !== '_') this.visit(node[key], true);
  }

  // which of that a program really needs, once all its modules are known
  start() {
    this.module = this.links = false;
    this.live = new Set();
    this.levels = new Map();
  }

  take(need) {
    this.module ||= need.module;
    this.links ||= need.links;
    for (const x of need.live.keys()) this.live.add(x);
    for (const [ from, used ] of need.uses) from.requires.use(from.name, used);
  }

  // an export another module reads
  use(name, used) {
    const given = this.given.get(name), level = used ? 2 : 1;
    if (!given || this.levels.get(name) >= level) return;
    this.levels.set(name, level);
    this.take(used ? given.used : given.read);
  }

  useAll() {
    for (const name of this.given.keys()) this.use(name, true);
  }

  // without node:module in the program nothing may name it
  dropRest() {
    for (const { x } of [ ...this.given.values() ].filter(x => x)) if (!this.live.has(x)) for (const { decl } of x.gives) this.drop(decl);
    for (const x of new Set(this.bound.values())) if (x.held && !this.live.has(x)) for (const { decl } of x.gives) this.drop(decl);
  }
}

// texts that can be the value of something in a program, so what it may ask a require for: not names of properties or what is only compared
export const askedTexts = (node, out = new Set()) => {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) { for (const x of node) askedTexts(x, out); return out; }
  let passed = null;
  switch (node.type) {
    case 'Literal': if (typeof node.value === 'string') out.add(node.value); return out;
    case 'TemplateLiteral': if (node.expressions.length === 0) out.add(node.quasis[0].value.cooked); break;
    case 'BinaryExpression': passed = [ 'left', 'right' ]; break;
    case 'UnaryExpression': passed = [ 'argument' ]; break;
    case 'SwitchCase': passed = [ 'test' ]; break;
    case 'MemberExpression': passed = [ 'object', 'property' ]; break;
    case 'Property': case 'PropertyDefinition': case 'MethodDefinition': passed = [ 'key' ]; break;
    case 'ExpressionStatement': passed = [ 'expression' ]; break;
    case 'ImportExpression': passed = [ 'source' ]; break;
    case 'ImportDeclaration': case 'ExportAllDeclaration': return out;
    case 'ExportNamedDeclaration': return askedTexts(node.declaration, out);
  }
  for (const key in node) if (key[0] !== '_' && !SKIP_KEYS.has(key) && !(passed?.includes(key) && node[key]?.type === 'Literal')) askedTexts(node[key], out);
  return out;
};
