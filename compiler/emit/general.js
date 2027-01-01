// values nothing is known about: quick checks inline, the rest in library functions
import { ANY, U, O, S, NUM, NZ, SYM, NIL, BOOL, OBJECT, STRING, NUMBER, BOOLEAN, LENGTH, constOf, constAV, isPlain, isPrivate } from '../analyze/value.js';
import { takes } from '../analyze/realm.js';
import { TYPES, TYPE_NAMES, TYPE_FLAGS } from '../types.js';
import { C, piece, num32, undef, convert, callValue, packedList, REGISTERS } from './c.js';
import { CTYPE } from './layout.js';
import { canMatch, textOf } from './regex.js';

const TYPED_ARRAYS = [ 'uint8array', 'int8array', 'uint8clampedarray', 'uint16array', 'int16array', 'uint32array', 'int32array', 'bigint64array', 'biguint64array', 'float16array', 'float32array', 'float64array' ];
const ERRORS = Object.keys(TYPES).filter(x => TYPES[x] >= TYPES.error && TYPES[x] <= TYPES.suppressederror);
const OBJECTS = { __proto__: null, [TYPES.boolean]: 'booleanobject', [TYPES.number]: 'numberobject', [TYPES.string]: 'stringobject' };
// objects with own properties, which can hide methods
const PRIMITIVES = new Set([ 'String', 'ByteString', 'Number', 'Boolean', 'BigInt', 'Symbol' ]);
const GOTTEN = new Set([ 'size', 'description', 'byteLength', 'byteOffset', 'buffer', 'detached', 'resizable', 'growable', 'maxByteLength', 'name', 'message', 'constructor', 'source', 'flags', 'global', 'ignoreCase', 'multiline', 'dotAll', 'unicode', 'sticky', 'hasIndices', 'unicodeSets', 'lastIndex', 'disposed' ]);
const OPS = { __proto__: null, '+': 0, '-': 1, '*': 2, '/': 3, '%': 4, '**': 5, '&': 6, '|': 7, '^': 8, '<<': 9, '>>': 10, '>>>': 11 };
const ORDER = { __proto__: null, '<': 'porf_lt_js', '>': 'porf_gt_js', '<=': 'porf_le_js', '>=': 'porf_ge_js' };
const isText = t => t === TYPES.string || t === TYPES.bytestring;
const jv = (code, av = ANY) => ({ av, rep: 'jv', code });
const bool = code => ({ av: BOOLEAN, rep: 'b', code });
const dbl = code => ({ av: NUMBER, rep: 'f64', code });
const typeNamed = owner => TYPES[owner.toLowerCase()] ?? TYPES['__' + owner.toLowerCase()];
export const ownerOf = name => name.slice(2, name.indexOf('_prototype'));
export const typesOf = owner => owner === 'TypedArray' ? TYPED_ARRAYS : owner === 'Error' ? ERRORS : typeNamed(owner) == null ? [] : [ Object.keys(TYPES).find(k => TYPES[k] === typeNamed(owner)) ];
export const oneByte = s => { for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) > 0xff) return false; return true; };

// null for ones the runtime looks for in another way
export const hashOf = key => {
  if (!key || key === '__proto__' || key === 'Infinity' || key === 'NaN' || !oneByte(key)) return null;
  if (/^(0|[1-9]\d{0,9})$/.test(key) && +key < 2147483647) return +key | 0x80000000;
  const n = key.length, bytes = new DataView(new ArrayBuffer(n + 12)), M = 0xffffffffffffffffn, K = 0x1E3779B185EBCA87n;
  const at = i => bytes.getBigUint64(i, true);
  bytes.setUint32(0, n, true);
  for (let i = 0; i < n; i++) bytes.setUint8(i + 4, key.charCodeAt(i));
  let h = BigInt(n);
  if (n > 12) {
    for (let i = 4; i < n - 4; i += 8) { h = (h ^ at(i)) * K & M; h ^= h >> 32n; }
    h ^= at(n - 4);
  } else {
    const shift = n < 4 ? 32n - h * 8n : 0n, end = at(n < 4 ? 0 : n - 4) << shift & M;
    h = at(0) << shift & M ^ (end << 28n & M | end >> 36n);
  }
  h = h * K & M;
  return Number((h ^ h >> 32n) * K >> 32n & 0x7fffffffn);
};

const print = text => `printf("%.*s", ${text.length}, "${[ ...text ].map(c => '\\' + c.charCodeAt(0).toString(8).padStart(3, '0')).join('')}");`;
const SPECIAL = {
  __proto__: null,
  __Array_of: (b, args, av, typeOf, self) => self ? null : b.arrayOf(args.map(v => ({ type: 'Value', v }))),
  __console_log(b, args, av, typeOf) {
    if (args.length > 1) return null;
    b.lib('__Porffor_consoleIndent', []);
    if (args.length) { const t = typeOf(args[0]); b.lib(isText(t) || args[0].av.f === S && !args[0].av.o.length ? '__Porffor_printString' : t === TYPES.number ? '__Porffor_print' : '__Porffor_consolePrint', args); }
    b.line(print('\n'));
    return b.em.constV(undefined);
  }
};

export default (Body, Emitter, typeOfAV) => {
  const B = Body.prototype, E = Emitter.prototype;
  const typeOf = v => v.type !== undefined ? v.type : v.t && !v.t.text && !v.t.narrowed ? v.t.type : typeOfAV(v.av);
  B.jv = function (v) { return v.rep === 'x' ? 'JV_UNDEFINED' : this.em.conv(v, 'jv'); };
  B.hold = function (v) { return v.rep === 'jv' && /^\w+$/.test(v.code) && !v.t ? v : { av: v.av, rep: 'jv', code: this.temp('jsval', this.jv(v)), type: typeOf(v), maybeGlobal: v.maybeGlobal }; };
  B.raw = function (v) { return piece(C.jsval, this.jv(v)); };
  B.lib = function (name, args, av = ANY) {
    for (const p = this.link.signatureOf(name)?.params ?? []; args.length < p.length;) args = [ ...args, this.em.constV(undefined) ];
    if (av === BOOLEAN && this.link.signatureOf(name)?.ret !== C.jsval) return bool(this.temp('int', this.link.call(name, args.map(x => this.arg(x))).text));
    return this.builtin(name, args, av);
  };

  B.evaluate = function (node, av = ANY) {
    switch (node.type) {
      case 'Value': return node.v;
      case 'Literal': return this.literalValue(node, av);
      case 'Identifier': return this.named_(node.name, av);
      case 'ThisExpression': return this.receiverValue(av);
      case 'MemberExpression': {
        const own = this.builtinName(node);
        if (own) return this.named_(own, av);
        const from = node.computed && !this.em.main && this.builtinName(node.object);
        if (from) this.link.wantAll(from);
        return this.getAny(this.evaluate(node.object), this.keyOf(node), av);
      }
      case 'AssignmentExpression': {
        const o = this.evaluate(node.left.object), k = this.keyOf(node.left), v = this.evaluate(node.right);
        this.setAny(o, k, v);
        return v;
      }
      case 'CallExpression': return this.callSyntax(node, av);
      case 'NewExpression': return this.newAny(node.callee, this.argumentsOf(node.arguments), av);
      case 'BinaryExpression': return this.binaryAny(node.operator, this.evaluate(node.left), this.evaluate(node.right), node.right);
      case 'UnaryExpression': {
        if (node.operator === 'delete') return this.deleteAny(this.evaluate(node.argument.object), this.keyOf(node.argument));
        return this.unaryAny(node.operator, this.evaluate(node.argument));
      }
      case 'ArrayExpression': return this.arrayOf(node.elements);
      case 'ObjectExpression': return this.objectOf(node.properties.map(p => p.key.name ?? String(p.key.value)), node.properties.map(p => this.evaluate(p.value)));
    }
    throw new Error('general ' + node.type);
  };
  B.keyOf = function (m) {
    if (!m.computed) return String(m.property.name);
    if (m.property.type !== 'Literal') return this.evaluate(m.property);
    const { value } = m.property;
    return typeof value === 'string' && !/^[\d-]/.test(value) ? value : this.evaluate(m.property);
  };
  B.literalValue = function (node, av) {
    if (node.regex) {
      const parts = [ this.em.constV(node.regex.pattern), this.em.constV(node.regex.flags) ];
      this.matcher(node.regex.pattern, node.regex.flags);
      const site = !this.once() && oneByte(node.regex.pattern) ? this.link.site(this.f) : null;
      return site ? this.lib('__Porffor_regex_literal', [ ...parts, site ], av) : this.lib('__Porffor_regex_compile', parts, av);
    }
    if (typeof node.value === 'string') for (const m of node.value.matchAll(/\.prototype\.([\w$]+)/g)) this.link.demand(m[1]);
    return this.em.constV(node.value);
  };
  B.matcher = function (source, flags) {
    flags = flags.replace('d', '');
    try { new RegExp(source, flags); } catch { return; }
    if (textOf(source, flags) !== null || !canMatch(source, flags)) return;
    this.em.regexps.list(source, flags, this.em.conv(this.em.constV(source), 'box'));
    this.link.include('__Porffor_regex_matcherOf');
  };
  B.once = function () { return !!this.f.topLevel && !this.f.loops; };

  B.builtinName = function (node) {
    const path = n => n.type === 'Identifier' ? n.name.startsWith('__') ? n.name.slice(2) : n.name === 'globalThis' ? '' : n.name : n.type === 'MemberExpression' && !n.computed && n.property.type === 'Identifier' ? (p => p === null ? null : p === '' ? n.property.name : `${p}_${n.property.name}`)(path(n.object)) : null;
    if (node.type !== 'MemberExpression') return node.type === 'Identifier' && this.link.isName(node.name) && !this.replaced(node.name) ? node.name : null;
    const key = node.property.name;
    if (node.computed || !key || /^(length|name|__proto__|propertyIsEnumerable|hasOwnProperty|isPrototypeOf)$/.test(key)) return null;
    const p = path(node), at = p?.lastIndexOf('_' + key);
    if (p === null) return null;
    if (at <= 0) return this.link.isName(p) && p !== 'TypedArray' && p !== 'null' && !this.replaced(p) ? p : null;
    const owner = p.slice(0, at), name = '__' + p;
    if (owner === 'Porffor' || owner.startsWith('Porffor_') && this.link.isName(name)) return name;
    if (!this.link.isName(owner) && !this.link.isName('__' + owner) || this.replaced(name)) return null;
    if (TYPED_ARRAYS.includes(owner.toLowerCase()) && this.link.isFunction('__TypedArray_' + key)) return '__TypedArray_' + key;
    if (this.link.isName(name)) return name;
    return this.link.isName(name + '$get') && !this.link.isName(name + '$set') ? name : null;
  };
  B.named_ = function (name, av) {
    if (name === 'undefined') return this.em.constV(undefined);
    if (name === 'NaN') return this.em.constV(NaN);
    if (name === 'Infinity') return this.em.constV(Infinity);
    if (!this.link.isName(name) && this.link.isFunction(name + '$get')) { const at = name.indexOf('_prototype_'); return this.callBuiltin(name + '$get', this.named_(at === -1 ? name.slice(2, name.indexOf('_', 2)) : name.slice(0, at + 10), ANY), [], av); }
    if (av === ANY && name.startsWith('__Symbol_')) av = this.em.symbolNamed(name.slice(9));
    return this.result(this.link.isName(name) || name.startsWith('__') ? this.link.value(this.f, name) : this.link.globalGet(this.f, name), av);
  };

  const named = k => {
    const c = typeof k !== 'string' && k.av && !k.av.sym && constOf(k.av);
    return c && typeof c.v === 'string' && !/^[\d-]/.test(c.v) ? c.v : k;
  };
  const isNumber = v => !(v.av.f & ~(NUM | NZ)) && !v.av.o.length;
  B.boxed = function (v) {
    const code = this.em.conv(v, 'box');
    return v.effect || /\x01[FSQ]/.test(code) ? this.temp('u64', code) : code;
  };
  // the runtime's functions for keys like this, and the key as they take it
  B.anyKey = function (k) {
    if (!isNumber(k)) return [ 'key', this.boxed(this.keyOnce(k)) ];
    const rep = k.rep === 'i32' || k.rep === 'i64' ? k.rep : 'f64', code = this.em.conv(k, rep);
    return [ rep === 'f64' ? 'num' : 'int', k.effect ? this.temp(CTYPE[rep], code) : code ];
  };
  B.getAny = function (o, k, av = ANY) {
    k = named(k);
    const t = typeOf(o);
    if (typeof k !== 'string') {
      if (k.av.sym) {
        const own = this.em.symbolKey(k.av.sym);
        if (own) this.asked('Symbol_' + own, o, t);
        return this.getNamed(o, k, null, av);
      }
      if (this.em.main) return this.lib('__Porffor_get_at', [ o, k ], av);
      for (const x of k.av.s ?? []) this.asked(x, o, t);
      if (k.av.f & S || k.av.o.length) this.link.demandAny(t == null && o.maybeGlobal);
      this.link.include('__Porffor_get_at');
      const from = this.boxed(o), [ kind, key ] = this.anyKey(k);
      return this.result(piece(C.jsval, `porf_${kind}_get${kind === 'key' ? this.paired('get') : ''}(${from}, ${key})`), av);
    }
    if (k === 'length') return this.lengthAny(o, t, av);
    const gets = GOTTEN.has(k) ? this.link.prototypeGetters(k) : [], of = t === null ? null : gets.find(x => typesOf(ownerOf(x)).some(y => TYPES[y] === t));
    if (of && !this.getsOwn(o.av, k)) { this.asked(k, o, t); return this.getNamed(o, k, t, av); }
    if (k === 'size' && (t === TYPES.map || t === TYPES.set)) {
      const p = this.temp('u32', `(u32)${this.em.conv(o, 'box')}`);
      return { av: LENGTH, rep: 'i32', code: `(*(i32*)(MEM + *(u32*)(MEM + ${p})) - *(i32*)(MEM + ${p} + 16))` };
    }
    this.asked(k, o, t);
    // in the header until a regexp has own props
    if (k === 'lastIndex' && !this.em.main && (t == null || t === TYPES.regexp)) {
      const r = this.hold(o), out = this.temp('jsval', 'JV_UNDEFINED');
      this.line(`if (porf_jv_type(${r.code}) == ${TYPES.regexp} && MEM[porf_jv_ptr(${r.code}) + 20] == 0) ${out} = porf_box_num((double)*(i32*)(MEM + porf_jv_ptr(${r.code}) + 8));`);
      this.line('else {');
      this.line(`${out} = ${this.jv(this.getNamed(r, k, t))};`);
      this.line('}');
      return { ...jv(out, av), done: true };
    }
    if (GOTTEN.has(k)) {
      if (of) { this.unsee(); return this.callBuiltin(of, o, [], av); }
      if (t == null && gets.length && this.fronted(k) < 2) {
        const r = this.hold(o), out = this.temp('jsval', 'JV_UNDEFINED');
        this.line(`if (porf_jv_type(${r.code}) == ${TYPES.object}) {`);
        this.line(`${out} = ${this.jv(this.getNamed(r, k, TYPES.object))};`);
        this.line('} else {');
        this.unsee();
        const n = k === 'byteLength' ? this.temp('i32', `porf_typed_bytes(${r.code})`) : null;
        if (n) this.line(`if (${n} >= 0${this.fronted(k) ? ` && *(u32*)(MEM + porf_jv_low(${r.code}) + 12) == 0` : ''}) ${out} = porf_box_num((double)${n}); else {`);
        this.line(`${out} = ${this.jv(this.lib(this.getter(k, gets), [ r ]))};`);
        this.line(n ? '} }' : '}');
        return { ...jv(out, av), done: true };
      }
    }
    return this.getNamed(o, k, t, av);
  };
  // whether nothing of the program is in the place of the getter the language has for k
  B.getsOwn = function (av, k) { return !!this.em.main || (av.o.length > 0 && !(av.f & O) || !this.fronted(k)) && av.o.every(x => x.kind !== 'host' && x.kind !== 'regexp' || this.a.getterOf(x, k)?.sure); };
  B.fronted = function (k) { return (this.em.main ?? this.em).a.fronted(k); };
  // what the program asks for by name has to be included
  B.asked = function (k, o, t) {
    if (k === '__proto__') return;
    this.link.demand(k, !this.em.main && t == null && !!o.maybeGlobal, !this.em.main && (t == null || t === TYPES.proxy || t === TYPES.object || t === TYPES.__porffor_generator), !!this.c?.fn?.library);
  };
  // whether k is a private name, which only the program has
  B.isHidden = function (k) { return typeof k === 'string' && !this.em.main && isPrivate(k); };
  // for porf_ic_private and porf_ic_private_put
  B.asksPrivate = function () { for (const x of [ 'object_get_ic', 'object_set_ic', 'private_check', 'private_load', 'private_store' ]) this.link.include('__Porffor_' + x); };
  const hasProperties = t => t == null || t > TYPES.symbol && !isText(t);
  B.getNamed = function (o, k, t = null, av = ANY) {
    const text = typeof k === 'string', key = text ? this.em.constV(k) : k, hash = text ? hashOf(k) : null, hidden = this.isHidden(k);
    const site = (hash !== null || !text) && !this.once() && hasProperties(t) ? this.sight?.of.sites.pop() ?? this.siteFor(this.at) : null;
    if (!site) this.unsee(); else if (this.sight) return this.getSeen(o, this.siteKey(key), site.text, av, hidden);
    if (hidden) {
      if (!site) {
        this.builtinVoid('__Porffor_private_check', [ o = this.hold(o), key ]);
        return this.lib('__Porffor_private_load', [ o, key ], av);
      }
      if (this.near && this.em.near-- > 0) return this.getNear(o, this.siteKey(key), site.text, av, true);
      return this.result(piece(C.jsval, `${this.inPlace(o, true)[0]}, ${this.siteKey(key)}, (i32)${site.text})`), av);
    }
    if (!site) return hash === null ? this.lib('__Porffor_object_get', [ o, key ], av) : this.lib('__Porffor_object_get_withHash', [ o, key, num32(hash) ], av);
    if (this.near && this.em.near-- > 0) return this.getNear(o, this.siteKey(key), site.text, av);
    return this.lib('__Porffor_object_get_ic', [ o, piece(C.i32, this.siteKey(key)), site ], av);
  };
  // in a variable, as it is there
  B.asObject = function (o) {
    const isVar = code => /^\w+$/.test(code), v = this.em.conv(o, 'jv'), box = this.em.conv(o, 'box');
    if (isVar(v)) return { v, of: `porf_jv_ptr(${v})`, isObject: `porf_jv_is(${v}, ${TYPES.object})` };
    const b = isVar(box) ? box : this.temp('u64', box);
    return { b, of: `(u32)${b}`, isObject: `ISTAG(${b}, ${TYPES.object})` };
  };
  // what asks the runtime for a property of o, where o is and whether it is an object
  B.inPlace = function (o, hidden = false) {
    if (hidden) this.asksPrivate(); else this.link.include('__Porffor_object_get_ic');
    const { v, b, of, isObject } = this.asObject(o);
    return [ hidden ? `porf_ic_private(${b ?? `porf_pack(${v})`}` : v ? `porf_ic_miss(${v}` : `porf_ic_miss_packed(${b}`, of, isObject ];
  };
  // the same where its shape is known from another read, see findSights
  B.getSeen = function (o, key, site, av, hidden) {
    const { of, stale } = this.sight, { name, from } = of, [ miss, ptr, isObject ] = this.inPlace(o, hidden);
    if (!of.asked) this.line(`${name} = porf_ic_see(${isObject} ? ${ptr} : 0u, ${from});`);
    of.asked = true;
    const at = this.temp('u32', `*(const u32*)(${name}.sites + (i32)(${site} - ${from}))`), known = this.temp('u32', `porf_ic_known(${name}.word, ${at})`);
    return this.lookedUp(`LIKELY(PORF_IC_OWNS(${known}))`, `${name}.values[porf_ic_index(${at})]`, known, `(${stale ? stale + ', ' : ''}${miss}, ${key}, (i32)${site}))`, av, hidden);
  };
  // what a read gives: the value that is there, undefined, or what the runtime finds. as a double where only numbers go on
  B.lookedUp = function (own, bits, known, miss, av, hidden) {
    const none = x => hidden ? '' : `PORF_IC_LACKS(${known}) ? ${x} : `;
    if (!this.real) return this.result(piece(C.jsval, `${own} ? (jsval){ ${bits} } : ${none('JV_UNDEFINED')}${miss}`), av);
    const real = this.temp('double', `${own} ? DB(${bits}) : ${none('DB(JV_UNDEFINED_BITS)')}JUD(${miss})`);
    return { av, rep: 'box', code: `BD(${real})`, real, done: true };
  };
  // before what could change it
  B.unsee = function () { if (this.sight?.stale) this.line(this.sight.stale + ';'); };
  // the site asked in place
  B.getNear = function (o, key, site, av, hidden) {
    const [ miss, of, isObject ] = this.inPlace(o, hidden), at = this.temp('u32', '0u'), known = this.temp('u32', '~0u');
    return this.lookedUp(`LIKELY(${isObject} && PORF_IC_OWNS(${known} = porf_ic_ask(${of}, ${site}, &${at})))`, `porf_ic_own(${of}, ${at}).b`, known, `${miss}, ${key}, (i32)${site})`, av, hidden);
  };
  B.setNear = function (o, key, v, site, strict, hidden) {
    if (hidden) this.asksPrivate(); else this.link.include('__Porffor_object_set_ic');
    const to = this.asObject(o), x = this.hold(v).code, at = this.temp('u32', '0u'), may = v.av.o.length || v.av.f & ~(NUM | NZ | BOOL | NIL) ? 1 : 0;
    this.line(`if (LIKELY(${to.isObject} && porf_ic_has(${to.of}, ${site}, &${at}))) porf_ic_write(${to.of}, ${at}, ${x}, ${may}); else ${hidden ? 'porf_ic_private_put' : 'porf_ic_write_far'}(${to.v ?? `porf_unpack(${to.b})`}, ${key}, ${x}, (i32)${site}${hidden ? '' : `, ${strict}`});`);
  };
  B.pointerOf = function (key) { const [ , seg ] = this.link.string(constOf(key.av).v); return seg === null ? '0u' : `\x01D${seg}\x01`; };
  // see __Porffor_object_icKey
  B.siteKey = function (key) { return key.av.sym ? `(i32)((u32)${this.em.conv(key, 'box')} | 1u)` : `(i32)${this.pointerOf(key)}`; };
  B.isPrototype = function (x, name) { return `(ISTAG(${x}, ${TYPES.object}) && (u32)${x} != 0 && (u32)${x} == ${this.link.prototypeAddress(name).text})`; };
  // the library always means its own
  B.replaced = function (name) { return !this.em.main && this.link.replaced(name); };
  B.lengthAny = function (o, t, av) {
    if (t === TYPES.array) return dbl(`(double)*(u32*)(MEM + (u32)${this.em.conv(o, 'box')})`);
    if (isText(t) || o.av.f === S && !o.av.o.length) return dbl(`(double)*(i32*)(MEM + (u32)${this.em.conv(o, 'box')})`);
    if (t != null && !(t & TYPE_FLAGS.length)) return this.getNamed(o, 'length', t, av);
    if (o.unlisted) { this.asked('length', o, t); return this.lib('__Porffor_get_length', [ o ], av); }
    const r = this.hold(o), out = this.temp('jsval', 'JV_UNDEFINED');
    this.line(`if (porf_jv_type(${r.code}) == ${TYPES.array}) ${out} = porf_box_num((double)*(u32*)(MEM + porf_jv_ptr(${r.code})));`);
    this.line('else {');
    this.asked('length', o, t);
    this.line(`${out} = ${this.jv(this.lib('__Porffor_get_length', [ r ]))};`);
    this.line('}');
    return { ...jv(out, av), done: true };
  };
  B.setAny = function (o, k, v) {
    k = named(k);
    const t = typeOf(o), strict = !!this.f.strict;
    if (typeof k !== 'string') {
      if (k.av.sym) {
        const own = this.em.symbolKey(k.av.sym);
        if (own) this.link.demand('Symbol_' + own);
        return this.setNamed(o, k, v, t);
      }
      if (this.em.main && !(k.av.f & (NUM | O))) return void this.lib(strict ? '__Porffor_object_setStrict' : '__Porffor_object_set', [ o, k, v ]);
      const put = (o, k, v) => {
        const name = strict ? '__Porffor_set_atStrict' : '__Porffor_set_at';
        if (this.em.main) return void this.lib(name, [ o, k, v ]);
        this.link.include(name);
        const to = this.boxed(o), [ kind, key ] = this.anyKey(k);
        this.line(`porf_${kind}_set${strict ? '_strict' : ''}${kind === 'key' ? this.paired('set') : ''}(${to}, ${key}, ${convert(C.jsval, this.arg(v))});`);
      };
      if (k.av.f & (NUM | O) && this.f.loops && (t == null || t === TYPES.array) && !isPlain(o.av)) {
        if (!this.em.main) o = o.rep === 'jv' ? this.hold(o) : { ...o, rep: 'box', code: this.temp('u64', this.em.conv(o, 'box')) };
        const r = this.hold(o), x = this.hold(v), number = x => (x.rep === 'f64' || x.rep === 'i32' || x.rep === 'i64') && !(x.av.f & ~(NUM | NZ)) && !x.av.o.length;
        const n = number(k) ? null : this.temp('u64', this.em.conv(k, 'box')), at = this.temp('u32', n ? `ISNUM(${n}) ? d2at(UD(${n})) : 4294967295u` : this.elemIndex(k));
        this.line(`if (porf_jv_type(${r.code}) == ${TYPES.array} && ${at} <= 2147483646u && !porf_arr_fixed(porf_jv_ptr(${r.code}))) porf_arr_set(porf_jv_ptr(${r.code}), ${at}, ${x.code});`);
        if (number(v)) this.line(`else if (ISBUFFER_J(${r.code}) && typed_put(${r.code}, ${at}, porf_jv_val(${x.code}))) {}`);
        this.line('else {');
        put(this.em.main ? r : o, n ? { ...k, rep: 'box', code: n } : k, x);
        this.line('}');
        return;
      }
      return put(o, k, v);
    }
    if (k !== '__proto__') this.link.demand(k);
    if (k === 'length' && (t == null || t === TYPES.array)) return void this.lib(strict ? '__Porffor_set_lengthStrict' : '__Porffor_set_length', [ o, v ]);
    this.setNamed(o, k, v, t);
  };
  B.setNamed = function (o, k, v, t) {
    const text = typeof k === 'string', key = text ? this.em.constV(k) : k, hash = text ? hashOf(k) : null, strict = !!this.f.strict, set = strict ? '__Porffor_object_setStrict' : '__Porffor_object_set';
    const header = k === 'lastIndex' && !this.em.main && (t == null || t === TYPES.regexp);
    if (header) {
      o = this.hold(o);
      v = this.hold(v);
      const at = this.temp('u32', `porf_jv_type(${o.code}) == ${TYPES.regexp} && MEM[porf_jv_ptr(${o.code}) + 20] == 0 && porf_jv_type(${v.code}) == ${TYPES.number} && (i64)BD(porf_jv_val(${v.code})) >= 0 ? d2at(porf_jv_val(${v.code})) : 4294967295u`);
      this.line(`if (${at} <= 2147483647u) *(u32*)(MEM + porf_jv_ptr(${o.code}) + 8) = ${at};`);
      this.line('else {');
    }
    const site = (hash !== null || !text) && !this.once() && hasProperties(t) && t !== TYPES.function ? this.siteFor(this.at) : null, hidden = this.isHidden(k);
    if (hidden && !site) {
      this.builtinVoid('__Porffor_private_check', [ o = this.hold(o), key ]);
      return void this.lib('__Porffor_private_store', [ o, key, v ]);
    }
    if (site && this.near && this.em.near-- > 0) this.setNear(o, this.siteKey(key), v, site.text, strict ? 1 : 0, hidden);
      else if (hidden) { this.asksPrivate(); this.line(`porf_ic_private_put(${this.jv(o)}, ${this.siteKey(key)}, ${this.jv(v)}, (i32)${site.text});`); }
      else if (site) this.lib('__Porffor_object_set_ic', [ o, piece(C.i32, this.siteKey(key)), v, site, num32(strict ? 1 : 0) ]);
      else if (hash === null) this.lib(set, [ o, key, v ]);
      else this.lib(set + '_withHash', [ o, key, v, num32(hash) ]);
    if (header) this.line('}');
  };
  B.deleteAny = function (o, k) {
    const asKey = k => !k.av.o.length && !(k.av.f & ~(NUM | NZ | S | SYM)) ? k : this.lib('__ecma262_ToPropertyKey', [ k ]);
    const key = typeof k === 'string' ? this.em.constV(k) : asKey(this.keyOnce(k));
    return this.lib(this.f.strict ? '__Porffor_object_deleteStrict' : '__Porffor_object_delete', [ o, key ], BOOLEAN);
  };

  E.symbolKey = function (sym) {
    this.symbolKeys ??= new Map([ ...this.a.realm.globals.get('Symbol').props ].filter(x => typeof x[1].v === 'symbol').map(([ k, p ]) => [ p.v, k ]));
    return this.symbolKeys.get(sym) ?? null;
  };
  E.symbolNamed = function (key) {
    const symbol = this.a.realm.globals.get('Symbol')?.props.get(key)?.v;
    return typeof symbol === 'symbol' ? constAV(symbol) : ANY;
  };
  E.written = function (name, source) { this.link.write(name, source); return name; };
  const T = x => `Porffor.TYPES.${x}`;
  // tests whether an object has nothing of its own, so that all it has is the language's
  const bare = (owner, type, o) => owner === 'Array' || TYPED_ARRAYS.includes(type) ? `Porffor.IR.loadI32(${o}, 12) == 0` : /Generator$/.test(owner) ? `__Porffor_generator_isPlain(${o})` : `__Porffor_object_hasUnderlying(${o}) == 0`;
  B.getter = function (k, gets) {
    const cases = gets.map(x => [ typesOf(ownerOf(x)), x ]).filter(x => x[0].length), fronted = this.fronted(k);
    return this.em.written(`__Porffor_get_${k}${fronted ? '_bare' : ''}`, `(o: any): any => {
  switch (Porffor.type(o)) {
${cases.map(([ types, f ]) => {
    const own = fronted && !PRIMITIVES.has(ownerOf(f)), call = `return Porffor.callThis(${f}, o);`;
    const test = own && (ownerOf(f) === 'TypedArray' ? '!__Porffor_typedArray_hides(o)' : bare(ownerOf(f), types[0], 'o'));
    return `    ${types.map(x => `case ${T(x)}:`).join(' ')} ${own ? `if (${test}) ${call} break;` : call}`;
  }).join('\n')}
  }
  return Porffor.get(o, '${k}');
}`);
  };
  // null when nothing in the language has one like that
  B.caller = function (k, count) {
    const { link } = this, all = link.prototypeFunctions(k).filter(x => !this.replaced(x)), hides = link.hidesMethod(k), args = Array.from({ length: count }, (_, i) => 'a' + i), taken = new Set();
    let cases = '', direct = '';
    for (const x of all) {
      const owner = ownerOf(x), types = [ ...typesOf(owner) ];
      if (!types.length) continue;
      if (owner === 'Object') { link.include(x); continue; }
      const other = OBJECTS[TYPES[types[0]]];
      if (other && types[0] !== 'bytestring') types.push(other);
      const fresh = types.filter(t => !taken.has(t));
      fresh.forEach(t => taken.add(t));
      if (!fresh.length) continue;
      const call = x === '__Function_prototype_call' ? `Porffor.invoke(r${args.map(a => ', ' + a).join('') || ', undefined'})` : `Porffor.callThis(${[ x, 'r', ...args ].join(', ')})`;
      const own = !hides || PRIMITIVES.has(owner) && !other ? '' : bare(owner, types[0], 'r');
      // functions with properties find it by name
      if (own && x === '__Function_prototype_call') direct = `  if (f === ${x}) return ${call};\n`;
      const plain = fresh.filter(t => t !== other), boxed = hides ? fresh.filter(t => t === other) : [];
      if (!hides) plain.push(...fresh.filter(t => t === other));
      if (plain.length) cases += `    ${plain.map(t => `case ${T(t)}:`).join(' ')} ${own && !PRIMITIVES.has(owner) ? `if (${own}) return ${call}; break;` : `return ${call};`}\n`;
      if (boxed.length) cases += `    case ${T(other)}: if (__Porffor_object_hasUnderlying(r) == 0) return ${call}; break;\n`;
    }
    if (!cases) return null;
    // written once all of the program is
    if (!this.em.main) all.forEach(x => link.ask(x));
    let id = 0;
    for (const c of cases) id = Math.imul(id, 31) + c.charCodeAt(0) | 0;
    return this.em.written(`__Porffor_call_${k}_${count}${hides ? 'o' : ''}${(id >>> 0).toString(36)}`, `(${[ 'r', ...args ].map(x => x + ': any').join(', ')}): any => {
  switch (Porffor.type(r)) {
${cases}  }
  const f: any = Porffor.get(r, '${k}');
${direct}  return Porffor.invoke(${[ 'f', 'r', ...args ].join(', ')});
}`);
  };

  // the text a method only texts have is called on
  B.textFor = function (k, o) {
    return this.em.conv(this.lib(this.em.written(`__Porffor_text_${k}`, `(r: any): any => {
  const f: any = Porffor.get(r, '${k}');
  if (f === __String_prototype_${k}) return __ecma262_ToString(r);
  if (Porffor.type(f) === Porffor.TYPES.function) throw new TypeError('The method ${k} was given to an object by a name made at runtime');
  return Porffor.invoke(f, r);
}`), [ o ], STRING), 'box');
  };

  // args: a list of values, or { list: a value with all of them }
  B.argumentsOf = function (nodes) {
    if (nodes.length === 1 && nodes[0].argument?.v?.plain) return { list: nodes[0].argument.v };
    return nodes.some(x => x?.type === 'SpreadElement') ? { list: this.arrayOf(nodes) } : nodes.map(x => this.evaluate(x));
  };
  B.callSyntax = function (node, av) {
    const { callee } = node, self = node._thisArg ? this.evaluate(node._thisArg) : null;
    if (callee.type === 'Identifier' && this.link.isFunction(callee.name)) return this.callBuiltin(callee.name, self, this.argumentsOf(node.arguments), av, callee);
    if (callee.type === 'MemberExpression') {
      const own = this.builtinName(callee);
      if (own && (this.link.isFunction(own) || own in SPECIAL)) return this.callBuiltin(own, self ?? (own.includes('_prototype_') || own.startsWith('__TypedArray_') ? this.evaluate(callee.object) : null), this.argumentsOf(node.arguments), av, callee);
      const o = self ? null : this.evaluate(callee.object);
      if (o) return this.invoke(o, this.keyOf(callee), this.argumentsOf(node.arguments), av);
    }
    return this.callValueAny(this.evaluate(callee), self ?? this.em.constV(undefined), this.argumentsOf(node.arguments), av);
  };
  B.callBuiltin = function (name, self, args, av = ANY, at = null) {
    const { link } = this;
    if (name === '__JSON_parse' && (args.list || args.length > 1)) {
      link.include('__Porffor_json_reviverUsed');
      if (args.list || args[1].av.f & O || args[1].av.o.some(x => x.kind !== 'func' || takes(x.fn) > 2)) link.include('__Porffor_json_sourcesUsed');
    }
    if (name === '__Math_min' || name === '__Math_max') if (!args.list && args.length >= 2 && args.length <= 4) {
      const all = args.map(x => this.numberOf(x));
      return dbl(all.reduce((a, b) => this.temp('double', `${name === '__Math_min' ? 'porf_min' : 'porf_max'}(${a}, ${b})`)));
    }
    if (name === '__Math_imul' && !args.list && args.length === 2 && args.every(x => typeOf(x) === TYPES.number)) return { av: NUMBER, rep: 'i32', code: `(int)((u32)${this.int32(args[0])} * (u32)${this.int32(args[1])})` };
    const char = !args.list && args.length === 1 && self && !this.replaced(name) ? this.charCodeOf(name, self, args[0]) : null;
    if (char) return char;
    const special = !args.list && SPECIAL[name]?.(this, args, av, typeOf, self);
    if (special) return special;
    if (args.list) return this.callValueAny(this.result(link.functionValue(name)), self ?? this.em.constV(undefined), args, av);
    if (name === '__Array_prototype_push' && self && args.length > 0 && args.length <= 16) {
      const r = this.hold(self), vals = args.map(x => this.hold(x));
      return this.pushAll(r, vals, av, () => this.bySignature(name, r, vals));
    }
    return this.bySignature(name, self, args, av, null, at);
  };
  B.pushAll = function (r, vals, av, other) {
    const out = this.temp('jsval', 'JV_UNDEFINED');
    this.line(`if (porf_jv_type(${r.code}) == ${TYPES.array} && porf_arr_plain(porf_jv_ptr(${r.code}))) ${out} = ${vals.length === 1 ? `porf_arr_push(porf_jv_ptr(${r.code}), ${vals[0].code}` : `porf_arr_push_all(porf_jv_ptr(${r.code}), ${vals.length}, (jsval[]){ ${vals.map(x => x.code).join(', ')} }`});`);
    this.line('else {');
    this.line(`${out} = ${this.jv(other())};`);
    this.line('}');
    return jv(out, av);
  };
  B.charCodeOf = function (name, self, at) {
    const narrow = name === '__ByteString_prototype_charCodeAt';
    if (!narrow && name !== '__String_prototype_charCodeAt' || typeOf(self) !== (narrow ? TYPES.bytestring : TYPES.string)) return null;
    const whole = at.rep === 'i32' || at.rep === 'i64';
    if (!whole && (at.rep !== 'f64' || at.av.f & U)) return null;
    const s = this.temp('u32', this.address(self.rep === 'jv' ? { ...self, rep: 'box', code: this.em.conv(self, 'box') } : self)), x = whole ? null : this.temp('double', `trunc(${at.code})`), n = this.temp('u32', whole ? this.elemIndex(at) : `${x} != ${x} ? 0u : d2at(${x})`);
    return dbl(this.temp('double', `${n} < *(u32*)(MEM + ${s}) ? (double)${narrow ? `MEM[${s} + ${n} + 4]` : `*(u16*)(MEM + ${s} + ${n} * 2 + 4)`} : NAN`));
  };
  B.bySignature = function (name, self, args, av = ANY, target = null) {
    const { link } = this, sig = link.signatureOf(name), list = [];
    if (!sig) throw new Error('nothing called ' + name);
    if (!self && !target && sig.params.some(x => x[0] === '#this') && /^__(?!Porffor_|ecma262_)/.test(name) && !name.includes('_prototype_')) { const owner = name.slice(2, name.indexOf('_', 2)); if (link.isName(owner)) self = this.named_(owner, ANY); }
    if (name === 'RegExp' && args.length) {
      const [ p, f ] = [ args[0], args[1] ?? this.em.constV('') ].map(x => constOf(x.av));
      if (typeof p?.v === 'string' && f && typeof (f.v ?? '') === 'string') this.matcher(p.v || '(?:)', f.v ?? '');
    }
    let n = 0;
    for (const [ p ] of sig.params) switch (p) {
      case '#newtarget': list.push(target ? this.raw(target) : undef); break;
      case '#this': list.push(target ? piece(C.jsval, 'porf_unpack(NULL_B)') : self ? self : this.em.constV(undefined)); break;
      case '#argc': list.push(num32(args.length)); break;
      case '#rest': list.push(this.arrayOf(args.slice(n).map(v => ({ type: 'Value', v })))); break;
      default: list.push(args[n++] ?? this.em.constV(undefined));
    }
    if (!link.include(name).internal) list.push(...args.slice(n));
    return this.lib(name, list, av);
  };
  B.invoke = function (o, k, args, av = ANY) {
    const { link } = this, t = typeOf(o);
    if (typeof k !== 'string') return this.callValueAny(this.getAny(o, k), o, args, av);
    if (args.list) {
      const r = this.hold(o);
      return this.callValueAny(this.getAny(r, k), r, args, av);
    }
    if (t != null) {
      const names = t === TYPES.bytestring ? [ 'ByteString', 'String' ] : [ TYPE_NAMES[t]?.replace(/^__porffor_/, 'Porffor_') ];
      if (TYPED_ARRAYS.some(x => TYPES[x] === t)) names.push('TypedArray');
      const own = link.prototypeFunctions(k).find(x => names.includes(ownerOf(x)));
      if (own && !this.replaced(own) && !(link.hidesMethod(k) && !PRIMITIVES.has(ownerOf(own)))) {
        if (own === '__Function_prototype_call') return this.callValueAny(o, args[0] ?? this.em.constV(undefined), args.slice(1), av);
        return this.callBuiltin(own, o, args, av);
      }
    }
    const f = this.caller(k, args.length);
    if (!this.em.main) link.demandIterator(k);
    if (!f) {
      const r = this.hold(o);
      return this.callValueAny(this.getAny(r, k), r, args, av);
    }
    this.asked(k, o, t);
    const r = this.hold(o), vals = args.map(x => this.hold(x));
    if (k === 'charCodeAt' && vals.length === 1 && (t == null || t === TYPES.bytestring) && !this.replaced('__ByteString_prototype_charCodeAt')) {
      const out = this.temp('jsval', 'JV_UNDEFINED'), at = vals[0].code;
      this.line(`if (porf_jv_type(${r.code}) == ${TYPES.bytestring} && JISNUM(${at}) && porf_jv_val(${at}) >= 0.0 && porf_jv_val(${at}) < (double)*(i32*)(MEM + porf_jv_ptr(${r.code}))) ${out} = porf_box_num((double)*(u8*)(MEM + porf_jv_ptr(${r.code}) + (u32)porf_jv_num(${at}) + 4));`);
      this.line('else {');
      this.line(`${out} = ${this.jv(this.lib(f, [ r, ...vals ]))};`);
      this.line('}');
      return jv(out, av);
    }
    if (k === 'push' && vals.length > 0 && vals.length <= 16 && !this.replaced('__Array_prototype_push')) return this.pushAll(r, vals, av, () => this.lib(f, [ r, ...vals ]));
    return this.lib(f, [ r, ...vals ], av);
  };
  B.callValueAny = function (f, self, args, av = ANY) {
    if (args.list) return this.result(callValue(this.raw(f), this.raw(self), [], this.spreads(args.list)), av);
    return this.result(callValue(this.raw(f), this.raw(self), args.map(x => this.raw(x))), av);
  };
  B.spreads = function ({ row, ...list }) { return row ? { row: { ...row, lead: row.lead?.map(x => this.raw(x)) } } : { list: this.raw(list) }; };
  B.newAny = function (callee, args, av = ANY) {
    const { link } = this, name = callee.type === 'Identifier' ? callee.name : callee.type === 'MemberExpression' ? this.builtinName(callee) : null;
    if (name && link.isFunction(name) && !args.list) {
      const sig = link.signatureOf(name);
      if (sig && !sig.params.some(x => x[0] === '#newtarget')) { this.line(this.throwText('TypeError', `${name.startsWith('__') ? name.slice(2).replaceAll('_', '.') : name} is not a constructor`)); return this.em.constV(undefined); }
      return this.bySignature(name, null, args, av, this.result(link.functionValue(name)));
    }
    const f = this.raw(this.hold(name ? this.named_(name) : this.evaluate(callee))), given = args.list ? [] : args.map(x => this.raw(x));
    link.include('__Porffor_function_madeFor');
    if (args.list) return this.result(callValue(f, piece(C.jsval, this.temp('jsval', `porf_made_for(${f.text})`)), [], { target: f, ...this.spreads(args.list) }), av);
    return this.result(piece(C.jsval, given.length > REGISTERS ? `porf_new_list(${f.text}, ${given.length}, ${packedList(given)})` :
      `porf_new(porf_pack(${f.text}), (jsval){ ${given.length} }, ${Array.from({ length: REGISTERS }, (_, j) => given[j]?.text ?? 'JV_UNDEFINED').join(', ')})`), av);
  };

  B.arrayOf = function (nodes, seen = true) {
    const { link } = this, made = code => ({ av: OBJECT, rep: 'box', code: `(${KINDS(TYPES.array)} | (u64)${code})`, type: TYPES.array });
    if (seen) link.uses(TYPES.array);
    const items = nodes.length ? this.staticItems(nodes) : null;
    if (items) return made(this.temp('u32', `porf_arr_clone_static(${this.dataOf(link.staticArray(this.f, items))})`));
    if (nodes.length && nodes.length <= 16 && nodes.every(x => x && x.type !== 'SpreadElement')) {
      if (nodes.length > 4) return made(this.temp('u32', `porf_arr_of(${nodes.length}, (jsval[]){ ${nodes.map(x => this.jv(this.evaluate(x))).join(', ')} })`));
      const vals = nodes.map(x => this.hold(this.evaluate(x))), a = this.temp('u32', `porf_arr_small(${nodes.length})`);
      vals.forEach((v, i) => this.line(`*(jsbits*)(MEM + ${a} + ${16 + i * 8}u) = porf_arr_pack(${v.code});`));
      return made(a);
    }
    const a = this.temp('u32', `porf_arr_new(0, ${Math.max(nodes.length, 2)})`), self = made(a);
    for (const x of nodes) {
      if (!x) this.line(`porf_arr_set_len(${a}, *(u32*)(MEM + ${a}) + 1);`);
        else if (x.type === 'SpreadElement') this.lib('__Porffor_array_spread', [ self, this.evaluate(x.argument) ]);
        else this.line(`(void)porf_arr_push(${a}, ${this.jv(this.evaluate(x))});`);
    }
    return self;
  };
  const KINDS = t => `0x${(0xfff8000000000000n | BigInt(t) << 43n).toString(16)}ull`;
  B.dataOf = function (id) { return `\x01D${id}\x01`; };
  B.staticItems = function (nodes) {
    const out = [];
    for (const x of nodes) {
      if (!x) { out.push({ hole: true }); continue; }
      const c = x.type === 'Literal' && !x.regex ? { v: x.value } : x.type === 'Value' && !x.v.av.sym ? constOf(x.v.av) : null;
      if (!c) return null;
      if (typeof c.v === 'number') out.push({ num: c.v });
        else if (typeof c.v === 'boolean') out.push({ jvType: TYPES.boolean, payload: c.v ? 1 : 0 });
        else if (c.v === null) out.push({ jvType: TYPES.object, payload: 0 });
        else if (typeof c.v === 'string') { const [ type, seg ] = this.link.string(c.v); out.push(seg === null ? { jvType: type, payload: 0 } : { str: seg, jvType: type }); }
        else return null;
    }
    return out;
  };
  B.objectOf = function (keys, values) {
    const { link } = this, plain = keys.length <= 1024 && new Set(keys).size === keys.length && keys.every(k => hashOf(k) !== null);
    link.uses(TYPES.object);
    if (!plain) {
      const o = this.hold(this.lib('__Porffor_object_new', [ num32(2) ], OBJECT));
      let i = 0;
      for (const k of keys) {
        const v = values[i++];
        if (k === '__proto__') this.lib('__Porffor_object_setPrototype', [ o, v ]); else this.lib('__Porffor_object_expr_init', [ o, this.em.constV(k), v ]);
      }
      return { ...o, type: TYPES.object };
    }
    // the library is the same for every program, so it finds the layout as it runs
    const vals = values.map(x => this.hold(x)), shape = this.em.main ? null : link.shapeOf(keys, this.f);
    const room = Math.max(keys.length + (keys.length & 1), 2), small = room <= 8 && this.temp('u32', `porf_obj_small(${keys.length | room << 16}, ${16 + room * 8}, ${(shape ?? 1) << 16}u)`);
    const o = small ? { av: OBJECT, rep: 'box', code: `(${KINDS(TYPES.object)} | (u64)${small})`, type: TYPES.object } : this.hold(this.lib('__Porffor_object_new', [ num32(room) ], OBJECT));
    const p = small || `porf_jv_ptr(${o.code})`;
    if (keys.length) {
      vals.forEach((v, i) => this.line(`*(jsbits*)(MEM + ${p} + ${16 + i * 8}u) = porf_pack(${v.code});`));
      if (!small) this.line(`*(u16*)(MEM + ${p}) = ${keys.length};`);
      if (shape !== null) {
        if (!small) this.line(`*(u16*)(MEM + ${p} + 6) = ${shape};`);
        return { ...o, type: TYPES.object };
      }
      const names = () => this.arrayOf(keys.map(value => ({ type: 'Literal', value })));
      const site = this.once() ? null : link.site(this.f);
      if (!site) this.lib('__Porffor_object_literalShape', [ o, link.scratch(this.f), names() ]);
        else {
          const at = this.temp('u32', site.text);
          this.line(`if (*(u32*)(MEM + ${at}) == 0) {`);
          this.lib('__Porffor_object_literalShape', [ o, piece(C.u32, at), names() ]);
          this.line(`} else *(u16*)(MEM + ${p} + 6) = (u16)*(u32*)(MEM + ${at});`);
        }
    }
    return { ...o, type: TYPES.object };
  };

  B.numberOf = function (v) {
    if (typeOf(v) === TYPES.number) return this.temp('double', this.em.conv(v, 'f64'));
    const x = this.hold(v);
    return this.temp('double', `porf_is_num(JUD(${x.code})) ? JUD(${x.code}) : ${this.numeric(x)}`);
  };
  B.numeric = function (x) { return `porf_jv_val((${this.link.call(this.link.bigints() ? '__ecma262_ToNumber' : '__ecma262_ToNumeric', [ this.raw(x) ]).text}))`; };
  B.arithmetic = function (op, a, b) {
    switch (op) {
      case '+': case '-': case '*': case '/': return `(${a} ${op} ${b})`;
      case '%': return `js_mod(${a}, ${b})`;
      case '**': return `js_pow(${a}, ${b})`;
    }
    const [ l, r ] = [ a, b ].map(x => `porf_to_uint32(${x})`);
    if (op === '>>>') return `(double)(${l} >> (${r} & 31))`;
    return `(double)((i32)${l} ${op} ${op === '<<' || op === '>>' ? `(i32)(${r} & 31)` : `(i32)${r}`})`;
  };
  B.binaryAny = function (op, a, b, right = null) {
    const { link } = this, s = typeOf(a), t = typeOf(b), numbers = s === TYPES.number && t === TYPES.number;
    if (op === 'instanceof') return this.instanceAny(a, b, right);
    if (op === 'in') {
      const k = constOf(a.av), sym = a.av.sym && this.em.symbolKey(a.av.sym);
      if (typeof k?.v === 'string') this.asked(k.v, b, t);
      if (sym) this.asked('Symbol_' + sym, b, t);
      const site = (a.av.sym || k && typeof k.v === 'string' && hashOf(k.v) !== null && String(Number(k.v)) !== k.v) && !this.once() ? link.site(this.f) : null;
      if (site) return this.lib('__Porffor_object_in_ic', [ b, piece(C.i32, this.siteKey(a.av.sym ? a : this.em.constV(k.v))), site ], BOOLEAN);
      if (this.em.main) return this.lib('__Porffor_object_in', [ b, a ], BOOLEAN);
      this.link.include('__Porffor_object_in');
      return bool(this.temp('i32', `porf_key_in${this.paired('in')}(${this.boxed(b)}, ${this.boxed(this.keyOnce(a))})`));
    }
    const nil = v => { const c = !v.av.sym && constOf(v.av); return !!c && c.v == null; };
    if (/^[!=]==?$/.test(op)) {
      const no = op[0] === '!' ? '!' : '';
      if (numbers) return bool(`(${this.em.conv(a, 'f64')} ${no ? '!=' : '=='} ${this.em.conv(b, 'f64')})`);
      if (op.length === 3) {
        for (const [ x, y ] of [ [ a, b ], [ b, a ] ]) {
          const c = !x.av.sym && constOf(x.av);
          if (c && typeof c.v === 'string' && oneByte(c.v)) return bool(`${no}porf_str_is(${this.jv(y)}, ${this.pointerOf(x)}, ${c.v.length}u)`);
        }
        return bool(`${no}porf_strict_eq(${this.jv(a)}, ${this.jv(b)})`);
      }
      if (nil(a) || nil(b)) return bool(`${no}porf_nullish(${this.jv(nil(a) ? b : a)})`);
      if (s != null && s === t || isText(s) && isText(t)) return bool(`${no}porf_strict_eq(${this.jv(a)}, ${this.jv(b)})`);
      const l = this.hold(a), r = this.hold(b), out = this.temp('i32', `porf_loose_eq(${l.code}, ${r.code})`);
      this.line(`if (${out} == 2) ${out} = ${link.call('__Porffor_looseEq', [ this.raw(l), this.raw(r) ]).text};`);
      return bool(`(${no}${out})`);
    }
    if (op in ORDER) {
      if (numbers) return bool(`(${this.em.conv(a, 'f64')} ${op} ${this.em.conv(b, 'f64')})`);
      link.include('__Porffor_compare');
      return bool(`${ORDER[op]}(${this.jv(a)}, ${this.jv(b)})`);
    }
    if (numbers) return dbl(this.temp('double', this.arithmetic(op, this.em.conv(a, 'f64'), this.em.conv(b, 'f64'))));
    if (op === '+') {
      if (isText(s) || isText(t) || a.av.f === S && !a.av.o.length || b.av.f === S && !b.av.o.length) {
        const text = [ s, t ].every(isText), [ l, r ] = text ? [ a, b ] : [ a, b ].map((x, n) => typeOf(x) != null && typeOf(x) !== TYPES.object && typeOf(x) <= TYPES.bigint || isText(typeOf(x)) || x.av.f === S && !x.av.o.length ? x : this.lib('__ecma262_ToPrimitive', [ x, this.em.constV('default') ]));
        return this.lib(text ? '__Porffor_strcat' : '__Porffor_concatStrings', [ l, r ], STRING);
      }
      const l = this.hold(a), r = this.hold(b);
      return jv(this.temp('jsval', `porf_jv_are_num(${l.code}, ${r.code}) ? porf_box_num(JUD(${l.code}) + JUD(${r.code})) : ${link.call('__Porffor_add', [ this.raw(l), this.raw(r) ]).text}`));
    }
    if (!link.bigints()) return dbl(this.temp('double', this.arithmetic(op, this.numberOf(a), this.numberOf(b))));
    const l = this.hold(a), r = this.hold(b);
    return jv(this.temp('jsval', `porf_jv_are_num(${l.code}, ${r.code}) ? porf_box_num(${this.arithmetic(op, `JUD(${l.code})`, `JUD(${r.code})`)}) : ${link.call('__Porffor_arithmetic', [ num32(OPS[op]), this.raw(l), this.raw(r) ]).text}`));
  };
  B.instanceAny = function (a, b, right) {
    const { link } = this, name = right?.type === 'Identifier' ? right.name : null;
    if (link.definesKey('#hasInstance')) link.include('__Porffor_object_hasInstanceUsed');
    let type = name && TYPES[name.toLowerCase()];
    if (type != null && name === TYPE_NAMES[type] && link.isFunction(name) && !name.endsWith('Error') && name !== 'Object') {
      if (OBJECTS[type]) type = TYPES[OBJECTS[type]];
      const x = this.hold(a), is = () => this.lib('__Porffor_object_instanceofType', [ x, num32(type), link.prototypeAddress(name) ], BOOLEAN);
      const out = this.temp('int', '0');
      // most objects inherit from nothing but Object.prototype, and what isn't one has no prototype to look at
      this.line(`if (porf_jv_is(${x.code}, ${TYPES.object}) ? MEM[porf_jv_ptr(${x.code}) + 5u] == 0 : PORF_IS_BELOW(${x.code}.b, ${TYPES.function})) ${out} = 0;`);
      if (link.proxies()) {
        this.line(`else if (porf_jv_type(${x.code}) == ${TYPES.proxy}) {`);
        this.line(`${out} = ${this.em.conv(this.lib('__Porffor_object_instanceof', [ x, b ], BOOLEAN), 'b')};`);
        this.line('}');
      }
      this.line('else {');
      this.line(`${out} = ${this.em.conv(is(), 'b')};`);
      this.line('}');
      return bool(out);
    }
    return this.lib('__Porffor_object_instanceof', [ a, b ], BOOLEAN);
  };
  B.unaryAny = function (op, v) {
    const { link } = this, t = typeOf(v), number = t === TYPES.number;
    switch (op) {
      case '+': return number ? v : dbl(this.em.conv(this.lib('__ecma262_ToNumber', [ v ], NUMBER), 'f64'));
      case '-': case '~': {
        const of = d => op === '-' ? `(-${d})` : `(double)~(i32)porf_to_uint32(${d})`;
        if (number) return dbl(of(this.temp('double', this.em.conv(v, 'f64'))));
        if (!link.bigints()) return dbl(of(this.numberOf(v)));
        const x = this.hold(v);
        return jv(this.temp('jsval', `porf_is_num(JUD(${x.code})) ? porf_box_num(${of(`JUD(${x.code})`)}) : ${link.call(op === '-' ? '__Porffor_negate' : '__Porffor_not', [ this.raw(x) ]).text}`));
      }
      case '!': return bool(`(!(${this.truth(v)}))`);
      case 'typeof': return this.lib('__Porffor_typeof', [ v ], STRING);
    }
    throw new Error('general unary ' + op);
  };

  // sloppy functions never see undefined or a primitive
  B.receiverValue = function (av) {
    const { f } = this;
    if (!f.constr && !f.method) return this.named_('globalThis', av);
    if (!f.strict && !f.onlyConstr && !f.keepsThis) f.sloppyThis = this.em.sloppyThis();
    return jv('tthis', av);
  };
  B.settleThis = function (f) { this.f = f; this.receiverValue(ANY); };
  E.sloppyThis = function () {
    return this.helper('#sloppy_this', [ { name: '#v', type: C.jsval } ], C.jsval, b => {
      const v = jv('tv');
      b.line('if (porf_nullish(tv)) {');
      b.line(`return ${b.jv(b.named_('globalThis'))};`);
      b.line('}');
      b.line(`return JMAYOBJECT(tv) ? tv : ${b.jv(b.lib('__ecma262_ToObject', [ v ]))};`);
    });
  };
};
