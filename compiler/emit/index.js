// writes analyzed functions as C, one per version
import { litOf, NoClone, callsNothing, suspends, WRAPPED, SOME, slicesArgs, isOwnList } from '../analyze/index.js';
import { HObj, HOLE, Moment } from '../analyze/interp.js';
import { bindsFirst, isIter, onlyLooks } from './ops.js';
import { tries } from '../analyze/build.js';
import { ELEMENTS, C_TYPES, holdsBigs, buffers, within, AV, ANY, BOT, U, N, S, I, D, NAN, NZ, ARGS, O, BIG, SYM, TDZ, BOOL, BOOLEAN, NUM, NIL, UNDEF, STRING, OBJECT, BIGINT, join, constAV, constOf, onlyBig, isBot, isTyped, isPrivate, isSymbolName, symbolName, keyText, toNumber, withFlags, objOf, LENGTH, TIME, NUMBER, mayTrue, mayFalse, UINT32 } from '../analyze/value.js';
import { valueRep, slotRep, argRep, fromList, EACH, CTYPE, isWord } from './layout.js';
import specialize, { intish } from '../analyze/specialize.js';
import { TYPES } from '../types.js';
import { C, packedList } from './c.js';
import { single } from '../library/annotations.js';
import { BLOCK, boxOf, wordOf } from '../bigint.js';
import typedHeap, { boxBits, hex, UNDEF_NUM, EL, ELS_TAG, INTS, GAPS, OLD, PUSH_SUM, KEEP, NEXT } from './heap.js';
import { emitNative, finding, rejoin } from './natives.js';
import { told } from './told.js';
import intrinsics, { repOf } from './intrinsics.js';
import library, { takes } from '../library/index.js';
import { TYPED_ARRAY_NAMES } from '../library/objects.js';
import { ANOTHER, kindOf } from '../library/names.js';
import { outcomes, watched } from '../analyze/tests.js';
import { RegexCompiler, REGEX } from './regex.js';
import fallback, { origin, typeOfAV } from './fallback.js';
import json from './json.js';
import local, { localOf } from './local.js';
import strings, { findAppends } from './strings.js';
import chars from './chars.js';
import digits from './digits.js';
import hashes from './hashes.js';
import slices from './slices.js';
import parts, { decideGiven } from './parts.js';
import eaten from './eaten.js';
import matches from './matches.js';
import bounds from './bounds.js';
import spots from './spots.js';
import pairs from './pairs.js';
import plain from './plain.js';
import callees from './callees.js';
import changes, { sized } from './changes.js';
import carry from './carry.js';
import early from './early.js';
import narrow from './narrow.js';
import words from './words.js';
import numbers from './numbers.js';
import unread from './unread.js';
import choices from './choices.js';

export const KIND = { __proto__: null, ref: 'ELREF', box: 'ELBOX', i32: 'EL4', b: 'EL1', tb: 'EL1', i64: 'EL8', f64: 'EL8', ti: 'EL8', bi: 'EL8', bu: 'EL8' };
const IRT = { __proto__: null, b: C.i32, i32: C.i32, ref: C.u32, i64: C.i64, f64: C.f64, ti: C.u64, big: C.u64, bi: C.i64, bu: C.u64, box: C.u64, slice: 'slice' };
const f64 = new Float64Array(1), bits64 = new BigUint64Array(f64.buffer);
export const FUNC_B = hex(boxBits(TYPES.function)), ARRAY_B = hex(boxBits(TYPES.array));
const STR_B = [ hex(boxBits(TYPES.string)), hex(boxBits(TYPES.bytestring)) ];

const numBits = v => { f64[0] = v; return v !== v ? 0x7ff8000000000000n : bits64[0]; };
// the next smaller double of a positive one
const below = v => {
  f64[0] = v;
  bits64[0]--;
  return f64[0];
};
// methods of DataView written in place, and what their views are kept under
const BYTES_KEYS = new WeakMap(), bytesKey = base => { let key = BYTES_KEYS.get(base); if (!key) BYTES_KEYS.set(base, key = { base }); return key; };
const BYTES = /^[gs]et((?:Ui|I)nt(?:8|16|32)|Big(?:Ui|I)nt64|Float(?:32|64))$/;
const isInt32 = v => typeof v === 'number' && (v | 0) === v && !Object.is(v, -0);
const TI = 0xFFF9n << 48n;

class Image {
  constructor(em, of = null) {
    this.em = em;
    this.words = of ? of.words : [];
    this.relocs = of ? of.relocs : [];
    this.objs = new Map();
    this.envs = new Map();
    this.bigs = of ? of.bigs : new Map();
    this.roots = of ? of.roots : [];
    this.queue = of ? of.queue : [];
    this.seg = of ? of.seg : em.link.segment();
    if (!of) this.alloc(8);
  }
  alloc(size) {
    const at = this.words.length;
    for (let i = 0; i < size + 7 >> 3; i++) this.words.push(0, 0);
    return at * 4;
  }
  set(at, v) { this.words[at / 4] = v >>> 0; }
  set8(at, v) { this.set(at, Number(v & 0xffffffffn)); this.set(at + 4, Number(v >> 32n)); }
  ref(at, v) {
    if (v === null || v === undefined || v === HOLE) return this.set(at, v === null ? 0 : 1);
    this.relocs.push([ at, 0, this.seg, false, this.obj(v) ]);
  }
  put(at, v, rep) {
    if (v === HOLE) v = undefined;
    if (v === undefined && /^(b|i32|i64|bi|bu)$/.test(rep)) v = 0; // never read
    if (v instanceof Moment) { this.em.moments.push([ at, v, rep ]); v = 0; }
    switch (rep) {
      case 'b': this.set(at, v ? 1 : 0); return;
      case 'i32': this.set(at, v); return;
      case 'i64': case 'bi': case 'bu': this.set8(at, BigInt.asUintN(64, BigInt(v))); return;
      case 'f64': this.set8(at, v === undefined ? UNDEF_NUM : numBits(v)); return;
      case 'ti': this.set8(at, v === undefined ? UNDEF_NUM : isInt32(v) ? TI | BigInt(v >>> 0) : numBits(v)); return;
      case 'ref': this.ref(at, v); this.roots.push(at); return;
      case 'box': this.box(at, v); this.roots.push(at + 1); return;
      case 'slice': this.box(at, v ?? ''); this.roots.push(at + 1); this.set(at + 12, v?.length ?? 0); return;
      case 'jv': this.box(at, v); this.roots.push(at + 2); return;
    }
    throw new Error('put ' + rep);
  }
  box(at, v) {
    const { link } = this.em;
    if (typeof v === 'number') return this.set8(at, numBits(v));
    if (typeof v === 'string') {
      const [ type, seg ] = link.string(v);
      if (seg === null) this.set8(at, boxBits(type)); else this.relocs.push([ at, type, seg ]);
      return;
    }
    if (typeof v === 'bigint') { const b = boxOf(v); if (b === null) this.relocs.push([ at, TYPES.bigint, this.seg, false, this.big(v) ]); else this.set8(at, b); return; }
    if (typeof v === 'symbol') { this.em.later(v, `M(Raw8, IMG + ${at}, 0)`); this.set8(at, boxBits(TYPES.undefined)); return; }
    if (!(v instanceof HObj)) return this.set8(at, v === undefined ? boxBits(TYPES.undefined) : v === null ? boxBits(TYPES.object) : boxBits(TYPES.boolean, v ? 1 : 0));
    const c = this.em.a.clsOf(v);
    if (isTyped(c)) return this.relocs.push([ at, TYPES.__porffor_typed, this.seg, false, this.obj(v) ]);
    this.em.later(v, `M(Raw8, IMG + ${at}, 0)`);
    this.set8(at, boxBits(TYPES.undefined));
  }
  // the block of a big integer
  big(v) {
    let p = this.bigs.get(v);
    if (p !== undefined) return p;
    const digits = [];
    for (let m = v < 0n ? -v : v; m; m >>= 64n) digits.push(BigInt.asUintN(64, m));
    this.bigs.set(v, p = this.alloc(8 + digits.length * 8));
    this.set(p, v < 0n ? 1 : 0);
    this.set(p + 4, digits.length);
    digits.forEach((d, i) => this.set8(p + 8 + i * 8, d));
    return p;
  }
  obj(o) {
    let p = this.objs.get(o);
    if (p !== undefined) return p;
    const { a, layout } = this.em, c = a.clsOf(o);
    if (!isTyped(c)) throw new Error('static layout of ' + c.name);
    p = this.alloc(c.size);
    this.objs.set(o, p);
    this.queue.push(() => {
      this.set(p, c.kind === 'array' ? c.cid | OLD : c.cid);
      if (c.kind === 'func' && c.env && layout.dynamic(c.env)) this.env(c.env, p + 4);
      for (const f of layout.fieldsOf(c)) {
        const g = layout.group(f), [ kind, name ] = c.live?.includes(f) ? f.name.split(/ (.*)/s) : [], prop = f === c.more ? null : f === c.marks ? { v: this.em.marksOf(c, k => o.props.has(k)) } : f === c.up && c.linked ? { v: o.proto } : o.props.get(name ?? f.name), q = kind ? prop && { v: prop[kind] ?? undefined } : prop;
        this.put(p + g.off, q ? q.v : f.absent ? this.valueOf(f.def) : undefined, layout.repOf(g));
      }
      if (c.kind === 'array') {
        const e = this.elements(o.elems, layout.repOf(layout.group(c.elem))), n = o.elems.length;
        this.set(p + 4, n); this.set(p + 8, n);
        this.relocs.push([ p + 12, 0, this.seg, false, e ]);
        this.roots.push(p + 12);
      }
    });
    return p;
  }
  // of arrays that have none yet
  elements(list, rep) {
    const e = this.alloc(8 + list.length * EACH[rep]);
    this.set(e, (ELS_TAG | EL[rep] | (rep === 'ti' && list.every(isInt32) ? INTS : 0) | (list.includes(HOLE) ? GAPS : 0)) >>> 0);
    this.set(e + 4, list.length);
    if (EACH[rep] === 1) list.forEach((v, i) => { this.words[e + 8 + i >> 2] |= (v === true ? 1 : v === false || rep === 'b' ? 0 : v === HOLE ? 3 : 2) << (i & 3) * 8; });
      else list.forEach((v, i) => this.put(e + 8 + i * EACH[rep], v, rep));
    return e;
  }
  valueOf(av) { const k = constOf(av); return k ? k.v : av.sym ? av.sym : av.inst ?? av.o[0].single; }
  env(e, at = null) {
    const all = this.em.a.rootEnv(e);
    let p = this.envs.get(e);
    if (p === undefined) {
      p = this.alloc(Math.max(all.size, 8));
      this.envs.set(e, p);
      this.queue.push(() => {
        if (this.em.layout.dynamic(all)) {
          this.set(p, all.cid);
          const parent = e.env.parent && this.em.a.envOf(e.env.parent);
          if (parent && this.em.layout.dynamic(parent)) this.env(parent, p + 4);
        }
        for (const s of all.slots) {
          const c = e.env.cells.get(s.binding);
          const rep = this.em.layout.repOf(this.em.layout.group(s));
          this.put(p + s.off, c.tdz ? undefined : c.value, rep);
          if (c.tdz && s.binding.early && (rep === 'box' || rep === 'jv')) this.set8(p + s.off, boxBits(TYPES.__porffor_closureenv));
        }
      });
    }
    if (at !== null) { this.relocs.push([ at, 0, this.seg, false, p ]); this.roots.push(at); }
    return p;
  }
  finish() {
    while (this.queue.length) this.queue.pop()();
    const bytes = new Uint8Array(new Uint32Array(this.words).buffer);
    bytes.relocs = this.relocs;
    this.em.link.setSegment(this.seg, bytes);
  }
}

export const cnum = v => {
  if (v !== v) return 'NAN';
  if (v === Infinity) return 'INFINITY';
  if (v === -Infinity) return '-INFINITY';
  if (Object.is(v, -0)) return '-0.0';
  const s = String(v);
  return /[.e]/.test(s) ? s : s + '.0';
};

export class Emitter {
  constructor(a, layout, link, main = null) {
    this.main = main;
    this.entry = main?.entry;
    this.a = a;
    this.layout = layout;
    this.link = link;
    this.image = new Image(this, main?.image);
    this.regexps = main?.regexps ?? new RegexCompiler();
    this.extra = main?.extra ?? [];
    this.cuts = null; // see parts.js
    this.heads = new Set(); // inline C that is outside of all functions
    this.makers = main?.makers ?? new Map();
    this.allocs = new Map();
    this.moments = [];
    this.shifts = this.frames = this.walking = this.asking = this.defining = false;
    this.walk = this.steppers = null; // see stepper in ops.js
    this.stepped = 0;
    this.statics = new Map();
    this.helpers = main?.helpers ?? new Map();
    this.lasts = new Map();
    this.nameIds = new Map();
    this.asked = new Set();
    this.read = new Set();
    this.ways = null;
    this.queue = [];
    this.near = 2000; // so many reads are checked in place, more would only be more code
    // all are set here so objects have one shape
    this.staticSlots = this.templates = this.realmRefs = this.realmPaths = this.names = this.records = this.start = this.finished = this.inits = this.uncaught = undefined;
    this.symbolNodes();
  }
  later(o, at) {
    const l = this.statics.get(o);
    if (l) l.push(at); else this.statics.set(o, [ at ]);
  }
  static(o) {
    if (this.main && typeof o === 'symbol') {
      const own = this.a.realm.globals.get('Symbol');
      for (const [ k, p ] of own.props) if (p.v === o) return `\x01Q${this.realmRef(own, k)}\x01`;
    }
    let at = (this.staticSlots ??= new Map()).get(o);
    if (at === undefined) {
      this.staticSlots.set(o, at = this.image.alloc(8));
      this.image.put(at, o, 'box');
      // a function finds its prototype by itself
      const f = o instanceof HObj ? o.props.get('constructor')?.v : null;
      if (f instanceof HObj && f.fn && f.props.get('prototype')?.v === o) this.static(f);
    }
    return `M(Raw8, IMG + ${at}, 0)`;
  }

  rep(slot) { return this.layout.repOf(this.layout.group(slot)); }
  struct(slot) { return 'G' + this.layout.group(slot).id; }

  recorded(f, o) {
    const first = (this.records ??= new Map()).get(f);
    if (!first) this.records.set(f, o);
    return !first || first === o;
  }
  literal(av, rep) {
    const k = constOf(av);
    if (av.sym) return rep === 'jv' ? unpacked(this.static(av.sym), av) : this.static(av.sym);
    if (!k) {
      const o = av.inst ?? av.o[0].single, c = this.a.clsOf(o);
      if (isTyped(c)) return rep === 'ref' ? `(IMG + ${this.image.obj(o)})` : `(TYPED_B | (IMG + ${this.image.obj(o)}))`;
      if (c.realm) return `\x01Q${this.realmRef(o)}\x01`;
      if (c.kind === 'func') {
        const f = this.genericOf(c);
        const p = o.props.get('prototype')?.v, own = k => k !== 'prototype';
        if (o.closed || o.proto !== this.a.realm[kindOf(o.fn) + 'Prototype'] || [ ...o.props.keys() ].some(own) || o.props.has('prototype') && !(p instanceof HObj) || p instanceof HObj && (p.protoOf !== o || p.props.size > 1 || p.proto !== this.a.realm.ObjectPrototype) || c.env && this.layout.dynamic(c.env)) this.static(o);
        // the first closure uses the record its code comes with
        return this.recorded(f, o) ? `(${FUNC_B} | \x01R${f.index}\x01)` : this.static(o);
      }
      return this.static(o);
    }
    const v = k.v;
    switch (rep) {
      case 'b': return v ? '1' : '0';
      case 'tb': return v === undefined ? '2' : v ? '1' : '0';
      case 'ref': return v === null ? '0u' : '1u';
      case 'big': { const w = wordOf(v); return w === null ? `PORF_BIG_AT(IMG + ${this.image.big(v)})` : hex(w); }
      case 'bi': return BigInt.asIntN(64, v) === -(2n ** 63n) ? '(-9223372036854775807ll-1)' : `${BigInt.asIntN(64, v)}ll`;
      case 'bu': return `${BigInt.asUintN(64, v)}ull`;
      case 'jv': return v === undefined ? 'JV_UNDEFINED' : unpacked(this.literal(av, 'box'), av);
      case 'i32': return v === -(2 ** 31) ? '(-2147483647-1)' : `${v}`;
      case 'i64': return `${v}ll`;
      case 'f64': return v === undefined ? 'UNDEF_D' : cnum(v);
      case 'ti': return v === undefined ? 'UNDEF_N' : isInt32(v) ? `BI(${v})` : hex(numBits(v));
      case 'box':
        if (v === undefined) return 'JV_UNDEFINED_BITS';
        if (v === null) return 'NULL_B';
        if (typeof v === 'boolean') return v ? '(BOOL_B | 1)' : 'BOOL_B';
        if (Object.is(v, 0)) return 'JV_ZERO_BITS';
        if (typeof v === 'number') return hex(numBits(v));
        if (typeof v === 'bigint') return boxOf(v) === null ? `(${hex(BLOCK)} | (IMG + ${this.image.big(v)}))` : hex(boxOf(v));
        return this.str(v);
    }
    throw new Error('literal ' + rep);
  }
  str(s) {
    const [ type, seg ] = this.link.string(s);
    return seg === null ? hex(boxBits(type)) : `(${STR_B[+(type === TYPES.bytestring)]} | \x01D${seg}\x01)`;
  }
  constV(v) { const av = constAV(v), rep = valueRep(av); return { av, rep, code: this.literal(av, rep) }; }
  realmRef(o, key = null) {
    const l = this.realmRefs ??= [];
    let n = l.findIndex(x => x.o === o && x.key === key);
    if (n === -1) n = l.push({ o, key }) - 1;
    return n;
  }

  // toAv: what it's for, when that tells undefined from NaN
  conv(v, to, toAv = null) {
    if (to === 'slice') return v.slice ?? (v.rep === 'x' ? '(slice){ 0 }' : this.layout.isConst(v.av) ? `(slice){ ${this.literal(v.av, 'box')}, 0, ${constOf(v.av).v.length} }` : this.sliceOf(this.conv(v, 'box')));
    if (v.rep === 'jv' && to === 'jv') return v.code;
    if (isWord(to)) return this.lowOf(v, to);
    if (isWord(v.rep)) v = { ...v, rep: 'big', code: this.widened(v) };
    if (to === 'big') {
      if (v.rep === 'big') return v.code;
      if (typeof constOf(v.av)?.v === 'bigint') return this.literal(v.av, 'big');
      if (v.rep === 'jv') return `porf_big_of(${v.code})`;
      if (v.rep !== 'box' || !(v.av.f & BIG)) return '0ull';
      const code = unpacked(v.code);
      return /^porf_unpack\(/.test(code) ? `porf_big_load(${v.code})` : `porf_big_of(${code})`;
    }
    if (v.rep === 'big') {
      if (to === 'jv') return this.layout.isConst(v.av) ? this.literal(v.av, 'jv') : `porf_big_box(${v.code})`;
      v = { ...v, rep: 'box', code: this.layout.isConst(v.av) ? this.literal(v.av, 'box') : `porf_big_pack(${v.code})` };
    }
    if (v.rep === 'jv') v = { ...v, rep: 'box', code: `${packer(v.av)}(${v.code})` };
    if (to === 'jv') {
      const k = this.layout.isConst(v.av) ? constOf(v.av)?.v : null;
      if (typeof k === 'number') return `porf_box_num(${this.literal(v.av, 'f64')})`;
      if (typeof k === 'bigint') return this.literal(v.av, 'jv');
      if (v.rep === 'i32' || v.rep === 'i64' || v.rep === 'f64' && !(v.av.f & U)) return `porf_box_num(${v.rep === 'f64' ? v.code : `(f64)(${v.code})`})`;
      const type = v.rep === 'box' && !/^(?:porf_pack|pk_obj|pk_num)\(\w+\)$/.test(v.code) ? single(v.t) : v.rep === 'b' && !this.layout.isConst(v.av) ? TYPES.boolean : null;
      return type === null ? unpacked(this.conv(v, 'box', toAv), v.av) : `porf_box((f64)(u32)(${v.code}), ${type})`;
    }
    const { rep, code, av } = v;
    if (rep === 'x' || to === 'x') return to === 'f64' ? '0.0' : '0';
    if (this.layout.isConst(av) && to !== rep) {
      const k = constOf(av);
      if (!k) return this.literal(av, to);
      const n = typeof k.v === 'number';
      if (to === 'box' || to === 'ref' && k.v == null || (to === 'f64' || to === 'ti') && (n || k.v === undefined) || /^i/.test(to) && Number.isInteger(k.v) || to === 'b' && typeof k.v === 'boolean' || to === 'tb') return this.literal(av, to);
    }
    if (rep === to) {
      // a NaN from arithmetic could look like undefined
      if (to === 'f64' && toAv && toAv.f & U && av.f & NAN && !(av.f & U)) return `CANON(${code})`;
      return code;
    }
    const U_ = av.f & U;
    switch (to) {
      case 'box':
        switch (rep) {
          case 'i32': case 'i64': return `BD((double)${code})`;
          case 'b': return `(BOOL_B | (u64)${code})`;
          case 'ref': return av.f & NIL ? `BREF(${code})` : `(TYPED_B | ${code})`;
          case 'f64': return U_ ? `BDU(${code})` : av.f & NAN ? `BDC(${code})` : `BD(${code})`;
          case 'ti': return U_ ? `BDU(TD(${code}))` : `BD(TD(${code}))`;
        }
        break;
      case 'f64':
        switch (rep) {
          case 'i32': case 'i64': case 'b': return `(double)${code}`;
          case 'ref': return 'UNDEF_D';
          case 'ti': return `TD(${code})`;
          case 'box': return U_ ? `UDU(${code})` : `UD(${code})`;
        }
        break;
      case 'ti':
        switch (rep) {
          case 'i32': case 'b': return `BI(${code})`;
          case 'i64': return `BL(${code})`;
          case 'ref': return 'UNDEF_N';
          case 'f64': return U_ ? `BNU(${code})` : `BN(${code})`;
          case 'box': return `BNU(UDU(${code}))`;
        }
        break;
      case 'i32':
        if (rep === 'box') return `(int)UD(${code})`;
        return `(int)${code}`;
      case 'i64':
        if (rep === 'box') return `(i64)UD(${code})`;
        if (rep === 'ti') return `TL(${code})`;
        return `(i64)${code}`;
      case 'ref':
        if (rep === 'box') return av.f & NIL ? `UREF(${code})` : `(u32)${code}`;
        if (rep === 'f64' || rep === 'ti') return 'UNDEF';
        return '0u';
      case 'b':
        if (rep === 'box') return `(int)(u32)${code}`;
        return '0';
      case 'tb': return rep === 'b' ? code : rep === 'box' ? `BT(${code})` : '2';
    }
    throw new Error(`${rep} to ${to}`);
  }

  needs(text) { if (!this.extra.some(x => x.text === text)) this.extra.push({ text }); }
  // a table of bits, one for all that need the same
  bitsOf(words) {
    const bits = words.map(x => `${x >>> 0}u`).join(','), sets = this.extra.filter(x => x.bits);
    let x = sets.find(x => x.bits === bits);
    if (!x) this.extra.push(x = { bits, name: `bits${sets.length}`, text: `static const u32 bits${sets.length}[] = {${bits}};` });
    return x.name;
  }
  allocator(c) {
    let f = this.allocs.get(c);
    if (f) return f;
    f = `new${c.cid}_${c.name.replace(/\W/g, '_')}`;
    this.allocs.set(c, f);
    this.makers.set(f, `static inline __attribute__((always_inline)) u32 ${f}(void) { u32 p = ALLOC(${c.size}); SETCID(p, ${c.cid});${this.starting(c, 'p')} return p; }\n`);
    return f;
  }
  // what a new one's fields hold before they are set
  starting(c, obj) {
    let s = '';
    const done = new Set();
    for (const x of this.layout.fieldsOf(c)) {
      const g = this.layout.group(x), rep = this.layout.repOf(g);
      if (done.has(g)) continue;
      done.add(g);
      if (x.absent && !x.def.o.some(o => o.realm)) { const r = valueRep(x.def); s += ` M(G${g.id}, ${obj}, ${g.off}) = ${this.conv({ av: x.def, rep: r, code: this.literal(x.def, r) }, rep, g.av)};`; }
        else if (rep === 'ref' || rep === 'box' || rep === 'slice') s += ` M(G${g.id}, ${obj}, ${g.off}) = ${rep === 'slice' ? '(slice){ 0 }' : '0'};`;
    }
    return s;
  }

  marksOf(c, has) { return c.marks ? c.marks.names.reduce((s, f, n) => has(f.name) ? s | 1 << n : s, 0) : 0; }

  // for parameters
  looked(c, n) { return c.often && paramsOf(c, n).every(i => i.uses.every(u => !c.reach[u.b.id] || looksInto(c, u, i))); }
  returnsSum(c) {
    if (c.adds !== undefined) return c.adds;
    c.adds = false; // of itself
    if (!(c.ret.av.f & NUM) || slotRep(c.ret.av, !!c.ret.nz) !== 'box') return false;
    const sums = sumsOf(c, c);
    return c.adds = c.ssa.instrs.some(i => i.op === 'ret' && c.reach[i.b.id] && sums.has(i.a[0]));
  }
  // the versions for symbols nobody else sees, code that doesn't know what it hands on finds them from the general one
  forSecrets(c) {
    const { a } = this;
    if (a.secrets === null || !c.generic || c.secrets !== null) return [];
    if (!this.secretly) {
      this.secretly = new Map();
      for (const t of new Set(a.clones.values())) if (t.generic && t.secrets !== null && t.awake && !t.dropped && t.secrets.every(([ , s ]) => a.secrets.of(s))) { const l = this.secretly.get(t.cls); if (l) l.push(t); else this.secretly.set(t.cls, [ t ]); }
      for (const l of this.secretly.values()) l.sort((x, y) => y.secrets.length - x.secrets.length);
    }
    return this.secretly.get(c.cls) ?? [];
  }
  signature(c) {
    if (c.sig) return c.sig;
    const { layout, link } = this, { fn } = c;
    const has = op => c.ssa.ops.has(op) && c.ssa.instrs.some(i => i.op === op && c.reach[i.b.id]);
    const p = [], sig = c.sig = { params: p, ret: null, generic: c.generic || suspends(c) && !c.steps };
    const dynamic = c.env && layout.dynamic(c.env);
    const name = (fn.name || fn.label || (fn.program ? 'main' : 'anonymous')).replace(/[^\w$]/g, '_');
    if (sig.generic) {
      const add = (name, kind, type = C.jsval) => p.push({ name, rep: 'box', kind, type, jsval: type === C.jsval });
      if (has('self') || fn.generator && c.cls?.loose || this.forSecrets(c).some(t => t.ssa.instrs.some(i => i.op === 'self' && t.reach[i.b.id]))) add('#callee', 'self');
      if (dynamic) p.push({ name: '#env', rep: 'ref', kind: 'env', type: C.ptr });
      sig.constructs = fn.constructs && !fn.async && !fn.generator;
      if (sig.constructs) { add('#newtarget', 'newt'); add('#this', 'this'); }
        else if (fn.usesThis && !fn.arrow || fn.kind === 'method') { add('#this', 'this'); sig.method = true; }
      const n = fn.rest ?? fn.params.length;
      for (let k = 0; k < n; k++) { add('a' + k, 'arg'); p.at(-1).n = k; p.at(-1).slot = c.args[k]; }
      if (fn.rest !== null || c.all) {
        // what keeps them longer than its caller gets arrays
        if (!suspends(c)) p.push({ name: '#argc', rep: 'i32', kind: 'argc', type: C.i32 }, { name: '#argv', rep: 'argv', kind: 'argv', type: C.argv });
          else {
            if (fn.rest !== null) add('#rest', 'rest');
            if (c.all) add('#allargs', 'all');
          }
      }
      sig.ret = 'box';
      sig.wide = true;
    } else {
      if (dynamic) p.push({ name: '#e', rep: 'ref', kind: 'env' });
      const slot = (s, name, kind, n) => {
        if (c.lent?.includes(n ?? kind)) return p.push({ name, rep: 'ref', kind, slot: s, n, local: true });
        if (isBot(s.av) || layout.isConst(s.av)) return;
        if (this.cuts?.has(s)) { this.withSlices(''); return p.push({ name, rep: 'slice', kind, slot: s, n }); }
        let rep = argRep(s.av, !!s.nz);
        if (rep === 'big' && kind === 'arg' && this.cutArg(c, n)) rep = 'bu';
        const any = (s.av.f & (O | BIG | SYM)) !== 0, wide = kind !== 'arg' ? any : any ? !(c.given?.[n] && this.looked(c, n)) : (s.av.f & NUM) !== 0 && paramsOf(c, n).some(i => summed(c, i));
        p.push({ name, rep, kind, slot: s, n, jsval: rep === 'box' && wide });
      };
      if (has('self')) slot(c.self, '#f', 'self');
      if (has('newtarget') || has('super') || has('superspread')) slot(c.newt, '#n', 'newt');
      if (fn.usesThis || fn.kind === 'derived') slot(c.thisv, '#t', 'this');
      if (c.argcs) p.push({ name: '#argc', rep: 'i32', kind: 'argc' });
      const n = c.argc === null ? fn.rest ?? c.args.length : c.args.length;
      for (let k = 0; k < n; k++) slot(c.args[k], '#a' + k, 'arg', k);
      if (fn.rest !== null && this.restOf(c)) p.push({ name: '#rest', rep: isTyped(this.restOf(c)) ? 'ref' : 'box', kind: 'rest' });
      if (c.all && this.allOf(c)) p.push({ name: '#all', rep: isTyped(this.allOf(c)) ? 'ref' : 'box', kind: 'all' });
      if (c.lent?.includes('r')) p.push({ name: '#r', rep: 'ref', kind: 'out', slot: c.ret, local: true });
      sig.ret = isBot(c.ret.av) || layout.isConst(c.ret.av) || fn.program || c.filled || c.mute ? null : argRep(c.ret.av, !!c.ret.nz);
      sig.wide = sig.ret === 'box' && ((c.ret.av.f & (O | BIG | SYM)) !== 0 || this.returnsSum(c));
      for (const x of p) x.type = x.local ? 'u64*' : x.jsval ? C.jsval : IRT[x.rep];
    }
    for (const x of p) x.code = x.name[0] === '#' ? 't' + x.name.slice(1) : 'v_' + x.name;
    const f = sig.f = link.newFunc({
      name: fn.program ? null : `${name}${c.id}${c.lent ? `_${c.lent.join('_')}` : ''}${c.steps ? '_step' : ''}${c.suffix ?? ''}`, params: c.steps ? [ { name: '#at', type: 'void*' } ] : p.map(x => ({ name: x.name, type: x.type })), retType: c.steps ? C.i32 : sig.generic || sig.wide ? C.jsval : sig.ret ? IRT[sig.ret] : C.none,
      jsName: fn.jsName, jsLength: fn.length, strict: fn.strict, internal: !!this.main, async: !!fn.async && suspends(c), generator: !!fn.generator && !c.steps, arrow: !!fn.arrow || fn.kind === 'method',
      constr: !!sig.constructs, method: !!sig.method, program: !!fn.program, unit: fn.unit ?? null, onlyConstr: !!fn.cls && sig.constructs, bound: !!fn.bound
    });
    sig.call = `\x01F${f.index}\x01`;
    if (fn.bound && sig.generic) link.include('__Porffor_function_isBound');
    if (!c.steps) this.queue.push(c);
    return sig;
  }
  restOf(c) {
    if (c.restCls !== undefined) return c.restCls;
    const i = c.ssa.instrs.find(i => i.op === 'rt' && i.x.name === 'restargs' && c.reach[i.b.id]);
    return c.restCls = i ? c.vals[i.id].o[0] ?? null : null;
  }
  allOf(c) {
    const i = c.ssa.instrs.find(i => i.op === 'arguments' && c.reach[i.b.id]);
    return i ? c.vals[i.id].o[0] ?? null : null;
  }
  library(c, { params, ret, type }, f) {
    let n = 0;
    const list = params.map(([ name, type ]) => ({ name, type, kind: name === '#this' ? 'this' : name === '#newtarget' ? 'newt' : /^#(argc|env)$/.test(name) ? 'argc' : 'arg', n: /^#(this|newtarget|argc|env)$/.test(name) ? -1 : n++, code: name[0] === '#' ? 't' + name.slice(1) : 'v_' + name }));
    c.sig = { library: true, generic: true, params: list, ret, type, f };
    this.signed(c);
    const b = new Body(this, c, c, null);
    b.write(f);
    b.guard(f);
    while (this.queue.length) this.emitClone(this.queue.pop());
    this.writeLasts();
  }
  genericOf(cls) {
    this.link.uses(TYPES.function);
    const c = this.a.genericClone(cls);
    if (!c) throw new Error('no general version of ' + cls.name);
    const { f } = this.signature(c);
    this.link.useFunction(f);
    return f;
  }

  run() {
    const { a } = this;
    if (a.ownIterators || TYPED_ARRAY_NAMES.some(x => (p => p && a.iteratorChanged(p))(a.byObj.get(a.realm[x + 'Prototype'])))) this.link.patchArrayIterator();
    this.link.astray = a.astray();
    if (this.layout.eaten) this.withParts();
    findAppends(this);
    decideGiven(this, c => { const b = new Body(this, c, c, null); b.prepare(); return b; });
    // a method can be on several types, added when nothing new can be
    const given = new Set(), asked = new Set(), of = name => name.replace(/^__\w+?_prototype_/, '');
    if (a.standIns.size) this.link.standIn = (name, look = false) => {
      if (look) return given.has(name);
      if (!a.standIns.has(name) || this.finished && !given.has(name)) return null;
      given.add(name); asked.add(of(name));
      return this.genericOf(a.standIns.get(name));
    };
    this.link.askAll = of => { if (!this.finished) for (const x of a.standIns.keys()) if (x.startsWith(of + '_')) this.link.standIn(x); };
    this.link.ask = name => { if (a.standIns.has(name)) asked.add(of(name)); };
    this.replacements();
    this.signature(a.main);
    if ([ ...a.uncaught ?? [] ].some(isTyped)) this.uncaught = this.typedStr();
    if ([ ...a.targets ].some(isTyped)) {
      this.link.uses(TYPES.__porffor_typed);
      this.keysOfTargets = this.typedKeys();
      if (this.layout.shown) this.showsTargets = this.copier();
    }
    for (;;) {
      while (this.queue.length) this.emitClone(this.queue.pop());
      this.writeLasts();
      this.image.finish();
      if (this.startup()) continue;
      for (const name of a.standIns.keys()) if (!given.has(name) && asked.has(of(name)) && this.link.usesType(name)) {
        given.add(name);
        this.genericOf(a.standIns.get(name));
      }
      if (!this.queue.length) break;
    }
    this.finished = true;
    return a.main.sig.f;
  }
  signed(c) {
    if (!this.main) return;
    c.nz = new Uint8Array(c.ssa.instrs.length).fill(1);
    for (const [ , s ] of c.mem ?? []) s.nz = true;
  }
  emitClone(c) {
    this.signed(c);
    if (c.generic && !c.awake) {
      const b = new Body(this, c, c, null);
      b.begin(c.sig.f);
      b.line(b.sends());
      // called without new it only throws, which needs no version of it
      b.line(b.needsNew());
      b.line(b.throwText('Error', `${c.fn.jsName || 'a function'} was called by code taken not to`));
      b.line('__builtin_unreachable();');
      return b.flush();
    }
    const slow = new Body(this, c, c, null), { f } = c.sig;
    if (bindsFirst(c.fn)) f.coroInit = true;
    const made = this.main || isWrapper(c) || slow.inPieces() ? null : specialize(this.a, c, slow.early), fast = made ? new Body(this, c, made, slow) : null;
    if (!fast) return slow.write(f);
    this.a.only = made;
    try { fast.write(f); } catch (e) {
      if (!(e instanceof NoClone)) throw e;
      return new Body(this, c, c, null).write(f);
    } finally { this.a.only = null; }
    if (!fast.exits.length) return;
    slow.writeSlow(fast, c.slowFunc);
  }
  slowOf(c) {
    if (!c.slowFunc && c.sig.generic && c.ssa.ops.has('this')) new Body(this, c, c, null).settleThis(c.sig.f);
    return c.slowFunc ??= this.link.newFunc({ name: `${c.fn.program ? '#main' : c.sig.f.name}_slow`, cold: true, part: c.fn.program, params: [ { name: '#at', type: C.i32 }, { name: '#L', type: C.u64 } ], retType: c.sig.f.retType, unit: c.sig.f.unit, strict: c.fn.strict, method: true, keepsThis: true });
  }

  header(library = null) {
    const { layout, image } = this;
    const types = [], slots = [];
    const mask = list => {
      let refs = 0n, boxes = 0n;
      list = list.map(([ off, rep ]) => [ off, rep === 'slice' ? 'box' : rep ]).filter(x => x[1] === 'ref' || x[1] === 'box' || x[1] === 'jv');
      if (list.some(x => x[0] >= 256 || x[1] === 'jv')) {
        slots.push(...list.map(([ off, rep ]) => off / 4 | (rep === 'box' ? 0x8000 : rep === 'jv' ? 0x4000 : 0)));
        return `{1,0,${slots.length - list.length},${list.length}}`;
      }
      for (const [ off, rep ] of list) if (rep === 'ref') refs |= 1n << BigInt(off / 4); else boxes |= 1n << BigInt(off / 4);
      return `{0,0,${hex(refs)},${hex(boxes)}}`;
    };
    const last = library?.layout ?? layout, groups = library ? [ ...layout.groups, ...last.groups ] : layout.groups;
    for (const c of layout.types) {
      if (c.kind === 'array' && c.size === 16) { types[c.cid] = /^(ref|box)$/.test(layout.repOf(layout.group(c.elem))) ? '{0,1}' : '{0,0,8}'; continue; }
      const l = layout.fieldsOf(c).map(f => [ layout.group(f).off, layout.repOf(layout.group(f)) ]);
      if (c.kind === 'array') l.push([ 12, 'ref' ]);
      if (c.match && c.asked) l.push([ 24, 'box' ]);
      if (c.kind === 'func') l.push([ 4, 'ref' ]);
      types[c.cid] = mask(l);
    }
    for (const l of new Set([ layout, last ])) for (const e of l.envs) types[e.cid] = mask([ [ 4, 'ref' ], ...e.slots.map(s => [ s.off, l.repOf(l.group(s)) ]) ]);
    const { regexps } = this, text = headOf({
      seg: image.seg, types: Array.from({ length: last.cid }, (_, i) => types[i] ?? '{0}'), slots: slots.length ? slots : [ 0 ], roots: [ 0, ...image.roots ], used: this.link.types, shifts: this.shifts,
      tables: regexps.done.size ? regexps.tables() : null, matchers: regexps.text, extra: [ ...this.extra.map(x => x.text), ...regexps.listed.size ? [ regexps.lookup() ] : [] ].join('\n')
    });
    return { text, matchers: this.regexps.text, kinds: new Map(groups.map(g => [ g.id, layout.ctypeOf(g) ])), makers: this.makers, shifts: this.shifts, frames: this.frames, walking: this.walking, asking: this.asking, defining: this.defining, slices: this.extra.some(x => x.slices) };
  }
}

// only keeps text, so the rest can be freed before static data is placed
const headOf = ({ seg, types, slots, roots, used, shifts, tables, matchers, extra }) => (offsets, split) =>
  `#define IMG ${offsets[seg]}u\n` + typedHeap({ types, slots, roots, image: 'IMG', used, shifts }) + (tables === null ? '' : REGEX + tables + '\n' + (split ? '' : matchers.join('\n') + '\n')) +
    extra.replace(/\x01D(\d+)\x01/g, (_, n) => `${offsets[n]}u`) + '\n';

const EFFECTS = new Set([ 'setprop', 'setelem', 'setvar', 'setmem', 'call', 'callm', 'callspread', 'new', 'newspread', 'super', 'superspread', 'ret', 'throw', 'trypush', 'trypop', 'catch',
  'delete', 'defprop', 'defmethod', 'await', 'yield', 'yieldstar', 'genstart', 'rawc', 'class', 'libset', 'libcall', 'setrawlen', 'setrawelem', 'anyelem' ]);
const COPIES = new Set([ 'toprim', 'refine' ]);
const QUIET = new Set([ 'setname', 'restargs', 'privatein', 'rawout', 'protoget', 'ctorret', 'toobject', 'itervalue', 'template', 'importmeta', 'own' ]);

// done once more they give the same, unless something they use can run code. The general version has no memory to read in handlers
const AGAIN = new Set([ 'param', 'this', 'self', 'env', 'envof', 'const', 'global', 'getvar', 'getprop', 'getelem', 'bin', 'un', 'refine', 'toprim', 'typeof', 'tdz', 'intrinsic' ]);

const NO_LOOPS = new Uint16Array(0);
// a whole library in a function
const isWrapper = c => c.ssa.instrs.length > 4000 && !c.fn.cls && !c.fn.generator && !c.fn.async && !c.ssa.blocks.some(b => b.preds.some(p => p.id >= b.id));
const paramsOf = (c, n) => c.ssa.instrs.filter(i => i.op === 'param' && i.x === n && c.reach[i.b.id]);
// i reads something of x, compares it to null or keeps it as it is
const looksInto = (v, i, x) => {
  const other = i.a.find(y => y !== x), av = other && v.vals[other.id];
  switch (i.op) {
    case 'getprop': return !isPrivate(i.x);
    case 'getelem': return i.a[1] !== x && av instanceof AV && (av.f & NUM) !== 0;
    case 'bin': return /^[!=]==?$/.test(i.x) && av instanceof AV && !(av.f & ~NIL) && !av.o.length;
    case 'rt': return onlyLooks(i) || i.x.name === 'push' && i.a[1] === x;
  }
  return false;
};
const wideArg = (c, n) => !!c.sig && c.sig.params.some(p => p.kind === 'arg' && p.n === n && p.jsval);
// without what was looked at on the way
const sourceOf = v => { while (v.op === 'refine' || v.op === 'tdz') v = v.a[0]; return v; };
const passes = i => i.op === 'phi' || i.op === 'toprim' || i.op === 'refine';
const unknown = (v, i) => (v.vals[i.id].f & (O | BIG | SYM)) !== 0 || (i.op === 'toprim' || i.op === 'refine') && unknown(v, i.a[0]);
// sums with something unknown, others it's known for, and what they get to
const sumsOf = (c, v, more = () => false) => {
  const sum = i => i.op === 'bin' ? i.x === '+' && i.a.some(x => unknown(v, x)) : (i.op === 'param' || i.op === 'call' || i.op === 'callm') && (v.vals[i.id].f & NUM) !== 0 && more(i);
  const r = new Set(c.ssa.instrs.filter(i => v.reach[i.b.id] && sum(i)));
  for (const i of r) for (const u of i.uses) if (passes(u)) r.add(u);
  return r;
};
// something unknown is added to i
const summed = (v, i, seen = new Set()) => !seen.has(i) && !!seen.add(i) && i.uses.some(u => v.reach[u.b.id] && (u.op === 'bin' ? u.x === '+' && u.a.some(x => x !== i && unknown(v, x)) : passes(u) && summed(v, u, seen)));

export class Body {
  constructor(em, c, v, slow) {
    this.em = em;
    this.a = em.a;
    this.link = em.link;
    this.layout = em.layout;
    this.c = c;
    this.v = v;
    this.slow = slow; // the general version, when this is the fast one
    this.lines = [];
    this.count = 0;
    this.reps = new Array(c.ssa.instrs.length).fill(undefined);
    this.lows = new Map();
    this.words = null; // see words.js
    this.wides = new Map();
    this.chars = new Map();
    this.numerals = new Map(); // see digits.js
    this.slices = new Map();
    this.hits = slow ? slow.hits : new Map();
    this.made = new Map(); // texts for the instruction being written
    this.exits = [];
    this.temps = 0;
    this.fast = slow !== null;
    // all are set here so objects have one shape
    this.f = this.first = this.used = this.at = this.out = this.liveIn = this.catches = this.tracked = this.folded = this.waived = this.unpaired = this.loops = this.depths = this.views = this.fresh = this.extended = this.growing = this.heldIn = this.spares = this.tried = this.tabled = this.clean = this.cuts = this.range = this.falls = this.proofs = this.tries = this.nexts = undefined;
    this.entries = this.handed = this.results = this.moreVars = this.points = this.iters = this.reads = this.dom = this.sums = this.shown = this.on = this.starts = this.safe = this.spots = this.pairs = this.keyed = this.unsure = this.passed = this.small = this.tests = this.places = this.laters = this.part = this.handlers = this.tested = this.entering = undefined;
    this.plain = this.plainly = this.sites = this.steadies = this.same = this.travels = undefined;
    this.keeps = [];
    this.partials = new Map(); // see strings.js
    this.carries = new Map(); // see carry.js
    this.callees = new Map(); // see callees.js
    this.changes = new Map(); // see changes.js
    this.choices = new Map(); // see choices.js
    this.idles = new Map();
    this.carried = new Map();
    this.walked = new Map(); // see ops.js
    this.near = false; // reads check the shape in place
    this.added = null;
    this.homes = c.fn ? em.homesOf(c) : null; // see local.js
    this.early = slow ? slow.early : new Map(); // see early.js
    if (!slow) this.findEarly();
    if (this.fast) this.findStarts();
    this.mark();
    this.findFolds();
    this.findWalks();
  }

  // one to write some of the same code elsewhere with
  apart() {
    const b = new Body(this.em, this.c, this.v, this.slow);
    b.reps = this.reps; b.lows = this.lows; b.words = this.words; b.wides = this.wides; b.chars = this.chars; b.numerals = this.numerals; b.slices = this.slices; b.hits = this.hits; b.made = this.made; b.exits = this.exits; b.temps = this.temps; b.fast = this.fast;
    b.f = this.f; b.first = this.first; b.used = this.used; b.at = this.at; b.out = this.out; b.liveIn = this.liveIn; b.catches = this.catches;
    b.tracked = this.tracked; b.folded = this.folded; b.waived = this.waived; b.unpaired = this.unpaired; b.loops = this.loops; b.depths = this.depths; b.views = this.views; b.fresh = this.fresh; b.extended = this.extended;
    b.growing = this.growing; b.heldIn = this.heldIn; b.spares = this.spares; b.tried = this.tried; b.tabled = this.tabled; b.clean = this.clean; b.cuts = this.cuts; b.range = this.range; b.falls = this.falls; b.proofs = this.proofs;
    b.tries = this.tries; b.entries = this.entries; b.results = this.results; b.moreVars = this.moreVars; b.points = this.points;
    b.iters = this.iters; b.reads = this.reads; b.dom = this.dom; b.sums = this.sums; b.on = this.on; b.handed = this.handed; b.starts = this.starts;
    b.safe = this.safe; b.small = this.small; b.tests = this.tests; b.keeps = this.keeps; b.places = this.places; b.early = this.early;
    b.callees = this.callees; b.changes = this.changes; b.entering = this.entering; b.choices = this.choices; b.shown = null; b.plain = this.plain; b.plainly = this.plainly; b.steadies = this.steadies; b.same = this.same; b.travels = this.travels; b.sites = this.sites;
    return b;
  }

  av(i) { return this.v.vals[i.id]; }
  isConst(i) { const av = this.av(i); return av instanceof AV && this.layout.isConst(av); }
  rep(i) {
    if (!this.used) return this.repOf(i);
    return this.reps[i.id] ??= this.repOf(i);
  }
  repOf(i) {
    const av = this.av(i);
    if (!(av instanceof AV)) return 'env';
    if (i.t) { const r = repOf(i.t); if (r) return r; }
    if (this.used && av.o.length === 1 && (av.o[0].sent || av.o[0].finds) && this.placed(i)) return 'x';
    if (this.low(i)) return 'i32';
    const r = this.fullRep(i);
    return r === 'big' && this.isLow(i) ? 'bu' : this.moved(i, r) ?? r;
  }
  // a number that only goes from list to list stays as it is in them
  moved(i, r) {
    if (!this.used || i.op !== 'getelem' || !/^[if]/.test(r) || this.isConst(i)) return null;
    const inLists = av => av.f & ~(NIL | ARGS) || !av.o.length || !av.o.every(x => x.kind === 'array' && isTyped(x)) ? null : this.layout.repOf(this.layout.group(av.o[0].elem));
    const uses = i.uses.filter(u => this.used.has(u)), rep = inLists(this.av(i.a[0]));
    return (rep === 'ti' || rep === 'box' && !this.v.checks?.has(i)) && uses.length && uses.every(u => u.op === 'setelem' && u.a[2] === i && u.a[0] !== i && u.a[1] !== i && inLists(this.av(u.a[0])) === rep) ? rep : null;
  }
  fullRep(i) { return valueRep(this.av(i), !!this.c.nz?.[i.id]); }
  // sums only used for their low 32 bits wrap
  low(i) {
    if (!this.used || i.op !== 'bin' && i.op !== 'toprim' && i.op !== 'refine') return false;
    let r = this.lows.get(i);
    if (r === undefined) {
      if (i.op !== 'bin') r = this.low(i.a[0]);
        else r = (i.x === '+' || i.x === '-') && this.fullRep(i) === 'i64' && !this.v.checks?.has(i) && !this.isConst(i) &&
          i.a.every(x => /^i/.test(this.fullRep(x))) && this.truncated(i);
      this.lows.set(i, r);
    }
    return r;
  }
  // `any`: in whatever form this version has them
  truncated(i, any = false) {
    if (this.handed.has(i) && !this.slow.truncated(i, true)) return false;
    return i.uses.every(u => {
      if (!this.used.has(u)) return true;
      if (u.op === 'toprim' || u.op === 'refine') return this.truncated(u, any);
      if (u.op === 'un') return u.x === '~';
      if (u.op !== 'bin') return false;
      const other = (this.slow ?? this).av(u.a[u.a[0] === i ? 1 : 0]);
      if (!(other instanceof AV) || other.f & (O | BIG | SYM) || other.o.length) return false;
      if (/^([&|^]|<<|>>>?)$/.test(u.x)) return true;
      if (u.x !== '+' && u.x !== '-' || (this.slow ?? this).av(u).f & (S | ARGS)) return false;
      if (any) return !(other.f & D) && other.lo >= -(2 ** 40) && other.hi <= 2 ** 40 && this.truncated(u, true);
      return this.fullRep(u) === 'i32' && !this.v.checks?.has(u) && u.a.every(x => /^i/.test(this.fullRep(x))) || this.low(u);
    });
  }
  wide(i) {
    let r = this.wides.get(i);
    if (r !== undefined) return r;
    this.wides.set(i, false); // for itself
    r = ((this.av(i).f & (O | BIG | SYM)) !== 0 ? !this.held(i) : this.sumsAny(i)) && this.rep(i) === 'box' && !(this.growing?.has(i) && this.startsAsText(i)) && !this.c.appends?.has(i);
    this.wides.set(i, r);
    return r;
  }
  // adding something unknown gives this form, and packing it for each round of a loop is slow
  sumsAny(i) {
    if (!(this.av(i).f & NUM)) return false;
    this.added ??= sumsOf(this.c, this.v, i => {
      if (i.op === 'param') return wideArg(this.c, i.x);
      const t = this.targetOf(i);
      return t !== null && this.em.returnsSum(t);
    });
    return this.added.has(i);
  }
  // values that are only looked into keep the form they're stored in
  held(i) {
    const { used } = this;
    if (!used) return false;
    // what objects have under a name is in the other form already
    const named = i.op === 'getelem' && this.av(i.a[1]).f === S && !this.av(i.a[1]).o.length && (this.av(i.a[0]).f & O) !== 0;
    const stored = i.op === 'getelem' && !named || i.op === 'rt' && i.x.name === 'itervalue' || i.op === 'param' && !wideArg(this.c, i.x)
      || (i.op === 'phi' || i.op === 'refine') && !i.a.some(x => this.av(x) instanceof AV && !this.isConst(x) && this.wide(x));
    return stored && i.uses.every(u => {
      if (!used.has(u)) return true;
      if (u.op === 'phi' || u.op === 'refine') return !this.wide(u);
      if (u.op !== 'call') return looksInto(this.v, u, i) && (u.op !== 'getprop' || this.often(u));
      const t = u.a[0] !== i && u.a[1] !== i ? this.targetOf(u) : null;
      if (!t) return false;
      if (this.often(u)) t.often = true;
      return u.a.every((x, n) => x !== i || (t.sig ? !wideArg(t, n - 2) : this.em.looked(t, n - 2)));
    });
  }
  // the function a call goes to when there's one
  targetOf(i) {
    const over = i.op === 'callm' && (this.c.general ?? this.c).nodes[i.id]?.over, f = over ? null : i.op === 'call' && this.av(i.a[0]);
    if (!over && (!f || f.f || f.o.length !== 1 || f.o[0].kind !== 'func')) return null;
    const given = i.a.slice(over ? 1 : 2, over ? 1 + takes('Array.prototype.' + i.x.key) : undefined);
    try {
      const t = this.a.cloneFor(over ? over.f : f.o[0], over ? over.on : this.a.calledOn(i, f.o[0], this.av(i.a[1])), given.length, given.map(litOf), false, given.map(x => this.av(x)));
      return t.generic || t.fn.async || t.fn.generator ? null : t;
    } catch (e) {
      if (!(e instanceof NoClone)) throw e;
      return null;
    }
  }
  // variables kept in memory and how
  inMemory() { return [ ...this.c.mem ].filter(([ , s ]) => !isBot(s.av)).flatMap(([ b, s ]) => [ [ 'm' + b.id, this.wideMem(s) ? 'jv' : argRep(s.av, !!s.nz) ] ]); }
  wideMem(s) { return argRep(s.av, !!s.nz) === 'box' && (s.av.f & (O | BIG | SYM)) !== 0; }
  ctype(i) { return this.wide(i) ? 'jsval' : this.char(i) ? 'int' : this.sliced(i) ? 'slice' : this.hit(i)?.type ?? CTYPE[this.rep(i)]; }
  val(i) {
    const number = this.plainly && this.plainNumber(i);
    if (number) return number;
    const av = this.av(i), rep = this.rep(i), home = this.homes?.get(i);
    if (home && av.o.length) return { av: withFlags(av, 0), rep: 'ref', i, code: `LOCAL(${home.code})` };
    if (this.folded?.has(i) && (i.op === 'getelem' || this.keyPlace(i))) return this.keyText(i);
    if (this.char(i)) return { av, rep, i, code: this.made.get(i) ?? this.textOf(i), char: 'v' + i.id, pairs: this.char(i) === 'pairs' };
    if (this.sliced(i)) return { av, rep, i, code: this.made.get(i) ?? this.withSlices(`slice_text(v${i.id})`), slice: 'v' + i.id };
    const digits = this.digits(i);
    if (digits) return { av, rep, i, code: this.numeralText(digits), digits };
    if (!this.isConst(i) && this.hit(i)) { const hit = this.hitAt(i); return { av, rep, i, code: av.f & U ? `(${hit}.s > 1 ? 8u : (u32)${hit}.s)` : av.f ? `(${hit}.s ? 8u : 0u)` : '8u', hit }; }
    const index = this.isConst(i) ? null : this.keyPlace(i);
    return { av, rep, i, t: i.t, ...index && { index }, code: rep === 'x' ? '0' : this.isConst(i) ? this.em.literal(av, rep) : this.sealed(i, this.wide(i) ? `${packer(av)}(v${i.id})` : 'v' + i.id) };
  }
  set(i, code) {
    if (code.startsWith('porf_pack(') && wrapped(code.slice(9))) code = packer(this.av(i)) + code.slice(9);
    this.line(`v${i.id} = ${this.wide(i) ? unpacked(code, this.av(i)) : this.char(i) ? this.charOf(code) : this.sliced(i) ? this.sliceOf(code) : code};`);
  }
  args(i, from) { return i.a.slice(from).map(x => ({ ...this.val(x), lit: litOf(x) })); }
  as(i, rep, toAv) { return this.em.conv(this.val(i), rep, toAv); }
  told(i) { return this.c.told?.[i.id] === 0 ? null : this.av(i); }

  effect(i) { return this.checked(i) || this.acts(i); }
  // passed: it didn't throw the first time
  acts(i, passed = false) {
    if (i.op === 'rt' && i.x.name === 'coercible') return !!this.early.get(i)?.runs || !passed && this.asksNil(i);
    // the calls of an iterator of the program do all of it
    if (isIter(i)) { const g = i.x.name === 'getiter' ? i : i.a[0]; if (this.a.tellsOwn(g) && isBot(this.av(g))) return false; }
    if (i.op === 'rt' && i.x.name === 'isobject') return !passed && (this.av(i.a[0]).f & ~O) !== 0;
    if (i.op === 'rt' && i.x.name === 'ctorret') return (this.av(i.a[1]).f & TDZ) !== 0 || (this.av(i.a[0]).f & ~(U | O)) !== 0;
    if (i.op === 'intrinsic') return !/^(IR\.(load|ptr|f32|bits)|argc$|type$|fast|as$|array\.has$|regex\.[cg]|text\.(index|sub)$)/.test(i.x.path);
    if (this.onlyGives(i) || i.op === 'call' && this.idle(i)) return false;
    if (EFFECTS.has(i.op) || i.op === 'rt' && !QUIET.has(i.x.name)) return true;
    const loose = x => { const v = this.av(x); return !(v instanceof AV) || (v.f & (O | BIG | SYM)) !== 0 || v.o.some(o => !isTyped(o)); };
    if (i.op === 'getprop' && this.accessible(this.av(i.a[0]), i.x)) return true;
    if (i.op === 'getprop' && isPrivate(i.x)) { const v = this.av(i.a[0]); return v.f !== 0 || v.o.some(x => !this.a.owns(x, i.x)); }
    if (i.op === 'getprop' && this.isConst(i) && !this.av(i.a[0]).f && this.av(i.a[0]).o.every(x => this.a.holds(x, i.x))) return false;
    if (i.op === 'getelem') {
      const k = this.av(i.a[1]), n = k.sym ? symbolName(k.sym) : constOf(k)?.v;
      // an object is made a key first
      if (k.o.length || n !== undefined && this.accessible(this.av(i.a[0]), String(n))) return true;
    }
    if ((i.op === 'getelem' || i.op === 'getprop') && this.legacy(this.av(i.a[0]))) return true;
    if (i.op === 'getprop' || i.op === 'getelem') return i.a.some(loose) || !passed && (this.av(i.a[0]).f & NIL) !== 0;
    if (i.op === 'toprim') return this.av(i.a[0]).o.length > 0 || (this.av(i.a[0]).f & O) !== 0;
    if (i.op === 'bin' || i.op === 'un') return i.x !== '!' && i.x !== '===' && i.x !== '!==' && i.a.some(loose);
    if (i.op === 'in' && (this.av(i.a[1]).f & ~O) !== 0) return true;
    if (i.op === 'in' && this.isConst(i)) return false;
    if (i.op === 'instanceof') { const f = this.av(i.a[1]); if (f.f || f.o.some(x => x.kind !== 'func' && x.kind !== 'native')) return true; }
    if (i.op === 'instanceof' || i.op === 'in' || i.op === 'forinkeys') return i.a.some(loose);
    if (i.op === 'tdz') return !passed && i.x !== null && (this.av(i.a[0]).f & TDZ) !== 0;
    if (i.op === 'global') return i.x.typeof ? this.a.asksGlobal(i.x.name) : !this.a.keepsGlobal(i.x.name ?? i.x) && !this.a.lasting(i.x.name ?? i.x);
    if (i.op === 'br') return !this.isConst(i.a[0]) && !isBot(this.av(i.a[0]));
    return false;
  }
  // a call that only looks at what it is given, to tell something that is known or that nothing asks for
  idle(i) {
    if (i.uses.length && !this.isConst(i)) return false;
    const { idles } = this;
    if (!idles.has(i)) {
      let idle = true;
      const [ f, self, ...args ] = i.a.map(x => this.av(x)), at = c => Object.create(this, { c: { value: c }, v: { value: c }, fast: { value: false } });
      watched(this.a, f, self, args, (c, i) => { idle &&= !!c && !(i.op === 'callm' ? (c.vals[i.a[0].id].f & NIL) !== 0 || at(c).accessible(c.vals[i.a[0].id], i.x.key) : i.op !== 'call' && at(c).acts(i)); });
      idles.set(i, idle);
    }
    return idles.get(i);
  }
  // a coercible before a key is converted: when that does nothing, what uses the key checks and says it
  asksNil(i) { return (this.av(i.a[0]).f & NIL) !== 0 && !(i.x.of && !(this.av(i.x.of).f & O) && !this.av(i.x.of).o.length); }
  // other code relies on the check even when the value is unused
  checked(i) { return this.fast && this.v.checks.has(i) && (i.uses.length > 0 || this.early.has(i)); }
  known(i) { return this.isConst(i) && !this.checked(i); }
  // whether the general version may do it once more after the fast one did it
  again(i) {
    if (i.op === 'makeenv' || this.c.ssa.none.has(i)) return true;
    if (i.op === 'br' || i.op === 'jmp' || i.op === 'toprim' && this.v.checks?.has(i)) return true;
    if (i.op === 'getelem' && buffers(this.av(i.a[0]))) { const k = this.av(i.a[1]); if (!(k.f & ~(NUM | NZ)) && !k.o.length) return true; }
    if (i.op === 'bin' && this.av(i).f & S && !this.unmade(i) || this.c.appends?.has(i)) return false;
    if (isIter(i)) return this.iterAgain(i);
    return (AGAIN.has(i.op) || onlyLooks(i)) && !this.acts(i, true);
  }
  // whether the general version may have to go on from here, also for typed arrays that ask their buffer for their length
  leaves(i) { return this.v.checks.has(i) || (i.op === 'getelem' || i.op === 'setelem') && buffers(this.av(i.a[0])) !== null && !within(this.av(i.a[0]), this.av(i.a[1])); }
  // checks share a way out when everything between them may be done again: back to where that starts
  findStarts() {
    const ends = [];
    this.findLoops();
    this.starts = new Map();
    for (const b of this.c.ssa.blocks) if (this.v.reach[b.id]) {
      const from = b.preds.filter((p, k) => this.v.edges[b.first + k]).map(p => this.depths[p.id] > this.depths[b.id] ? undefined : ends[p.id]);
      let start = from.every(x => x === from[0]) ? from[0] : undefined;
      for (const i of b.ins) {
        if (i.op !== 'jmp') start ??= i;
        if (this.leaves(i)) this.starts.set(i, start);
        if (!this.again(i)) start = undefined;
      }
      ends[b.id] = start;
    }
  }
  mark() {
    const used = new Set(), handed = this.handed = new Set();
    const need = i => {
      const stack = [ i ];
      while (stack.length) {
        const i = stack.pop();
        if (used.has(i)) continue;
        used.add(i);
        const operand = x => { if (!(this.av(x) instanceof AV) || !(this.isConst(x) || isBot(this.av(x)))) stack.push(x); };
        if (i.op === 'phi') i.a.forEach((x, n) => { if (this.v.edges[i.b.first + n]) operand(x); });
          else if (!this.isConst(i) || this.effect(i)) this.operandsOf(i).forEach(operand);
        if (this.fast && this.leaves(i)) for (const at of this.again(i) || !this.v.checks.has(i) ? [ this.starts.get(i) ] : [ this.starts.get(i), i ]) for (const x of this.slow.liveAt(at, false)) { handed.add(x); operand(x); }
      }
    };
    for (const i of this.c.ssa.instrs) if (this.v.reach[i.b.id] && this.effect(i)) need(i);
    this.used = used;
  }
  after(i) { return i.op === 'call' || i.op === 'callm' || i.op === 'rt' && i.x.name === 'iternext'; }

  liveOut() {
    if (this.out) return this.out;
    const { blocks } = this.c.ssa;
    const env = x => { const d = this.av(x); return !(d instanceof AV) && (x.op === 'env' || !d || !this.layout.dynamic(d) || this.c.ssa.none.has(x)); };
    const tracked = x => this.used.has(x) && !env(x) && !(this.av(x) instanceof AV && (this.isConst(x) || isBot(this.av(x))));
    this.tracked = tracked;
    const ins = this.liveIn = blocks.map(() => new Set());
    this.out = blocks.map(() => new Set());
    if (this.c.ssa.ops.has('trypush')) this.catches = new Map(blocks.filter(b => b.last().op === 'trypush').map(b => [ b.last().x, b.succs[1] ]));
    for (let changed = true; changed;) {
      changed = false;
      for (let n = blocks.length - 1; n >= 0; n--) {
        const b = blocks[n];
        if (!this.v.reach[n]) continue;
        const live = this.out[n];
        for (const s of b.succs) {
          if (!this.v.reach[s.id]) continue;
          for (const x of ins[s.id]) live.add(x);
          s.preds.forEach((p, k) => { if (p === b && this.v.edges[s.first + k]) for (const phi of s.phis) if (this.used.has(phi) && tracked(phi.a[k])) live.add(phi.a[k]); });
        }
        this.caught(b.last(), live);
        const set = new Set(live);
        for (let k = b.ins.length - 1; k >= 0; k--) this.step(b.ins[k], set);
        for (const x of this.entering?.get(b) ?? []) if (tracked(x)) set.add(x);
        for (const p of b.phis) set.delete(p);
        if (set.size !== ins[n].size) { ins[n] = set; changed = true; }
      }
    }
    return this.out;
  }
  // what views and tests before loops are made of has to be there too when a loop is entered after a wait, or in the next piece
  findEntering() {
    if (!this.c.fn.generator && !this.c.fn.async && !this.inPieces()) return;
    const all = this.entering = new Map(this.tested);
    for (const { header, own } of new Set(this.views.values())) all.set(header, [ ...all.get(header) ?? [], ...[ ...own.values() ].flatMap(({ base: x }) => x.variable ? x.a : [ x ]) ]);
    this.out = null;
  }
  // in a try block, what its handler uses
  caught(i, set = new Set()) {
    if (this.catches) for (const t of tries(this.c.ssa).get(i)) for (const x of this.liveIn[this.catches.get(t).id]) set.add(x);
    return set;
  }
  step(i, set) {
    if (i.op === 'trypop') { this.caught(i, set); return; }
    if (this.folded.has(i)) return;
    set.delete(i);
    if (!this.used.has(i) || this.isConst(i) && !this.effect(i)) return;
    const need = x => { if (this.folded.has(x)) x.a.forEach(need); else if (this.tracked(x)) set.add(x); };
    for (const x of this.operandsOf(i)) need(x);
  }
  liveAt(i, after) {
    const set = new Set(this.liveOut()[i.b.id]), l = i.b.ins;
    for (let k = l.length - 1; l[k] !== i; k--) this.step(l[k], set);
    if (after) { set.delete(i); } else this.step(i, set);
    return [ ...set ];
  }

  line(s) {
    if (this.homes && s.includes('LOCAL(')) s = this.pointers(s);
    if ((s.includes('pack(') || s.includes('pk_')) && PACKED.test(s)) s = tidy(s);
    if (s.startsWith('if ((')) s = s.replace(/^if \(\((\w+ [=!]= \w+)\)\)/, 'if ($1)');
    while (s.includes('\x01Q')) {
      const n = /\x01Q(\d+)\x01/.exec(s)[1];
      s = s.replaceAll(`\x01Q${n}\x01`, this.realmValue(this.em.realmRefs[n]));
    }
    this.count++;
    this.lines.push(s);
  }
  flush() {
    this.count++;
    if (!this.lines.length) return;
    this.f.body.push({ text: this.lines.join('\n'), ...this.part });
    this.lines = [];
  }
  // what follows is in try block within, and only reached through the handlers of behind
  enters(within, behind) {
    if (!this.part || within === this.part.within && String(behind) === String(this.part.behind)) return;
    this.flush();
    this.part = { within, behind };
  }
  // bare instead when nothing is thrown in try block n
  unless(n, bare, lines) {
    if (this.part) this.flush();
    for (const l of lines) this.line(l);
    if (!this.part) return;
    this.f.body.push({ text: this.lines.join('\n'), bare, of: n, ...this.part });
    this.lines = [];
  }
  // blocks only reached through handlers: those of which try blocks
  handling() {
    const out = new Map(), { blocks } = this.c.ssa;
    for (const p of blocks) if (p.ins.at(-1)?.op === 'trypush') {
      const seen = new Set([ blocks[0] ]);
      for (const b of seen) for (const x of b === p ? [ b.succs[0] ] : b.succs) if (x.preds.some((y, n) => y === b && this.v.edges[x.first + n])) seen.add(x);
      for (const b of blocks) if (!seen.has(b)) out.set(b, [ ...out.get(b) ?? [], p.ins.at(-1).x.n ]);
    }
    return out;
  }
  temp(ctype, code) {
    const t = 'x' + this.temps++;
    this.line(`${ctype} ${t} = ${code};`);
    return t;
  }

  exit(i, raw = null) {
    if (this.plainly) return this.fall(i);
    const after = raw !== null;
    if (!after) i = this.starts.get(i);
    let n = this.exits.findIndex(e => e.i === i && e.after === after);
    if (n === -1) n = this.exits.push({ i, after, live: this.slow.liveAt(i, after), raw }) - 1;
    return `goto Lx${n};`;
  }

  // whether it only goes on here when it is a number
  asksNumber(i) {
    if (!this.fast || !this.v.checks.has(i) || this.early.has(i) || !this.used.has(i) || this.homes?.has(i) || this.rep(i) === 'x') return false;
    const av = this.av(i);
    return !(av.f & ~(NUM | NZ)) && !av.o.length;
  }

  assign(i, raw) {
    if (this.homes?.has(i)) { if (raw.effect) this.line(raw.code + ';'); return; }
    const checks = this.fast && this.v.checks.has(i) && !this.early.has(i);
    if (!checks && raw.av && raw.rep !== 'x' && this.used.has(i)) { const av = this.av(i); if (av instanceof AV && !isBot(av) && av !== raw.av && join(av, raw.av) !== av && join(raw.av, av) === raw.av) raw = { ...raw, av }; }
    if (raw.rep === 'jv') raw = { ...raw, rep: 'box', code: `${packer(raw.av)}(${raw.code})` };
    if (!this.used.has(i)) { if (raw.effect) this.line(raw.code + ';'); return; }
    const av = this.av(i), rep = this.rep(i);
    if (this.known(i) || rep === 'x') { if (raw.effect) this.line(raw.code + ';'); return; }
    if (this.hit(i)) { if (raw.hit !== this.hitAt(i)) this.line(`v${i.id} = ${raw.hit};`); return; }
    const check = checks && join(av, raw.av) !== av;
    if (check) {
      const none = av.f & U && av.f & NUM, after = (this.after(i) || !!raw.done) && !this.again(i);
      const char = raw.rep === 'box' && this.char(i), n = char && this.temp('int', this.charOf(raw.code));
      // what isn't packed yet is tested without
      const { real } = raw, own = raw.rep === 'box' && !char ? bare(raw.code) : null, pair = own && (/^\w+$/.test(own) ? own : this.temp('jsval', own)), pack = av => `${packer(av)}(${pair})`;
      const t = char ? this.textOf(i, n) : real ? raw.code : pair ? pack(raw.av) : this.temp(CTYPE[raw.rep], raw.code);
      const to = this.slow.rep(i), toAv = this.slow.av(i);
      const out = after ? this.exit(i, { av: toAv, rep: to, code: 'r' + i.id }) : this.exit(i);
      if (after && to !== 'x') (this.results ??= new Map()).set(i, to);
      const set = s => { if (!this.isConst(i)) this.set(i, s); };
      const leave = after && to !== 'x' ? `{ r${i.id} = ${this.em.conv({ ...raw, code: t }, to, this.slow.told(i))}; ${out} }` : out;
      if (intish(av)) {
        const wide = av.hi >= 2 ** 31 || av.lo < -(2 ** 31), known = !(raw.av.f & D) && raw.av.lo >= av.lo && raw.av.hi <= av.hi;
        const minus = d => this.c.nz?.[i.id] ? ` || BD(${d}) == 1ull << 63` : '', other = pair ? `!JISNUM(${pair}) || ` : '';
        // where the general version knows less about the lower end
        const below = n => av.lo > -(2 ** 31) && !(raw.av.lo >= av.lo) && !(this.slow.av(i).lo >= av.lo) ? ` || ${n} < ${av.lo}` : '';
        // the integer in a double, or a way out
        const whole = d => {
          if (known || wide) {
            this.line(`if (UNLIKELY(${other}${known ? `${d} != ${d}` : `!(${d} >= ${cnum(Math.max(av.lo, -(2 ** 53)))} && ${d} <= ${cnum(Math.min(av.hi, 2 ** 53))}) || (double)(i64)${d} != ${d}`}${minus(d)})) ${leave}`);
            return { av, rep: wide ? 'i64' : 'i32', code: `(${wide ? 'i64' : 'int'})${d}` };
          }
          const n = this.temp('int', `d2x(${d})`);
          this.line(`if (UNLIKELY(${other}(double)${n} != ${d}${below(n)}${minus(d)})) ${leave}`);
          return { av, rep: 'i32', code: n };
        };
        if (raw.rep === 'ti') this.line(`if (UNLIKELY(!${/^(M\((?!\w+, LOCAL)|\(\(struct)/.test(raw.code) ? 'ISIM' : 'ISI'}(${t})${below(`(int)${t}`)})) ${leave}`);
          else if (raw.rep === 'f64' || raw.rep === 'box') {
            const d = real ?? (raw.rep === 'box' ? this.temp('double', `UD(${t})`) : t), n = whole(d);
            set(rep === 'f64' ? d : this.em.conv(n, rep, av));
            return;
          }
          else if (raw.rep === 'i64') { if (rep === 'i32' || rep === 'ti') this.line(`if (UNLIKELY(${t} != (int)${t}${below(t)})) ${leave}`); }
          else if (raw.rep !== 'i32') { this.line(leave); return; }
          else if (below(t)) this.line(`if (UNLIKELY(${below(t).slice(4)})) ${leave}`);
        set(raw.rep === 'ti' ? rep === 'ti' ? t : this.em.conv({ av, rep: 'i32', code: `(int)${t}` }, rep, av) : this.em.conv({ av: raw.av, rep: raw.rep, code: t }, rep, av));
        return;
      }
      if (av.f === S && !av.o.length) {
        this.line(`if (UNLIKELY(${char ? `${n} == -1` : `!ISSTR(${t})`})) ${leave}`);
        set(this.em.conv({ av, rep: 'box', code: pair ? pack(av) : t }, rep, av));
        return;
      }
      if (!(av.f & ~(none ? NUM | NZ | U : NUM | NZ)) && (pair || raw.av.f & ~(NUM | NZ | U) || raw.av.o.length)) {
        if (raw.rep !== 'box') { this.line(leave); return; }
        if (real) {
          this.line(`if (UNLIKELY(!porf_is_num(${real}))) ${leave}`);
          set(this.em.conv({ av: NUMBER, rep: 'f64', code: real }, rep, av));
          return;
        }
        this.line(`if (UNLIKELY(!ISNUM(${t})${none ? ` && ${t} != JV_UNDEFINED_BITS` : ''})) ${leave}`);
        set(this.em.conv({ av: none ? av : NUMBER, rep: 'f64', code: `${none ? 'UDU' : 'UD'}(${t})` }, rep, av));
        return;
      }
      if (!(av.f & U) && raw.av.f & U) {
        if (raw.rep === 'ref') this.line(`if (UNLIKELY(${t} == UNDEF)) ${leave}`);
          else if (raw.rep === 'box') this.line(`if (UNLIKELY(${t} == JV_UNDEFINED_BITS)) ${leave}`);
          else if (raw.rep === 'f64') this.line(`if (UNLIKELY(BD(${t}) == UNDEF_N)) ${leave}`);
          else if (raw.rep === 'ti') this.line(`if (UNLIKELY(${t} == UNDEF_N)) ${leave}`);
      }
      set(this.em.conv({ ...raw, code: t }, rep, this.told(i)));
      return;
    }
    if (this.isConst(i)) { if (raw.effect) this.line(raw.code + ';'); return; }
    this.set(i, this.em.conv(raw, rep, this.told(i)));
  }

  findLoops() {
    const { blocks } = this.c.ssa, reach = b => this.v.reach[b.id];
    const loops = this.loops = new Map();
    for (const h of blocks) if (reach(h)) for (const p of h.preds) {
      if (p.id < h.id || !reach(p)) continue;
      const set = loops.get(h) ?? new Set([ h ]), work = [ p ];
      while (work.length) { const b = work.pop(); if (!set.has(b)) { set.add(b); work.push(...b.preds.filter(reach)); } }
      loops.set(h, set);
    }
    this.depths = loops.size === 0 ? NO_LOOPS : new Uint16Array(blocks.length);
    for (const set of loops.values()) for (const b of set) this.depths[b.id]++;
  }
  // loops where nothing else can touch an array keep its length and elements in variables
  findViews() {
    this.views = new Map(); // region header to its views, and block to the ones there
    if (this.entries) return;
    const { loops } = this;
    const simple = av => !(av.f & (S | ARGS | O | BIG | SYM)) && !av.o.length;
    const typed = av => !(av.f & (O | BIG | SYM)) && av.o.every(isTyped);
    // these call nothing
    const plain = (x, c) => x.kind === 'native' && (/^(Math\.|BigInt\.as)/.test(x.native) || c.kind === 'host' && /^DataView\.prototype\.[gs]et/.test(x.native));
    const turns = (x, args) => (x.native === 'BigInt' || x.native === 'Number' && args.length === 1 && onlyBig(args[0])) && args.every(primitive);
    // unknown values indexed by numbers are often bytes, checked before the loop
    const hopes = (i, set) => {
      const base = this.viewBase(i.a[0], i), av = this.av(base), k = this.av(i.a[1]);
      return av instanceof AV && !(av.f & ARGS) && !av.o.some(x => holdsBigs(x.type)) && ((av.f & O) !== 0 || av.o.some(x => x.kind === 'host' && x.type in ELEMENTS)) && !buffers(av) && this.steady(base, set) && !this.isConst(base) && (base.variable || this.used.has(base)) && !(k.f & ~(NUM | NZ)) && (k.f & NUM) !== 0 && !k.o.length &&
        !this.appendOf(i);
    };
    const primitive = av => !(av.f & (O | ARGS)) && !av.o.length;
    const quiet = (i, set) => {
      if (onlyLooks(i)) return !this.early.get(i)?.runs;
      if (isIter(i)) return this.iterQuiet(i);
      if (this.c.ssa.none.has(i) || this.resized(i) || i.op === 'rt' && i.x.name === 'gap') return true;
      // nothing that was there changes
      if (this.makes(i)) return i.op.endsWith('env') || isTyped(this.av(i).o[0]);
      switch (i.op) {
        case 'call': {
          const of = this.computes(i);
          if (of === 'maybe') (this.shaky ??= new Set()).add(i);
          return of !== 'no';
        }
        case 'tdz': case 'const': case 'phi': case 'env': case 'envof': case 'param': case 'this': case 'jmp': case 'br': case 'refine': case 'getvar': case 'setvar': case 'getmem': case 'setmem': case 'ret': case 'throw': return true;
        case 'toprim': case 'typeof': return true;
        case 'global': return this.isConst(i) && this.a.keepsGlobal(i.x.name ?? i.x);
        case 'un': return i.x === '!' || primitive(this.av(i.a[0]));
        case 'bin': return /^[!=]==$/.test(i.x) || i.a.every(x => primitive(this.av(x)));
        case 'getprop': if (buffers(this.av(i.a[0])) && sized(this.a, this.av(i.a[0]), i.x)) return true; return typed(this.av(i.a[0])) && !this.accessible(this.av(i.a[0]), i.x);
        case 'setprop': return typed(this.av(i.a[0])) && !this.accessible(this.av(i.a[0]), i.x) && !this.arrays(this.av(i.a[0])).length;
        case 'getelem': case 'setelem': { if (hopes(i, set)) return true; const v = this.av(i.a[0]); if (buffers(v)) return !((k => k.f & ~(NUM | NZ | U) || k.o.length)(this.av(i.a[1]))) && (i.op === 'getelem' || (buffers(v).some(holdsBigs) ? onlyBig : primitive)(this.av(i.a[2]))); return !(v.f & S) && typed(v) && v.o.every(x => x.kind === 'array' && (isBot(x.extra.av) || (k => !(k.f & ~(NUM | NZ)) && !k.o.length)(this.av(i.a[1])))) && simple(this.av(i.a[1])); }
        case 'in': { const { f, o } = this.av(i.a[1]); return !f && o.length > 0 && o.every(x => x.kind === 'array' && isTyped(x)) && this.a.numbers(this.av(i.a[0])); }
        case 'callm': return this.computes(i) === 'yes' || i.x.key === 'isArray' && this.onlyNative(i, 'isArray', 'Array.isArray') || this.bytesMaybe(i) !== null && this.bytesBase(i, set, true) !== null;
      }
      return false;
    };
    const calm = [ ...loops ].filter(([ , set ]) => [ ...set ].every(b => b.ins.every(i => !this.v.vals[i.id] || quiet(i, set)))).sort((x, y) => y[1].size - x[1].size);
    this.findFresh(calm);
    this.addViews(this.views, calm, hopes);
    const loose = this.plainLoops(quiet);
    if (!loose.length) return;
    const { views } = this;
    this.views = this.plain = new Map();
    this.addViews(this.plain, loose, null);
    this.views = views;
  }
  // hopes: null for plain copies
  addViews(views, loops, hopes) {
    const nameOf = base => base.op !== 'getvar' || base.variable || this.isConst(base) ? base.id : base.id + 'v';
    for (const [ h, set ] of loops) {
      const around = views.get(h) ?? null, list = new Map(), had = base => around?.list.has(base), id = hopes ? h.id : h.id + 'p';
      for (const b of set) for (const i of b.ins) {
        const sure = i.op === 'callm' && this.bytesOf(i) !== null;
        if (sure || hopes && i.op === 'callm' && this.bytesMaybe(i)) {
          const base = this.bytesBase(i, set, !sure), key = base && bytesKey(base);
          if (!base || had(key)) continue;
          let x = list.get(key);
          if (!x) { const name = `${id}_${nameOf(base)}b`; list.set(key, x = { n: 'n' + name, p: 'q' + name, m: null, key, base, kind: 'DataView', bytes: true, w: null, hope: false }); }
          if (!sure) x.hope = true;
          if (i.x.key[0] === 's') x.w ??= 'm' + x.n.slice(1);
          continue;
        }
        const any = hopes ? null : this.plainBase(i, h, set);
        if (any) {
          if (!had(any) && !list.has(any)) list.set(any, { n: `n${id}_${nameOf(any)}`, p: `q${id}_${nameOf(any)}`, m: null, base: any, kind: null, any: true, after: this.steadies.get(h).all.has(any) ? any : null, open: false });
          if (i.op === 'setelem') (around?.list.get(any) ?? list.get(any)).open = true;
          continue;
        }
        const over = this.countedOver(i) ?? (i.op !== 'setprop' ? this.resized(i) : null);
        if (!over && i.op !== 'getelem' && i.op !== 'setelem' || i.op === 'getelem' && !this.used.has(i)) continue;
        const base = this.viewBase(over ?? i.a[0], i), av = this.av(base), k = over ? NUMBER : this.av(i.a[1]), hope = !over && !had(base) && !!hopes?.(i, set);
        if (had(base)) continue;
        if (!hope && (!this.steady(base, set) || !(av instanceof AV) || av.f & ~NIL || !av.o.length || k.f & ~(NUM | NZ) || !(k.f & NUM) || k.o.length)) continue;
        const known = hope && av.o.filter(x => x.kind === 'host' && x.type in ELEMENTS), kinds = hope ? [ known.length === 1 ? known[0].type : 'Uint8Array' ] : buffers(av);
        if (!this.isConst(base) && !base.variable && (!this.used.has(base) || this.hit(base)) || (kinds ? kinds.length > 1 : this.rep(base) !== 'ref')) continue;
        if (!list.has(base)) list.set(base, { n: `n${id}_${nameOf(base)}`, p: `q${id}_${nameOf(base)}`, m: null, base, kind: kinds?.[0] ?? null, hope, code: this.isConst(base) && !kinds ? this.em.literal(av, 'ref') : null });
      }
      for (const x of list.values()) if (x.bytes && x.hope) x.w = x.n;
      if (!list.size && hopes) continue;
      const ints = new Map();
      for (const b of set) for (const i of b.ins) {
        const over = i.op !== 'getelem' && i.op !== 'setelem' ? i.op === 'rt' && i.x.name === 'itervalue' && this.countedOver(i) : i.a[0];
        if (!over || !this.v.vals[over.id]) continue;
        for (const x of this.arrays(this.av(over))) {
          const g = this.layout.group(x.elem);
          if (this.layout.repOf(g) !== 'ti') continue;
          if (i.op === 'setelem' ? !this.whole(this.av(i.a[2])) : !this.used.has(i) || !(this.fast && this.v.checks.has(i) && intish(this.av(i)))) ints.set(g, false);
            else if (!ints.has(g)) ints.set(g, true);
        }
      }
      for (const [ base, x ] of list) if (!x.kind && !x.any) { const g = this.layout.group(this.arrays(this.av(base))[0].elem); if (ints.get(g)) x.m = `m${id}_${nameOf(base)}`; }
      // small loops are written twice, the second copy handles out of bounds
      let size = 0;
      for (const b of set) size += b.ins.length;
      const hope = !!around?.hope || [ ...list.values() ].some(x => x.hope);
      const checks = hope || [ ...set ].some(b => b.ins.some(i => this.v.vals[i.id] && (/^[gs]etelem$/.test(i.op) ? !this.inRange(i) : this.countedOver(i) || i.op === 'callm' && this.bytesOf(i))));
      const region = { header: h, set, own: list, list: around ? new Map([ ...around.list, ...list ]) : list, around, twice: !hopes || (around ? around.twice : checks && size < 400), hope, keeps: [ ...set ].some(b => b.ins.some(i => this.v.vals[i.id] && (hopes ? this.allocates(i) : this.plainMakes(i)))), steady: hopes ? null : this.steadies.get(h) };
      for (const b of set) views.set(b, region);
    }
    // what gets longer or shorter, also by stores to what has no view
    for (const [ b, { list } ] of views) for (const i of b.ins) if (this.v.vals[i.id]) {
      const of = this.resized(i), own = of && list.get(this.viewBase(of, i));
      if (!of && (i.op !== 'setelem' || this.inRange(i) || this.viewOf(i))) continue;
      const less = of && i.x.name !== 'push' && i.x.key !== 'push';
      if (own && !less) own.c = 'c' + own.n.slice(1);
      for (const x of [ ...own ? [ own ] : [], ...this.others(of ?? i.a[0], i) ]) { x.grows = true; x.m = null; if (less) x.shrinks = true; }
    }
  }
  // something new, without running any code of the program
  makes(i) { return /^(object|array|closure|regexp|(new|make|copy)env)$/.test(i.op) || i.op === 'rt' && i.x.name === 'room'; }
  // for what loops make, a variable with where the next one of that size probably goes
  findFresh(loops) {
    this.fresh = new Map();
    for (const [ h, set ] of loops) if (!this.fresh.has(h)) {
      const sizes = new Map(), loop = { header: h, set, sizes };
      for (const b of set) for (const i of b.ins) if (this.v.vals[i.id] && this.makes(i)) {
        const n = this.takes(i) + 15 & ~15;
        if (n && n <= 256) sizes.set(n, `a${h.id}_${n}`);
      }
      if (sizes.size) for (const b of set) this.fresh.set(b, loop);
    }
  }
  // whether a loop after it fills the new list i
  gathers(i) {
    return i.uses.some(u => u.a[0] === i && /^(rt|callm)$/.test(u.op) && (u.x.name ?? u.x.key) === 'push' && this.v.vals[u.id] && this.depths[u.b.id] > this.depths[i.b.id]);
  }
  // the size of what i makes, 0 when that takes another way
  takes(i) {
    const env = i.op.endsWith('env'), c = env ? this.a.rootEnv(this.av(i)) : this.av(i).o[0];
    if (env) return this.layout.dynamic(c) && !this.c.ssa.none.has(i) ? c.size : 0;
    if (c.kind !== 'array') return this.homes?.has(i) ? 0 : c.size;
    const filled = this.gathers(i);
    return i.op === 'rt' ? this.blockOf(c, 0, true) : !filled && this.sameLists(c, i.a.map(x => this.av(x))) ? c.size : this.blockOf(c, i.a.length, undefined, filled);
  }
  guesses(from, to) {
    const loop = this.fresh?.get(to);
    if (loop?.header !== to || loop.set.has(from)) return '';
    this.em.needs(NEXT);
    return [ ...loop.sizes ].map(([ n, name ]) => `${name} = NEXT_AT(${n}); `).join('');
  }
  nextOf(size) {
    const name = this.fresh?.get(this.at?.b)?.sizes.get(size + 15 & ~15);
    if (name) this.em.needs(NEXT);
    return name;
  }
  newBlock(size) { const next = this.nextOf(size); return next ? `ALLOC_NEXT(${size}, &${next})` : `ALLOC(${size})`; }
  // a new one of that class
  newOne(c, to) { this.line(this.nextOf(c.size) ? `${to} = ${this.newBlock(c.size)}; SETCID(${to}, ${c.cid});${this.em.starting(c, to)}` : `${to} = ${this.em.allocator(c)}();`); }
  // whether the collector may run meanwhile
  allocates(i) {
    if (this.makes(i) || this.resized(i)) return true;
    if (i.op === 'setelem') return !this.inRange(i);
    return /^(bin|un|call|callm|rt)$/.test(i.op) && [ i, ...i.a ].some(x => (this.av(x)?.f & (S | BIG | O)) !== 0);
  }
  // while a loop runs, C may only have an address in a list's elements: the collector finds the list by it, but not when it's the one behind the last
  alive(from, to) {
    let s = '';
    for (let r = this.views.get(from); r && !r.set.has(to); r = r.around) if (r.keeps) for (const x of new Set([ ...r.own.values() ].map(x => x.base))) {
      const v = this.baseVal(x);
      if (this.layout.isConst(v.av)) continue;
      this.em.needs(KEEP);
      s += `KEEP(${v.rep === 'ref' ? v.code : this.em.conv(v, 'box')}); `;
    }
    return s;
  }
  // the known list that i makes longer or shorter, when it does nothing else
  resized(i) {
    const { op, x } = i;
    if (op === 'callm' ? x.key !== 'push' && x.key !== 'pop' && x.key !== 'shift' : op === 'rt' ? x.name !== 'push' : op !== 'setprop' || x !== 'length') return null;
    const av = this.av(i.a[0]);
    if (!(av instanceof AV) || av.f & ~NIL || !av.o.length || !av.o.every(x => x.kind === 'array' && isTyped(x))) return null;
    if (op === 'callm' ? !this.onlyNative(i, x.key, `Array.prototype.${x.key}`) : op === 'setprop' && (k => k.f & ~(NUM | NZ) || k.o.length)(this.av(i.a[1]))) return null;
    return i.a[0];
  }
  dominates(x, y) {
    if (x === y) return true;
    let dom = this.dom;
    if (!dom) {
      const { blocks } = this.c.ssa;
      dom = this.dom = new Int32Array(blocks.length).fill(-1);
      dom[0] = 0;
      for (let changed = true; changed;) {
        changed = false;
        for (const b of blocks) {
          if (b.id === 0 || !this.v.reach[b.id]) continue;
          let s = -1;
          b.preds.forEach((p, n) => {
            if (!this.v.edges[b.first + n] || dom[p.id] < 0) return;
            let q = p.id;
            if (s < 0) s = q;
            while (s !== q) if (s > q) s = dom[s]; else q = dom[q];
          });
          if (s >= 0 && dom[b.id] !== s) { dom[b.id] = s; changed = true; }
        }
      }
    }
    if (dom[y.id] < 0) return false;
    let n = y.id;
    while (n > x.id) n = dom[n];
    return n === x.id;
  }
  whole(av) { return av.f === I && !av.o.length && av.lo >= -(2 ** 31) && av.hi < 2 ** 31; }
  // what v is when i uses it: a variable that still holds what was read, or the value itself
  viewBase(v, i) {
    v = sourceOf(v);
    // the same in each round, only looked at on the way
    if (v.op === 'phi') {
      const x = origin(v), from = this.av(x), av = this.av(v);
      if (x !== v && from instanceof AV && !(from.f & ~(av.f | NIL)) && from.o.length === av.o.length) v = x;
    }
    const known = this.isConst(v), one = known && (this.av(v).inst ?? this.av(v).o[0]?.single), own = v.op === 'this';
    if (!one && (known || !own && (v.op !== 'getvar' || !this.stillHolds(v, i)))) return v;
    const key = one || (own ? 'this' : `${v.x.id} ${v.a[0].id}`), x = (this.reads ??= new Map()).get(key) ?? (one ? v : { ...v, variable: true });
    this.reads.set(key, x);
    return x;
  }
  steady(base, set) {
    if (this.isConst(base) || base.op === 'this') return true;
    if (!base.variable) return !set.has(base.b);
    return !(set.has(base.a[0].b) && this.layout.dynamic(this.a.rootEnv(this.av(base.a[0])))) && ![ ...set ].some(b => b.ins.some(i => i.op === 'setvar' && i.x === base.x));
  }
  baseVal(base) {
    if (base.op === 'rt' && base.x.name === 'getiter') return { av: OBJECT, rep: 'box', code: this.iterFor(base).of };
    if (!base.variable) return this.val(base);
    if (base.op === 'this') { const rep = this.rep(base); return { av: this.av(base), rep, code: this.em.conv(this.thisValue(), rep) }; }
    const { obj, slot } = this.variable(base.a[0], base.x);
    return { av: slot.av, rep: this.em.rep(slot), code: `M(${this.em.struct(slot)}, ${obj}, ${slot.off})` };
  }
  viewOf(i) {
    const list = this.views?.get(i.b)?.list;
    if (!list) return undefined;
    const base = this.viewBase(i.op === 'rt' ? this.goesOver(i.a[0]).base : i.a[0], i);
    return list.get(i.op === 'callm' && BYTES.test(i.x.key) ? bytesKey(base) : base);
  }
  // the one that has the length i asks for
  countedBy(i) { const v = this.viewOf(i); return v && (!v.kind || this.getsOwn(this.av(i.a[0]), i.x)) ? v : null; }
  // whether it asks how many elements there are
  asksCount(i) { return i.op === 'getprop' && (i.x === 'length' || i.x === 'byteLength' && buffers(this.av(i.a[0]))?.every(x => ELEMENTS[x].size === 1)) && this.used.has(i) && !this.known(i); }
  setViews(region, list = region.list) {
    return [ ...list.values() ].map(({ n, p, m, c, code, base, kind, hope, bytes, w, any, after, open }) => any ? after ? '' : this.plainView({ base, n, p, open }) : bytes ? this.bytesAt(base, n, p, w, hope) : (code ??= kind ? null : this.baseVal(base).code, kind) ? `{ const u64 b = ${this.em.conv(this.baseVal(base), 'box')}; ${n} = 0; ${p} = 0; if ((b >> 43) == (${hex(boxBits(this.em.hostType(kind)))} >> 43)) { const i32 l = BUFLEN(b); if (l > 0 && !PORF_VIEW_GONE(b)) { ${n} = (u32)l; ${p} = P(BUFELS(b), 0); } } }` : `if (${code} > 1) { ${n} = LEN(${code}); ${p} = P(ELS(${code}), 8);${m ? ` ${m} = arr_ints(ELS(${code}), ${n});` : ''}${c ? ` ${c} = CAP_ALONE(${code});` : ''} } else { ${n} = 0; ${p} = 0;${m ? ` ${m} = 0;` : ''}${c ? ` ${c} = 0;` : ''} }`).join(' ');
  }

  refresh(i) { const r = i && this.views?.get(i.b); if (r) this.line(this.setViews(r) + this.forget(i.b)); }
  // the views of others that may be the list x, which i changes
  others(x, i) {
    const list = this.views?.get(i.b)?.list;
    if (!list) return [];
    const of = this.arrays(this.av(x)), base = this.viewBase(x, i);
    return [ ...list.values() ].filter(v => !v.kind && v.base !== base && this.arrays(this.av(v.base)).some(c => of.includes(c)) && !this.differ(base, v.base));
  }
  // whether one of them is made after the other was there
  differ(x, y) {
    const isNew = i => !i.variable && (i.op === 'array' || i.op === 'rt' && i.x.name === 'room');
    const before = (x, y) => isNew(x) || this.isConst(x) || x.op === 'this' || !x.variable && (x.b === y.b ? x.b.ins.indexOf(x) < y.b.ins.indexOf(y) : this.dominates(x.b, y.b));
    return isNew(x) && before(y, x) || isNew(y) && before(x, y);
  }
  // the view of the list that i makes longer or shorter
  resizing(i) { const x = this.views?.get(i.b) && this.resized(i); return x ? this.views.get(i.b).list.get(this.viewBase(x, i)) : undefined; }
  // after i made a list longer or shorter: the views of others that may be the same one. own: its own too
  resize(i, own = false) {
    const list = this.others(i.a[0], i), view = own && this.resizing(i);
    if (view) list.push(view);
    return list.length ? ' ' + this.setViews(null, list) : '';
  }

  bytesOf(i) {
    const o = this.av(i.a[0]), m = BYTES.exec(i.x.key), num = x => x && !(this.av(x).f & ~(NUM | NZ)) && this.av(x).f !== 0 && !this.av(x).o.length;
    if (!m || i.x.general || o.f & ~NIL || !o.o.length || !o.o.every(x => x.kind === 'host' && x.type === 'DataView')) return null;
    if (o.o.some(x => this.a.lookup(x, i.x.key).o[0]?.native !== 'DataView.prototype.' + i.x.key)) return null;
    const set = i.x.key[0] === 's', le = i.a[set ? 3 : 2];
    if (holdsBigs(m[1] + 'Array') && (!(m[1] + 'Array' in ELEMENTS) || set && !(i.a[2] && onlyBig(this.av(i.a[2]))))) return null;
    return num(i.a[1]) && (!set || m[1][0] === 'B' || num(i.a[2])) && i.a.length <= (set ? 4 : 3) && (!le || !(this.av(le).f & (O | ARGS)) && !this.av(le).o.length) ? m[1] : null;
  }
  // the same where the object, the index or the value is only known to fit when it runs: the kind of what is asked for when it can
  bytesMaybe(i) {
    const { key } = i.x, type = BYTES.exec(key)?.[1];
    if (!type || this.em.main || i.a.length < (key[0] === 's' ? 3 : 2) || this.bytesOf(i) || this.awaited(i) || this.replaced('__DataView_prototype_' + key)) return null;
    const { f, o } = this.av(i.a[0]), [ x, v ] = i.a.slice(1).map(x => this.av(x)), big = type[0] === 'B';
    const has = x => { const m = x.kind === 'host' && x.type === 'DataView' && this.a.lookup(x, key); return m && ((m.f & O) !== 0 || m.o.some(y => y.native === 'DataView.prototype.' + key)); };
    return (f & O || o.some(has)) && !i.a.some(x => this.av(x).f & ARGS) && x.f & NUM && (!big || type + 'Array' in ELEMENTS) && (key[0] === 'g' || v.f & (big ? BIG : NUM)) ? type : null;
  }
  // what stands for the object of such a call in all rounds of a loop
  bytesBase(i, set, maybe) {
    const base = this.viewBase(i.a[0], i);
    return this.steady(base, set) && (this.isConst(base) || base.variable || this.used.has(base)) && !(maybe && this.hit(base)) ? base : null;
  }
  // none when the builtin has to look
  bytesAt(base, n, p, w, hope) {
    if (hope) return `{ const u64 b = ${this.em.conv(this.baseVal(base), 'box')}; ${n} = porf_view_bytes(b); ${p} = ${n} ? P(BUFELS(b), 0) : 0; }`;
    return `{ const u64 b = ${this.em.conv(this.baseVal(base), 'box')}; ${n} = 0; ${p} = 0;${w ? ` ${w} = 0;` : ''} if ((b >> 43) == (${hex(boxBits(TYPES.dataview))} >> 43)) { const i32* v = (const i32*)P(b, 0); const i32* f = (const i32*)P(v[1] - v[2] - 4, 0); if (v[0] > 0 && (i64)v[2] + v[0] <= f[0]) { ${n} = (u32)v[0]; ${p} = P(v[1], 4);${w ? ` if ((f[1] & 0x7fffffff) != 0x7ffffffe) ${w} = ${n};` : ''} } } }`;
  }
  bytesCall(i, o, type) {
    const set = i.x.key[0] === 's', size = parseInt(type.match(/\d+/)[0]) / 8, args = this.args(i, 1), little = args[set ? 2 : 1], used = this.used.has(i) && !this.known(i);
    if (!set && !used) return;
    let x = this.viewOf(i);
    if (!x?.bytes || set && !x.w) {
      const k = this.temps++;
      this.line(`u32 n${k}; char* p${k};${set ? ` u32 w${k};` : ''}`);
      x = { n: 'n' + k, p: 'p' + k, w: set ? 'w' + k : null };
      this.line(this.bytesAt(i.a[0], x.n, x.p, x.w));
    }
    const at = this.temp('i64', this.index(args[0])), fits = `(u64)${at} < ${set ? x.w : x.n} && (u64)${at} + ${size} <= ${set ? x.w : x.n}`;
    const go = () => this.bytesMove(i, type, `${x.p} + ${at}`, args);
    if (this.clean && x.base) { if (!this.safe.has(i)) this.line(`if (UNLIKELY(!(${fits}))) ${this.fall(i)}`); return go(); }
    this.line(`if (LIKELY(${fits})) {`);
    go();
    this.line('} else {');
    this.genericMethod(i, o, i.x.key, args, v => this.assign(i, v));
    this.line('}');
    if (set && used) this.assign(i, this.em.constV(undefined));
  }
  // what a method of DataView does with the bytes at p
  bytesMove(i, type, p, args) {
    const set = i.x.key[0] === 's', little = args[set ? 2 : 1], le = little ? `(${this.truth(little)})` : '0';
    if (set) return this.line(`porf_view_set${type}(${p}, ${type[0] === 'B' ? this.em.lowOf(args[1], 'bu') : type[0] === 'F' ? this.f64(args[1]) : `(u32)${this.int32(args[1])}`}, ${le});`);
    const { av, rep } = type[0] === 'F' ? { av: NUMBER, rep: 'f64' } : ELEMENTS[type + 'Array'];
    this.assign(i, { av, rep, code: `(${CTYPE[rep]})porf_view_get${type}(${p}, ${le})` });
  }
  // rest does what doesn't fit
  bytesTry(i, o, type, args, rest) {
    const { key } = i.x, set = key[0] === 's', big = type[0] === 'B', size = parseInt(type.match(/\d+/)[0]) / 8, used = this.used.has(i) && !this.known(i), [ x, v ] = args, view = this.viewOf(i);
    const b = view ? null : this.temp('u64', this.em.conv(o, 'box')), only = !(x.av.f & ~(NUM | NZ)) && !x.av.o.length, n = only && this.num(x), wide = n?.rep === 'i64';
    const at = this.temp(wide ? 'i64' : 'u32', wide || n?.rep === 'i32' ? n.code : `d2at(${n ? n.code : `UD(${this.em.conv(x, 'box')})`})`);
    // what has to be one of several kinds is looked at
    const to = set && !(big ? onlyBig(v.av) : !(v.av.f & (O | BIG | SYM)) && !v.av.o.length) ? this.temp('u64', this.em.conv(v, 'box')) : null;
    const fits = [ ...view && this.clean && this.safe.has(i) ? [] : [ ...wide ? [ `(u64)${at} < 1ull << 32` ] : [], `(u64)${at} + ${size} <= ${view ? view.n : `porf_view_bytes(${b})`}` ], ...to ? [ big ? `(${to} >> 43) == (${hex(boxBits(TYPES.bigint))} >> 43)` : `ISNUM(${to})` ] : [] ].join(' && ');
    const go = () => {
      this.bytesMove(i, type, `${view ? view.p : `P(BUFELS(${b}), 0)`} + ${at}`, to ? [ x, { av: big ? BIGINT : NUMBER, rep: 'box', code: to }, ...args.slice(2) ] : args);
      if (set && used) this.assign(i, this.em.constV(undefined));
    };
    if (this.clean) { if (fits) this.line(`if (UNLIKELY(!(${fits}))) ${this.fall(i)}`); return go(); }
    if (!set && !used) this.line(`if (UNLIKELY(!(${fits}))) {`);
    else {
      this.line(`if (LIKELY(${fits})) {`);
      go();
      this.line('} else {');
    }
    rest(b ? { ...o, rep: 'box', code: b } : o);
    this.refresh(i);
    this.line('}');
  }

  // also in functions called from there
  often(i) { return !this.em.main && (!!this.c.often || i !== null && this.repeats(i)); }
  repeats(i) { return this.depths !== NO_LOOPS && this.depths[i.b.id] > 0; }

  num(v) {
    if (v.index) return { av: LENGTH, rep: 'i32', code: `(int)${v.index}` };
    const av = toNumber(v.av);
    switch (v.rep) {
      case 'i32': case 'i64': case 'x': return v;
      case 'f64': return { av, rep: 'f64', code: v.code };
      case 'ti': return { av, rep: 'f64', code: `TD(${v.code})` };
      case 'b': return { av, rep: 'i32', code: v.code };
      case 'ref': {
        const k = constOf(av);
        if (k) return { av, rep: 'f64', code: cnum(k.v) };
        return { av, rep: 'f64', code: `(${v.code} ? NAN : 0.0)` };
      }
      case 'box': {
        const k = v.av.f & (BIG | SYM) ? null : constOf(av);
        if (k) return { av, rep: 'f64', code: cnum(k.v) };
        if (!(v.av.f & ~(U | NUM | NZ)) && !v.av.o.length) {
          const rep = valueRep(av, false);
          return rep === 'i32' || rep === 'i64' ? { av, rep, code: `(${CTYPE[rep]})UD(${v.code})` } : { av, rep: 'f64', code: `UD(${v.code})` };
        }
        return { av, rep: 'f64', code: v.slice ? this.withSlices(`slice_num(${v.slice})`) : `${v.av.f === S && !v.av.o.length ? 'str' : 'box'}_num(${v.code})` };
      }
      // throws
      case 'big': case 'bi': case 'bu': return { av, rep: 'f64', code: `box_num(${this.em.conv(v, 'box')})` };
    }
  }
  f64(v) { const n = this.num(v); return n.rep === 'f64' ? n.code : n.rep === 'x' ? '0.0' : constOf(n.av) ? cnum(constOf(n.av).v) : `(double)${n.code}`; }
  int32(v) {
    const n = this.num(v), k = v.av.f & (BIG | SYM) ? null : constOf(n.av);
    // first: where an integer equals 0.5, the constant isn't one
    if (k) return String(k.v | 0) === '-2147483648' ? '(-2147483647-1)' : String(k.v | 0);
    if (n.rep === 'i32') return n.code;
    if (n.rep === 'i64') return `(int)${n.code}`;
    if (n.rep === 'x') return '0';
    if (!(n.av.f & NAN) && n.av.lo >= -(2 ** 31) && n.av.hi <= 2 ** 31 - 1) return `(int)${n.code}`;
    return `d2i(${n.code})`;
  }
  str(v) {
    const k = constOf(v.av);
    if (k && typeof k.v !== 'symbol') return this.em.str(String(k.v));
    if (onlyBig(v.av)) return `porf_pack(porf_big_text(${this.em.conv(v, 'big')}, 10))`;
    if (v.av.f & (BIG | SYM)) return `${this.em.anyStr()}(${this.em.conv(v, 'box')})`;
    if (v.av.f & BOOL && !(v.av.f & ~BOOL) && !v.av.o.length) return `(${this.em.conv(v, 'b')} ? ${this.em.str('true')} : ${this.em.str('false')})`;
    if (v.rep === 'box') return v.av.f === S && !v.av.o.length ? v.code : `box_str(${v.code})`;
    if (v.rep === 'x') return 'EMPTY_B';
    if (v.rep === 'i32' || v.rep === 'i64') return `num_str((double)${v.code})`;
    if ((v.rep === 'f64' || v.rep === 'ti') && !(v.av.f & U)) return `num_str(${this.em.conv(v, 'f64')})`;
    return `box_str(${this.em.conv(v, 'box')})`;
  }
  truth(v) {
    if (!mayTrue(v.av)) return '0';
    if (!mayFalse(v.av)) return '1';
    if (v.char) return `(${v.char} >= 0)`;
    if (v.slice) return `(${v.slice}.n != 0)`;
    switch (v.rep) {
      case 'b': return v.code;
      case 'i32': case 'i64': case 'big': case 'bi': case 'bu': return `(${v.code} != 0)`;
      case 'ti': return this.truth({ ...v, rep: 'f64', code: `TD(${v.code})` });
      case 'f64': return v.av.f & (U | NAN) ? `({ double _x = ${v.code}; _x == _x && _x != 0; })` : `(${v.code} != 0)`;
      case 'ref': return `(${v.code} > 1)`;
      case 'box':
        if (!(v.av.f & ~(NIL | O)) && !(v.av.f & O)) return `!ISNIL(${v.code})`;
        if (!(v.av.f & ~(NIL | BOOL)) && !v.av.o.length) return `(${v.code} == (BOOL_B | 1))`;
        if (v.av.f === S && !v.av.o.length) return `((u32)${v.code} && SLEN(${v.code}))`;
        return `box_true(${v.code})`;
    }
    return '0';
  }
  // -1 or out of range when not an index
  index(v) {
    const n = this.num(v);
    if (n.rep === 'i32' || n.rep === 'i64') return `(i64)${n.code}`;
    if (n.rep === 'x') return '-1ll';
    return `d2idx(${n.code})`;
  }

  odd(v) { return (v.av.f & (O | BIG | SYM)) !== 0 || v.av.o.some(o => !isTyped(o)); }
  compare(op, a, b) {
    const eq = op[0] === '=' || op[0] === '!';
    const { em } = this;
    if (a.rep === 'x' || b.rep === 'x') return '0';
    if (localOf(a) || localOf(b)) return (a.code === b.code) === (op[0] === '=') ? '1' : '0';
    const near = (a.index || b.index ? this.compareKeys(op, a, b) : null) ?? (a.char || b.char ? this.compareChars(op, a, b) : null) ?? (a.slice || b.slice ? this.compareSlices(op, a, b) : null);
    if (near) return near;
    if (onlyBig(a.av) && onlyBig(b.av)) return this.bigCompare(op, a, b);
    if (!eq) {
      const strs = (a.av.f & S) !== 0 && (b.av.f & S) !== 0;
      if (!strs) {
        const x = this.num(a), y = this.num(b);
        if (x.rep !== 'f64' && y.rep !== 'f64') return `(${x.rep === y.rep ? '' : '(i64)'}${x.code} ${op} ${y.code})`;
        return `(${this.f64(a)} ${op} ${this.f64(b)})`;
      }
      if (constOf(a.av) && !constOf(b.av)) return this.compare((op[0] === '<' ? '>' : '<') + op.slice(1), b, a);
      const x = em.conv(a, 'box'), y = em.conv(b, 'box');
      // undefined is neither below nor above any
      if ([ a, b ].every(v => (v.av.f & ~(S | U)) === 0 && !v.av.o.length)) {
        const k = constOf(b.av)?.v, are = [ a, b ].map((v, n) => v.av.f & U ? `ISSTR(${n ? y : x}) && ` : '').join('');
        return `(${are}${k?.length === 1 && k < '\u0100' ? `str_cmp_char(${x}, ${k.charCodeAt(0)})` : `str_cmp(${x}, ${y})`} ${op} 0)`;
      }
      return op[0] === '<' ? `box_lt(${x}, ${y}, ${op.length - 1})` : `box_lt(${y}, ${x}, ${op.length - 1})`;
    }
    const only = (v, f) => !(v.av.f & ~f) && !v.av.o.length, not = op[0] === '!' ? '!' : '';
    // what is null or undefined isn't loosely equal to a text either
    const loose = op.length === 2 && !(only(a, S) && only(b, S | NIL) || only(b, S) && only(a, S | NIL));
    if (constOf(a.av) && !constOf(b.av)) [ a, b ] = [ b, a ];
    const nil = v => (v.av.f & ~NIL) === 0 && !v.av.o.length;
    if (nil(a) && !nil(b)) [ a, b ] = [ b, a ];
    if (nil(b) && (loose || constOf(b.av))) {
      const x = constOf(b.av)?.v;
      switch (a.rep) {
        case 'ref': return loose ? `(${a.code} ${not ? '>' : '<='} 1)` : `(${a.code} ${op[0]}= ${x === null ? 0 : 1})`;
        case 'box': return loose ? `${not}ISNIL(${a.code})` : `(${a.code} ${op[0]}= ${x === null ? 'NULL_B' : 'JV_UNDEFINED_BITS'})`;
        case 'f64': return x === null && !loose ? (not ? '1' : '0') : `(BD(${a.code}) ${op[0]}= UNDEF_N)`;
        case 'ti': return x === null && !loose ? (not ? '1' : '0') : `(${a.code} ${op[0]}= UNDEF_N)`;
      }
      return not ? '1' : '0';
    }
    const isNum = v => (v.av.f & ~(NUM | NZ)) === 0 && !v.av.o.length;
    const numU = v => (v.av.f & ~(NUM | NZ | U)) === 0 && !v.av.o.length;
    if ((isNum(a) && numU(b)) || (isNum(b) && numU(a))) {
      const x = this.num(a), y = this.num(b);
      if (x.rep !== 'f64' && y.rep !== 'f64') return `(${x.rep === y.rep ? '' : '(i64)'}${x.code} ${op[0]}= ${y.code})`;
      return `(${this.f64(a)} ${op[0]}= ${this.f64(b)})`;
    }
    if (a.rep === 'b' && b.rep === 'b' || a.rep === 'ref' && b.rep === 'ref' && !(loose && a.av.f & NIL && b.av.f & NIL)) return `(${a.code} ${op[0]}= ${b.code})`;
    const x = em.conv(a, 'box'), y = em.conv(b, 'box');
    const text = constOf(b.av)?.v;
    if (typeof text === 'string' && !loose && text.length <= 16 && !/[^\0-\xff]/.test(text)) {
      const word = s => hex([ ...s ].reduceRight((r, c) => r << 8n | BigInt(c.charCodeAt(0)), 0n)), n = text.length;
      const is = !n ? `SLEN(${x}) == 0` : n <= 8 ? `str_is(${x}, ${n}, ${word(text)})` : `str_is_long(${x}, ${y}, ${n}, ${word(text.slice(0, 8))}, ${word(text.slice(-8))})`;
      if (only(a, S)) return `${not}(${is})`;
      const w = this.wideCode(x);
      return w ? `${not}(ISSTR(${x}) && ${is.replace(x, `pk_obj(${w})`)})` : `${not}(ISSTR(${x}) && ${is})`;
    }
    if (!loose && only(a, S) && only(b, S)) return `${not}str_eq(${x}, ${y})`;
    const plain = f => [ a, b ].some(v => !(v.av.f & ~f) && v.av.o.every(isTyped));
    if (!loose && plain(NIL | BOOL)) return `(${x} ${op[0]}= ${y})`;
    // objects are only equal to themselves
    if (!loose && [ a, b ].some(v => !(v.av.f & ~(NIL | BOOL | SYM | O)))) return this.wideCode(x) || this.wideCode(y) ? `${not}jv_same(${unpacked(x, a.av)}, ${unpacked(y, b.av)})` : `(${x} ${op[0]}= ${y})`;
    if (loose && [ a, b ].every(v => !(v.av.f & ~NIL) && v.av.o.every(isTyped))) return `${not}(${x} == ${y} || (ISNIL(${x}) && ISNIL(${y})))`;
    if (!loose && isNum(b)) { const n = this.num(b); return `${not}(ISNUM(${x}) && UD(${x}) == ${n.rep === 'f64' ? n.code : `(double)${n.code}`})`; }
    const packed = x => this.wideCode(x) ? `pk_obj(${this.wideCode(x)})` : x;
    if (!loose && only(b, S)) return `${not}(ISSTR(${x}) && str_eq(${packed(x)}, ${y}))`;
    if (!loose && only(a, S)) return `${not}(ISSTR(${y}) && str_eq(${x}, ${packed(y)}))`;
    if (!loose) {
      if (this.wideCode(x) || this.wideCode(y)) return `${not}jv_seq(${unpacked(x, a.av)}, ${unpacked(y, b.av)})`;
      if (plain(NIL | BOOL | S)) return `${not}(${x} == ${y}${a.av.f & b.av.f & S ? ` || (ISSTR(${x}) && ISSTR(${y}) && str_eq(${x}, ${y}))` : ''})`;
      return `${not}box_seq(${x}, ${y})`;
    }
    return `${not}box_eq(${x}, ${y})`;
  }

  typeTest(i) {
    if (i.op !== 'bin' || !/^[!=]==?$/.test(i.x)) return null;
    const [ x, y ] = i.a, t = x.op === 'typeof' ? x : y.op === 'typeof' ? y : null;
    if (!t || t === x && y.op !== 'const' || t === y && x.op !== 'const' || this.isConst(t)) return null;
    const name = (t === x ? y : x).x;
    return typeof name === 'string' && /^(string|number|boolean|undefined|function|object|symbol|bigint)$/.test(name) ? { x: t.a[0], name } : null;
  }
  operandsOf(i) {
    if (i.op === 'rt' && (i.x.name === 'iterstep' || i.x.name === 'itervalue') && !this.counts(i.a[0])) return [ i.a[0] ];
    if (this.c.ssa.none.has(i) || i.op === 'ret' && this.c.mute) return [];
    if (this.readBefore(i)) return [ ...i.a, i.x.first ];
    if (i.op === 'makeenv') return this.layout.dynamic(this.av(i)) ? [ ...this.c.ssa.maybe.has(i.a[0]) ? [ i.a[0] ] : [], i.a[1], ...this.startsWith(i).map(([ , x ]) => x) ] : [];
    // what it was compared with is only for the analysis, and may be known on one of the ways here
    if (i.op === 'refine') return i.a.slice(0, 1);
    const t = this.typeTest(i);
    return t ? [ t.x ] : i.a;
  }
  // what the variables of an environment have when it is made
  startsWith(i) { return this.a.rootEnv(this.av(i)).slots.map(s => [ s, i.a[i.x.env.indexOf(s.binding) + 2] ]); }
  hasType(v, name) {
    if (localOf(v)) return name === 'object' ? '1' : '0';
    if (v.hit) return name === 'object' ? `(${v.hit}.s != 1)` : name === 'undefined' ? `(${v.hit}.s == 1)` : '0';
    if (v.slice) return name === 'string' ? '1' : '0';
    if (v.char) return name === 'string' ? `(${v.char} != -1)` : name === 'undefined' ? `(${v.char} == -1)` : '0';
    if (onlyBig(v.av)) return name === 'bigint' ? '1' : '0';
    const { av } = v, x = v.rep === 'x' ? 'JV_UNDEFINED_BITS' : this.em.conv(v, 'box');
    const funcs = av.o.filter(o => isTyped(o) && o.kind === 'func'), typed = av.o.filter(isTyped);
    switch (name) {
      case 'string': return `ISSTR(${x})`;
      case 'number': return `ISNUM(${x})`;
      case 'boolean': return `ISBOOL(${x})`;
      case 'undefined': return `(${x} == JV_UNDEFINED_BITS)`;
      case 'symbol': return `((${x} >> 43) == (${hex(boxBits(TYPES.symbol))} >> 43))`;
      case 'bigint': return `((${x} >> 43) == (${hex(boxBits(TYPES.bigint))} >> 43))`;
    }
    const odd = [];
    if (av.f & O || av.o.some(callsNothing)) odd.push(`CALLSNOTHING(${x})`);
    if (funcs.length) odd.push(`ISTYPED(${x}) && (${this.among(`CID((u32)${x})`, funcs, typed)})`);
    if (av.f & O && this.link.definesKey('Proxy')) odd.push(`(${x} >> 43) == (PROXY_B >> 43) && ${this.em.callable()}(${x})`);
    if (name === 'function') return `(${[ ...av.f & O || typed.length < av.o.length ? [ `ISFUNC(${x})` ] : [], ...odd ].join(' || ') || '0'})`;
    return `(ABOVEFUNC(${x})${av.f & S ? ` && !ISSTR(${x})` : ''}${odd.length ? ` && !(${odd.join(' || ')})` : ''})`;
  }
  binary(i) {
    const type = this.typeTest(i);
    if (type) {
      const v = this.val(type.x);
      return { av: this.av(i), rep: 'b', code: `${i.x[0] === '!' ? '!' : ''}${isBot(v.av) ? '0' : this.hasType(v, type.name)}` };
    }
    const one = this.choose(i);
    if (one) return one;
    const op = i.x, a = this.val(i.a[0]), b = this.val(i.a[1]);
    const av = this.av(i), rep = this.rep(i);
    const text = op === '+' && av.f === S && [ a, b ].some(v => v.av.f === S && !v.av.o.length) && ![ a, b ].some(v => v.av.o.length || v.av.f & (O | ARGS));
    if (text) return this.sumOf(i);
    if (onlyBig(a.av) && (i.steps || onlyBig(b.av))) return this.bigBinary(i, a, b);
    if (/^[<>]=?$/.test(op) && (this.odd(a) || this.odd(b))) return { av, rep: 'b', code: this.genericOrder(op, a, b) };
    if (op !== '===' && op !== '!==' && (this.odd(a) || this.odd(b))) return i.steps ? this.genericStep(i, a, b) : this.genericBinary(i, a, b);
    if (/[=<>]/.test(op[0]) && op !== '<<' && op !== '>>' && op !== '>>>' || op[0] === '!') return { av, rep: 'b', code: this.compare(op, a, b) };
    if (op === '+' && (a.av.f | b.av.f) & (S | ARGS)) {
      if (av.f === S && [ a, b ].some(x => x.av.f === S && !x.av.o.length)) return { av, rep: 'box', code: `str_cat(${this.str(a)}, ${this.str(b)})` };
      return { av, rep: 'box', code: `box_add(${this.em.conv(a, 'box')}, ${this.em.conv(b, 'box')})` };
    }
    switch (op) {
      case '&': case '|': case '^': return { av, rep: 'i32', code: `(${this.int32(a)} ${op} ${this.int32(b)})` };
      case '<<': return { av, rep: 'i32', code: `(int)((u32)${this.int32(a)} << (${this.int32(b)} & 31))` };
      case '>>': return { av, rep: 'i32', code: `(${this.int32(a)} >> (${this.int32(b)} & 31))` };
      case '>>>': return { av, rep: 'i64', code: `(i64)((u32)${this.int32(a)} >> (${this.int32(b)} & 31))` };
    }
    const x = this.num(a), y = this.num(b);
    const ints = x.rep !== 'f64' && y.rep !== 'f64' && x.rep !== 'x' && y.rep !== 'x';
    if (ints && (rep === 'i32' || rep === 'i64')) {
      const check = this.fast && this.v.checks.has(i) && !this.small?.has(i) && !(this.clean && this.safe.has(i));
      if (op === '%') {
        if (check) this.line(`if (UNLIKELY(${y.code} == 0)) ${this.exit(i)}`);
        const wide = x.rep === 'i64' || y.rep === 'i64' ? '(i64)' : '';
        // positive ones divide faster unsigned
        if (!wide && x.av.lo >= 0 && y.av.lo > 0) return { av, rep: 'i32', code: `(int)((u32)${x.code} % (u32)${y.code})` };
        // the smallest one by -1 does not fit
        if (!wide && x.av.lo === -(2 ** 31) && y.av.lo < 0) return { av, rep: 'i32', code: `(int)((i64)${x.code} % ${y.code})` };
        return { av, rep: wide ? 'i64' : 'i32', code: `(${wide}${x.code} % ${y.code})` };
      }
      if (op === '/') {
        // nothing is left
        const k = Math.log2(constOf(y.av)?.v), wide = [ rep, x.rep, y.rep ].includes('i64') ? '(i64)' : '';
        return { av, rep: wide ? 'i64' : 'i32', code: Number.isInteger(k) && k >= 0 ? `(${wide}${x.code} >> ${k})` : `(${wide}${x.code} / ${wide}${y.code})` };
      }
      if (check) {
        const t = 'x' + this.temps++;
        this.line(`i64 ${t};`);
        const top = v => Math.max(-v.av.lo, v.av.hi);
        if (op === '*' && !(top(x) * top(y) < 2 ** 63)) this.line(`if (UNLIKELY(__builtin_mul_overflow((i64)${x.code}, (i64)${y.code}, &${t}) || ${t} > 9007199254740992ll || ${t} < -9007199254740992ll)) ${this.exit(i)}`);
          else if (this.onlyIndex(i)) this.line(`${t} = (i64)${x.code} ${op} (i64)${y.code};`);
          else {
            // clang takes minutes to find ranges of long sums
            const hide = (this.sums = (this.sums ?? 0) + 1) > 16 ? ` __asm__("" : "+r"(${t}));` : '';
            this.line(`${t} = (i64)${x.code} ${op} (i64)${y.code};${hide} if (${this.goesTagged(i) ? `UNLIKELY(${t} != (int)${t}) && ` : ''}UNLIKELY((u64)(${t} >> 53) + 1 > 1)) ${this.exit(i)}`);
          }
        return { av: this.av(i), rep: 'i64', code: t };
      }
      if (rep === 'i32' && op !== '*' && (this.low(i) || i.a.some(z => this.low(z)))) return { av, rep, code: `(int)((u32)${x.code} ${op} (u32)${y.code})` };
      if (rep === 'i32' && x.rep === 'i32' && y.rep === 'i32') return { av, rep, code: `(${x.code} ${op} ${y.code})` };
      return { av, rep: 'i64', code: `((i64)${x.code} ${op} (i64)${y.code})` };
    }
    if (ints && op === '%') {
      // only by 0 is it no integer
      const n = this.temp('i64', x.code), d = this.temp('i64', y.code), r = `(double)(${n} % ${d})`;
      return this.within(i, av, `(LIKELY(${d}) ? ${x.av.lo < 0 ? `copysign(${r}, (double)${n})` : r} : NAN)`);
    }
    if (op === '**') return { av, rep: 'f64', code: this.power(a, b) };
    const p = this.f64(a), q = this.f64(b);
    const by = op === '%' && constOf(b.av)?.v;
    if (Number.isInteger(by) && by >= 1 && by <= 2 ** 31) return this.within(i, av, Number.isInteger(Math.log2(by)) ? `porf_mod_two(${p}, ${by}.0, ${1 / by})` : `porf_mod_by(${p}, ${by}.0, ${below(below(1 / by))})`);
    if (op === '%') return this.within(i, av, `js_mod(${p}, ${q})`);
    return this.within(i, av, `(${p} ${op} ${q})`);
  }
  // whether i is stored where small integers are kept apart from doubles: which one it is decides first then
  goesTagged(i) {
    const tagged = slot => slot && !isBot(slot.av) && this.em.rep(slot) === 'ti', list = x => this.arrays(this.av(x))[0]?.elem;
    return i.uses.some(u => this.used.has(u) && (u.op === 'setelem' ? u.a[2] === i && tagged(list(u.a[0])) :
      u.op === 'rt' && u.x.name === 'push' || u.op === 'callm' && u.x.key === 'push' ? u.a.indexOf(i) > 0 && tagged(list(u.a[0])) :
      u.op === 'setprop' ? u.a[1] === i && this.av(u.a[0]).o.some(c => c.kind === 'object' && isTyped(c) && tagged(this.a.field(c, u.x))) :
      u.op === 'setvar' && u.a[1] === i && tagged(this.variable(u.a[0], u.x).slot)));
  }
  power(a, b) {
    const by = constOf(b.av)?.v;
    if (by !== 2 && by !== 0.5) return `js_pow(${this.f64(a)}, ${this.f64(b)})`;
    const x = this.temp('double', this.f64(a));
    return by === 2 ? `(${x} * ${x})` : `(${x} == -INFINITY ? INFINITY : js_sqrt(${x} + 0.0))`;
  }

  // too large for an integer is past the end of everything
  onlyIndex(i) {
    return i.uses.every(u => !this.used.has(u) || (u.op === 'toprim' || u.op === 'refine' ? u.a[0] === i && u.a[1] !== i && this.onlyIndex(u) :
      (u.op === 'getelem' || u.op === 'setelem' || u.op === 'callm' && !!this.bytesOf(u)) && u.a.every((x, n) => (x === i) === (n === 1))));
  }
  within(i, av, code) {
    if (!this.fast || !this.v.checks.has(i)) return { av, rep: 'f64', code };
    const t = this.temp('double', code);
    this.line(`if (UNLIKELY(!(${t} >= ${cnum(av.lo)} && ${t} <= ${cnum(av.hi)}))) ${this.exit(i)}`);
    return { av, rep: 'f64', code: t };
  }

  split(v, typed, rest) {
    const list = v.av.o.filter(isTyped), other = withFlags(v.av, -1, list.length ? v.av.o.filter(x => !isTyped(x)) : v.av.o);
    if (!list.length) return isBot(other) ? undefined : rest({ ...v, av: other });
    const t = { av: withFlags(v.av, 0, list), rep: 'ref', code: v.rep === 'ref' ? v.code : `(u32)${v.code}` };
    if (isBot(other)) return typed({ ...t, code: this.em.conv(v, 'ref') });
    this.line(`if (${v.rep === 'ref' ? `${v.code} > 1` : `ISTYPED(${v.code})`}) {`);
    typed(t);
    this.line('} else {');
    rest({ ...v, av: other });
    this.line('}');
  }

  // asks: what comes next asks for the kind of value
  receiver(i, asks = false) {
    const v = this.val(i.a[0]);
    const likely = this.fast ? this.a.likely(v.av, i, /elem/.test(i.op) ? this.av(i.a[1]) : undefined) : v.av;
    if (likely !== v.av && !likely.o.length) {
      this.line(`if (UNLIKELY(!ISSTR(${v.code}))) ${this.exit(i)}`);
      return { av: likely, rep: 'box', code: v.code };
    }
    if (likely !== v.av && likely.o.every(isTyped)) {
      const code = this.em.conv({ ...v, av: withFlags(v.av, ~NIL) }, 'ref'), from = sourceOf(i.a[0]), base = this.viewBase(from, i), at = base.variable && from.op === 'getvar' ? this.changeOf(from.x, i) : 0;
      // checked before, where this always comes after
      if (this.proofs.some(p => (p.from === from || p.base === base && p.at === at) && this.dominates(p.b, i.b) && p.o.every(x => likely.o.includes(x)))) return { av: likely, rep: 'ref', code };
      this.proofs.push({ from, base, at, b: i.b, o: likely.o });
      if (v.rep === 'box') this.line(`if (UNLIKELY(!ISTYPED(${v.code}))) ${this.exit(i)}`);
        else if (v.av.f) this.line(`if (UNLIKELY(${code} < 2)) ${this.exit(i)}`);
      if (likely.o.length < v.av.o.length) {
        const others = v.av.o.filter(x => isTyped(x) && !likely.o.includes(x));
        if (others.length) this.line(`if (UNLIKELY(${this.among(`CID(${code})`, others, [ ...likely.o, ...others ])})) ${this.exit(i)}`);
      }
      return { av: likely, rep: 'ref', code };
    }
    const av = withFlags(v.av, ~NIL);
    // general code finds this out itself
    if (asks && v.rep === 'box' && v.av.f & NIL && av.o.some(x => !isTyped(x)) && typeOfAV(av) === null && !buffers(av)) return v;
    if (v.av.f & NIL && !(v.av.f & O)) this.throwNil(v, i);
    if (!av.f && av.o.length && av.o.every(isTyped)) return { av, rep: 'ref', code: this.em.conv({ ...v, av }, 'ref') };
    return { ...v, av };
  }
  throwNil(v, i) {
    const test = { ref: `${v.code} < 2`, box: `ISNIL(${v.code})`, f64: `BD(${v.code}) == UNDEF_N`, ti: `${v.code} == UNDEF_N` }[v.rep];
    if (!test) return;
    const { f } = v.av;
    this.named();
    // out of line, there are many of these
    const isNull = !(f & U) ? 1 : !(f & N) ? 0 : v.rep === 'ref' ? `${v.code} == 0` : this.wideCode(v.code) ? `porf_jv_type(${this.wideCode(v.code)})` : `${v.code} == NULL_B`;
    this.line(`if (UNLIKELY(${test})) {`);
    const from = this.count, thrown = `throw_nil(${isNull}, ${this.propertyOf(i)}, ${+/^set/.test(i.op)});`;
    if (from === this.count) {
      this.lines.pop();
      return this.line(`if (UNLIKELY(${test})) ${thrown}`);
    }
    this.line(thrown);
    this.line('}');
  }
  // how errors call the property that i reads or writes
  propertyOf(i) {
    const of = /elem$/.test(i.op) ? i.a[1] : i.x?.of, k = of && !(i.x?.of && this.av(of).o.length) ? this.val(of) : null, known = k && constOf(k.av);
    const key = known ? typeof known.v === 'symbol' ? symbolName(known.v) : String(known.v) : i.op === 'rt' ? i.x.call?.x.key : i.x?.key ?? i.x;
    if (!k || known) return typeof key === 'string' ? this.em.str(keyText(key)) : 'JV_UNDEFINED_BITS';
    if (!k.av.o.length && !(k.av.f & (O | BIG | SYM))) return this.str(k);
    return this.em.conv(this.builtin('__Porffor_object_nameOf', [ k ]), 'box');
  }
  wideCode(code) { return /^(?:porf_pack|pk_obj|pk_num)\((\w+)\)$/.exec(code)?.[1] ?? null; }
  named() { if (!this.em.names) { this.em.names = true; this.link.include('__ecma262_ToString'); } }
  throwText(kind, text) { return this.throwCode(kind, this.link.message(text)); }
  throwCode(kind, text) { this.named(); return `porf_throw_new(${this.link.errorType(kind)}, ${text});`; }

  accessor(cls, key) {
    for (let p = cls; p && isTyped(p); p = p.proto) {
      if (!p.fields.has(key)) continue;
      const f = this.a.field(p, key);
      if (f.accessor) return f;
      if (f.exists) return null;
    }
    return null;
  }
  // how errors show it, as __Porffor_object_shown does
  inWords(cls) {
    if (cls.kind === 'array') return '[object Array]';
    if (cls.kind === 'func') return `function ${cls.fn?.jsName ?? cls.single.native.slice(cls.single.native.lastIndexOf('.') + 1)}() { [native code] }`;
    const held = key => {
      for (let p = cls; p && isTyped(p); p = p.proto) {
        const f = p.fields.get(key);
        if (f?.exists) return f.av.o;
        if (p.single?.props.has(key)) return [ p.single.props.get(key).v ];
      }
    };
    const made = held('constructor'), name = !made ? 'Object' : made.length === 1 ? made[0]?.fn?.jsName : '';
    return name && !held('toString') ? `#<${name}>` : '[object Object]';
  }
  accessible(av, key) { return typeof key === 'string' && av.o.some(x => isTyped(x) && this.accessor(x, key)); }
  // classes extending RegExp, which its accessors refuse
  legacy(av) { return av.o.some(x => { while (x && !x.realm) x = x.proto; return x?.single?.native === 'RegExp'; }); }
  found(i, v, classes, o, done) {
    if (!v.getter) return done(v);
    if (isBot(v.getter.av)) return done(this.em.constV(undefined));
    const self = withFlags(o.av, 0, classes), av = outcomes(this.a, v.getter.av, self);
    this.callValue(i, v.getter, { av: self, rep: 'ref', code: o.code }, [], x => {
      x = { ...x, done: true };
      if (!av) return done(x);
      const rep = valueRep(av);
      done({ ...x, av, rep, code: this.em.conv(x, rep, av) });
    });
  }
  // a getter or setter found by accessor()
  live(cls, s, obj) {
    if (isBot(s.av)) return { av: BOT };
    if (this.layout.isConst(s.av)) return this.constSource(s.av).v;
    const g = this.layout.group(s);
    return { av: s.av, rep: this.layout.repOf(g), code: `M(G${g.id}, ${this.above(cls, s.cls, obj)}, ${g.off})` };
  }
  source(cls, key, obj, raw = false) {
    const { a, layout, em } = this;
    const get = this.accessor(cls, key);
    if (get) return { text: `get${get.id} ${cls.id}`, v: { getter: this.live(cls, get.getter, obj), av: ANY } };
    if (cls.match && (key === 'index' || key === 'input')) return key === 'index' ? { text: 'index', v: { av: LENGTH, rep: 'i32', code: `M(Any_int, ${obj}, 16)` } } : { text: 'input', v: { av: STRING, rep: 'box', code: `M(Raw8, ${obj}, 24)` } };
    if (key === 'length' && cls.kind === 'array') return { text: 'len', v: { av: a.lookup(cls, key), rep: 'i32', code: `(int)LEN(${obj})` } };
    const av = a.lookup(cls, key);
    if (layout.isConst(av)) return this.constSource(av);
    if (cls.match && key === 'groups') { const g = layout.group(cls.groups); return { text: 'g' + g.id, v: { av, rep: 'box', code: `M(G${g.id}, ${obj}, ${g.off})` } }; }
    if (key === 'name' && cls.kind === 'func' && !a.field(cls, key).exists && !a.wild(cls, key)) return this.constSource(constAV(cls.fn.jsName));
    if (key === a.SPECIES && a.givesSelf(cls)) return { text: 'self', v: { av: objOf(cls), rep: 'ref', code: obj } };
    if (cls.kind === 'array' && a.field(cls, key).exists || a.inExtra(cls, key) || !a.field(cls, key).exists && a.wild(cls, key))
      return { text: 'more', v: { av, rep: 'box', code: `${em.typedGet({ o: [ cls ] })}(TYPED_B | ${obj}, ${em.str(key)})`, effect: true } };
    if (isSymbolName(key)) for (let p = cls; p && !a.field(p, key).exists; p = p.proto)
      if (p.realm && p.single && (!p.single.ownSymbols || p.single.ownSymbols.has(key))) return { text: 'r' + p.id + key, v: { av, rep: 'box', code: `\x01Q${em.realmRef(p.single, key)}\x01` } };
    const f = layout.holder(cls, key);
    if (!f) {
      let p = cls;
      while (p && !p.realm) p = p.proto;
      if (!p?.single?.unknown?.has(key) && !p?.anyName && !(p && a.adrift(p)) && !p?.proto?.anyName) return this.constSource(UNDEF);
      this.link.demand(key);
      return { text: `up${p.id} ${cls.id}`, v: { av: ANY, rep: 'jv', code: this.link.call('__Porffor_object_getWithReceiver', [ this.gen(em.realmNode(p.single)), em.constV(key), { av: objOf(cls), rep: 'ref', code: obj } ].map(x => this.arg(x))).text, effect: true } };
    }
    // a text that grows further up isn't this object's to add to
    const load = (g, code) => g.rep === 'slice' ? em.partText(code) : g.grows && !(raw === 'own' ? f.cls === cls : raw) ? `str_seal(${code})` : code;
    if (!isTyped(f.cls)) return { text: 'r' + f.id, v: { av, rep: 'box', code: `\x01Q${em.realmRef(f.cls.single, key)}\x01` } };
    const g = layout.group(f), kept = layout.repOf(g), rep = kept === 'slice' ? 'box' : kept;
    if (f.cls === cls && !cls.single) return { text: 'g' + g.id, v: { av: f.absent ? join(f.av, f.def) : f.av, rep, code: load(g, `M(G${g.id}, ${obj}, ${g.off})`) } };
    const code = load(g, `M(G${g.id}, ${this.above(cls, f.cls, obj)}, ${g.off})`);
    return { text: code, v: { av: f.absent ? join(f.av, f.def) : f.av, rep, code } };
  }
  above(cls, to, obj) {
    if (to.single && cls !== to) return `IMG + ${this.em.image.obj(to.single)}`;
    for (; cls !== to; cls = cls.proto) obj = cls.proto.single ? `IMG + ${this.em.image.obj(cls.proto.single)}` : `M(G${this.layout.group(cls.up).id}, ${obj}, ${this.layout.group(cls.up).off})`;
    return obj;
  }
  constSource(av) {
    const rep = valueRep(av), code = this.em.literal(av, rep);
    return { text: 'k' + rep + code, v: { av, rep, code } };
  }

  // whether id is the number of one of these classes, all: those it can be of
  among(id, these, all) {
    const list = all.filter(c => c.cid !== undefined).sort((x, y) => x.cid - y.cid), wanted = new Set(these), runs = [];
    for (const c of list) {
      const is = wanted.has(c);
      if (runs.at(-1)?.is === is) runs.at(-1).to = c.cid; else runs.push({ is, from: c.cid, to: c.cid });
    }
    const yes = runs.filter(r => r.is), no = runs.filter(r => !r.is);
    if (!yes.length || !no.length) return no.length ? '0' : '1';
    const few = yes.length > no.length ? no : yes, not = few === no;
    if (few.length < 3) return few.map(r => r.from === r.to ? `${id} ${not ? '!=' : '=='} ${r.from}` : r === runs[0] ? `${id} ${not ? '>' : '<='} ${r.to}` : r === runs.at(-1) ? `${id} ${not ? '<' : '>='} ${r.from}` :
      `${id} - ${r.from}u ${not ? '>' : '<='} ${r.to - r.from}u`).join(not ? ' && ' : ' || ');
    const last = list.at(-1).cid, from = last < 64 ? 0 : list[0].cid, size = last - from + 1, words = Array(Math.ceil(size / 32)).fill(0), at = from ? `(${id} - ${from}u)` : id;
    for (const c of list) if (wanted.has(c)) words[c.cid - from >> 5] |= 1 << (c.cid - from & 31);
    if (size <= 64) return `(0x${((BigInt(words[1] >>> 0) << 32n) | BigInt(words[0] >>> 0)).toString(16)}ull >> ${at} & 1)`;
    return `(${this.em.bitsOf(words)}[${at} >> 5] >> (${at} & 31) & 1)`;
  }
  // a switch on the class when there are several
  dispatch(classes, obj, key, fn) {
    const cases = new Map();
    for (const c of classes) {
      const { text, v } = key(c);
      const e = cases.get(text);
      if (!e) { cases.set(text, { classes: [ c ], v }); continue; }
      e.classes.push(c);
      // one place in memory, with what each class can have there
      if (v?.code !== undefined && v.av !== e.v.av) e.v = { ...e.v, av: join(e.v.av, v.av) };
    }
    if (cases.size === 1) { const [ e ] = cases.values(); fn(e.v, e.classes); return; }
    const list = [ ...cases.values() ].sort((x, y) => x.classes.length - y.classes.length), read = this.calleeOf(obj)?.kind, kind = read || `CID(${obj})`;
    if (list.length === 2) {
      const [ x, y ] = list;
      this.line(`if (${this.among(kind, x.classes, classes)}) {`);
      fn(x.v, x.classes);
      this.line('} else {');
      fn(y.v, y.classes);
      this.line('}');
      return;
    }
    this.line(`switch (${kind}) {`);
    for (const e of list) {
      // an unreachable default counts as one more loop to write
      this.line((read && e === list.at(-1) ? 'default:' : e.classes.map(c => `case ${c.cid}:`).join(' ')) + ' {');
      fn(e.v, e.classes);
      this.line('break; }');
    }
    this.line(read ? '}' : 'default: __builtin_unreachable(); }');
  }

  getprop(i, key = i.x) {
    if (!this.isConst(i.a[0]) && this.hit(i.a[0])) return this.ofHit(i);
    let o = this.receiver(i, !isPrivate(key));
    if (isBot(o.av)) return;
    if (i.a[0].op === 'forinkeys' && key === 'length') {
      if (this.byPlace(i.a[0])) return this.assign(i, { av: LENGTH, rep: 'i32', code: `(int)fn${i.a[0].id}` });
      const count = this.keyCountOf(i.a[0]);
      if (count !== null) return this.assign(i, { av: constAV(count), rep: 'i32', code: String(count) });
    }
    const view = this.asksCount(i) ? this.countedBy(i) : null;
    if (view && !view.bytes && (this.clean || !view.kind && !o.av.f)) {
      if (this.clean && !this.clean.steady && (view.kind || o.av.f)) this.line(`if (UNLIKELY(!${view.n})) ${this.fall(i)}`);
      return this.assign(i, { av: LENGTH, rep: 'i32', code: `(int)${view.n}` });
    }
    const kinds = /^(byteL|l)ength$|^byteOffset$/.test(key) ? buffers(o.av) : null, size = kinds && ELEMENTS[kinds[0]].size;
    if (kinds && this.getsOwn(o.av, key) && (key !== 'byteLength' || kinds.every(x => ELEMENTS[x].size === size))) {
      if (!this.used.has(i) || this.known(i)) return;
      const p = this.temp('u32', `(u32)${this.em.conv(o, 'box')}`), n = this.temp('i32', `BUFLEN(${p})`);
      this.line(`if (LIKELY(${n} >= 0 && !PORF_VIEW_GONE(${p}))) {`);
      this.assign(i, { av: LENGTH, rep: 'i32', code: key === 'length' ? n : key === 'byteOffset' ? `(int)M(BufAt, ${p}, 8)` : `${n} * ${size}` });
      this.line('} else {');
      this.genericGet(i, o, key);
      return this.line('}');
    }
    const grows = this.used.has(i) && !this.known(i) && this.appendOf(i);
    if (isPrivate(key)) { o = this.ownPrivate(o, key, !!grows); if (isBot(o.av)) return; }
    if (grows) return this.split(o, o => {
      this.dispatch(o.av.o, o.code, c => this.source(c, key, o.code, grows.own && 'own'), (v, l) => this.found(i, v, l, o, v => this.assign(i, v)));
      if (grows.own) this.lengthOf(i, grows.general);
    }, o => {
      if (!grows.general) return this.restProp(i, o, key);
      if (grows.own) this.line(`g${i.id} = 0;`);
      this.ropeGet(i, o);
    });
    const skip = (!this.used.has(i) || this.known(i)) && !this.legacy(o.av);
    this.split(o, o => { if (!skip || this.accessible(o.av, key)) { this.dispatch(o.av.o, o.code, c => this.source(c, key, o.code, i.op === 'getprop' && this.glanced(i)), (v, l) => this.found(i, v, l, o, v => { if (!skip) this.assign(i, v); })); if (i.op === 'getprop') this.lengthOf(i); } }, o => this.restProp(i, o, key));
  }
  // checks: whether that is to be asked for objects nobody knows too, as what reads or writes them does it
  ownPrivate(o, key, checks) {
    const text = 'Cannot access a private member of an object whose class did not declare it';
    if (!(o.av.f & O) && o.av.o.every(isTyped)) {
      const list = o.av.o.filter(x => this.a.owns(x, key));
      if (o.av.f || !list.length) this.line(!list.length ? this.throwText('TypeError', text) : `if (UNLIKELY(!ISTYPED(${this.em.conv(o, 'box')}))) ${this.throwText('TypeError', text)}`);
      if (!list.length) return { ...o, av: BOT };
      const code = o.rep === 'ref' ? o.code : `(u32)${o.code}`;
      if (list.length < o.av.o.length) this.line(`if (UNLIKELY(!(${this.among(`CID(${code})`, list, o.av.o)}))) ${this.throwText('TypeError', text)}`);
      return { av: withFlags(o.av, 0, list), rep: 'ref', code };
    }
    this.split(o, t => {
      const list = t.av.o.filter(x => !this.a.owns(x, key));
      if (list.length) this.line(`if (UNLIKELY(${this.among(`CID(${t.code})`, list, t.av.o)})) ${this.throwText('TypeError', text)}`);
    }, r => { if (checks || !(r.av.f & O) && !r.av.o.length) this.privateCheck(r, key); });
    return { ...o, av: withFlags(o.av, O | (o.av.f & NIL), o.av.o.filter(x => !isTyped(x) || this.a.owns(x, key))) };
  }
  restProp(i, o, key) {
    if (o.av.f === ARGS && !o.av.o.length) return this.assign(i, this.c.argcs ? { av: LENGTH, rep: 'i32', code: this.argCount() } : this.em.constV(this.c.list.length));
    const plain = !(o.av.f & O) && !o.av.o.length;
    const skip = !this.used.has(i) || this.known(i);
    if (plain && skip) return;
    // the fast version takes nothing but whole numbers, and gets them from lists of anything without a double
    if (key === 'length' && !skip && !o.unlisted && (o.av.f & O || o.av.o.some(x => x.kind === 'array')) && this.fast && this.v.checks.has(i) && intish(this.av(i))) {
      const x = this.em.conv(o, 'box'), b = PACKED.test(x) && !bare(x) ? this.temp('u64', x) : x;
      this.line(`if (LIKELY((${b} >> 43) == (${hex(boxBits(TYPES.array))} >> 43))) {`);
      this.assign(i, { av: UINT32, rep: 'i64', code: `(i64)*(u32*)(MEM + (u32)${b})` });
      this.line('} else {');
      this.restProp(i, { ...o, unlisted: true }, key);
      this.line('}');
      return;
    }
    if (key === 'length' && o.av.f & S) {
      const len = { av: LENGTH, rep: 'i32', code: o.char ? o.pairs ? `((${o.char} >= 0) + (${o.char} > 0xffff))` : `(${o.char} >= 0)` : o.slice ? `(int)${o.slice}.n` : `(int)SLEN(${o.code})` };
      if (o.av.f === S && !o.av.o.length) return this.assign(i, len);
      this.line(`if (ISSTR(${this.em.conv(o, 'box')})) {`);
      this.assign(i, len);
      this.line('} else {');
      this.restProp(i, { ...o, av: withFlags(o.av, ~S) }, key);
      this.line('}');
      return;
    }
    if (plain) {
      const list = this.a.primitiveProto(o.av.f).map(p => this.a.lookup(p, key));
      if (list.length && list.every(x => this.layout.isConst(x) && x.f === list[0].f && x.inst === list[0].inst && x.o[0] === list[0].o[0] && constOf(x)?.v === constOf(list[0])?.v)) return this.assign(i, this.constSource(list[0]).v);
    }
    this.genericGet(i, o, key);
  }

  // made: into something just made, so no barrier is needed. 'only' when nothing at all came between
  // array: whose elements obj are
  store(slot, obj, off, v, made = false, array = null) {
    const g = this.layout.group(slot), rep = this.layout.repOf(g), part = rep === 'slice' && !!v.slice && !v.kept;
    const code = part ? `part_kept(${v.slice})` : this.em.conv(v, rep, told(g));
    this.line(`M(G${g.id}, ${obj}, ${off}) = ${code};`);
    if ((rep === 'ref' || rep === 'box' || rep === 'jv' || rep === 'slice') && this.heapValue(v) && !/^(\(IMG \+ |LOCAL\()/.test(obj) && !(made && !part && !(v.av.f & BIG) && (made === 'only' || /^(\w+\()?v\d+\)?$/.test(v.code)))) this.line(array ? `WBA(${array}, ${obj}, ${off});` : `WB(${obj}, ${off});`);
  }
  unlessNumber(v, rep, code) { return rep === 'box' && v.av.f & NUM ? `if (!ISNUM(${code})) ` : ''; }
  heapValue(v) { return v.av.o.some(x => x.alloc || x.ctor || !x.insts.length) || (v.av.f & S && (!v.av.s || v.av.s.some(x => this.a.built.has(x)))) || (v.av.f & (O | BIG | SYM)) !== 0; }
  callSetter(i, key, f, self, v, of) {
    if (isBot(f.av)) { if (this.f.strict) this.line(this.throwText('TypeError', `Cannot set property ${keyText(key)} of ${this.inWords(of)} which has only a getter`)); return; }
    this.callValue(i, f, self, [ v ], r => { if (r.effect) this.line(r.code + ';'); });
  }
  setprop(i, key = i.x, v = this.val(i.a[1]), o = this.receiver(i, !isPrivate(key))) {
    if (isBot(o.av)) return;
    const grows = i.op === 'setprop' && this.appendOf(i), rope = grows?.general;
    if (isPrivate(key)) { o = this.ownPrivate(o, key, !!rope); if (isBot(o.av)) return; }
    this.split(o, o => { if (rope) this.ropeFlat(grows.sum); this.dispatch(o.av.o, o.code, c => {
      if (c.kind === 'array') return key === 'length' ? { text: 'len' + this.em.rep(c.elem), v: c } : { text: 'more', v: 'more' };
      const f = this.a.field(c, key);
      if (f.ro && c.realm) return { text: `ro ${c.id}`, v: { ro: c } };
      const set = f.accessor ? f : !f.exists || f.absent ? this.accessor(c, key) : null;
      if (set) return { text: `set${set.id} ${c.id}`, v: { sets: this.live(c, set.setter, o.code), of: set.cls } };
      const kept = f.stored && !this.layout.isConst(this.a.lookup(c, key)), mark = c.marks?.names.indexOf(f) ?? -1;
      if (mark >= 0) return { text: `m${mark} ${this.layout.group(c.marks).id} ${kept && this.layout.group(f).id}`, v: { marks: c.marks, mark, f: kept ? f : null } };
      if (!kept) return { text: '', v: null };
      return { text: 'g' + this.layout.group(f).id, v: f };
    }, (f, classes) => {
      if (!f) return;
      if (f.marks) return this.adds(f, o.code, key, v, this.f.strict);
      if (f.ro && !f.cls) { if (this.f.strict) this.line(this.throwText('TypeError', `Cannot assign to read only property '${keyText(key)}' of ${f.ro.kind === 'func' ? 'function' : 'object'} '${this.inWords(f.ro)}'`)); return; }
      if (f.sets) return this.callSetter(i, key, f.sets, { av: withFlags(o.av, 0, classes), rep: 'ref', code: o.code }, v, f.of);
      if (f === 'more') return this.line(`${this.em.typedSet(this.f.strict)}(TYPED_B | ${o.code}, ${this.em.str(key)}, ${this.em.conv(v, 'box')});`);
      if (f.kind === 'array') { this.line(`arr_setlen(${o.code}, ${KIND[this.em.rep(f.elem)]}, ${this.f64(v)});${i.op === 'setprop' ? this.resize(i, true) : ''}`); return; }
      this.store(f, o.code, this.layout.group(f).off, v);
    }); }, o => rope ? this.ropeSet(i, o, grows) : this.genericSet(i, o, key, v));
  }

  // a proxy stands for it (see Layout.marks), then it can have been told to take no more names
  adds({ marks, mark, f }, obj, key, v, strict) {
    const g = this.layout.group(marks), has = `M(G${g.id}, ${obj}, ${g.off})`, bit = 1 << mark;
    this.line(`if (LIKELY((${has} & ${bit}) || !(M(Hdr, ${obj}, 0) & PORF_SHUT))) {`);
    this.line(`${has} |= ${bit};`);
    if (f) this.store(f, obj, this.layout.group(f).off, v);
    this.line(strict ? `} else ${this.throwText('TypeError', `Cannot add property ${keyText(key)}, object is not extensible`)}` : '}');
  }

  arrays(av) { return av.o.filter(x => x.kind === 'array' && isTyped(x)); }
  byKey(k, numeric, named) {
    const names = k.av.f & ~(NUM | NZ) || k.av.o.length;
    if (!names) return numeric(k);
    if (!(k.av.f & NUM)) return named(k);
    const num = { ...k, av: withFlags(k.av, NUM | NZ, []) }, rest = { ...k, av: withFlags(k.av, ~(NUM | NZ)) };
    this.line(`if (LIKELY(${k.rep === 'box' ? `ISNUM(${k.code})` : k.rep === 'ti' ? `${k.code} != UNDEF_N` : `BD(${k.code}) != UNDEF_N`})) {`);
    numeric(num);
    this.line('} else {');
    named(k.rep === 'box' ? rest : this.em.constV(undefined));
    this.line('}');
  }
  getelem(i) {
    if (!this.isConst(i.a[0]) && this.hit(i.a[0])) return this.ofHit(i);
    const { sym } = this.av(i.a[1]);
    if (sym) return this.getprop(i, symbolName(sym));
    const view = this.viewOf(i);
    if (view?.kind) return this.viewed(i, view);
    if (i.a[0].op === 'forinkeys') {
      const { id } = i.a[0], at = `(u32)${this.index(this.val(i.a[1]))}`;
      if (this.moreVars?.has(`fi${id}`)) this.line(`fi${id} = ${at};`);
      if (this.moreVars?.has(`kp${id}`)) this.line(`kp${id} = kb${id} + ${at};`);
      if (this.folded.has(i)) return;
      if (this.byPlace(i.a[0])) return !this.used.has(i) || this.known(i) ? undefined : this.assign(i, { av: this.av(i), rep: 'box', code: this.indexText(`fi${id}`) });
    }
    const own = !view && this.used.has(i) && !this.known(i) && !this.appendOf(i) ? this.loopKey(i.a[0], i.a[1], false) : null;
    if (own) {
      this.line(`if (${own.test}) {`);
      this.assign(i, own.get());
      this.line('} else {');
      this.elementOf(i, view);
      this.line('}');
      return;
    }
    this.elementOf(i, view);
  }
  // whoever wrote the function knows that there is an element
  inRange(i) { return i.x === 'sure' && !(this.fast && this.v.checks.has(i)) && !this.appendOf(i); }
  elementOf(i, view) {
    if (this.inRange(i)) {
      if (!this.used.has(i) || this.known(i)) return;
      const o = this.receiver(i), arrays = this.arrays(o.av);
      if (arrays.length && arrays.length === o.av.o.length && !o.av.f) {
        const g = this.layout.group(arrays[0].elem), rep = this.layout.repOf(g);
        const at = this.index(this.val(i.a[1])), e = arrays.reduce((r, x) => join(r, x.elem.av), BOT);
        return this.assign(i, fromList(e, rep, view ? `((struct G${g.id}*)(${view.p} + (i64)(${at}) * ${EACH[rep]}))->v` : `M(G${g.id}, ELS(${this.em.conv(o, 'ref')}), 8 + (i64)(${at}) * ${EACH[rep]})`));
      }
    }
    if (view && this.used.has(i) && !this.known(i)) {
      const arrays = this.arrays(this.av(i.a[0])), g = this.layout.group(arrays[0].elem), rep = this.layout.repOf(g);
      const e = arrays.reduce((r, x) => join(r, x.elem.av), BOT);
      if (!isBot(e)) {
        const at = this.temp('i64', this.index(this.val(i.a[1])));
        const load = `((struct G${g.id}*)(${view.p} + ${at} * ${EACH[rep]}))->v`;
        if (this.clean) {
          const ints = view.m && this.fast && this.v.checks.has(i);
          if (!this.safe.has(i)) this.line(`if (UNLIKELY((u64)${at} >= ${this.most(view)})) ${this.fall(i)}`);
          this.assign(i, ints ? { av: this.av(i), ...this.rep(i) === 'ti' ? { rep, code: load } : { rep: 'i32', code: `(int)${load}` } } : fromList(e, rep, load));
          return;
        }
        this.line(`if (LIKELY((u64)${at} < ${view.n})) {`);
        this.assign(i, fromList(e, rep, load));
        this.line('} else {');
        if (this.checked(i)) this.line(this.exit(i));
          // negative numbers can name other properties
          else if (this.fast && this.v.checks.has(i) || arrays.some(x => !isBot(x.extra.av))) this.anyelem(i);
          else { this.receiver(i); this.missing(i); }
        this.line('}');
        return;
      }
    }
    this.anyelem(i);
  }
  viewed(i, { n, p, kind, hope }) {
    const set = i.op === 'setelem', x = set && this.val(i.a[2]), region = this.views.get(i.b);
    if (hope && set && (x.av.f & ~(NUM | NZ) || x.av.o.length)) {
      const b = this.temp('u64', this.em.conv(x, 'box')), at = this.temp('i64', this.index(this.val(i.a[1])));
      this.line(this.clean ? `if (UNLIKELY(${this.safe.has(i) ? '' : `(u64)${at} >= ${n} || `}!ISNUM(${b}))) ${this.fall(i)}` : `if (LIKELY((u64)${at} < ${n} && ISNUM(${b}))) {`);
      this.line(`((struct El_${ELEMENTS[kind].c}*)(${p} + ${at} * ${ELEMENTS[kind].size}))->v = ${this.stored(kind, { av: NUMBER, rep: 'f64', code: `UD(${b})` })};`);
      if (this.clean) return;
      this.line('} else {');
      this.anysetelem(i);
      this.refresh(i);
      this.line('}');
      return;
    }
    if (!set && (!this.used.has(i) || this.known(i))) return;
    const { c, size } = ELEMENTS[kind], v = set && this.stored(kind, this.val(i.a[2])), at = this.temp('i64', this.index(this.val(i.a[1]))), e = `((struct El_${c}*)(${p} + ${at} * ${size}))->v`;
    const go = () => { if (set) this.line(`${e} = ${v};`); else this.assign(i, this.loaded(kind, e)); };
    const sure = !hope && !this.av(i.a[0]).f && within(this.av(i.a[0]), this.av(i.a[1]));
    if (this.clean || sure) { if (!sure && !this.safe.has(i)) this.line(`if (UNLIKELY((u64)${at} >= ${n})) ${this.fall(i)}`); return go(); }
    this.line(`if (LIKELY((u64)${at} < ${n})) {`);
    go();
    this.line('} else {');
    if (set) this.anysetelem(i); else this.anyelem(i);
    if (region.hope) this.refresh(i);
    this.line('}');
  }
  loaded(kind, e) { const { av, rep } = ELEMENTS[kind]; return { av, rep, code: `(${CTYPE[rep]})${e}` }; }
  stored(kind, v) {
    const { c, rep } = ELEMENTS[kind];
    if (isWord(rep)) return this.temp(C_TYPES[c], this.em.lowOf(v, rep));
    const n = this.num(v);
    if (c === 'f64' || c === 'f32') return this.temp(C_TYPES[c], `(${C_TYPES[c]})${this.f64(n)}`);
    if (kind !== 'Uint8ClampedArray' || n.av.f === I && n.av.lo >= 0 && n.av.hi <= 255) return this.temp(C_TYPES[c], `(${C_TYPES[c]})${this.int32(n)}`);
    const d = this.temp('double', this.f64(n));
    return this.temp(C_TYPES[c], `!(${d} > 0) ? 0 : ${d} > 255 ? 255 : (u8)nearbyint(${d})`);
  }
  // slow: for typed arrays without a length of their own
  buffered(o, k, what, slow, none) {
    const kinds = buffers(o.av), b = this.em.conv(o, 'box'), at = this.temp('i64', this.index(k)), p = this.temp('u32', `(u32)${b}`), sure = within(o.av, k.av), n = sure ? null : this.temp('i32', `BUFLEN(${p})`);
    if (!sure) this.line(`if (LIKELY(${at} >= 0 && ${at} < ${n} && !PORF_VIEW_GONE(${p}))) {`);
    kinds.forEach((kind, x) => {
      if (kinds.length > 1) this.line(`${x ? 'else ' : ''}${x === kinds.length - 1 ? '' : `if (ISTAG(${b}, ${this.em.hostType(kind)})) `}{`);
      what(kind, `M(El_${ELEMENTS[kind].c}, BUFELS(${p}), ${at} * ${ELEMENTS[kind].size})`);
      if (kinds.length > 1) this.line('}');
    });
    if (sure) return;
    this.line(`} else if (UNLIKELY(${n} < 0 || PORF_VIEW_GONE(${p}))) {`);
    slow();
    this.line('} else {');
    none();
    this.line('}');
  }
  sure(i) { const v = this.av(i); return v instanceof AV && !(v.f & U) && !isBot(v) && !(this.fast && this.v.checks.has(i)); }
  missing(i) { if (i.x === 'sure' || this.sure(i)) this.line('__builtin_unreachable();'); else this.assign(i, this.em.constV(undefined)); }
  key(i, x) {
    const k = this.val(x);
    if (k.index && !this.appendOf(i)) return { ...this.num(k), text: k };
    return k.av.o.some(isTyped) ? this.primitive(i, k, 'string') : k;
  }
  anyelem(i) {
    const o = this.receiver(i, true);
    if (isBot(o.av)) return;
    const k = this.key(i, i.a[1]);
    if (this.appendOf(i)) return this.ropeGet(i, o, k);
    if (o.av.f === ARGS) return this.argument(i, k);
    const none = () => this.missing(i);
    const skip = !this.used.has(i) || this.known(i);
    const any = o => this.assign(i, { av: (this.slow ?? this).av(i), rep: 'box', code: `${this.em.typedGet(o.av)}(TYPED_B | ${o.code}, ${this.em.conv(k, 'box')})`, effect: true, done: true });
    this.split(o, o => {
      if (skip) return;
      const arrays = this.arrays(o.av), objects = o.av.o.filter(x => x.kind !== 'array');
      const array = (o, arrays) => this.byKey(k, k => this.element(i, o, k, arrays),
        k => (k.av.f & ~(NIL | BOOL)) === 0 && !k.av.o.length && arrays.every(x => isBot(x.extra.av)) ? none() : any(o));
      const object = o => {
        const at = this.keysAt(i.a[1], i.a[0], o.av.o);
        if (at) return this.eachKey(at, ({ name, classes }) => this.dispatch(classes, o.code, c => this.source(c, name, o.code), (v, l) => this.found(i, v, l, o, v => this.assign(i, v))));
        const names = o.av.o.map(x => this.a.namesOf(x, (k.text ?? k).av));
        if (names.includes(null) || new Set(names.flat()).size > 8 && o.av.o.every(x => x.whole)) return any(o);
        const all = [ ...new Set(names.flat()) ];
        const b = { ...k, rep: 'box', code: this.em.conv(k, 'box') };
        if (all.length === 1 && constOf(k.av)) return this.dispatch(o.av.o, o.code, c => this.source(c, all[0], o.code), (v, l) => this.found(i, v, l, o, v => this.assign(i, v)));
        for (const s of all) {
          const is = this.keyIs(b, s);
          if (!is) continue;
          this.line(`if (${is}) {`);
          this.dispatch(o.av.o, o.code, c => this.source(c, s, o.code), v => this.assign(i, v));
          this.line('} else');
        }
        this.line('{');
        none();
        this.line('}');
      };
      if (!objects.length) return array(o, arrays);
      if (!arrays.length) return object(o);
      this.line(`if (${this.among(`CID(${o.code})`, arrays, o.av.o)}) {`);
      array({ ...o, av: withFlags(o.av, 0, arrays) }, arrays);
      this.line('} else {');
      object({ ...o, av: withFlags(o.av, 0, objects) });
      this.line('}');
    }, o => {
      const text = (o, k) => this.assign(i, { av: join(STRING, UNDEF), rep: 'box', code: this.char(i) || o.slice ? this.charAt(o, this.index(k), -1) : `str_at(${o.code}, ${this.index(k)})` });
      const inherits = this.a.inheritNumbers();
      if (!inherits && o.av.f === S && !o.av.o.length && !(k.av.f & ~(NUM | NZ)) && !k.av.o.length) return skip ? undefined : text(o, k);
      if (!inherits && o.av.f & S && k.av.f & NUM && !skip) {
        const kn = k.rep === 'box' ? `ISNUM(${k.code})` : k.av.f & U ? `${k.rep === 'ti' ? k.code : `BD(${k.code})`} != UNDEF_N` : '1';
        const gives = o => text(o, { ...k, av: withFlags(k.av, NUM | NZ, []) });
        if (o.av.f !== S || o.av.o.length) return this.genericElem(i, o, k, { key: kn, gives, whole: !this.char(i) && !o.slice });
        this.line(`if (${kn}) {`);
        gives(o);
        this.line('} else {');
        this.genericElem(i, o, k);
        this.line('}');
        return;
      }
      if (skip && !(o.av.f & O) && !o.av.o.length) return;
      if (buffers(o.av) && !(k.av.f & ~(NUM | NZ | U)) && !k.av.o.length) return skip ? undefined : this.buffered(o, k, (kind, e) => this.assign(i, this.loaded(kind, e)), () => this.starts?.has(i) ? this.line(this.exit(i)) : this.otherElem(i, o, k), none);
      this.genericElem(i, o, k);
    });
  }
  // different values can have the same name
  keyIs(k, s) {
    const { av } = k, big = constOf(withFlags(av, BIG, [])), is = v => v === v ? this.compare('===', k, this.em.constV(v)) : this.compare('!==', k, k);
    return [ s, Number(s), undefined, null, true, false, ...big ? [ big.v ] : [] ]
      .filter(v => String(v) === s && av.f & constAV(v).f && (v !== s || !av.s || av.s.includes(s))).map(is).join(' || ');
  }
  element(i, o, k, arrays) {
    const slot = arrays[0].elem, g = this.layout.group(slot), rep = this.layout.repOf(g);
    const e = arrays.reduce((r, x) => join(r, x.elem.av), BOT);
    const at = this.temp('i64', this.index(k));
    const load = fromList(e, rep, `M(G${g.id}, ELS(${o.code}), 8 + ${at} * ${EACH[rep]})`);
    const extra = arrays.some(x => !isBot(x.extra.av)) && (k.av.f & ~(I | NZ) || k.av.lo < 0);
    if (this.fast && this.v.checks.has(i)) {
      this.line(`if (UNLIKELY((u64)${at} >= LEN(${o.code}))) ${this.exit(i)}`);
      this.assign(i, load);
      return;
    }
    if (isBot(e)) return this.missing(i);
    this.line(`if (LIKELY((u64)${at} < LEN(${o.code}))) {`);
    this.assign(i, load);
    if (extra) {
      this.line(`} else if (${at} < 0) {`);
      this.assign(i, { av: (this.slow ?? this).av(i), rep: 'box', code: `${this.em.typedGet(o.av)}(TYPED_B | ${o.code}, ${this.em.conv(k, 'box')})`, effect: true });
    }
    this.line('} else {');
    this.missing(i);
    this.line('}');
  }
  argument(i, k) {
    if (!this.used.has(i) || this.known(i)) return;
    const at = constOf(k.av);
    if (at) return this.assign(i, this.argAt(at.v));
    this.anyArgAt(this.temp('i64', this.index(k)), v => this.assign(i, v), !this.sure(i));
  }
  // how many the list has that isn't made
  argCount() {
    const { c } = this, from = +(c.fn.rest ?? 0);
    return !c.argcs ? String(c.list.length) : from && c.any ? `(targc > ${from} ? targc - ${from} : 0)` : 'targc';
  }
  // what the function was given at a place of its list
  argAt(n) {
    const { c } = this;
    if (c.any && Number.isInteger(n) && n >= 0 && n < 2 ** 30) {
      const k = n + +(c.fn.rest ?? 0);
      return { av: join(c.list[0].av, UNDEF), rep: 'box', code: `(targc > ${k} ? targv[${k}] : JV_UNDEFINED_BITS)` };
    }
    const s = typeof n === 'number' && !c.any ? c.list[n] : undefined;
    return s ? this.param('arg', s) : this.em.constV(undefined);
  }
  anyArgAt(at, done, past) {
    if (this.c.any) {
      const from = +(this.c.fn.rest ?? 0), v = { av: this.c.list[0].av, rep: 'box', code: `targv[${at}${from ? ` + ${from}` : ''}]` };
      if (!past) return done(v);
      this.line(`if ((u64)${at} < (u64)${this.argCount()}) {`);
      done(v);
      this.line('} else {');
      done(this.em.constV(undefined));
      return this.line('}');
    }
    this.line(`switch (${at}) {`);
    this.c.list.forEach((s, n) => { this.line(`case ${n}: {`); done(this.param('arg', s)); this.line('break; }'); });
    this.line('default: {');
    if (past) done(this.em.constV(undefined)); else this.line('__builtin_unreachable();');
    this.line('} }');
  }
  setelem(i) {
    // arguments have as many as were given
    const own = isOwnList(i.a[0]) ? this.temp('u64', this.em.conv(this.val(i.a[1]), 'box')) : null;
    if (own) this.line(`if (!(ISNUM(${own}) && UD(${own}) >= (double)PORF_ARR_LEN((u32)${this.em.conv(this.val(i.a[0]), 'box')}))) {`);
    this.setelemOf(i);
    if (!own) return;
    // past the end it is a property like any other
    this.line('} else {');
    this.builtinVoid('__Porffor_object_define', [ this.val(i.a[0]), this.builtin('__ecma262_ToPropertyKey', [ this.val(i.a[1]) ]), this.val(i.a[2]), { av: LENGTH, rep: 'i32', code: '14' } ]);
    this.line('}');
  }
  setelemOf(i) {
    const { sym } = this.av(i.a[1]);
    if (sym) return this.setprop(i, symbolName(sym), this.val(i.a[2]));
    const view = this.viewOf(i);
    if (!view) return this.anysetelem(i);
    if (view.kind) return this.viewed(i, view);
    const arrays = this.arrays(this.av(i.a[0])), slot = arrays[0].elem, g = this.layout.group(slot), rep = this.layout.repOf(g), v = this.val(i.a[2]);
    const at = this.temp('i64', this.index(this.val(i.a[1]))), given = this.inRange(i);
    let s = null;
    const value = () => s ??= this.temp(CTYPE[rep], this.em.conv(v, rep, told(g)));
    if (!this.clean && !given) {
      if (this.often(i)) {
        if (rep === 'ref' || rep === 'box') value(); // what makes an object looks at all elements there are
        const o = this.val(i.a[0]).code, all = view.m ? `${view.m} += ${view.m} == ${view.n}; ` : '';
        this.line(`if (UNLIKELY((u64)${at} >= ${view.n}) && ${at} == ${view.n} && ${this.av(i.a[0]).f ? `${o} > 1 && ` : ''}${at} < CAP_ALONE(${o})) { ${all}LEN(${o}) = ++${view.n};${this.resize(i)} }`);
      }
      this.line(`if (LIKELY((u64)${at} < ${view.n})) {`);
    } else if (!given && !this.safe.has(i)) this.line(`if (UNLIKELY((u64)${at} >= ${this.most(view)})) ${this.fall(i)}`);
    this.line(`((struct G${g.id}*)(${view.p} + ${at} * ${EACH[rep]}))->v = ${value()};`);
    const els = `(u32)(${view.p} - 8 - (char*)MEM)`;
    this.notInts(rep, v, s, els);
    if (this.heapValue(v) && (rep === 'ref' || rep === 'box')) this.line(`${this.unlessNumber(v, rep, s)}WBA(${this.val(i.a[0]).code}, ${els}, 8 + (u32)${at} * ${EACH[rep]});`);
    if (this.clean || given) return;
    this.line('} else {');
    this.anysetelem(i);
    this.refresh(i);
    this.line('}');
  }
  // where the clean copy can go up to
  most(view) { return this.clean.steady ? view.n : view.m ?? view.n; }
  // carries on in the second copy of a loop
  fall(i) {
    if (this.plainly) return this.plainFall(i);
    this.falls.add(i);
    return `goto Lf${i.id};`;
  }
  isUndefined(av, rep, code) { return av.f === U && !av.o.length ? '' : `${code} == ${{ ref: '1u', box: 'JV_UNDEFINED_BITS' }[rep] ?? 'UNDEF_N'} && `; }
  hasIndex(o, k, done) {
    const at = this.temp('i64', this.index(k));
    this.dispatch(o.av.o, o.code, ({ elem }) => {
      const { av } = elem, rep = this.em.rep(elem), x = `M(G${this.layout.group(elem).id}, ELS(${o.code}), 8 + ${at} * ${EACH[rep]})`;
      const gap = rep === 'tb' ? ` && ${x} != 3` : av.f & U && rep !== 'b' && rep !== 'i32' && rep !== 'x' ? ` && !(${this.isUndefined(av, rep, rep === 'f64' ? `BD(${x})` : x)}ELKIND(ELS(${o.code})) & GAPS)` : '';
      return { text: gap, v: gap };
    }, gap => done({ av: BOOLEAN, rep: 'b', code: `((u64)${at} < LEN(${o.code})${gap})` }));
  }
  notInts(rep, v, code, els) {
    if (v.av.f & U && EACH[rep] > 1 && rep !== 'i32') this.line(`if (${this.isUndefined(v.av, rep, rep === 'f64' ? `BD(${code})` : code)}ELKIND(${els}) & GAPS) ELKIND(${els}) &= ~GAPS;`);
    const not = v.rep === 'i64' && /^\w+$/.test(v.code) ? `${v.code} != (int)${v.code}` : `!ISI(${code})`;
    if (rep === 'ti' && !this.whole(v.av)) this.line(`if (${v.av.f & I ? `${not} && ` : ''}ELKIND(${els}) & INTS) ELKIND(${els}) &= ~INTS;`);
  }
  anysetelem(i) {
    const o = this.receiver(i, true), v = this.val(i.a[2]);
    if (isBot(o.av)) return;
    const k = this.key(i, i.a[1]), grows = this.appendOf(i);
    if (grows) return this.ropeSet(i, o, grows, k);
    this.split(o, o => {
      const arrays = this.arrays(o.av), objects = o.av.o.filter(x => x.kind !== 'array');
      const any = () => this.line(`${this.em.typedSet(this.f.strict)}(TYPED_B | ${o.code}, ${this.em.conv(k, 'box')}, ${this.em.conv(v, 'box')});`);
      const array = arrays => this.byKey(k, k => {
        if (arrays.every(x => isBot(x.extra.av)) || !(k.av.f & ~(I | NZ)) && k.av.lo >= 0) return this.putelem(o.code, arrays, this.index(k), v, false, i);
        this.line(`if (UNLIKELY(${this.index(k)} < 0)) {`);
        any();
        this.line('} else {');
        this.putelem(o.code, arrays, this.index(k), v, false, i);
        this.line('}');
      }, any);
      const object = list => {
        const at = this.keysAt(i.a[1], i.a[0], list);
        if (at) return this.eachKey(at, ({ name, classes }) => this.setprop(i, name, v, { ...o, av: withFlags(o.av, 0, classes) }));
        const to = { ...o, av: withFlags(o.av, 0, list) }, all = this.a.keyStrings((k.text ?? k).av), names = all && [ ...new Set(all) ];
        if (!names) return any();
        if (names.length === 1) return this.setprop(i, names[0], v, to);
        const b = { ...k, rep: 'box', code: this.em.conv(k, 'box') };
        for (const s of names) {
          this.line(`if (${this.keyIs(b, s)}) {`);
          this.setprop(i, s, v, to);
          this.line('} else');
        }
        this.line('__builtin_unreachable();');
      };
      if (!objects.length) return array(arrays);
      if (!arrays.length) return object(objects);
      this.line(`if (${this.among(`CID(${o.code})`, arrays, o.av.o)}) {`);
      array(arrays);
      this.line('} else {');
      object(objects);
      this.line('}');
    }, o => {
      const kinds = buffers(o.av);
      if (!kinds || k.av.f & ~(NUM | NZ | U) || k.av.o.length || v.av.o.length || kinds.some(x => v.av.f & (holdsBigs(x) ? ~BIG : O | BIG | SYM))) return this.genericSetElem(i, o, k, v);
      const s = new Map(kinds.map(kind => [ kind, this.stored(kind, v) ]));
      this.buffered(o, k, (kind, e) => this.line(`${e} = ${s.get(kind)};`), () => this.starts?.has(i) ? this.line(this.exit(i)) : this.genericSetElem(i, o, k, v), () => {});
    });
  }
  // v to the end of a list, for the push i. How many are in it then
  pushelem(obj, arrays, v, i) {
    const view = this.resizing(i), again = this.resize(i);
    if (!view) {
      this.putelem(obj, arrays, `LEN(${obj})`, v, true);
      if (again) this.line(again.slice(1));
      return `LEN(${obj})`;
    }
    const { n, p, c } = view, g = this.layout.group(arrays[0].elem), rep = this.layout.repOf(g), size = EACH[rep];
    const end = `((struct G${g.id}*)(${p} + (u64)${n} * ${size}))->v`, reload = `${p} = P(ELS(${obj}), 8); ${c} = CAP_ALONE(${obj});`;
    this.line('{');
    if (rep === 'ti' && v.rep === 'i64' && !this.whole(v.av)) {
      const x = this.temp('i64', v.code);
      this.em.needs(PUSH_SUM);
      this.line(`if (LIKELY(${x} == (int)${x} && ${n} < ${c})) { ${end} = BI((int)${x}); LEN(${obj}) = ++${n}; } else { arr_push_sum(${obj}, ${x}); ${n} = LEN(${obj}); ${reload} }`);
    } else {
      const s = this.temp(CTYPE[rep], this.em.conv(v, rep, told(g))), els = `(u32)(${p} - 8 - (char*)MEM)`;
      this.line(`if (UNLIKELY(${n} >= ${c})) { arr_grow(${obj}, ${KIND[rep]}, ${n}); ${n} = LEN(${obj}) - 1; ${reload} }`);
      this.line(`${end} = ${s};`);
      this.line(`LEN(${obj}) = ++${n};`);
      this.notInts(rep, v, s, els);
      if (this.heapValue(v) && (rep === 'ref' || rep === 'box')) this.line(`${this.unlessNumber(v, rep, s)}WBA(${obj}, ${els}, ${n} * ${size}${size < 8 ? ` + ${8 - size}` : ''});`);
    }
    if (again) this.line(again.slice(1));
    this.line('}');
    return n;
  }
  putelem(obj, arrays, index, v, append = false, i = null) {
    const slot = arrays[0].elem, rep = this.em.rep(slot);
    this.line('{');
    const at = this.temp('i64', index);
    const s = this.temp(CTYPE[rep], this.em.conv(v, rep, told(this.layout.group(slot))));
    const grow = `arr_grow(${obj}, ${KIND[rep]}, ${at});`, longer = `LEN(${obj}) = (u32)${at} + 1;`;
    if (append) this.line(`if (UNLIKELY(${at} >= CAP_ALONE(${obj}))) ${grow}`);
      else if (!i || !this.inRange(i)) {
        const again = i && !this.viewOf(i) ? this.resize(i) : '';
        this.line(`if (UNLIKELY((u64)${at} >= LEN(${obj}))) ${i && !this.entries && this.often(i) && !this.viewOf(i) ? `{ if (LIKELY(${at} == LEN(${obj}) && ${at} < CAP_ALONE(${obj}))) ${longer} else ${grow}${again} }` : again ? `{ ${grow}${again} }` : grow}`);
      }
    const e = this.temp('u32', `ELS(${obj})`);
    this.line(`M(${this.em.struct(slot)}, ${e}, 8 + ${at} * ${EACH[rep]}) = ${s};`);
    // also after growing: the C compiler sees a counter then, and keeps it in a register
    if (append) this.line(longer);
    this.notInts(rep, v, s, e);
    if (this.heapValue(v) && (rep === 'ref' || rep === 'box')) this.line(`${this.unlessNumber(v, rep, s)}WBA(${obj}, ${e}, 8 + (u32)${at} * ${EACH[rep]});`);
    this.line('}');
  }

  param(kind, slot, n) {
    if (this.c.sig.library) return this.libraryParam(kind, n);
    const p = this.c.sig.params.find(p => p.kind === kind && (kind !== 'arg' || p.slot === slot || p.n === n && n !== undefined));
    if (p?.jsval) return { av: slot.av, rep: 'box', code: `${this.c.sig.generic ? 'porf_pack' : packer(slot.av)}(${p.code})` };
    if (p?.local) return { av: slot.av, rep: 'ref', code: `LOCAL(${p.code})` };
    if (isBot(slot.av)) return { av: BOT, rep: 'x', code: '0' };
    if (this.layout.isConst(slot.av)) { const rep = valueRep(slot.av); return { av: slot.av, rep, code: this.em.literal(slot.av, rep) }; }
    if (!p) throw new Error('missing parameter ' + kind);
    if (p.rep === 'slice') return { av: slot.av, rep: 'box', code: `slice_text(${p.code})` };
    return { av: slot.av, rep: p.rep, code: p.code };
  }

  // [ C code for its address, offset, slot ]
  variable(envInstr, b) {
    let d = this.a.rootEnv(this.av(envInstr)), code = null;
    const dynamic = e => this.layout.dynamic(e);
    const dyn = () => code ??= this.envCode(envInstr);
    while (d.scope !== b.scope) {
      const p = this.a.rootEnv(d.parent);
      if (dynamic(p)) code = dynamic(d) ? `M(Env, ${dyn()}, 4)` : `(IMG + ${this.em.image.env(this.a.envOf(d.env.parent))})`;
      d = p;
    }
    const slot = d.vars.get(b);
    if (!dynamic(d)) return { obj: `(IMG + ${this.em.image.env(d)})`, slot };
    return { obj: dyn(), slot };
  }
  envCode(i) {
    const d = this.av(i);
    if (d && !this.layout.dynamic(d) || this.c.ssa.none.has(i)) return '0';
    if (i.op === 'env' && this.c.fn.program) return `(IMG + ${this.em.image.env(i.x ? this.a.envOf(i.x) : d)})`;
    return i.op === 'env' ? this.c.sig.generic ? 'tenv' : 'te' : 'v' + i.id;
  }

  callTarget(i, x, fv, thisv, args, done, opts = {}) {
    const { a, em } = this;
    if (x.kind === 'native') {
      if (!opts.own && (x.native === 'Object.prototype.hasOwnProperty' || x.native === 'Object.hasOwn') && !opts.isNew && !opts.list) {
        const [ o, k ] = x.native === 'Object.hasOwn' ? args : [ thisv, args[0] ], own = this.loopKey(o?.i, k?.i);
        if (this.ownsLoopKey(o, k)) return done({ av: BOOLEAN, rep: 'b', code: '1' });
        if (own) {
          this.line(`if (${own.test}) {`);
          done({ av: BOOLEAN, rep: 'b', code: '1' });
          this.line('} else {');
          this.callTarget(i, x, fv, thisv, args, done, { ...opts, own: true });
          this.line('}');
          return;
        }
      }
      if (opts.list) return this.nativeList(i, x.native, fv, thisv, opts.list, done, opts.isNew);
      // but what our own texts give is looked at: the room for a set, see `fill`
      if (args.length > takes(x.native) && !(opts.isNew && this.c.fn.written === x.native)) args = args.slice(0, takes(x.native));
      const own = x.native === 'Function.prototype.bind' ? a.binderFor(this.c, i, thisv.av, args.map(x => x.av)) : a.library(this.c, i, x.native, thisv.av, args.map(x => x.av), !!opts.isNew);
      if (own) {
        const maker = a.maker(x.native, opts.isNew);
        return this.callTarget(i, own, em.constV(undefined), maker ? { av: maker, rep: 'box', code: em.literal(maker, 'box') } : thisv, args, done, { ignored: opts.ignored });
      }
      if (x.native === 'Function.prototype.call') return this.callValue(i, thisv, args[0] ?? em.constV(undefined), args.slice(1), done, { ignored: opts.ignored });
      const from = slicesArgs(x.native, thisv.av, args.map(x => x.av));
      if (from !== null) {
        const [ to ] = this.av(i).o, typed = isTyped(to);
        return done({ av: typed ? objOf(to) : OBJECT, rep: typed ? 'ref' : 'box', code: this.listFrom(to, thisv, from) });
      }
      if (x.native === 'Function.prototype.apply') {
        const self = args[0] ?? em.constV(undefined), list = args[1];
        return !list || !(list.av.f & ~NIL) && !list.av.o.length ? this.callValue(i, thisv, self, [], done, { ignored: opts.ignored }) : this.callList(i, thisv, self, this.applied(list), done);
      }
      return done(emitNative(this, i, x.native, thisv, args, !!opts.isNew));
    }
    if (x.kind !== 'func') { this.line(this.throwText('TypeError', 'value is not a function')); return; }
    if (opts.list) args = this.spread(opts.list, x.fn);
    if (!opts.isNew && !opts.isSuper && x.fn.cls && (x.fn.kind === 'constructor' || x.fn.kind === 'derived')) { this.line(this.throwText('TypeError', `Class constructor ${x.fn.jsName} cannot be invoked without 'new'`)); return; }
    let t = opts.list && !isTyped(x) && (this.c.general ?? this.c).nodes[i.id]?.blind ? a.cloneFor(x, ANY, 0, null, true) : this.versionOf(x, thisv, args, i, opts.list ? null : args.length, opts.ignored);
    const place = t.fn.generator ? this.placed(i) : null;
    if (place) t = place.steps; else if (suspends(t)) return this.callCoroutine(i, t, fv, thisv, args, done, opts);
    if (this.often(i)) t.often = true;
    if (!t.sig) t.given = args.map(x => x.rep === 'box' && !this.wideCode(x.code));
    const sig = em.signature(t);
    const env = () => this.calleeOf(fv.code)?.env || `M(Env, (u32)${fv.code}, 4)`;
    const row = opts.list && sig.params.some(p => p.kind === 'argv') ? this.rowOf(opts.list) ?? this.rowOf({ plain: true, fresh: true, av: OBJECT, code: this.temp('u64', this.listFrom(null, { ...opts.list, kept: true }, 0)) }) : null;
    const list = sig.params.map(p => {
      if (p.local) return p.kind === 'out' ? this.placeFor(i) : localOf(p.kind === 'this' ? thisv : args[p.n]);
      switch (p.kind) {
        case 'env': return env();
        case 'self': return em.conv(fv, p.rep, p.slot?.av ?? null);
        case 'newt': return em.conv(opts.newt ?? em.constV(undefined), p.rep, p.slot?.av ?? null);
        case 'argc': return row?.n ?? String(args.length);
        case 'argv': return row?.at ?? packedList(args.map(x => this.arg(x)));
        case 'rest': {
          const to = sig.generic ? null : em.restOf(t);
          return opts.list ? this.listFrom(to, t.all ? { ...opts.list, kept: true } : opts.list, t.fn.rest) : this.restArray(to, args.slice(t.fn.rest));
        }
        case 'all': {
          const to = sig.generic ? null : em.allOf(t);
          return opts.list ? this.listFrom(to, opts.list, 0) : this.restArray(to, args);
        }
        case 'this': {
          if (t.wraps && !t.sig.generic && thisv.av.f & WRAPPED) {
            const { f } = thisv.av, b = this.temp('u64', em.conv(thisv, 'box'));
            if (f & NIL) this.line(`if (ISNIL(${b})) ${b} = ${em.literal(a.avOf(a.realm.global), 'box')};`);
            this.line(`if (${this.primitiveTest(f, b)}) {`);
            this.line(`${b} = ${em.conv(this.builtin('__ecma262_ToObject', [ { av: withFlags(thisv.av, WRAPPED, []), rep: 'box', code: b } ], OBJECT), 'box')};`);
            this.line('}');
            return em.conv({ av: a.givenThis(t, thisv.av), rep: 'box', code: b }, p.rep, p.slot?.av ?? null);
          }
          if (!t.sloppy || !(thisv.av.f & NIL)) return em.conv(thisv, p.rep, p.slot?.av ?? null);
          const g = a.avOf(a.realm.global), gv = { av: g, rep: 'box', code: em.literal(g, 'box') };
          if (!(thisv.av.f & ~NIL) && !thisv.av.o.length) return em.conv(gv, p.rep, p.slot?.av ?? null);
          const b = this.temp('u64', em.conv(thisv, 'box'));
          return em.conv({ av: join(withFlags(thisv.av, ~NIL), g), rep: 'box', code: `(ISNIL(${b}) ? ${gv.code} : ${b})` }, p.rep, p.slot?.av ?? null);
        }
      }
      const v = args[p.n] ?? em.constV(undefined);
      if (v.slice && p.rep !== 'slice' && v.i && this.sliced(v.i) && !this.made.has(v.i)) return em.conv({ ...v, code: this.ownText(v.i) }, p.rep, told(p.slot));
      return em.conv(v, p.rep, told(p.slot));
    });
    const given = list.map((x, n) => sig.params[n].jsval ? unpacked(x, sig.params[n].slot?.av) : x);
    if (place) return this.begins(place, given);
    if (t.fn.async) return this.runs(i, t, given, done);
    const code = `${sig.call}(${given.join(', ')})`;
    if (sig.ret) { done({ av: t.ret.av, rep: sig.ret, code: sig.wide ? `${packer(t.ret.av)}(${code})` : code, effect: true }); return; }
    this.line(code + ';');
    if (t.mute) return;
    if (t.filled) return done(em.constV(undefined));
    if (isBot(t.ret.av)) { this.line('__builtin_unreachable();'); return; }
    const rep = valueRep(t.ret.av);
    done({ av: t.ret.av, rep, code: em.literal(t.ret.av, rep) });
  }
  callValue(i, f, thisv, args, done, opts = {}) {
    if (this.a.callsAny(f.av)) return this.callAny(i, f, thisv, args, done, opts);
    const known = f.av.o.filter(x => (x.kind === 'func' || x.kind === 'native') && !x.some);
    const others = f.av.o.filter(x => !known.includes(x));
    if (!known.length) return this.line(this.throwText('TypeError', 'value is not a function'));
    if (f.av.f || others.some(x => !isTyped(x))) this.line(`if (UNLIKELY(${f.rep === 'ref' ? `${f.code} < 2` : f.rep === 'box' ? known.some(x => !isTyped(x)) ? `(${f.code} >> 43) != (${FUNC_B} >> 43) && !ISTYPED(${f.code})${known.some(callsNothing) ? ` && !CALLSNOTHING(${f.code})` : ''}` : `!ISTYPED(${f.code})` : '1'})) ${this.throwText('TypeError', 'value is not a function')}`);
    const cids = others.some(isTyped) && this.among(`CID((u32)${f.code})`, others.filter(isTyped), f.av.o.filter(isTyped));
    if (cids) this.line(`if (UNLIKELY(${f.rep === 'box' ? `ISTYPED(${f.code}) && (${cids})` : f.av.f ? `${f.code} > 1 && (${cids})` : cids})) ${this.throwText('TypeError', 'value is not a function')}`);
    const on = x => opts.read ? { ...thisv, av: this.a.calledOn(i, x, thisv.av), all: this.a.calledOn(i, x, (this.c.whole ?? this.c).vals[i.a[1].id]) } : thisv;
    this.split({ ...f, av: withFlags(f.av, 0, known) }, f => this.dispatch(f.av.o, f.code, c => ({ text: String(c.id), v: c }), c => {
      const self = on(c);
      if (isBot(self.av)) this.line('__builtin_unreachable();'); else this.callTarget(i, c, { ...f, av: objOf(c, c.single) }, self, args, done, opts);
    }),
      f => {
        const by = new Map();
        for (const x of f.av.o) if (x.kind === 'func' && f.av.o.length > 1) by.set(this.em.genericOf(x).index, [ ...by.get(this.em.genericOf(x).index) ?? [], x ]);
        if (by.size < 2) return this.callTarget(i, f.av.o[0], f, thisv, args, done, opts);
        const n = this.temp('u32', `*(u32*)(MEM + (u32)${f.code})`);
        let k = 0;
        for (const [ index, [ x ] ] of by) {
          this.line(`${k ? '} else ' : ''}${++k < by.size ? `if (${n} == \x01I${index}\x01) ` : ''}{`);
          this.callTarget(i, x, { ...f, av: objOf(x, x.single) }, thisv, args, done, opts);
        }
        this.line('}');
      });
  }
  // what a function gets of a list with any length, those without a name only have their type
  spread(list, fn) {
    const { lead, given = lead } = list, n = +(fn.rest ?? fn.node.params.length);
    return this.a.manyArgs(fn, given.map(x => x.av), list.e).map((av, k) => given[k] ?? (k < n ? this.nthOf(list, k - lead.length, av) : { av, rep: 'x', code: '' }));
  }
  nthOf(list, k, av) {
    const { em } = this;
    if (list.plain) return { av, rep: 'box', code: `porf_pack(${this.temp('jsval', `porf_arr_get((u32)${list.code}, ${k})`)})` };
    if (list.av.f === ARGS) { const v = this.argAt(k); return this.c.any ? { ...v, code: this.temp('u64', v.code) } : v; }
    const arrays = this.arrays(list.av), g = this.layout.group(arrays[0].elem), rep = this.layout.repOf(g), to = slotRep(av);
    const e = arrays.reduce((r, x) => join(r, x.elem.av), arrays[0].elem.av), none = em.conv(em.constV(undefined), to, av);
    return { av, rep: to, code: isBot(e) ? none : this.temp(CTYPE[to], `LEN(${list.code}) > ${k} ? ${em.conv(fromList(e, rep, `M(G${g.id}, ELS(${list.code}), ${8 + k * EACH[rep]})`), to, av)} : ${none}`) };
  }

  call(i) {
    const done = v => this.awaited(i) ? this.waitFor(v) : this.assign(i, v), opts = { ignored: this.ignores(i) };
    if (i.op === 'call') {
      const self = this.val(i.a[1]), read = this.a.readUnder(i, self.av) !== null;
      this.callValue(i, this.val(i.a[0]), self, this.args(i, 2), done, { ...opts, read });
      if (this.shaky?.has(i)) this.refresh(i);
      return;
    }
    const { key } = i.x;
    if (key === 'join' && this.folded.has(i.a[0])) return done(rejoin(this, i));
    const o = this.callable(this.receiver(i), key), args = this.args(i, 1);
    if (isBot(o.av) || this.readBefore(i) && isBot(this.av(i.x.first))) return;
    const bytes = i.op === 'callm' && this.bytesOf(i);
    if (bytes) return this.bytesCall(i, o, bytes);
    const all = o => this.split(o, o => this.callMethod(i, o, key, args, done, opts), o => this.callRest(i, o, key, args, done, opts));
    const maybe = i.op === 'callm' && !this.once() && this.bytesMaybe(i);
    if (maybe) this.bytesTry(i, o, maybe, args, all); else all(o);
  }
  // the others throw
  callable(o, key) {
    const { av, is, not } = this.a.callees(o.av, key);
    if (!is) return o;
    const b = this.temp('u64', this.em.conv(o, 'box')), test = kind => ({ String: `ISSTR(${b})`, Number: `ISNUM(${b})`, Boolean: `ISBOOL(${b})`, BigInt: `(${b} >> 43) == (${hex(boxBits(TYPES.bigint))} >> 43)`,
      Symbol: `(${b} >> 43) == (${hex(boxBits(TYPES.symbol))} >> 43)`, typed: `ISTYPED(${b})`, array: `(${b} >> 43) == (${ARRAY_B} >> 43)`, function: `(${b} >> 43) == (${FUNC_B} >> 43)` })[kind];
    this.line(`if (UNLIKELY(${is.includes('object') ? not.map(test).join(' || ') : `!(${is.map(test).join(' || ')})`})) ${this.throwText('TypeError', `${key} is not a function`)}`);
    return { ...o, av, rep: 'box', code: b };
  }
  callRest(i, o, key, args, done, opts) {
    const over = (this.c.general ?? this.c).nodes[i.id]?.over;
    if (!over) return this.callOthers(i, o, key, args, done, opts);
    const b = this.temp('u64', this.em.conv(o, 'box'));
    // what these make depends on Array.prototype.constructor and its Symbol.species, which something unknown can be
    const makes = ANOTHER.test(key) && (this.link.changesSpecies() || this.a.givenTo('constructor')) ? ` && ${this.link.call('__Porffor_array_makesArrays', []).text}` : '';
    this.line(`if (LIKELY((${b} >> 43) == (${ARRAY_B} >> 43) && porf_arr_plain((u32)${b})${makes})) {`);
    this.callTarget(i, over.f, this.em.constV(undefined), { av: over.on, rep: 'box', code: b }, args.slice(0, takes('Array.prototype.' + key)), done, opts);
    this.line('} else {');
    this.callOthers(i, { ...o, rep: 'box', code: b }, key, args, done, opts);
    this.line('}');
  }
  callOthers(i, o, key, args, done, opts) {
    const text = o.av.f & O && (this.c.general ?? this.c).nodes[i.id]?.text;
    if (!text) return this.callUntyped(i, o, key, args, done, opts);
    const jv = this.em.conv(o, 'jv'), v = /^\w+$/.test(jv) ? { av: o.av, rep: 'jv', code: jv } : { ...o, rep: 'box', code: this.temp('u64', this.em.conv(o, 'box')) };
    const is = `${v.rep === 'jv' ? 'J' : ''}ISSTR(${v.code})`, typed = code => this.callTarget(i, text.f.o[0], this.em.constV(undefined), { av: STRING, rep: 'box', code }, args, done, opts);
    const given = this.em.conv({ ...v, av: STRING }, 'box');
    if (!text.only) {
      this.line(`if (${is}) {`);
      typed(given);
      this.line('} else {');
      this.callUntyped(i, v, key, args, done, opts);
      return this.line('}');
    }
    const s = this.temp('u64', given);
    this.line(`if (UNLIKELY(!${is})) {`);
    this.line(`${s} = ${this.textFor(key, { ...v, av: ANY })};`);
    this.line('}');
    typed(s);
  }
  callUntyped(i, o, key, args, done, opts) {
    const general = () => this.genericMethod(i, o, key, args, done);
    if ((this.c.general ?? this.c).nodes[i.id]?.outside || this.a.leaves(this.v, i, o.av)) return general();
    if (o.av.f & O || this.a.now?.general) {
      if (!(this.c.general ?? this.c).nodes[i.id]?.byName || !this.used.has(i) || this.known(i)) return general();
      // the program has no method of that name, as far as it's known
      return this.genericMethod(i, o, key, args, v => {
        const av = this.full(i), { f } = av, b = this.temp('u64', this.em.conv(v, 'box')), end = n => this.em.conv(this.em.constV(n), 'f64');
        const number = `ISNUM(${b})${f & (D | NAN) ? '' : ` && UD(${b}) >= ${end(av.lo)} && UD(${b}) <= ${end(av.hi)} && UD(${b}) == (double)(i64)UD(${b})`}${f & NZ ? '' : ` && ${b} != 1ull << 63`}`;
        const is = [ f & S && `ISSTR(${b})`, f & NUM && number, f & BOOL && `ISBOOL(${b})`, f & NIL && `ISNIL(${b})`, f & BIG && `ISTAG(${b}, ${TYPES.bigint})`, (f & O || av.o.length) && `ISOBJECT(${b})` ].filter(Boolean);
        this.line(`if (UNLIKELY(!(${is.join(' || ')}))) ${this.throwText('TypeError', `The method ${key} was given to an object by a name made at runtime`)}`);
        done({ av, rep: 'box', code: b });
      }, ANY);
    }
    const list = this.a.methods(this.v, o.av, key);
    if (!list.length) return this.line(this.throwText('TypeError', `${key} is not a function`));
    if (this.a.mixedMethods(list)) return general();
    const each = ([ thisAv, f ]) => {
      if (!f.o.length) return this.line(this.throwText('TypeError', `${key} is not a function`));
      const rep = valueRep(thisAv, true);
      const k = this.layout.isConst(f) ? this.constSource(f).v : this.readBefore(i)?.rest ? { ...this.val(i.x.first), av: f } : this.methodOf(o, key, f);
      this.callValue(i, k, { av: thisAv, rep, code: this.em.conv(o, rep, thisAv), char: o.char, pairs: o.pairs, slice: o.slice }, args, done, opts);
    };
    if (list.length === 1 || list.every(([ , f ]) => f.o[0] === list[0][1].o[0])) return each(list.length === 1 ? list[0] : [ o.av, list[0][1] ]);
    const b = this.em.conv(o, 'box');
    list.forEach((l, n) => {
      const cond = l[0].f & S ? `ISSTR(${b})` : l[0].f & NUM ? `ISNUM(${b})` : `ISBOOL(${b})`;
      this.line(`${n ? '} else ' : ''}${n === list.length - 1 ? '' : `if (${cond}) `}{`);
      each(l);
    });
    this.line('}');
  }
  callMethod(i, o, key, args, done, opts = {}) {
    const read = this.readBefore(i)?.typed ? this.val(i.x.first) : null;
    this.dispatch(o.av.o, o.code, c => {
      const src = this.source(c, key, o.code), held = this.a.heldBy(c, o.av.inst, key), f = held ?? src.v.av;
      if (read && (src.v.getter || !this.layout.isConst(f))) return { text: `early ${c.id}`, v: { f: { ...read, av: src.v.getter ? this.a.lookup(c, key, this.v, i) : f }, thisAv: objOf(c, o.av.inst) } };
      if (src.v.getter) return { text: src.text, v: { get: src.v, thisAv: objOf(c, o.av.inst) } };
      const thisAv = objOf(c, o.av.inst);
      const fixed = this.layout.isConst(f) && f.o.length === 1 && f.o[0].kind === 'func' && !(f.o[0].fn.cls && f.o[0].fn.constructs);
      const t = fixed ? this.versionOf(f.o[0], { av: thisAv, code: o.code }, args, i, args.length, opts.ignored) : null;
      // one version can be of several closures
      const own = t && this.em.signature(t).params.some(p => p.kind === 'env' || p.kind === 'self');
      return { text: !t ? `${src.text} ${c.id}` : own ? `c${t.id} ${f.o[0].id}` : `c${t.id}`, v: { f: held ? this.constSource(held).v : src.v, thisAv } };
    }, (v, classes) => {
      const av = classes.length === 1 ? v.thisAv : withFlags(o.av, 0, classes);
      // the getter runs even when nothing of the function it gives is needed
      if (v.get) return this.found(i, v.get, classes, o, f => this.callValue(i, f.effect ? { av: f.av, rep: f.rep, code: this.temp(CTYPE[f.rep], f.code) } : f, { av, rep: 'ref', code: o.code }, args, done, opts));
      this.callValue(i, v.f, { av, rep: 'ref', code: o.code }, args, done, opts);
    });
  }
  construct(i, args = this.args(i, 1), opts = {}) {
    const f = this.val(i.a[0]);
    const done = v => this.assign(i, v);
    if (f.av.f & O || f.av.o.some(x => x.kind !== 'func' && x.kind !== 'native') || f.av.o.filter(x => !isTyped(x)).length > 1) return this.genericNew(i, f, args, done, opts);
    if (f.av.f) this.line(`if (UNLIKELY(${f.rep === 'ref' ? `${f.code} < 2` : f.rep === 'box' ? `!ISOBJECT(${f.code})` : '1'})) ${this.throwText('TypeError', 'value is not a constructor')}`);
    if (!f.av.o.length) return;
    const one = (x, f) => {
      if (x.kind === 'native') return this.callTarget(i, x, f, this.em.constV(undefined), args, done, { ...opts, isNew: true });
      if (!x.fn.constructs) return this.line(this.throwText('TypeError', 'value is not a constructor'));
      this.constructWith(i, x, f, args, done, opts);
    };
    this.split({ ...f, av: withFlags(f.av, 0) }, f => this.dispatch(f.av.o, f.code, c => ({ text: String(c.id), v: c }), x => one(x, { ...f, av: objOf(x, x.single) })), f => one(f.av.o[0], f));
  }
  prototypeOf(x, f) {
    if (isTyped(x) || x.single || this.layout.isConst(this.a.lookup(x, 'prototype'))) return this.source(x, 'prototype', f.code).v;
    return this.methodOf(f, 'prototype', objOf(this.a.protoOf(x)));
  }
  constructWith(i, x, f, args, done, opts = {}) {
    const cls = this.a.constructed(x, this.c, i), home = this.homes?.get(i), self = home ? this.makeLocal(home, cls) : isTyped(cls) ? { av: objOf(cls), rep: 'ref', code: this.temp('u32', `${this.em.allocator(cls)}()`) } : { av: objOf(cls), rep: 'box', code: this.genericThis(f) };
    if (cls.up) this.store(cls.up, self.code, this.layout.group(cls.up).off, this.prototypeOf(x, f));
    this.callTarget(i, x, f, self, args, r => this.constructed(r, self, done), { ...opts, isNew: true, newt: { ...f, av: objOf(x, x.single) } });
  }
  constructed(r, self, done) {
    if (!r.av.o.length && !(r.av.f & O)) { if (r.effect) this.line(r.code + ';'); return done(self); }
    if (r.rep === 'ref' && self.rep === 'ref') {
      const q = this.temp('u32', r.code);
      return done({ av: join(withFlags(r.av, 0), self.av), rep: 'ref', code: `(${q} > 1 ? ${q} : ${self.code})` });
    }
    const q = this.temp('u64', this.em.conv(r, 'box'));
    done({ av: join(withFlags(r.av, O), self.av), rep: 'box', code: `(ISOBJECT(${q}) ? ${q} : ${this.em.conv(self, 'box')})` });
  }

  toprim(i) {
    const v = this.val(i.a[0]);
    if (this.fast && this.v.checks.has(i)) {
      this.line(`if (UNLIKELY(${v.rep === 'ref' ? `${v.code} > 1` : `${v.av.f & NUM && /^\w+$/.test(v.code) ? `!ISNUM(${v.code}) && ` : ''}ISOBJECT(${v.code})`})) ${this.exit(i)}`);
      return this.assign(i, { ...v, av: withFlags(v.av, -1, []) });
    }
    this.toPrimitive(i, v, i.x, v => { if (i.numeric) this.refuseSymbol(v); this.assign(i, v); });
  }
  refuseSymbol(v, to = 'number') { if (v.av.f & SYM) this.line(`if (UNLIKELY(${this.hasType(v, 'symbol')})) ${this.throwText('TypeError', `Cannot convert a Symbol value to a ${to}`)}`); }
  // a part of a sum fails before anything after it happens
  refuseText(i) {
    const parts = i.a.filter(x => this.av(x).f & SYM && !this.folded.has(x));
    if (!parts.length) return;
    let [ sum ] = i.uses;
    while (this.folded.has(sum)) [ sum ] = sum.uses;
    if (this.c.ssa.instrs.slice(i.id + 1, sum.id).some(x => !this.folded.has(x) && this.effect(x))) for (const x of parts) this.refuseSymbol(this.val(x), 'string');
  }
  primitive(i, v, hint) {
    if (!v.av.o.length && !(v.av.f & O)) return v;
    let av = withFlags(v.av, ~O, []);
    if (v.av.f & O || v.av.o.some(o => !isTyped(o) && !this.a.isTime(o, hint))) av = join(av, new AV(S | NUM | NZ | NIL | BOOL | BIG | SYM, -Infinity, Infinity));
      else for (const o of v.av.o) av = join(av, this.a.toPrim(this.v, i, o, hint));
    const rep = valueRep(av), t = 'x' + this.temps++;
    if (rep === 'x') { this.toPrimitive(i, v, hint, () => {}); return { av, rep, code: '0' }; }
    this.line(`${CTYPE[rep]} ${t};`);
    this.toPrimitive(i, v, hint, v => this.line(`${t} = ${this.em.conv(v, rep, av)};`));
    return { av, rep, code: t };
  }
  dates() { this.link.include('__Porffor_date_read'); }
  timeOf(v) {
    this.dates();
    return this.temp('double', `*(f64*)P(${this.em.conv(v, 'box')}, 0)`);
  }
  toPrimitive(i, v, hint, done) {
    if (!v.av.o.length && !(v.av.f & O)) return done(v);
    const { a } = this;
    const order = hint === 'string' ? [ 'toString', 'valueOf' ] : [ 'valueOf', 'toString' ];
    this.split(v, o => this.dispatch(o.av.o, o.code, c => ({ text: String(c.id), v: c }), c => {
      for (const m of order) {
        const f = a.lookup(c, m), x = f.o[0];
        if (!x || x.native === 'Object.prototype.valueOf' && f.o.length === 1) continue;
        this.found(i, this.source(c, m, o.code).v, [ c ], o, f => {
          const { converting } = this;
          this.converting = c;
          this.callValue(i, f, { av: objOf(c, c.single), rep: 'ref', code: o.code }, [], v => { this.converting = converting; done(v); this.converting = c; });
          this.converting = converting;
        });
        this.refresh(i);
        return;
      }
      this.line(this.throwText('TypeError', 'Cannot convert object to primitive value'));
    }), v => {
      if (!v.av.o.length && !(v.av.f & O)) return done(v);
      if (v.av.f & O || !v.av.o.every(o => a.isTime(o, hint))) return this.genericPrimitive(i, v, hint, done);
      const x = { av: v.av, rep: 'box', code: this.temp('u64', this.em.conv(v, 'box')) };
      if (v.av.f) {
        this.line(`if (!ISOBJECT(${x.code})) {`);
        done({ ...x, av: withFlags(v.av, -1, []) });
        this.line('} else {');
      }
      done({ av: TIME, rep: 'f64', code: this.timeOf(x) });
      if (v.av.f) this.line('}');
    });
  }

  instanceOf(i) {
    const v = this.val(i.a[0]), f = this.av(i.a[1]), av = this.av(i);
    if (this.a.decides(f) || f.f & O && this.a.customizes(f, 'hasInstance') || !(f.f & O) && !f.o.some(x => x.kind === 'func' || x.kind === 'native')) return this.genericBinaryOp(i, 'instanceof', v, this.val(i.a[1]));
    this.split(v, o => {
      const is = o.av.o.map(x => this.a.isInstance(x, f));
      if (is.includes(SOME)) return this.dispatch(o.av.o, o.code, c => { const r = is[o.av.o.indexOf(c)]; return { text: r === SOME ? r + c.id : String(r), v: r === SOME ? c : r }; }, c => {
        if (typeof c === 'boolean') return this.assign(i, this.em.constV(c));
        const right = this.val(i.a[1]);
        this.dispatch(right.av.o, right.code, x => ({ text: String(x.id), v: x }), x => {
          const p = this.prototypeOf(x, right);
          this.assign(i, { av, rep: 'b', code: `((u32)(${this.above(c, p.av.o[0], o.code)}) == (u32)${this.em.conv(p, 'ref')})` });
        });
      });
      const yes = o.av.o.filter((x, n) => is[n]), no = o.av.o.filter((x, n) => !is[n]);
      this.assign(i, { av, rep: 'b', code: `(${this.among(`CID(${o.code})`, yes, o.av.o)})` });
    }, o => {
      if (!(o.av.f & O) && !o.av.o.length && f.o.length && !f.f && f.o.every(x => x.kind === 'native' || x.kind === 'func')) return this.assign(i, this.em.constV(false));
      const layout = x => { const p = isTyped(x) && this.a.lookup(x, 'prototype'); return p && !p.f && p.o.every(isTyped); };
      // not even proxies have such a prototype, but theirs is asked for
      const none = () => {
        if (this.link.proxies() && (o.av.f & O || o.av.o.some(x => x.type === TYPES.proxy))) {
          const b = this.temp('u64', this.em.conv(o, 'box'));
          this.line(`if ((${b} >> 43) == (PROXY_B >> 43)) {`);
          this.genericNative(i, 'Object.prototype.isPrototypeOf', { av: OBJECT, rep: 'jv', code: this.link.object('__Object_prototype').text }, [ { ...o, rep: 'box', code: b } ], false, () => {});
          this.line('}');
        }
        this.assign(i, this.em.constV(false));
      };
      if (!f.f && f.o.every(layout) || !(o.av.f & O) && o.av.o.every(x => this.a.isInstance(x, f) === false)) return none();
      const right = this.val(i.a[1]);
      this.split(right, r => this.dispatch(r.av.o, r.code, c => c.kind !== 'func' ? { text: 'no', v: null } : c.fn.prototyped || !isBot(this.a.field(c, 'prototype').av) ? this.source(c, 'prototype', r.code) : { text: 'none', v: { none: true } }, p => {
        // arrow functions and methods have no prototype unless given one
        if (p?.none) {
          this.line(`if (ISOBJECT(${this.em.conv(o, 'box')})) ${this.throwText('TypeError', "Function has non-object prototype in instanceof check")}`);
          return this.assign(i, this.em.constV(false));
        }
        if (!p) return this.line(this.throwText('TypeError', 'instanceof right-hand side is not a function'));
        if (isBot(p.av) || !p.av.f && p.av.o.every(isTyped)) return none();
        const b = this.temp('u64', this.em.conv(p, 'box'));
        this.line(`if (ISTYPED(${b})) {`);
        none();
        if (p.av.f & ~O) {
          this.line(`} else if (!ISOBJECT(${b})) {`);
          this.line(`if (ISOBJECT(${this.em.conv(o, 'box')})) ${this.throwText('TypeError', "Function has non-object prototype in instanceof check")}`);
          this.assign(i, this.em.constV(false));
        }
        this.line('} else {');
        this.genericNative(i, 'Object.prototype.isPrototypeOf', { av: withFlags(p.av, O, p.av.o.filter(x => !isTyped(x))), rep: 'box', code: b }, [ o ], false, x => this.assign(i, x));
        this.line('}');
      }), r => this.genericBinaryOp(i, 'instanceof', o, r));
    });
  }

  enter(i, after) { if (this.slow === null && this.entries) for (const e of this.entries) if (e.i === i && e.after === after) this.line(`Le${e.n}:;`); }
  instr(i) {
    this.enter(i, false);
    if (!this.clean && this.falls.has(i)) {
      // the plain copy has other views
      const region = this.plain?.get(i.b) && this.views.get(i.b);
      this.line(region ? `if (0) { Lf${i.id}:; ${this.setViews(region)}${this.forget(i.b)} }` : `Lf${i.id}:;`);
    }
    const row = this.rows?.get(i);
    if (row) { if (row.at(-1) === i) this.setRow(row); }
      else if (this.used.has(i)) {
      this.makeTexts(i);
      this.op(i);
      this.made.clear();
    }
    this.enter(i, true);
  }
  initEnv(i, d) {
    for (const s of d.slots) {
      const g = this.layout.group(s), rep = this.layout.repOf(g);
      if (s.binding.early) this.line(`M(G${g.id}, v${i.id}, ${s.off}) = ${rep === 'box' ? 'TDZ_B' : rep === 'jv' ? `porf_box(0, ${TYPES.__porffor_closureenv})` : '0'};`);
        else if (!/^(b|i32|i64|bi|bu)$/.test(rep)) this.line(`M(G${g.id}, v${i.id}, ${s.off}) = ${rep === 'slice' ? '(slice){ 0 }' : this.em.literal(UNDEF, rep)};`);
    }
  }
  // what can add to a text, or move it, from a read of it until the sum made with that. null when that is further away
  stirs(get, sum) {
    const from = get.b.ins.indexOf(get), to = sum.b === get.b ? get.b.ins.indexOf(sum) : -1;
    return to < from ? null : get.b.ins.slice(from + 1, to).filter(x => !/^(br|tdz|global)$/.test(x.op) && this.effect(x));
  }
  grown(i) { const x = this.c.appends?.get(i); return !!x && x.get === i && (!x.general || x.own); }
  measured(i) { return this.grown(i) && this.used.has(i) && !this.isConst(i); }
  grownOf(live) { return [ ...new Set(live.map(x => { while (/^(refine|toprim|tdz)$/.test(x.op)) x = x.a[0]; return x; })) ].filter(x => this.grown(x)); }
  // own: objects without a layout can have it as well, and what those have isn't added to in place
  lengthOf(i, own = false) {
    if (!this.measured(i)) return;
    const s = this.em.conv({ av: this.av(i), rep: this.rep(i), code: 'v' + i.id }, 'box');
    const runs = this.stirs(i, this.c.appends.get(i).sum), early = x => x.b !== i.b || i.b.ins.indexOf(x) <= i.b.ins.indexOf(i);
    const known = runs?.every(x => x.op === 'toprim' && early(x.a[0])) ? runs.map(x => this.val(x.a[0])) : null;
    const held = known === null ? '1' : known.map(v => v.rep === 'jv' ? `JMAYOBJECT(${v.code})` : v.rep === 'box' ? `!ISSTR(${v.code}) && !ISNUM(${v.code})` : '1').join(' || ');
    this.line(`g${i.id} = ${own ? '1ull << 33 | ' : ''}${own ? '(' : ''}ISSTR(${s}) ? SLEN(${s}) : 0xffffffffull${own ? ')' : ''};`); // what it is made into has nothing added yet
    if (held) this.line(`${held === '1' ? '' : `if (UNLIKELY(${held})) `}{ porf_str_held++; g${i.id} |= 1ull << 32; }`);
  }
  appendOf(i) {
    const x = this.c.appends?.get(i);
    if (!x || !this.used.has(x.sum) || this.isConst(x.sum) || !this.used.has(x.get) || this.isConst(x.get)) return null;
    if (x.general) return this.rep(x.sum) === 'box' && this.rep(x.get) === 'box' && !this.checked(x.sum) && !this.checked(x.get) ? x : null;
    return this.extended.has(x.sum) ? x : null;
  }
  op(i) {
    const { em } = this;
    this.at = i;
    if (this.isConst(i) && !this.effect(i)) return;
    if (this.av(i) instanceof AV && i.a.length && i.op !== 'phi' && i.a.some(x => this.av(x) instanceof AV && isBot(this.av(x)))) { if (this.effect(i)) this.line('__builtin_unreachable();'); return; }
    this.startKey(i);
    if (this.plainly && this.plainOp(i)) return;
    if (this.folded.has(i) && /^(refine|toprim|tdz)$/.test(i.op)) return;
    switch (i.op) {
      case 'phi': case 'env': return;
      case 'cast': case 'rawbin': case 'rawlen': case 'setrawlen': case 'rawelem': case 'anyelem': case 'setrawelem': case 'rawdyn': return this.rawOp(i);
      case 'intrinsic': return finding[i.x.path] ? this.assign(i, { av: this.av(i), ...finding[i.x.path](this, this.args(i, 0), this.av(i)) }) : this.intrinsic(i);
      case 'flag': return; // its branch asks
      case 'libget': case 'libset': case 'libcall': return this.libraryOp(i);
      case 'const':
        if (this.av(i).f === TDZ) this.assign(i, { av: this.av(i), rep: 'box', code: 'TDZ_B' });
        return;
      case 'param': return this.assign(i, i.x < this.c.args.length ? this.param('arg', this.c.args[+i.x], +i.x) : em.constV(undefined));
      case 'this': return this.assign(i, this.thisValue());
      case 'self': return this.assign(i, this.param('self', this.c.self));
      case 'asks': return this.assign(i, { av: this.av(i), rep: 'b', code: `(${this.as(i.a[0], 'box')} == NULL_B)` });
      case 'newtarget': return this.assign(i, this.c.sig.params.some(p => p.kind === 'newt') ? this.param('newt', this.c.newt) : em.constV(undefined));
      case 'arguments': if (this.c.all && !this.c.any) this.assign(i, this.listGiven('all', this.av(i))); return;
      case 'tdz': {
        const v = this.val(i.a[0]);
        if (v.av.f & TDZ && i.x !== null) {
          const text = i.x === 'this' ? "Must call super constructor in derived class before accessing 'this' or returning from derived constructor" : `Cannot access '${i.x}' before initialization`;
          this.line(`${v.av.f === TDZ && !v.av.o.length ? '' : `if (UNLIKELY(${v.code} == TDZ_B)) `}${this.throwText('ReferenceError', text)}`);
        }
        if (this.used.has(i) && !isBot(this.av(i))) this.assign(i, { ...v, av: withFlags(v.av, ~TDZ) });
        return;
      }
      case 'envof': if (this.layout.dynamic(this.av(i))) this.line(`v${i.id} = M(Env, (u32)${this.val(i.a[0]).code}, 4);`); return;
      case 'newenv': {
        const d = this.a.rootEnv(this.av(i)), p = this.av(i.a[0]);
        if (!this.layout.dynamic(d) || this.c.ssa.none.has(i)) return;
        this.line(`v${i.id} = ${this.newBlock(d.size)}; SETCID(v${i.id}, ${d.cid}); M(Env, v${i.id}, 4) = ${p ? this.envRef(i.a[0]) : 0};`);
        this.initEnv(i, d);
        return;
      }
      case 'makeenv': {
        const d = this.a.rootEnv(this.av(i)), v = 'v' + i.id, some = this.c.ssa.maybe.has(i.a[0]), vals = [];
        if (!this.layout.dynamic(d)) return;
        if (some) this.line(`if (!(${v} = ${this.envCode(i.a[0])})) {`);
        // first, the collector reads what is in it as soon as something else is allocated
        for (const [ s, x ] of this.startsWith(i)) {
          const g = this.layout.group(s), rep = this.layout.repOf(g), none = x === this.c.ssa.unset || isBot(this.av(x));
          if (none && /^(b|i32|i64|bi|bu)$/.test(rep)) continue;
          const code = none ? em.literal(UNDEF, rep) : this.as(x, rep, g.av);
          vals.push(`M(G${g.id}, ${v}, ${s.off}) = ${none || this.isConst(x) || /^v\d+$/.test(code) ? code : this.temp(CTYPE[rep], code)};`);
        }
        this.line(`${v} = ${this.newBlock(d.size)}; SETCID(${v}, ${d.cid}); M(Env, ${v}, 4) = ${this.av(i.a[1]) ? this.envRef(i.a[1]) : 0};`);
        for (const x of vals) this.line(x);
        if (some) this.line('}');
        return;
      }
      case 'copyenv': {
        const d = this.a.rootEnv(this.av(i));
        if (!this.layout.dynamic(d) || this.c.ssa.none.has(i)) return;
        this.line(`v${i.id} = ${this.newBlock(d.size)}; memcpy(P(v${i.id}, 0), P(v${i.a[0].id}, 0), ${d.size});`);
        // a text can't grow in both
        for (const s of d.slots) { const g = this.layout.group(s); if (g.grows) this.line(`${this.layout.repOf(g) === 'jv' ? 'porf_' : ''}str_seal(M(G${g.id}, v${i.id}, ${s.off}));`); }
        return;
      }
      case 'getvar': {
        const { obj, slot } = this.variable(i.a[0], i.x);
        if (slot.off === undefined) return isBot(slot.av) ? undefined : this.assign(i, this.constSource(slot.av).v);
        const code = `M(${em.struct(slot)}, ${obj}, ${slot.off})`, rep = em.rep(slot), grows = this.layout.group(slot).grows;
        if (rep === 'slice') this.assign(i, { av: slot.av, rep: 'box', code: em.partText(code) });
          else this.assign(i, { av: slot.av, rep, code: grows && !this.appendOf(i) && !this.glanced(i) ? `${rep === 'jv' ? 'porf_' : ''}str_seal(${code})` : code });
        this.lengthOf(i);
        return;
      }
      case 'setvar': {
        const { obj, slot } = this.variable(i.a[0], i.x);
        if (this.layout.isConst(slot.av) || isBot(slot.av) || slot.off === undefined) return;
        const some = this.c.ssa.maybe.has(i.a[0]);
        if (some) this.line(`if (${obj}) {`);
        this.store(slot, obj, slot.off, this.val(i.a[1]));
        if (some) this.line('}');
        return;
      }
      case 'getmem': {
        const s = this.c.mem.get(i.x);
        if (this.wideMem(s)) {
          const v = 'm' + i.x.id;
          this.assign(i, { av: s.av, rep: 'jv', code: this.inTable(i) && this.tried.shared.has(i) ? `porf_str_seal(${v})` : v });
          if (this.spares.has(i)) this.line(`spare${i.id} = 0;`);
          return;
        }
        const m = 'm' + i.x.id;
        this.assign(i, { av: s.av, rep: argRep(s.av, !!s.nz), code: this.inTable(i) && this.tried.shared.has(i) ? this.seal(m) : m });
        if (this.spares.has(i)) this.line(`spare${i.id} = ${this.tried.rooms.has(i.x) && !this.tried.shared.has(i) ? `${m}_r` : 0};`);
        return;
      }
      case 'setmem': {
        const s = this.c.mem.get(i.x);
        if (this.wideMem(s)) { this.line(`m${i.x.id} = ${this.as(i.a[0], 'jv', s.av)};`); return; }
        this.line(`m${i.x.id} = ${this.as(i.a[0], argRep(s.av, !!s.nz), told(s))};`);
        if (this.tried.rooms.has(i.x)) this.line(`m${i.x.id}_r = ${this.spareOf(i.a[0]) ?? 0};`);
        return;
      }
      case 'closure': return this.closure(i);
      case 'global': return this.genericGlobal(i);
      case 'un': {
        const v = this.val(i.a[0]), av = this.av(i);
        if (i.x === '!') return this.assign(i, { av, rep: 'b', code: `!${this.truth(v)}` });
        if (onlyBig(v.av) && (i.steps || i.x !== '+')) return this.assign(i, this.bigUnary(i, v));
        if (this.odd(v)) {
          if (!i.steps || !(av.f & BIG)) return this.genericUnary(i, v);
          const t = this.temp('jsval', em.conv(v, 'jv'));
          this.line(`if (UNLIKELY(!JISNUM(${t}))) {`);
          this.line(`${t} = ${em.conv(this.builtin('__ecma262_ToNumeric', [ { ...v, rep: 'jv', code: t } ], av), 'jv')};`);
          this.line('}');
          return this.assign(i, { av, rep: 'jv', code: t });
        }
        if (i.x === '+') return this.assign(i, this.num(v));
        if (i.x === '~') return this.assign(i, { av, rep: 'i32', code: `~${this.int32(v)}` });
        const n = this.num(v), rep = this.rep(i);
        if (n.rep !== 'f64' && (rep === 'i32' || rep === 'i64')) return this.assign(i, { av, rep: 'i64', code: `-(i64)${n.code}` });
        return this.assign(i, { av, rep: 'f64', code: `-${this.f64(v)}` });
      }
      case 'typeof': return this.typeOf(i);
      case 'toprim': return this.digits(i) ? undefined : this.ropeCopy(i) ? this.ropePrimitive(i) : this.toprim(i);
      case 'bin': {
        if (this.folded.has(i)) return this.refuseText(i);
        if (this.digits(i)) return;
        const rope = this.appendOf(i);
        if (rope?.general) return this.ropeAdd(i, rope);
        if (this.extended.has(i) && this.isMaybe(i)) return this.maybeAdd(i, () => this.binary(i));
        const r = this.binary(i);
        return r && this.assign(i, r);
      }
      case 'instanceof': return this.instanceOf(i);
      case 'refine':
        // it isn't null
        if (this.homes?.has(i.a[0]) && !this.homes.has(i)) return this.assign(i, em.constV(this.av(i).f & N ? null : undefined));
        return this.ropeCopy(i) || this.digits(i) ? undefined : this.assign(i, this.val(i.a[0]));
      case 'getprop': return this.getprop(i);
      case 'setprop': return this.setprop(i);
      case 'getelem': return this.getelem(i);
      case 'setelem': return this.setelem(i);
      case 'object': {
        const c = this.av(i).o[0];
        if (!isTyped(c)) return this.genericObject(i);
        const parts = this.makesTexts(this.av(i)) ? i.x.keys.map((k, n) => this.kept(this.a.field(c, k), this.val(i.a[n]))) : null;
        const home = this.homes?.get(i), obj = home ? this.makeLocal(home, c).code : 'v' + i.id;
        if (!home) this.newOne(c, obj);
        const marks = em.marksOf(c, k => i.x.keys.includes(k));
        if (marks) this.store(c.marks, obj, this.layout.group(c.marks).off, em.constV(marks));
        let n = 0;
        for (const k of i.x.keys) {
          const f = this.a.field(c, k), v = i.a[n++];
          if (f.stored && !this.layout.isConst(this.a.lookup(c, k))) this.store(f, obj, this.layout.group(f).off, parts ? parts[n - 1] : this.val(v), true);
        }
        return;
      }
      case 'array': {
        const c = this.av(i).o[0], n = i.a.length, spreads = i.uses.some(u => u.op === 'rt' && u.x.name === 'pushall' && u.a[0] === i), room = spreads ? this.roomOf(i) : null;
        if (spreads && !n) return this.assign(i, this.emptyArray(this.av(i), room));
        if (!isTyped(c)) return this.genericArray(i, spreads ? `${n} + ${room ?? 0}` : null);
        const values = i.a.map(x => x.x === HOLE && x.op === 'const' ? em.constV(undefined) : this.val(x));
        return this.literalArray(c, values, 'v' + i.id, room, spreads || this.gathers(i));
      }
      case 'regexp': {
        const c = this.av(i).o[0];
        if (!isTyped(c)) return this.genericRegexp(i);
        this.newOne(c, 'v' + i.id);
        const f = this.a.field(c, 'lastIndex');
        if (f.stored) this.store(f, 'v' + i.id, this.layout.group(f).off, em.constV(0));
        return;
      }
      case 'forinkeys': return this.forInKeys(i);
      case 'forinhas': return this.assign(i, this.forInHas(i));
      case 'call': case 'callm': return this.folded.has(i) || this.digits(i) ? undefined : this.a.takesAll(this.v, i) ? this.arrayFrom(i) : this.call(i);
      case 'new': return this.construct(i);
      case 'catch': return this.assign(i, { av: this.av(i), rep: 'box', code: 'porf_pack(porf_exception)' });
    }
    this.general(i);
  }
  allKnown(all) { return all.every(v => this.layout.isConst(v) && !v.sym && (constOf(v) || isTyped(v.o[0]))); }
  // whether all lists a literal makes have the same elements, which never change
  sameLists(c, all) { return (all.length > 0 || !c.grows) && !c.stored && !c.resized && !c.rewritten && this.allKnown(all); }
  // more: room for that many more. filled: whether a loop will fill it
  literalArray(c, values, to, more = null, filled = false) {
    const { em } = this, n = values.length, rep = em.rep(c.elem), all = values.map(v => v.av);
    if (!more && !filled && this.sameLists(c, all)) {
      const e = em.image.elements(values.map(v => em.image.valueOf(v.av)), rep);
      this.line(`${to} = ${this.newBlock(c.size)}; SETCID(${to}, ${c.cid}); LEN(${to}) = ${n}; CAP(${to}) = 0; ELS(${to}) = IMG + ${e};`);
      return this.initMore(c, to);
    }
    const made = this.kindOf(c, values);
    this.line(`${to} = ${more ? `arr_new(${c.cid}, ${c.size}, ${made.kind}, ${n}, ${n} + ${more})` : this.newArray(c, n, undefined, made.kind, filled)};`);
    this.initMore(c, to);
    if (n >= 32 && this.allKnown(all)) this.line(`memcpy(P(ELS(${to}), 8), P(IMG + ${em.image.elements(values.map(v => em.image.valueOf(v.av)), rep)}, 8), ${n * EACH[rep]});`);
    else if (n) this.fill(c, to, made.values);
  }
  fill(c, arr, values) {
    const e = this.temp('u32', `ELS(${arr})`);
    values.forEach((v, k) => this.store(c.elem, e, 8 + k * EACH[this.em.rep(c.elem)], v, values.length <= 64, arr));
  }
  // also says whether all are int32, as far as that is soon told
  kindOf(c, values) {
    const rep = this.em.rep(c.elem), kind = KIND[rep], rest = values.filter(v => !this.whole(v.av));
    if (rep !== 'ti' || !values.length || rest.length > 4 || rest.some(v => this.layout.isConst(v.av))) return { kind, values };
    const asked = new Map(rest.map(v => [ v, { av: v.av, rep, code: this.temp('u64', this.em.conv(v, rep)) } ]));
    return { kind: `${kind} | ${rest.length ? `(${[ ...asked.values() ].map(v => `ISI(${v.code})`).join(' && ')} ? INTS : 0)` : 'INTS'}`, values: values.map(v => asked.get(v) ?? v) };
  }
  // the size of one with its elements in the same block, if they are
  blockOf(c, n, grows = c.grows || c.resized, filled = false) {
    const w = EACH[this.em.rep(c.elem)], size = 24 + (filled || grows ? Math.max(n + (n >> 1) + 1, filled ? 12 : 40 / w) : n) * w + 15 & ~15;
    return c.size === 16 && size <= 160 ? size : 0;
  }
  newArray(c, n, grows, kind = KIND[this.em.rep(c.elem)], filled = false) {
    const size = this.blockOf(c, n, grows, filled), next = this.nextOf(size), given = `${c.cid}, ${size ? '' : `${c.size}, `}${kind}, ${n}`;
    return next ? `arr_next(${given}, ${size}, &${next})` : size ? `arr_few(${given}, ${size})` : `arr_new(${given}, ${n + (n & 1) || 4})`;
  }
  initMore(c, obj) { if (c.more) this.line(`M(${this.em.struct(c.more)}, ${obj}, ${this.layout.group(c.more).off}) = JV_UNDEFINED_BITS;`); }
  typedArray(c, values, room = null) {
    const n = values.length, { kind, values: all } = this.kindOf(c, values), made = this.newArray(c, n, !n || c.grows, kind);
    const a = this.temp('u32', room ? `${room} > 4 ? arr_new(${c.cid}, ${c.size}, ${kind}, 0, ${room}) : ${made}` : made);
    this.initMore(c, a);
    if (n) this.fill(c, a, all);
    return a;
  }
  envRef(i) { const d = this.a.rootEnv(this.av(i)); return this.layout.dynamic(d) ? this.envCode(i) : '0'; }
  closure(i) {
    const c = this.av(i).o[0], d = this.a.rootEnv(c.env), env = d && this.layout.dynamic(d) ? this.envCode(i.a[0]) : '0';
    if (!isTyped(c)) return this.assign(i, { av: this.av(i), rep: 'box', code: `(${FUNC_B} | porf_fn_new(\x01I${this.em.genericOf(c).index}\x01, ${env}))` });
    const own = this.layout.fieldsOf(c), made = c.fn.prototyped ? own.find(f => f.name === 'prototype' && f !== c.more) : null;
    // first, the collector reads what is in the function's slots as soon as something else is allocated
    const p = made ? this.a.protoOf(c) : null, t = made && this.temp('u32', `${this.em.allocator(p)}()`);
    this.line(`v${i.id} = ${this.newBlock(c.size)}; SETCID(v${i.id}, ${c.cid}); M(Env, v${i.id}, 4) = ${env};`);
    for (const f of own) {
      const g = this.layout.group(f), rep = this.layout.repOf(g);
      if (f === made) {
        const k = this.a.field(p, 'constructor');
        for (const x of this.layout.fieldsOf(p)) if (x.absent && x.def.o.some(o => o.realm)) this.store(x, t, this.layout.group(x).off, this.constSource(x.def).v);
        if (k.stored && !this.layout.isConst(k.av)) this.store(k, t, this.layout.group(k).off, { av: objOf(c), rep: 'ref', code: 'v' + i.id });
        this.store(f, 'v' + i.id, g.off, { av: objOf(p), rep: 'ref', code: t }, 'only');
      } else this.line(`M(G${g.id}, v${i.id}, ${g.off}) = ${f.absent ? this.em.conv(this.constSource(f.def).v, rep, g.av) : this.em.literal(UNDEF, rep)};`);
    }
  }
  thisValue() {
    const v = this.param('this', this.c.thisv);
    if (!this.c.sig.generic || !this.c.sloppy) return v;
    return this.genericThisValue(v);
  }
  primitiveTest(f, x) {
    return [ [ NUM | NZ, `ISNUM(${x})` ], [ S, `ISSTR(${x})` ], [ BOOL, `ISBOOL(${x})` ], [ SYM, `ISTAG(${x}, ${TYPES.symbol})` ], [ BIG, `ISTAG(${x}, ${TYPES.bigint})` ] ].filter(k => f & k[0]).map(k => k[1]).join(' || ');
  }
  typeOf(i) {
    const v = this.val(i.a[0]), av = this.av(i), str = s => this.em.constV(s);
    this.split(v, o => {
      const fns = o.av.o.filter(x => x.kind === 'func');
      if (!fns.length || fns.length === o.av.o.length) return this.assign(i, str(fns.length ? 'function' : 'object'));
      this.assign(i, { av, rep: 'box', code: `(${this.among(`CID(${o.code})`, fns, o.av.o)} ? ${this.em.str('function')} : ${this.em.str('object')})` });
    }, v => {
      if (v.av.f & O || v.av.o.length) return this.genericTypeof(i, v);
      const x = this.em.conv(v, 'box'), kinds = [ [ NUM, `ISNUM(${x})`, 'number' ], [ S, `ISSTR(${x})`, 'string' ], [ U, `${x} == JV_UNDEFINED_BITS`, 'undefined' ], [ BOOL, `ISBOOL(${x})`, 'boolean' ], [ N, `${x} == NULL_B`, 'object' ],
        [ SYM, `ISTAG(${x}, ${TYPES.symbol})`, 'symbol' ], [ BIG, '1', 'bigint' ] ].filter(k => v.av.f & k[0]);
      this.assign(i, { av, rep: 'box', code: kinds.reduceRight((r, [ , test, name ]) => r === null ? this.em.str(name) : `(${test} ? ${this.em.str(name)} : ${r})`, null) });
    });
  }

  passes(b) {
    if (this.clean || this.carries.has(b) || b.ins.length !== 1 || b.ins[0].op !== 'jmp' || b.succs[0].id <= b.id || b === this.c.ssa.blocks[0] || b.phis.some(p => this.used.has(p))) return false;
    const copied = x => this.views.get(x) || this.plain?.get(x);
    return !copied(b) && !copied(b.succs[0]) && !b.preds.some(copied);
  }
  entered(b) { return b.preds.reduce((sum, p, n) => sum + (!this.v.reach[p.id] || !this.v.edges[b.first + n] ? 0 : this.passes(p) ? this.entered(p) : (this.views.get(p)?.twice || this.plain?.get(p) ? 2 : 1) + this.skips(p, b)), 0); }
  jump(from, to) {
    if (!this.v.reach[to.id]) return '__builtin_unreachable();';
    if (this.plainly && !this.plainly.region.set.has(to)) return this.leavePlain(from, to);
    if (this.passes(to)) return this.jump(to, to.succs[0]);
    const { preds } = to;
    const k = preds.findIndex((p, n) => p === from && this.v.edges[to.first + n]);
    const moves = [];
    let first = this.joined(to, k) + this.alive(from, to);
    for (const p of to.phis) {
      if (!this.used.has(p) || this.isConst(p) || this.rep(p) === 'x' || this.homes?.has(p)) continue;
      const src = p.a[k];
      if (this.rep(p) === 'env') {
        if (!this.layout.dynamic(this.av(p)) || this.c.ssa.none.has(p)) continue;
        const code = this.envCode(src);
        if (code !== 'v' + p.id) moves.push([ 'u32', 'v' + p.id, code ]);
        continue;
      }
      this.at = null;
      const hit = this.hit(p);
      if (hit) { moves.push([ hit.type, 'v' + p.id, this.hitOf(src, hit.type) ]); continue; }
      if (this.plainly?.travels.has(p)) {
        const { v, tests } = this.plainMove(from, to, p, src), code = this.f64(v);
        first += tests;
        if (code !== 'nd' + p.id) moves.push([ 'double', 'nd' + p.id, code ]);
        if (this.spares.has(p)) moves.push([ 'u64', 'spare' + p.id, '0' ]);
        if (!this.plainly.travels.get(p)) moves.push([ this.ctype(p), 'v' + p.id, this.em.conv(v, this.wide(p) ? 'jv' : 'box') ]);
        continue;
      }
      let code = this.as(src, this.rep(p), this.told(p));
      if (this.char(p)) code = this.charIn(src, code);
      if (this.sliced(p)) code = this.sliced(src) ? 'v' + src.id : this.sliceOf(code);
      const same = x => this.ropeOf(x) === this.ropeOf(src), spare = this.spareOf(src), holder = this.heldIn.get(this.ropeOf(src));
      if ((spare || this.inTable(src)) && (holder && holder !== this.heldIn.get(p) || [ ...this.liveIn[to.id] ].some(same) || to.phis.some(x => x !== p && this.used.has(x) && same(x.a[k])))) if (spare) first += `${spare} = 0; `; else code = this.seal(code);
      if (this.spares.has(p) && spare !== 'spare' + p.id) moves.push([ 'u64', 'spare' + p.id, spare ?? '0' ]);
      if (this.wide(p)) code = unpacked(code, this.av(p));
      if (code !== 'v' + p.id) moves.push([ this.ctype(p), 'v' + p.id, code ]);
    }
    moves.push(...this.bring(to, k));
    const region = this.views.get(to), enters = region?.header === to && !region.set.has(from), enter = first + (enters ? this.setViews(region, region.own) + ' ' : '') + this.guesses(from, to) + (this.callees.size ? this.readCallees(from, to) : '');
    const begins = this.loops?.has(to) && !this.loops.get(to).has(from), sums = begins ? this.hashed(to) : '';
    const clean = enters ? region.twice : !!this.clean?.set.has(to), [ keep, test ] = this.tests?.size && begins ? this.testOf(to, clean) : [ '', '' ];
    let go = `${keep}${test && `if (UNLIKELY(!(${test}))) goto Lb${to.id}; `}goto ${this.plainly ? 'Lp' : clean ? 'La' : 'Lb'}${to.id};`;
    const tries = this.plain?.get(to)?.header === to && (this.plainly ? enters : !this.clean);
    if (tries) go = this.plainGo(to, go);
    go = sums + go;
    if (!moves.length) return enter || sums || keep || test || tries ? `{ ${enter}${go} }` : go;
    if (moves.length === 1) return `{ ${enter}${moves[0][1]} = ${moves[0][2]}; ${go} }`;
    const early = new Set(moves.filter(([ , name ], n) => moves.some(([ , , c ], k) => k > n && c.includes(name) && new RegExp(`\\b${name}\\b`).test(c))));
    return `{ ${enter}${moves.map(m => early.has(m) ? `${m[0]} p${m[1].replace(/^v/, '')} = ${m[2]};` : `${m[1]} = ${m[2]};`).join(' ')}${[ ...early ].map(([ , name ]) => ` ${name} = p${name.replace(/^v/, '')};`).join('')} ${go} }`;
  }

  label(b) {
    const at = `goto ${this.labelOf(b)};`, last = this.lines.at(-2);
    let falls = false;
    if (this.lines.at(-1) === '}' && last?.includes(at)) {
      const then = last.startsWith('if (') ? last.indexOf(` ${at} else `) : -1;
      falls = true;
      if (last === at) this.lines.splice(-2, 1);
        else if (then !== -1) this.lines[this.lines.length - 2] = `if (!${last.slice(3, then)}) ${last.slice(then + at.length + 7)}`;
        else if (last.startsWith('if (') && last.endsWith(` else ${at}`)) this.lines[this.lines.length - 2] = last.slice(0, -` else ${at}`.length);
        else falls = false;
      // and nothing else does
      falls &&= !this.clean && !this.views.get(b) && this.entered(b) === 1;
      if (falls) { this.lines.pop(); this.count++; }
    }
    if (this.part) this.enters(tries(this.c.ssa).get(b.ins[0]).at(-1)?.n, this.handlers.get(b));
    if (falls) return;
    this.line(`${this.labelOf(b)}:;`);
    this.line('{');
  }
  // the next value of a loop's double comes after the last read of this one: both fit one register, a copy would delay every round
  ordered(b) {
    let { ins } = b;
    if (this.cuts || !this.loops.size) return ins;
    if (!this.nexts) {
      this.nexts = [];
      for (const [ h, set ] of this.loops) for (const p of h.phis) if (this.used.has(p) && this.rep(p) === 'f64') {
        const seen = new Set([ p ]);
        const find = x => {
          if (seen.has(x) || seen.size > 30 || !set.has(x.b)) return;
          seen.add(x);
          if (x.op === 'phi') x.a.forEach(find); else if (COPIES.has(x.op)) find(x.a[0]); else this.nexts.push([ x, p ]);
        };
        h.preds.forEach((q, n) => { if (set.has(q) && this.v.edges[h.first + n]) find(p.a[n]); });
      }
    }
    const last = x => Math.max(-1, ...x.uses.map(u => this.used.has(u) ? Math.max(ins.indexOf(u), COPIES.has(u.op) ? last(u) : -1) : -1));
    const free = x => !this.effect(x) && (!this.used.has(x) || COPIES.has(x.op) || x.op === 'bin' || x.op === 'un');
    for (const [ next, p ] of this.nexts) if (next.b === b) {
      const from = ins.indexOf(next), to = last(p);
      if (to > from && ins.slice(from, to + 1).every(x => free(x) && !x.a.includes(next))) ins = [ ...ins.slice(0, from), ...ins.slice(from + 1, to + 1), next, ...ins.slice(to + 1) ];
    }
    return ins;
  }
  block(b) {
    if (this.passes(b)) return;
    this.f.loops = this.depths === NO_LOOPS ? 0 : this.depths[b.id];
    this.label(b);
    const { strict } = b.left?.fn ?? this.c.fn;
    this.f.strict = strict;
    const ins = this.ordered(b);
    this.rows = this.plainly ? null : this.findRows(ins);
    this.sights = this.plainly ? null : this.findSights(ins);
    for (const [ n, i ] of ins.entries()) {
      if (this.cuts?.has(i)) { this.cut(i, this.cuts.get(i)); this.f.strict = strict; }
      if (this.unsure?.has(i)) this.shakes(i);
      switch (i.op) {
        case 'jmp': this.line(this.jump(b, b.succs[0])); break;
        case 'br': {
          this.at = i;
          this.enter(i, false);
          if (i.a[0].op === 'flag') { this.flagged(b, i.a[0].x); break; }
          const v = this.val(i.a[0]);
          if (isBot(v.av)) { this.line('__builtin_unreachable();'); break; }
          const t = this.truth(v);
          if (!mayFalse(v.av)) this.line(this.jump(b, b.succs[0]));
            else if (!mayTrue(v.av)) this.line(this.jump(b, b.succs[1]));
            else this.line(`if ${wrapped(t) ? t : `(${t})`} ${this.jump(b, b.succs[0])} else ${this.jump(b, b.succs[1])}`);
          break;
        }
        case 'ret': this.ret(i); break;
        case 'throw': {
          this.at = i;
          const v = this.val(i.a[0]);
          this.named();
          this.line(isBot(v.av) ? '__builtin_unreachable();' : `porf_throw(${unpacked(this.em.conv(v, 'box'))});`);
          break;
        }
        case 'trypush': {
          const n = i.x.n, { within, behind } = this.part ?? {}, to = this.jump(b, b.succs[0]);
          this.enters(n, behind);
          this.unless(n, to, [ `tf${n} = porf_try_depth++;`, `if (porf_try_save(porf_try_ensure()[tf${n}]) == 0) ${to}`, `Lh${n}:;`, `porf_try_depth = tf${n};` ]);
          this.enters(within, [ ...behind ?? [], n ]);
          // what has been changed since is unknown
          if (this.spares.size) for (const spare of new Set([ ...this.liveOut()[b.id] ].map(x => this.spareOf(x)))) if (spare) this.line(`${spare} = 0;`);
          // returning passes by handlers
          if (this.c.fn.generator && !i.x.finalizer) this.line('if (porf_jv_eq(porf_exception, PORF_CORO_RETURN)) porf_throw(porf_exception);');
          this.line(this.jump(b, b.succs[1]));
          this.enters(within, behind);
          break;
        }
        case 'trypop':
          this.unless(i.x.n, '', [ `porf_try_depth = tf${i.x.n};` ]);
          if (this.part) this.enters(tries(this.c.ssa).get(b.ins[b.ins.indexOf(i) + 1]).at(-1)?.n, this.part.behind);
          break;
        default: {
          if (i.op === 'toprim' && !this.plainly) this.bothNumbers(i, ins, n);
          const sight = this.sights?.get(i)?.of;
          if (sight?.first === i) this.line(`porf_ic_seen ${sight.name} = { PORF_IC_UNSEEN, MEM + ${sight.from}, (const jsbits*)MEM };`);
          this.line('{');
          const at = this.count, from = this.lines.length;
          const r = this.carried.get(i);
          if (r) this.take(i, r); else this.instr(i);
          // labels of entries need their code out of the braces declaring temporaries
          if (at === this.count) this.lines.pop();
            else if (at + 1 === this.count && this.lines.length === from + 1 && /^(?:v\d+ =|\*|\(void\))/.test(this.lines[from])) this.lines.splice(from - 1, 1);
            else this.line('}');
          if (i.op === 'bin' && this.passed?.has(i)) { this.line(`${this.passed.get(i)}:;`); this.passed.delete(i); }
        }
      }
    }
    this.line('}');
  }
  ret(i) {
    this.at = i;
    if (this.c.mute) return this.line('return;');
    const { sig } = this.c, v = this.val(i.a[0]);
    if (sig.library) return this.libraryReturn(v);
    if (sig.generic) return this.genericReturn(v);
    if (this.c.filled) return this.returnFilled(i);
    if (isBot(v.av) && !this.c.fn.program) return this.line('__builtin_unreachable();');
    if (this.c.steps) return this.line(`${sig.ret ? `tF->ret = ${this.em.conv(v, sig.ret, this.c.ret.av)}; ` : ''}tF->at = -1; return 1;`);
    this.line(sig.ret ? `return ${(sig.wide ? unpacked : x => x)(this.em.conv(v, sig.ret, told(this.c.ret)))};` : this.c.fn.program ? 'goto L_end;' : 'return;');
  }

  // what has to be known before values can be asked for their form
  prepare() {
    let n = 0;
    if (this.c.ssa.ops.has('trypush')) for (const i of this.c.ssa.instrs) if (i.op === 'trypush') i.x.n = n++;
    this.tries = n;
    if (!this.loops) this.findLoops();
    this.findViews();
    this.findSums();
  }
  body() {
    this.prepare();
    this.proofs = [];
    this.falls = new Set();
    this.clean = null;
    this.cuts = null;
    if (this.em.main) return this.libraryBody();
    this.findCarried();
    this.findCallees();
    this.findBounds();
    this.findEntering();
    this.findChoices();
    if (this.c.fn.program || isWrapper(this.c)) { this.range = [ 0, Infinity ]; this.findCuts(); }
    this.findSpots();
    this.findPairs();
    if (this.tries && !this.c.fn.generator && !this.c.fn.async && !this.cuts?.size) { this.part = { within: undefined, behind: undefined }; this.handlers = this.handling(); }
    for (const b of this.c.ssa.blocks) if (this.v.reach[b.id]) {
      const region = this.views.get(b), plain = this.plain?.get(b);
      if (plain?.header === b && !plain.around) this.plainCopy(plain);
      if (region?.twice && region.header === b && !region.around) {
        const { proofs } = this;
        this.proofs = [ ...proofs ];
        this.clean = region;
        for (const x of this.c.ssa.blocks) if (region.set.has(x)) this.block(x);
        this.clean = null;
        this.proofs = proofs;
      }
      this.block(b);
    }
    this.enters();
  }
  locals() {
    const out = [], vars = new Map(), add = (type, name) => { if (vars.has(type)) vars.get(type).push(name); else vars.set(type, [ name ]); };
    const [ from, to ] = this.range ?? [ 0, Infinity ];
    for (const i of this.c.ssa.instrs) {
      if (i.id < from || i.id >= to || !this.used.has(i) || this.homes?.has(i)) continue;
      const rep = this.rep(i);
      if (rep === 'x' || (rep !== 'env' && this.isConst(i)) || i.op === 'env') continue;
      if (rep === 'env') { if (this.layout.dynamic(this.av(i)) && !this.c.ssa.none.has(i)) add('u32', `v${i.id}`); continue; }
      if (CTYPE[rep] && !(this.hit(i) && this.hitAt(i) !== 'v' + i.id)) add(this.ctype(i), `v${i.id}`);
    }
    for (const x of this.spares ?? []) if (x.id >= from && x.id < to) add('u64', `spare${x.id} = 0`);
    for (const [ type, names ] of vars) out.push(`${type} ${names.join(', ')};`);
    for (const h of new Set(this.homes?.values())) if (!h.given) out.push(`u64 ${h.code}[${h.size / 8}];`);
    for (const r of new Set(this.plain?.values())) if (!r.around) out.push((n => `static u8 pw${n}, pl${n}; int pt${n} = pl${n} ? pl${n}-- : 0;${this.roundsOf(r) ? ` ${this.roundsOf(r).first};` : ''}`)(r.header.id));
    for (const { n, p, m, c, w } of new Set([ ...new Set([ ...this.views.values(), ...this.plain?.values() ?? [] ]) ].flatMap(x => [ ...x.list.values() ]))) out.push(`u32 ${n}; char *${p};${m ? ` u32 ${m};` : ''}${w && w !== n ? ` u32 ${w};` : ''}${c ? ` u32 ${c};` : ''}`);
    for (const { sizes } of new Set(this.fresh?.values())) out.push(`u32 ${[ ...sizes.values() ].map(x => `${x} = 0`).join(', ')};`);
    for (const h of this.keeps) out.push(`int k${h.id} = 0;`);
    for (const [ b, s ] of this.c.mem) if (!isBot(s.av)) {
      const rep = argRep(s.av, !!s.nz), start = s.av.f & U ? ` = ${this.em.conv(this.em.constV(undefined), rep, s.av)}` : '';
      out.push(this.wideMem(s) ? `jsval m${b.id} = JV_UNDEFINED; PORF_IN_MEMORY(m${b.id});` : `${CTYPE[rep]} m${b.id}${start}; PORF_IN_MEMORY(m${b.id});${this.tried.rooms.has(b) ? ` u64 m${b.id}_r = 0; PORF_IN_MEMORY(m${b.id}_r);` : ''}`);
    }
    for (let n = 0; n < this.tries; n++) out.push(`i32 tf${n};`);
    for (const [ i, rep ] of this.results ?? []) out.push(`${CTYPE[rep]} r${i.id};`);
    for (const [ i ] of this.c.appends ?? []) if (this.grown(i)) out.push(`u64 g${i.id} = 0;`);
    for (const [ n, t ] of this.moreVars ?? []) out.push(/^(struct|union) /.test(t) ? `${t} ${n};` : `${t} ${n} = ${t === 'jsval' ? 'JV_UNDEFINED' : 0};`);
    // a loop over matches goes on where it was after an exception
    if (this.tries) for (const p of this.places?.values() ?? []) if (p?.finds && this.moreVars?.has(p.name)) out.push(`PORF_IN_MEMORY(${p.name});`);
    return out.join(' ');
  }
  // whether its code ends up in several functions
  inPieces() { return (this.c.fn.program || isWrapper(this.c)) && this.c.ssa.instrs.length >= 1500; }
  // where little computed is needed any more, the rest goes into its own function
  findCuts() {
    this.cuts = new Map();
    const { instrs, blocks } = this.c.ssa;
    if (!this.inPieces()) return;
    const live = this.liveOut(), reach = b => this.v.reach[b.id];
    const grown = x => this.growing.has(x) || !!this.appendOf(this.ropeOf(x)), busy = [];
    const range = new Map(), touch = (k, i) => { const r = range.get(k); if (r) r[1] = i.id; else range.set(k, [ i.id, i.id ]); };
    for (const i of instrs) {
      if (i.op === 'getmem' || i.op === 'setmem') touch(i.x, i);
      if (i.op === 'trypush' || i.op === 'trypop' || i.op === 'catch') touch(i.x, i);
      if (i.op === 'rawc' || i.op === 'rt' && i.x.name === 'rawout') touch('raw' + (i.op === 'rawc' ? i.id : i.a[0].id), i);
      for (const x of [ i, i.a[0], this.folded.has(i.a[0]) && i.a[0].a[0]?.a[0] ]) if (x?.op === 'rt' && /^(get|async)iter$/.test(x.x.name)) touch('iter' + x.id, i);
      for (const x of [ i, ...i.a ]) if (this.placed(x)) touch('place' + x.id, i);
      if (this.choices.has(i)) touch(this.choices.get(i).g, i);
    }
    for (const r of range.values()) if (r[1] > r[0]) busy.push(r);
    busy.sort((x, y) => x[0] - y[0]);
    let n = 0, end = -1, size = 0, far = 0;
    for (const b of blocks) {
      if (!reach(b)) continue;
      const must = !this.depths[b.id] && far <= b.id;
      for (const s of b.succs) if (reach(s)) far = Math.max(far, s.id);
      if (b.last()?.op === 'ret') far = Infinity;
      const at = [];
      if (must) {
        const set = new Set(live[b.id]);
        for (let k = b.ins.length - 1; k >= 0; k--) { this.step(b.ins[k], set); at[k] = set.size <= 64 && ![ ...set ].some(grown) ? [ ...set ] : null; }
      }
      for (let k = 0; k < b.ins.length; k++) {
        const i = b.ins[k];
        while (n < busy.length && busy[n][0] < i.id) end = Math.max(end, busy[n++][1]);
        if (must && size >= 300 && at[k] && i.id > end && k > 0) { this.cuts.set(i, at[k]); size = 0; }
        size++;
      }
    }
  }
  cut(i, live) {
    this.line('}');
    const { sig, fn } = this.c, params = [ ...sig.f.params, ...live.map(x => ({ name: `#v${x.id}`, type: this.wide(x) ? C.jsval : this.char(x) ? C.i32 : IRT[this.rep(x)] ?? C.u32 })) ];
    const f = this.em.link.newFunc({ name: `${fn.program ? '#main' : sig.f.name}_${i.id}`, params, retType: sig.f.retType, unit: sig.f.unit, strict: fn.strict, part: fn.program });
    const nothing = sig.f.retType === C.none;
    this.line(`${nothing ? '' : 'return '}\x01F${f.index}\x01(${[ ...sig.params.map(p => p.code), ...live.map(x => `v${x.id}`) ].join(', ')});`);
    if (nothing) this.line('return;');
    this.range[1] = i.id;
    this.end('goto Lb0;');
    this.f.once = true;
    this.range = [ i.id, Infinity ];
    this.moreVars = null;
    this.begin(f);
    this.line('Lb0:;');
    this.line(live.map(x => `${this.rep(x) === 'env' ? 'u32' : this.ctype(x)} v${x.id} = tv${x.id};`).join(' '));
    this.line('{');
  }
  begin(f) {
    this.f = f;
    f.body = [ this.first = { text: '' } ];
  }
  end(text) {
    this.flush();
    const { first } = this;
    first.text = `${this.locals()}\n${this.f.sloppyThis ? `${this.points && !this.c.steps ? 'if (!porf_fr->resume) ' : ''}tthis = ${this.f.sloppyThis}(tthis);\n` : ''}${text}`;
    if (this.part) this.f.tries = this.tries;
  }
  write(f) {
    this.begin(f);
    if (this.c.fn.program) this.em.entry = this.first;
    this.body();
    // c compilers take minutes for a wrapped library's thousands of variables
    if (this.c.ssa.instrs.length - (this.range?.[0] ?? 0) > 4000 && !this.depths.some(x => x)) this.f.huge = true;
    this.at = null;
    this.exits.forEach((e, n) => {
      const part = code => `(u64)(uintptr_t)(const slice[1]){ ${code} }`;
      const slots = this.c.sig.params.map(p => p.jsval ? `porf_pack(${p.code})` : p.rep === 'slice' ? part(p.code) : p.rep === 'argv' ? `(u64)(uintptr_t)${p.code}` : bits({ rep: p.rep, code: p.code }));
      if (e.after) slots.push(bits({ rep: this.slow.rep(e.i), code: this.slow.rep(e.i) === 'x' ? '0' : this.em.conv(e.raw, this.slow.rep(e.i), this.slow.told(e.i)) }));
      for (const x of e.live) {
        if (this.homes?.has(x)) continue;
        if (this.slow.openIter(x)) continue;
        const hit = this.hit(x);
        if (hit) { slots.push(`(u64)(uintptr_t)(const ${hit.type}[1]){ ${this.hitOf(x, hit.type)} }`); continue; }
        if (this.sliced(x)) { slots.push(part(`v${x.id}`)); continue; }
        const r = this.ropeOf(x), info = this.appendOf(r);
        if (info?.general && (x === r ? info.get === r : this.ropeCopy(x))) {
          const v = `v${r.id}`, g = `g${r.id}`;
          if (x === r ? this.slow.appendOf(r)?.general : this.slow.ropeCopy(x)) slots.push(v);
            else {
              const flat = this.em.conv(this.builtin('__Porffor_rope_flat', [ { av: this.av(x), rep: 'box', code: v } ], this.av(x)), 'box');
              slots.push(info.own ? `(${g} >> 33 && (u32)${g} != 0xffffffffu ? str_seal(str_sub(${v}, 0, (u32)${g})) : ${flat})` : flat);
            }
        } else slots.push(this.rep(x) === 'env' ? `(u64)${this.envCode(x)}` : bits({ rep: this.slow.rep(x), code: this.em.conv(this.closed(x), this.slow.rep(x), this.slow.told(x)) }));
      }
      for (const x of this.grownOf(e.live)) {
        const s = this.em.conv(this.val(x), 'box');
        slots.push(this.measured(x) ? `g${x.id}` : `(ISSTR(${s}) ? SLEN(${s}) : 0xffffffffull)`);
      }
      for (const x of this.keyVars(e.live)) slots.push(this.moreVars?.has(x) ? `(u64)${x}` : '0');
      for (const g of this.slow.openIters(e)) for (const [ type, code ] of this.openAt(g, e)) slots.push(bits({ rep: WORDS[type], code }));
      if (this.triesAt(e.i).length) for (const [ code, rep ] of this.inMemory()) slots.push(bits({ rep, code }));
      this.leaveFor(n, e, slots);
    });
    if (this.c.fn.program) this.finishProgram();
    if (this.c.fn.generator) this.points ??= [];
    this.end(this.sends() + this.needsNew() + (this.c.steps ? this.stepping() : this.points ? this.coroutine() : 'goto Lb0;'));
  }
  sends() {
    const { c, em } = this;
    return em.forSecrets(c).map(t => {
      const { params, call } = em.signature(t), code = new Map(c.sig.params.map(p => [ p.name, p.code ]));
      const are = t.secrets.map(([ k, s ]) => this.compare('===', { av: ANY, rep: 'box', code: `porf_pack(${code.get('a' + k)})` }, em.constV(s)));
      return `if (UNLIKELY(${are.join(' && ')})) return ${call}(${params.map(p => code.get(p.name)).join(', ')});\n`;
    }).join('');
  }
  needsNew() {
    const { sig, fn } = this.c;
    return sig.constructs && fn.cls ? `if (UNLIKELY(porf_jv_is(tnewtarget, 0))) ${this.throwText('TypeError', `Class constructor ${fn.jsName} cannot be invoked without 'new'`)}\n` : '';
  }
  writeSlow(fast, f) {
    this.begin(f);
    this.entries = fast.exits.map((e, n) => ({ ...e, n }));
    this.body();
    const { sig } = this.c;
    let s = 'const u64 *L = (const u64*)(uintptr_t)tL;\n';
    sig.params.forEach((p, n) => { s += p.local ? `u64 *${p.code} = (u64*)(uintptr_t)L[${n}];\n` : p.jsval ? `jsval ${p.code} = porf_unpack(L[${n}]);\n` : p.rep === 'slice' ? `slice ${p.code} = *(const slice*)(uintptr_t)L[${n}];\n` : p.rep === 'argv' ? `${p.type} ${p.code} = (${p.type})(uintptr_t)L[${n}];\n` : `${CTYPE[p.rep]} ${p.code} = ${unbits(p.rep, `L[${n}]`)};\n`; });
    s += 'switch (tat) {\n';
    for (const e of this.entries) {
      let at = sig.params.length;
      s += `case ${e.n}:`;
      if (e.after) { const rep = this.rep(e.i); if (rep !== 'x' && this.used.has(e.i) && !this.isConst(e.i)) s += ` v${e.i.id} = ${this.wide(e.i) ? `porf_unpack(L[${at}])` : this.char(e.i) ? this.charOf(`L[${at}]`) : this.sliced(e.i) ? this.sliceOf(`L[${at}]`) : unbits(rep, `L[${at}]`)};`; at++; }
      for (const x of e.live) {
        if (this.homes?.has(x)) continue;
        if (this.openIter(x)) continue;
        if (this.rep(x) === 'env') { if (x.op !== 'env' && this.layout.dynamic(this.av(x))) s += ` v${x.id} = (u32)L[${at}];`; at++; continue; }
        if (this.ropeCopy(x)) { s += ` v${this.ropeOf(x).id} = L[${at++}];`; continue; }
        if (this.hit(x)) { s += ` memcpy(&${this.hitAt(x)}, (const void*)(uintptr_t)L[${at++}], sizeof(${this.hitAt(x)}));`; continue; }
        const given = fast.sliced(x) ? `slice_text(*(const slice*)(uintptr_t)L[${at++}])` : `L[${at++}]`;
        s += ` v${x.id} = ${this.wide(x) ? `porf_unpack(${given})` : this.char(x) ? this.charOf(given) : this.sliced(x) ? this.sliceOf(given) : unbits(this.rep(x), given)};`;
      }
      for (const x of this.grownOf(e.live)) s += ` g${x.id} = L[${at++}];`;
      for (const x of this.keyVars(e.live)) { if (this.moreVars?.has(x)) s += ` ${x} = (u32)L[${at}];`; at++; }
      for (const g of this.openIters(e)) for (const [ type, name ] of this.openVars(g, e)) s += type in WORDS ? ` ${name} = ${unbits(WORDS[type], `L[${at++}]`)};` : ` memcpy(&${name}, (const void*)(uintptr_t)L[${at++}], sizeof(${name}));`;
      // the handlers it comes from are used
      for (const k of this.handlers?.get(e.i.b) ?? []) (this.f.handled ??= new Set()).add(k);
      const inside = this.triesAt(e.i);
      if (inside.length) for (const [ name, rep ] of this.inMemory()) s += ` ${name} = ${unbits(rep, `L[${at++}]`)};`;
      s += `${this.arriveWith(e, at)} ${this.retry(inside)} goto Le${e.n};\n`;
    }
    if (this.c.fn.program) this.finishProgram();
    this.end(s + '}\n__builtin_unreachable();');
  }
}
intrinsics(Body);
library(Body);
const wrapped = code => {
  if (code[0] !== '(' || code[1] === '{') return false;
  let depth = 1, k = 1;
  for (; k < code.length && depth; k++) depth += code[k] === '(' ? 1 : code[k] === ')' ? -1 : 0;
  return k === code.length && !depth;
};
// without numbers and big integers it is much shorter
export const packer = av => !(av.f & (NUM | NZ | BIG)) ? 'pk_obj' : !(av.f & ~(NUM | NZ)) && !av.o.length ? 'pk_num' : 'porf_pack';
const PACKED = /(?:porf_pack|pk_obj|pk_num)\(/;
// what is packed there
const bare = code => {
  const m = /^(?:porf_pack|pk_obj|pk_num)(?=\()/.exec(code)?.[0].length;
  return m && wrapped(code.slice(m)) ? code.slice(m + 1, -1) : null;
};
export const unpacked = (code, av = null) => {
  if (code === 'JV_UNDEFINED_BITS') return 'JV_UNDEFINED';
  if (code.startsWith('porf_big_pack(') && wrapped(code.slice(13))) return `porf_big_box${code.slice(13)}`;
  const own = bare(code);
  if (own !== null) return own;
  return code.startsWith('BD((double)') && wrapped(code.slice(2)) ? `porf_box_num${code.slice(2)}` : `${av ? { pk_obj: 'up_obj', pk_num: 'up_num', porf_pack: 'porf_unpack' }[packer(av)] : 'porf_unpack'}(${code})`;
};
const tidy = s => s.replace(/\b(?:porf_unpack|up_obj|up_num)\((?:porf_pack|pk_obj|pk_num)\((\w+)\)\)/g, '$1')
  .replace(/\b(ISSTR|ISNIL|ISOBJECT|ABOVEFUNC|ISTYPED|ISNUM|ISBOOL|ISFUNC|SLEN|UD|UDU|box_true)\((?:porf_pack|pk_obj|pk_num)\((\w+)\)\)/g, 'J$1($2)')
  .replace(/\b(?:porf_pack|pk_obj|pk_num)\((\w+)\) (==|!=) (BOOL_B\b|\(BOOL_B \| 1\))(?! \|)/g, (_, x, op, k) => `${op === '==' ? '' : '!'}porf_is_const(${x}, ${TYPES.boolean}, ${k === 'BOOL_B' ? 0 : 1}u)`)
  .replace(/\b(?:porf_pack|pk_obj|pk_num)\((\w+)\) (==|!=) JV_UNDEFINED_BITS\b/g, `porf_jv_type($1) $2 ${TYPES.undefined}`)
  .replace(/\b(?:porf_pack|pk_obj|pk_num)\((\w+)\) (==|!=) NULL_B\b/g, (_, x, op) => `${op === '==' ? '' : '!'}JISNULL(${x})`)
  .replace(/\((?:porf_pack|pk_obj|pk_num)\((\w+)\) >> 43\) == \(PROXY_B >> 43\)/g, `porf_jv_is($1, ${TYPES.proxy})`)
  // the other way around clang warns about the parentheses around it
  .replace(/\((?:porf_pack|pk_obj|pk_num)\((\w+)\) >> 43\) == \((0x[0-9a-f]+)ull >> 43\)/g, (_, x, bits) => `${Number(BigInt(bits) >> 43n & 0xFFn)} == porf_jv_type(${x})`)
  .replace(/\bISBUFFER\((?:porf_pack|pk_obj|pk_num)\((\w+)\)\)/g, 'ISBUFFER_J($1)')
  .replace(/\b(?:porf_pack|pk_obj|pk_num)\((\w+)\) (==|!=) TDZ_B\b/g, `porf_jv_type($1) $2 ${TYPES.__porffor_closureenv}`)
  .replace(/\(u32\)(?:porf_pack|pk_obj|pk_num)\((\w+)\)/g, 'porf_jv_ptr($1)');
// of C's types
const WORDS = { __proto__: null, int: 'i32', u32: 'ref', u64: 'box', i64: 'i64', double: 'f64' };
const bits = ({ rep, code }) => rep === 'f64' ? `BD(${code})` : rep === 'jv' ? `porf_pack(${code})` : rep === 'i64' || rep === 'box' || rep === 'ti' || rep === 'big' || isWord(rep) ? `(u64)(${code})` : `(u64)(u32)(${code})`;
const unbits = (rep, code) => rep === 'f64' ? `DB(${code})` : rep === 'jv' ? `porf_unpack(${code})` : rep === 'box' || rep === 'ti' ? code : `(${CTYPE[rep]})${code}`;

fallback(Body, Emitter);
json(Body, Emitter);
local(Body, Emitter);
strings(Body.prototype, Emitter.prototype);
chars(Body.prototype);
digits(Body.prototype);
hashes(Body.prototype);
slices(Body.prototype, Emitter.prototype);
parts(Body.prototype);
eaten(Body.prototype, Emitter.prototype);
matches(Body.prototype);
bounds(Body.prototype);
spots(Body.prototype);
pairs(Body.prototype);
plain(Body.prototype);
callees(Body.prototype);
choices(Body.prototype, Emitter.prototype);
changes(Body.prototype);
carry(Body.prototype);
early(Body.prototype);
narrow(Emitter);
words(Body.prototype, Emitter.prototype);
numbers(Body.prototype);
unread(Body.prototype, Emitter.prototype);
