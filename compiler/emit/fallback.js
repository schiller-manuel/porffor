// operations the analysis knows too little about, as syntax over values that exist
import { HObj, HOLE, Moment } from '../analyze/interp.js';
import { LENGTH, AV, ARGS, U, S, I, NZ, O, BIG, SYM, BOOL, NUM, NIL, ANY, OBJECT, STRING, NUMBER, BOOLEAN, PRIMITIVE, join, constAV, constOf, isBot, isTyped, hasPrototype, isPlain, isPrivate, isSymbolName, symbolOf, symbolName, withFlags, objOf, isStatic, buffers, TDZ, canBe } from '../analyze/value.js';
import { valueRep, fromList, EACH, CTYPE } from './layout.js';
import { TYPES } from '../types.js';
import { C, piece, num32 } from './c.js';
import { single } from '../library/annotations.js';
import { cnum, KIND, FUNC_B, ARRAY_B, unpacked, packer } from './index.js';
import { libraryName, WAITING, kindOf } from '../library/names.js';
import { PRINTS } from '../analyze/natives.js';
import { told } from './told.js';
import ops, { ident, literal, memberAt } from './ops.js';
import general, { hashOf } from './general.js';

const IDENT = /^[A-Za-z_$][\w$]*$/;
// small ones are there once somebody needed them
const INDEX_TEXT = `static inline u64 index_text(u32 i) { const u32 p = porf_num_strs + i * 8u; return LIKELY(i < 1024u && *(const u32*)(MEM + p) != 0) ? EMPTY_B | p : num_str((double)i); }`;
// a function of the constructor owner does the same on v as on its owner, some make what they are called on
const sameOn = (name, owner, { f, o }) => /^(Promise\.|\w+Array\.(from|of)$)/.test(name) ? !f && o.every(x => x.single === owner) :
  !/^Array\.(from|of|fromAsync)$/.test(name) || !(f & O) && o.every(x => x.realm && (x.kind !== 'native' || x.single === owner));
// the value x is, whatever was learned about it on the way
export const origin = x => {
  while (x.op === 'refine' || x.op === 'tdz') x = x.a[0];
  if (x.op !== 'phi') return x;
  let only = null;
  const seen = new Set([ x ]);
  for (const y of seen) {
    if (y.op === 'phi') y.a.forEach(z => seen.add(z));
      else if (y.op === 'refine' || y.op === 'tdz') seen.add(y.a[0]);
      else if (only) return x;
      else only = y;
  }
  return only;
};
const slotOf = at => +/^M\(Raw8, IMG \+ (\d+), 0\)$/.exec(at)[1];
let symbolNode = null;
// once a program is written
export const release = () => { symbolNode = null; };
const keyNode = key => isSymbolName(key) ? symbolNode(symbolOf(key)) : literal(key);
const member = (object, name) => {
  const key = String(name);
  return isSymbolName(key) ? memberAt(object, symbolNode(symbolOf(key))) : IDENT.test(key) ? { type: 'MemberExpression', object, property: ident(key), computed: false, optional: false } : memberAt(object, literal(key));
};
// of a path from something global
const copyOf = n => n.type === 'MemberExpression' ? { type: 'MemberExpression', object: copyOf(n.object), property: n.computed ? n.property : ident(n.property.name), computed: n.computed, optional: false } : ident(n.name);
const callOf = (callee, args, thisv = null) => ({ type: 'CallExpression', callee, arguments: args, optional: false, ...(thisv ? { _thisArg: thisv } : {}) });

const HOST_TYPES = { __proto__: null, bound: 'function', Date: 'date', Map: 'map', Set: 'set', WeakMap: 'weakmap', WeakSet: 'weakset', Promise: 'promise', ArrayBuffer: 'arraybuffer', DataView: 'dataview', Uint8Array: 'uint8array', Float64Array: 'float64array', Int32Array: 'int32array', Uint32Array: 'uint32array', Uint16Array: 'uint16array', Int8Array: 'int8array', Int16Array: 'int16array', Float32Array: 'float32array', Uint8ClampedArray: 'uint8clampedarray', BigInt64Array: 'bigint64array', BigUint64Array: 'biguint64array' };
// null when only told apart at runtime
const hostType = name => Object.hasOwn(HOST_TYPES, name) ? TYPES[HOST_TYPES[name]] : null;
export const typeOfAV = av => {
  if (!av.o.length) {
    if (!av.f) return null;
    if (!(av.f & ~(NUM | NZ))) return TYPES.number;
    if (!(av.f & ~BOOL)) return TYPES.boolean;
    return av.f === U ? TYPES.undefined : av.f === BIG ? TYPES.bigint : av.f === SYM ? TYPES.symbol : null;
  }
  if (av.f || av.o.some(isTyped)) return null; // the general code does not look into those
  let t = null;
  for (const o of av.o) {
    const x = o.kind === 'array' ? TYPES.array : o.kind === 'func' || o.kind === 'native' ? TYPES.function : o.kind === 'host' ? hostType(o.type) : null;
    if (x == null || t !== null && t !== x) return null;
    t = x;
  }
  return t;
};

export default (Body, Emitter) => {
  const B = Body.prototype, E = Emitter.prototype;
  Object.assign(E, ops(B));
  general(Body, Emitter, typeOfAV);

  B.arg = function (v) {
    if ('text' in v) return v;
    if (v.t && v.t.ir !== 'jsval' && v.t.ir !== 'f64') { const ir = v.t.ir === 'u64' ? 'i64' : v.t.ir; return piece(C[ir], `(${ir})(${v.code})`); }
    switch (v.rep) {
      case 'f64': if (!(v.av.f & U)) return piece(C.f64, `(${v.code})`); break;
      case 'i32': return piece(C.i32, `(${v.code})`);
      case 'x': return piece(C.jsval, 'porf_unpack(JV_UNDEFINED_BITS)');
      case 'big': case 'bi': case 'bu': return piece(C.jsval, this.em.conv(v.effect || /\x01[FSQ]/.test(v.code) ? { ...v, code: this.temp(CTYPE[v.rep], v.code) } : v, 'jv'));
    }
    if ((single(v.t) !== null || v.rep === 'b') && !v.effect && !/\x01[FSQ]/.test(v.code)) return piece(C.jsval, this.em.conv(v, 'jv'));
    let code = this.em.conv(v, 'box');
    if (/\x01[FSQ]/.test(code) || v.effect) code = this.temp('u64', code);
    return piece(C.jsval, unpacked(code, v.av));
  };
  B.operand = function (v) {
    if (v.av.f === ARGS && !v.av.o.length) v = { av: OBJECT, rep: 'box', code: this.listFrom(null, v, 0) };
    const k = constOf(v.av);
    if (k) {
      if (k.v === undefined) return ident('undefined');
      if (typeof k.v !== 'symbol' && typeof k.v !== 'bigint') return literal(k.v);
    }
    const o = this.layout.isConst(v.av) && !v.av.sym && (v.av.inst ?? v.av.o[0]?.single);
    if (o && this.a.clsOf(o).realm) return this.em.realmNode(o);
    // _unknown: it could also be the global object
    return { type: 'Value', v: v.maybeGlobal ? v : { ...v, maybeGlobal: (v.av.f & O) !== 0 || v.av.o.some(x => x.single && x.single === this.a.realm.global) } };
  };
  B.operands = function (args) { return args.map(x => this.operand(x)); };
  B.result = function (r, av = ANY) {
    if (r.type === C.none) { this.line(`${r.text};`); return { ...this.em.constV(undefined), done: true }; }
    const any = r.type === C.jsval, t = this.temp(any ? 'jsval' : 'double', any ? r.text : `(double)${r.text}`);
    return any ? { av, rep: 'box', code: `${packer(av)}(${t})`, done: true } : { av: av.f & NUM && !(av.f & ~(NUM | NZ)) && !av.o.length ? av : NUMBER, rep: 'f64', code: t, done: true };
  };
  B.gen = function (node, av = ANY) { const v = this.evaluate(node, av); return v.rep === 'jv' ? { ...v, rep: 'box', code: this.em.conv(v, 'box') } : v; };
  B.genVoid = function (node) { this.evaluate(node); };
  B.builtin = function (name, args, av = ANY) { return this.result(this.link.call(name, args.map(x => this.arg(x))), av); };
  B.builtinVoid = function (name, args) { const { type, text } = this.link.call(name, args.map(x => this.arg(x))); this.line(`${type === C.none ? '' : '(void)'}${text};`); };
  B.full = function (i) { return (this.slow ?? this).av(i); };
  B.give = function (i, node) {
    if (this.used.has(i) && !this.known(i)) this.assign(i, this.gen(node, this.full(i))); else this.genVoid(node);
  };
  B.isGeneral = function (i) { return !!i && !!this.v.nodes[i.id]?.general; };
  // how a native is called there, or while a class becomes a primitive there
  B.howCalled = function (i) { const n = i && this.v.nodes[i.id]; return (this.converting ? n?.turns?.get(this.converting) : n) ?? {}; };

  // typed arrays have theirs from one place
  E.ownName = function (name) { const own = libraryName(name); return [ own, own.replace(/^__\w+?Array_/, '__TypedArray_') ].find(x => this.link.isName(x)) ?? null; };
  E.realmNode = function (o) {
    if (!this.realmPaths) {
      const paths = this.realmPaths = new Map([ [ this.a.realm.global, ident('globalThis') ] ]);
      // the shortest first: others could be replaced
      const found = [], visit = (o, node, depth) => {
        if (!(o instanceof HObj) || paths.has(o)) return;
        paths.set(o, node);
        if (depth < 3) found.push([ o, node, depth + 1 ]);
      };
      for (const [ name, v ] of this.a.realm.globals) visit(v, ident(name), 0);
      visit(this.a.realm.FunctionPrototype, member(ident('Function'), 'prototype'), 1);
      for (const [ o, node, depth ] of found) {
        const given = this.a.it.touched.get(o);
        for (const [ k, p ] of o.props) if (typeof k === 'string' && k !== 'constructor' && !this.a.own.has(p.v) && !given?.has(k)) visit(p.v, member(node, k), depth);
      }
      for (const x of WAITING) paths.set(this.a.realm[x + 'Prototype'], ident(`__Porffor_${x}_prototype`));
    }
    const own = o.native && this.ownName(o.native);
    if (own && (!this.realmPaths.has(o) || this.link.replaced(own))) return ident(own);
    const n = this.realmPaths.get(o);
    if (!n) throw new Error(`no name for ${o.native ?? o.kind} ${[ ...o.props.keys() ].slice(0, 6)} ${o.props.get("constructor")?.v?.native}`);
    return copyOf(n);
  };
  B.realmValue = function ({ o, key }) { const n = this.em.realmNode(o); return this.gen(key === null ? n : member(n, key)).code; };

  B.genericBinaryOp = function (i, op, a, b) {
    this.give(i, { type: 'BinaryExpression', operator: op, left: this.operand(a), right: this.operand(b) });
  };
  B.genericOrder = function (op, a, b) {
    const side = v => {
      if (!(v.av.f & ~(NUM | NZ)) && !v.av.o.length) return { test: null, num: this.f64(v), jv: () => this.em.conv(v, 'jv') };
      const t = this.temp('jsval', this.em.conv(v, 'jv'));
      return { test: `JUD(${t})`, num: `JUD(${t})`, jv: () => t };
    };
    const x = side(a), y = side(b);
    const slow = this.em.helper(`#order${op}`, [ { name: '#a', type: C.jsval }, { name: '#b', type: C.jsval } ], C.i32, h => {
      const r = h.gen({ type: 'BinaryExpression', operator: op, left: h.operand({ av: ANY, rep: 'jv', code: 'ta' }), right: h.operand({ av: ANY, rep: 'jv', code: 'tb' }) }, BOOLEAN);
      h.line(`return ${this.em.conv(r, 'b')};`);
    });
    const tests = [ x.test, y.test ].filter(Boolean);
    return `(${tests.length === 2 ? 'porf_are_num' : 'porf_is_num'}(${tests.join(', ')}) ? ${x.num} ${op} ${y.num} : ${slow}(${x.jv()}, ${y.jv()}))`;
  };
  B.genericBinary = function (i, a, b) { this.genericBinaryOp(i, i.x, a, b); return null; };
  B.genericStep = function (i, a, b) {
    const step = () => this.give(i, { type: 'BinaryExpression', operator: constOf(b.av).v > 0 ? '+' : '-', left: this.operand(a), right: literal(1n) });
    if (!(a.av.f & BIG)) return this.genericBinary(i, a, b);
    if (!(a.av.f & ~BIG) && !a.av.o.length) return step(), null;
    this.line(`if (${this.hasType(a, 'bigint')}) {`);
    step();
    this.line('} else {');
    this.genericBinary(i, a, b);
    this.line('}');
    return null;
  };
  B.genericUnary = function (i, v) { this.give(i, { type: 'UnaryExpression', operator: i.x, prefix: true, argument: this.operand(v) }); };
  B.genericTypeof = function (i, v) { this.give(i, { type: 'UnaryExpression', operator: 'typeof', prefix: true, argument: this.operand(v) }); };
  // the last shape found to have it is kept
  B.privateCheck = function (o, key) {
    const code = this.temp('u64', this.em.conv(o, 'box'));
    this.line('{ static u32 seen;');
    this.line(`if (UNLIKELY(!ISTAG(${code}, ${TYPES.object}) || !seen || *(u16*)(MEM + (u32)${code} + 6) != seen)) {`);
    this.line(`seen = (u32)${this.em.conv(this.builtin('__Porffor_private_check', [ { av: o.av, rep: 'box', code }, this.em.constV(key) ], NUMBER), 'f64')};`);
    this.line('} }');
  };
  B.genericGet = function (i, o, key) {
    this.near = this.often(i);
    this.sight = this.sights?.get(i) ?? null;
    this.real = this.asksNumber(i);
    this.give(i, member(this.operand(o), key));
    this.near = this.real = false;
    this.sight = null;
  };
  // instead of a shape, for objects that are one
  const DICTIONARY = 2; // no object has this shape
  const nameOf = k => { const x = constOf(k.av); return x && typeof x.v === 'string' && String(Number(x.v)) !== x.v ? x.v : null; };
  // text: when o could be one, what a key has to be then and what writes the result, whole: as a text
  B.genericElem = function (i, o, k, text = null) {
    const name = nameOf(k);
    if (name !== null) return this.genericGet(i, o, name);
    if (!(k.av.f & NUM) || !this.used.has(i) || this.known(i) || isPlain(o.av) || !this.repeats(i) && !(this.often(i) && this.em.near-- > 0)) {
      if (!text || text.whole && !(k.av.f & ~(NUM | NZ)) && k.rep !== 'box' && !isPlain(o.av)) return this.otherElem(i, o, k, isPlain(o.av));
      this.line(`if (ISSTR(${this.em.conv(o, 'box')}) && ${text.key}) {`);
      text.gives(o);
      this.line('} else {');
      this.otherElem(i, o, k, isPlain(o.av));
      this.line('}');
      return;
    }
    // what isn't packed yet only is for the seldom cases
    const from = this.em.conv(o, 'box'), b = /^(?:porf_pack|pk_obj)\(\w+\)$/.test(from) ? from : this.temp('u64', from);
    const box = k.av.f & ~(NUM | NZ) || k.av.o.length ? this.temp('u64', this.em.conv(k, 'box')) : null;
    const at = box ? `ISNUM(${box}) ? d2idx(UD(${box})) : -1` : this.index(k), number = this.fast && this.v.checks.has(i) && !(this.av(i).f & ~(NUM | NZ)) && !this.av(i).o.length;
    const array = !o.av.f && o.av.o.every(x => x.kind === 'array'), stored = `arr_${number ? 'number' : this.held(i) ? 'object' : 'stored'}((u32)${b}, (u64)(${at}))`;
    const x = this.temp('u64', array ? stored : `(${b} >> 43) == (${ARRAY_B} >> 43) ? ${stored} : 0`);
    this.line(`if (LIKELY(${x} != 0)) {`);
    this.assign(i, { av: this.full(i), rep: 'box', code: x });
    if (text) {
      this.line(`} else if (ISSTR(${b}) && ${text.key}) {`);
      text.gives({ ...o, rep: 'box', code: b });
    }
    if (this.full(i).f & NUM && !array) {
      const d = `d${this.temps++}`;
      this.line(`} else { double ${d}; if (ISBUFFER(${b}) && typed_elem(${b}, (u64)(${at}), &${d})) {`);
      this.assign(i, { av: NUMBER, rep: 'f64', code: d });
      this.line('} else {');
    } else this.line('} else { {');
    const { loops } = this.f;
    this.f.loops = 0;
    this.otherElem(i, { ...o, rep: 'box', code: b }, box ? { ...k, rep: 'box', code: box } : k, true);
    this.f.loops = loops;
    this.line('} }');
  };
  // jv: from what isn't packed, which only the seldom cases need
  E.elemAt = function (int, jv = false) {
    return this.helper('#elem_at' + (int ? '_int' : '') + (jv ? '_jv' : ''), [ { name: '#o', type: jv ? C.jsval : C.u64 }, { name: '#k', type: int ? C.i64 : C.f64 } ], C.u64, b => {
      const at = int ? 'tk' : 'd2idx(tk)';
      if (jv) {
        b.line(`const u64 x = porf_jv_is(to, ${TYPES.array}) ? arr_stored(porf_jv_ptr(to), (u64)${at}) : 0; if (LIKELY(x != 0)) return x;`);
        b.line(`return ${this.elemAt(int)}(porf_pack(to), tk);`);
        return;
      }
      b.line(`const i64 i = ${at}; const u64 x = (to >> 43) == (${ARRAY_B} >> 43) ? arr_stored((u32)to, (u64)i) : 0; if (LIKELY(x != 0)) return x;`);
      if (!this.a.inheritNumbers()) b.line('if (ISSTR(to)) return str_at(to, i);');
      b.line('double d; if (ISBUFFER(to) && typed_elem(to, (u64)i, &d)) return BDC(d);');
      b.line(`return ${b.em.conv(b.getAny({ av: ANY, rep: 'box', code: 'to' }, { av: NUMBER, rep: int ? 'i64' : 'f64', code: 'tk' }), 'box')};`);
    });
  };
  // looked: it isn't an element of an array or a buffer
  B.otherElem = function (i, o, k, looked = false) {
    const int = k.rep === 'i32' || k.rep === 'i64', numbers = !(k.av.f & ~(NUM | NZ)) && !k.av.o.length, number = numbers && k.rep !== 'box' && !looked;
    const from = this.em.conv(o, 'box'), jv = /^(?:porf_pack|pk_obj)\((\w+)\)$/.exec(from)?.[1];
    const node = number ? { type: 'Value', v: { av: this.full(i), rep: 'box', code: `${this.em.elemAt(int, !!jv)}(${jv ?? from}, ${int ? this.em.conv(k, 'i64') : this.f64(k)})`, effect: true } } : memberAt(this.operand(o), this.operand(k));
    const hidden = number && buffers(o.av) ? [] : this.a.unasked(numbers).filter(c => !this.full(i).o.includes(c));
    if (!hidden.length || !this.used.has(i) || this.known(i)) return number && (!this.used.has(i) || this.known(i)) ? this.line(`(void)${node.v.code};`) : this.give(i, node);
    // nothing says the program makes such a name, calling the result says so
    const r = this.gen(node, this.full(i)), b = this.temp('u64', this.em.conv(r, 'box')), text = 'Function on a builtin object was looked up by a name made at runtime';
    const swap = this.full(i).f & O || this.full(i).o.some(c => c.some);
    this.line(`if (UNLIKELY(ISTYPED(${b})) && (${this.among(`CID((u32)${b})`, hidden, [ ...hidden, ...this.full(i).o.filter(isTyped) ])})) ${swap ? `${b} = ${FUNC_B} | \x01R${this.em.unlisted(text).index}\x01;` : this.throwText('TypeError', text)}`);
    this.assign(i, { ...r, rep: 'box', code: b });
  };
  B.genericSet = function (i, o, key, v) {
    const at = this.operand(o), base = at.type === 'Value' || at.type === 'Identifier' && at.name === 'globalThis' ? at : { type: 'Value', v: { ...this.gen(at), av: OBJECT, type: typeOfAV(o.av) } };
    this.near = this.often(i);
    this.genVoid({ type: 'AssignmentExpression', operator: '=', left: member(base, key), right: this.operand(v) });
    this.near = false;
  };
  // writes that give a new object properties, one after the other, are one. so are those of properties it got one after the other,
  // and fields of a class
  const isNew = (c, x) => /^(object|super|superspread)$/.test(x.op) || x.op === 'this' && (c.fn.kind === 'constructor' || c.newt.av.o.length > 0 && !(c.newt.av.f & U));
  const hasSetter = (o, key) => { for (let p = o.proto; p; p = p.proto) if (p.fields?.has(key)) return !!p.fields.get(key).accessor; return false; };
  const sameNew = (x, y) => x === y || x.op === 'this' && y.op === 'this';
  // methods that are data like any other: private ones and those of object literals
  const isData = i => i.op === 'defprop' || i.op === 'defmethod' && !/^[gs]et$/.test(i.x.kind) && (i.x.e || isPrivate(i.x.key));
  const keyOf = i => i.op === 'defmethod' ? i.x.key : i.x;
  const DEFINED = 1, AGAIN = 2, ADDED = 3;
  B.joins = function (i) {
    const defines = isData(i), key = defines || i.op === 'setprop' ? keyOf(i) : null, hidden = isPrivate(key);
    if (key === null || (defines ? !this.hasSite(key) : /^(\0|\d|length$|lastIndex$)/.test(hidden ? '' : key) || hashOf(key) === null || this.appendOf(i)) || this.folded.has(i.a[1]) || this.fast && this.leaves(i)) return 0;
    const x = origin(i.a[0]), o = this.av(i.a[0]);
    if (isBot(this.av(i.a[1])) || !(o.f & O) && (o.f !== 0 || !o.o.length) || !o.o.every(x => x.kind === 'object' && !isTyped(x)) || this.fast && this.a.likely(o, i, undefined) !== o) return 0;
    if (defines) return DEFINED;
    if (!isNew(this.c, x) || x.op === 'object' && x.x.keys.includes(key) || o.o.some(x => hasSetter(x, key))) return 0;
    return this.writesAgain(i) ? AGAIN : hidden ? 0 : ADDED;
  };
  // its class declares the key, or it was written before
  B.writesAgain = function (i) {
    const x = origin(i.a[0]);
    return /^(this|super|superspread)$/.test(x.op) && !!this.c.fn.cls?._fieldKeys?.includes(i.x) || this.c.ssa.blocks.some(b => (b === i.b || this.dominates(b, i.b)) && b.ins.some((p, n) => p !== i && p.op === 'setprop' && p.x === i.x && sameNew(origin(p.a[0]), x) && (b !== i.b || n < b.ins.indexOf(i))));
  };
  // whether a setter can't tell if it comes before or after this
  B.passive = function (i) {
    return !this.used.has(i) || !this.effect(i) && !(this.fast && this.leaves(i)) && (this.isConst(i) || /^(const|param|this|self|env|refine|tdz|un|toprim|object|array|func|typeof)$/.test(i.op) || i.op === 'getvar' && i.x.kind === 'const' || i.op === 'bin' && !(this.av(i).f & S));
  };
  B.findRows = function (ins) {
    const { ops } = this.c.ssa, order = this.c.fn.cls?._fieldKeys;
    if (!Prefs.ic || this.em.main || this.once() || this.c.steps || ![ 'setprop', 'defprop', 'defmethod' ].some(x => ops.has(x))) return null;
    const rows = new Map();
    let row = [], kind = 0;
    const end = () => { if (row.length > 1) for (const i of row) rows.set(i, row); row = []; };
    // fields are where their class has them
    const follows = (x, y) => { const n = kind === AGAIN && order ? order.indexOf(x) : -1; return n === -1 || order[n + 1] === y; };
    for (const i of ins) {
      if (this.cuts?.has(i) || this.unsure?.has(i) || this.carried.has(i) || this.falls.has(i) || this.sites?.has(i) || this.entries?.some(e => e.i === i)) { end(); continue; }
      const k = this.joins(i);
      if (k) {
        if (row.length && (k !== kind || row.length === 31 || !follows(keyOf(row.at(-1)), keyOf(i)) || !sameNew(origin(i.a[0]), origin(row[0].a[0])) || row.some(m => keyOf(m) === keyOf(i)))) end();
        kind = k;
        row.push(i);
      } else if (!this.passive(i)) end();
    }
    end();
    return rows.size ? rows : null;
  };
  B.setRow = function (row) {
    const { em, link } = this, keys = row.map(keyOf);
    const values = row.map(i => {
      this.at = i;
      this.makeTexts(i);
      const x = this.rowValue(this.val(i.a[1]));
      this.made.clear();
      return { ...x, code: this.isConst(i.a[1]) ? x.code : this.temp('u64', x.code) };
    });
    const o = this.hold(this.val(row.at(-1).a[0])).code;
    if (row[0].op !== 'setprop') return this.defineRow(o, keys, values, row[0].a[0].uses.some(u => u.op === 'rt' && u.x.name === 'objspread'));
    link.include('__Porffor_object_set_ic');
    const site = link.site(this.f).text, to = this.temp('u32', this.writesAgain(row[0]) ? `porf_ic_over(${o}, ${site})` : `porf_ic_extend(${o}, ${site}, ${row.length})`);
    this.storeRow(o, to, values);
    const at = keys.map(k => { link.demand(k); return `(u32)${this.siteKey(em.constV(k))}, ${link.site(this.f).text}`; });
    this.line(`static const u32 at[] = { ${at.join(', ')} };`);
    this.line(`porf_ic_run(${o}, ${site}, ${row.length}, ${+!!this.f.strict + hiddenOf(keys) * 2}u, at, (const jsbits[]){ ${values.map(v => v.code).join(', ')} });`);
    this.line('}');
    if (keys.some(isPrivate)) this.asksPrivate();
  };
  B.rowValue = function (v) { return { code: v.rep === 'x' ? 'JV_UNDEFINED_BITS' : `porf_pack(${this.em.conv(v, 'jv')})`, heap: this.heapValue(v) }; };
  // to: where values go, and what follows is for when that isn't known
  B.storeRow = function (o, to, values) {
    this.line(`if (LIKELY(${to} != 0)) {`);
    values.forEach((v, n) => this.line(`((jsbits*)(MEM + ${to}))[${n}] = ${v.code};`));
    if (values.some(v => v.heap)) this.line(`porf_gc_card_inline(porf_jv_ptr(${o}));`);
    this.line('} else {');
  };
  // bit n when the key n is a private name
  const hiddenOf = keys => keys.reduce((r, k, n) => r | (isPrivate(k) ? 1 << n : 0), 0);
  // whether a site can keep where an object has the key
  B.hasSite = function (key) { return Prefs.ic && !this.em.main && !this.once() && !/^\d/.test(key) && (isSymbolName(key) || hashOf(key) !== null); };
  // properties an object nobody knows gets, or has one after the other, whatever is above it
  // some: whether it can have only some of them
  B.defineRow = function (o, keys, values, some = false) {
    const { em, link } = this, site = link.site(this.f).text, texts = keys.map(k => `(u32)${this.siteKey(em.constV(isSymbolName(k) ? symbolOf(k) : k))}`);
    em.defining = true;
    for (const x of [ 'object_set_ic', 'object_expr_init', 'object_keyIndex', ...keys.some(isPrivate) ? [ 'private_define' ] : [] ]) link.include('__Porffor_' + x);
    this.storeRow(o, this.temp('u32', `porf_ic_place(${o}, ${site}, ${keys.length})`), values);
    this.line(`${keys.some(isSymbolName) ? '' : 'static '}const u32 keys[] = { ${texts.join(', ')} };`);
    if (some && keys.length > 1) this.line(`static const u32 sites[] = { ${keys.map(() => link.site(this.f).text).join(', ')} };`);
    this.line(`porf_ic_init(${o}, ${site}, ${keys.length}, ${hiddenOf(keys)}u, keys, (const jsbits[]){ ${values.map(v => v.code).join(', ')} }, ${some && keys.length > 1 ? 'sites' : 'NULL'});`);
    this.line('}');
  };
  // whether only asking the runtime can change something
  B.onlyReads = function (i) {
    if (i.op !== 'getprop' || !this.used.has(i) || /^(length|lastIndex)$/.test(i.x) || !isSymbolName(i.x) && hashOf(i.x) === null) return false;
    const x = i.a[0], v = this.av(x);
    return v instanceof AV && ((v.f & O) !== 0 || v.o.some(x => !isTyped(x))) && !this.isConst(x) && !this.hit(x) && !this.accessible(v, i.x) && !this.legacy(v) && !this.appendOf(i);
  };
  // reads of objects nobody knows that nothing comes between which could change one: those of the same look at its shape once.
  // stale: what has to look again when one runs code
  B.findSights = function (ins) {
    if (!Prefs.ic || this.em.main || this.inPieces() || this.c.steps || this.once() || ins.at(-1).op === 'throw') return null;
    const sights = new Map(), loads = new Map();
    let reads = [];
    // a variable again, where only reads that make the look stale could have changed it
    const same = (of, x) => of.x === x || loads.get(of.x) === of.start && loads.has(x) && of.x.op === x.op && of.x.x === x.x && of.x.a[0] === x.a[0];
    const end = () => {
      const all = [], ofs = reads.map((i, n) => {
        const x = origin(i.a[0]);
        let of = all.find(of => same(of, x));
        if (!of) all.push(of = { x, first: i, start: n });
        of.end = n;
        return of;
      });
      if (all.some(of => of.start < of.end)) ofs.forEach((of, n) => {
        if (of.start === of.end && !all.some(x => x.start < n && n < x.end)) return;
        if (of.start === n) {
          this.link.include('__Porffor_object_get_ic');
          of.name = 'seen' + this.temps++;
          of.sites = [ this.link.site(this.f) ];
          of.from = of.sites[0].text;
        }
        sights.set(reads[n], { of, stale: all.filter(x => x.start <= n && n < x.end) });
      });
      reads = [];
      loads.clear();
    };
    for (const i of ins) {
      if (this.cuts?.has(i) || this.unsure?.has(i) || this.carried.has(i) || this.falls.has(i) || this.sites?.has(i) || this.entries?.some(e => e.i === i)) end();
        else if (this.onlyReads(i)) reads.push(i);
        else if (this.used.has(i) && this.acts(i)) end();
        else if (/^(this|getvar|getmem)$/.test(i.op)) loads.set(i, reads.length);
    }
    end();
    for (const x of sights.values()) x.stale = x.stale.map(of => of.name + '.word = ').join('') + (x.stale.length ? 'PORF_IC_UNSEEN' : '');
    return sights.size ? sights : null;
  };
  B.genericSetElem = function (i, o, k, v) {
    const name = nameOf(k);
    if (name !== null) return this.genericSet(i, o, name, v);
    this.genVoid({ type: 'AssignmentExpression', operator: '=', left: memberAt(this.operand(o), this.operand(k)), right: this.operand(v) });
  };
  B.methodOf = function (o, key, av) { return this.gen(member(this.operand(o), key), av); };
  B.genericMethod = function (i, o, key, args, done, av) {
    const read = this.readBefore(i)?.rest ? { ...this.val(i.x.first), av: ANY } : null;
    const row = key === 'apply' && args.length === 2 && !read && !this.replaced('__Function_prototype_apply') ? this.rowOf(args[1]) : null;
    if (row) {
      const f = this.hold(o), plain = this.link.definesKey(key) ? ` && ${this.link.call('__Porffor_object_hasUnderlying', [ this.arg(f) ]).text} == 0` : '';
      this.line(`if (LIKELY(porf_jv_type(${f.code}) == ${TYPES.function}${plain})) {`);
      const r = this.callValueAny(f, args[0], { list: { row } }, av);
      if (this.used.has(i) && !this.known(i)) done(r);
      this.line('} else {');
      this.finishCall(i, callOf(member(this.operand(f), key), this.operands(args)), done, av);
      return this.line('}');
    }
    if (key !== 'hasOwnProperty' || args.length !== 1 || !this.used.has(i) || this.known(i)) return this.finishCall(i, read ? callOf(this.operand(read), this.operands(args), this.operand(o)) : callOf(member(this.operand(o), key), this.operands(args)), done, av);
    // reading the method can run a getter
    const f = { av: ANY, rep: 'box', code: this.temp('u64', this.em.conv(read ?? this.methodOf(o, key, ANY), 'box')) }, loop = this.loopList(o.i, args[0].i) && this.loopKey(o.i, args[0].i);
    const own = this.askOwn(o, args[0], `${f.code} == ${this.em.conv({ av: ANY, rep: 'jv', code: this.link.functionValue('__Object_prototype_hasOwnProperty').text }, 'box')}`, loop?.test);
    this.line(`if (LIKELY(${own} >= 0)) {`);
    done({ av: BOOLEAN, rep: 'b', code: `(${own} == 1)` });
    this.line('} else {');
    this.finishCall(i, callOf(this.operand(f), this.operands(args), this.operand(o)), done, av);
    this.line('}');
  };
  // see porf_key_own: 1 when an object nobody knows has k itself, -1 when only the built-in can say it
  B.askOwn = function (o, k, when = null, sure = null) {
    const own = `porf_key_own${this.paired('in')}(${this.em.conv(o, 'box')}, ${this.em.conv(this.keyOnce(k), 'box')})`, known = sure ? `(${sure}) ? 1 : ${own}` : own;
    return this.temp('i32', when ? `${when} ? ${sure ? `(${known})` : known} : -1` : known);
  };
  B.finishCall = function (i, node, done, av = this.full(i)) {
    if (this.used.has(i) && !this.known(i)) done(this.gen(node, av)); else this.genVoid(node);
  };
  // what most values answer in place, -1 when only the built-in can say it
  const QUICK = {
    'Array.isArray': (x, b) => `ISTAG(${x}, ${TYPES.array}) ? 1 : ${b.link.proxies() ? `ISTAG(${x}, ${TYPES.proxy}) ? -1 : ` : ''}${b.isPrototype(x, 'Array')}`,
    'Object.isFrozen': x => `porf_is_frozen(${x})`,
    'Object.isExtensible': x => `ISTAG(${x}, ${TYPES.object}) && (u32)${x} != 0 && !(MEM[(u32)${x} + 4] & 1) ? 1 : -1`
  };
  B.genericNative = function (i, name, thisv, args, isNew, done) {
    const o = this.em.nativeObject(name);
    const callee = this.em.realmNode(o);
    if (isNew) {
      const make = (args, to = done) => this.finishCall(i, { type: 'NewExpression', callee, arguments: this.operands(args) }, to);
      if (name !== 'Proxy' || !args[0]?.av.o.some(isTyped)) return make(args);
      const [ of, ...more ] = args, none = this.em.constV(undefined);
      const made = { av: OBJECT, rep: 'box', code: this.temp('u64', '0') }, keep = v => this.line(`${made.code} = ${this.em.conv(v, 'box')};`);
      this.split(of, o => {
        const list = this.among(`CID(${o.code})`, this.arrays(o.av), o.av.o);
        keep(this.builtin('__Porffor_proxy_over', [ o, more[0] ?? none, piece(C.i32, `(${list})`) ], OBJECT));
      }, o => make([ o, ...more ], keep));
      return done(made);
    }
    const asks = name === 'Object.hasOwn' ? args : name === 'Object.prototype.hasOwnProperty' && thisv ? [ thisv, ...args ] : [];
    if (asks.length > 1 && this.used.has(i) && !this.known(i)) {
      const own = this.askOwn(asks[0], asks[1]);
      this.line(`if (UNLIKELY(${own} < 0)) {`);
      this.calledNative(i, name, callee, thisv, args, r => this.line(`${own} = ${this.em.conv(r, 'b')};`));
      this.line('}');
      return done({ av: BOOLEAN, rep: 'b', code: `(${own} == 1)` });
    }
    if (Object.hasOwn(QUICK, name) && args.length && this.used.has(i) && !this.known(i)) {
      const x = { ...args[0], rep: 'box', code: this.temp('u64', this.em.conv(args[0], 'box')) }, is = this.temp('i32', QUICK[name](x.code, this));
      if (name !== 'Array.isArray' || this.link.proxies()) {
        this.line(`if (UNLIKELY(${is} < 0)) {`);
        this.calledNative(i, name, callee, thisv, [ x, ...args.slice(1) ], r => this.line(`${is} = ${this.em.conv(r, 'b')};`));
        this.line('}');
      }
      return done({ av: BOOLEAN, rep: 'b', code: is });
    }
    this.calledNative(i, name, callee, thisv, args, done);
  };
  B.calledNative = function (i, name, callee, thisv, args, done) {
    if (name.startsWith('__Porffor_AsyncLocalStorage.prototype.') && thisv.av.o.length && !thisv.av.f) return this.finishCall(i, callOf(ident(libraryName(name)), this.operands(args), this.operand(thisv)), done);
    if (i.op === 'callm' && thisv && !thisv.av.o.some(isTyped) && name.endsWith('.prototype.' + i.x.key)) return this.finishCall(i, callOf(member(this.operand(thisv), i.x.key), this.operands(args)), done);
    if (/^\w+\.(?!prototype\.)/.test(name)) {
      const of = name.slice(0, name.indexOf('.')), owner = this.a.realm.globals.get(of), own = !thisv || sameOn(name, owner, thisv.av);
      // replaced, so that only its own name leads to it
      const found = callee.type !== 'MemberExpression', self = !own ? this.operand(thisv) : found && /.Array$/.test(of) ? ident(of) : undefined;
      return this.finishCall(i, callOf(own || found ? callee : this.operand(this.gen(callee)), this.operands(args), self), done);
    }
    if (callee.type !== 'MemberExpression') return this.finishCall(i, callOf(callee, this.operands(args), name.includes('.prototype.') && thisv ? this.operand(thisv) : undefined), done);
    if (/^Object\.prototype\.\w+$/.test(name) && this.link.isName(libraryName(name))) return this.finishCall(i, callOf(ident(libraryName(name)), this.operands(args), this.operand(thisv)), done);
    const own = this.builtinName(callee), f = own ? ident(own) : callee;
    this.finishCall(i, callOf(own ? f : this.operand(this.gen(f)), this.operands(args), this.operand(thisv)), done);
  };
  E.hostType = hostType;
  E.replacements = function () {
    const { realm } = this.a;
    const look = (o, path) => {
      const c = this.a.byObj.get(o);
      if (c?.rewrites) for (const k of o.props.keys()) if (/^\w+$/.test(k) && canBe(c.facts, k)) this.link.replace(`${path}_${k}`);
      for (const f of c?.fields.values() ?? []) {
        const x = o.props.get(f.name), k = constOf(f.av);
        if (!f.exists || !/^\w+$/.test(f.name) || x && !x.get && !x.set && (x.v instanceof HObj ? f.av.o.length === 1 && !f.av.f && this.a.avOf(x.v).o[0] === f.av.o[0] : typeof x.v === 'symbol' ? f.av.sym === x.v : k && Object.is(k.v, x.v))) continue;
        this.link.replace(`${path}_${f.name}`);
      }
    };
    const all = this.a.byObj.get(realm.global);
    for (const f of all?.fields.values() ?? []) if ((f.exists || all.deleted?.has(f.name)) && realm.globals.has(f.name)) this.link.replaceGlobal(f.name);
    for (const [ name, o ] of realm.globals) if (o instanceof HObj) {
      look(o, '__' + name);
      const p = name === 'Function' ? realm.FunctionPrototype : realm[name + 'Prototype'];
      if (p) look(p, `__${name}_prototype`);
    }
  };
  E.nativeObject = function (name) { return this.a.realm.functions.get(name) ?? this.a.realm.FunctionPrototype; };
  B.callAny = function (i, f, thisv, args, done, opts) {
    this.split(f, f => {
      const fns = f.av.o.filter(x => x.kind === 'func');
      if (fns.length < f.av.o.length) this.line(`if (${this.among(`CID(${f.code})`, f.av.o.filter(x => x.kind !== 'func'), f.av.o)}) ${this.throwText('TypeError', 'value is not a function')}`);
      if (fns.length) this.dispatch(fns, f.code, c => ({ text: String(c.id), v: c }), c => this.callTarget(i, c, { ...f, av: objOf(c, c.single) }, thisv, args, done, opts));
    }, f => {
      if (!(f.av.f & O) && !f.av.o.length) return this.line(this.throwText('TypeError', 'value is not a function'));
      const call = f => this.finishCall(i, callOf(this.operand(f), opts?.list ? this.spreadOf(opts.list) : this.operands(args), this.operand(thisv)), done), how = opts?.list ? null : this.settles(f.av);
      if (how === null) return call(f);
      const v = args[0] ?? this.em.constV(undefined), b = this.temp('u64', this.em.conv(f, 'box'));
      if (f.av.f) this.line(`if (LIKELY(ISFUNC(${b}))) {`);
      this.line(`porf_promise_${how ? this.a.thenless(v.av) ? 'fulfill' : 'resolve' : 'reject'}_by((u32)${b}, ${this.em.conv(v, 'box')});`);
      done(this.em.constV(undefined));
      if (!f.av.f) return;
      this.line('} else {');
      call({ ...f, rep: 'box', code: b });
      this.line('}');
    });
  };
  // whether the function f can be resolves promises made here, or rejects them. null: both or something else
  B.settles = function (f) {
    const own = f.f & O ? [] : f.o.map(x => x.bound?.takes ? x.bound.settles : null);
    return own.length && own.every(x => x === own[0]) ? own[0] : null;
  };
  // what the call i spreads. lead: the arguments before the list, over: it still has to be iterated, made: for this call, e: what it can hold
  // copy: something of the program can run before the call reads it, a trap for the prototype
  B.listOf = function (i, at) { return { ...this.val(i.a[at]), lead: this.args(i, at + 1), over: i.x.over, made: i.x.made, copy: i.op === 'newspread', id: i.id, e: this.a.passed(this.v, i)?.e }; };
  // gives all arguments when their number is known, else the list, one of typed arrays or a plain one
  B.withList = function (i, list, fn) {
    const { lead, over, made, copy, id, e } = list, all = this.a.valuesIn(this.v, i, list.av, over);
    if (list.av.f === ARGS) return all ? fn([ ...lead, ...all.map((_, k) => this.argAt(k)) ]) : fn([], list);
    if (list.plain) return fn([], list);
    this.split(list, l => {
      l.code = this.temp('u32', l.code);
      if (!all) return fn([], { ...l, lead, over, made, copy, id, e });
      const { em } = this, { elem } = this.arrays(l.av)[0], g = this.layout.group(elem), rep = this.layout.repOf(g);
      fn([ ...lead, ...all.map((av, k) => {
        const to = valueRep(av, g.nz);
        return { av, rep: to, code: this.layout.isConst(av) ? em.literal(av, to) : this.temp(CTYPE[to], em.conv(fromList(elem.av, rep, `M(G${g.id}, ELS(${l.code}), ${8 + k * EACH[rep]})`), to, av)) };
      }) ]);
    }, l => fn([], this.plainList({ ...l, lead, over, made, copy, id, e })));
  };
  // all arguments in one general array. fresh: only the call has it, kept: the program has it too
  B.plainList = function (list) {
    if (list.plain) return list;
    const { lead, over, e } = list, to = this.temp('u64', '0'), out = { av: OBJECT, rep: 'box', code: to }, set = code => this.line(`${to} = ${code};`);
    let fresh = over || list.made || lead.length > 0, kept = false;
    if (list.av.f === ARGS) { set(this.listFrom(null, list, 0)); fresh = true; }
      else this.split(list, l => set(this.listFrom(null, { ...l, lead }, 0)), l => {
        if (!over) return set(this.listFrom(null, { ...l, code: this.em.conv(l, 'box'), plain: true, lead }, 0));
        // an array is read before the call does anything else
        kept = !list.copy && !lead.length && (!!(l.av.f & O) || l.av.o.some(x => x.kind === 'array')) && !this.link.ownArrayIterator();
        if (kept) {
          const x = this.temp('u64', this.em.conv(l, 'box'));
          l = { ...l, rep: 'box', code: x };
          this.line(`if (LIKELY(${this.isPlainArray(x)})) ${to} = ${x};`);
          this.line('else {');
        }
        set(this.boxArray(lead));
        this.appendAll(list.id, out, l, null);
        if (kept) this.line('}');
      });
    return { ...out, plain: true, fresh: fresh && !kept, kept, lead: [], given: lead, e };
  };
  B.isPlainArray = x => `(${x} >> 43) == (${ARRAY_B} >> 43) && porf_arr_plain((u32)${x})`;
  // how many arguments a list is and where, when they stand together and stay as they are
  B.rowOf = function (list) {
    if (list.lead?.length) return null;
    const { any, fn } = this.c, from = +(fn.rest ?? 0), l = list.code;
    if (list.av.f === ARGS) return any ? { n: this.argCount(), at: from ? `(targv + ${from})` : 'targv' } : null;
    if (list.plain) return list.fresh ? { n: `PORF_ARR_LEN((u32)${l})`, at: `(const jsbits*)(MEM + PORF_ARR_ENT((u32)${l}))` } : null;
    return list.made && !list.av.f && list.av.o.every(x => isTyped(x) && this.layout.repOf(this.layout.group(x.elem)) === 'box') ? { n: `(i32)LEN(${l})`, at: `(const jsbits*)(MEM + ELS(${l}) + 8)` } : null;
  };
  // the list as calls of any value take it
  B.handOver = function (list) {
    const { lead } = list, row = this.rowOf({ ...list, lead: null });
    if (row) return { av: OBJECT, rep: 'box', code: '0', plain: true, row: { ...row, lead } };
    const all = this.plainList(list);
    return { ...all, row: this.rowOf(all) };
  };
  B.spreadOf = function (list) { return [ { type: 'SpreadElement', argument: this.operand(this.handOver(list)) } ]; };
  // the list given to apply
  B.applied = function (list) {
    const as = { lead: [], over: false, e: this.a.elementsOf(this.v, list.av) };
    if (list.av.f === ARGS || !list.av.f && list.av.o.length && list.av.o.every(isTyped)) return { ...list, ...as };
    const x = this.temp('u64', this.em.conv(list, 'box')), a = this.temp('u64', '0'), typed = list.av.o.filter(isTyped);
    if (list.av.f & NIL) this.line(`if (ISNIL(${x})) ${a} = ${this.boxArray([])}; else`);
    if (typed.length) {
      this.line(`if (ISTYPED(${x})) {`);
      this.line(`${a} = ${this.listFrom(null, { av: withFlags(list.av, 0, typed), rep: 'ref', code: `(u32)${x}` }, 0)};`);
      this.line('} else');
    }
    this.line(`if (LIKELY(${this.isPlainArray(x)})) ${a} = ${x};`);
    this.line('else {');
    this.line(`${a} = ${this.em.conv(this.builtin('__ecma262_CreateListFromArrayLike', [ { av: withFlags(list.av, ~NIL, list.av.o.filter(y => !isTyped(y))), rep: 'box', code: x } ], OBJECT), 'box')};`);
    this.line('}');
    return { av: OBJECT, rep: 'box', code: a, plain: true, kept: true, ...as };
  };
  B.callList = function (i, f, thisv, list, done) {
    // copies for printing are made when the list was iterated
    const { lead } = list, prints = f.av.o.length === 1 && PRINTS.test(f.av.o[0].native);
    this.withList(i, prints ? { ...list, lead: [] } : list, (args, list) => this.callValue(i, f, thisv, prints ? [ ...lead, ...args ] : args, done, list && { list: prints ? { ...list, lead } : list }));
  };
  B.nativeList = function (i, name, f, thisv, list, done, isNew) {
    const push = name === 'Array.prototype.push', to = thisv.av;
    const own = !isNew && (push ? !(to.f & ~NIL) && to.o.length && to.o.every(x => x.kind === 'array' && isTyped(x)) : /^(Math\.(max|min)|String\.fromCharCode)$/.test(name));
    // turning an object into a number can change the list
    if (own && !push && list.av.f !== ARGS && !list.fresh && [ list.e, ...list.lead.map(x => x.av) ].some(x => x.f & O || x.o.length)) {
      if (!list.plain) list = this.plainList(list);
      else {
        const x = this.temp('u64', list.code);
        this.line(`if (!porf_arr_simple((u32)${x})) {`);
        this.line(`${x} = ${this.listFrom(null, { ...list, kept: true }, 0)};`);
        this.line('}');
        list = { ...list, fresh: true, code: x };
      }
    }
    if (!own) {
      if (PRINTS.test(name)) {
        const all = { av: OBJECT, rep: 'box', code: this.temp('u64', this.boxArray([])) };
        this.eachListed(list, 0, v => this.append(all, this.copied(v)), list.lead);
        list = { ...all, plain: true };
      }
      const callee = this.operand(f), args = this.spreadOf(list);
      // a member expression would be called on its object
      return this.finishCall(i, isNew ? { type: 'NewExpression', callee, arguments: args } : callOf(callee.type === 'MemberExpression' ? this.operand(this.gen(callee)) : callee, args, this.operand(thisv)), done);
    }
    // a plain list also has the arguments before it
    const each = f => this.eachListed(list, 0, f, list.lead), any = list.plain && list.e && (list.given ?? []).reduce((r, x) => join(r, x.av), list.e);
    if (push) {
      const o = this.temp('u32', this.em.conv(thisv, 'ref'));
      each(v => this.putelem(o, this.arrays(to), `LEN(${o})`, v, true));
      return done({ av: new AV(I, 0, 2 ** 30), rep: 'i32', code: `(int)LEN(${o})` });
    }
    const number = v => {
      const av = any || v.av, rep = valueRep(av);
      return this.primitive(i, v.rep === 'box' ? { av, rep, code: this.em.conv(v, rep, av) } : v, 'number');
    };
    if (name === 'String.fromCharCode') {
      const s = this.temp('u64', 'EMPTY_B');
      each(v => this.line(`${s} = str_cat(${s}, str_char((u16)${this.int32(number(v))}));`));
      return done({ av: STRING, rep: 'box', code: s });
    }
    const r = this.temp('double', name === 'Math.max' ? '-INFINITY' : 'INFINITY');
    each(v => this.line(`${r} = js_${name.slice(5)}(${r}, ${this.f64(number(v))});`));
    done({ av: NUMBER, rep: 'f64', code: r });
  };
  B.genericNew = function (i, f, args, done, opts = {}) {
    this.split(f, f => {
      const fns = f.av.o.filter(x => x.kind === 'func' && x.fn.constructs);
      if (fns.length < f.av.o.length) this.line(`if (${this.among(`CID(${f.code})`, f.av.o.filter(x => !fns.includes(x)), f.av.o)}) ${this.throwText('TypeError', 'value is not a constructor')}`);
      if (fns.length) this.dispatch(fns, f.code, c => ({ text: String(c.id), v: c }), c => this.constructWith(i, c, { ...f, av: objOf(c, c.single) }, args, done, opts));
    }, f => this.finishCall(i, { type: 'NewExpression', callee: this.operand(f), arguments: opts.list ? this.spreadOf(opts.list) : this.operands(args) }, done));
  };
  B.genericThis = function (f) {
    // with room for what constructors give all of them
    const own = new Set(), seen = new Set();
    const visit = c => {
      if (c?.kind !== 'func' || seen.has(c)) return;
      seen.add(c);
      for (const i of this.a.cloneFor(c, ANY, 0, null, true).ssa?.instrs ?? []) if (i.op === 'setprop' && i.a[0].op === 'this') own.add(i.x);
      for (const x of c.fn.cls && c.protoSlot ? c.protoSlot.av.o : []) visit(x);
    };
    for (const x of f.av.o) visit(x);
    const room = num32(Math.min(Math.max(own.size, 4), 64)), site = this.link.site(this.f);
    const of = !(f.av.f & ~TDZ) && f.av.o.length === 1 ? this.a.lookup(f.av.o[0], 'prototype') : null;
    const p = of && isStatic(of) ? this.constSource(of).v : this.gen(member(this.operand(f), 'prototype'));
    if (site) return this.builtin('__Porffor_object_newFrom', [ p, room, site ], OBJECT).code;
    const o = this.builtin('__Porffor_object_new', [ room ], OBJECT);
    const proto = any(this.temp('u64', this.em.conv(p, 'box')), p.av);
    this.line(`if (ISOBJECT(${proto.code})) {`);
    this.builtinVoid('__Porffor_object_setPrototype', [ o, proto ]);
    this.line('}');
    return o.code;
  };
  B.genericPrimitive = function (i, v, hint, done) {
    const t = this.temp('jsval', unpacked(this.em.conv(v, 'box'))), x = `porf_pack(${t})`, number = hint !== 'string' && (v.av.f & (NUM | O)) !== 0;
    // most often it is one, and arithmetic asks for that anyway
    if (number) this.line(`if (${i.numeric ? `UNLIKELY(!JISNUM(${t}))` : `!JISNUM(${t})`}) {`);
    this.line(`if (JMAYOBJECT(${t})) {`);
    this.line(`${t} = porf_unpack(${this.builtin(`__ecma262_ToPrimitive${hint === 'string' ? '_String' : hint === 'number' ? '_Number' : ''}`, hint === 'string' || hint === 'number' ? [ { ...v, rep: 'box', code: x } ] : [ { ...v, rep: 'box', code: x }, this.em.constV(undefined) ], PRIMITIVE).code});`);
    this.refresh(i);
    this.line('}');
    const r = { av: PRIMITIVE, rep: 'box', code: x, done: true };
    if (number) {
      if (i.numeric) this.refuseSymbol(r);
      this.line('}');
    }
    done(number && i.numeric ? { ...r, av: withFlags(PRIMITIVE, ~SYM, []) } : r);
  };
  E.callable = function () {
    return this.helper('#callable', [ { name: '#v', type: C.u64 } ], C.i32, b => {
      const t = b.gen({ type: 'UnaryExpression', operator: 'typeof', prefix: true, argument: b.operand({ av: OBJECT, rep: 'box', code: 'tv' }) }, STRING);
      b.line(`return str_is(${t.code}, 8, 0x6e6f6974636e7566ull);`);
    });
  };
  B.genericThisValue = function (v) { return this.receiverValue(v.av); };
  B.genericReturn = function (v) {
    const code = v.rep === 'x' ? 'JV_UNDEFINED_BITS' : this.em.conv(v, 'box'), value = unpacked(code), { f, o } = v.av;
    if (!this.c.sig.constructs) return this.line(`return ${value};`);
    // new gives what it made unless this is an object
    const made = !(f & O) && !o.length && /^\w+$/.test(code) ? 'tthis' : !(f & ~O) && (f || o.length) ? value : `porf_ctor_ret(${value}, tthis)`;
    this.line(`return ${this.c.fn.cls ? made : `porf_jv_is(tnewtarget, 0) ? ${value} : ${made}`};`);
  };
  B.genericGlobal = function (i) {
    const name = i.x.name ?? i.x;
    if (isBot(this.av(i))) return this.line(this.throwText('ReferenceError', `${name} is not defined`));
    if (this.em.main && this.link.signatureOf(name)) return this.assign(i, { av: OBJECT, rep: 'jv', code: this.link.functionValue(name).text });
    if ((this.link.isName(name) || !i.x.typeof && this.a.realm.lacks(name)) && !this.replaced(name)) return this.give(i, ident(name));
    const v = this.gen(member(ident('globalThis'), name));
    if (i.x.typeof) return this.assign(i, { ...v, av: this.av(i) });
    const x = { av: this.av(i), rep: 'box', code: this.temp('u64', this.em.conv(v, 'box')) };
    this.line(`if (UNLIKELY(${x.code} == JV_UNDEFINED_BITS)) {`);
    this.line(`if (!${this.em.conv(this.gen({ type: 'BinaryExpression', operator: 'in', left: literal(name), right: ident('globalThis') }, BOOLEAN), 'b')}) ${this.throwText('ReferenceError', `${name} is not defined`)}`);
    this.line('}');
    this.assign(i, x);
  };

  // { ...x, … }: the first copy makes the object, with room for what follows
  B.firstCopy = function (i) {
    const { ins } = i.b, first = i.x.keys.length ? null : ins.slice(ins.indexOf(i) + 1).find(x => i.uses.includes(x) || /^(await|yield|yieldstar)$/.test(x.op));
    return first?.op === 'rt' && first.x.name === 'objspread' && first.a[0] === i && first.a[1] !== i && this.isGeneral(first) ? first : null;
  };
  B.newCopy = function (i, x) {
    this.link.include('__Porffor_object_spread');
    this.link.uses(TYPES.object);
    const into = i.uses.filter(u => u.a[0] === i), more = new Set(into.filter(u => /^(defprop|defmethod|setprop)$/.test(u.op)).map(keyOf)).size;
    const open = into.filter(u => u.op === 'rt' && u.x.name === 'objspread').length > 1;
    this.assign(i, { av: this.av(i), rep: 'jv', code: `porf_obj_copy(${this.jv(x)}, ${Math.min(more, 16)}u, ${open ? 1 : 0})`, effect: true });
  };
  B.genericObject = function (i) {
    const copy = this.firstCopy(i);
    if (copy) return void (this.firstCopies ??= new Map()).set(copy, i);
    const properties = [];
    for (const k of i.x.keys) properties.push({ type: 'Property', kind: 'init', method: false, shorthand: false, computed: false, key: IDENT.test(k) ? ident(k) : literal(k), value: this.operand(this.val(i.a[properties.length])) });
    this.give(i, { type: 'ObjectExpression', properties });
  };
  B.genericRest = function (i) {
    const from = this.hold(this.val(i.a[0])), all = () => this.gen(callOf(ident('__Porffor_object_rest'), [ { type: 'ObjectExpression', properties: [] }, this.operand(from), ...i.a.slice(1).map(x => this.operand(this.val(x))) ]), this.av(i));
    if (!Prefs.ic || this.once() || !this.used.has(i) || this.known(i) || !i.a.slice(1).every(k => constOf(this.av(k)))) return this.assign(i, all());
    this.link.include('__Porffor_object_rest');
    const site = this.link.site(this.f).text, to = this.temp('u32', `porf_obj_part(${this.jv(from)}, ${site})`);
    const o = this.temp('jsval', `porf_box_ptr(${to}, ${TYPES.object})`);
    this.line(`if (UNLIKELY(${to} == 0)) {`);
    this.line(`${o} = ${this.jv(all())};`);
    this.line(`porf_obj_part_learn(${this.jv(from)}, ${o}, ${site});`);
    this.line('}');
    this.assign(i, { av: this.av(i), rep: 'jv', code: o });
  };
  B.genericArray = function (i, room) {
    if (room !== null) {
      const a = this.temp('u32', `porf_arr_new(${i.a.length}, ${room})`);
      this.link.uses(TYPES.array);
      i.a.forEach((x, k) => { if (x.op !== 'const' || x.x !== HOLE) this.line(`*(jsbits*)(MEM + ${a} + ${16 + k * 8}) = porf_arr_pack(${this.em.conv(this.val(x), 'jv')});`); });
      return this.assign(i, { av: this.av(i), rep: 'box', code: `(${ARRAY_B} | ${a})` });
    }
    this.give(i, { type: 'ArrayExpression', elements: i.a.map(x => x.op === 'const' && x.x === HOLE ? null : this.operand(this.val(x))) });
  };
  B.genericRegexp = function (i) { this.give(i, { type: 'Literal', value: i.x.value, raw: i.x.raw, regex: { ...i.x.regex } }); };
  // f for the first values and then for those of the list, which can be the one f adds to
  B.eachListed = function (list, from, f, first = []) {
    const k = 'x' + this.temps++, end = () => this.line('}');
    if (list.av.f === ARGS) {
      first.forEach(f);
      if (this.c.any) {
        this.line(`for (int ${k} = ${from + +(this.c.fn.rest ?? 0)}; ${k} < targc; ${k}++) {`);
        f({ av: this.c.list[0].av, rep: 'box', code: `targv[${k}]` });
        return end();
      }
      // only the version for any number has to ask
      return this.c.list.forEach((s, n) => {
        if (n < from) return;
        if (this.c.argcs) this.line(`if (targc > ${n}) {`);
        f(this.param('arg', s));
        if (this.c.argcs) end();
      });
    }
    const c = list.plain ? null : this.arrays(list.av), a = this.em.conv(list, 'ref'), g = c && this.layout.group(c[0].elem), rep = c ? this.layout.repOf(g) : 'box';
    const e = c ? c.reduce((r, x) => join(r, x.elem.av), c[0].elem.av) : ANY, n = isBot(e) ? null : this.temp('u32', c ? `LEN(${a})` : `PORF_ARR_LEN((u32)${list.code})`);
    first.forEach(f);
    if (!n) return;
    this.line(`for (u32 ${k} = ${from}; ${k} < ${n}; ${k}++) {`);
    f(fromList(e, rep, c ? `M(G${g.id}, ELS(${a}), 8 + ${k} * ${EACH[rep]})` : `arr_bits((u32)${list.code}, ${k})`));
    end();
  };
  B.listFrom = function (cls, list, from) {
    const { lead = [] } = list, typed = cls && isTyped(cls), first = lead.slice(from), given = first.length;
    if (list.plain && !list.kept && !from && !lead.length && !typed) return list.code;
    from = Math.max(from - lead.length, 0);
    const own = list.av.f === ARGS, { any } = this.c;
    if (own && any && !given) return this.listMade(typed ? cls : null, null, from + +(this.c.fn.rest ?? 0)).code;
    if (own && !any) first.push(...this.c.list.slice(from).map(s => this.param('arg', s)));
    const to = typed ? { av: objOf(cls), rep: 'ref', code: this.temp('u32', this.typedArray(cls, first)) } : { av: OBJECT, rep: 'box', code: this.temp('u64', this.boxArray(first)) };
    if (own && !any) {
      if (this.c.argcs) this.line(`${typed ? `LEN(${to.code})` : `*(i32*)(MEM + (u32)${to.code})`} = ${given ? given + ' + ' : ''}(targc > ${from} ? targc - ${from} : 0);`);
      return to.code;
    }
    this.eachListed(list, from, v => this.append(to, v));
    return to.code;
  };
  B.boxArray = function (args) { return this.gen({ type: 'ArrayExpression', elements: this.operands(args) }).code; };
  B.restArray = function (cls, args) { return cls && isTyped(cls) ? this.typedArray(cls, args) : this.boxArray(args); };
  // the array the function got with all arguments or those past the parameters
  B.listGiven = function (kind, av) {
    const [ cls ] = av.o, p = this.c.sig.params.find(p => p.kind === kind);
    if (!p) return this.listMade(cls, av, kind === 'rest' ? +this.c.fn.rest : 0);
    if (!isTyped(cls)) return { av, rep: 'box', code: p.jsval ? `porf_pack(${p.code})` : p.code };
    if (!p.jsval) return { av, rep: 'ref', code: p.code };
    const from = this.temp('u32', `porf_jv_ptr(${p.code})`), a = this.typedArray(cls, []), k = 'x' + this.temps++;
    this.line(`for (u32 ${k} = 0; ${k} < *(u32*)(MEM + ${from}); ${k}++) {`);
    this.putelem(a, [ cls ], `LEN(${a})`, { av: cls.elem.av, rep: 'box', code: `arr_bits(${from}, ${k})` }, true);
    this.line('}');
    return { av, rep: 'ref', code: a };
  };
  // of what the caller has, without the first ones
  B.listMade = function (cls, av, from) {
    const n = this.temp('u32', from ? `targc > ${from} ? (u32)targc - ${from} : 0` : '(u32)targc'), at = from ? `targv + ${from}` : 'targv';
    if (!cls || !isTyped(cls)) return { av, rep: 'box', code: `(${ARRAY_B} | ${this.temp('u32', `porf_arr_of(${n}, (const jsval*)(${at}))`)})` };
    const a = this.typedArray(cls, [], n), k = 'x' + this.temps++, g = this.layout.group(cls.elem), rep = this.layout.repOf(g), from_ = from ? `${k} + ${from}` : k;
    if (rep !== 'box') {
      this.line(`for (u32 ${k} = 0; ${k} < ${n}; ${k}++) {`);
      this.putelem(a, [ cls ], k, { av: cls.elem.av, rep: 'box', code: `targv[${from_}]` }, true);
      this.line('}');
      return { av, rep: 'ref', code: a };
    }
    const e = this.temp('u32', `ELS(${a})`);
    this.line(`for (u32 ${k} = 0; ${k} < ${n}; ${k}++) M(G${g.id}, ${e}, 8 + ${k} * 8) = ${this.em.conv({ av: cls.elem.av, rep: 'box', code: `targv[${from_}]` }, 'box', told(g))};`);
    this.line(`LEN(${a}) = ${n};`);
    return { av, rep: 'ref', code: a };
  };

  B.forInKeys = function (i) {
    const v = this.val(i.a[0]), cls = this.av(i).o[0], { em } = this;
    // 0 when keys have to be looked for
    let shape = null;
    if (v.av.f & O || v.av.o.some(x => !isTyped(x))) (this.moreVars ??= new Map()).set(shape = `fs${i.id}`, 'u32').set(`fi${i.id}`, 'u32').set(`fh${i.id}`, 'u32');
    const ownKeys = c => ({ text: String(c.id), v: this.a.keysOf(c) });
    if (v.av.o.some(x => this.keysHave(x))) (this.moreVars ??= new Map()).set(`kb${i.id}`, 'u32').set(`kp${i.id}`, 'u32');
    const numbered = ([ c ]) => { if (this.keysHave(c)) this.line(`kb${i.id} = ${em.keysFrom(c)};`); };
    // in a loop around it the object before this one can have been an unknown one
    const known = write => o => { if (shape) this.line(`${shape} = 0;`); write(o); };
    // no array has a layout then
    if (!isTyped(cls)) return this.split(v, known(o => this.dispatch(o.av.o, o.code, ownKeys, (keys, c) => { numbered(c); this.give(i, { type: 'ArrayExpression', elements: keys.map(literal) }); })),
      v => this.assign(i, { av: OBJECT, rep: 'box', code: `(${ARRAY_B} | (u64)${this.keysOf(v, shape)})` }));
    const rep = em.rep(cls.elem), set = code => this.set(i, code);
    const list = keys => {
      const e = em.image.elements(keys, rep), p = em.image.alloc(cls.size);
      em.image.set(p, cls.cid); em.image.set(p + 4, keys.length); em.image.set(p + 8, keys.length);
      em.image.relocs.push([ p + 12, 0, em.image.seg, false, e ]);
      return `(IMG + ${p})`;
    };
    if (this.byPlace(i)) {
      (this.moreVars ??= new Map()).set(`fi${i.id}`, 'u32').set(`fn${i.id}`, 'u32');
      set(list([]));
      return this.split(v, o => this.line(`fn${i.id} = LEN(${o.code});`), () => this.line(`fn${i.id} = 0;`));
    }
    if (isBot(cls.elem.av)) return set(list([]));
    this.split(v, known(o => this.dispatch(o.av.o, o.code, c => c.kind === 'array' ? { text: 'a', v: null } : ownKeys(c), (keys, c) => {
      if (keys) { numbered(c); return set(list(keys)); }
      const n = this.temp('u32', `LEN(${o.code})`), k = 'x' + this.temps++;
      set(`arr_new(${cls.cid}, ${cls.size}, ${KIND[rep]}, ${n}, ${n} + 2)`);
      // the list can be old before its last texts are made
      this.line(`for (u32 ${k} = 0; ${k} < ${n}; ${k}++) { M(${em.struct(cls.elem)}, ELS(v${i.id}), 8 + ${k} * 8) = num_str(${k}); WBA(v${i.id}, ELS(v${i.id}), 8 + ${k} * 8); }`);
    })), v => {
      if (!(v.av.f & (S | O)) && !v.av.o.length && this.a.primitiveProto(v.av.f).every(p => this.a.keysOf(p)?.length === 0)) return set(list([]));
      set(this.keysOf(v, shape, cls));
    });
  };
  // the keys of arrays are their places, no list of texts is made for them
  B.byPlace = function (list) {
    const { f, o } = this.av(list.a[0]);
    return !(f & ~NIL) && o.length > 0 && o.every(x => x.kind === 'array' && isTyped(x)) && !this.inPieces() && (!this.slow || this.slow.byPlace(list));
  };
  // the variable with the place k is the text of
  B.keyPlace = function (k) {
    const list = this.c.ssa.ops.has('forinkeys') ? loopOf(k) : null;
    return list && this.byPlace(list) ? `fi${list.id}` : null;
  };
  B.indexText = function (at) {
    this.em.needs(INDEX_TEXT);
    return `index_text(${at})`;
  };
  // whether its keys are known, and which is which by number
  B.keysHave = function (cls) { return isTyped(cls) && cls.kind !== 'array' && this.a.keysOf(cls) !== null; };
  // the number of the first of them, the others follow
  E.keysFrom = function (cls) {
    const all = this.keyNumbers ??= new Map();
    if (!all.has(cls)) { all.set(cls, this.keyCount ??= 1); this.keyCount += this.a.keysOf(cls).length; }
    return all.get(cls);
  };
  // how many there are, null when that isn't the same for all
  B.keyCountOf = function (list) {
    const { f, o } = this.av(list.a[0]), n = !f && o.length && o.every(x => this.keysHave(x)) ? new Set(o.map(x => this.a.keysOf(x).length)) : [];
    return n.size === 1 ? [ ...n ][0] : null;
  };
  // for o[k] with k from for in over objects with known keys: the names k can be, where o can be one of these classes then, and the numbers that say so
  B.keysAt = function (k, of, classes) {
    const loop = loopOf(k);
    if (!loop || !this.moreVars?.has(`kp${loop.id}`)) return null;
    const from = this.av(loop.a[0]), same = !!of && origin(loop.a[0]) === origin(of), list = same ? classes : from.o, out = new Map();
    if (!same && from.f & ~NIL || !list.every(x => this.keysHave(x))) return null;
    for (const c of list) {
      const first = this.em.keysFrom(c);
      this.a.keysOf(c).forEach((name, n) => {
        const key = same ? `${c.id} ${name}` : name, e = out.get(key);
        if (e) e.numbers.push(first + n); else out.set(key, { name, classes: same ? [ c ] : classes, numbers: [ first + n ] });
      });
    }
    return { at: `kp${loop.id}`, list: [ ...out.values() ] };
  };
  B.eachKey = function ({ at, list }, write) {
    if (list.length === 1) return write(list[0]);
    this.line(`switch (${at}) {`);
    for (const e of list) {
      this.line(`${e.numbers.map(n => `case ${n}:`).join(' ')} {`);
      write(e);
      this.line('break; }');
    }
    this.line('default: __builtin_unreachable(); }');
  };
  // what loops over keys go on with somewhere else
  B.keyVars = function (live) {
    const out = new Set();
    for (const x of live) {
      const loop = x.op === 'forinkeys' ? x : loopOf(x);
      if (loop) for (const n of [ 'kb', 'kp', 'fs', 'fi', 'fh', 'fn' ]) out.add(n + loop.id);
    }
    return [ ...out ];
  };
  // the keys of something unknown, as a list of cls or an unknown one
  B.keysOf = function (v, shape = null, cls = null) {
    const list = this.temp('u64', `${this.em.keyList(cls)}(${this.em.conv(v, 'box')})`);
    if (shape) this.line(`${shape} = (u32)(${list} >> 32);`);
    return `(u32)${list}`;
  };
  // the same list each time for a shape, until the next collection or change of a prototype. above it what #forin_list tells.
  // lists with one kind of elements are the same wherever they're from
  E.keyList = function (cls) {
    const kind = cls ? this.rep(cls.elem) : 'any', u64 = name => ({ name, type: C.u64 });
    return this.helper(`#key_list_${kind}`, [ u64('#o') ], C.u64, b => {
      const make = this.helper(`#make_key_list_${kind}`, [ u64('#o'), u64('#memo') ], C.u64, b => {
        b.line(`u64 r = ${this.forInList()}(to);`);
        if (cls) {
          b.line(`const u32 from = (u32)r, n = *(u32*)(MEM + from), list = arr_new(${cls.cid}, ${cls.size}, ${KIND[kind]}, n, n + 2);`);
          b.line(`for (u32 k = 0; k < n; k++) M(${this.struct(cls.elem)}, ELS(list), 8 + k * 8) = arr_bits(from, k);`);
          b.line('r = r >> 32 << 32 | list;');
        }
        b.line(`if (r >> 32 > ${DICTIONARY}u) {`);
        b.line('u64* const memo = (u64*)(uintptr_t)tmemo;');
        b.line('const u64 word = porf_load_un_u64(MEM + (u32)to + 4) >> 8;');
        // that it inherits nothing to visit is only known for as long as somebody watches the prototypes
        b.line('const u32 own = (u32)(word >> 24), * const e = porf_unlisted[own >> 4 & 15u];');
        b.line(`if ((own == 0 && (word & 255) == ${TYPES.object}) || (e[0] == own && e[1] == (u32)${this.link.call('__Porffor_object_icEpoch', []).text} + 1)) { memo[0] = word; memo[1] = r; memo[2] = porf_gc_count; }`);
        b.line('}');
        b.line('return r;');
      });
      b.line('static u64 memo[512][4];');
      b.line(`if (UNLIKELY((to >> 43) != (NULL_B >> 43) || (u32)to == 0)) return ${make}(to, 0);`);
      // the shape, the prototype and its type
      b.line('const u64 word = porf_load_un_u64(MEM + (u32)to + 4) >> 8; u64* const e = memo[word >> 8 & 511u];');
      b.line(`return LIKELY(e[0] == word && e[2] == porf_gc_count) ? e[1] : ${make}(to, (u64)(uintptr_t)e);`);
    });
  };
  // the same variable or property, maybe written in between
  const alike = (x, y) => (x = origin(x)) === (y = origin(y)) || x.op === y.op && x.x === y.x && /^(getvar|getprop|env|this)$/.test(x.op) && x.a.every((v, n) => alike(v, y.a[n]));
  // the for in k is a key of
  const loopOf = k => {
    while ((k = k && origin(k))?.op === 'toprim') [ k ] = k.a;
    return k?.op === 'getelem' && k.a[0].op === 'forinkeys' ? k.a[0] : null;
  };
  // the keys of o that k is from, or with same = false of one like it
  B.loopList = function (o, k, same = true) {
    const list = loopOf(k);
    if (!o || !this.moreVars?.has(`fs${list?.id}`)) return null;
    return (same ? alike(list.a[0], o) : origin(list.a[0]) === origin(o) || this.av(o).f & O || this.av(o).o.some(x => x.kind === 'object' && !isTyped(x))) ? list : null;
  };
  // o[k] with k from for in over o: the property is where the key is
  B.loopKey = function (o, k, same = true) {
    const list = this.loopList(o, k, same);
    if (!list) return null;
    const fs = `fs${list.id}`, fi = `fi${list.id}`, b = this.temp('u64', this.em.conv(this.val(o), 'box'));
    const found = 'x' + this.temps++, v = 'x' + this.temps++;
    this.line(`int ${found} = 0; jsval ${v} = {0};`);
    // the visit found out whether the object it's about is still the same
    const self = origin(list.a[0]) === origin(o), plain = self ? '' : ` && (${b} >> 43) == (NULL_B >> 43)`;
    this.line(`if (LIKELY(${self ? `fh${list.id}` : fs + plain} && *(const u16*)(MEM + (u32)${b} + 6) == ${fs})) { ${v}.b = ((const jsbits*)(MEM + *(const u32*)(MEM + (u32)${b} + 12)))[${fi}]; ${found} = 1; }`);
    this.line(`else if (${fs} == ${DICTIONARY}u${plain}) { const u32 at = ${this.loopAt(list, b, this.val(k))}; if (at) { ${v}.b = porf_load_un_u64(MEM + at); ${found} = 1; } }`);
    return { test: found, get: () => ({ av: ANY, rep: 'jv', code: v }) };
  };
  // keys that only say which property is asked for: the text is read from the list when it isn't where the key is
  B.foldKeys = function () {
    if (!this.c.ssa.ops.has('forinkeys')) return;
    for (const k of this.c.ssa.instrs) {
      if (k.op !== 'getelem' || k.a[0].op !== 'forinkeys' || !this.used.has(k) || this.isConst(k) || this.checked(k)) continue;
      if (this.byPlace(k.a[0])) { this.foldPlace(k); continue; }
      if (this.slow && !this.slow.folded.has(k)) continue;
      const [ of ] = k.a[0].a, v = this.av(of), unknown = av => (av.f & O) !== 0 || av.o.some(x => x.kind === 'object' && !isTyped(x));
      if (this.av(k.a[0]).f || !this.av(k.a[0]).o.every(x => isTyped(x) && x.kind === 'array') || !unknown(v)) continue;
      // o[k] and whether o has k
      const asks = u => u.op === 'getelem' ? u.a[1] === k && u.a[0] !== k && (origin(u.a[0]) === origin(of) || unknown(this.av(u.a[0]))) && !this.appendOf(u) :
        u.op === 'callm' && /^(call|hasOwn|hasOwnProperty)$/.test(u.x.key) && u.a.at(-1) === k && u.a.indexOf(k) === u.a.length - 1;
      if (k.uses.every(u => !this.used.has(u) || u.op === 'forinhas' || asks(u))) this.folded.add(k);
    }
  };
  // the text of a place is made where something asks for it, when that is only once
  B.foldPlace = function (k) {
    if (!this.loops) this.findLoops();
    const all = new Set([ k ]);
    let texts = 0;
    for (const x of all) for (const u of x.uses) {
      if (!this.used.has(u) || u.op === 'refine' && u.a[0] !== x) continue;
      if (!/^(refine|toprim|tdz)$/.test(u.op)) { if (!this.asPlace(u, x)) texts += this.textOnce(u, x, k) ? 1 : 2; continue; }
      if (this.isConst(u) || this.checked(u) || u.op === 'tdz' && this.av(x).f & TDZ) return;
      all.add(u);
    }
    if (texts < 2) for (const x of all) this.folded.add(x);
  };
  // what looks into something made on the way takes the text as well
  B.textOnce = function (u, x, k) { return u.op !== 'phi' && u.op !== 'rt' && this.depths[u.b.id] <= this.depths[k.b.id] && !(/^callm?$/.test(u.op) && (u.op === 'callm' && u.a[0] === x || this.a.takesAll(this.v, u))); };
  // whether u does with the place of its operand x
  B.asPlace = function (u, x) {
    const at = n => u.a.every((y, m) => (y === x) === (m === n)), arrays = ({ f, o }) => !(f & ~NIL) && o.every(y => isTyped(y) && y.kind === 'array');
    switch (u.op) {
      case 'forinhas': return true;
      case 'getelem': case 'setelem': return at(1) && !this.c.appends?.has(u);
      case 'in': return at(0) && arrays(this.av(u.a[1]));
      case 'un': return u.x !== '!';
      case 'callm': return at(1) && /^(hasOwn|hasOwnProperty)$/.test(u.x.key) && arrays(this.av(u.a[0]));
      case 'call': {
        const { f, o } = this.av(u.a[0]), name = !f && o.length === 1 && o[0].native, by = u.a[3];
        return at(2) && !this.isGeneral(u) && (name === 'Number' || name === 'parseInt' && (!by || constOf(this.av(by))?.v === 10));
      }
      case 'bin': {
        const y = u.a[u.a[0] === x ? 1 : 0], { f, o } = this.av(y), k = constOf(this.av(y))?.v;
        if (f & (O | ARGS | BIG | SYM) || o.length) return false;
        if (u.x === '+') return k !== '' && !this.c.appends?.get(u)?.general;
        if (/^[!=]==?$/.test(u.x)) return y !== x && this.keyPlace(y) !== null || typeof k === 'string' || u.x.length === 2 && !(f & ~(NUM | NZ));
        return !/^[<>]/.test(u.x) || /^(<<|>>>?)$/.test(u.x) || !(f & S);
      }
    }
    return false;
  };
  // two places, or one with a text that is none or has one
  B.compareKeys = function (op, a, b) {
    if (op[0] !== '=' && op[0] !== '!') return null;
    if (!a.index) return this.compareKeys(op, b, a);
    const k = constOf(b.av)?.v, n = Number(k), at = b.index ?? (typeof k !== 'string' ? null : String(n) === k && n >= 0 && n < 2 ** 32 - 1 && n % 1 === 0 ? n + 'u' : '');
    if (at === '') return op[0] === '!' ? '1' : '0';
    if (at !== null) return `(${a.index} ${op[0]}= ${at})`;
    return op.length === 2 && !(b.av.f & ~(NUM | NZ)) && !b.av.o.length ? this.compare(op, this.num(a), b) : null;
  };
  B.keyText = function (k) {
    const at = this.keyPlace(k);
    if (at) return { av: this.av(k), rep: 'box', i: k, index: at, code: this.made.get(k) ?? this.indexText(at) };
    const list = this.val(k.a[0]), g = this.layout.group(list.av.o[0].elem), rep = this.layout.repOf(g);
    return { av: this.av(k), rep, i: k, code: `M(G${g.id}, ELS(${this.em.conv(list, 'ref')}), 8 + (i64)(${this.index(this.val(k.a[1]))}) * ${EACH[rep]})` };
  };
  B.loopAt = function (list, o, k) { return `(u32)${this.em.loopAt()}((u32)${o}, fi${list.id}, (u32)${this.em.conv(k, 'box')})`; };
  // where the value of an entry of a dictionary is, 0 when it isn't the one whose key was listed
  E.loopAt = function () {
    const u32 = name => ({ name, type: C.i32 });
    return this.helper('#loop_at', [ u32('#o'), u32('#i'), u32('#k') ], C.i32, b => {
      b.line('const u8* const p = MEM + (u32)to; const u32 i = (u32)ti, e = *(const u32*)(p + 12) + i * 20u;');
      b.line('if (*(const u16*)(p + 6) != 0 || i >= *(const u32*)p || *(const u32*)(MEM + e + 4) != (u32)tk) return 0;');
      // a number as the key isn't this text
      b.line('const u32 w = *(const u32*)(MEM + e + 16);');
      b.line(`return (w & 0x7f0001u) == ${TYPES.string << 16}u && (w >> 8 & 255u) != ${TYPES.__porffor_rope} ? (i32)(e + 8u) : 0;`);
    });
  };
  // every object of the class has all of them
  B.ownsLoopKey = function (o, k) {
    const loop = loopOf(k?.i), c = o?.av.o[0], only = v => !v.f && v.o.length === 1 && v.o[0] === c;
    if (!loop || !only(o.av) || !only(this.av(loop.a[0])) || !isTyped(c) || c.kind !== 'object') return false;
    const all = this.a.keysOf(c), own = this.a.keysOf(c, [], true);
    return all !== null && own?.length === all.length;
  };
  // the array, and above it what the loop can use to find the properties: the shape, << 16 when not each key is where its property is
  E.forInList = function () {
    return this.helper('#forin_list', [ { name: '#o', type: C.u64 } ], C.u64, b => {
      const o = { av: ANY, rep: 'box', code: 'to' }, i32 = code => ({ av: NUMBER, rep: 'i32', code });
      const call = (name, args) => { const t = b.builtin(name, args); return `(u32)${b.em.conv(t, 'f64')}`; };
      b.line('const u32 plain = (to >> 43) == (NULL_B >> 43) && (u32)to != 0, shape = plain ? *(u16*)(MEM + (u32)to + 6) : 0;');
      b.line('if (shape) {');
      b.line(`if (!${call('__Porffor_object_hasInheritedEnumerable', [ o ])}) {`);
      b.line(`if ((${call('__Porffor_object_shapeKind', [ i32('(int)shape') ])} & 1u) == 0) {`);
      b.line('const u32 n = *(u16*)(MEM + (u32)to);');
      b.line(`const u32 d = ${call('__Porffor_object_shapeDescriptors', [ i32('(int)shape') ])} + 8;`);
      b.line('const u32 r = porf_arr_new(0, n);');
      b.line('u32 m = 0, flags = 0;');
      b.line('for (u32 k = 0; k < n; k++) {');
      b.line('const u32 w = *(const u32*)(MEM + d + k * 12 + 8);');
      b.line('flags |= w;');
      b.line(`if ((w & 4) && (w >> 8 & 255) != ${TYPES.symbol}) ((u64*)(MEM + PORF_ARR_ENT(r)))[m++] = JV_PATTERN | (u64)(w >> 8 & 255) << 43 | *(const u32*)(MEM + d + k * 12 + 4);`);
      b.line('}');
      b.line('PORF_ARR_LEN(r) = (i32)m;');
      b.line('return (u64)(m == n && !(flags & 1) ? shape : shape << 16) << 32 | r;');
      b.line('} } }');
      b.line(`return (plain && !shape ? ${DICTIONARY}ull << 32 : 0) | (u32)${b.gen({ type: 'CallExpression', optional: false, callee: ident('__Porffor_object_forInKeys'), arguments: [ b.operand(o) ] }).code};`);
    });
  };
  B.forInHas = function (i) {
    const v = this.val(i.a[0]), k = this.val(i.a[1]), t = 'x' + this.temps++;
    this.line(`int ${t} = 1;`);
    const arrays = this.arrays(v.av), shape = `fs${i.list.id}`, holds = `fh${i.list.id}`, known = this.moreVars?.has(shape);
    this.split(v, o => {
      if (known) this.line(`${holds} = 0;`);
      if (arrays.length) this.dispatch(o.av.o, o.code, c => ({ text: c.kind, v: c.kind === 'array' }), array => { if (array) this.hasIndex({ ...o, av: { ...o.av, o: arrays } }, this.val(i.a[2]), r => this.line(`${t} = ${r.code};`)); });
    }, v => {
      if (!(v.av.f & O) && !v.av.o.length) return;
      const b = this.em.conv(v, 'box');
      if (known) this.line(`${holds} = LIKELY(${shape} && *(const u16*)(MEM + (u32)${b} + 6) == ${shape});`);
      const visits = `(int)${this.em.forInVisits()}(${b}, ${this.em.conv(k, 'box')}, ${known ? shape : 0})`;
      this.line(known ? `if (!${holds}) ${t} = ${shape} == ${DICTIONARY}u && ${this.loopAt(i.list, b, k)} ? 1 : ${visits};` : `if (ISOBJECT(${b})) ${t} = ${visits};`);
    });
    return { av: BOOLEAN, rep: 'b', code: t };
  };
  // whether for in visits a key that isn't where it was listed
  E.forInVisits = function () {
    const proxies = this.link.proxies();
    return this.helper('#forin_visits', [ { name: '#o', type: C.u64 }, { name: '#k', type: C.u64 }, { name: '#shape', type: C.i32 } ], C.i32, b => {
      const o = { av: OBJECT, rep: 'box', code: 'to' }, k = { av: ANY, rep: 'box', code: 'tk' };
      b.line('if ((u32)tshape >> 16 && *(const u16*)(MEM + (u32)to + 6) == (u32)tshape >> 16) return 1;');
      b.line(`if (!ISOBJECT(to)${proxies ? '' : ' || (to >> 43) == (PROXY_B >> 43)'}) return 1;`);
      if (proxies) b.line(`return ${this.link.call('__Porffor_object_visits', [ o, k ].map(x => b.arg(x))).text};`);
        else b.line(`return ${this.conv(b.gen({ type: 'BinaryExpression', operator: 'in', left: b.operand(k), right: b.operand(o) }, BOOLEAN), 'b')};`);
    });
  };

  B.copied = function (v) {
    if (!v.av.o.some(isTyped)) return v;
    return { av: ANY, rep: 'box', code: `${this.em.copier()}(${this.em.conv(v, 'box')})`, effect: true };
  };

  E.helper = function (name, params, ret, write) {
    let f = this.helpers.get(name);
    if (f) return `\x01F${f.index}\x01`;
    f = this.link.newFunc({ name, params, retType: ret });
    this.helpers.set(name, f);
    const b = this.scratch(f);
    write.call(this, b);
    b.end('');
    return `\x01F${f.index}\x01`;
  };
  E.scratch = function (f) {
    const b = new Body(this, { ssa: { instrs: [], blocks: [], ops: new Set(), none: new Set() }, mem: new Map(), sig: { params: [] }, nodes: [], fn: null }, { vals: [], reach: [], checks: null }, null);
    b.views = new Map();
    b.tries = 0;
    b.begin(f);
    return b;
  };
  const box2 = [ { name: '#o', type: C.u64 }, { name: '#k', type: C.u64 } ];
  const key = b => {
    const big = b.em.link.bigints();
    b.line(`if (UNLIKELY(JMAYOBJECT(porf_unpack(tk))${big ? ` || ISTAG(tk, ${TYPES.bigint})` : ''})) {`);
    b.line(`tk = ${b.em.conv(b.builtin(big ? '__ecma262_ToPropertyKey' : '__ecma262_ToPrimitive_String', [ { av: ANY, rep: 'box', code: 'tk' } ]), 'box')};`);
    b.line('}');
  };
  // functions about classes and names only known when all of the program is written
  E.lastly = function (name, params, ret, size, write) {
    let l = this.lasts.get(name);
    if (!l) this.lasts.set(name, l = { f: this.link.newFunc({ name, params, retType: ret }), size, write, written: -1 });
    return `\x01F${l.f.index}\x01`;
  };
  E.writeLasts = function () {
    for (let again = true; again;) {
      again = false;
      for (const l of this.lasts.values()) if (l.written !== l.size()) {
        l.written = l.size();
        const b = this.scratch(l.f);
        l.write.call(this, b);
        b.end('');
        again = true;
      }
    }
  };
  // a number for each name that can be asked for at runtime, 0 for others
  E.nameId = function (name) {
    if (!this.nameIds.has(name)) this.nameIds.set(name, this.nameIds.size + 1);
    return this.nameIds.get(name);
  };
  E.nameOf = function () {
    return this.lastly('#typed_name', [ { name: '#s', type: C.u64 } ], C.u32, () => this.nameIds.size, b => {
      const starts = new Map();
      for (const [ name, id ] of this.nameIds) {
        if (isSymbolName(name)) { b.line(`if (ts == ${this.str(name)}) return ${id};`); continue; }
        const at = name.length << 8 | name.charCodeAt(0) & 0xff, l = starts.get(at);
        if (l) l.push(name); else starts.set(at, [ name ]);
      }
      const is = x => /^[\x00-\xff]{1,8}$/.test(x) ? `str_is(ts, ${x.length}, 0x${[ ...x ].map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).reverse().join('')}ull)` : `str_eq_slow(ts, ${this.str(x)})`;
      b.line(`if (!ISTAG(ts, ${TYPES.symbol})) switch (SLEN(ts) ? SLEN(ts) << 8 | *SCHARS(ts) : 0) {`);
      for (const [ at, names ] of starts) b.line(`case ${at}: ${names.map(x => `if (${is(x)}) return ${this.nameIds.get(x)};`).join(' ')} break;`);
      b.line('}');
      b.line('return 0;');
    });
  };
  // answers for names only known at runtime stay until the next collection. 2 is added to those that can change
  const remembered = (b, find) => {
    b.line('static struct { u64 key; u32 cls, count, yes; } asked[256];');
    b.line('const u32 cls = CID((u32)to), at = ((u32)(tk ^ tk >> 32) ^ cls << 7) * 2654435769u >> 24;');
    b.line('if (LIKELY(asked[at].key == tk && asked[at].cls == cls && asked[at].count == porf_gc_count)) return asked[at].yes;');
    b.line(`const u32 r = ${find}(to, tk);`);
    b.line('if (r < 2 && (ISSTR(tk) || ISNUM(tk))) { (void)str_seal(tk); asked[at].key = tk; asked[at].cls = cls; asked[at].count = porf_gc_count; asked[at].yes = r; }');
    b.line('return r & 1;');
  };
  const text = b => `const u64 s = ISTAG(tk, ${TYPES.symbol}) ? tk : box_str(tk);`;
  // whether an object has such a property itself
  E.typedHas = function (av) {
    for (const c of av.o) this.asked.add(c);
    return this.helper('#typed_has', box2, C.i32, b => remembered(b, this.typedOwn()));
  };
  E.typedOwn = function () {
    return this.lastly('#typed_own', box2, C.u32, () => this.asked.size, b => {
      const { layout } = this, sets = new Map();
      key(b);
      b.line(`const u32 o = (u32)to; ${text(b)}`);
      b.line('u32 more = 0;');
      b.line('switch (CID(o)) {');
      for (const c of layout.types) if (this.asked.has(c)) {
        const names = c.kind === 'array' ? [ 'length' ] : [ ...c.fields.values() ].filter(f => f.exists && !isPrivate(f.name) && !isSymbolName(f.name)).map(f => f.name);
        const array = c.kind === 'array', bytes = array && layout.repOf(layout.group(c.elem)) === 'tb';
        const more = c.more ? layout.group(c.more).off : 0, k = `${array} ${bytes} ${more} ${JSON.stringify(names)}`, l = sets.get(k);
        if (l) l.classes.push(c.cid); else sets.set(k, { classes: [ c.cid ], names, more, array, bytes });
      }
      for (const { classes, names, more, array, bytes } of sets.values()) {
        b.line(`${classes.map(x => `case ${x}:`).join(' ')} {`);
        if (array) b.line(`const i64 at = d2idx(ISNUM(tk) ? UD(tk) : key_num(tk)); if (at >= 0 && (ISNUM(tk) || str_eq(num_str((double)at), s))) return 2 | (at < LEN(o) && ${bytes ? 'M(Any_u8, ELS(o), 8 + at) != 3' : `(!(ELKIND(ELS(o)) & GAPS) || ${this.typedGet({ o: layout.types.filter(c => c.kind === 'array' && this.asked.has(c)) })}(to, tk) != JV_UNDEFINED_BITS)`});`);
        if (names.length) b.line(`switch (${this.nameOf()}(s)) { ${names.map(x => `case ${this.nameId(x)}:`).join(' ')} return 1; }`);
        b.line(more ? `more = ${more}; break;` : 'return 0;');
        b.line('}');
      }
      b.line('}');
      if ([ ...sets.values() ].some(x => x.more)) {
        b.line('if (more) {');
        b.line('const u64 m = M(Raw8, o, more);');
        b.line('if (m != JV_UNDEFINED_BITS) {');
        b.line(`return 2 | ${this.conv(b.gen(callOf(ident('__Object_hasOwn'), [ b.operand({ av: OBJECT, rep: 'box', code: 'm' }), b.operand({ av: new AV(S | SYM), rep: 'box', code: 's' }) ]), BOOLEAN), 'b')};`);
        b.line('}');
        b.line('return 2;');
        b.line('}');
      }
      b.line('return 0;');
    });
  };
  // or one of its prototypes
  E.typedIn = function (av) {
    this.typedHas(av);
    for (const c of av.o) for (let p = c.proto; p && isTyped(p); p = p.proto) this.asked.add(p);
    return this.helper('#typed_in', box2, C.i32, b => remembered(b, this.typedAbove()));
  };
  E.typedAbove = function () {
    return this.lastly('#typed_above', box2, C.u32, () => this.asked.size, b => {
      const ways = new Map(), protos = new Map();
      key(b);
      b.line('u32 o = (u32)to, some = 0;');
      b.line('for (;;) {');
      b.line(`const u32 r = ${this.typedOwn()}(TYPED_B | o, tk);`);
      b.line('if (r & 1) return r;');
      b.line('some |= r;');
      b.line('switch (CID(o)) {');
      for (const c of this.layout.types) if (this.asked.has(c) && c.proto) {
        const p = c.proto, way = isTyped(p) ? `o = ${b.above(c, p, 'o')}; continue;` : `goto P${protos.get(p.single) ?? (protos.set(p.single, protos.size), protos.size - 1)};`, l = ways.get(way);
        if (l) l.push(c.cid); else ways.set(way, [ c.cid ]);
      }
      for (const [ way, l ] of ways) b.line(`${l.map(x => `case ${x}:`).join(' ')} ${way}`);
      b.line('}');
      b.line('return some;');
      b.line('}');
      for (const [ o, n ] of protos) {
        b.line(`P${n}: {`);
        b.line(`return 2 | ${this.conv(b.gen({ type: 'BinaryExpression', operator: 'in', left: b.operand({ av: new AV(S | SYM | NUM), rep: 'box', code: 'tk' }), right: this.a.clsOf(o).realm ? this.realmNode(o) : b.operand(b.staticV(o)) }, BOOLEAN), 'b')};`);
        b.line('}');
      }
    });
  };
  // what was found lately by class and name: a constant, or where the field is and how to box it
  E.typedGet = function (av) {
    for (const c of av.o) for (let p = c; p && isTyped(p) && !this.read.has(p); p = p.proto) this.read.add(p);
    if (!this.ways) {
      this.ways = new Map();
      this.extra.push({ text: 'typedef struct { u64 key, value; u32 cls, count, way, off; } typed_place;' });
    }
    const find = this.typedFind();
    return this.lastly('#typed_get', box2, C.u64, () => this.ways.size, b => {
      b.line('static typed_place places[512];');
      b.line('const u32 o = (u32)to, cls = CID(o);');
      b.line('typed_place* const e = &places[((u32)(tk ^ tk >> 32) ^ cls << 7) * 2654435769u >> 23];');
      b.line('if (LIKELY(e->key == tk && e->cls == cls && e->count == porf_gc_count)) switch (e->way) {');
      b.line('case 0: return e->value;');
      for (const [ text, n ] of this.ways) b.line(`case ${n}: return ${text.replace('@', 'e->off')};`);
      b.line('}');
      b.line(`return ${find}(to, tk, (u64)e);`);
    });
  };
  E.typedFind = function () {
    return this.lastly('#typed_find', [ ...box2, { name: '#e', type: C.u64 } ], C.u64, () => this.read.size, b => {
      const { a, layout, ways } = this;
      // a field of the object itself is at the same place in all of its class
      const place = v => {
        const at = /^(str_seal\()?M\(G(\d+), o, (\d+)\)(\)?)$/.exec(v.code);
        if (layout.isConst(v.av)) return `v = ${this.conv(v, 'box')}; goto known;`;
        if (!at) return `return ${this.conv(v, 'box')};`;
        const text = this.conv({ ...v, code: `${at[1] ?? ''}M(Any_${CTYPE[v.rep]}, o, @)${at[4]}` }, 'box');
        if (!ways.has(text)) ways.set(text, ways.size + 1);
        return `way = ${ways.get(text)}; off = ${at[3]}; v = ${this.conv(v, 'box')}; goto known;`;
      };
      const named = list => {
        if (!list.length) return [];
        const cases = list.map(([ name, v ]) => `case ${this.nameId(name)}: ${typeof v === 'string' ? `return ${v};` : place(v)}`);
        return [ `if (!known) { known = 1; name = ${this.nameOf()}(s); }`, `switch (name) { ${cases.join('\n')} }` ];
      };
      b.line('u32 way = 0, off = 0, alike = 1; u64 v;');
      key(b);
      b.line(`u32 o = (u32)to, name = 0, known = 0; ${text(b)}`);
      b.line('for (;;) switch (CID(o)) {');
      // classes that are read alike share a case
      const shared = new Map(), protos = new Map();
      const any = text => text.replace(/\bM\(G(\d+), /g, (_, n) => `M(Any_${layout.ctypeOf(layout.groups[+n])}, `);
      const add = (c, lines) => { const k = any(lines.join('\n')), l = shared.get(k); if (l) l.push(c.cid); else shared.set(k, [ c.cid ]); };
      const field = (c, f) => b.source(c, f.name, 'o').v;
      const up = c => {
        const p = c.proto;
        if (!p || isTyped(p) && !p.single && !c.up) return 'return JV_UNDEFINED_BITS;';
        if (isTyped(p)) return `o = ${b.above(c, p, 'o')}; continue;`;
        if (!protos.has(p.single)) protos.set(p.single, protos.size);
        return `goto P${protos.get(p.single)};`;
      };
      for (const c of layout.types) if (this.read.has(c) && (c.whole || c.more || c.kind === 'array')) {
        const lines = [], list = [], line = s => { if (c.more) b.line(s); else lines.push(s); };
        if (c.more) b.line(`case ${c.cid}: {`);
        if (c.kind === 'array') {
          const g = layout.group(c.elem), rep = layout.repOf(g);
          line(`const i64 at = d2idx(ISNUM(tk) ? UD(tk) : key_num(tk));`);
          line(`if (at >= 0 && (ISNUM(tk) || str_eq(num_str((double)at), s))) return at < LEN(o) ? ${isBot(c.elem.av) ? 'JV_UNDEFINED_BITS' : this.conv(fromList(c.elem.av, rep, `M(G${g.id}, ELS(o), 8 + at * ${EACH[rep]})`), 'box')} : JV_UNDEFINED_BITS;`);
          list.push([ 'length', 'BD((double)LEN(o))' ]);
        } else for (const f of c.fields.values()) if (f.exists && !f.accessor) {
          const v = field(c, f);
          if (!v.effect) list.push([ f.name, v ]);
        }
        if (c.kind === 'func') for (const [ name, code ] of [ [ 'name', this.str(c.fn.jsName) ], [ 'length', this.literal(constAV(c.fn.length ?? 0), 'box') ] ]) if (!list.some(x => x[0] === name)) list.push([ name, code ]);
        named(list).forEach(line);
        if (c.more) {
          const g = layout.group(c.more);
          b.line(`const u64 m = M(G${g.id}, o, ${g.off});`);
          b.line('if (m != JV_UNDEFINED_BITS) {');
          const m = { av: OBJECT, rep: 'box', code: 'm' }, k = { av: new AV(S | SYM), rep: 'box', code: 's' };
          const has = b.gen(callOf(ident('__Object_hasOwn'), [ b.operand(m), b.operand(k) ]), BOOLEAN);
          b.line(`if (${this.conv(has, 'b')}) return ${this.conv(b.gen(memberAt(b.operand(m), b.operand(k))), 'box')};`);
          b.line('}');
          b.line('alike = 0;');
          b.line(up(c));
          b.line('}');
        } else add(c, [ ...lines, up(c) ]);
      }
      for (const c of layout.types) if (this.read.has(c) && !(c.whole || c.more || c.kind === 'array') && c.kind === 'object' && c.single) {
        const list = [];
        for (const f of c.fields.values()) if (f.exists && !f.accessor && (f.stored || layout.isConst(a.lookup(c, f.name)))) list.push([ f.name, field(c, f) ]);
        add(c, [ ...named(list), up(c) ]);
      }
      for (const [ text, cids ] of shared) { b.line(cids.map(x => `case ${x}:`).join(' ') + ' {'); b.line(text); b.line('}'); }
      b.line('default: return JV_UNDEFINED_BITS; }');
      b.line('return JV_UNDEFINED_BITS;');
      // texts that can still grow would change under their address
      b.line('known: if (alike && (!way || o == (u32)to) && (tk == s || ISNUM(tk))) { (void)str_seal(tk); *(typed_place*)te = (typed_place){ tk, v, CID((u32)to), porf_gc_count, way, off }; }');
      b.line('return v;');
      for (const [ o, n ] of protos) {
        b.line(`P${n}: {`);
        const k = { av: new AV(S | SYM), rep: 'box', code: 's' }, p = () => a.clsOf(o).realm ? this.realmNode(o) : b.operand(b.staticV(o));
        b.line(`if (!known) name = ${this.nameOf()}(s);`);
        b.line(`if (name == ${this.nameId('__proto__')}) return ${this.conv(b.gen(p()), 'box')};`);
        if (o.native === 'RegExp') this.link.wantAll('RegExp');
        if (o.native === 'RegExp') b.line(`return ${this.conv(b.builtin('__Porffor_object_getWithReceiver', [ b.gen(p()), k, { av: OBJECT, rep: 'box', code: 'to' } ]), 'box')};`);
          else b.line(`return ${this.conv(b.gen(memberAt(p(), b.operand(k))), 'box')};`);
        b.line('}');
      }
    });
  };
  E.typedSet = function (strict) {
    strict = strict && this.layout.types.some(c => c.more && c.kind === 'func');
    return this.helper(strict ? '#typed_set_strict' : '#typed_set', [ ...box2, { name: '#v', type: C.u64 } ], C.none, b => {
      const { layout } = this;
      key(b);
      b.line(`const u32 o = (u32)to; const u64 s = ISTAG(tk, ${TYPES.symbol}) ? tk : box_str(tk);`);
      b.line('switch (CID(o)) {');
      for (const c of layout.types) if (c.more) {
        b.line(`case ${c.cid}: {`);
        const v = av => ({ av, rep: 'box', code: 'tv' });
        if (c.kind === 'array') {
          b.line('const i64 at = d2idx(ISNUM(tk) ? UD(tk) : key_num(tk));');
          b.line(`if (at >= 0 && (ISNUM(tk) || str_eq(num_str((double)at), s))) {`);
          if (!isBot(c.elem.av)) b.putelem('o', [ c ], 'at', v(c.elem.av));
          b.line('return; }');
          b.line(`if (str_eq(s, ${this.str('length')})) { arr_setlen(o, ${KIND[layout.repOf(layout.group(c.elem))]}, box_num(tv)); return; }`);
        } else for (const f of c.fields.values()) if (f.exists && f.stored) {
          if (f.name === 'prototype' && hasPrototype(c)) continue;
          b.line(`if (str_eq(s, ${this.str(f.name)})) {`);
          b.store(f, 'o', layout.group(f).off, v(f.av));
          b.line('return; }');
        }
        if (c.kind === 'func') for (const name of [ 'name', 'length', 'prototype' ]) if (name === 'prototype' ? hasPrototype(c) : !c.fields.get(name)?.exists) {
          // prototypes that could be replaced are taken not to be
          b.line(`if (str_eq(s, ${this.str(name)})) ${strict || name === 'prototype' && !c.fn.cls ? b.throwText('TypeError', `Cannot assign to read only property '${name}' of function '${b.inWords(c)}'`) : 'return;'}`);
        }
        const g = layout.group(c.more);
        b.line(`if (M(G${g.id}, o, ${g.off}) == JV_UNDEFINED_BITS) {`);
        const made = b.gen({ type: 'ObjectExpression', properties: [] });
        b.line(`M(G${g.id}, o, ${g.off}) = ${made.code}; WB(o, ${g.off});`);
        b.line('}');
        b.line(`{ const u64 m = M(G${g.id}, o, ${g.off});`);
        b.genVoid({ type: 'AssignmentExpression', operator: '=', left: memberAt(b.operand({ av: OBJECT, rep: 'box', code: 'm' }), b.operand({ av: new AV(S | SYM), rep: 'box', code: 's' })), right: b.operand({ av: ANY, rep: 'box', code: 'tv' }) });
        b.line('} return; }');
      }
      b.line('}');
    });
  };
  E.typedStr = function () {
    return this.helper('#typed_str', [ { name: '#o', type: C.u64 } ], C.u64, b => {
      const { layout } = this;
      b.line('if (!ISTYPED(to)) {');
      b.line(`if (!ISOBJECT(to)) return ${this.anyStr()}(to);`);
      b.line(`return ${this.conv(b.builtin('__ecma262_ToString', [ { av: OBJECT, rep: 'box', code: 'to' } ], STRING), 'box')};`);
      b.line('}');
      b.line('const u32 o = (u32)to; u64 r = EMPTY_B;');
      b.line('switch (CID(o)) {');
      for (const c of layout.types) {
        if (!c.strung) continue;
        b.line(`case ${c.cid}: {`);
        b.toPrimitive(null, { av: objOf(c, c.single), rep: 'ref', code: 'o' }, 'string', v => b.line(`r = ${b.str(v)};`));
        b.line('break; }');
      }
      b.line('}');
      b.line('return r;');
    });
  };
  E.unlisted = function (text) {
    if (this.unlistedFunc) return this.unlistedFunc;
    const f = this.unlistedFunc = this.link.newFunc({ name: '#unlisted', jsName: '', jsLength: 0, params: [ { name: '#newtarget', type: C.jsval }, { name: '#this', type: C.jsval } ], retType: C.jsval, constr: true, strict: true });
    this.link.useFunction(f);
    const b = this.scratch(f);
    b.line(b.throwText('TypeError', text));
    b.line('return JV_UNDEFINED;');
    b.end('');
    return f;
  };
  E.stand = function (fn) {
    let f = (this.stands ??= new Map()).get(fn);
    if (f) return f;
    this.stands.set(fn, f = this.link.newFunc({ name: `${fn.name || 'anonymous'}_stand`, jsName: fn.jsName, jsLength: 0, params: [ { name: '#newtarget', type: C.jsval }, { name: '#this', type: C.jsval } ], retType: C.jsval, constr: true, strict: true, onlyConstr: !!fn.cls, standsFor: fn }));
    this.link.useFunction(f);
    const b = this.scratch(f);
    b.line('return JV_UNDEFINED;');
    b.end('');
    return f;
  };
  // gives what stands in for the target of a proxy the same names, or as many elements
  E.typedKeys = function () {
    return this.helper('#typed_keys', [ { name: '#o', type: C.u64 }, { name: '#r', type: C.u64 } ], C.none, b => {
      b.line('const u32 o = (u32)to;');
      b.line('switch (CID(o)) {');
      const r = { av: OBJECT, rep: 'box', code: 'tr' }, none = this.constV(undefined);
      for (const c of this.a.targets) if (isTyped(c)) {
        b.line(`case ${c.cid}: {`);
        if (c.kind === 'array') {
          b.line('for (u32 i = 0; i < LEN(o); i++) {');
          b.genVoid(callOf(member(b.operand(r), 'push'), [ b.operand(none) ]));
          b.line('}');
        } else for (const f of c.fields.values()) if (f.exists && !isPrivate(f.name)) {
          const n = c.marks?.names.indexOf(f) ?? -1, g = c.marks && this.layout.group(c.marks);
          if (n >= 0) b.line(`if (M(G${g.id}, o, ${g.off}) & ${1 << n}) {`);
          b.define1(r, f.name, none);
          if (n >= 0) b.line('}');
        }
        b.line('break; }');
      }
      b.line('}');
      b.line('return;');
    });
  };
  // for printing, which shows three levels and what is below only by kind. a list of arguments is one more
  E.copier = function () {
    return this.helper('#typed_copy', [ { name: '#o', type: C.u64 } ], C.u64, b => {
      const { layout } = this;
      const self = `\x01F${this.helpers.get('#typed_copy').index}\x01`;
      this.extra.push({ text: 'static u64 copy_from[5], copy_to[5]; static u32 copy_depth;' });
      b.line('if (!ISTYPED(to)) return to;');
      b.line('for (u32 i = 0; i < copy_depth; i++) if (copy_from[i] == to) return copy_to[i];');
      b.line('if (copy_depth == 5) return JV_UNDEFINED_BITS;');
      b.line('const u32 o = (u32)to; u64 r = JV_UNDEFINED_BITS; copy_from[copy_depth] = to;');
      b.line('switch (CID(o)) {');
      const r = { av: OBJECT, rep: 'box', code: 'r' };
      for (const c of layout.types) if (c.printed) {
        b.line(`case ${c.cid}: {`);
        const shown = f => f.exists && f.e && f.stored && !isPrivate(f.name), stand = c.kind === 'func' && this.stand(c.fn);
        // the one that stands for all made by the same code has neither properties nor a parent
        const name = stand && c.fields.get('name'), parent = stand && c.fn.cls && (c.protoSlot || c.proto && !c.proto.realm);
        if (stand && !parent && !name?.exists && ![ ...c.fields.values() ].some(shown)) { b.line(`return ${FUNC_B} | \x01R${stand.index}\x01; }`); continue; }
        const made = stand ? { code: `${FUNC_B} | porf_fn_new(\x01I${stand.index}\x01, 0)` } : b.gen(c.kind === 'array' ? { type: 'ArrayExpression', elements: [] } : c.kind === 'regexp' ? { type: 'NewExpression', callee: ident('RegExp'), arguments: [ literal(c.source), literal(c.flags) ] } : { type: 'ObjectExpression', properties: [] });
        if (c.kind === 'regexp') { b.line(`return ${made.code}; }`); continue; }
        b.line(`r = copy_to[copy_depth++] = ${made.code};`);
        if (name?.exists && !shown(name)) b.builtinVoid('__Porffor_object_define', [ r, this.constV('name'), b.source(c, 'name', 'o').v, this.constV(0b0010) ]);
        if (parent) {
          const up = b.parent(c, 'o').v;
          b.line(`{ u64 up = ${this.conv(up, 'box')};`);
          for (const p of up.av.o) if (isTyped(p)) b.line(`if (ISTYPED(up) && CID((u32)up) == ${p.cid}) up = ${FUNC_B} | \x01R${this.stand(p.fn).index}\x01;`);
          b.builtinVoid('__Porffor_object_setPrototype', [ r, { av: ANY, rep: 'box', code: 'up' } ]);
          b.line('}');
        }
        if (c.kind === 'object' && !c.proto && !c.protoSlot) b.builtinVoid('__Porffor_object_setPrototype', [ r, this.constV(null) ]);
        let maker = c.kind === 'object' && c.ctor ? c.proto?.fields.get('constructor')?.av.o[0] : null;
        if (c.heir) for (let p = c.proto; p && !maker; p = p.proto) maker = p.fields.get('constructor')?.av.o.find(x => x.fields.get('prototype')?.av.o.includes(p));
        const from = !stand && (c.ctor || c.heir) && c.proto && !c.proto.realm && !c.late && (c.up || c.proto.single) ? b.parent(c, 'o').v : null;
        const renamed = from && c.ctor && isTyped(c.proto) && maker?.fn && isTyped(maker) && maker.fields.get('name')?.exists;
        if (from && !isTyped(c.proto)) b.builtinVoid('__Porffor_object_setPrototype', [ r, from ]);
        else if (maker?.fn?.name || renamed) {
          const { index } = this.stand(maker.fn), f = { av: ANY, rep: 'box', code: `(${FUNC_B} | \x01R${index}\x01)` };
          if (renamed) {
            b.line(`{ const u64 f = ${FUNC_B} | porf_fn_new(\x01I${index}\x01, 0);`);
            f.code = 'f';
            b.builtinVoid('__Porffor_object_define', [ f, this.constV('name'), b.source(maker, 'name', this.conv(b.source(c.proto, 'constructor', this.conv(from, 'ref')).v, 'ref')).v, this.constV(0b0010) ]);
          }
          b.builtinVoid('__Porffor_object_setPrototype', [ r, b.gen(member(b.operand(f), 'prototype')) ]);
          if (renamed) b.line('}');
        }
        if (c.kind === 'array') {
          const g = layout.group(c.elem), rep = layout.repOf(g);
          b.line('for (u32 i = 0; i < LEN(o); i++) {');
          b.line(`const u64 x = ${isBot(c.elem.av) ? 'JV_UNDEFINED_BITS' : `${self}(${this.conv(fromList(c.elem.av, rep, `M(G${g.id}, ELS(o), 8 + i * ${EACH[rep]})`), 'box')})`};`);
          b.genVoid(callOf(member(b.operand({ av: OBJECT, rep: 'box', code: 'r' }), 'push'), [ b.operand({ av: ANY, rep: 'box', code: 'x' }) ]));
          b.line('}');
          if (c.match) for (const [ key, v ] of [ [ 'index', b.source(c, 'index', 'o').v ], [ 'input', b.source(c, 'input', 'o').v ], [ 'groups', { av: ANY, rep: 'box', code: `${self}(${this.conv(b.source(c, 'groups', 'o').v, 'box')})` } ] ])
            b.genVoid({ type: 'AssignmentExpression', operator: '=', left: member(b.operand(r), key), right: b.operand(v) });
        } else for (const f of c.ranked ? c.fields.values() : new Set([ ...[ ...c.insts ].sort((x, y) => y.props.size - x.props.size).flatMap(x => [ ...x.props.keys() ].map(k => c.fields.get(k)).filter(Boolean)), ...c.fields.values() ])) if (shown(f)) {
          b.line('{');
          b.line(`u64 x = ${this.conv(b.source(c, f.name, 'o').v, 'box')};`);
          if (f.absent) b.line('if (x != JV_UNDEFINED_BITS) {'); // may never have been set
          b.line(`x = ${self}(x);`);
          const v = { av: ANY, rep: 'box', code: 'x' };
          if (stand) b.builtinVoid('__Porffor_object_define', [ r, this.constV(f.name), v, this.constV(0b1110) ]);
            else b.genVoid({ type: 'AssignmentExpression', operator: '=', left: member(b.operand(r), f.name), right: b.operand(v) });
          b.line(f.absent ? '} }' : '}');
        }
        b.line('copy_depth--; return r; }');
      }
      b.line('}');
      b.line('return JV_UNDEFINED_BITS;');
    });
  };

  // made first, then linked. true when there was something to do
  E.symbolNodes = function () {
    if (this.main) return;
    const own = new Map([ ...this.a.realm.globals.get('Symbol').props ].filter(x => typeof x[1].v === 'symbol').map(([ k, p ]) => [ p.v, k ]));
    symbolNode = s => own.has(s) ? { type: 'MemberExpression', object: ident('Symbol'), property: ident(own.get(s)), computed: false, optional: false } : ({ type: 'Value', v: { av: constAV(s), rep: 'box', code: this.static(s) } });
  };
  E.startup = function () {
    if (this.main && !this.start && !this.statics.size && !this.moments.length && !this.a.it.touched.size) return false;
    const st = this.start ??= { make: null, fill: null, done: new Map(), touched: false };
    const open = name => {
      const f = this.link.newFunc({ name, params: [], retType: C.none, internal: !!this.main, once: true });
      this.link.useFunction(f, false);
      return this.scratch(f);
    };
    let any = false;
    if (!st.touched) {
      st.touched = true;
      for (const [ o, keys ] of this.a.it.touched) for (const k of keys) {
        const p = o.props.get(k);
        if (!p || p.at || typeof k !== 'string') continue;
        any = true;
        (st.fill ??= open('#statics_fill')).given(o, k);
      }
    }
    for (const [ at, v, rep ] of this.moments.splice(0)) {
      any = true;
      st.link ??= open('#statics_link');
      st.link.line(rep === 'i64' ? `M(Any_i64, IMG + ${at}, 0) = (i64)${this.moment(v)};` : `M(Any_double, IMG + ${at}, 0) = ${this.moment(v)};`);
    }
    const alike = new Map(); // plain objects by their keys
    for (const [ o, slots ] of this.statics) {
      const n = st.done.get(o) ?? 0;
      if (n === slots.length) continue;
      any = true;
      st.make ??= open('#statics_make');
      st.fill ??= open('#statics_fill');
      st.link ??= open('#statics_link');
      const first = slots[0];
      if (!(o instanceof HObj)) {
        const { realm } = this.a, own = realm.globals.get('Symbol').props, name = [ ...own.keys() ].find(k => own.get(k).v === o), shared = [ ...this.a.it.symbols ].find(x => x[1] === o);
        if (n === 0) st.make.line(`${first} = ${st.make.gen(name ? member(ident('Symbol'), name) : shared ? callOf(member(ident('Symbol'), 'for'), [ literal(shared[0]) ]) : callOf(ident('Symbol'), o.description === undefined ? [] : [ literal(o.description) ])).code};`);
        for (const s of slots.slice(Math.max(n, 1))) st.link.line(`${s} = ${first};`);
        st.done.set(o, slots.length);
        continue;
      }
      if (this.a.clsOf(o).realm) { // the language's own
        for (const s of slots.slice(n)) st.link.line(`${s} = ${this.conv(st.link.staticV(o), 'box')};`);
        st.done.set(o, slots.length);
        continue;
      }
      if (n === 0) {
        const keys = this.plainStatic(o), under = o.list?.buffer;
        if (under instanceof HObj && !st.done.get(under)) {
          this.static(under);
          this.makeStatic(under, this.statics.get(under)[0], st.make, st.fill);
          st.done.set(under, 1);
        }
        if (keys === null) this.makeStatic(o, first, st.make, st.fill);
        else {
          const l = alike.get(keys);
          if (l) l.push([ o, first ]); else alike.set(keys, [ [ o, first ] ]);
        }
      }
      for (const s of slots.slice(Math.max(n, 1))) st.link.line(`${s} = ${first};`);
      st.done.set(o, slots.length);
    }
    for (const list of alike.values()) {
      if (list.length > 8) this[list[0][0].kind === 'array' ? 'makeStaticArrays' : 'makeStatics'](list, st.make, st.fill);
        else for (const [ o, at ] of list) this.makeStatic(o, at, st.make, st.fill);
    }
    if (this.startsAt !== undefined && !st.timed) {
      any = st.timed = true;
      st.make ??= open('#statics_make');
      st.make.line(`M(Any_double, IMG + ${this.startsAt}, 0) = ${this.conv(st.make.gen({ type: 'CallExpression', callee: member(ident('Date'), 'now'), arguments: [], optional: false }), 'f64')};`);
    }
    return any;
  };
  B.given = function (o, k) {
    const p = o.props.get(k);
    // not followed, so it has no layout
    const unread = x => x instanceof HObj && isTyped(this.a.clsOf(x)) && this.a.clsOf(x).cid === undefined;
    this.line('{');
    this.define(this.em.realmNode(o), k, [ p.v, p.get, p.set ].some(unread) ? { ...p, v: undefined, get: null, set: null } : p, o);
    this.line('}');
  };
  B.define = function (obj, k, p, o) {
    const key = keyNode(k);
    if ((p.get || p.set) && p.fixed)
      return this.genVoid(callOf(ident('__Porffor_object_defineAccessor'), [ obj, key, this.operand(this.staticV(p.get)), this.operand(this.staticV(p.set)), { type: 'Literal', value: p.e ? 0b0101 : 0b0001 } ]));
    if (p.get || p.set) {
      for (const x of [ 'get', 'set' ]) if (p[x]) this.genVoid(callOf(ident(`__Porffor_object_${p.e ? 'expr' : 'class'}_${x}`), [ obj, key, this.operand(this.staticV(p[x])) ]));
      return;
    }
    if (p.ro || p.fixed || this.em.guarded(o, k) || o.kind === 'function' && (k === 'name' || k === 'length')) return this.genVoid(callOf(ident('__Porffor_object_define'), [ obj, key, this.operand(this.staticV(p.v)), { type: 'Literal', value: (p.ro ? 0 : 0b1000) | (p.e ? 0b0100 : 0) | (p.fixed ? 0 : 0b0010) } ]));
    if (p.e && k === '__proto__') return this.genVoid(callOf(ident('__Porffor_object_expr_init'), [ obj, key, this.operand(this.staticV(p.v)) ]));
    if (p.e) return this.genVoid({ type: 'AssignmentExpression', operator: '=', left: member(obj, k), right: this.operand(this.staticV(p.v)) });
    this.genVoid(callOf(ident('__Porffor_object_class_method'), [ obj, key, this.operand(this.staticV(p.v)) ]));
  };
  E.moment = function (v) { return `(M(Any_double, IMG + ${this.startsAt ??= this.image.alloc(8)}, 0) * ${v.k} + ${v.c})`; };
  B.staticV = function (v) {
    if (v instanceof Moment) return { av: this.a.avOf(v), rep: 'f64', code: this.em.moment(v) };
    if (Object.is(v, -0) || typeof v === 'number' && !Number.isFinite(v)) return { av: constAV(v), rep: 'f64', code: cnum(v) };
    const av = this.a.avOf(v === HOLE ? undefined : v), rep = valueRep(av);
    return { av, rep, code: this.em.literal(av, rep) };
  };
  // a setter or read-only property in what it inherits from
  E.guarded = function (o, k) {
    for (let q = o.proto; q; q = q.proto) { const p = q.props.get(k); if (p) return !!(p.get || p.set || p.ro); }
    return false;
  };
  E.plainStatic = function (o) {
    const { realm } = this.a, { closed } = o;
    if (o.kind === 'array') return o.props.size || o.proto !== realm.ArrayPrototype || o.elems.includes(HOLE) ? null : closed + ' array';
    if (o.kind !== 'object' || !o.props.size || o.props.size > 32) return null;
    for (const [ k, p ] of o.props) if (p.get || p.set || !p.e || !(closed === 'freeze' ? p.ro && p.fixed : !p.ro && !p.fixed) || k === '__proto__' || this.guarded(o, k)) return null;
    return `${closed} ${o.proto === realm.ObjectPrototype ? '' : o.proto?.id ?? null} ${JSON.stringify([ ...o.props.keys() ])}`;
  };
  B.close = function ({ closed }, o) { if (closed) this.builtinVoid('__Object_' + closed, [ o ]); };
  E.makeStaticArrays = function (list, make, fill) {
    const { image } = this, table = image.alloc(list.length * 16);
    list.forEach(([ o, at ], n) => {
      const len = o.elems.length, e = image.alloc(len * 8), row = table + n * 16;
      image.set(row, slotOf(at)); image.set(row + 4, len); image.set(row + 8, e);
      o.elems.forEach((v, k) => image.put(e + k * 8, v, 'box'));
    });
    const loop = `for (u32 k = 0; k < ${list.length}; k++) {`, row = `IMG + ${table} + k * 16`, slot = `M(Raw8, IMG + M(Raw, ${row}, 0), 0)`;
    make.line(loop);
    make.line(`${slot} = ${make.gen({ type: 'ArrayExpression', elements: [] }).code};`);
    make.line('}');
    fill.line(`${loop} const u32 n = M(Raw, ${row}, 4), e = M(Raw, ${row}, 8);\nfor (u32 i = 0; i < n; i++) (void)porf_arr_push((u32)${slot}, porf_unpack(M(Raw8, IMG + e + i * 8, 0)));`);
    fill.close(list[0][0], { av: objOf(this.a.clsOf(list[0][0]), null), rep: 'box', code: slot });
    fill.line('}');
  };
  // made from a table: where each is kept, then its values
  E.makeStatics = function (list, make, fill) {
    const { image } = this, keys = [ ...list[0][0].props.keys() ], size = 8 + keys.length * 8, table = image.alloc(list.length * size);
    list.forEach(([ o, at ], n) => {
      image.set(table + n * size, slotOf(at));
      keys.forEach((k, j) => image.put(table + n * size + 8 + j * 8, o.props.get(k).v, 'box'));
    });
    const loop = `for (u32 k = 0; k < ${list.length}; k++) {`, row = `IMG + ${table} + k * ${size}`, slot = `M(Raw8, IMG + M(Raw, ${row}, 0), 0)`;
    make.line(loop);
    make.line(`${slot} = ${make.gen({ type: 'ObjectExpression', properties: [] }).code};`);
    make.line('}');
    fill.line(loop);
    const self = { av: objOf(this.a.clsOf(list[0][0]), null), rep: 'box', code: slot }, { proto } = list[0][0];
    if (proto !== this.a.realm.ObjectPrototype) fill.builtinVoid('__Porffor_object_setPrototype', [ self, proto ? fill.staticV(proto) : this.constV(null) ]);
    keys.forEach((k, j) => {
      fill.line('{');
      fill.genVoid({ type: 'AssignmentExpression', operator: '=', left: member(fill.operand(self), k), right: fill.operand({ av: ANY, rep: 'box', code: `M(Raw8, ${row}, ${8 + j * 8})` }) });
      fill.line('}');
    });
    fill.close(list[0][0], self);
    fill.line('}');
  };
  E.makeStatic = function (o, at, make, fill) {
    const c = this.a.clsOf(o), self = { av: objOf(c, null), rep: 'box', code: at };
    make.line('{');
    fill.line('{');
    switch (o.kind) {
      case 'function': {
        const f = this.genericOf(c), e = c.env;
        if (!this.recorded(f, o)) {
          make.line(`${at} = ${FUNC_B} | porf_fn_new(\x01I${f.index}\x01, ${e && this.layout.dynamic(e) ? `IMG + ${this.image.env(e)}` : 0});`);
          break;
        }
        make.line(`${at} = ${FUNC_B} | \x01R${f.index}\x01;`);
        if (e && this.layout.dynamic(e)) make.line(`*(u32*)(MEM + \x01R${f.index}\x01 + 4) = IMG + ${this.image.env(e)};`);
        break;
      }
      case 'array': make.line(`${at} = ${make.gen({ type: 'ArrayExpression', elements: [] }).code};`); break;
      case 'regexp': make.line(`${at} = ${make.gen({ type: 'NewExpression', callee: ident('RegExp'), arguments: [ literal(o.source), literal(o.flags) ] }).code};`); break;
      case 'object': make.line(`${at} = ${make.gen({ type: 'ObjectExpression', properties: [] }).code};`); break;
      case 'host': {
        const { list } = o, args = !list ? [] : ArrayBuffer.isView(list) ? [ literal(list.length) ] : o.type === 'ArrayBuffer' ? [ literal(list.byteLength) ] : o.type === 'DataView' ? [ make.operand({ av: objOf(this.a.clsOf(list.buffer), null), rep: 'box', code: this.static(list.buffer) }) ] : [];
        make.line(`${at} = ${this.conv(make.gen(o.type === 'Promise' ? callOf(member(ident('Promise'), 'resolve'), [ make.operand(make.staticV(list.value)) ]) : { type: 'NewExpression', callee: ident(o.type), arguments: args }), 'box')};`);
        if (ArrayBuffer.isView(list)) make.copyBytes(at, list);
        break;
      }
      default: make.line(`${at} = ${make.gen({ type: 'NewExpression', callee: ident(o.errorName ?? 'Error'), arguments: [] }).code};`);
    }
    const proto = o.proto, usual = this.a.realm[{ function: 'Function', array: 'Array', regexp: 'RegExp' }[o.kind] ? { function: kindOf(o.fn ?? o) + 'Prototype', array: 'ArrayPrototype', regexp: 'RegExpPrototype' }[o.kind] : 'ObjectPrototype'];
    if (proto !== (o.kind === 'host' ? this.a.realm[o.type + 'Prototype'] : usual)) fill.builtinVoid('__Porffor_object_setPrototype', [ self, proto ? fill.staticV(proto) : this.constV(null) ]);
    if (o.kind === 'host' && o.data.size) {
      const n = o.data.size, e = this.image.alloc(n * 16), map = o.type.endsWith('Map');
      [ ...o.data ].forEach((x, i) => x.forEach((v, k) => this.image.put(e + i * 16 + k * 8, v, 'box')));
      fill.line(`for (u32 i = 0; i < ${n}; i++) {`);
      // the program's own set or add may be there already
      fill.builtinVoid(`__${o.type}_prototype_${map ? 'set' : 'add'}`, [ self, ...(map ? [ 0, 8 ] : [ 0 ]).map(at => ({ av: ANY, rep: 'box', code: `M(Raw8, IMG + ${e} + i * 16, ${at})` })) ]);
      fill.line('}');
    }
    if (o.kind === 'array' && o.elems.length) {
      const n = o.elems.length, e = this.image.alloc(n * 8);
      o.elems.forEach((v, k) => this.image.put(e + k * 8, v, 'box'));
      fill.line(`for (u32 i = 0; i < ${n}; i++) (void)porf_arr_push((u32)${at}, porf_unpack(M(Raw8, IMG + ${e} + i * 8, 0)));`);
      for (let from = 0, to; from < n; from = to + 1) {
        to = from;
        while (o.elems[to] === HOLE) to++;
        if (to === from) continue;
        fill.line(`for (u32 i = ${from}; i < ${to}; i++) {`);
        fill.genVoid({ type: 'UnaryExpression', operator: 'delete', prefix: true, argument: memberAt(fill.operand(self), fill.operand({ av: LENGTH, rep: 'i32', code: 'i' })) });
        fill.line('}');
      }
    }
    for (const [ k, p ] of o.props) {
      if (o.kind === 'regexp' && k === 'lastIndex') {
        if (p.v) { fill.line('{'); fill.define(fill.operand(self), k, { ...p, e: true }, o); fill.line('}'); }
        continue;
      }
      fill.line('{');
      if (isPrivate(k)) {
        for (const x of [ 'get', 'set' ]) if (p[x]) fill.builtinVoid('__Porffor_private_accessor', [ self, this.constV(k), fill.staticV(p[x]), this.constV(x === 'set') ]);
        if (!p.get && !p.set) fill.builtinVoid('__Porffor_private_define', [ self, this.constV(k), fill.staticV(p.v) ]);
      } else if (o.fn?.prototyped && k === 'prototype') fill.builtinVoid('__Porffor_object_givePrototype', [ self, fill.staticV(p.v), this.constV(!!p.ro) ]);
        else fill.define(fill.operand(self), k, o.closed === 'freeze' && p.e && !p.get && !p.set ? { ...p, ro: false, fixed: false } : p, o);
      fill.line('}');
    }
    fill.close(o, self);
    make.line('}');
    fill.line('}');
  };
  B.copyBytes = function (at, { buffer }) {
    const { image } = this.em, n = Math.ceil(buffer.byteLength / 8), all = new BigUint64Array(n), used = [];
    new Uint8Array(all.buffer).set(new Uint8Array(buffer));
    all.forEach((v, i) => { if (v) used.push(i); });
    if (!used.length) return;
    const to = `BUFELS((u32)${at})`;
    if (used.length * 2 > n || used.at(-1) === n - 1) {
      const e = image.alloc(n * 8);
      for (const i of used) image.set8(e + i * 8, all[i]);
      return this.line(`memcpy(P(${to}, 0), P(IMG + ${e}, 0), ${buffer.byteLength});`);
    }
    const e = image.alloc(used.length * 16);
    used.forEach((i, k) => { image.set(e + k * 16, i * 8); image.set8(e + k * 16 + 8, all[i]); });
    this.line(`for (u32 i = 0; i < ${used.length}; i++) M(Raw8, ${to} + M(Raw, IMG + ${e} + i * 16, 0), 0) = M(Raw8, IMG + ${e} + i * 16, 8);`);
  };
  E.finish = function () {
    const st = this.start;
    if (!st) return;
    let s = '';
    if (this.uncaught) s = `porf_typed_text = ${this.uncaught};\n`;
    if (this.keysOfTargets) s += `porf_typed_keys = ${this.keysOfTargets};\n`;
    if (this.showsTargets) s += `porf_typed_shown = ${this.showsTargets};\n`;
    for (const b of [ st.make, st.link, st.fill ]) if (b) { b.end(''); s += `\x01F${b.f.index}\x01();\n`; }
    this.entry.text = this.entry.text.replace(/goto Lb0;$/, () => `${s}goto Lb0;`);
  };
  B.finishProgram = function () {
    this.line('L_end:;');
    this.flush();
    this.f.body.push(this.link.jobs);
  };

  B.general = function (i) {
    const v = n => this.val(i.a[n]), give = node => this.give(i, node);
    const done = r => this.assign(i, r);
    switch (i.op) {
      case 'delete': {
        const { sym } = this.av(i.a[1]), k = constOf(this.av(i.a[1])), key = sym ? symbolName(sym) : k ? String(k.v) : null;
        this.split(v(0), o => {
          this.dispatch(o.av.o, o.code, c => {
            const f = this.a.field(c, key);
            return !f.exists || !f.stored || this.layout.isConst(this.a.lookup(c, key)) ? { text: '', v: null } : { text: 'g' + this.layout.group(f).id, v: f };
          }, f => { if (f) this.store(f, o.code, this.layout.group(f).off, this.constSource(this.layout.defaultOf(f)).v); });
          done(this.em.constV(true));
        }, o => done(this.gen({ type: 'UnaryExpression', operator: 'delete', prefix: true, argument: memberAt(this.operand(o), this.operand(v(1))) })));
        return;
      }
      case 'in': {
        const { sym } = this.av(i.a[0]), k = constOf(this.av(i.a[0])), key = sym ? symbolName(sym) : k ? String(k.v) : null;
        if ((this.a.numbers(this.av(i.a[0])) || v(0).index) && v(1).av.o.every(x => x.kind === 'array')) return this.split(v(1), o => this.hasIndex(o, v(0), done), o => give({ type: 'BinaryExpression', operator: 'in', left: this.operand(v(0)), right: this.operand(o) }));
        return this.split(v(1), o => key === null ? done({ av: BOOLEAN, rep: 'b', code: this.temp('int', `${this.em.typedIn(o.av)}(${this.em.conv(o, 'box')}, ${this.em.conv(v(0), 'box')})`) })
          : this.dispatch(o.av.o, o.code, c => { const yes = this.a.contains(c, key); return { text: String(yes), v: yes }; }, yes => done(this.em.constV(yes))),
          o => give({ type: 'BinaryExpression', operator: 'in', left: this.operand(v(0)), right: this.operand(o) }));
      }
      case 'defprop': return this.define1(v(0), i.x, v(1), false, i.a[0].op === 'this' ? 'field' : 'own');
      case 'defmethod': return this.defMethod(v(0), literal(i.x.key), v(1), i.x, true);
      case 'class': return this.makeClass(i);
      case 'protoof': return this.split(v(0), o => this.dispatch(o.av.o, o.code, c => this.source(c, 'prototype', o.code), r => done(r)), o => give(member(this.operand(o), 'prototype')));
      case 'callspread': return this.callList(i, v(0), v(1), this.listOf(i, 2), done);
      case 'newspread': return this.withList(i, this.listOf(i, 1), (args, list) => this.construct(i, args, list && { list }));
      case 'super': case 'superspread': return this.superCall(i);
      case 'rt': return this.helperOp(i, i.x.name);
      case 'await': case 'yield': case 'yieldstar': case 'genstart': return this.suspend(i);
      case 'rawc': return this.rawC(i);
    }
    throw new Error('emit ' + i.op);
  };
  // kind: of what the program wrote, 'field' or 'own'
  B.define1 = function (o, key, v, made = false, kind = null) {
    this.split(o, o => this.dispatch(o.av.o, o.code, c => {
      const f = this.a.field(c, key);
      const kept = f.stored && !this.layout.isConst(this.a.lookup(c, key)), mark = c.marks?.names.indexOf(f) ?? -1;
      if (mark >= 0) return { text: `m${mark} ${this.layout.group(c.marks).id} ${kept && this.layout.group(f).id}`, v: { marks: c.marks, mark, f: kept ? f : null } };
      if (!kept) return { text: '', v: null };
      return { text: 'g' + this.layout.group(f).id, v: f };
    }, f => { if (f?.marks) this.adds(f, o.code, key, v, true); else if (f) this.store(f, o.code, this.layout.group(f).off, v, made); }), o => this.defineAny(o, key, v, kind));
  };
  B.defineAny = function (o, key, v, kind) {
    if (kind && this.hasSite(key)) {
      const x = this.rowValue(v);
      return this.defineRow(this.hold(o).code, [ key ], [ { ...x, code: /^\w+$/.test(x.code) ? x.code : this.temp('u64', x.code) } ]);
    }
    this.builtinVoid(isPrivate(key) ? '__Porffor_private_define' : kind === 'field' && /^\d/.test(key) ? '__Porffor_object_initElement' : '__Porffor_object_expr_init', [ o, isSymbolName(key) ? this.em.constV(symbolOf(key)) : this.em.constV(key), v ]);
  };
  B.defMethod = function (o, key, f, { kind, e }, own = false) {
    if (kind !== 'get' && kind !== 'set' && key.type === 'Literal' && o.av.o.some(isTyped)) return this.define1(o, key.value, f);
    const hidden = key.type === 'Literal' && isPrivate(key.value);
    this.split(o, o => this.dispatch(o.av.o, o.code, c => {
      const s = key.type === 'Literal' && this.a.field(c, key.value)[kind + 'ter'];
      return s?.stored ? { text: 's' + s.id, v: s } : { text: '', v: null };
    }, s => { if (s) this.store(s, o.code, this.layout.group(s).off, f); }), o => {
      if (key.type === 'Literal' && kind !== 'get' && kind !== 'set' && (e || hidden)) return this.defineAny(o, key.value, f, own && 'own');
      if (hidden) return this.builtinVoid('__Porffor_private_accessor', [ o, this.em.constV(key.value), f, this.em.constV(kind === 'set') ]);
      this.builtinVoid(`__Porffor_object_${e ? 'expr' : 'class'}_${kind === 'get' || kind === 'set' ? kind : e ? 'init' : 'method'}`, [ o, key.type === 'Literal' ? this.em.constV(isSymbolName(key.value) ? symbolOf(key.value) : key.value) : key, f ]);
    });
  };
};
