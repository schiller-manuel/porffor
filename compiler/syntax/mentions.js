// which names a program has, for deciding what of the language it could use
import { keysOf } from './walk.js';
const NUMBERS = new Set([ 'BigInt', 'BigInt64Array', 'BigUint64Array', 'getBigInt64', 'getBigUint64' ]);
const BIGINT = /\d[\d_]*n\b/;
const isGlobal = x => x?.type === 'ThisExpression' || x?.type === 'Identifier' && x.name === 'globalThis';
const pathOf = x => {
  if (x?.type === 'Identifier') return x.name;
  const key = x?.type === 'MemberExpression' ? x.computed ? x.property.value : x.property.name : null, p = typeof key === 'string' && x.property.type !== 'PrivateIdentifier' ? pathOf(x.object) : null;
  return p && `${p}.${key}`;
};
const library = path => '__' + path.replace(/^globalThis\./, '').replaceAll('.', '_');
const textOf = x => x.value ?? x.quasis?.map(q => q.value.cooked).join('') ?? '';

export default (program, functions) => {
  const out = {
    // keys, members, strings
    keys: new Set(),
    // names in its strings, also with a capital letter; those put together with others
    names: new Set(), words: new Set(), pieces: new Set(),
    // looked for on something of the language, or on the global object
    members: new Set(), globals: new Set(),
    bigints: false,
    arrayIterator: false,
    iterator: false,
    // whether it could change what arrays make: 'constructor' as a text, Symbol.species. the runtime only has them for classes of its own
    species: false,
    // functions of the library it replaces
    replaced: new Set(),
    replaceGlobal(name) {
      if (functions.has(name)) { out.replaced.add(name); out.globals.add(name); }
    },
    // whether a key only known at run time can be this name: one of its own, or up to three of them put together
    composes(name) {
      const put = (s, left, piece) => {
        const upper = s[0].toUpperCase() + s.slice(1);
        if (words.has(upper) && (piece || pieces.has(upper))) return true;
        for (let i = 2; left && i < s.length - 1; i++) if (words.has(upper.slice(0, i)) && put(s.slice(i), left - 1, piece || pieces.has(upper.slice(0, i)))) return true;
        return false;
      };
      return name !== 'constructor' && (keys.has(name) || out.names.has(name)) || put(name, 2, false);
    },
    replace(name) {
      out.replaced.add(name);
      if (name.startsWith('__String_prototype_')) out.replaced.add('__Byte' + name.slice(2));
      if (name === '__Set_prototype_keys') out.replaced.add('__Set_prototype_values');
      // all typed arrays have them from one place
      if (/^__\w+Array_/.test(name)) out.replaced.add(name.replace(/^__\w+?Array_/, '__TypedArray_'));
    }
  };
  const { keys, members, globals, words, pieces } = out;
  const text = s => {
    keys.add(s);
    // 'push pop'.split(' '), JSON.parse('{ "by": "push" }')
    for (const w of (/^[\w$]+([\s,|]+[\w$]+)*$/.test(s) ? s : s.match(/"[\w$]+"/g)?.join('') ?? '').match(/[\w$]+/g) ?? []) {
      out.names.add(w);
      words.add(w[0].toUpperCase() + w.slice(1));
    }
    if (BIGINT.test(s)) written = true;
  };
  const piece = x => {
    if (x.type === 'ConditionalExpression') { piece(x.consequent); piece(x.alternate); }
    else if (x.type === 'BinaryExpression' && x.operator === '+') { piece(x.left); piece(x.right); }
    else if (typeof x.value === 'string' && /^[\w$]+$/.test(x.value)) pieces.add(x.value[0].toUpperCase() + x.value.slice(1));
  };
  let evaluates = false, written = false, ours = false;
  const replaces = x => {
    if (x?.type === 'Identifier') out.replaceGlobal(x.name);
    if (x?.type !== 'MemberExpression') return;
    if (x.computed && /^(globalThis\.)?console$/.test(pathOf(x.object) ?? '')) for (const f of functions) if (f.startsWith('__console_')) out.replaced.add(f);
    const path = pathOf(x), own = path?.replace(/^globalThis\./, '');
    if (own?.includes('.')) out.replace(library(path)); else if (own !== path) out.replaceGlobal(own);
  };
  // Math.x = Math.x || ..., Math.x ||= ... keep what is there
  const keeps = ({ operator, left, right }) => {
    const path = pathOf(left);
    if (!path?.includes('.') || !functions.has('__' + path.replaceAll('.', '_'))) return false;
    return operator === '||=' || operator === '??=' || operator === '=' && right.type === 'LogicalExpression' && right.operator !== '&&' && pathOf(right.left) === path;
  };
  const names = (x, path) => pathOf(x) === path || x?.type === 'Identifier' && x.name === library(path);
  const walk = (x, called) => {
    if (!x || typeof x !== 'object') return;
    if (Array.isArray(x)) { for (const y of x) walk(y, false); return; }
    let changed = null;
    switch (x.type) {
      case 'Literal':
        if (typeof x.value === 'string') text(x.value);
        if (x.bigint != null || NUMBERS.has(x.value)) out.bigints = true;
        if (x.value === 'Proxy') keys.add('Proxy');
        if (!ours && (x.value === 'constructor' || x.value === 'species')) out.species = true;
        break;
      case 'Identifier':
        if (NUMBERS.has(x.name)) out.bigints = true;
        if (x.name === 'Iterator') out.iterator = true;
        if (x.name === 'species' && !ours) out.species = true;
        if (x.name === 'eval' || x.name === 'Function') evaluates = true;
        if (x.name === 'Proxy' || x.name === '__Proxy_revocable') keys.add('Proxy');
        break;
      case 'VariableDeclarator':
        if (x.id.type === 'ObjectPattern' && isGlobal(x.init)) for (const p of x.id.properties) if (p.key?.name) globals.add(p.key.name);
        break;
      case 'BinaryExpression': if (x.operator === '+') piece(x); break;
      case 'CallExpression':
        if (isGlobal(x.arguments[0])) for (const y of x.arguments) if (typeof y.value === 'string') globals.add(y.value);
        // verifyProperty(o, 'key'), for (const k of ['a', 'b']) o[k]
        if (x.arguments.length > 1 ? typeof x.arguments[0].value !== 'string' : /^(hasOwnProperty|propertyIsEnumerable)$/.test(x.callee.property?.name))
          for (const y of x.arguments) if (typeof y.value === 'string') members.add(y.value);
        // falls through
      case 'NewExpression':
        if (x.callee.name === 'Function') for (const y of x.arguments) for (const w of textOf(y).match?.(/[\w$]+/g) ?? []) keys.add(w);
        break;
      case 'ArrayExpression':
        for (const y of x.elements) if (typeof y?.value === 'string') members.add(y.value);
        break;
      case 'TemplateElement':
        text(x.value.cooked ?? '');
        piece({ value: x.value.cooked });
        break;
      case 'Property': case 'MethodDefinition': case 'PropertyDefinition':
        if (!x.computed) keys.add(x.key.name ?? String(x.key.value));
        break;
      case 'MemberExpression':
        if (!x.computed && !called) keys.add(x.property.name);
        break;
      case 'AssignmentExpression': changed = x.left; if (!keeps(x)) replaces(changed); break;
      case 'UpdateExpression': replaces(x.argument); break;
      case 'UnaryExpression': if (x.operator === 'delete') replaces(changed = x.argument); break;
    }
    if (changed?.type === 'MemberExpression' && names(changed.object, 'Array.prototype') && names(changed.property, 'Symbol.iterator')) out.arrayIterator = true;
    if (names(x, 'Symbol.hasInstance')) keys.add('#hasInstance');
    if (x.type === 'CallExpression') { walk(x.callee, true); walk(x.arguments, false); }
      else for (const k of keysOf(x)) walk(x[k], false);
  };
  const runtime = new Set(program._units?.filter(x => x.ours).map(x => x.id));
  for (const x of program.body) {
    ours = runtime.has(x._unit ?? x._hoistedUnit);
    walk(x, false);
  }
  if (evaluates && written) out.bigints = true;
  return out;
};
