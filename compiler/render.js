// a linked program to C, with the runtime below
import { TYPES, TYPE_NAMES, ITERATOR_TYPES, TYPED_ARRAY_TYPES } from './types.js';
import { C, REGISTERS, written } from './emit/c.js';
import JSON_RUNTIME, { JSON_CALLS } from './json.js';
import JSON_PARSE_RUNTIME, { JSON_PARSE_CALLS, JSON_REVIVE_CALLS } from './json-parse.js';
import MATCHER_RUNTIME, { MATCHER_CALLS } from './matcher.js';
import { numbersOf } from './numbers.js';
import rareCalls from './rare.js';
import BIGINT_RUNTIME, { BIGINT_WORDS, BIGINT_FORMS, BIGINT_ERROR, BLOCK } from './bigint.js';

// ieee 754 binary64
const ieee754Buffer = new Float64Array(1);
const ieee754Cache = { __proto__: null };
const ieee754_binary64 = value => {
  if (value === 0) {
    if (1 / value === -Infinity) return [ 0, 0, 0, 0, 0, 0, 0, 128 ]; // -0
    return [ 0, 0, 0, 0, 0, 0, 0, 0 ]; // +0
  }

  if (ieee754Cache[value]) return ieee754Cache[value].slice();

  ieee754Buffer[0] = value;
  return ieee754Cache[value] = [...new Uint8Array(ieee754Buffer.buffer)];
};

// inlining these has little perf benefit and significantly increases binary size
const NEVER_INLINE = new Set([
  '__Porffor_object_get_icDictionary', '__Porffor_object_set_icDictionary', '__Porffor_object_get_icSlow', '__Porffor_object_get_icMiss', '__Porffor_object_set_icMiss', '__Porffor_object_get_withHash', '__Porffor_object_getPrototypeWithHidden', '__Porffor_object_keyIndexNew', '__Porffor_array_holeGet', '__Porffor_array_undefinedGet',
  '__ecma262_ToNumeric', '__RegExp_prototype_exec', '__Porffor_object_set_icRest', '__Porffor_object_instanceofTypeWalk',
  '#forin_visits', '#make_key_list_any', '#make_key_list_box',
  '__Porffor_proxy_trapAsked', '__Porffor_proxy_getRest', '__Porffor_proxy_setRest', '__Porffor_proxy_hasRest', '__Porffor_proxy_checkGet', '__Porffor_proxy_checkSet', '__Porffor_proxy_checkHas'
]);

// hot property lookup helpers: inlined into the generic get/set paths
const ALWAYS_INLINE = new Set([
  '__Porffor_object_lookup', '__Porffor_object_lookupEntry', '__Porffor_object_hash', '__Porffor_object_hashAvalanche', '__Porffor_object_underlyingPtr',
  '__Porffor_object_find', '__Porffor_object_shapeFind', '__Porffor_object_shapeDescriptors', '__Porffor_object_valueAt', '__Porffor_object_valueRead', '__Porffor_object_valueWrite',
  '__Porffor_object_slotFlags', '__Porffor_object_slotValue', '__Porffor_object_slotWrite', '__Porffor_object_slotRead', '__Porffor_object_entryIs', '__Porffor_strcmp', '__Porffor_object_getWith', '__Porffor_object_get_ic', '__Porffor_object_deleteWith', '__Porffor_object_speciesKnown', '__Porffor_array_makesArrays'
]);

// split builds: about how much C goes in a file, and the biggest function copied into other files to inline
const SPLIT_BYTES = 128 * 1024;
// programs with this many functions compile while they render
export const STREAM_FUNCS = 2000;
const INLINE_BYTES = 2048;
const CALLS = [ 'porf_call_dynamic', 'porf_call_dynamic_arr', 'porf_call_args', 'porf_call_lead', 'porf_invoke', 'porf_async_call_sync', 'porf_coro_start', 'porf_coro_dispatch', 'porf_coro_frame_bytes', 'porf_promise_resolve', 'porf_promise_made', 'porf_promise_of', 'porf_promise_of_error', 'porf_promise_then_of', 'porf_promise_catch_of', 'porf_promise_run', 'porf_promise_element', 'porf_promise_combine', 'porf_thk_rel', 'porf_thk_ptr', 'porf_thk_count', 'porf_thk_slow',
  '__Porffor_coroutine_resume', '__Porffor_coroutine_value', '__Porffor_coroutine_raw', '__Porffor_coroutine_awaiting', '__Porffor_coroutine_setRaw', '__Porffor_coroutine_callee',
  ...Array.from({ length: REGISTERS + 1 }, (_, n) => [ `porf_call${n}`, `porf_call_nonfn${n}` ]).flat() ];
// matchers of regular expressions take four times as long to compile as other C
const MATCHER_BYTES = 48 * 1024;

// what C calls without anything being thrown
const CALM = /^(if|for|while|switch|return|sizeof|[MP]|(UN)?LIKELY|J?IS[A-Z]+|[BUT]D|JUD|DB|B[ILN]|BNU|LOCAL|CID|S?LEN|CAP(_ALONE)?|ELS|ELKIND|WB[AES]?|PORF_IN_MEMORY|porf_try_(save|ensure)|[pu][kp]_\w+|new\d+_\w+|ALLOC(_NEXT)?|NEXT_AT|KEEP|arr_few|arr_next|str_new|put_int|int_len|STR_B|TB|BT|js_pow|porf_(box|box_num|pack|unpack)|__builtin_\w+|fabs|floor|ceil|trunc|sqrt)$/;

const UNIT_HEAD = '#define PORF_SET_ONCE const\n#include "porf.h"\n';

const cleanIdentRe = /\W/;
// builtins the c runtime calls
export const PROMISE_CALLS = [ '__Porffor_promise_resolve', '__Porffor_promise_isPlain' ];
// what each read of a site looks at, and that many sites on what else it knows. see porf_ic_word
export const SITE = 64, SITES = 240;
export const COMBINE_CALLS = [ '__Porffor_promise_outcome', '__Porffor_promise_allRejected', '__Porffor_promise_isThenless', '__Porffor_object_underlyingPtr' ];
const RUNTIME_BUILTINS = { spread: '__Porffor_object_spread', rest: '__Porffor_object_rest', newFrom: '__Porffor_object_newFrom', bigError: BIGINT_ERROR, toStr: '__ecma262_ToString', iterClose: '__Porffor_iterator_close', fatal: '__Porffor_fatal', compare: '__Porffor_compare', getIc: '__Porffor_object_get_ic', getIcOther: '__Porffor_object_get_icOther', setIc: '__Porffor_object_set_ic', proxyGet: '__Porffor_proxy_get', getAt: '__Porffor_get_at', setAt: '__Porffor_set_at', isIn: '__Porffor_object_in', setAtStrict: '__Porffor_set_atStrict', walkPlain: '__Porffor_iterator_plain', hiddenCheck: '__Porffor_private_check', hiddenLoad: '__Porffor_private_load', hiddenStore: '__Porffor_private_store' };
// what porf_ic_init calls
const DEFINE_BUILTINS = { define: '__Porffor_object_expr_init', hiddenDefine: '__Porffor_private_define', keyIndex: '__Porffor_object_keyIndex' };
// each once, with how often
const runs = list => list.reduce((out, x) => { if (out.at(-1)?.[0] === x) out.at(-1)[1]++; else out.push([ x, 1 ]); return out; }, []);
const uniqueName = (name, used) => {
  if (cleanIdentRe.test(name)) name = name.replace(/\W/g, '_');
  let n = used[name];
  if (n === undefined) {
    used[name] = 1;
    return name;
  }
  let cur;
  do cur = name + '_' + ++n; while (used[cur] !== undefined);
  used[name] = n;
  used[cur] = 1;
  return cur;
};

// jsval encoding constants (must match runtime header below)
const JV_PATTERN = 0xFFF8000000000000n;
const jvConstBits = (typeId, payload) =>
  JV_PATTERN | (BigInt(typeId & 0xFF) << 43n) | BigInt(payload >>> 0);
const JV_ZERO_BITS = jvConstBits(TYPES.number, 0);

// lz4 block format, chained-hash lazy matching (~lz4hc ratio, ~25% smaller than greedy).
// used by --compress-data to shrink the static data image in the binary
const lz4Compress = src => {
  const n = src.length;
  const out = new Uint8Array(n + ((n / 255) | 0) + 16);
  const head = new Uint32Array(1 << 16);
  const prev = new Uint32Array(n);
  const read32 = i => src[i] | (src[i + 1] << 8) | (src[i + 2] << 16) | (src[i + 3] << 24);
  let op = 0, anchor = 0, i = 0, ins = 0, mLen = 0, mPos = 0;
  const mflimit = n - 12;

  const emitSeq = (litLen, offset, mlen) => {
    out[op++] = (Math.min(litLen, 15) << 4) | (offset === 0 ? 0 : Math.min(mlen - 4, 15));
    if (litLen >= 15) {
      let rest = litLen - 15;
      while (rest >= 255) { out[op++] = 255; rest -= 255; }
      out[op++] = rest;
    }
    for (let k = 0; k < litLen; k++) out[op++] = src[anchor + k];
    if (offset === 0) return;
    out[op++] = offset & 0xff;
    out[op++] = offset >> 8;
    if (mlen - 4 >= 15) {
      let rest = mlen - 4 - 15;
      while (rest >= 255) { out[op++] = 255; rest -= 255; }
      out[op++] = rest;
    }
  };

  const insertTo = limit => {
    while (ins < limit) {
      const h = (Math.imul(read32(ins), 2654435761) >>> 16) & 0xffff;
      prev[ins] = head[h];
      head[h] = ins + 1;
      ins++;
    }
  };

  const findMatch = at => {
    const maxLen = n - 5 - at;
    const minPos = at > 0xffff ? at - 0xffff : 0;
    let cand = head[(Math.imul(read32(at), 2654435761) >>> 16) & 0xffff] - 1;
    let depth = 64;
    mLen = 3;
    while (cand >= minPos && depth > 0) {
      depth--;
      if (src[cand + mLen] === src[at + mLen]) {
        let len = 0;
        while (len < maxLen && src[cand + len] === src[at + len]) len++;
        if (len > mLen) { mLen = len; mPos = cand; }
      }
      cand = prev[cand] - 1;
    }
  };

  while (i <= mflimit) {
    insertTo(i);
    findMatch(i);
    if (mLen < 4) { i++; continue; }
    let len = mLen, pos = mPos;
    while (i + 1 <= mflimit) { // lazy: prefer a longer match starting one byte later
      insertTo(i + 1);
      findMatch(i + 1);
      if (mLen > len) { i++; len = mLen; pos = mPos; }
        else break;
    }
    emitSeq(i - anchor, i - pos, len);
    i += len;
    anchor = i;
  }
  emitSeq(n - anchor, 0, 0);
  return { out, len: op };
};

// the executable's file, and where porf_data is in it, to map the image's pages from
const DATA_MAP = `#include <fcntl.h>
#if defined(__APPLE__) && !defined(__TINYC__)
#include <mach-o/ldsyms.h>
#endif
static int porf_data_file(off_t *off) {
#ifdef __TINYC__
  return -1;
#else
  if (sysconf(_SC_PAGESIZE) > 16384) return -1;
  char path[4096];
#ifdef __APPLE__
  uint32_t size = sizeof(path);
  if (_NSGetExecutablePath(path, &size) != 0) return -1;
  // __TEXT starts the file
  *off = (off_t)(porf_data - (const u8*)&_mh_execute_header);
#else
  // the mapping holding porf_data: its start, file offset and path
  FILE *maps = fopen("/proc/self/maps", "r");
  if (!maps) return -1;
  *off = -1;
  while (*off < 0 && fgets(path, sizeof(path), maps)) {
    unsigned long lo, hi, at;
    int name = 0;
    if (sscanf(path, "%lx-%lx %*s %lx %*s %*s %n", &lo, &hi, &at, &name) < 3 || name == 0 || (uintptr_t)porf_data < lo || (uintptr_t)porf_data >= hi) continue;
    memmove(path, path + name, strlen(path + name) + 1);
    path[strcspn(path, "\\n")] = 0;
    *off = (off_t)((uintptr_t)porf_data - lo + at);
  }
  fclose(maps);
  if (*off < 0) return -1;
#endif
  return open(path, O_RDONLY);
#endif
}

`;

const LZ4_DECODE = `static void porf_lz4_decode(const u8* src, u32 slen, u8* dst) {
  const u8* send = src + slen;
  while (src < send) {
    u32 token = *src++;
    u32 len = token >> 4;
    if (len == 15) { u32 b; do { b = *src++; len += b; } while (b == 255); }
    memcpy(dst, src, len); dst += len; src += len;
    if (src >= send) break;
    u32 off = src[0] | ((u32)src[1] << 8); src += 2;
    len = (token & 15) + 4;
    if (len == 19) { u32 b; do { b = *src++; len += b; } while (b == 255); }
    const u8* m = dst - off;
    while (len--) *dst++ = *m++;
  }
}

`;

const ASYNC = 1, GENERATOR = 2, ASYNC_GENERATOR = 4;

export default ({ funcs, data = [], dataUnits = [], variables = [], entry = null, prefs = {}, units = null, bigints = true, coroutines = false, typed, outside = [], onWrite = null, onFile = null }) => {
  // split: one C file per unit sharing a header, link-time constants as externs
  const split = !!prefs.split;
  const st = split ? '' : 'static ';

  const syms = [], symsUsed = Object.create(null);
  for (const g of variables) g.c = uniqueName('g_' + g.name, symsUsed);
  const variableNamed = name => variables.find(g => g.name === name).c;
  // calling Function.prototype does nothing
  const functionProto = variables.find(g => g.name === 'getptr___Function_prototype')?.c;
  const callsNothing = !functionProto ? '' : `
  if (porf_jv_type(fn) == ${TYPES.object} && porf_jv_ptr(fn) != 0 && porf_jv_ptr(fn) == ${functionProto}) return JV_UNDEFINED;`;

  const funcByName = new Map();
  for (const f of funcs) funcByName.set(f.name, f);
  const proxyCall = funcByName.get('__Porffor_proxy_call');

  // contiguous function indices per unit in source order: fnbase_<unit> + local
  const unitOf = f => f.internal ? 'builtins' : f.unit ?? 'main';
  const funcsByUnit = new Map();
  for (const f of funcs) {
    if (!funcsByUnit.has(unitOf(f))) funcsByUnit.set(unitOf(f), []);
    funcsByUnit.get(unitOf(f)).push(f);
  }
  const unitOrder = [ 'builtins', ...(units ?? []).map(u => u.id) ];
  const ordered = new Set(unitOrder);
  ordered.add('main');
  for (const u of funcsByUnit.keys()) if (!ordered.has(u)) { ordered.add(u); unitOrder.push(u); }
  for (const u of dataUnits) if (!ordered.has(u)) { ordered.add(u); unitOrder.push(u); }
  unitOrder.push('main');

  const linkFuncs = [], fnBase = {}, linkIdx = [];
  for (const u of unitOrder) {
    fnBase[u] = linkFuncs.length;
    const unitFuncs = funcsByUnit.get(u) ?? [];
    unitFuncs.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) || a.index - b.index);
    for (const f of unitFuncs) {
      linkIdx[f.index] = linkFuncs.length;
      linkFuncs.push(f);
    }
  }

  const fnSym = f => syms[f.index] ??= uniqueName(`p_${unitOf(f)}_${f.name}`, symsUsed);
  // named in link order, suffixes of clashing names must not depend on render order
  for (const f of linkFuncs) fnSym(f);

  // flags are derived here (only consumer), no stored func.flags. coroFlags = FN_* kind, fnFlags byte:
  // bits 0-2 coroutine kind, 3 callable (has return type), 4 constructor, 5 generator init suspension or bound, 6 sloppy ordinary function
  const FN_CORO_INIT = 1 << 5;
  const coroKind = f => f?.async && f?.generator ? ASYNC_GENERATOR : (f?.async ? ASYNC : 0) | (f?.generator ? GENERATOR : 0);
  const coroFlags = f => coroKind(f) | (f?.coroInit ? FN_CORO_INIT : 0);
  const isCoro = f => !!(f && (f.async || f.generator));
  const needsCoro = f => !!(f && (f.generator || (f.async && f.hasAwait)));
  const isSyncAsync = f => !!(f && f.async && !f.generator && !needsCoro(f));
  const fnFlags = f => f ? (coroFlags(f) | coroKind(f.standsFor) | (f.returnType != null ? 1 << 3 : 0) | (f.constr ? 1 << 4 : 0) | (f.constr && !f.strict && !f.internal ? 1 << 6 : 0) | (f.onlyConstr ? 1 << 7 : 0) | (f.bound ? 1 << 5 : 0)) : 0;
  // dynamic calls with few args pass them in registers to a per-func thunk, found through a table
  // callee, argument count and this fill the rest of the argument registers
  const DYN_REGS = REGISTERS;
  const hasParam = (f, name) => f.params.some(p => p.name === name);
  const dynRegThunk = f => f.indirect && coroKind(f) === 0 && !hasParam(f, '#rest') && !hasParam(f, '#allargs');
  const dynRegs = (n = DYN_REGS) => Array.from({ length: n }, (_, j) => `jsval a${j}`);
  const dynCallParams = n => [ 'jsval fn', 'jsval thisv', ...dynRegs(n) ].join(', ');
  const dynThunkParams = [ 'u64 ra', 'jsval thisv', ...dynRegs() ].join(', ');
  const dynHead = (rec, argc, thisv) => `(u64)(${rec}) | ((u64)(${argc}) << 32), ${thisv}`;
  const dynTableDecls = () => `#if PORF_THK_REL
extern const i32 porf_thk_rel[] __attribute__((visibility("hidden")));
#define porf_thk_of(idx) ((porf_thk_t)((const char*)porf_thk_rel + porf_thk_rel[idx]))
#else
extern const porf_thk_t porf_thk_ptr[];
#define porf_thk_of(idx) (porf_thk_ptr[idx])
#endif
extern const u32 porf_thk_count;
${Array.from({ length: DYN_REGS + 1 }, (_, n) => `${st}PORF_NOINLINE PORF_CC jsval porf_call_nonfn${n}(${dynCallParams(n)});\n`).join('')}`;
  const dynCallDefs = () => {
    let out = '';
    for (let n = 0; n <= DYN_REGS; n++) {
      const regs = Array.from({ length: DYN_REGS }, (_, j) => j < n ? `a${j}` : 'JV_UNDEFINED');
      out += `${split ? '' : 'static inline '}PORF_CC jsval porf_call${n}(${dynCallParams(n)}) {
  if (__builtin_expect(porf_jv_type(fn) != ${TYPES.function}, 0)) PORF_TAIL(porf_call${n}, porf_call_nonfn${n}(fn, thisv${regs.slice(0, n).map(x => ', ' + x).join('')}));
  const u32 rec = porf_jv_ptr(fn);
  const u32 idx = *(u32*)(MEM + rec);
  if (__builtin_expect(idx >= porf_thk_count, 0)) porf_unreachable("bad function index");
  return porf_thk_of(idx)(${dynHead('rec', n, 'thisv')}, ${regs.join(', ')});
}
`;
    }
    return out;
  };

  // new of a function only known when it runs, with the signature of thunks. porf_makers keeps by the function's record which
  // one it is, where its own object of that shape has its prototype, and the root shape of what it makes with that one
  const madeFor = funcByName.get('__Porffor_function_madeFor');
  const news = f => !!madeFor && f.constr && !f.internal && !f.bound && dynRegThunk(f) && hasParam(f, '#newtarget');
  const dynNewParams = [ 'u64 fn', 'jsval argc', ...dynRegs() ].join(', ');
  const dynNewDecls = () => !madeFor ? '' : `typedef struct { u32 fn, prototype, root; u16 shape, at; } porf_maker;
${split ? 'PORF_HIDDEN extern' : 'static'} porf_maker porf_makers[1024];
${st}void porf_maker_keep(u32 f, u32 own, u32 at, u32 root);
${st}PORF_NOINLINE PORF_CC jsval porf_new(${dynNewParams});
${st}PORF_NOINLINE PORF_CC jsval porf_new_slow(${dynNewParams});
${st}jsval porf_new_list(jsval fn, i32 argc, jsbits* argv);
${st}jsval porf_made_for(jsval fn);
`;
  const dynNewDefs = () => !madeFor ? '' : `${split ? 'porf_maker porf_makers[1024];\n' : ''}static const u8 porf_fnnews[] = { ${linkFuncs.map(f => news(f) ? 1 : 0).join(', ')} };
${st}void porf_maker_keep(u32 f, u32 own, u32 at, u32 root) {
  const u32 fn = *(const u32*)(MEM + f);
  if (porf_fnnews[fn]) porf_makers[f >> 4 & 1023u] = (porf_maker){ fn + 1u, porf_jv_ptr((jsval){ ((const jsbits*)(MEM + *(const u32*)(MEM + own + 12u)))[at] }), root, *(const u16*)(MEM + own + 6u), (u16)at };
}
// the object it is given, 0 for others
static inline PORF_ALWAYS_INLINE u32 porf_new_made(u64 fn) {
  if (__builtin_expect(!porf_jv_is((jsval){ fn }, ${TYPES.function}), 0)) return 0;
  const u32* const f = (const u32*)(MEM + (u32)fn);
  const u8* const own = MEM + f[2];
  const porf_maker* const m = &porf_makers[(u32)fn >> 4 & 1023u];
  if (__builtin_expect(m->fn != f[0] + 1u || m->shape != *(const u16*)(own + 6) || ((const jsbits*)(MEM + *(const u32*)(own + 12)))[m->at] != porf_box_ptr(m->prototype, ${TYPES.object}).b, 0)) return 0;
  return porf_obj_rooted(m->prototype, m->root, 0);
}
${st}PORF_NOINLINE PORF_CC jsval porf_new(${dynNewParams}) {
  const u32 o = porf_new_made(fn);
  if (__builtin_expect(o != 0, 1)) PORF_TAIL(porf_new, porf_thk_of(*(const u32*)(MEM + (u32)fn))((u64)(u32)fn | argc.b << 32 | 1ull << 63, porf_box_ptr(o, ${TYPES.object}), ${dynRegs().map((_, j) => 'a' + j).join(', ')}));
  PORF_TAIL(porf_new, porf_new_slow(fn, argc, ${dynRegs().map((_, j) => 'a' + j).join(', ')}));
}
${st}PORF_NOINLINE PORF_CC jsval porf_new_slow(${dynNewParams}) {
  const jsval f = { fn }, made = ${fnSym(madeFor)}(f);
  jsbits argv[${DYN_REGS}] = { ${dynRegs().map((_, j) => `porf_pack(a${j})`).join(', ')} };
  return porf_call_dynamic(f, made, f, (i32)argc.b, argv);
}
${st}jsval porf_made_for(jsval fn) {
  const u32 o = porf_new_made(fn.b);
  return o != 0 ? porf_box_ptr(o, ${TYPES.object}) : ${fnSym(madeFor)}(fn);
}
${st}jsval porf_new_list(jsval fn, i32 argc, jsbits* argv) { return porf_call_dynamic(fn, porf_made_for(fn), fn, argc, argv); }
`;

  // as the functions above, for a number of arguments only known when it runs
  const fewArgs = (argc, arg, when = '') => `  if (${when}${argc} <= ${DYN_REGS} && porf_jv_type(fn) == ${TYPES.function}) {
    const u32 rec = porf_jv_ptr(fn), idx = *(u32*)(MEM + rec);
    if (__builtin_expect(idx >= porf_thk_count, 0)) porf_unreachable("bad function index");
${Array.from({ length: DYN_REGS }, (_, j) => `    const jsval a${j} = ${argc} > ${j} ? ${arg(j)} : JV_UNDEFINED;\n`).join('')}\
    return porf_thk_of(idx)(${dynHead('rec', argc, 'thisv')}, ${Array.from({ length: DYN_REGS }, (_, j) => 'a' + j).join(', ')});
  }
`;

  // values that are no objects
  const simpleValue = v => `porf_jv_type(${v}) <= ${TYPES.symbol} || (porf_jv_type(${v}) & 127) == ${TYPES.string}`;
  const promiseCalls = () => {
    if (!promiseResolveFunc) return '';
    const promiseFunc = name => fnSym(funcByName.get('__Porffor_promise_' + name)), resolve = (value, p) => `(void)${fnSym(promiseResolveFunc)}(${value}, ${p});`;
    return `
${st}void porf_promise_resolve(u32 p, jsval v) {
  if (${simpleValue('v')}) porf_promise_settle(p, porf_pack(v), 1);
    else ${resolve('v', `porf_box((f64)p, ${TYPES.promise})`)}
}

${making ? `// new Promise(fn) when fn can be called. resolve and reject: what it gets
${st}PORF_NOINLINE jsval porf_promise_made(jsval fn, u32 resolve, u32 reject) {
  const u32 p = porf_promise_new(JV_UNDEFINED_BITS, 0);
  const i32 depth = porf_try_depth++;
  if (porf_try_save(porf_try_ensure()[depth]) == 0) {
    const jsval first = porf_box((f64)porf_fn_new(resolve, p), ${TYPES.function});
    // most only look at the first
    const i32 one = porf_jv_type(fn) == ${TYPES.function} && porf_fntakes[*(u32*)(MEM + porf_jv_ptr(fn))] < 2u;
    porf_call2(fn, JV_UNDEFINED, first, one ? JV_UNDEFINED : porf_box((f64)porf_fn_new(reject, p), ${TYPES.function}));
    porf_try_depth = depth;
  } else {
    porf_try_depth = depth;
    if (!PORF_PROMISE(p)->resolved) {
      PORF_PROMISE(p)->resolved = 1;
      porf_promise_reject(p, porf_pack(porf_exception));
    }
  }
  return porf_box((f64)p, ${TYPES.promise});
}

` : ''}\
// what an async function gives back
${st}jsval porf_promise_of(jsval v) {
  const i32 simple = ${simpleValue('v')};
  const jsval out = porf_box((f64)porf_promise_new(simple ? porf_pack(v) : JV_UNDEFINED_BITS, simple), ${TYPES.promise});
  if (!simple) ${resolve('v', 'out')}
  return out;
}
${st}jsval porf_promise_of_error(jsval reason) {
  const jsbits bits = porf_pack(reason);
  const u32 p = porf_promise_new(JV_UNDEFINED_BITS, 0);
  porf_promise_reject(p, bits);
  return porf_box((f64)p, ${TYPES.promise});
}

// p.then(ok, error) and p.catch(error) of known promises. ok is 0 for what is no function
${[ [ 'then', 'isPlain', 'u32 ok, u32 error', 'ok, error', 'porf_promise_given(ok), porf_promise_given(error)' ], [ 'catch', 'isStandard', 'jsbits error', '0, porf_promise_handler(porf_unpack(error))', 'porf_unpack(error)' ] ].map(([ name, asked, params, known, given ]) => { const all = funcByName.get('__Promise_prototype_' + name); return all ? `${st}PORF_NOINLINE jsbits porf_promise_${name}_of(u32 p, ${params}) {
  const jsval self = porf_box_ptr(p, ${TYPES.promise});
  if (__builtin_expect(${promiseFunc(asked)}(self) != 0, 1)) return porf_pack(porf_box_ptr(porf_promise_after(p, ${known}, PORF_JOB_THEN), ${TYPES.promise}));
  return porf_pack(${fnSym(all)}(self, ${given}));
}
` : ''; }).join('')}
${combining ? `// an element of what Promise.all and the like combine was settled. the last one, or one that decides, queues the promise for them
${st}void porf_promise_element(u32 p, u32 i, jsbits value, u32 state, u32 decides) {
  porf_promise* const a = PORF_PROMISE(p);
  if (a->resolved) return;
  if (!(state & decides)) {
    if (decides == 0) value = porf_pack(${promiseFunc('outcome')}(porf_unpack(value), (i32)state));
    const u32 values = (u32)a->result;
    *(jsbits*)(MEM + PORF_ARR_ENT(values) + ((u64)i << 3)) = value == 0 ? JV_ZERO_BITS : value;
    porf_gc_card_fast(values);
    if (--a->next != 0) return;
    value = decides == 1u ? porf_pack(${promiseFunc('allRejected')}(porf_unpack(a->result))) : a->result;
    state = decides == 1u ? 2u : 1u;
  }
  a->resolved = 1;
  a->job = state == 2u ? PORF_JOB_REJECT : PORF_JOB_THEN;
  a->result = value;
  porf_promise_enqueue(p);
}

// combines an array when nothing of that runs other code, undefined otherwise
${st}jsval porf_promise_combine(u32 from, u32 decides) {
  const i32 len = PORF_ARR_LEN(from);
  if (len == 0 && (decides & 1u)) return JV_UNDEFINED;
  for (u32 i = 0; i < (u32)len; i++) {
    const jsval x = porf_arr_get(from, i);
    if (porf_jv_is(x, ${TYPES.promise}) ? porf_underlying_maybe(x) && ${fnSym(funcByName.get('__Porffor_object_underlyingPtr'))}(x) != 0 : porf_jv_is(x, ${TYPES.undefined}) ? !porf_arr_has_own(from, i) : !(${simpleValue('x')}) && !${promiseFunc('isThenless')}(x)) return JV_UNDEFINED;
  }

  const jsval values = decides == 3u ? JV_UNDEFINED : porf_box((f64)porf_arr_new(len, len), ${TYPES.array});
  const u32 p = porf_promise_new(porf_pack(values), 0);
  porf_promise* const a = PORF_PROMISE(p);
  a->context = porf_async_context;
  a->handler = 0;
  a->next = (u32)len;
  if (len == 0) porf_promise_resolve(p, values);
  for (u32 i = 0; i < (u32)len; i++) {
    const jsval x = porf_arr_get(from, i);
    if (!porf_jv_is(x, ${TYPES.promise})) {
      porf_promise_element(p, i, porf_pack(x), 1, decides);
      continue;
    }
    const u32 other = porf_jv_ptr(x);
    if (PORF_PROMISE(other)->state != 0 || a->resolved) {
      porf_promise_handle(other);
      porf_promise_element(p, i, PORF_PROMISE(other)->result, PORF_PROMISE(other)->state, decides);
      continue;
    }
    const u32 job = porf_promise_new(i, 0);
    PORF_PROMISE(job)->job = (u8)(PORF_JOB_ELEMENT + decides);
    PORF_PROMISE(job)->context = 0;
    PORF_PROMISE(job)->handler = p;
    porf_promise_attach(other, job);
  }
  return porf_box((f64)p, ${TYPES.promise});
}

` : ''}\
// runs jobs until none is left or a promise is settled. gives back those promise.ts has to run, 0 for none
${st}u32 porf_promise_run(u32 until) {
  const jsbits outer = porf_async_context;
  const u8* const settled = until == 0 ? &porf_always : &PORF_PROMISE(until)->state;
  const i32 depth = porf_try_depth++;
  volatile u32 running = 0;
  u32 left = 0;
  if (porf_try_save(porf_try_ensure()[depth]) != 0) {
    porf_try_depth = depth + 1;
    u32 p = running;
    porf_promise* const a = PORF_PROMISE(p);
${usesCoro ? `    if (a->job == PORF_JOB_CORO) {
      porf_coro_abort((porf_coro_call*)a);
      p = a->waiting;
    }
` : ''}\
    if (a->job == PORF_JOB_MICROTASK) {
      a->handler = (u32)a->result;
      a->result = porf_pack(porf_exception);
      a->job = PORF_JOB_CALL;
      porf_gc_card_fast(p);
      left = p;
    } else porf_promise_reject(p, porf_pack(porf_exception));
  }

  while (left == 0 && porf_jobs.next != porf_jobs.end && *settled == 0) {
    const u32 p = *porf_jobs.next++;
    porf_promise* const a = PORF_PROMISE(p);
    const u32 job = a->job, handler = a->handler;
    const jsbits value = a->result;
    porf_async_context = a->context;
    running = p;
    if (__builtin_expect(job == PORF_JOB_THEN, 1)) {
      // without a card it can't keep that any longer
      a->result = 0;
      a->job = 0;
      porf_promise_resolve(p, handler == 0 ? porf_unpack(value) : porf_call1(porf_box((f64)handler, ${TYPES.function}), JV_UNDEFINED, porf_unpack(value)));
      continue;
    }
    if (job == PORF_JOB_MICROTASK) {
      porf_call0(porf_box((f64)handler, ${TYPES.function}), JV_UNDEFINED);
      continue;
    }
    if (job >= PORF_JOB_THENABLE) {
      if (job == PORF_JOB_CALL || handler != 0 || !${promiseFunc('isPlain')}(porf_unpack(value))) {
        porf_gc_card_fast(p);
        left = p;
        break;
      }
      porf_promise_follow(p, (u32)value);
      continue;
    }
${usesCoro ? `    if (job == PORF_JOB_CORO) {
      porf_coro_call* const c = (porf_coro_call*)a;
      a->result = 0;
      porf_direct = settled;
      if (porf_coro_call_step(c, porf_unpack(value), a->state == 2u)) porf_promise_resolve(c->job.waiting, c->result);
        else porf_coro_await(c);
      continue;
    }
` : ''}\
    a->job = 0;
    if (job == PORF_JOB_REJECT) porf_promise_reject(p, value);
      else porf_promise_settle(p, value, 1);
  }

  porf_try_depth = depth;
  porf_async_context = outer;
  return left;
}

`;
  };

  let usesCoro = coroutines;
  let usesSyncAsync = false;
  const gcEnabled = prefs.gc !== false;
  for (const f of funcs) {
    if (needsCoro(f)) usesCoro = true;
    if (isSyncAsync(f)) usesSyncAsync = true;
  }
  const promiseResolveFunc = funcByName.get('__Porffor_promise_resolve'), combining = funcByName.has('__Porffor_promise_combinator'), making = funcByName.has('__Porffor_promise_ownResolve');
  const asksTakes = making || funcByName.has('__Porffor_funcLut_takes');
  // what it does after an await must not get to the caller
  const movesContext = funcByName.has('__Porffor_AsyncLocalStorage_prototype_enterWith');

  // static layout: each unit's data and function records, then name strings, then all-zero segments (not stored)
  const align8 = x => (x + 7) & ~7;
  const dataOffsets = [], fnrecOff = [];
  const zeroed = new Uint8Array(data.length);
  const dataByUnit = Object.create(null);
  for (let i = 0; i < data.length; i++) {
    const seg = data[i];
    let z = 0;
    if (seg.zero) z = 1;
    else if (!seg.staticArray && !seg.relocs) {
      z = 1;
      for (let k = 0; k < seg.length; k++) if (seg[k] !== 0) { z = 0; break; }
    }
    zeroed[i] = z;
    const u = dataUnits[i];
    (dataByUnit[u] ??= []).push(i);
  }
  let off = 16; // 0 reserved (null), small pad
  // units packed, padding between them would grow the image
  const placeData = zero => {
    const zflag = zero ? 1 : 0;
    for (const u of unitOrder) {
      const idxs = dataByUnit[u];
      if (idxs) {
        for (let k = 0; k < idxs.length; k++) {
          const i = idxs[k];
          if (zeroed[i] !== zflag) continue;
          if (data[i].align) off = (off + data[i].align - 1) & -data[i].align;
          dataOffsets[i] = off;
          off += align8(data[i].length);
        }
      }
      if (!zero) for (let i = fnBase[u], n = funcsByUnit.get(u)?.length ?? 0; n > 0; i++, n--) {
        fnrecOff[i] = off;
        off += 12;
      }
      off = align8(off);
    }
  };
  placeData(false);
  const builtinName = name => {
    const accessor = name.match(/\$([gs]et)$/)?.[1];
    if (accessor) name = name.slice(0, -4);
    const proto = name.indexOf('_prototype_');
    const owner = name.indexOf('_', 2);
    name = proto !== -1 ? name.slice(proto + 11) : owner !== -1 ? name.slice(owner + 1) : name.slice(2);
    if (name.startsWith('Symbol_')) name = `[Symbol.${name.slice(7)}]`;
    return accessor ? `${accessor} ${name}` : name;
  };

  // empty names reuse offset 0 (0-length bytestring in the null region)
  const fnNameSegs = [];
  const fnNameOff = [];
  const nameSeg = name => {
    const bytes = new Uint8Array(4 + name.length), at = off;
    bytes[0] = name.length & 0xff;
    bytes[1] = (name.length >>> 8) & 0xff;
    bytes[2] = (name.length >>> 16) & 0xff;
    bytes[3] = (name.length >>> 24) & 0xff;
    for (let k = 0; k < name.length; k++) bytes[4 + k] = name.charCodeAt(k) & 0xff;
    fnNameSegs.push({ off: at, bytes });
    off += align8(bytes.length);
    return at;
  };
  const stackText = nameSeg('Maximum call stack size exceeded');
  // funcs sharing a name share its string
  const fnNameAt = new Map();
  for (const f of linkFuncs) {
    const name = f.jsName ?? (f.name.startsWith('__') ? builtinName(f.name) : f.name.split('#')[0]);
    if (name.length === 0) { fnNameOff.push(0); continue; }
    if (fnNameAt.has(name)) { fnNameOff.push(fnNameAt.get(name)); continue; }
    fnNameAt.set(name, off);
    fnNameOff.push(nameSeg(name));
  }
  const imageEnd = off;
  // split: zero segments start on a megabyte so their offsets rarely move
  if (split) off = (off + 0xfffff) & ~0xfffff;
  placeData(true);
  const numStrs = off = align8(off);
  off += 1024 * 8;
  const charStrs = off;
  off += 256 * 8;
  const staticEnd = off;

  // per-unit output and what it references (externs and prototypes in split mode)
  const unitParts = Object.create(null);
  // refs: functions referenced in order, protos: the same by index
  const newParts = (fn = false) => ({ out: [], chunks: [], protos: fn ? null : [], refs: [], variables: Object.create(null), fnbases: Object.create(null) });
  const refer = (parts, f) => {
    if (parts.protos ? parts.protos[f.index] : parts.refs.includes(f)) return;
    if (parts.protos) parts.protos[f.index] = f;
    parts.refs.push(f);
  };
  const partsOf = u => unitParts[u] ??= newParts();
  let cur = partsOf('main'), streamEmit = null;
  let emitBuf = null;
  const emit = s => {
    if (emitBuf) { emitBuf.push(s); return; }
    if (streamEmit) { streamEmit(s); return; }
    cur.out.push(s);
    if (cur.out.length === 4096) {
      cur.chunks.push(cur.out.join(''));
      cur.out.length = 0;
    }
  };

  const fnIdxExpr = f => {
    if (!split) return `${linkIdx[f.index]}u`;
    const u = unitOf(f);
    cur.fnbases[u] = true;
    return `(porf_fnbase_${u} + ${linkIdx[f.index] - fnBase[u]}u)`;
  };

  const guarded = f => f.guard && !isCoro(f);
  const resolve = text => {
    let at = text.indexOf('\x01');
    if (at !== -1) {
      const out = [];
      let last = 0;
      for (; at !== -1; at = text.indexOf('\x01', last)) {
        const end = text.indexOf('\x01', at + 2);
        out.push(text.slice(last, at), resolved(text[at + 1], +text.slice(at + 2, end)));
        last = end + 1;
      }
      out.push(text.slice(last));
      text = out.join('');
    }
    // searched for which headers it needs
    if (split && prefs.rawHeadBlocks?.length > 1) (cur.raw ??= []).push(text);
    return text;
  };
  const resolved = (kind, n) => {
    switch (kind) {
      case 'F': {
        const f = funcs[n];
        refer(cur, f);
        return (guarded(f) ? 'guard_' : '') + fnSym(f);
      }
      case 'S': return needsCoro(funcs[n]) ? `porf_coro_start(${coroFlags(funcs[n])}u, ${fnIdxExpr(funcs[n])}, ` : `porf_async_call_sync(${fnIdxExpr(funcs[n])}, `;
      case 'T': return 'try_' + resolved('F', n);
      case 'W': return fnSym(funcs[n]);
      case 'I': return fnIdxExpr(funcs[n]);
      case 'R': return `${fnrecOff[linkIdx[n]]}u`;
      case 'D': return `${dataOffsets[n]}u`;
      case 'G':
        if (split) cur.variables[n] = true;
        return variables[n].c;
    }
  };
  const paramName = p => p.name[0] === '#' ? 't' + p.name.slice(1) : 'v_' + p.name;

  const invokeArgs = (f, v) => {
    const pre = [], args = [];
    let j = 0;
    for (const p of f.params) {
      if (p.name === '#env') { args.push(v.env); continue; }
      if (p.name === '#this') { args.push(v.thisv); continue; }
      if (p.name === '#newtarget') { args.push(v.newtv); continue; }
      if (p.name === '#callee') { args.push(v.callee); continue; }
      if (p.name === '#argc') { args.push(v.argc); continue; }
      if (p.name === '#argv') {
        if (!v.argv) pre.push(`const jsbits _av[${DYN_REGS}] = { ${dynRegs().map((_, j) => `porf_pack(${v.arg(j)})`).join(', ')} };`);
        args.push(v.argv ?? '_av');
        continue;
      }
      if (p.name === '#allargs') {
        pre.push(`const u32 _aa = porf_arr_of((u32)${v.argc}, (const jsval*)${v.argv});`);
        args.push(`porf_box_ptr(_aa, ${TYPES.array})`);
        continue;
      }
      if (p.name === '#rest') {
        // pack remaining argv into an array
        pre.push(`const u32 _rest = porf_arr_of(${j ? `${v.argc} > ${j} ? (u32)${v.argc} - ${j} : 0` : `(u32)${v.argc}`}, (const jsval*)(${v.argv}${j ? ` + ${j}` : ''}));`);
        args.push(`porf_box_ptr(_rest, ${TYPES.array})`);
        continue;
      }
      const src = v.arg(j);
      if (p.type === C.f64) args.push(`porf_jv_val((${src}))`);
        else if (p.type === C.i64 || p.type === C.u64) args.push(`(i64)porf_jv_val((${src}))`);
        else if (p.type === C.i32 || p.type === C.u32 || p.type === C.ptr) args.push(`(i32)porf_jv_val((${src}))`);
        else args.push(src);
      j++;
    }
    return { pre, args };
  };

  const zeroOf = t => t === C.jsval ? ' = JV_UNDEFINED' : ' = 0';
  const renderCoroutine = f => {
    emit(`${written(f.retType)} ${fnSym(f)}(porf_coro_call* porf_fr) {\n`);
    for (const p of f.params) emit(`  ${written(p.type)} ${paramName(p)}${zeroOf(p.type)};\n`);
    const { pre, args } = invokeArgs(f, { env: 'porf_fr->env', thisv: 'porf_fr->thisv', newtv: 'porf_fr->newtv', callee: 'porf_fr->callee', argc: 'porf_fr->argc', argv: 'porf_coro_argv(porf_fr)',
      arg: j => `porf_unpack(porf_fr->argc > ${j} ? porf_coro_argv(porf_fr)[${j}] : JV_UNDEFINED_BITS)` });
    emit(`  if (porf_fr->resume == 0) {\n`);
    for (const x of pre) emit(`    ${x}\n`);
    f.params.forEach((p, i) => emit(`    ${paramName(p)} = ${args[i]};\n`));
    emit('  }\n');
    for (const x of f.body) emit(resolve(x.text) + '\n');
    emit('}\n\n');
  };

  // functions a cycle of direct calls comes back to
  const closing = new Set(), calling = new Set();
  {
    const callees = f => {
      const out = [];
      for (const { text } of f.body) {
        // a read can call a getter, a write a setter
        if (/porf_call|porf_ic_(get|run|miss\w*|write_far)\(|porf_(key|num|int)_([gs]et|in\b)/.test(text)) calling.add(f.index);
        if (text.includes('\x01F') || text.includes('\x01T')) for (const [ , n ] of text.matchAll(/\x01[FT](\d+)\x01/g)) out.push(+n);
      }
      if (out.length) calling.add(f.index);
      return out;
    };
    const state = [];
    for (const root of linkFuncs) {
      if (state[root.index]) continue;
      state[root.index] = 1;
      const work = [ [ root, callees(root), 0 ] ];
      while (work.length) {
        const top = work.at(-1), n = top[1][top[2]++];
        if (n === undefined) { state[top[0].index] = 2; work.pop(); continue; }
        if (state[n] === 1) closing.add(n);
        if (state[n]) continue;
        const f = funcs[n];
        state[n] = 1;
        work.push([ f, callees(f), 0 ]);
      }
    }
  }
  // whether nothing is thrown in a function, or in its try block n
  const quiet = text => !/\x01[A-EG-Z]\d|\]\(|\(\*/.test(text) && [ ...text.matchAll(/([A-Za-z_]\w*)\s*\(|\x01F(\d+)\x01/g) ].every(([ , name, n ]) => n ? calm(funcs[n]) : CALM.test(name));
  const calm = (f, n = -1) => {
    const known = f.calm ??= [];
    if (known[n + 1] !== undefined) return known[n + 1];
    known[n + 1] = false;
    return known[n + 1] = (n !== -1 || !closing.has(f.index) && !f.guard) && f.body.every(x => (x.within ?? -1) !== n || x.behind?.some(k => unused(f, k)) || quiet(x.of === n && n !== -1 ? x.bare : x.text));
  };
  // the handler of try block n
  const unused = (f, n) => !f.handled?.has(n) && calm(f, n);
  // try blocks nothing is thrown in need no handler
  for (const f of linkFuncs) if (f.tries) {
    const none = Array.from({ length: f.tries }, (_, n) => unused(f, n));
    if (!none.includes(true)) continue;
    if (!none.includes(false)) for (const x of f.body) if (x.text.includes('i32 tf0;')) { x.text = x.text.replace(/ ?PORF_IN_MEMORY\(\w+\);|i32 tf\d+; ?/g, ''); break; }
    for (const x of f.body) {
      if (x.behind?.some(k => none[k])) x.text = '';
        else if (none[x.of]) x.text = x.bare;
        // nor do the ways from the fast version into them
        else if (x.within === undefined) x.text = x.text.replace(/tf(\d+) = porf_try_depth\+\+; if \(porf_try_save\(porf_try_ensure\(\)\[tf\d+\]\)\) goto Lh\d+;|porf_try_depth = tf(\d+);/g, (all, to, from) => none[to ?? from] ? '' : all);
    }
    f.body = f.body.filter(x => x.text);
  }
  for (const f of linkFuncs) if (f.tried) calm(f);
  // small enough to have what it calls of itself in place once
  const inItself = f => {
    if (!closing.has(f.index) || f.internal || f.cold) return false;
    let size = 0, calls = 0;
    for (const { text } of f.body) {
      size += text.length;
      if (size > 2400 || text.includes('porf_try_save(')) return false;
      calls += text.split(`\x01F${f.index}\x01`).length - 1;
    }
    return calls > 0 && size * calls < 2400;
  };
  // split: output per function
  const fnParts = [];
  // rare: what hardly any call gets to, had: the copies that are written
  let rare = null;
  const had = new Set();
  // the calls of a function when it hardly ever gets to one. nothing is needed after the one of its own slow version
  const seldom = f => {
    if (f.huge || f.once || f.cold || f.body.some(x => /\x01[STW]|\bporf_try_/.test(x.text))) return null;
    const text = f.body.map(x => x.text).join('\n');
    for (const [ , n ] of text.matchAll(/\x01F(\d+)\x01/g)) if (!funcs[n].cold || funcs[n].name !== `${f.name}_slow`) return null;
    return (rare ??= rareCalls(preludeOf().join('') + rawHead, typed.makers)).of(text);
  };
  const renderFunc = f => {
    if (split) cur = fnParts[f.index] = newParts(true);
    if (needsCoro(f)) return renderCoroutine(f);
    const names = seldom(f);
    if (names) {
      if (!split) emit(resolve(rare.copies(names, had)));
      for (const x of f.body) x.text = rare.renamed(x.text, names);
    }
    const params = f.params.map(p => `${written(p.type)} ${paramName(p)}`).join(', ');
    const inner = inItself(f) ? `inner_${fnSym(f)}` : null;
    if (inner) {
      cur.twice = true;
      emit(`static inline __attribute__((always_inline)) PORF_CC ${written(f.retType)} ${inner}(${params || 'void'}) {\n`);
      for (const x of f.body) emit(resolve(x.text) + '\n');
      emit('}\n\n');
    }
    emit(`${closing.has(f.index) ? 'PORF_ROUND ' : ''}${f.huge ? 'PORF_HUGE ' : f.once ? 'PORF_STARTUP ' : f.cold ? 'PORF_COLD ' : NEVER_INLINE.has(f.name) ? 'PORF_NOINLINE ' : ALWAYS_INLINE.has(f.name) ? '__attribute__((always_inline)) ' : ''}PORF_CC ${written(f.retType)} ${fnSym(f)}(${params || 'void'}) {\n`);
    if (closing.has(f.index)) emit('  PORF_STACK();\n');
    for (const x of f.body) emit(resolve(inner ? x.text.replaceAll(`\x01F${f.index}\x01`, inner) : x.text) + '\n');
    emit(`}\n\n`);
  };

  // runtime prelude: porf.h + porf_runtime.c in split mode
  const jsonCalls = funcByName.has(JSON_CALLS[1]) ? JSON_CALLS : funcByName.has(JSON_CALLS[0]) ? JSON_CALLS.slice(0, 1) : [];
  const parses = funcByName.has('__JSON_parse'), revive = funcByName.has('__Porffor_json_reviverUsed');
  const searches = funcByName.has('__Porffor_regex_scan') || funcByName.has('__Porffor_regex_compileBlob');
  const runtimeRefs = [ ...searches ? MATCHER_CALLS : [], ...promiseResolveFunc ? PROMISE_CALLS : [], ...combining ? COMBINE_CALLS : [], ...jsonCalls, ...parses ? JSON_PARSE_CALLS : [], ...revive ? JSON_REVIVE_CALLS : [] ].map(x => funcByName.get(x));
  const runtimeSyms = { parses };
  for (const [ key, name ] of Object.entries(typed.defining ? { ...RUNTIME_BUILTINS, ...DEFINE_BUILTINS } : RUNTIME_BUILTINS)) {
    const f = funcByName.get(name);
    if (!f) continue;
    runtimeRefs.push(f);
    runtimeSyms[key] = fnSym(f);
  }
  runtimeSyms.tables = funcs.some(f => /^__Porffor_hashtable(?!Forward)/.test(f.name));
  runtimeSyms.joins = funcs.some(f => /^__Porffor_hashtable(Join|Covers)$/.test(f.name));
  runtimeSyms.walks = funcByName.has('__Porffor_iterator_walks');
  runtimeSyms.ways = funcByName.has('__Porffor_iterator_hasOwn');
  runtimeSyms.promises = !!promiseResolveFunc || funcs.some(f => /^(__Porffor_promise_|__Promise_|Promise$)/.test(f.name));
  runtimeSyms.proxies = funcs.some(f => f.name.startsWith('__Porffor_proxy_'));
  runtimeSyms.dates = funcs.some(f => /^(Date$|__Date_|__Porffor_date_)/.test(f.name));
  runtimeSyms.asksFrozen = funcByName.has('__Object_isFrozen');
  runtimeSyms.detaches = funcByName.has('__Porffor_arraybuffer_detach');
  runtimeSyms.cuts = runtimeSyms.detaches || funcByName.has('__Porffor_arraybuffer_setLength');
  const preludeOf = () => {
    const prelude = [ RUNTIME_HEAD(prefs, bigints, runtimeSyms, typed) ];
    prelude.push('#include <math.h>\n');
    if (runtimeSyms.promises) prelude.push(PROMISE_RUNTIME(combining, making));
    if (usesCoro) prelude.push(CORO_RUNTIME(runtimeSyms.promises));
    if (runtimeSyms.dates) prelude.push(DATE_RUNTIME);
    if (searches) prelude.push(MATCHER_RUNTIME(x => fnSym(funcByName.get(x))));
    if (jsonCalls.length) prelude.push(JSON_RUNTIME(x => fnSym(funcByName.get(x)), jsonCalls.length > 1));
    if (parses) prelude.push(JSON_PARSE_RUNTIME(x => fnSym(funcByName.get(x)), { gc: prefs.gc !== false, split, revive, sources: funcByName.has('__Porffor_json_sourcesUsed') }));
    return prelude;
  };

  const proto = f => `${closing.has(f.index) && !needsCoro(f) ? 'PORF_ROUND ' : ''}${needsCoro(f) ? '' : 'PORF_CC '}${written(f.retType)} ${fnSym(f)}(${needsCoro(f) ? 'porf_coro_call*' : f.params.map(p => written(p.type)).join(', ') || 'void'});\n`;
  // calls it and tells whether it returned
  const attempt = f => {
    if (!f.tried) return '';
    const names = f.params.map(paramName), out = f.retType !== C.none, call = `${out ? '*out = ' : ''}${resolved('F', f.index)}(${names.join(', ')});`;
    const head = `i32 try_${resolved('F', f.index)}(${[ ...out ? [ written(f.retType) + '* out' ] : [], ...f.params.map((p, i) => `${written(p.type)} ${names[i]}`) ].join(', ') || 'void'}) {\n`;
    return calm(f) ? `static inline __attribute__((always_inline)) ${head}  ${call}\n  return 1;\n}\n` : `static ${head}  const i32 depth = porf_try_depth++;\n  if (porf_try_save(porf_try_ensure()[depth]) == 0) {\n    ${call}\n    porf_try_depth = depth;\n    return 1;\n  }\n  porf_try_depth = depth;\n  return 0;\n}\n`;
  };
  const guard = f => {
    if (!guarded(f)) return '';
    const names = f.params.map(paramName);
    return `static inline __attribute__((always_inline)) PORF_CC ${written(f.retType)} guard_${fnSym(f)}(${f.params.map((p, i) => `${written(p.type)} ${names[i]}`).join(', ') || 'void'}) {\n${f.guard.body.map(x => resolve(x.text) + '\n').join('')}  ${f.retType === C.none ? '' : 'return '}${fnSym(f)}(${names.join(', ')});\n}\n`;
  };
  const linkProtosOf = () => {
    const linkProtos = [
      `${st}jsval porf_call_dynamic(jsval fn, jsval thisv, jsval newtv, i32 argc, jsbits* argv);\n`,
      `${st}jsval porf_call_dynamic_arr(jsval fn, jsval thisv, jsval newtv, jsval arr);\n`,
      `${st}jsval porf_call_args(jsval fn, jsval thisv, i32 argc, const jsbits* argv);\n`,
      `${st}jsval porf_call_lead(jsval fn, jsval thisv, jsval newtv, i32 k, const jsbits* lead, i32 n, const jsbits* more);\n`
    ];
    linkProtos.push(`typedef PORF_CC jsval (*porf_thk_t)(${dynThunkParams});\n`, dynTableDecls(), dynNewDecls());
    for (let n = 0; n <= DYN_REGS; n++) linkProtos.push(`${split ? '' : 'static inline '}PORF_CC jsval porf_call${n}(${dynCallParams(n)});\n`);
    if (usesSyncAsync) linkProtos.push(`${st}jsval porf_async_call_sync(u32 idx, const u8* direct, jsval callee, u32 env, jsval thisv, jsval newtv, i32 argc, jsbits* argv);\n`);
    if (usesCoro) {
      // coroutine entry points called from user code / builtins above their definitions
      linkProtos.push(`${st}jsval porf_coro_start(u8 flags, u32 idx, const u8* direct, jsval callee, u32 env, jsval thisv, jsval newtv, i32 argc, jsbits* argv);\n`);
      linkProtos.push(`${st}i32 __Porffor_coroutine_resume(jsval gen, jsval value, i32 mode);\n`);
      linkProtos.push(`${st}jsval __Porffor_coroutine_value(jsval gen);\n`);
      linkProtos.push(`${st}i32 __Porffor_coroutine_raw(jsval gen);\n`);
      linkProtos.push(`${st}i32 __Porffor_coroutine_awaiting(jsval gen);\n`);
      linkProtos.push(`${st}void __Porffor_coroutine_setRaw(i32 raw);\n`);
      linkProtos.push(`${st}jsval __Porffor_coroutine_callee(jsval gen);\n`);
    }
    return linkProtos;
  };

  const returnBoxed = (f, call) =>
    f.retType === C.none ? `${call}; return JV_UNDEFINED;` :
    f.retType === C.f64 ? `return porf_box_num(${call});` :
    f.retType === C.jsval ? `return ${call};` :
    `return porf_box_num((f64)${call});`;

  // adapt a uniform dynamic-call ABI to f's signature
  const dynInvokeCall = (f, v, sym = fnSym(f)) => {
    const { pre, args } = invokeArgs(f, v);
    const ret = returnBoxed(f, `${sym}(${args.join(', ')})`);
    return pre.length ? `{ ${pre.join(' ')} ${ret} }` : ret;
  };

  // dynamic call thunks: slow path, trap, then one per function
  const regsVoid = dynRegs().map((_, j) => `(void)a${j};`).join(' ');
  const thunkBase = () => `${st}PORF_THK_ATTR PORF_CC jsval porf_thk_slow(${dynThunkParams}) {
  jsbits argv[${DYN_REGS}] = { ${dynRegs().map((_, j) => `porf_pack(a${j})`).join(', ')} };
  return porf_call_dynamic(porf_box((f64)(u32)ra, ${TYPES.function}), thisv, JV_UNDEFINED, (i32)(ra >> 32), argv);
}
${st}PORF_THK_ATTR PORF_CC jsval porf_thk_bad(${dynThunkParams}) {
  (void)ra; (void)thisv; ${regsVoid}
  porf_unreachable("uncompiled function");
  return JV_UNDEFINED;
}
`;
  // what a function was bound from goes in front of its arguments, see __Porffor_function_boundCall
  const boundThunk = i => `${st}PORF_THK_ATTR PORF_CC jsval porf_thk_slow(${dynThunkParams});
${st}PORF_THK_ATTR PORF_CC jsval porf_thk_${i}(${dynThunkParams}) {
  PORF_STACK();
  const u32 held = *(u32*)(MEM + (u32)ra + 4);
  const jsval* const x = (const jsval*)(MEM + held + 8);
  const u32 n = *(u32*)(MEM + held + 4) - 2u;
  const u64 argc = n + (ra >> 32);
  if (argc > ${DYN_REGS}u || !porf_jv_is(x[0], ${TYPES.function})) PORF_TAIL(porf_thk_${i}, porf_thk_slow(ra, thisv${dynRegs().map((_, j) => `, a${j}`).join('')}));
  const u32 to = porf_jv_ptr(x[0]);
  const porf_thk_t f = porf_thk_of(*(u32*)(MEM + to));
  switch (n) {
${Array.from({ length: DYN_REGS + 1 }, (_, n) => `    ${n < DYN_REGS ? `case ${n}` : 'default'}: PORF_TAIL(porf_thk_${i}, f(${dynHead('to', 'argc', 'x[1]')}${dynRegs().map((_, j) => `, ${j < n ? `x[${j + 2}]` : `a${j - n}`}`).join('')}));\n`).join('')}  }
}
`;
  const ownThunk = f => dynRegThunk(f) || f.internal && f.bound;
  const thunkName = (f, i) => ownThunk(f) ? `porf_thk_${i}` : f.indirect || needsCoro(f) || isSyncAsync(f) ? 'porf_thk_slow' : 'porf_thk_bad';
  const thunkText = (f, i) => !dynRegThunk(f) ? boundThunk(i) : `${st}PORF_THK_ATTR PORF_CC jsval porf_thk_${i}(${dynThunkParams}) { (void)ra; (void)thisv; ${regsVoid} ${calling.has(f.index) ? 'PORF_STACK(); ' : ''}${dynInvokeCall(f, {
    env: '(*(u32*)(MEM + (u32)ra + 4))',
    thisv: 'thisv',
    callee: `porf_box((f64)(u32)ra, ${TYPES.function})`,
    // the first bit says that it is the function itself
    newtv: news(f) ? `((i64)ra < 0 ? porf_box_ptr((u32)ra, ${TYPES.function}) : JV_UNDEFINED)` : 'JV_UNDEFINED',
    argc: news(f) ? '(i32)(ra >> 32 & 0x7fffffffu)' : '(i32)(ra >> 32)',
    arg: j => j < DYN_REGS ? `a${j}` : 'JV_UNDEFINED'
  })} }\n`;

  // raw c may call the link prototypes
  const typedHead = typed.text(dataOffsets, split);
  const rawHead = (prefs.rawHead ? prefs.rawHead + '\n' : '') + typedHead;
  const kindStructs = ids => ids.map(x => `struct G${x} { ${typed.kinds.get(x)} v; };\n`).join('');
  const typedParts = (body, copies) => {
    const makers = new Set(), kinds = new Set();
    for (const [ x ] of body.matchAll(/\bnew\d+_\w*(?=\()/g)) if (typed.makers.has(x)) makers.add(x);
    const made = resolve([ ...makers ].sort().map(x => typed.makers.get(x)).join(''));
    for (const x of [ made, body ]) for (const [ , g ] of x.matchAll(/\bG(\d+)\b/g)) kinds.add(+g);
    return kindStructs([ ...kinds ].filter(x => typed.kinds.has(x)).sort((a, b) => a - b)) + made + copies;
  };

  // split builds: raw c including big library headers gets its own header, only for units using it
  const LIBS = [
    [ /#\s*include\s*<openssl\//, /\b(?:EVP|SSL|BIO|X509|ERR|RAND|PEM|OSSL|OPENSSL|EC|BN|RSA|HMAC|CRYPTO|ASN1|DH|DSA|OBJ|PKCS\d*|ENGINE|TLS|DTLS)_|\bSSL\b|\bBIO\b|\bX509\b|\bEVP\b/ ],
    [ /#\s*include\s*<uv\.h>/, /\buv_|\bUV_/ ],
    [ /#\s*include\s*<(?:zlib\.h|brotli\/|zstd)/, /\bz_stream|\b(?:deflate|inflate|crc32|adler32)\w*\s*\(|\bZ_[A-Z]|\bBrotli|\bBROTLI_|\bZSTD_/ ],
    [ /#\s*include\s*<ada_c\.h>/, /\bada_/ ]
  ];
  let feats = null;
  if (split && prefs.rawHeadBlocks?.length > 1) {
    const all = prefs.rawHeadBlocks.map((b, i) => {
      const rt = splitRuntime(b + '\n');
      const lib = LIBS.find(([ inc ]) => inc.test(b));
      return { i, b, unit: prefs.rawHeadUnits?.[i] ?? null, ...rt, names: declaredNames(rt.header), heavy: !!lib, api: lib?.[1] ?? null, name: `porf_h${i}.h` };
    });
    let words = null, wordsOf = null;
    const refs = (text, f) => {
      if (wordsOf !== text) { wordsOf = text; words = new Set(text.match(/\w+/g)); }
      for (const n of f.names) if (words.has(n)) return true;
      return false;
    };
    // so do blocks using one of those
    for (let changed = true; changed;) {
      changed = false;
      for (const f of all) if (!f.heavy && all.some(d => d.heavy && d.i < f.i && refs(f.b, d))) { f.heavy = true; changed = true; }
    }
    if (all.some(f => f.heavy)) feats = all;
    if (feats) for (const f of feats) f.deps = f.heavy ? feats.filter(d => d.heavy && d.i < f.i && (refs(f.b, d) || (d.api && d.api.test(f.b)))) : [];
    if (feats) feats.uses = (text, u, f) => f.unit === u || refs(text, f) || (f.api && f.api.test(text));
  }
  const featIncludes = (text, u) => {
    if (!feats) return '';
    const need = new Set();
    const add = f => { if (need.has(f)) return; for (const d of f.deps) add(d); need.add(f); };
    for (const f of feats) if (f.heavy && feats.uses(text, u, f)) add(f);
    return feats.filter(f => need.has(f)).map(f => `#include "${f.name}"\n`).join('');
  };

  const unitText = (u, parts) => {
    const text = [ UNIT_HEAD ];
    // rendered first: their tests add to what the unit references
    const protos = [ ...parts.refs ].sort((a, b) => linkIdx[a.index] - linkIdx[b.index]);
    cur = parts;
    const tests = protos.map(f => guard(f) + attempt(f));
    for (const x of Object.keys(parts.fnbases).sort()) text.push(`PORF_HIDDEN extern const u32 porf_fnbase_${x};\n`);
    for (const g of Object.keys(parts.variables).map(n => variables[n]).sort((a, b) => a.c < b.c ? -1 : 1)) text.push(`PORF_HIDDEN extern ${written(g.type)} ${g.c};\n`);
    for (const f of protos) text.push(parts.copies?.[f.index] ? 'inline ' + proto(f) : proto(f));
    for (const x of tests) text.push(x);
    text.push('\n');
    if (parts.link) text.push(link.join(''));
    const out = text.concat(parts.chunks, parts.out).join('');
    const at = out.indexOf('#include "porf.h"\n') + '#include "porf.h"\n'.length;
    const names = new Set(Array.from(out.matchAll(/\brare_(\w+)(?=\()/g), x => x[1])), copies = names.size ? resolve(rare.copies(names, new Set())) : '';
    return out.slice(0, at) + (feats ? featIncludes(parts.raw?.join('\n') ?? '', u) : '') + typedParts(copies + out, copies) + out.slice(at);
  };

  const fnSize = f => fnParts[f.index].chunks[0].length;
  const inlinable = f => fnParts[f.index] && !fnParts[f.index].twice && !needsCoro(f) && !NEVER_INLINE.has(f.name) && !runtimeRefs.includes(f) &&
    (ALWAYS_INLINE.has(f.name) || fnSize(f) <= INLINE_BYTES);

  // the header of a library takes long to compile, so only its own unit has it
  const heavy = f => feats !== null && (fnParts[f.index].heavy ??= featIncludes(fnParts[f.index].raw?.join('\n') ?? '') !== '');

  // split a unit into files of about maxBytes: cluster functions with their callees, smallest first,
  // then give each file c99 inline copies of small callees from other files
  const splitUnit = (u, maxBytes) => {
    const total = funcsByUnit.get(u).reduce((n, f) => n + fnSize(f), 0);
    const count = Math.max(1, Math.ceil(total / maxBytes));
    const homes = Array.from({ length: count }, () => ({ funcs: [], size: 0 }));
    if (count === 1) homes[0].funcs = funcsByUnit.get(u);
      else {
        const unitFuncs = [ ...funcsByUnit.get(u) ].sort((a, b) => String(a.name) < String(b.name) ? -1 : String(a.name) > String(b.name) ? 1 : a.index - b.index);

        // union-find by function index
        const root = [], size = [];
        for (const f of unitFuncs) {
          root[f.index] = f.index;
          size[f.index] = fnSize(f);
        }
        const find = i => {
          while (root[i] !== i) i = root[i] = root[root[i]];
          return i;
        };

        const edges = [];
        for (const f of unitFuncs) {
          for (const g of fnParts[f.index].refs) {
            if (g !== f && unitOf(g) === u) edges.push([ f, g, inlinable(g) ? fnSize(g) : INLINE_BYTES + fnSize(g) ]);
          }
        }
        edges.sort((a, b) => a[2] - b[2]);
        for (const [ f, g ] of edges) {
          const a = find(f.index), b = find(g.index);
          if (a === b || size[a] + size[b] > maxBytes) continue;
          root[b] = a;
          size[a] += size[b];
        }

        const clusters = [], roots = [];
        for (const f of unitFuncs) {
          const r = find(f.index);
          if (!clusters[r]) {
            clusters[r] = [];
            roots.push(r);
          }
          clusters[r].push(f);
        }
        for (const r of roots.sort((a, b) => size[b] - size[a])) {
          const home = homes.reduce((min, x) => x.size < min.size ? x : min);
          home.funcs.push(...clusters[r]);
          home.size += size[r];
        }
      }

    return homes.filter(home => home.funcs.length > 0).map(home => {
      const parts = newParts();
      parts.copies = [];
      const own = [];
      for (const f of home.funcs) own[f.index] = true;
      const add = f => {
        const p = fnParts[f.index];
        if (!own[f.index]) parts.chunks.push('inline ');
        parts.chunks.push(p.chunks[0]);
        if (p.raw) (parts.raw ??= []).push(...p.raw);
        Object.assign(parts.variables, p.variables);
        Object.assign(parts.fnbases, p.fnbases);
        for (const g of p.refs) {
          refer(parts, g);
          if (!own[g.index] && !parts.copies[g.index] && inlinable(g) && (unitOf(g) === u ? count > 1 : !heavy(g))) {
            parts.copies[g.index] = true;
            add(g);
          }
        }
      };
      for (const f of home.funcs.sort((a, b) => linkIdx[a.index] - linkIdx[b.index])) add(f);
      return parts;
    });
  };

  // parts: left out when nothing gets to them
  const headFiles = (prelude, linkProtos, users = null, parts = []) => {
    const rt = splitRuntime(prelude.join('') + '\n// @file lib\n' + (feats ? feats.filter(f => !f.heavy).map(f => f.b + '\n').join('') + typedHead : rawHead));
    const heavy = feats?.filter(f => f.heavy) ?? [], matching = (typed.matchers ?? []).map(splitRuntime);
    if (users) parts = rt.keep([ ...outside, ...users.map(x => x.c), ...matching.map(x => x.header + x.impl), ...heavy.map(f => f.header + f.impl) ], parts);
    // hidden: addressed without going through the GOT
    const header = `#ifdef __clang__\n#pragma clang diagnostic ignored "-Wstatic-in-inline"\n#endif\n#ifdef __TINYC__\n#define PORF_HIDDEN\n#else\n#define PORF_HIDDEN __attribute__((visibility("hidden")))\n#endif\n` + rt.header +
      `PORF_HIDDEN extern const u8 porf_fnflags[];\n${usesSyncAsync ? 'PORF_HIDDEN extern const u8 porf_fnneeds_coro[];\n' : ''}PORF_HIDDEN extern const u16 porf_fnlen[];\n${asksTakes ? 'PORF_HIDDEN extern const u8 porf_fntakes[];\n' : ''}${funcByName.has('__Porffor_funcLut_makes') ? 'PORF_HIDDEN extern const u8 porf_fnmakes[];\n' : ''}PORF_HIDDEN extern const u32 porf_fnname[];\n` +
      linkProtos.join('');
    // take long to compile, so they get files of their own
    const matchers = [];
    let matcherProtos = '';
    for (const r of matching) {
      matcherProtos += r.header;
      if (matchers.length && matchers.at(-1).length + r.impl.length < MATCHER_BYTES) matchers[matchers.length - 1] += r.impl; else matchers.push(r.impl);
    }
    const includes = list => list.map(f => `#include "${f.name}"\n`).join('');
    // headers first, a changed one makes later units stale
    return [
      { name: 'porf.h', c: `#ifndef PORF_H\n#define PORF_H\n${header}${matcherProtos}#endif\n` },
      ...heavy.map(f => ({ name: f.name, c: `#ifndef PORF_H${f.i}\n#define PORF_H${f.i}\n${includes(f.deps)}${f.header}\n#endif\n` })),
      ...rt.files().map(([ name, c ]) => ({ name: `porf_runtime${name && '_' + name}.c`, c: (name === 'gc' ? '#include "porf.h"\n' : UNIT_HEAD) + (name === 'lib' ? includes(heavy) : '') + runtimeRefs.map(proto).join('') + c + (name === 'lib' ? heavy.map(f => f.impl).join('') : '') })),
      ...parts,
      ...matchers.map((c, i) => ({ name: `porf_matchers.${i}.c`, c: UNIT_HEAD + c }))
    ];
  };
  const unitNames = new Map((units ?? []).map(x => [ x.id, x.name ]));
  const unitName = u => {
    const name = unitNames.get(u);
    // file names max out at 255 bytes, the id keeps it unique
    return name ? name.replace(/^[/]/, '').replace(/[^\w.-]/g, '_').slice(-200) + '.' + u + '.c' : `porf_${u}.c`;
  };
  const renderUnit = u => {
    const groups = funcsByUnit.has(u) ? splitUnit(u, SPLIT_BYTES) : [];
    // main's first file also has the link tables
    if (u === 'main') {
      const parts = groups[0] ??= newParts();
      const extra = unitParts.main ?? newParts();
      parts.link = true;
      parts.chunks.push(...extra.chunks, extra.out.join(''));
      if (extra.raw) (parts.raw ??= []).push(...extra.raw);
      for (const f of extra.refs) refer(parts, f);
      Object.assign(parts.variables, extra.variables);
      Object.assign(parts.fnbases, extra.fnbases);
    }
    groups.forEach((group, i) => addFile({ name: unitName(u).replace(/\.c$/, groups.length > 1 ? `.${i}.c` : '.c'), c: unitText(u, group) }));
    // other units read no more of this unit's text
    for (const f of funcsByUnit.get(u) ?? []) if (u === 'builtins' || !inlinable(f)) fnParts[f.index] = null;
  };

  // thunks get files, so main need not be waited for
  const streaming = split && linkFuncs.length >= STREAM_FUNCS, splitThunks = streaming;
  const files = [];
  const addFile = x => {
    files.push(x);
    onFile?.(x);
  };
  if (streaming) for (const x of headFiles(preludeOf(), linkProtosOf())) addFile(x);
  if (splitThunks) {
    let parts = null, count = 0;
    const flush = () => {
      addFile({ name: `porf_thunks.${count++}.c`, c: unitText('thunks', parts) });
      parts = null;
    };
    const add = (text, f) => {
      parts ??= Object.assign(newParts(), { size: 0 });
      parts.chunks.push(text);
      if (f) refer(parts, f);
      if ((parts.size += text.length) >= SPLIT_BYTES) flush();
    };
    add(thunkBase());
    for (let i = 0; i < linkFuncs.length; i++) if (ownThunk(linkFuncs[i])) add(thunkText(linkFuncs[i], i), linkFuncs[i]);
    if (parts) flush();
  }

  const renderFuncs = () => {
    for (let i = 0; i < linkFuncs.length; i++) {
      const f = linkFuncs[i];
      renderFunc(f);
      f.body = null;
      if (!split) continue;
      // one string per function, so its small pieces die young
      const p = fnParts[f.index];
      p.chunks = [ p.chunks.concat(p.out).join('') ];
      p.out = null;
      // last function of the unit
      const u = unitOf(f);
      if (u !== 'main' && (i + 1 === linkFuncs.length || unitOf(linkFuncs[i + 1]) !== u)) renderUnit(u);
    }
  };
  if (split) renderFuncs();

  const text = [];
  const write = onWrite ?? (s => text.push(s));
  if (!split) for (const x of preludeOf()) write(x);

  // link unit head: static data image, globals, gc roots, per-function tables
  const link = split ? [] : { push: write };
  if (data.length > 0 || fnNameSegs.length > 0) {
    // static data is constant bytes at fixed offsets: one contiguous image (holes stay
    // zero) init'd by a single memcpy, emitted as string literals (~1 char per ascii byte)
    const imageBase = 16;
    let image = new Uint8Array(imageEnd - imageBase);
    const writeBytes = (off, bytes) => {
      if (bytes instanceof Uint8Array) { image.set(bytes, off - imageBase); return; }
      off -= imageBase;
      for (let k = 0; k < bytes.length; k++) image[off + k] = bytes[k];
    };
    const writeU32 = (off, v) => writeBytes(off, [ v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff ]);
    const writeU64 = (off, bits) => {
      off -= imageBase;
      for (let k = 0; k < 8; k++) image[off + k] = Number((bits >> BigInt(k * 8)) & 0xFFn);
    };

    for (let i = 0; i < linkFuncs.length; i++) writeU32(fnrecOff[i], i);
    for (const { off, bytes } of fnNameSegs) writeBytes(off, bytes);
    fnNameSegs.length = 0;
    for (let i = 0; i < data.length; i++) {
      if (zeroed[i]) continue;
      const seg = data[i];
      const off = dataOffsets[i];
      if (seg.staticArray) {
        const items = seg.staticArray;
        writeU32(off, items.length);
        writeU32(off + 4, off + 16);
        writeU32(off + 8, items.length);
        for (let j = 0; j < items.length; j++) {
          const it = items[j];
          const dst = off + 16 + j * 8;
          if (it.num !== undefined) {
            if (it.num === 0 && 1 / it.num === Infinity) writeU64(dst, JV_ZERO_BITS);
              else writeBytes(dst, ieee754_binary64(it.num));
          } else if (it.str !== undefined) {
            writeU64(dst, jvConstBits(it.jvType ?? TYPES.bytestring, dataOffsets[it.str]));
          } else if (it.arr !== undefined) {
            writeU64(dst, jvConstBits(TYPES.array, dataOffsets[it.arr]));
          } else if (it.hole) {
            writeU64(dst, 0n);
          } else {
            writeU64(dst, jvConstBits(it.jvType, it.payload));
          }
        }
        continue;
      }
      writeBytes(off, seg);
      // [ at, type, segment, record?, plus ]: an address, or a value of a type with it
      for (const [ at, type, to, rec, plus = 0 ] of seg.relocs ?? []) {
        const p = (rec ? fnrecOff[linkIdx[to]] : dataOffsets[to]) + plus;
        if (type === 0) writeU32(off + at, p);
          else writeU64(off + at, type === TYPES.bigint ? BLOCK | BigInt(p >>> 0) : jvConstBits(type, p));
      }
    }
    data.length = 0;

    // the arena starts zeroed: long zero runs (inline cache slots) are left out of the image
    const runs = [];
    for (let i = 0; i < image.length;) {
      while (i < image.length && image[i] === 0) i++;
      if (i === image.length) break;
      let end = i, zeros = 0;
      for (; end < image.length && zeros < 256; end++) zeros = image[end] === 0 ? zeros + 1 : 0;
      runs.push([ i, end - zeros ]);
      i = end;
    }
    let blobLen = runs.reduce((acc, [ start, end ]) => acc + end - start, 0);
    let blob = new Uint8Array(blobLen);
    for (let i = 0, at = 0; i < runs.length; i++) {
      blob.set(image.subarray(runs[i][0], runs[i][1]), at);
      at += runs[i][1] - runs[i][0];
    }
    const runsTable = `static const u32 porf_data_runs[] = { ${runs.map(([ start, end ]) => `${imageBase + start}u, ${end - start}u`).join(', ')} };\n`;
    const scatter = `  for (u32 i = 0; i < ${runs.length * 2}u; i += 2) {\n    memcpy(MEM + porf_data_runs[i], src, porf_data_runs[i + 1]);\n    src += porf_data_runs[i + 1];\n  }\n`;
    let init = runsTable + `static void porf_data_init(void) {\n  const u8* src = porf_data;\n${scatter}}\n\n`;
    // big images (embedded files) keep their non-zero 16KB pages, mapped from the binary so unwritten ones stay shared
    let align = '';
    const P = 16384, full = Math.floor(imageEnd / P), pageRuns = [];
    if (image.length >= 65536) {
      for (let pg = 1; pg < full; pg++) {
        if (image.subarray(pg * P - imageBase, (pg + 1) * P - imageBase).every(b => b === 0)) continue;
        if (pageRuns.length > 0 && pageRuns.at(-1)[0] + pageRuns.at(-1)[1] === pg) pageRuns.at(-1)[1]++;
          else pageRuns.push([ pg, 1 ]);
      }
    }
    const pages = pageRuns.reduce((acc, [ , n ]) => acc + n, 0);
    if (!prefs.compressData && pages > 0 && pages * P <= blobLen * 1.25) {
      const tail = imageEnd - full * P;
      blob = new Uint8Array((1 + pages) * P + tail);
      blob.set(image.subarray(0, P - imageBase), imageBase);
      let next = 1;
      for (const run of pageRuns) {
        blob.set(image.subarray(run[0] * P - imageBase, (run[0] + run[1]) * P - imageBase), next * P);
        run.push(next);
        next += run[1];
      }
      blob.set(image.subarray(full * P - imageBase), next * P);
      blobLen = blob.length;
      align = ' __attribute__((aligned(16384)))';
      init = DATA_MAP + `static const u32 porf_data_pages[] = { ${pageRuns.map(([ pg, n, b ]) => `${pg * P}u, ${b * P}u, ${n * P}u`).join(', ')} };\n` +
        `static void porf_data_init(void) {\n  memcpy(MEM + ${imageBase}, porf_data + ${imageBase}, ${P - imageBase}u);\n  memcpy(MEM + ${full * P}u, porf_data + ${next * P}u, ${tail}u);\n` +
        `  off_t off;\n  const int fd = porf_data_file(&off);\n  for (u32 i = 0; i < ${pageRuns.length * 3}u; i += 3) {\n` +
        `    const u32 mem = porf_data_pages[i], at = porf_data_pages[i + 1], len = porf_data_pages[i + 2];\n` +
        `    if (fd < 0 || mmap(MEM + mem, len, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_FIXED, fd, off + at) == MAP_FAILED) memcpy(MEM + mem, porf_data + at, len);\n` +
        `  }\n  if (fd >= 0) close(fd);\n}\n\n`;
    } else if (prefs.compressData && blobLen > 0) {
      // the runs compress, then decode aside and spread out, never touching the zeros between them
      const compressed = lz4Compress(blob);
      if (compressed.len < blobLen) {
        init = LZ4_DECODE + runsTable + `static void porf_data_init(void) {\n  u8* const runs = mmap(NULL, ${blobLen}u, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANON, -1, 0);\n  porf_lz4_decode(porf_data, ${compressed.len}u, runs);\n  const u8* src = runs;\n${scatter}  munmap(runs, ${blobLen}u);\n}\n\n`;
        blob = compressed.out;
        blobLen = compressed.len;
      }
    }
    image = null;

    // printable ascii stays literal (except " \ ?, dodging trigraphs), the rest fixed-width
    // octal so a following digit can't extend the escape
    const esc = [];
    for (let b = 0; b < 256; b++) {
      esc.push(b >= 0x20 && b <= 0x7e && b !== 0x22 && b !== 0x3f && b !== 0x5c ?
        String.fromCharCode(b) : '\\' + b.toString(8).padStart(3, '0'));
    }

    link.push(`static const u8 porf_data[]${align} =\n`);
    let parts = [], len = 0, sep = '"';
    for (let i = 0; i < blobLen; i++) {
      const e = esc[blob[i]];
      parts.push(e);
      len += e.length;
      if (len >= 4000) {
        link.push(sep + parts.join('') + '"');
        sep = '\n"';
        parts = [];
        len = 0;
      }
    }
    if (parts.length > 0 || blobLen === 0) link.push(sep + parts.join('') + '"');
    blob = null;
    link.push(`;\n${init}`);
  } else {
    link.push('static void porf_data_init(void) {}\n\n');
  }

  const linkProtos = linkProtosOf();
  if (!split) {
    for (const f of linkFuncs) link.push(proto(f));
    for (const x of linkProtos) link.push(x);
  }

  // module globals (top-level JS bindings)
  for (const g of variables) link.push(`${st}${written(g.type)} ${g.c}${g.type === C.jsval ? ' = { JV_UNDEFINED_BITS }' : ''};\n`);
  link.push('\n');
  let collected = null;
  if (gcEnabled) {
    const out = [];
    const markGlobalRootLines = [];
    // long runs of root visits are slow to compile, so loop over them in order
    const roots = [];
    const flushRoots = () => {
      if (roots.length >= 128) {
        markGlobalRootLines.push(`  {
    static const jsval* const porf_root_addrs[] = { &${roots.join(', &')} };
    for (u32 i = 0; i < ${roots.length}u; i++) porf_gc_mark_jsbits(porf_root_addrs[i]->b);
  }`);
      } else {
        for (const name of roots) markGlobalRootLines.push(`  porf_gc_mark_js(porf_gc_val(${name}), porf_jv_type(${name}));`);
      }
      roots.length = 0;
    };
    const markGlobalRawLines = [];
    const markUnderlyingLines = [], compactUnderlyingLines = [];
    for (const g of variables) {
      const name = g.c;
      if (g.type === C.jsval) roots.push(name);
      else if (g.type === C.ptr || (g.type === C.i32 && /(?:underlyingStore|underlyingBuckets|shapeTable|shapeHash|icMega|createdFrom|sharedOwn|keyCacheHit|__Porffor_regex_cache)$/.test(g.name))) {
        if (g.name.endsWith('underlyingStore')) {
          const buckets = variableNamed(g.name.replace(/underlyingStore$/, 'underlyingBuckets'));
          const bucketsCap = variableNamed(g.name.replace(/underlyingStore$/, 'underlyingBucketsCap'));
          markUnderlyingLines.push(`  changed |= porf_gc_mark_underlying_store((i32)${name});`);
          compactUnderlyingLines.push(`  if (porf_gc_compact_underlying_store((i32)${name})) { ${buckets} = 0; ${bucketsCap} = 0; }`);
        }
        else if (g.name.endsWith('shapeTable')) markGlobalRawLines.push(`  porf_gc_mark_shapes((i32)${name}, (i32)${variableNamed(g.name.replace(/shapeTable$/, 'shapeCount'))}, &${variableNamed(g.name.replace(/shapeTable$/, 'shapeOld'))});`);
        else if (g.name.endsWith('keyCacheHit')) markGlobalRawLines.push('  porf_gc_clean_keys();');
        else if (g.name.endsWith('sharedOwn')) markGlobalRawLines.push(`  ${name} = 0;`);
        else if (g.name.endsWith('__Porffor_regex_cache')) markGlobalRawLines.push(`  porf_gc_mark_regex_cache((i32)${name});`);
        else if (g.name.startsWith('getptr_')) {
          flushRoots();
          markGlobalRootLines.push(`  if (${name} != 0) porf_gc_mark_js((f64)${name}, ${TYPES.object});`);
        }
        else markGlobalRawLines.push(`  porf_gc_mark_raw((i32)${name});`);
      }
    }
    flushRoots();
    out.push(`${st}void porf_gc_mark_global_roots(void) {\n${markGlobalRootLines.join('\n') || '  (void)0;'}\n}\n\n`);
    out.push(`${st}void porf_gc_mark_global_raw_roots(void) {\n${markGlobalRawLines.join('\n') || '  (void)0;'}\n}\n\n`);
    out.push(`${st}int porf_gc_mark_underlying_stores(void) {\n  int changed = 0;\n${markUnderlyingLines.join('\n')}\n  return changed;\n}\n\n`);
    out.push(`${st}void porf_gc_compact_underlying_stores(void) {\n${compactUnderlyingLines.join('\n') || '  (void)0;'}\n}\n\n`);
    out.push(usesCoro
      ? `${st}void porf_gc_mark_coro_roots(void) {\n  for (porf_coro_call* c = porf_coro_cur; c; c = c->parent) {\n    if (c->heap) porf_gc_mark_coro(c->heap);\n      else porf_coro_gc_scan(c);\n  }\n}\n\n${st}void porf_gc_mark_coro(u32 body) {\n  if (body != 0 && porf_gc_mark_body((i32)body)) porf_coro_gc_scan((porf_coro_call*)(MEM + body));\n}\n\n${st}void porf_gc_scan_coro(i32 body) {\n  porf_coro_gc_scan((porf_coro_call*)(MEM + body));\n}\n\n`
      : `${st}void porf_gc_mark_coro_roots(void) {}\n${st}void porf_gc_mark_coro(u32 body) { (void)body; }\n${st}void porf_gc_scan_coro(i32 body) { (void)body; }\n\n`);
    if (split) {
      collected = newParts();
      collected.chunks.push(out.join(''));
      for (const g of variables) if (out.some(x => x.includes(g.c))) collected.variables[variables.indexOf(g)] = true;
    } else link.push(out.join(''));
  }

  // per-function metadata tables, emitted before bodies so __Porffor_funcLut_* can read them.
  // porf_fnflags: bits 0-2 coroutine dispatch (masked off in porf_call_dynamic), bit 3 callable,
  // bit 4 constructor, funcLut.flags is flags >> 3: callable, constructor, bound (4), sloppy (8) and class (16)
  link.push(`${st}const u8 porf_fnflags[] = { ${linkFuncs.map(fnFlags).join(', ') || '0'} };\n`);
  if (usesSyncAsync) link.push(`${st}const u8 porf_fnneeds_coro[] = { ${linkFuncs.map(f => needsCoro(f) ? 1 : 0).join(', ') || '0'} };\n`);
  link.push(`${st}const u16 porf_fnlen[] = { ${linkFuncs.map(f => f.jsLength ?? 0).join(', ') || '0'} };\n`);
  // how many arguments a function can look at
  if (asksTakes) link.push(`${st}const u8 porf_fntakes[] = { ${linkFuncs.map(f => dynRegThunk(f) && !hasParam(f, '#argv') ? Math.min(f.params.filter(p => p.name[0] !== '#').length, 255) : 255).join(', ')} };\n`);
  // constructors that make their object themselves
  if (funcByName.has('__Porffor_funcLut_makes')) link.push(`${st}const u8 porf_fnmakes[] = { ${linkFuncs.map(f => f?.constr && (f.internal || f.bound) ? 1 : 0).join(', ')} };\n`);
  link.push(`${st}const u32 porf_fnname[] = { ${fnNameOff.join(', ') || '0'} };\n`);
  link.push(`const u32 porf_static_end = ${staticEnd}u;\nconst u32 porf_heap_base = (${staticEnd}u + PORF_HEAP_ALIGN - 1u) & ~(PORF_HEAP_ALIGN - 1u);\n`);
  link.push(`const u32 porf_num_strs = ${numStrs}u;\nconst u32 porf_char_strs = ${charStrs}u;\nconst u32 porf_stack_text = ${stackText}u;\n`);
  if (split) {
    for (const u of unitOrder) link.push(`const u32 porf_fnbase_${u} = ${fnBase[u]}u;\n`);
  }
  link.push('\n');

  const calls = newParts();
  if (split) {
    cur = calls;
    for (const f of linkFuncs) refer(cur, f);
  } else {
    write(kindStructs([ ...typed.kinds.keys() ]));
    write(rawHead);
    write(resolve([ ...typed.makers.values() ].join('')));
    for (const f of linkFuncs) write(guard(f) + attempt(f));
    streamEmit = write;
    renderFuncs();
  }

  {
    const thkOf = linkFuncs.map(thunkName);
    if (!splitThunks) emit(thunkBase() + linkFuncs.map((f, i) => ownThunk(f) ? thunkText(f, i) : '').join(''));
    // offsets from the table itself need no dynamic relocations in pie
    emit(`#if PORF_THK_REL
__asm__(".pushsection .rodata.porf_thk_rel,\\"a\\"\\n.p2align 2\\n.globl " PORF_ASYM(porf_thk_rel) "\\n.hidden " PORF_ASYM(porf_thk_rel) "\\n" PORF_ASYM(porf_thk_rel) ":\\n"
${runs(thkOf).map(([ x, n ]) => `  "${n > 1 ? `.rept ${n}\\n` : ''}.long " PORF_ASYM(${x}) " - " PORF_ASYM(porf_thk_rel) "\\n${n > 1 ? '.endr\\n' : ''}"`).join('\n')}
  ".popsection\\n");
#else
${splitThunks ? [ ...new Set(thkOf) ].map(x => `PORF_CC jsval ${x}(${dynThunkParams});\n`).join('') : ''}const porf_thk_t porf_thk_ptr[] = { ${thkOf.join(', ') || 'porf_thk_bad'} };
#endif
const u32 porf_thk_count = ${linkFuncs.length}u;
`);
    // proxies and throws
    for (let n = 0; n <= DYN_REGS; n++) emit(`${st}PORF_NOINLINE PORF_CC jsval porf_call_nonfn${n}(${dynCallParams(n)}) {
  ${proxyCall ? `if (porf_jv_type(fn) == ${TYPES.proxy}) {
    jsbits argv[${n || 1}] = { ${n ? dynRegs(n).map((_, j) => `porf_pack(a${j})`).join(', ') : '0'} };
    return porf_call_dynamic(fn, thisv, JV_UNDEFINED, ${n}, argv);
  }` : `(void)thisv;${dynRegs(n).map((_, j) => ` (void)a${j};`).join('')}`}${callsNothing}
  porf_throw_nonfn(fn);
  return JV_UNDEFINED;
}
`);
    emit(dynCallDefs() + dynNewDefs());
  }

  // fn values are records [fnIdx u32][env u32], funcs a thunk fully serves fall through to it
  // one case per signature, each func is called through porf_invoke_fn, slot 0 has no case
  const invokeShapes = new Map(), invokeSlot = [], invokeFn = [ '0' ], invokeShape = [ 0 ];
  for (let i = 0; i < linkFuncs.length; i++) {
    const f = linkFuncs[i];
    invokeSlot.push(0);
    if (needsCoro(f) || (!f.indirect && !isSyncAsync(f))) continue;
    if (dynRegThunk(f) && !hasParam(f, '#newtarget') && !hasParam(f, '#argv') && f.params.filter(p => p.name[0] !== '#').length <= DYN_REGS) continue;
    const call = dynInvokeCall(f, {
      env: 'env', thisv: 'thisv', callee: 'callee', newtv: 'newtv', argc: 'argc', argv: 'argv',
      arg: j => `porf_unpack(argc > ${j} ? argv[${j}] : JV_UNDEFINED_BITS)`
    }, `((PORF_CC ${written(f.retType)} (*)(${f.params.map(p => written(p.type)).join(', ') || 'void'}))fn)`);
    if (!invokeShapes.has(call)) invokeShapes.set(call, invokeShapes.size + 1);
    invokeSlot[i] = invokeFn.length;
    invokeFn.push(`(void*)${fnSym(f)}`);
    invokeShape.push(invokeShapes.get(call));
  }
  emit(`${st}const ${invokeFn.length > 65535 ? 'u32' : 'u16'} porf_invoke_slot[] = { ${invokeSlot.join(', ') || '0'} };\n`);
  emit(`${st}void* const porf_invoke_fn[] = { ${invokeFn.join(', ')} };\n`);
  emit(`${st}const u16 porf_invoke_shape[] = { ${invokeShape.join(', ')} };\n`);
  emit(`${st}jsval porf_invoke(u32 idx, jsval callee, u32 env, jsval thisv, jsval newtv, i32 argc, jsbits* argv) {\n`);
    emit('  (void)callee; (void)env; (void)thisv; (void)newtv; (void)argc; (void)argv;\n  PORF_STACK();\n');
    emit('  const u32 slot = porf_invoke_slot[idx];\n');
    emit('  void* const fn = porf_invoke_fn[slot];\n');
    emit('  switch (porf_invoke_shape[slot]) {\n');
    for (const [ call, shape ] of invokeShapes) emit(`    case ${shape}: ${call}\n`);
    emit('  }\n');
    emit(`  return porf_thk_of(idx)(${dynHead('porf_jv_ptr(callee)', '(u32)argc', 'thisv')}, ${dynRegs().map((_, j) => `argc > ${j} ? porf_unpack(argv[${j}]) : JV_UNDEFINED`).join(', ')});\n}\n`);

    if (usesCoro) {
      emit(`${st}jsval porf_coro_dispatch(porf_coro_call* call) {\n  switch (call->idx) {\n`);
      for (let i = 0; i < linkFuncs.length; i++) {
        const f = linkFuncs[i];
        if (needsCoro(f)) emit(`    case ${i}: ${returnBoxed(f, `${fnSym(f)}(call)`)}\n`);
      }
      emit('  }\n  porf_unreachable("uncompiled coroutine");\n  return JV_UNDEFINED;\n}\n');
      emit(`${st}u32 porf_coro_frame_bytes(u32 idx) {\n  switch (idx) {\n`);
      for (let i = 0; i < linkFuncs.length; i++) {
        const f = linkFuncs[i];
        if (needsCoro(f)) emit(`    case ${i}: return ${f.coroFrame};\n`);
      }
      emit('  }\n  return 0;\n}\n');
    }

    if (runtimeSyms.promises) emit(promiseCalls());

    if (usesSyncAsync) {
      emit(`
${st}jsval porf_async_call_sync(u32 idx, const u8* direct, jsval callee, u32 env, jsval thisv, jsval newtv, i32 argc, jsbits* argv) {
  const i32 try_idx = porf_try_depth++;
  if (porf_try_save(porf_try_ensure()[try_idx]) == 0) {
    const jsval result = porf_invoke(idx, callee, env, thisv, newtv, argc, argv);
    porf_try_depth = try_idx;
    return direct != 0 && (${simpleValue('result')}) ? result : porf_promise_of(result);
  }

  porf_try_depth = try_idx;
  return porf_promise_of_error(porf_exception);
}
`);
    }

    if (usesCoro) {
      emit(`
static porf_coro_call* porf_coro_unbox(jsval gen) {
  const i32 type = porf_jv_type(gen);
  if (type != ${TYPES.__porffor_generator} && type != ${TYPES.__porffor_asyncgenerator}) {
    porf_throw_text(${TYPES.typeerror}, "Generator method called on incompatible receiver");
  }
  return (porf_coro_call*)(MEM + porf_jv_ptr(gen));
}

// TS-facing coroutine mechanism (generator.ts + for-of build the iterator protocol and
// the { value, done } result on top of these). mode: 0 = next, 1 = throw the value at the
// suspend point, 2 = return (force completion with the value). returns 1 once done.
${st}i32 __Porffor_coroutine_resume(jsval gen, jsval value, i32 mode) {
  porf_coro_call* call = porf_coro_unbox(gen);
  if (mode == 2 && call->state == 2) {
    call->result = value;
    porf_coro_touch(call);
    value = PORF_CORO_RETURN;
    mode = 1;
  }
  if (call->state == 1) porf_throw_text(${TYPES.typeerror}, "Generator is already running");
  if (mode != 0 ? call->state != 2 : call->state == 3) {
    porf_coro_finish(call);
    call->result = mode == 2 ? value : JV_UNDEFINED;
    porf_coro_touch(call);
    if (mode == 1) porf_throw(value);
    return 1;
  }

  // an exception escaping the body finishes it, re-raise to the caller
  const i32 try_idx = porf_try_depth++;
  if (porf_try_save(porf_try_ensure()[try_idx]) == 0) {
    const i32 done = porf_coro_call_step(call, value, mode == 1);
    porf_try_depth = try_idx;
    return done;
  }

  porf_try_depth = try_idx;
  porf_coro_abort(call);
  if (porf_jv_eq(porf_exception, PORF_CORO_RETURN)) return 1;
  porf_throw(porf_exception);
}

// the value the coroutine just produced: its final return value once done, otherwise the
// most recently yielded value
${st}jsval __Porffor_coroutine_value(jsval gen) {
  porf_coro_call* call = porf_coro_unbox(gen);
  return call->state == 3 ? call->result : call->channel;
}

${st}i32 __Porffor_coroutine_raw(jsval gen) {
  return porf_coro_unbox(gen)->raw;
}

${st}i32 __Porffor_coroutine_awaiting(jsval gen) {
  return porf_coro_unbox(gen)->awaiting;
}

${st}void __Porffor_coroutine_setRaw(i32 raw) {
  porf_coro_cur->raw = raw;
}

${st}jsval __Porffor_coroutine_callee(jsval gen) {
  return porf_coro_unbox(gen)->callee;
}

${st}jsval porf_coro_start(u8 flags, u32 idx, const u8* direct, jsval callee, u32 env, jsval thisv, jsval newtv, i32 argc, jsbits* argv) {
  PORF_STACK();
  const u32 frame = porf_coro_frame_bytes(idx);
  const u8 kind = flags & 7u;

  if (kind == ${GENERATOR} || kind == ${ASYNC_GENERATOR}) {
    const u32 type = kind == ${GENERATOR} ? ${TYPES.__porffor_generator}u : ${TYPES.__porffor_asyncgenerator}u;
    porf_coro_call* call = porf_coro_alloc(type, frame, argc);
    porf_coro_init(call, call->heap, frame, idx, callee, env, thisv, newtv, argc, argv);
    if (flags & ${FN_CORO_INIT}u) {
      const i32 try_idx = porf_try_depth++;
      if (porf_try_save(porf_try_ensure()[try_idx]) == 0) {
        (void)porf_coro_call_step(call, JV_UNDEFINED, 0);
        porf_try_depth = try_idx;
      } else {
        porf_try_depth = try_idx;
        porf_coro_abort(call);
        porf_throw(porf_exception);
      }
    }
    return porf_box((f64)call->heap, type);
  }

${promiseResolveFunc ? `  // record on the C stack until it first suspends
  const u32 bytes = PORF_CORO_BYTES(frame, argc);
  porf_coro_call* call = bytes <= 1024u ? (porf_coro_call*)__builtin_alloca(bytes) : porf_coro_alloc(PORF_GC_KIND_CORO, frame, argc);
  porf_coro_init(call, bytes <= 1024u ? 0 : call->heap, frame, idx, callee, env, thisv, newtv, argc, argv);
  call->job = (porf_promise){ .result = JV_UNDEFINED_BITS, .context = JV_UNDEFINED_BITS, .job = PORF_JOB_CORO };
  const i32 try_idx = porf_try_depth++;
  if (porf_try_save(porf_try_ensure()[try_idx]) == 0) {
${movesContext ? '' : `    PORF_SP(sp);
    if (direct != 0 && sp > porf_direct_low) porf_direct = direct;
`}\
    const i32 done = porf_coro_call_step(call, JV_UNDEFINED, 0);
    porf_try_depth = try_idx;
    if (done) return direct != 0 && (${simpleValue('call->result')}) ? call->result : porf_promise_of(call->result);

    const u32 out = porf_promise_new(JV_UNDEFINED_BITS, 0);
    call = porf_coro_promote(call);
    call->job.waiting = out;
    porf_coro_await(call);
    return porf_box((f64)out, ${TYPES.promise});
  }

  porf_try_depth = try_idx;
  porf_coro_abort(call);
  return porf_promise_of_error(porf_exception);
` : '  porf_unreachable("async without promises");\n'}\
}

`);
    }
    emit(`${st}jsval porf_call_dynamic(jsval fn, jsval thisv, jsval newtv, i32 argc, jsbits* argv) {
  if (porf_jv_type(fn) != ${TYPES.function}) {
    ${proxyCall ? `// __Porffor_proxy_call(proxy, this, newTarget, ...args)
    if (porf_jv_type(fn) == ${TYPES.proxy}) {
      jsbits nargv[argc + 3];
      nargv[0] = porf_pack(fn); nargv[1] = porf_pack(thisv); nargv[2] = porf_pack(newtv);
      if (argc > 0) memcpy(nargv + 3, argv, (size_t)argc * sizeof(jsbits));
      return porf_invoke(${linkIdx[proxyCall.index]}u, JV_UNDEFINED, 0, JV_UNDEFINED, JV_UNDEFINED, argc + 3, nargv);
    }` : ''}${callsNothing.replace('if (', 'if (porf_jv_eq(newtv, JV_UNDEFINED) && ')}
    porf_throw_nonfn(fn);
  }
  const u32 rec = porf_jv_ptr(fn);
  const u32 idx = *(u32*)(MEM + rec);
  const u32 env = *(u32*)(MEM + rec + 4);
  if (idx >= ${linkFuncs.length}u) porf_unreachable("bad function index");
  const u8 flags = porf_fnflags[idx] & (7u | ${FN_CORO_INIT}u);
  const u8 kind = flags & 7u;
  if (!porf_jv_eq(newtv, JV_UNDEFINED) && kind != 0) porf_throw_text(${TYPES.typeerror}, "value is not a constructor");
  ${usesCoro || usesSyncAsync ? `if (kind != 0) {
    ${usesSyncAsync ? `if (kind == ${ASYNC}u && !porf_fnneeds_coro[idx]) return porf_async_call_sync(idx, 0, fn, env, thisv, newtv, argc, argv);` : ''}
    ${usesCoro ? 'return porf_coro_start(flags, idx, 0, fn, env, thisv, newtv, argc, argv);' : 'porf_unreachable("bad coroutine dispatch");'}
  }` : ''}
  return porf_invoke(idx, fn, env, thisv, newtv, argc, argv);
}
// spread calls use array iteration semantics: holes become present undefined values.
// what is called can change the array and then look at its arguments, so they are copied
static inline void porf_args_from(jsbits* to, u32 a, i32 argc) {
  for (i32 i = 0; i < argc; i++) to[i] = porf_pack(porf_arr_get(a, (u32)i));
}
static PORF_NOINLINE jsval porf_call_dynamic_many(jsval fn, jsval thisv, jsval newtv, u32 a, i32 argc) {
  volatile u32 keep = porf_arr_room(argc, argc);
  jsbits* const argv = (jsbits*)(MEM + keep + 16);
  for (i32 i = 0; i < argc; i++) porf_arr_set(keep, (u32)i, porf_arr_get(a, (u32)i));
  const jsval out = porf_call_dynamic(fn, thisv, newtv, argc, argv);
  (void)keep;
  return out;
}
static PORF_NOINLINE jsval porf_call_dynamic_some(jsval fn, jsval thisv, jsval newtv, u32 a, i32 argc) {
  jsbits argv[argc > 0 ? argc : 1];
  porf_args_from(argv, a, argc);
  return porf_call_dynamic(fn, thisv, newtv, argc, argv);
}
${st}jsval porf_call_dynamic_arr(jsval fn, jsval thisv, jsval newtv, jsval arr) {
  const u32 a = porf_jv_ptr(arr);
  const i32 argc = PORF_ARR_LEN(a);
${fewArgs('argc', j => `porf_arr_get(a, ${j}u)`, 'porf_jv_eq(newtv, JV_UNDEFINED) && ')}\
  return argc > 32 ? porf_call_dynamic_many(fn, thisv, newtv, a, argc) : porf_call_dynamic_some(fn, thisv, newtv, a, argc);
}
// nothing changes argv during the call
${st}jsval porf_call_args(jsval fn, jsval thisv, i32 argc, const jsbits* argv) {
${fewArgs('argc', j => `porf_unpack(argv[${j}])`)}\
  return porf_call_dynamic(fn, thisv, JV_UNDEFINED, argc, (jsbits*)argv);
}
// the same with k others before them
static inline void porf_args_join(jsbits* to, i32 k, const jsbits* lead, i32 n, const jsbits* more) {
  for (i32 i = 0; i < k; i++) to[i] = lead[i];
  for (i32 i = 0; i < n; i++) to[k + i] = more[i];
}
static PORF_NOINLINE jsval porf_call_lead_many(jsval fn, jsval thisv, jsval newtv, i32 k, const jsbits* lead, i32 n, const jsbits* more) {
  volatile u32 keep = porf_arr_room(k + n, k + n);
  jsbits* const argv = (jsbits*)(MEM + keep + 16);
  porf_args_join(argv, k, lead, n, more);
  const jsval out = porf_call_dynamic(fn, thisv, newtv, k + n, argv);
  (void)keep;
  return out;
}
static PORF_NOINLINE jsval porf_call_lead_some(jsval fn, jsval thisv, jsval newtv, i32 k, const jsbits* lead, i32 n, const jsbits* more) {
  jsbits argv[k + n > 0 ? k + n : 1];
  porf_args_join(argv, k, lead, n, more);
  return porf_call_dynamic(fn, thisv, newtv, k + n, argv);
}
${st}jsval porf_call_lead(jsval fn, jsval thisv, jsval newtv, i32 k, const jsbits* lead, i32 n, const jsbits* more) {
  const i32 argc = k + n;
${fewArgs('argc', j => `porf_unpack(*(k > ${j} ? lead + ${j} : more + (${j} - k)))`, 'porf_jv_eq(newtv, JV_UNDEFINED) && ')}\
  return argc > 32 ? porf_call_lead_many(fn, thisv, newtv, k, lead, n, more) : porf_call_lead_some(fn, thisv, newtv, k, lead, n, more);
}\n`);

  if (split) cur = partsOf('main');
  if (entry) {
    // units read the arena base as a constant: nothing using it shares a function with its init
    refer(cur, entry);
    emit(`PORF_NOINLINE static void porf_start(void) {\n  porf_data_init();\n  ${fnSym(entry)}();\n}\n` +
      `int main(int argc, char** argv) {\n  porf_init(argc, argv);\n  ${gcEnabled ? 'volatile int porf_stack_anchor = 0;\n  porf_c_stack_top = (void*)&porf_stack_anchor;\n  porf_scrub(65536); // the loader was here\n  ' : ''}porf_stack_find();\n  porf_start();\n  return 0;\n}\n`);
  }

  if (!split) return text.join('');
  renderUnit('main');
  const parts = [ { name: 'porf_calls.c', c: unitText('calls', calls), defines: CALLS } ];
  if (collected) parts.push({ name: 'porf_roots.c', c: unitText('roots', collected), defines: [ 'porf_gc_mark_global_roots' ] });
  if (!streaming) files.unshift(...headFiles(preludeOf(), linkProtosOf(), files, parts));
    else parts.forEach(addFile);
  return { files };
};

// names a header declares
const declaredNames = text => {
  const names = new Set();
  const add = n => { if (n && !/^(?:void|int|char|short|long|float|double|unsigned|signed|const|static|inline|extern|struct|union|enum|typedef|return|if|else|sizeof|u8|u16|u32|u64|i32|i64|f32|f64|jsval|jsbits|size_t)$/.test(n)) names.add(n); };
  for (const m of text.matchAll(/^\s*#\s*define\s+([A-Za-z_]\w*)/gm)) add(m[1]);
  for (const m of text.matchAll(/\b(?:struct|union|enum)\s+([A-Za-z_]\w*)/g)) add(m[1]);
  for (const m of text.matchAll(/\benum\s*\w*\s*\{([^}]*)\}/g)) for (const item of m[1].split(',')) add(item.trim().match(/^[A-Za-z_]\w*/)?.[0]);
  // top-level items, without preprocessor lines and comments
  const src = text.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ').replace(/^\s*#[^\n]*(?:\\\n[^\n]*)*/gm, ' ');
  let depth = 0, start = 0;
  const items = [];
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '"' || c === "'") { for (i++; i < src.length && src[i] !== c; i++) if (src[i] === '\\') i++; continue; }
    if (c === '{' || c === '(' || c === '[') depth++;
    else if (c === '}' || c === ')' || c === ']') {
      depth--;
      // a function body ends an item, others run to their ;
      if (c === '}' && depth === 0) {
        const item = src.slice(start, i + 1), brace = item.indexOf('{');
        if (brace !== -1 && item.slice(0, brace).includes('(') && !item.slice(0, brace).includes('=')) { items.push(item); start = i + 1; }
      }
    } else if (c === ';' && depth === 0) { items.push(src.slice(start, i + 1)); start = i + 1; }
  }
  for (let it of items) {
    it = it.trim();
    if (!it) continue;
    if (it.startsWith('typedef')) {
      const fp = it.match(/\(\s*\*\s*([A-Za-z_]\w*)\s*\)/);
      if (fp) add(fp[1]);
      else add(it.replace(/\{[\s\S]*\}/, ' ').match(/([A-Za-z_]\w*)\s*(?:\[[^\]]*\])*\s*;\s*$/)?.[1]);
      continue;
    }
    const head = it.replace(/\{[\s\S]*$/, '').replace(/=[\s\S]*$/, '');
    const fp = head.match(/^[\w\s*]+\(\s*\*\s*([A-Za-z_]\w*)\s*\)\s*\(/);
    if (fp) { add(fp[1]); continue; }
    const fn = head.match(/([A-Za-z_]\w*)\s*\(/);
    if (fn) { add(fn[1]); continue; }
    for (const part of head.replace(/;\s*$/, '').split(',')) add(part.match(/([A-Za-z_]\w*)\s*(?:\[[^\]]*\])*\s*$/)?.[1]);
  }
  return [ ...names ];
};

// into header and implementation, by the @file comments
const splitRuntime = text => {
  const items = [], own = new Set();
  const n = text.length;
  let i = 0, file = '';
  const push = (h, c, name = null) => items.push({ h, c, name, file });
  while (i < n) {
    while (i < n && (text[i] === ' ' || text[i] === '\t' || text[i] === '\n')) i++;
    if (i >= n) break;
    const start = i;

    if (text[i] === '#') {
      let end = text.indexOf('\n', i);
      if (end === -1) end = n;
      while (text[end - 1] === '\\') end = text.indexOf('\n', end + 1);
      const line = text.slice(start, end);
      push(line, line, /^#\s*define\s+(\w+)/.exec(line)?.[1]);
      i = end;
      continue;
    }
    if (text.startsWith('//', i)) {
      const end = text.indexOf('\n', i), at = /^\/\/ @file ?(\w*)$/.exec(text.slice(start, end));
      if (at) file = at[1];
        else push(text.slice(start, end), null);
      i = end;
      continue;
    }

    let depth = 0, braceAt = -1, eqAt = -1, parenAt = -1;
    for (; i < n; i++) {
      const c = text[i];
      if (c === '"' || c === "'") {
        for (i++; text[i] !== c; i++) if (text[i] === '\\') i++;
        continue;
      }
      if (c === '/' && text[i + 1] === '/') { i = text.indexOf('\n', i); continue; }
      if (c === '/' && text[i + 1] === '*') { i = text.indexOf('*/', i) + 1; continue; }
      if (depth === 0 && c === '\n' && text[i + 1] === '#') break;
      if (depth === 0 && braceAt === -1) {
        if (c === '=' && eqAt === -1 && text[i + 1] !== '=') eqAt = i;
        if (c === '(' && eqAt === -1 && parenAt === -1) parenAt = i;
      }
      if (c === '{') { if (braceAt === -1) braceAt = i; depth++; }
      else if (c === '}') {
        depth--;
        // a type or initializer runs on to its `;`, a function body ends here
        if (depth === 0 && eqAt === -1 && !/^(?:(?:static|const)\s+)*(?:typedef|struct|union|enum)\b/.test(text.slice(start, braceAt))) { i++; break; }
      }
      else if (c === ';' && depth === 0) { i++; break; }
    }
    const chunk = text.slice(start, i);
    const spec = chunk.slice(0, Math.min(...[ parenAt, eqAt, braceAt, i ].filter(x => x !== -1)) - start);
    const isType = /^(?:typedef|struct|union|enum)\b/.test(chunk);
    const isFunc = !isType && parenAt !== -1 && braceAt !== -1 && eqAt === -1;
    const isProto = !isType && parenAt !== -1 && braceAt === -1 && eqAt === -1 && !/\(\*\w+\)/.test(chunk);
    const unstatic = str => str.replace(/\bstatic\s+/, '');

    const head = chunk.slice(0, braceAt === -1 ? chunk.length : braceAt - start).replace(/__attribute__\s*\(\((?:[^()]|\([^()]*\))*\)\)/g, '');
    // macros make up names
    const name = isType || /^(?:extern\b|[A-Z_0-9]+\()/.test(chunk) ? null : (isFunc || isProto ? /(\w+)\s*\(/.exec(head) : /(\w+)\s*(?:\[[^\]]*\]\s*)*$/.exec(chunk.slice(0, (eqAt === -1 ? i - 1 : eqAt) - start)))?.[1] ?? null;
    // const tables without a size stay per unit, sizeof needs their initializer
    if (isType || /^extern\b/.test(chunk) || (!isFunc && /^static\s+const\b/.test(chunk) && /\[\]\s*$/.test(chunk.slice(0, eqAt - start)))) push(chunk, null, name);
    else if (isFunc && /\b(?:always_inline|PORF_ALWAYS_INLINE)\b/.test(chunk.slice(0, braceAt - start))) { push('static ' + unstatic(chunk), null, name); own.add(name); }
    else if (isFunc && /\binline\b/.test(spec)) {
      // c99 inline: one shared copy instead of one per unit
      push(unstatic(chunk), 'extern ' + unstatic(chunk.slice(0, braceAt - start)).trim() + ';', name);
    } else if (isFunc) push(unstatic(chunk.slice(0, braceAt - start)).trim() + ';', unstatic(chunk), name);
    else if (isProto) push(unstatic(chunk), null, name);
    else push('PORF_HIDDEN extern ' + unstatic(eqAt === -1 ? chunk.slice(0, -1) : chunk.slice(0, eqAt - start)).trim() + ';', unstatic(chunk), name);
  }
  for (const x of items) if (own.has(x.name) && !/^(static |#)/.test(x.h)) x.h = 'static ' + x.h;
  const join = list => list.map(x => x.c).filter(x => x !== null).join('\n\n') + '\n';
  return {
    items,
    get header() { return items.map(x => x.h).join('\n') + '\n'; },
    get impl() { return join(items); },
    files() {
      const out = new Map();
      for (const x of items) { if (!out.has(x.file)) out.set(x.file, []); out.get(x.file).push(x); }
      return [ ...out ].map(([ name, list ]) => [ name, join(list) ]);
    },
    keep(texts, parts) {
      const named = new Map(), used = new Set(), work = [], needed = new Set();
      for (const x of parts) for (const name of x.defines) named.set(name, [ x ]);
      for (const x of items) if (x.name !== null) { if (!named.has(x.name)) named.set(x.name, []); named.get(x.name).push(x); }
      const read = text => { for (const [ w ] of text.matchAll(/[A-Za-z_]\w*/g)) if (named.has(w) && !used.has(w)) { used.add(w); work.push(w); } };
      for (const x of texts) read(x);
      const own = x => { for (const text of [ x.h, x.c ]) if (text !== null) read(text.replace(/\/\/[^\n]*/g, '')); };
      for (const x of items) if (x.name === null || /\bconstructor\b/.test(x.c)) own(x);
      while (work.length) {
        for (const x of named.get(work.pop())) if (!x.defines) own(x); else if (!needed.has(x)) { needed.add(x); read(x.c); }
      }
      const kept = items.filter(x => x.name === null || x.h[0] === '#' || used.has(x.name));
      items.length = 0;
      for (const x of kept) items.push(x);
      return parts.filter(x => needed.has(x));
    }
  };
};

const ARENA_MAP = `static __attribute__((noinline, minsize)) void porf_arena_map(void) {
  void* got = mmap(PORF_ARENA_HINT, PORF_ARENA_RESERVE, PORF_MMAP_RESERVE_PROT,
    MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
  if (got == MAP_FAILED) {
    fprintf(stderr, "porffor: failed to reserve arena\\n");
    exit(1);
  }
  PORF_SET_MEM((u8*)got);
#ifdef MADV_NOHUGEPAGE
  // transparent huge pages would make every touched 4K of the arena (and the gc's tables) resident 2M
  (void)madvise(got, PORF_ARENA_RESERVE, MADV_NOHUGEPAGE);
#endif
}
`;

const PORF_BUMP_ALLOC = () => {
  const st = 'static ';
  const sti = 'static inline ';
  return `// fixed-address reserve; commit-on-demand; NEVER moves. 32-bit offsets.
static u32 porf_heap_cur = 0;
static u32 porf_heap_committed = 0;
// only says which texts can grow
static u8* porf_gc_kinds = NULL;
#define PORF_GC_KIND_LEAF 254u
#define PORF_GC_KIND_GROWS 196u

static void porf_commit(u32 end) {
  if (end <= porf_heap_committed) return;
  u32 want = (end + 4096u + (1u << 20)) & ~((1u << 20) - 1);
  if (end > PORF_HEAP_LIMIT || !PORF_CAN_DECOMMIT || mprotect(MEM, want, PROT_READ | PROT_WRITE) != 0) {
    fprintf(stderr, "porffor: out of memory (commit %u)\\n", want);
    exit(1);
  }
  // strings are scanned 16 bytes at a time
  want -= 4096u;
  porf_heap_committed = want < PORF_HEAP_LIMIT ? want : PORF_HEAP_LIMIT;
}

${ARENA_MAP}static __attribute__((noinline, minsize)) void porf_arena_init(void) {
  porf_heap_cur = porf_heap_base + 8;
  porf_heap_committed = PORF_CAN_DECOMMIT ? 0u : (u32)PORF_ARENA_RESERVE;
  porf_commit(porf_heap_base + 65536u);
  porf_gc_kinds = (u8*)mmap(NULL, PORF_ARENA_RESERVE >> 4, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS | MAP_NORESERVE, -1, 0);
  if (porf_gc_kinds == MAP_FAILED) {
    fprintf(stderr, "porffor: failed to reserve arena\\n");
    exit(1);
  }
}

${st}u32 porf_alloc_slow(u32 bytes);
${sti}u32 porf_alloc(u32 bytes, u32 typeId) {
  const u32 size = (bytes + 15u) & ~15u;
  const u32 p = porf_heap_cur;
  const u32 next = p + size;
  (void)typeId;
  if (next <= porf_heap_committed) {
    porf_heap_cur = next;
    return p;
  }
  return porf_alloc_slow(size);
}
${st}u32 porf_alloc_slow(u32 size) {
  porf_commit(porf_heap_cur + size);
  const u32 p = porf_heap_cur;
  porf_heap_cur = p + size;
  return p;
}

// all of it is zeroed
static inline u32 porf_alloc_after(u32 bytes, u32 n) { (void)n; return porf_alloc(bytes, 0u); }

${st}void porf_gc_barrier_impl(u32 p, i32 type) { (void)p; (void)type; }
${sti}void porf_gc_barrier_slot(u32 owner, u32 block, u32 slot) { (void)owner; (void)block; (void)slot; }
${sti}void porf_gc_entries_moved(u32 from, u32 to) { (void)from; (void)to; }
${sti}void porf_gc_values_moved(u32 owner, u32 from) { (void)owner; (void)from; }
${sti}void porf_gc_free_large(u32 body) { (void)body; }
${sti}void porf_gc_free_last(u32 body, u32 bytes) { (void)body; (void)bytes; }
${sti}int porf_gc_type_can_reference(i32 type) { (void)type; return 0; }
${st}i64 porf_gc_idle_due(void) { return -1; }
${st}void porf_gc_usage(f64* used, f64* total) { *used = *total = porf_heap_cur - porf_heap_base; }
${st}void porf_gc_idle(void) {}
static inline u32 porf_gc_barrier_ptr_u32(u32 p) { return p; }
static inline u32 porf_gc_barrier_ptr_i32(i32 p) { return (u32)p; }
static inline u32 porf_gc_barrier_ptr_jsval(jsval v) { return porf_jv_ptr(v); }
#define porf_gc_barrier(p, type) porf_gc_barrier_impl(_Generic((p), jsval: porf_gc_barrier_ptr_jsval, i32: porf_gc_barrier_ptr_i32, default: porf_gc_barrier_ptr_u32)(p), (type))
#define porf_gc_card_inline(p) ((void)(p))
#define porf_gc_card_fast(p) ((void)(p))
${sti}u32 porf_gc_alloc_size(u32 p, u32 req) { (void)p; return req; }
static void* porf_c_stack_top = NULL;
${st}i32 porf_gc_native_root_add(f64 value, i32 type) { (void)value; (void)type; return -1; }
${st}void porf_gc_native_root_remove(i32 slot) { (void)slot; }
${st}void porf_weak_keep(u32 ref) { (void)ref; }
${st}void porf_weak_job_end(void) {}
${st}u32 porf_finalization_take(void) { return 0; }
${st}void porf_gc_collect(int minor) { (void)minor; }
static int porf_gc_held = 0;
// the record of the last finished for of over a set or map, for the next one
${st}u32 porf_iter_spare = 0;
// what is kept without being a root is as old as this
static u32 porf_gc_count = 1;

`;
};

const PORF_GC_ALLOC = (shifts, frames, promises, parses, tables) => {
  const st = 'static ';
  const sti = 'static inline ';

  // size is implicit from the page so objects need no headers
  const classes = [];
  for (let s = 16; s <= 256; s += 16) classes.push(s);
  for (let s = 288; s <= 512; s += 32) classes.push(s);
  for (let s = 576; s <= 1024; s += 64) classes.push(s);
  for (let s = 1152; s <= 2048; s += 128) classes.push(s);
  for (let s = 2304; s <= 4096; s += 256) classes.push(s);
  for (let s = 4608; s <= 8192; s += 512) classes.push(s);
  const lut = [];
  let ci = 0;
  for (let g = 0; g <= 1024; g++) {
    while (classes[ci] < g * 8) ci++;
    lut.push(ci);
  }
  // use multi-page chunks when they reduce tail waste
  const chunkPages = classes.map(c => {
    let best = 1, bw = (8192 - Math.floor(8192 / c) * c) / 8192;
    for (let n = 2; n <= 6; n++) {
      const waste = (n * 8192 - Math.floor(n * 8192 / c) * c) / (n * 8192);
      if (waste < bw - 0.005) { bw = waste; best = n; }
    }
    return best;
  });
  const wordMasks = [], wordMaskAt = [];
  for (let i = 0; i < classes.length; i++) {
    const stride = classes[i] / 16;
    wordMaskAt.push(wordMasks.length);
    if (stride > 64) continue;
    const words = chunkPages[i] * 8;
    for (let w = 0; w < words; w++) {
      let mask = 0n;
      const base = w * 64;
      for (let b = 0; b < 64; b++) if ((base + b) % stride === 0) mask |= 1n << BigInt(b);
      wordMasks.push(`0x${mask.toString(16)}ull`);
    }
  }

  return `static u32 porf_heap_top = 0;
// where it starts: behind the numbers programs count with, and before what texts and doubles look like by halves.
// what looks like an address on the stack counts as one, and a stray one keeps all that was ever linked behind it
#define PORF_HEAP_LOW 0x21000000u
static u32 porf_heap_low = 0;
static u64 porf_heap_committed = 0;

#define PORF_GC_SPAGE 8192u
#define PORF_GC_SPAGE_MASK 8191u
#define PORF_GC_SPAGE_SHIFT 13
#define PORF_GC_NPAGES (1u << 19)
#define PORF_GC_NCLASSES ${classes.length}
#define PORF_GC_MAX_SMALL 8192u
// from 1MB, doubles while collections come fast and halves once they slow (porf_gc_cycle)
static u32 porf_gc_nursery_bytes = 1048576u;

static const u16 porf_gc_cls_size[PORF_GC_NCLASSES] = { ${classes.join(', ')} };
static const u8 porf_gc_cls_pages[PORF_GC_NCLASSES] = { ${chunkPages.join(', ')} };
static const u16 porf_gc_cls_slots[PORF_GC_NCLASSES] = { ${classes.map((c, i) => Math.floor(chunkPages[i] * 8192 / c)).join(', ')} };
static const u16 porf_gc_cls_end_gran[PORF_GC_NCLASSES] = { ${classes.map((c, i) => Math.floor(chunkPages[i] * 8192 / c) * (c >> 4)).join(', ')} };
static const u8 porf_gc_cls_lut[1025] = { ${lut.join(',')} };
// slot start bits of each 64-granule word in a chunk, per class with stride <= 64
static const u64 porf_gc_word_masks[] = { ${wordMasks.join(', ')} };
static const u16 porf_gc_word_mask_at[PORF_GC_NCLASSES] = { ${wordMaskAt.join(', ')} };

// kind bytes: 0 conservative, 1..195 type IDs, 196..227 texts that grow, 245+ internal
#define PORF_GC_KIND_WEAK 246u
#define PORF_GC_KIND_CORO 247u
#define PORF_GC_KIND_OBJECT_VALUES 245u
${frames ? '#define PORF_GC_KIND_FRAME 248u\n' : ''}#define PORF_GC_KIND_OBJECT_ENTRIES 249u
#define PORF_GC_KIND_ARRAY_ENTRIES 250u
#define PORF_GC_KIND_FUNCTION 251u
#define PORF_GC_KIND_UNDERLYING_STORE 252u
#define PORF_GC_KIND_REGEX_CACHE 253u
#define PORF_GC_KIND_LEAF 254u
#define PORF_GC_KIND_GROWS 196u

#define PORF_GC_PK_SMALL 1u
#define PORF_GC_PK_SPAN 2u
#define PORF_GC_PK_TAIL 3u

#define PORF_GC_PF_TOUCHED 1u
#define PORF_GC_PF_PARTIAL 4u
#define PORF_GC_PF_TAIL 8u
#define PORF_GC_PF_SCATTERED 16u

struct porf_gc_page {
  u16 cls;
  u8 flags;
  u8 cidx;
  u16 cursor;
  u32 aux; // span page count, tail head index or next partial chunk plus 1
  u32 before; // the partial chunk before it plus 1
};

static u8* porf_gc_kinds = NULL;
// interleave metadata planes so each granule shares a cache line
static u64* porf_gc_meta = NULL;
#define PORF_GC_B_ALLOC 0u
#define PORF_GC_B_MARK 1u
#define PORF_GC_B_YOUNG 2u
#define porf_gc_widx(g) ((((size_t)(g) >> 9) << 5) | ((size_t)(((g) >> 6) & 7u) << 2))
static u8* porf_gc_cards = NULL;
static u8* porf_gc_page_kind = NULL;
static struct porf_gc_page* porf_gc_pages = NULL;
static u64 porf_gc_free_pages[PORF_GC_NPAGES / 64];
static u32 porf_gc_free_page_cursor = 0;
static u32 porf_gc_free_page_count = 0;
// no as many free ones lie side by side
static u32 porf_gc_no_run = ~0u;

#define porf_gc_gran(p) ((u32)(p) >> 4)
#define porf_gc_bit(plane, g) ((porf_gc_meta[porf_gc_widx(g) + (plane)] >> ((g) & 63u)) & 1ull)
#define porf_gc_bit_set(plane, g) (porf_gc_meta[porf_gc_widx(g) + (plane)] |= 1ull << ((g) & 63u))
#define porf_gc_bit_clear(plane, g) (porf_gc_meta[porf_gc_widx(g) + (plane)] &= ~(1ull << ((g) & 63u)))

// cur and end apart: loaded as a pair they would have to wait for the store to cur before
struct porf_gc_window { u32 cur, lo, end; };
static struct porf_gc_window porf_gc_active[PORF_GC_NCLASSES];
// chunks with free slots, second those where they are scattered
static u32 porf_gc_partial[2][PORF_GC_NCLASSES];

static u64 porf_gc_last_live_bytes = 0;
static u64 porf_gc_live_bytes = 0;
static i64 porf_gc_window_bytes = 0;
static i64 porf_gc_span_bytes = 0;
static i64 porf_gc_promoted_since_full = 0;
static u64 porf_gc_young_survived = 0;
static int porf_gc_minor_mode = 0;
static int porf_gc_scan_young_seen = 0;

struct porf_gc_list {
  u32* items;
  i32 len, cap;
};
// dead registries can still have callbacks to run
static struct porf_gc_list porf_gc_touched = {0}, porf_gc_weakmaps = {0}, porf_gc_weakrefs = {0}, porf_gc_registries = {0}, porf_gc_dead_registries = {0};
${tables ? 'static struct porf_gc_list porf_gc_replaced = {0};\n' : ''}static void porf_gc_push(struct porf_gc_list* list, u32 item) {
  if (list->len == list->cap) {
    list->cap = list->cap == 0 ? 64 : list->cap * 2;
    list->items = realloc(list->items, (size_t)list->cap * sizeof(u32));
    if (!list->items) abort();
  }
  list->items[list->len++] = item;
}

struct porf_gc_mark_item { u32 body; i32 type; };
static struct porf_gc_mark_item* porf_gc_mark_queue = NULL;
static i32 porf_gc_mark_queue_len = 0;
static i32 porf_gc_mark_queue_cap = 0;


static u64* porf_gc_static_marks = NULL;
static i32 porf_gc_static_marks_len = 0;
static i32 porf_gc_static_marks_cap = 0;

${st}void porf_gc_collect(int minor);
static void porf_gc_mark_js(f64 value, i32 type);
static void porf_gc_mark_js_now(f64 value, i32 type);
static void porf_gc_mark_raw(i32 body);
static int porf_gc_mark_underlying_store(i32 body);
static int porf_gc_compact_underlying_store(i32 body);
static u32 porf_gc_underlying_old = 0;
static int porf_gc_promote = 1;
static void porf_gc_mark_regex_cache(i32 cache);
static void porf_gc_mark_coro(u32 body);
static void porf_gc_scan_coro(i32 body);
static void porf_gc_cons_scan_range(const u64* lo, const u64* hi);
static void porf_gc_mark_global_roots(void);
static void porf_gc_mark_global_raw_roots(void);
static int porf_gc_mark_underlying_stores(void);
static void porf_gc_compact_underlying_stores(void);
static void porf_gc_mark_coro_roots(void);
static void porf_gc_scan_kind_block(i32 body);
static void porf_gc_mark_weak_array(i32 arr);
static void porf_gc_scan_registry(i32 body);
static void porf_gc_scan_body(i32 body, i32 type);
static void porf_gc_scan_object_entries_range(i32 entries, u32 from, u32 to);
static void porf_gc_scan_object_values_range(i32 values, u32 from, u32 to);
static u32 porf_gc_values_slots(u32 bytes);
static u32 porf_gc_span_alloc(u32 bytes, u32 typeId);

static inline u8 porf_gc_kind_for_type(u32 typeId) {
  if (typeId == 0u) return (u8)PORF_GC_KIND_LEAF;
  if (typeId <= 195u || typeId == PORF_GC_KIND_ARRAY_ENTRIES) return (u8)typeId;
  return 0u;
}

static void porf_commit(u64 end) {
  // strings are scanned 16 bytes at a time
  if (end + 4096u <= porf_heap_committed && end <= PORF_HEAP_LIMIT) return;
  u64 want = (end + 4096u + (1ull << 20)) & ~((1ull << 20) - 1ull);
  if (want > PORF_ARENA_RESERVE) want = PORF_ARENA_RESERVE;
  if (end > PORF_HEAP_LIMIT) {
    fprintf(stderr, "porffor: out of memory (commit %llu)\\n", (unsigned long long)want);
    exit(1);
  }
  if (want <= porf_heap_committed) return;
  if (PORF_CAN_DECOMMIT && mprotect(MEM + porf_heap_committed, (size_t)(want - porf_heap_committed), PROT_READ | PROT_WRITE) != 0) {
    fprintf(stderr, "porffor: out of memory (commit %llu)\\n", (unsigned long long)want);
    exit(1);
  }
  porf_heap_committed = want;
}

// the heap skips offsets that look like halves of addresses or doubles, false conservative roots
static u32 porf_gc_alias[6][2];
static u64 porf_gc_skipped = 0;
static __attribute__((minsize)) void porf_gc_alias_init(void) {
#if defined(__APPLE__) && !defined(__TINYC__)
  const struct mach_header_64* h = (const struct mach_header_64*)_dyld_get_image_header(0);
  const u64 slide = (u64)_dyld_get_image_vmaddr_slide(0);
  u64 lo = ~0ull, hi = 0;
  const struct load_command* lc = (const struct load_command*)(h + 1);
  for (u32 i = 0; i < h->ncmds; i++, lc = (const struct load_command*)((const u8*)lc + lc->cmdsize)) {
    if (lc->cmd != LC_SEGMENT_64) continue;
    const struct segment_command_64* seg = (const struct segment_command_64*)lc;
    if (seg->initprot == 0) continue;
    if (seg->vmaddr + slide < lo) lo = seg->vmaddr + slide;
    if (seg->vmaddr + slide + seg->vmsize > hi) hi = seg->vmaddr + slide + seg->vmsize;
  }
#elif defined(__linux__) && !defined(__TINYC__)
  extern char __executable_start[], _end[];
  const u64 lo = (u64)(uintptr_t)__executable_start, hi = (u64)(uintptr_t)_end;
#else
  const u64 lo = 0, hi = 0;
#endif
  // libraries are next to each other, so is their data, and so are the small blocks of malloc
  void* const block = malloc(32);
  const u64 sp = (u64)(uintptr_t)__builtin_frame_address(0), lib = (u64)(uintptr_t)&mmap, data = (u64)(uintptr_t)stdout, small = (u64)(uintptr_t)block;
  free(block);
  const u64 at[6][2] = { { lo, hi }, { sp - 8388608u, sp + 65536u }, { lib - 4194304u, lib + 8388608u }, { data - 4194304u, data + 29360128u }, { small - 1048576u, small + 4194304u }, { 0x3FE00000u, 0x41F00000u } };
  for (u32 i = 0; i < 6u; i++) {
    if (at[i][1] <= at[i][0] || (at[i][0] >> 32) != ((at[i][1] - 1u) >> 32)) continue;
    porf_gc_alias[i][0] = (u32)at[i][0] & ~PORF_GC_SPAGE_MASK;
    porf_gc_alias[i][1] = ((u32)(at[i][1] - 1u) | PORF_GC_SPAGE_MASK) + 1u;
  }
}

${ARENA_MAP}static __attribute__((noinline, minsize)) void porf_arena_init(void) {
  porf_heap_low = porf_heap_base;
  porf_gc_alias_init();
  porf_heap_committed = PORF_CAN_DECOMMIT ? 0ull : (u64)PORF_ARENA_RESERVE;
  porf_commit(porf_heap_base + 65536u);
  if (PORF_CAN_DECOMMIT && porf_heap_committed < PORF_HEAP_LOW) {
    porf_heap_committed = porf_heap_low = PORF_HEAP_LOW;
    porf_commit(porf_heap_low + 65536u);
  }
  porf_heap_top = porf_heap_low;

  const size_t kinds_bytes = (size_t)(PORF_ARENA_RESERVE >> 4);
  const size_t bits_bytes = (size_t)(PORF_ARENA_RESERVE >> 4 >> 3);
  const size_t cards_bytes = (size_t)(PORF_ARENA_RESERVE >> 9);
  const size_t pk_bytes = (size_t)PORF_GC_NPAGES;
  const size_t pm_bytes = (size_t)PORF_GC_NPAGES * sizeof(struct porf_gc_page);
  const size_t side_bytes = kinds_bytes + bits_bytes * 4 + cards_bytes + pk_bytes + pm_bytes;
  // low half past any heap offset, see porf_gc_alias
  u8* side = (u8*)mmap((void*)0x580000000ull, side_bytes, PROT_READ | PROT_WRITE,
    MAP_PRIVATE | MAP_ANONYMOUS | MAP_NORESERVE, -1, 0);
  if (side == MAP_FAILED) {
    fprintf(stderr, "porffor: failed to reserve gc metadata\\n");
    exit(1);
  }
#ifdef MADV_NOHUGEPAGE
  (void)madvise(side, side_bytes, MADV_NOHUGEPAGE);
#endif
  porf_gc_kinds = side; side += kinds_bytes;
  porf_gc_meta = (u64*)side; side += bits_bytes * 4;
  porf_gc_cards = side; side += cards_bytes;
  porf_gc_page_kind = side; side += pk_bytes;
  porf_gc_pages = (struct porf_gc_page*)side;
}

static inline int porf_gc_in_static(i32 body) {
  return body > 0 && (u32)body < porf_heap_base;
}
static inline int porf_gc_static_range(i32 ptr, u64 bytes) {
  return ptr > 0 && (u64)(u32)ptr + bytes <= (u64)porf_heap_base;
}

// allocation bits are only set on object bases
static inline int porf_gc_is_block_start(i32 body) {
  return body > 0 && porf_gc_bit(PORF_GC_B_ALLOC, porf_gc_gran(body)) != 0u;
}
static inline u32 porf_gc_block_size(i32 body) {
  const u32 pg = (u32)body >> PORF_GC_SPAGE_SHIFT;
  const u8 k = porf_gc_page_kind[pg];
  if (k == PORF_GC_PK_SMALL) return porf_gc_pages[pg].cls;
  if (k == PORF_GC_PK_SPAN) return porf_gc_pages[pg].aux << PORF_GC_SPAGE_SHIFT;
  return 0;
}
static inline u32 porf_gc_kind(i32 body) {
  if (!porf_gc_is_block_start(body)) return 0;
  return porf_gc_kinds[porf_gc_gran(body)];
}
// accept freshly bumped objects before allocation bits are published
static inline u32 porf_gc_chunk_start(u32 pg) {
  const u32 head = (porf_gc_pages[pg].flags & PORF_GC_PF_TAIL) != 0u ? porf_gc_pages[pg].aux : pg;
  return head << PORF_GC_SPAGE_SHIFT;
}

static inline void porf_gc_set_kind(i32 body, u32 kind) {
  if (body <= 0) return;
  const u32 pg = (u32)body >> PORF_GC_SPAGE_SHIFT;
  const u8 k = porf_gc_page_kind[pg];
  if (k == PORF_GC_PK_SMALL) {
    if (((u32)body - porf_gc_chunk_start(pg)) % porf_gc_pages[pg].cls != 0u) return;
  } else if (k == PORF_GC_PK_SPAN) {
    if (((u32)body & PORF_GC_SPAGE_MASK) != 0u) return;
  } else return;
  porf_gc_kinds[porf_gc_gran(body)] = (u8)kind;
}

static inline void porf_gc_set_marked_type(i32 body, i32 type) {
  porf_gc_bit_set(PORF_GC_B_MARK, porf_gc_gran(body));
  porf_gc_kinds[porf_gc_gran(body)] = (u8)type;
}
static inline int porf_gc_has_marked_type(i32 body, i32 type) {
  if (!porf_gc_is_block_start(body)) return 0;
  const u32 g = porf_gc_gran(body);
  return porf_gc_bit(PORF_GC_B_MARK, g) != 0u && porf_gc_kinds[g] == (u8)type;
}

static void porf_gc_touch_list(u32 pg) {
  if ((porf_gc_pages[pg].flags & PORF_GC_PF_TOUCHED) != 0u) return;
  porf_gc_pages[pg].flags |= PORF_GC_PF_TOUCHED;
  porf_gc_push(&porf_gc_touched, pg);
}

static inline void porf_gc_free_page_release(u32 pg) {
  porf_gc_page_kind[pg] = 0;
  porf_gc_free_pages[pg >> 6] |= 1ull << (pg & 63u);
  porf_gc_free_page_count++;
  porf_gc_no_run = ~0u;
  if (pg < porf_gc_free_page_cursor) porf_gc_free_page_cursor = pg;
}

static u32 porf_gc_free_page_pop(void) {
  if (porf_gc_free_page_count == 0) return 0;
  u32 w = porf_gc_free_page_cursor >> 6;
  const u32 words = porf_heap_top >> PORF_GC_SPAGE_SHIFT >> 6;
  while (w <= words) {
    const u64 word = porf_gc_free_pages[w];
    if (word != 0) {
      const u32 pg = (w << 6) + (u32)__builtin_ctzll(word);
      porf_gc_free_pages[w] &= word - 1;
      porf_gc_free_page_count--;
      porf_gc_free_page_cursor = pg + 1;
      return pg;
    }
    w++;
  }
  porf_gc_free_page_count = 0;
  return 0;
}

static u64 porf_gc_settled_live(i64 slots);
// most bytes of pages in use per 125ms slot over the last 8 slots
static u64 porf_gc_used_history[8];
static i64 porf_gc_used_history_slot[8];
static i64 porf_gc_now_ms(void);
static u64 porf_gc_used_bytes(void) {
  return (u64)(porf_heap_top - porf_heap_low) - (u64)porf_gc_free_page_count * PORF_GC_SPAGE - porf_gc_skipped;
}
static void porf_gc_record_used(void) {
  const i64 slot = porf_gc_now_ms() / 125;
  const u64 used = porf_gc_used_bytes();
  if (slot != porf_gc_used_history_slot[slot & 7] || used > porf_gc_used_history[slot & 7]) porf_gc_used_history[slot & 7] = used;
  porf_gc_used_history_slot[slot & 7] = slot;
}
static u64 porf_gc_soon_used(void) {
  const i64 slot = porf_gc_now_ms() / 125;
  u64 most = 0;
  for (u32 i = 0; i < 8u; i++) if (slot - porf_gc_used_history_slot[i] < 8 && porf_gc_used_history[i] > most) most = porf_gc_used_history[i];
  const u64 used = porf_gc_used_bytes();
  return most > used ? most - used : 0ull;
}
static i64 porf_gc_survival;
// bytes of pages that can still be claimed
static u64 porf_gc_headroom(void) {
  return (PORF_HEAP_LIMIT > (u64)porf_heap_top ? PORF_HEAP_LIMIT - (u64)porf_heap_top : 0ull) + (porf_heap_low - porf_heap_base) +
    (u64)porf_gc_free_page_count * PORF_GC_SPAGE;
}
// past 1GB a full gc is due once a quarter of the headroom is claimed
static inline i64 porf_gc_near_limit_claim(void) {
  const u64 headroom = porf_gc_headroom();
  return (headroom >> 2) > 67108864ull ? (i64)(headroom >> 2) : 67108864ll;
}
// the last full gc found most of what was promoted alive
static int porf_gc_growing = 0;
static u64 porf_gc_used_then = 0;
// the record of the last finished for of over a set or map, for the next one
${st}u32 porf_iter_spare = 0;
// what is kept without being a root is as old as this
static u32 porf_gc_count = 1;
// while a value is made that goes into a block not filled yet
static int porf_gc_held = 0;
// registers and stack from before the allocator ran, its own values look like roots
static u64 porf_gc_regs[20];
static const u64* porf_gc_stack_from = NULL;
static __attribute__((noinline)) void porf_gc_note(void) {
#if defined(__x86_64__) && !defined(__TINYC__)
  __asm__ volatile("movq %%rbx, 0(%0)\\n\\tmovq %%rbp, 8(%0)\\n\\tmovq %%r12, 16(%0)\\n\\tmovq %%r13, 24(%0)\\n\\tmovq %%r14, 32(%0)\\n\\tmovq %%r15, 40(%0)" : : "a"(porf_gc_regs) : "memory");
  porf_gc_stack_from = (const u64*)__builtin_frame_address(0);
#elif defined(__aarch64__) && !defined(__TINYC__)
  register u64* to __asm__("x9") = porf_gc_regs;
  __asm__ volatile("stp x19, x20, [%0]\\n\\tstp x21, x22, [%0, #16]\\n\\tstp x23, x24, [%0, #32]\\n\\tstp x25, x26, [%0, #48]\\n\\tstp x27, x28, [%0, #64]\\n\\tstr x29, [%0, #80]\\n\\t"
    "stp d8, d9, [%0, #96]\\n\\tstp d10, d11, [%0, #112]\\n\\tstp d12, d13, [%0, #128]\\n\\tstp d14, d15, [%0, #144]" : : "r"(to) : "memory");
  porf_gc_stack_from = (const u64*)__builtin_frame_address(0);
#elif defined(__TINYC__)
  // keeps no values in registers over calls
  porf_gc_stack_from = (const u64*)__builtin_frame_address(1);
#endif
}
static __attribute__((noinline)) void porf_gc_enter(void (*run)(i64), i64 with) {
  if (porf_gc_held) return;
  const int noted = porf_gc_stack_from != NULL;
  if (!noted) porf_gc_note();
  run(with);
  porf_scrub(16384); // and what calls before this one left there, frames to come have gaps it would show in
  if (!noted) porf_gc_stack_from = NULL;
}
static int porf_gc_full_due(i64 additional_claimed) {
  u64 live_limit = porf_gc_last_live_bytes > 134217728ull ? porf_gc_last_live_bytes : 134217728ull;
  if (live_limit > 268435456ull) live_limit = 268435456ull;
  // settled, so what a full gc keeps alive of in-flight work does not raise the limit for the next one
  // what little survives a nursery mostly dies soon after, so a full gc pays off sooner
  u64 promoted_limit = porf_gc_settled_live(8) * (porf_gc_survival > 25 ? 2u : 1u);
  // full gcs find little while a heap really grows
  if (porf_gc_growing && porf_gc_last_live_bytes > promoted_limit) promoted_limit = porf_gc_last_live_bytes;
  if (promoted_limit > 268435456ull) promoted_limit = 268435456ull;
  // not all that was claimed, minor gcs free most of it again
  const i64 grown = (i64)(porf_gc_used_bytes() - porf_gc_used_then) + additional_claimed;
  return grown > (i64)live_limit || porf_gc_promoted_since_full > (i64)promoted_limit ||
    (porf_heap_top - porf_heap_low > 1073741824u && grown > porf_gc_near_limit_claim());
}

static u32 porf_gc_run_cursor = 0;

// exact-size cache for common same-size churn
#define PORF_GC_RUN_CACHE_MAX 16u
static u32 porf_gc_run_cache[PORF_GC_RUN_CACHE_MAX + 1][8];
static u8 porf_gc_run_cache_len[PORF_GC_RUN_CACHE_MAX + 1];

static void porf_gc_release_run(u32 lo, u32 npg) {
  for (u32 k = 0; k < npg; k++) porf_gc_page_kind[lo + k] = 0;
  if (npg >= 2u && npg <= PORF_GC_RUN_CACHE_MAX && porf_gc_run_cache_len[npg] < 8u) {
    porf_gc_run_cache[npg][porf_gc_run_cache_len[npg]++] = lo;
    return;
  }
  for (u32 k = 0; k < npg; k++) porf_gc_free_page_release(lo + k);
}

static void porf_gc_run_cache_drain(void) {
  for (u32 n = 2; n <= PORF_GC_RUN_CACHE_MAX; n++) {
    while (porf_gc_run_cache_len[n] > 0) {
      const u32 lo = porf_gc_run_cache[n][--porf_gc_run_cache_len[n]];
      for (u32 k = 0; k < n; k++) porf_gc_free_page_release(lo + k);
    }
  }
}

static u32 porf_gc_pool_run(u32 npg) {
  if (npg == 1u) return porf_gc_free_page_pop();
  if (npg <= PORF_GC_RUN_CACHE_MAX && porf_gc_run_cache_len[npg] > 0)
    return porf_gc_run_cache[npg][--porf_gc_run_cache_len[npg]];
  if (porf_gc_free_page_count < npg || npg >= porf_gc_no_run) return 0;
  u32 lo = 0;
  const u32 base = porf_heap_low >> PORF_GC_SPAGE_SHIFT;
  const u32 top = porf_heap_top >> PORF_GC_SPAGE_SHIFT;
  u32 resume = porf_gc_run_cursor;
  if (resume < base || resume >= top) resume = base;
  for (int pass = 0; pass < 2 && lo == 0; pass++) {
    const u32 from = pass == 0 ? resume : base;
    const u32 until = pass == 0 || resume + npg > top ? top : resume + npg - 1u;
    u32 run = 0, start = 0;
    for (u32 pg = from; pg < until; pg++) {
      if (run == 0 && (pg & 63u) == 0u && porf_gc_free_pages[pg >> 6] == 0ull) {
        pg += 63u;
        continue;
      }
      if ((porf_gc_free_pages[pg >> 6] & (1ull << (pg & 63u))) != 0u) {
        if (run == 0) start = pg;
        if (++run == npg) { lo = start; break; }
      } else run = 0;
    }
  }
  if (lo != 0) {
    for (u32 k = 0; k < npg; k++) {
      const u32 pg = lo + k;
      porf_gc_free_pages[pg >> 6] &= ~(1ull << (pg & 63u));
      porf_gc_free_page_count--;
    }
    porf_gc_run_cursor = lo + npg;
  } else porf_gc_no_run = npg;
  return lo;
}

// what is below, once there is no more room above
static int porf_gc_open_low(void) {
  if (!PORF_CAN_DECOMMIT || porf_heap_low == porf_heap_base || mprotect(MEM, porf_heap_low, PROT_READ | PROT_WRITE) != 0) return 0;
  for (u32 pg = porf_heap_base >> PORF_GC_SPAGE_SHIFT; pg < porf_heap_low >> PORF_GC_SPAGE_SHIFT; pg++) porf_gc_free_page_release(pg);
  porf_heap_low = porf_heap_base;
  return 1;
}

static u32 porf_gc_claim_pages(u32 npg) {
  u32 lo = porf_gc_pool_run(npg);
  if (lo == 0 && npg > 1u) {
    porf_gc_run_cache_drain();
    lo = porf_gc_pool_run(npg);
  }
  if (lo == 0) {
    if (porf_gc_full_due((i64)npg * (i64)PORF_GC_SPAGE)) {
      porf_gc_collect(0);
      lo = porf_gc_pool_run(npg);
    }
    if (lo == 0) {
      if ((u64)porf_heap_top + (u64)npg * PORF_GC_SPAGE > PORF_HEAP_LIMIT && porf_gc_open_low()) lo = porf_gc_pool_run(npg);
      if (lo == 0 && (u64)porf_heap_top + (u64)npg * PORF_GC_SPAGE > PORF_HEAP_LIMIT) {
        porf_gc_collect(0);
        lo = porf_gc_pool_run(npg);
        if (lo == 0 && (u64)porf_heap_top + (u64)npg * PORF_GC_SPAGE > PORF_HEAP_LIMIT) return 0;
      }
      if (lo == 0) {
        for (u32 i = 0; i < 6u; i++) {
          if (porf_heap_top >= porf_gc_alias[i][1] || (u64)porf_heap_top + (u64)npg * PORF_GC_SPAGE <= porf_gc_alias[i][0]) continue;
          porf_gc_skipped += porf_gc_alias[i][1] - porf_heap_top;
          porf_heap_top = porf_gc_alias[i][1];
          i = (u32)-1; // it can be in another one now
        }
        if ((u64)porf_heap_top + (u64)npg * PORF_GC_SPAGE > PORF_HEAP_LIMIT) return 0;
        porf_commit((u64)porf_heap_top + (u64)npg * PORF_GC_SPAGE);
        lo = porf_heap_top >> PORF_GC_SPAGE_SHIFT;
        porf_heap_top += npg * PORF_GC_SPAGE;
      }
    }
  }
  return lo;
}

// first slot from granule offset rel whose alloc bit is want
static u32 porf_gc_find_gran(u32 base_addr, i32 ci, u32 rel, u32 end, u32 want) {
  const u32 stride = porf_gc_cls_size[ci] >> 4;
  const u32 g0 = porf_gc_gran(base_addr);
  if (stride > 64u) {
    while (rel < end && (u32)porf_gc_bit(PORF_GC_B_ALLOC, g0 + rel) != want) rel += stride;
    return rel;
  }
  const u64* const wmasks = porf_gc_word_masks + porf_gc_word_mask_at[ci];
  u32 word_rel = rel & ~63u;
  for (; rel < end; rel = (word_rel += 64u)) {
    const u64 alloc = porf_gc_meta[porf_gc_widx(g0 + word_rel) + PORF_GC_B_ALLOC];
    const u64 hits = (want ? alloc : ~alloc) & wmasks[word_rel >> 6] & (~0ull << (rel & 63u));
    if (hits != 0ull) {
      const u32 found = word_rel + (u32)__builtin_ctzll(hits);
      return found < end ? found : end;
    }
  }
  return end;
}

static int porf_gc_install_run(i32 ci, u32 pg) {
  struct porf_gc_window* w = &porf_gc_active[ci];
  struct porf_gc_page* m = &porf_gc_pages[pg];
  const u32 stride = porf_gc_cls_size[ci] >> 4;
  const u32 end = porf_gc_cls_end_gran[ci];
  const u32 base_addr = pg << PORF_GC_SPAGE_SHIFT;
  const u32 gi = porf_gc_find_gran(base_addr, ci, m->cursor, end, 0);
  if (gi >= end) { m->cursor = (u16)end; return 0; }
  const u32 gj = porf_gc_find_gran(base_addr, ci, gi + stride, end, 1);
  m->cursor = (u16)gj;
  w->lo = w->cur = base_addr + (gi << 4);
  w->end = base_addr + (gj << 4);
  porf_gc_touch_list(pg);
  return 1;
}

static void porf_gc_publish_window(i32 ci) {
  struct porf_gc_window* w = &porf_gc_active[ci];
  const u32 cls = porf_gc_cls_size[ci], stride = cls >> 4;
  if (stride > 64u) {
    for (u32 b = w->lo; b < w->cur; b += cls) {
      const u32 g = porf_gc_gran(b);
      porf_gc_bit_set(PORF_GC_B_ALLOC, g);
      porf_gc_bit_set(PORF_GC_B_YOUNG, g);
    }
  } else if (w->cur > w->lo) {
    // a 64 granule word of slot starts at a time
    const u64* const wmasks = porf_gc_word_masks + porf_gc_word_mask_at[ci];
    const u32 g0 = porf_gc_gran(porf_gc_chunk_start(w->lo >> PORF_GC_SPAGE_SHIFT));
    const u32 hi = porf_gc_gran(w->cur);
    for (u32 g = porf_gc_gran(w->lo); g < hi; g = (g & ~63u) + 64u) {
      const u32 base = g & ~63u;
      u64 bits = wmasks[(base - g0) >> 6] & (~0ull << (g & 63u));
      if (hi - base < 64u) bits &= (1ull << (hi - base)) - 1ull;
      u64* word = porf_gc_meta + porf_gc_widx(g);
      word[PORF_GC_B_ALLOC] |= bits;
      word[PORF_GC_B_YOUNG] |= bits;
    }
  }
  // the nursery counts what was handed out, not the runs installed for it
  porf_gc_window_bytes += (i64)(w->cur - w->lo);
  w->lo = w->cur;
}

static void porf_gc_partial_push(u32 pg, int scattered) {
  struct porf_gc_page* m = &porf_gc_pages[pg];
  u32* const first = &porf_gc_partial[scattered][m->cidx];
  m->flags |= scattered ? PORF_GC_PF_PARTIAL | PORF_GC_PF_SCATTERED : PORF_GC_PF_PARTIAL;
  m->aux = *first;
  m->before = 0;
  if (*first != 0) porf_gc_pages[*first - 1u].before = pg + 1u;
  *first = pg + 1u;
}

static void porf_gc_partial_remove(u32 pg) {
  struct porf_gc_page* m = &porf_gc_pages[pg];
  if (m->aux != 0) porf_gc_pages[m->aux - 1u].before = m->before;
  if (m->before != 0) porf_gc_pages[m->before - 1u].aux = m->aux;
    else porf_gc_partial[(m->flags & PORF_GC_PF_SCATTERED) != 0u][m->cidx] = m->aux;
  m->aux = 0;
  m->flags &= (u8)~(PORF_GC_PF_PARTIAL | PORF_GC_PF_SCATTERED);
}

static int porf_gc_refill_partial(i32 ci, int scattered) {
  for (u32 at; (at = porf_gc_partial[scattered][ci]) != 0;) {
    porf_gc_partial_remove(at - 1u);
    if (porf_gc_install_run(ci, at - 1u)) return 1;
  }
  return 0;
}

static int porf_gc_refill_window(i32 ci) {
  struct porf_gc_window* w = &porf_gc_active[ci];
  if (w->end != 0) {
    const u32 pg = porf_gc_chunk_start((w->end - 1u) >> PORF_GC_SPAGE_SHIFT) >> PORF_GC_SPAGE_SHIFT;
    porf_gc_publish_window(ci);
    w->cur = w->end = w->lo = 0;
    if (porf_gc_install_run(ci, pg)) return 1;
  }
  const u32 npg = porf_gc_cls_pages[ci];
  if (porf_gc_refill_partial(ci, 0)) return 1;
  // a run of a slot or two costs more to install than to fill, and what scatters them mostly dies soon
  u32 pg = porf_gc_pool_run(npg);
  if (pg == 0) {
    if (porf_gc_refill_partial(ci, 1)) return 1;
    pg = porf_gc_claim_pages(npg);
    if (pg == 0) return 0;
  }
  struct porf_gc_page* m = &porf_gc_pages[pg];
  m->cls = porf_gc_cls_size[ci];
  m->flags = 0;
  m->cidx = (u8)ci;
  m->cursor = porf_gc_cls_end_gran[ci];
  m->aux = 0;
  porf_gc_page_kind[pg] = PORF_GC_PK_SMALL;
  for (u32 k = 1; k < npg; k++) {
    struct porf_gc_page* tm = &porf_gc_pages[pg + k];
    tm->cls = porf_gc_cls_size[ci];
    tm->flags = PORF_GC_PF_TAIL;
    tm->cidx = (u8)ci;
    tm->cursor = 0;
    tm->aux = pg;
    porf_gc_page_kind[pg + k] = PORF_GC_PK_SMALL;
  }
  w->lo = w->cur = pg << PORF_GC_SPAGE_SHIFT;
  w->end = (pg << PORF_GC_SPAGE_SHIFT) + (u32)porf_gc_cls_slots[ci] * porf_gc_cls_size[ci];
  porf_gc_touch_list(pg);
  return 1;
}

${st}PORF_SELDOM u32 porf_alloc_slow(u32 bytes, u32 typeId);
${sti}u32 porf_alloc_window(u32 ci, u32 size, u32 typeId) {
  struct porf_gc_window* w = &porf_gc_active[ci];
  if (w->cur < w->end) {
    const u32 cur = w->cur;
    w->cur = cur + size;
    porf_gc_kinds[cur >> 4] = porf_gc_kind_for_type(typeId);
    if (typeId == 0u) porf_zero(MEM + cur, size);
    return cur;
  }
  return porf_alloc_slow(size, typeId);
}
${st}PORF_NOINLINE u32 porf_alloc_cls(u32 ci, u32 typeId) { return porf_alloc_window(ci, porf_gc_cls_size[ci], typeId); }
${sti}u32 porf_alloc(u32 bytes, u32 typeId) {
  if (bytes > PORF_GC_MAX_SMALL) return porf_alloc_slow(bytes, typeId);
  const u32 ci = porf_gc_cls_lut[(bytes + 7u) >> 3];
  // a constant size calls its class's allocator instead of inlining it at every site
  return __builtin_constant_p(bytes) ? porf_alloc_cls(ci, typeId) : porf_alloc_window(ci, porf_gc_cls_size[ci], typeId);
}

// zeroed but for the first n bytes, which the caller writes
static inline u32 porf_alloc_after(u32 bytes, u32 n) {
  const u32 p = porf_alloc(bytes, ${TYPES.bytestring});
  porf_gc_kinds[p >> 4] = (u8)PORF_GC_KIND_LEAF;
  memset(MEM + p + n, 0, porf_gc_block_size((i32)p) - n);
  return p;
}

static void porf_gc_cycle(i64 allocated);
static void porf_gc_collect_now(i64 minor);
static i64 porf_gc_budget(void);

static u32 porf_alloc_more(u32 bytes, u32 typeId);
${st}PORF_SELDOM u32 porf_alloc_slow(u32 bytes, u32 typeId) {
  porf_gc_note();
  const u32 body = porf_alloc_more(bytes, typeId);
  porf_gc_stack_from = NULL;
#ifdef __TINYC__
  // what it computes is on the stack: where a page ends the next one starts, that would show in the gaps of later frames
  porf_scrub(2048);
#endif
  return body;
}
static u32 porf_alloc_more(u32 bytes, u32 typeId) {
  const i64 allocated = porf_gc_window_bytes + porf_gc_span_bytes;
  if (allocated >= porf_gc_budget() && !porf_gc_held) {
    porf_gc_span_bytes = 0;
    porf_gc_enter(porf_gc_cycle, allocated);
  }
  if (bytes > PORF_GC_MAX_SMALL) return porf_gc_span_alloc(bytes, typeId);
  const u32 ci = porf_gc_cls_lut[(bytes + 7u) >> 3];
  if (porf_gc_refill_window((i32)ci)) return porf_alloc(bytes, typeId);
  fprintf(stderr, "porffor: out of memory (gc heap limit; req=%u live=%lluMB heap_top=%u)\\n",
    bytes, (unsigned long long)(porf_gc_live_bytes / 1048576ull), porf_heap_top);
  abort();
}

static u32 porf_gc_span_alloc(u32 bytes, u32 typeId) {
  const u32 npg = (bytes + PORF_GC_SPAGE_MASK) >> PORF_GC_SPAGE_SHIFT;
  const u32 lo = porf_gc_claim_pages(npg);
  if (lo == 0) {
    fprintf(stderr, "porffor: out of memory (span %u pages; heap_top=%u)\\n", npg, porf_heap_top);
    abort();
  }
  porf_gc_span_bytes += (i64)npg * (i64)PORF_GC_SPAGE;
  porf_gc_page_kind[lo] = PORF_GC_PK_SPAN;
  porf_gc_pages[lo].cls = 0;
  porf_gc_pages[lo].flags = 0;
  porf_gc_pages[lo].cursor = 0;
  porf_gc_pages[lo].aux = npg;
  for (u32 k = 1; k < npg; k++) {
    porf_gc_page_kind[lo + k] = PORF_GC_PK_TAIL;
    porf_gc_pages[lo + k].aux = lo;
  }
  const u32 body = lo << PORF_GC_SPAGE_SHIFT;
  const u32 g = porf_gc_gran(body);
  porf_gc_bit_set(PORF_GC_B_ALLOC, g);
  porf_gc_bit_set(PORF_GC_B_YOUNG, g);
  porf_gc_bit_clear(PORF_GC_B_MARK, g);
  porf_gc_kinds[g] = porf_gc_kind_for_type(typeId);
  if (typeId == 0u) memset(MEM + body, 0, (size_t)npg * PORF_GC_SPAGE);
  porf_gc_touch_list(lo);
  return body;
}

${st}void porf_gc_free_large(u32 body) {
  if (body < porf_heap_base || (body & PORF_GC_SPAGE_MASK) != 0u) return;
  const u32 pg = body >> PORF_GC_SPAGE_SHIFT;
  if (porf_gc_page_kind[pg] != PORF_GC_PK_SPAN) return;
  struct porf_gc_page* m = &porf_gc_pages[pg];
  if ((m->flags & PORF_GC_PF_TOUCHED) != 0u) {
    // likely near its end
    i32 i = porf_gc_touched.len - 1;
    const i32 until = i > 512 ? i - 512 : 0;
    while (i >= until && porf_gc_touched.items[i] != pg) i--;
    if (i < until) return;
    porf_gc_touched.items[i] = porf_gc_touched.items[--porf_gc_touched.len];
  }
  const u32 g = porf_gc_gran(body), npg = m->aux;
  porf_gc_bit_clear(PORF_GC_B_ALLOC, g);
  porf_gc_bit_clear(PORF_GC_B_YOUNG, g);
  porf_gc_bit_clear(PORF_GC_B_MARK, g);
  m->flags = 0;
  const i64 counted = (i64)npg * (i64)PORF_GC_SPAGE;
  porf_gc_span_bytes -= counted < porf_gc_span_bytes ? counted : porf_gc_span_bytes;
  porf_gc_release_run(pg, npg);
}
// shorter ones only when nothing of their size was allocated since, others stay as what holds nothing
${sti}void porf_gc_free_last(u32 body, u32 bytes) {
  if (bytes > PORF_GC_MAX_SMALL) { porf_gc_free_large(body); return; }
  const u32 ci = porf_gc_cls_lut[(bytes + 7u) >> 3];
  struct porf_gc_window* const w = &porf_gc_active[ci];
  if (body >= w->lo && body + porf_gc_cls_size[ci] == w->cur) w->cur = body;
    else porf_gc_kinds[body >> 4] = PORF_GC_KIND_LEAF;
}
${st}void porf_gc_barrier_reclassify(u32 p, i32 type) {
  const u32 pg = p >> PORF_GC_SPAGE_SHIFT;
  const u8 k = porf_gc_page_kind[pg];
  if (k == PORF_GC_PK_SMALL) {
    if ((p - porf_gc_chunk_start(pg)) % porf_gc_pages[pg].cls != 0u) return;
  } else if (k == PORF_GC_PK_SPAN) {
    if ((p & PORF_GC_SPAGE_MASK) != 0u) return;
  } else return;
  porf_gc_kinds[p >> 4] = (u8)type;
}
// only old blocks need cards, young ones (and window blocks, with no alloc bit) are traced in full
static inline int porf_gc_old_block(u32 p) {
  if (p < porf_heap_base) return 1;
  const u32 g = porf_gc_gran(p);
  const u64* w = porf_gc_meta + porf_gc_widx(g);
  return ((w[PORF_GC_B_ALLOC] & ~w[PORF_GC_B_YOUNG]) >> (g & 63u)) & 1ull;
}
${sti}void porf_gc_barrier_impl(u32 p, i32 type) {
  if (p == 0) return;
  if (porf_gc_old_block(p)) porf_gc_cards[p >> 9] = 1;
  if (type <= 0) return;
  if (type > 195 && type < 248) return;
  if (porf_gc_kinds[p >> 4] == (u8)type || porf_gc_kinds[p >> 4] == PORF_GC_KIND_WEAK) return;
  porf_gc_barrier_reclassify(p, type);
}
// entries that aren't their own heap block (static, views) are scanned through their owner
${sti}void porf_gc_barrier_slot(u32 owner, u32 block, u32 slot) {
  if (block >= porf_heap_base && (block & 15u) == 0u) {
    const u32 g = block >> 4;
    const u64* w = porf_gc_meta + porf_gc_widx(g);
    const u64 bit = 1ull << (g & 63u);
    if (__builtin_expect((w[PORF_GC_B_ALLOC] & bit) != 0, 1)) {
      if ((w[PORF_GC_B_YOUNG] & bit) == 0) porf_gc_cards[slot >> 9] = 1;
      return;
    }
  }
  porf_gc_barrier_impl(owner, ${TYPES.array});
}
// a new entries block is scanned per card from the start, the old one is garbage that may point at freed blocks
${sti}void porf_gc_entries_moved(u32 from, u32 to) {
  porf_gc_set_kind((i32)to, PORF_GC_KIND_ARRAY_ENTRIES);
  if (from >= porf_heap_base) porf_gc_set_kind((i32)from, PORF_GC_KIND_LEAF);
}
// its card is the object's, and the old block can go away first
${sti}void porf_gc_values_moved(u32 owner, u32 from) {
  if (from >= porf_heap_base && from != owner + 16u) porf_gc_barrier_reclassify(from, PORF_GC_KIND_LEAF);
}
static inline u32 porf_gc_barrier_ptr_u32(u32 p) { return p; }
static inline u32 porf_gc_barrier_ptr_i32(i32 p) { return (u32)p; }
static inline u32 porf_gc_barrier_ptr_jsval(jsval v) { return porf_jv_ptr(v); }
#define porf_gc_ptr(p) _Generic((p), jsval: porf_gc_barrier_ptr_jsval, i32: porf_gc_barrier_ptr_i32, default: porf_gc_barrier_ptr_u32)(p)
#define porf_gc_barrier(p, type) porf_gc_barrier_impl(porf_gc_ptr(p), (type))
static inline void porf_gc_card_inline(u32 p) { if (porf_gc_old_block(p)) porf_gc_cards[p >> 9] = 1; }
${sti}void porf_gc_card_fast(u32 p) { if (porf_gc_old_block(p)) porf_gc_cards[p >> 9] = 1; }
${sti}u32 porf_gc_alloc_size(u32 p, u32 req) {
  if (p < porf_heap_base) return req;
  const u32 bs = porf_gc_block_size((i32)p);
  return bs > req ? bs : req;
}

static void* porf_c_stack_top = NULL;

${sti}int porf_gc_type_can_reference(i32 type) {
  switch (type) {
    case ${TYPES.undefined}:
    case ${TYPES.number}:
    case ${TYPES.boolean}:
      return 0;
  }
  return 1;
}

// for that
static inline f64 porf_gc_val(jsval v) { return porf_jv_is(v, ${TYPES.bigint}) ? porf_bits_to_f64(PORF_BIG_BOXED(v.b) ? PORF_BIG_AT((u32)v.b) : 0) : (f64)(u32)v.b; }
static inline i32 porf_gc_value_body(f64 value, i32 type) {
  if (type == ${TYPES.bigint}) return porf_f64_to_bits(value) & 1 ? (i32)(porf_f64_to_bits(value) >> 32) : 0;
  return (i32)value;
}

static int porf_gc_dictionary_valid(i32 body) {
  const i32 entries = *(u32*)(MEM + body + 12);
  if (!porf_gc_is_block_start(entries)) return 0;
  const u32 block_size = porf_gc_block_size(entries);
  if (block_size < 80u) return 0;
  const u32 tag = *(u8*)(MEM + entries + 19);
  if ((tag & 0xa0u) != 0xa0u) return 0;
  const u64 capacity = 1ull << (tag & 31u);
  return *(u32*)(MEM + body) <= capacity && capacity * 20ull <= (u64)block_size;
}

// bytes from ptr to the end of its block or of static data, -1 if in neither
static inline i64 porf_gc_room(i32 ptr) {
  if (porf_gc_is_block_start(ptr)) return porf_gc_block_size(ptr);
  return porf_gc_in_static(ptr) ? (i64)porf_heap_base - ptr : -1;
}

static int porf_gc_object_shape_valid(i32 body) {
  const i64 room = porf_gc_room(body);
  if (room < 16) return 0;
  if (*(u16*)(MEM + body + 6) == 0) return porf_gc_dictionary_valid(body);
  const u32 size = *(u16*)(MEM + body);
  const u32 capacity = *(u16*)(MEM + body + 2);
  if (size > capacity) return 0;
  const i32 entries = *(u32*)(MEM + body + 12);
  if (entries == 0) return size == 0;
  const i64 bytes = (i64)capacity * 8;
  return entries == body + 16 ? 16 + bytes <= room : bytes <= porf_gc_room(entries);
}

static int porf_gc_array_like_shape_valid(i32 body) {
  const i64 room = porf_gc_room(body);
  if (room < 16) return 0;
  u32 len = *(u32*)(MEM + body);
  const i32 entries = *(u32*)(MEM + body + 4);
  const u32 capacity = *(u32*)(MEM + body + 8);
  if (len > capacity) len = capacity;
  const i64 bytes = (i64)len * 8;
  return entries == body + 16 ? 16 + bytes <= room : bytes <= porf_gc_room(entries);
}

static void porf_gc_enqueue_mark(i32 body, i32 type) {
  if (porf_gc_mark_queue_len == porf_gc_mark_queue_cap) {
    const i32 new_cap = porf_gc_mark_queue_cap == 0 ? 4096 : porf_gc_mark_queue_cap * 2;
    struct porf_gc_mark_item* grown = realloc(porf_gc_mark_queue, (size_t)new_cap * sizeof(*grown));
    if (!grown) abort();
    porf_gc_mark_queue = grown;
    porf_gc_mark_queue_cap = new_cap;
  }
  porf_gc_mark_queue[porf_gc_mark_queue_len++] = (struct porf_gc_mark_item){ (u32)body, type };
}

static int porf_gc_mark_body(i32 body) {
  if (body <= 0) return 0;
  const u32 g = porf_gc_gran(body);
  if (porf_gc_bit(PORF_GC_B_ALLOC, g) == 0u) return 0;
  if (porf_gc_minor_mode) {
    if (porf_gc_bit(PORF_GC_B_YOUNG, g) == 0u) return 0;
    porf_gc_scan_young_seen = 1;
  }
  if (porf_gc_bit(PORF_GC_B_MARK, g) != 0u) return 0;
  porf_gc_bit_set(PORF_GC_B_MARK, g);
  return 1;
}

${shifts ? `// elements that don't start with their block name it, see heap.js
static void porf_gc_mark_moved(u32 body);
` : ''}// marks are close together and looked at right away
// everything static with a layout is a root
static inline __attribute__((always_inline)) void porf_gc_mark_typed(u32 body) {
  if (body < porf_heap_base) return;
  const u32 g = porf_gc_gran(body);
  u64* const mw = porf_gc_meta + porf_gc_widx(g);
  const u64 bit = 1ull << (g & 63u);
  if ((mw[PORF_GC_B_ALLOC] & bit) == 0ull) ${shifts ? '{ porf_gc_mark_moved(body); return; }' : 'return;'}
  if (porf_gc_minor_mode) {
    if ((mw[PORF_GC_B_YOUNG] & bit) == 0ull) return;
    porf_gc_scan_young_seen = 1;
  }
  if ((mw[PORF_GC_B_MARK] & bit) != 0ull) return;
  mw[PORF_GC_B_MARK] |= bit;
  porf_gc_enqueue_mark((i32)${shifts ? '(body & ~15u)' : 'body'}, ${TYPES.__porffor_typed});
}
${shifts ? `static __attribute__((noinline)) void porf_gc_mark_moved(u32 body) {
  if (*(u32*)(MEM + body) >> 30 == 3u) porf_gc_mark_typed(*(u32*)(MEM + body + 4));
}
` : ''}
static void porf_gc_mark_raw(i32 body) {
  if (body <= 0) return;
  const u32 g = porf_gc_gran(body);
  if (porf_gc_bit(PORF_GC_B_ALLOC, g) == 0u) return;
  if (porf_gc_minor_mode && porf_gc_bit(PORF_GC_B_YOUNG, g) == 0u) return;
  porf_gc_bit_set(PORF_GC_B_MARK, g);
}

static inline u64 porf_gc_static_mark_key(i32 body, i32 type) {
  return ((u64)(u32)body << 8) | (u64)(u32)(type & 0xff) | (1ull << 63);
}
static inline u64 porf_gc_static_mark_hash(u64 key) {
  key ^= key >> 33;
  key *= 0xff51afd7ed558ccdull;
  key ^= key >> 33;
  return key;
}
static int porf_gc_static_is_marked(i32 body, i32 type) {
  if (porf_gc_static_marks_cap == 0) return 0;
  const u64 key = porf_gc_static_mark_key(body, type);
  const u32 mask = (u32)porf_gc_static_marks_cap - 1u;
  u32 pos = (u32)porf_gc_static_mark_hash(key) & mask;
  while (porf_gc_static_marks[pos] != 0) {
    if (porf_gc_static_marks[pos] == key) return 1;
    pos = (pos + 1u) & mask;
  }
  return 0;
}
static void porf_gc_static_marks_grow(void) {
  const i32 old_cap = porf_gc_static_marks_cap;
  u64* old = porf_gc_static_marks;
  const i32 new_cap = old_cap == 0 ? 1024 : old_cap * 2;
  u64* grown = calloc((size_t)new_cap, sizeof(u64));
  if (!grown) abort();
  porf_gc_static_marks = grown;
  porf_gc_static_marks_cap = new_cap;
  if (old != NULL) {
    const u32 mask = (u32)new_cap - 1u;
    for (i32 i = 0; i < old_cap; i++) {
      const u64 key = old[i];
      if (key == 0) continue;
      u32 pos = (u32)porf_gc_static_mark_hash(key) & mask;
      while (porf_gc_static_marks[pos] != 0) pos = (pos + 1u) & mask;
      porf_gc_static_marks[pos] = key;
    }
    free(old);
  }
}
static int porf_gc_mark_static(i32 body, i32 type) {
  if (porf_gc_static_is_marked(body, type)) return 0;
  if (porf_gc_static_marks_len * 2 >= porf_gc_static_marks_cap) porf_gc_static_marks_grow();
  const u64 key = porf_gc_static_mark_key(body, type);
  const u32 mask = (u32)porf_gc_static_marks_cap - 1u;
  u32 pos = (u32)porf_gc_static_mark_hash(key) & mask;
  while (porf_gc_static_marks[pos] != 0) pos = (pos + 1u) & mask;
  porf_gc_static_marks[pos] = key;
  porf_gc_static_marks_len++;
  return 1;
}

static int porf_gc_is_marked_js(f64 value, i32 type) {
  switch (type) {
    case ${TYPES.undefined}:
    case ${TYPES.number}:
    case ${TYPES.boolean}:
      return 1;
  }
  const i32 body = porf_gc_value_body(value, type);
  if (body == 0) return 1;
  if (porf_gc_in_static(body)) return porf_gc_static_is_marked(body, type);
  const u32 g = porf_gc_gran(body);
  if (porf_gc_bit(PORF_GC_B_ALLOC, g) == 0u) return 0;
  if (porf_gc_minor_mode && porf_gc_bit(PORF_GC_B_YOUNG, g) == 0u) return 1;
  return porf_gc_bit(PORF_GC_B_MARK, g) != 0u;
}

struct porf_gc_native_root {
  f64 value;
  i32 type;
};
static struct porf_gc_native_root* porf_gc_native_roots = NULL;
static i32 porf_gc_native_roots_len = 0;
static i32 porf_gc_native_roots_cap = 0;
static i32* porf_gc_native_root_free_slots = NULL;
static i32 porf_gc_native_root_free_slots_len = 0;
static i32* porf_gc_native_root_active = NULL;
static i32* porf_gc_native_root_active_pos = NULL;
static i32 porf_gc_native_root_active_len = 0;
i32 porf_gc_native_root_add(f64 value, i32 type) {
  if (porf_gc_native_root_free_slots_len == 0 && porf_gc_native_roots_len == porf_gc_native_roots_cap) {
    i32 new_cap = porf_gc_native_roots_cap == 0 ? 64 : porf_gc_native_roots_cap * 2;
    struct porf_gc_native_root* grown = realloc(porf_gc_native_roots, (size_t)new_cap * sizeof(*grown));
    i32* grown_free_slots = realloc(porf_gc_native_root_free_slots, (size_t)new_cap * sizeof(*grown_free_slots));
    i32* grown_active = realloc(porf_gc_native_root_active, (size_t)new_cap * sizeof(*grown_active));
    i32* grown_active_pos = realloc(porf_gc_native_root_active_pos, (size_t)new_cap * sizeof(*grown_active_pos));
    if (!grown || !grown_free_slots || !grown_active || !grown_active_pos) abort();
    for (i32 i = porf_gc_native_roots_cap; i < new_cap; i++) {
      grown[i].type = ${TYPES.undefined};
      grown_active_pos[i] = -1;
    }
    porf_gc_native_roots = grown;
    porf_gc_native_root_free_slots = grown_free_slots;
    porf_gc_native_root_active = grown_active;
    porf_gc_native_root_active_pos = grown_active_pos;
    porf_gc_native_roots_cap = new_cap;
  }
  i32 slot;
  if (porf_gc_native_root_free_slots_len > 0) slot = porf_gc_native_root_free_slots[--porf_gc_native_root_free_slots_len];
    else slot = porf_gc_native_roots_len++;
  porf_gc_native_roots[slot].value = value;
  porf_gc_native_roots[slot].type = type;
  porf_gc_native_root_active_pos[slot] = porf_gc_native_root_active_len;
  porf_gc_native_root_active[porf_gc_native_root_active_len++] = slot;
  return slot;
}

void porf_gc_native_root_remove(i32 slot) {
  if (slot < 0 || slot >= porf_gc_native_roots_len) return;
  if (porf_gc_native_roots[slot].type == ${TYPES.undefined}) return;
  porf_gc_native_roots[slot].value = 0;
  porf_gc_native_roots[slot].type = ${TYPES.undefined};
  porf_gc_native_root_free_slots[porf_gc_native_root_free_slots_len++] = slot;
  const i32 pos = porf_gc_native_root_active_pos[slot];
  const i32 last_slot = porf_gc_native_root_active[--porf_gc_native_root_active_len];
  if (pos != porf_gc_native_root_active_len) {
    porf_gc_native_root_active[pos] = last_slot;
    porf_gc_native_root_active_pos[last_slot] = pos;
  }
  porf_gc_native_root_active_pos[slot] = -1;
}

static void porf_gc_mark_native_roots(void) {
  for (i32 i = 0; i < porf_gc_native_root_active_len; i++) {
    const i32 slot = porf_gc_native_root_active[i];
    porf_gc_mark_js(porf_gc_native_roots[slot].value, porf_gc_native_roots[slot].type);
  }
}

static void porf_gc_mark_array_entries(i32 entries, u32 len) {
  const jsbits* arr = (const jsbits*)(MEM + entries);
  const u32 heap_base = porf_heap_base;
  for (u32 i = 0; i < len; i++) {
    const jsbits b = arr[i];
    if ((b & JV_PATTERN) != JV_PATTERN) continue;
    const i32 t = (i32)((b >> 43) & 0xFFu);
    if (t <= ${TYPES.boolean}) continue;
    const u32 ptr = (u32)b;
    if (t == ${TYPES.bigint}) {
      if (PORF_BIG_BOXED(b)) porf_gc_mark_js(porf_bits_to_f64(PORF_BIG_AT(ptr)), t);
      continue;
    }
    if (ptr == 0u) continue;
    if (ptr < heap_base && (t == ${TYPES.bytestring} || t == ${TYPES.string})) continue;
    porf_gc_mark_js((f64)ptr, t);
  }
}

static void porf_gc_mark_array_like(i32 body) {
  u32 len = *(u32*)(MEM + body);
  i32 entries = *(u32*)(MEM + body + 4);
  const u32 capacity = *(u32*)(MEM + body + 8);
  // those of static arrays are in the store, see __Porffor_object_underlying
  const u32 own = *(u32*)(MEM + body + 12);
${tables ? `  // what follows it is not for its sake
  if (own == 1u) {
    if (entries != body + 16) porf_gc_mark_body(entries);
    porf_gc_push(&porf_gc_replaced, (u32)body);
    return;
  }
` : ''}  if (own >= porf_heap_base && porf_gc_is_block_start((i32)own)) porf_gc_mark_js((f64)own, ${TYPES.object});
  if (len > capacity) len = capacity;
  if (entries == body + 16) {
    if (porf_gc_is_block_start(body)) {
      const u32 block_size = porf_gc_block_size(body);
      const u32 max_len = block_size >= 16u ? (block_size - 16u) / 8u : 0u;
      if (len > max_len) len = max_len;
    } else if (!porf_gc_static_range(body, 16ull + (u64)len * 8ull)) return;
    porf_gc_mark_array_entries(entries, len);
    return;
  }
  if (porf_gc_is_block_start(entries)) {
    const u32 max_len = porf_gc_block_size(entries) / 8u;
    if (len > max_len) len = max_len;
    porf_gc_mark_body(entries);
    porf_gc_set_kind(entries, PORF_GC_KIND_ARRAY_ENTRIES);
    porf_gc_mark_array_entries(entries, len);
    return;
  }
  if (porf_gc_in_static(entries)) {
    if (!porf_gc_static_range(entries, (u64)len * 8ull)) return;
    porf_gc_mark_array_entries(entries, len);
  }
}

static void porf_gc_mark_jsbits(jsbits bits) {
  const jsval v = { bits };
  if (porf_gc_type_can_reference(porf_jv_type(v))) porf_gc_mark_js(porf_gc_val(v), porf_jv_type(v));
}

${promises ? `static void porf_gc_mark_promise_job(u32 job) {
  if (PORF_PROMISE(job)->job == PORF_JOB_CORO) porf_gc_mark_coro(job);
    else porf_gc_mark_js((f64)job, ${TYPES.promise});
}

static void porf_gc_mark_promise_jobs(void) {
  porf_gc_mark_jsbits(porf_async_context);
  for (const u32* job = porf_jobs.next; job != porf_jobs.end; job++) {
    porf_gc_mark_promise_job(*job);
    porf_gc_mark_jsbits(PORF_PROMISE(*job)->result);
  }
  for (u32 i = porf_promise_unhandled_head; i < porf_promise_unhandled_len; i++) porf_gc_mark_js((f64)porf_promise_unhandled[i], ${TYPES.promise});
}

// jobs waiting for a promise are its own: they have no card for next
static void porf_gc_mark_promise_body(i32 body) {
  const porf_promise* const a = PORF_PROMISE((u32)body);
  porf_gc_mark_jsbits(a->result);
  if (a->job != 0) {
    porf_gc_mark_jsbits(a->context);
    if (a->handler != 0) porf_gc_mark_js((f64)a->handler, a->job >= PORF_JOB_ELEMENT ? ${TYPES.promise} : ${TYPES.function});
  }
  const u32 last = a->waiting;
  if (last == 0) return;
  for (u32 job = PORF_PROMISE(last)->next;; job = PORF_PROMISE(job)->next) {
    porf_gc_mark_promise_job(job);
    if (job == last) return;
  }
}

` : ''}static int porf_gc_should_rescan_marked_body(i32 body, i32 type) {
  switch (type) {
    case ${TYPES.object}:
      return !porf_gc_has_marked_type(body, type) && porf_gc_object_shape_valid(body);
    case ${TYPES.array}:
      return !porf_gc_has_marked_type(body, type) && porf_gc_array_like_shape_valid(body);
    case ${TYPES.promise}:
      return !porf_gc_has_marked_type(body, type);
    case ${TYPES.__porffor_closureenv}:
    case ${TYPES.function}:
    case ${TYPES.map}:
    case ${TYPES.set}:
    case ${TYPES.weakmap}:
    case ${TYPES.weakset}:
    case ${TYPES.__porffor_generator}:
    case ${TYPES.__porffor_asyncgenerator}:
    case ${TYPES.symbol}:
    case ${TYPES.weakref}:
    case ${TYPES.error}:
    case ${TYPES.aggregateerror}:
    case ${TYPES.typeerror}:
    case ${TYPES.referenceerror}:
    case ${TYPES.syntaxerror}:
    case ${TYPES.rangeerror}:
    case ${TYPES.evalerror}:
    case ${TYPES.urierror}:
    case ${TYPES.suppressederror}:
    case ${TYPES.disposablestack}:
    case ${TYPES.asyncdisposablestack}:
    case ${TYPES.finalizationregistry}:
    case ${TYPES.regexp}:
    case ${TYPES.dataview}:
    case ${TYPES.uint8clampedarray}:
    case ${TYPES.uint8array}:
    case ${TYPES.int8array}:
    case ${TYPES.uint16array}:
    case ${TYPES.int16array}:
    case ${TYPES.uint32array}:
    case ${TYPES.int32array}:
    case ${TYPES.float16array}:
    case ${TYPES.float32array}:
    case ${TYPES.float64array}:
    case ${TYPES.bigint64array}:
    case ${TYPES.biguint64array}:
      return !porf_gc_has_marked_type(body, type);
  }
  return 0;
}

static void porf_gc_scan_typed(u32 body, u32 from, u32 to);
static void porf_gc_mark_typed_roots(void);
static void porf_gc_scan_body(i32 body, i32 type) {
  switch (type) {
    case ${TYPES.__porffor_typed}:
      porf_gc_scan_typed((u32)body, (u32)body, 0xFFFFFFFFu);
      break;
    case ${TYPES.__porffor_closureenv}: {
      const u32 parent = *(u32*)(MEM + body);
      if (parent != 0) porf_gc_mark_js((f64)parent, ${TYPES.__porffor_closureenv});
      const u32 count = *(u32*)(MEM + body + 4);
      for (u32 i = 0; i < count; i++) porf_gc_mark_jsbits(*(jsbits*)(MEM + body + 8u + i * 8u));
      break;
    }
    case ${TYPES.object}: {
      const i32 proto = *(u32*)(MEM + body + 8);
      const i32 proto_type = *(u8*)(MEM + body + 5);
      if (proto != 0 || proto_type != ${TYPES.undefined}) porf_gc_mark_js((f64)proto, proto_type);
      const int shaped = *(u16*)(MEM + body + 6) != 0;
      u32 size = shaped ? *(u16*)(MEM + body) : *(u32*)(MEM + body);
      const i32 entries = *(u32*)(MEM + body + 12);
      if (entries != 0 && entries != body + 16) {
        porf_gc_mark_body(entries);
        porf_gc_set_kind(entries, shaped ? PORF_GC_KIND_OBJECT_VALUES : PORF_GC_KIND_OBJECT_ENTRIES);
        if (porf_gc_is_block_start(entries)) {
          const u32 max_size = shaped ? porf_gc_values_slots(porf_gc_block_size(entries)) : porf_gc_block_size(entries) / 20u;
          if (size > max_size) size = max_size;
        }
      }
      if (shaped) porf_gc_scan_object_values_range(entries, 0, size);
        else porf_gc_scan_object_entries_range(entries, 0, size);
      break;
    }
    case ${TYPES.array}:
      porf_gc_mark_array_like(body);
      break;
    case ${TYPES.__porffor_rope}: {
      const u32 buf = *(u32*)(MEM + body + 4), flat = *(u32*)(MEM + body + 8);
      porf_gc_mark_body(buf);
      if (flat != 0) porf_gc_mark_js((f64)flat, *(u32*)(MEM + buf + 8) ? ${TYPES.string} : ${TYPES.bytestring});
      break;
    }
${promises ? `    case ${TYPES.promise}:
      porf_gc_mark_promise_body(body);
      break;
` : ''}    case ${TYPES.__porffor_generator}:
    case ${TYPES.__porffor_asyncgenerator}:
      porf_gc_scan_coro(body);
      break;
    case ${TYPES.function}: {
      const u32 env = *(u32*)(MEM + body + 4), props = *(u32*)(MEM + body + 8);
      if (env != 0) porf_gc_mark_js((f64)env, ${TYPES.__porffor_closureenv});
      if (props != 0) porf_gc_mark_js((f64)props, ${TYPES.object});
      break;
    }
    case ${TYPES.map}:
    case ${TYPES.set}: {
      const i32 keys = *(u32*)(MEM + body);
      const i32 vals = *(u32*)(MEM + body + 4);
      const i32 buckets = *(u32*)(MEM + body + 8);
      if (keys != 0) porf_gc_mark_js((f64)keys, ${TYPES.array});
      if (vals != 0) porf_gc_mark_js((f64)vals, ${TYPES.array});
      if (buckets != 0) porf_gc_mark_body(buckets);
      break;
    }
    case ${TYPES.weakmap}:
    case ${TYPES.weakset}: {
      const i32 keys = *(u32*)(MEM + body);
      const i32 vals = *(u32*)(MEM + body + 4);
      const i32 buckets = *(u32*)(MEM + body + 8);
      porf_gc_push(&porf_gc_weakmaps, (u32)body);
      porf_gc_mark_weak_array(keys);
      porf_gc_mark_weak_array(vals);
      if (buckets != 0) porf_gc_mark_body(buckets);
      break;
    }
    case ${TYPES.weakref}:
      porf_gc_push(&porf_gc_weakrefs, (u32)body);
      break;
    case ${TYPES.finalizationregistry}:
      porf_gc_scan_registry(body);
      break;
    case ${TYPES.symbol}: {
      const jsval v = porf_unpack(*(jsbits*)(MEM + body));
      porf_gc_mark_js(porf_gc_val(v), porf_jv_type(v));
      break;
    }
    case ${TYPES.error}:
    case ${TYPES.aggregateerror}:
    case ${TYPES.typeerror}:
    case ${TYPES.referenceerror}:
    case ${TYPES.syntaxerror}:
    case ${TYPES.rangeerror}:
    case ${TYPES.evalerror}:
    case ${TYPES.urierror}:
    case ${TYPES.suppressederror}:
    case ${TYPES.disposablestack}:
    case ${TYPES.asyncdisposablestack}: {
      const jsval v = porf_unpack(*(jsbits*)(MEM + body));
      porf_gc_mark_js(porf_gc_val(v), porf_jv_type(v));
      break;
    }
    case ${TYPES.regexp}: {
      porf_gc_mark_js((f64)(*(u32*)(MEM + body)), ${TYPES.bytestring});
      const i32 re_blob = *(u32*)(MEM + body + 12);
      if (re_blob != 0) porf_gc_mark_body(re_blob);
      const i32 re_names = *(u32*)(MEM + body + 16);
      if (re_names != 0) porf_gc_mark_js((f64)re_names, ${TYPES.array});
      break;
    }
    case ${TYPES.dataview}: {
      const i32 ptr = *(u32*)(MEM + body + 4);
      const i32 byte_offset = *(u32*)(MEM + body + 8);
      const i32 buffer = ptr - byte_offset - 4;
      if (ptr != 0) porf_gc_mark_body(buffer);
      break;
    }
    case ${TYPES.uint8clampedarray}:
    case ${TYPES.uint8array}:
    case ${TYPES.int8array}:
    case ${TYPES.uint16array}:
    case ${TYPES.int16array}:
    case ${TYPES.uint32array}:
    case ${TYPES.int32array}:
    case ${TYPES.float16array}:
    case ${TYPES.float32array}:
    case ${TYPES.float64array}:
    case ${TYPES.bigint64array}:
    case ${TYPES.biguint64array}: {
      const i32 ptr = *(u32*)(MEM + body + 4);
      const u32 own = *(u32*)(MEM + body + 12);
      if (ptr != 0) porf_gc_mark_body(ptr - *(u32*)(MEM + body + 8) - 4);
      if (own != 0) porf_gc_mark_js((f64)own, ${TYPES.object});
      break;
    }
  }
}

static void porf_gc_mark_js_now(f64 value, i32 type) {
  // proxies ([ target, handler ]) and builtin iterators are arrays
  if (type == ${TYPES.proxy}${ITERATOR_TYPES.map(x => ` || type == ${x}`).join('')}) type = ${TYPES.array};
  switch (type) {
    case ${TYPES.undefined}:
    case ${TYPES.number}:
    case ${TYPES.boolean}:
      return;
  }
  const i32 body = porf_gc_value_body(value, type);
  if (body == 0) return;
${promises ? `  // what functions have there can be the promise they settle
  if (type == ${TYPES.__porffor_closureenv} && (u32)body >= porf_heap_base && porf_gc_kinds[porf_gc_gran(body)] == ${TYPES.promise}) type = ${TYPES.promise};
` : ''}\
  // everything static with a layout is a root
  if (type == ${TYPES.__porffor_typed} || type == ${TYPES.__porffor_closureenv} && (u32)body >= porf_heap_base && porf_gc_kinds[porf_gc_gran(body)] == ${TYPES.__porffor_typed}) {
    if (porf_gc_mark_body(body)) porf_gc_enqueue_mark(body, ${TYPES.__porffor_typed});
    return;
  }
  // static strings hold no references and are never freed
  if ((u32)body < porf_heap_base && (type == ${TYPES.bytestring} || type == ${TYPES.string})) return;
  if (body > 0 && (u32)body >= porf_heap_base && (u32)body < porf_heap_top) {
    const u32 g = porf_gc_gran(body);
    u64* const mw = porf_gc_meta + porf_gc_widx(g);
    const u64 bit = 1ull << (g & 63u);
    if ((mw[PORF_GC_B_ALLOC] & bit) != 0ull) {
      if (porf_gc_minor_mode && (mw[PORF_GC_B_YOUNG] & bit) == 0ull) return;
      if ((mw[PORF_GC_B_MARK] & bit) != 0ull) {
        if (porf_gc_kinds[g] == (u8)type) {
          porf_gc_scan_young_seen |= porf_gc_minor_mode;
          return;
        }
        if (type == ${TYPES.object} && !porf_gc_object_shape_valid(body)) return;
        porf_gc_scan_young_seen |= porf_gc_minor_mode;
        if (porf_gc_should_rescan_marked_body(body, type)) {
          porf_gc_set_marked_type(body, type);
          porf_gc_enqueue_mark(body, type);
        }
        return;
      }
      if (type == ${TYPES.object} && !porf_gc_object_shape_valid(body)) return;
      porf_gc_scan_young_seen |= porf_gc_minor_mode;
      mw[PORF_GC_B_MARK] |= bit;
      // one that grows goes on with that
      if ((type == ${TYPES.bytestring} || type == ${TYPES.string}) && PORF_STR_ROOM((u32)body) < 32u) return;
      porf_gc_set_marked_type(body, type);
      // leaf types hold no references to scan
      if (type == ${TYPES.bytestring} || type == ${TYPES.string} || type == ${TYPES.bigint} ||
          type == ${TYPES.date} || type == ${TYPES.arraybuffer} || type == ${TYPES.sharedarraybuffer} ||
          type == ${TYPES.numberobject} || type == ${TYPES.booleanobject}) return;
      porf_gc_enqueue_mark(body, type);
      return;
    }
  }
  if (!porf_gc_in_static(body)) return;
  switch (type) {
    case ${TYPES.object}:
      if (!porf_gc_object_shape_valid(body)) return;
      break;
    case ${TYPES.array}:
      if (!porf_gc_array_like_shape_valid(body)) return;
      break;
    case ${TYPES.promise}:
      return;
    case ${TYPES.__porffor_generator}:
    case ${TYPES.__porffor_asyncgenerator}:
      return;
    case ${TYPES.string}:
    case ${TYPES.bytestring}:
    case ${TYPES.function}:
    case ${TYPES.bigint}:
    case ${TYPES.symbol}:
    case ${TYPES.regexp}:
    case ${TYPES.date}:
    case ${TYPES.map}:
    case ${TYPES.set}:
    case ${TYPES.weakmap}:
    case ${TYPES.weakset}:
    case ${TYPES.weakref}:
    case ${TYPES.error}:
    case ${TYPES.aggregateerror}:
    case ${TYPES.typeerror}:
    case ${TYPES.referenceerror}:
    case ${TYPES.syntaxerror}:
    case ${TYPES.rangeerror}:
    case ${TYPES.evalerror}:
    case ${TYPES.urierror}:
    case ${TYPES.suppressederror}:
    case ${TYPES.disposablestack}:
    case ${TYPES.asyncdisposablestack}:
    case ${TYPES.finalizationregistry}:
      break;
    default:
      return;
  }
  if (!porf_gc_mark_static(body, type)) return;
  porf_gc_enqueue_mark(body, type);
}

// once the heap outgrows the caches, edges wait in a ring while their mark bits, kind and header are prefetched
#define PORF_GC_RING 16u
#ifdef __TINYC__
#define porf_gc_prefetch(p) ((void)(p))
#else
#define porf_gc_prefetch(p) __builtin_prefetch(p)
#endif
struct porf_gc_ring_item { f64 value; i32 type; };
static struct porf_gc_ring_item porf_gc_ring[PORF_GC_RING];
static u32 porf_gc_ring_head = 0, porf_gc_ring_len = 0;
static int porf_gc_prefetching = 0;
static void porf_gc_mark_js(f64 value, i32 type) {
  if (!porf_gc_prefetching) {
    porf_gc_mark_js_now(value, type);
    return;
  }
  const i32 body = porf_gc_value_body(value, type);
  if (body == 0) return;
  if ((u32)body < porf_heap_base && (type == ${TYPES.bytestring} || type == ${TYPES.string})) return;
  if (body > 0 && (u32)body >= porf_heap_base && (u32)body < porf_heap_top) {
    const u32 g = porf_gc_gran(body);
    porf_gc_prefetch(porf_gc_meta + porf_gc_widx(g));
    porf_gc_prefetch(porf_gc_kinds + g);
    porf_gc_prefetch(MEM + body);
  }
  if (porf_gc_ring_len == PORF_GC_RING) {
    const struct porf_gc_ring_item item = porf_gc_ring[porf_gc_ring_head];
    porf_gc_ring[porf_gc_ring_head] = (struct porf_gc_ring_item){ value, type };
    porf_gc_ring_head = (porf_gc_ring_head + 1u) & (PORF_GC_RING - 1u);
    porf_gc_mark_js_now(item.value, item.type);
    return;
  }
  porf_gc_ring[(porf_gc_ring_head + porf_gc_ring_len++) & (PORF_GC_RING - 1u)] = (struct porf_gc_ring_item){ value, type };
}
// looked at a little after they leave the queue, fetched in between
#define PORF_GC_AHEAD 8u
static void porf_gc_drain_mark_queue(void) {
  u32 ahead[PORF_GC_AHEAD] = { 0 }, at = 0, waiting = 0;
  for (;;) {
    if (porf_gc_mark_queue_len > 0) {
      const struct porf_gc_mark_item item = porf_gc_mark_queue[--porf_gc_mark_queue_len];
      if (item.type != ${TYPES.__porffor_typed}) porf_gc_scan_body((i32)item.body, item.type);
      else if (!porf_gc_prefetching) porf_gc_scan_typed(item.body, item.body, 0xFFFFFFFFu);
      else {
        porf_gc_prefetch(MEM + item.body);
        const u32 body = ahead[at];
        ahead[at] = item.body;
        at = (at + 1u) & (PORF_GC_AHEAD - 1u);
        if (body != 0) porf_gc_scan_typed(body, body, 0xFFFFFFFFu); else waiting++;
      }
    } else if (waiting > 0) {
      const u32 body = ahead[at];
      ahead[at] = 0;
      at = (at + 1u) & (PORF_GC_AHEAD - 1u);
      if (body != 0) { waiting--; porf_gc_scan_typed(body, body, 0xFFFFFFFFu); }
    } else if (porf_gc_ring_len > 0) {
      const struct porf_gc_ring_item item = porf_gc_ring[porf_gc_ring_head];
      porf_gc_ring_head = (porf_gc_ring_head + 1u) & (PORF_GC_RING - 1u);
      porf_gc_ring_len--;
      porf_gc_mark_js_now(item.value, item.type);
    } else break;
  }
}

static void porf_gc_scan_object_entries_range(i32 entries, u32 from, u32 to) {
  for (u32 i = from; i < to; i++) {
    const i32 entry = entries + (i32)(i * 20u);
    const i32 key_type = *(u8*)(MEM + entry + 18);
    const u32 key = *(u32*)(MEM + entry + 4);
    if (key >= porf_heap_base && porf_gc_type_can_reference(key_type)) porf_gc_mark_js((f64)key, key_type);
    const u8 flags = *(u8*)(MEM + entry + 16);
    if ((flags & 1u) != 0u) {
      const u32 get = *(u32*)(MEM + entry + 8);
      const u32 set = *(u32*)(MEM + entry + 12);
      if (get != 0) porf_gc_mark_js((f64)get, ${TYPES.function});
      if (set != 0) porf_gc_mark_js((f64)set, ${TYPES.function});
    } else {
      // what the index behind them has there never looks like one
      const jsbits b = porf_load_un_u64(MEM + entry + 8);
      if ((b & JV_PATTERN) == JV_PATTERN && (u32)b != 0u && (u32)(b >> 43 & 255u) > ${TYPES.boolean}) porf_gc_mark_jsbits(b);
    }
  }
}

static u32 porf_gc_values_slots(u32 bytes) { return bytes / 8u; }

static void porf_gc_scan_object_values_range(i32 values, u32 from, u32 to) {
  const jsbits* const all = (const jsbits*)(MEM + (u32)values);
  for (u32 i = from; i < to; i++) {
    const jsbits b = all[i];
    if ((b & JV_PATTERN) != JV_PATTERN) continue;
    const u32 type = (u32)(b >> 43) & 255u, ptr = (u32)b;
    if (type <= ${TYPES.boolean} || ptr == 0u) continue;
    if (type == 255u) {
      porf_gc_mark_body((i32)ptr);
      const u32 get = *(const u32*)(MEM + ptr), set = *(const u32*)(MEM + ptr + 4u);
      if (get != 0) porf_gc_mark_js((f64)get, ${TYPES.function});
      if (set != 0) porf_gc_mark_js((f64)set, ${TYPES.function});
    } else porf_gc_mark_jsbits(b);
  }
}

static void porf_gc_scan_object_values(i32 values) {
  if (!porf_gc_is_block_start(values)) return;
  porf_gc_scan_object_values_range(values, 0, porf_gc_values_slots(porf_gc_block_size(values)));
}

// collected keys leave what is known by address, static ones stay
static void porf_gc_clean_keys(void) {
  if (!porf_keys_young) return;
  porf_keys_young = 0;
  for (u32 i = 0; i < 2048u; i++) {
    porf_key_slot* const s = &porf_key_slots[i];
    if ((s->a & 65535u) == PORF_KEY_ADDRESS && s->a >> 32 >= porf_heap_base) s->a = s->b = 0u;
  }
  for (u32 i = 0; i < 1024u; i++) if ((u32)porf_key_spots[i].who >= porf_heap_base) porf_key_spots[i].who = 0u;
}

// shapes live forever, minor collections skip the first *old
static void porf_gc_mark_shapes(i32 table, i32 count, i32* old) {
  if (table == 0) return;
#ifdef PORF_IC_SITES
  // shapes don't keep the prototype they stand for, another can get its memory
  if (!porf_gc_minor_mode || porf_ic_young) porf_ic_forget(0);
#endif
  porf_gc_mark_raw(table);
  i32 i = porf_gc_minor_mode && *old > 4 ? *old : 4;
  if (porf_gc_promote) *old = count;
  for (; i < count; i++) {
    const i32 node = table + i * 24;
    porf_gc_mark_raw(*(u32*)(MEM + node + 8));
    porf_gc_mark_raw(*(u32*)(MEM + node + 12));
    const u32 key = *(u32*)(MEM + node + 16);
    const u8 key_type = *(u8*)(MEM + node + 21);
    if (key >= porf_heap_base && porf_gc_type_can_reference(key_type)) porf_gc_mark_js((f64)key, key_type);
  }
}

static void porf_gc_scan_object_entries(i32 entries) {
  if (!porf_gc_is_block_start(entries)) return;
  const u32 bytes = porf_gc_block_size(entries);
  u32 count = bytes / 20u;
  // 16 to 32768 entries, their key index follows, 5 bytes each (see indexedCapacity)
  if (bytes >= 400u && bytes < 65536u * 20u) for (count = 16; count < 32768u && count * 50u <= bytes;) count *= 2u;
  porf_gc_scan_object_entries_range(entries, 0, count);
}

// minors skip the promoted prefix (entries are in creation order), returns whether anything new was marked
static int porf_gc_mark_underlying_store(i32 body) {
  if (!porf_gc_is_block_start(body)) return 0;
  porf_gc_mark_body(body);
  porf_gc_set_kind(body, PORF_GC_KIND_UNDERLYING_STORE);

  const u32 len = *(u32*)(MEM + body);
  u32 start = 0;
  if (porf_gc_minor_mode) {
    u32 p = porf_gc_underlying_old <= len ? porf_gc_underlying_old : 0u;
    while (p < len) {
      const i32 underlying = *(u32*)(MEM + body + 8 + (i32)(p * 16u) + 8);
      if (underlying <= 0 || porf_gc_bit(PORF_GC_B_YOUNG, porf_gc_gran(underlying)) != 0u) break;
      p++;
    }
    porf_gc_underlying_old = p;
    start = p;
  }
  int changed, any = 0;
  do {
    changed = 0;
    for (u32 i = start; i < len; i++) {
      const i32 base = body + 8 + (i32)(i * 16u);
      const jsval original = porf_unpack(*(jsbits*)(MEM + base));
      const i32 underlying = *(u32*)(MEM + base + 8);

      if (!porf_gc_in_static(porf_gc_value_body(porf_gc_val(original), porf_jv_type(original))) && !porf_gc_is_marked_js(porf_gc_val(original), porf_jv_type(original))) continue;
      if (underlying == 0) continue;

      const int marked_before = porf_gc_is_marked_js((f64)(u32)underlying, ${TYPES.object});
      porf_gc_mark_js_now((f64)(u32)underlying, ${TYPES.object});
      if (!marked_before && porf_gc_is_marked_js((f64)(u32)underlying, ${TYPES.object})) changed = 1;
    }

    if (changed) porf_gc_drain_mark_queue();
    any |= changed;
  } while (changed);
  return any;
}

// drops entries whose original died, returns whether any were removed
static int porf_gc_compact_underlying_store(i32 body) {
  if (!porf_gc_is_block_start(body)) return 1;
  const u32 len = *(u32*)(MEM + body);
  const u32 start = porf_gc_minor_mode ? porf_gc_underlying_old : 0u;
  u32 out = start;
  for (u32 i = start; i < len; i++) {
    const i32 base = body + 8 + (i32)(i * 16u);
    const jsval original = porf_unpack(*(jsbits*)(MEM + base));
    if (!porf_gc_in_static(porf_gc_value_body(porf_gc_val(original), porf_jv_type(original))) && !porf_gc_is_marked_js(porf_gc_val(original), porf_jv_type(original))) continue;

    if (out != i) {
      const i32 dst = body + 8 + (i32)(out * 16u);
      *(u64*)(MEM + dst) = *(u64*)(MEM + base);
      *(u32*)(MEM + dst + 8) = *(u32*)(MEM + base + 8);
      *(u32*)(MEM + dst + 12) = *(u32*)(MEM + base + 12);
    }

    out++;
  }

  *(u32*)(MEM + body) = out;
  // every survivor of a major collection is promoted by its sweep
  if (!porf_gc_minor_mode) porf_gc_underlying_old = out;
  return out != len;
}

static void porf_gc_scan_regex_cache(i32 cache) {
  while (cache != 0 && porf_gc_is_block_start(cache)) {
    porf_gc_mark_js((f64)(*(u32*)(MEM + cache + 4)), ${TYPES.bytestring});
    porf_gc_mark_js((f64)(*(u32*)(MEM + cache + 8)), ${TYPES.bytestring});
    const i32 cache_blob = *(u32*)(MEM + cache + 12);
    if (cache_blob != 0) porf_gc_mark_body(cache_blob);
    const i32 cache_names = *(u32*)(MEM + cache + 16);
    if (cache_names != 0) porf_gc_mark_js((f64)cache_names, ${TYPES.array});
    cache = *(u32*)(MEM + cache);
  }
}

static void porf_gc_mark_regex_cache(i32 cache) {
  for (i32 entry = cache; entry != 0 && porf_gc_is_block_start(entry); entry = *(u32*)(MEM + entry)) {
    porf_gc_mark_body(entry);
    porf_gc_set_kind(entry, PORF_GC_KIND_REGEX_CACHE);
  }
  // scanning walks the rest of the chain itself
  porf_gc_scan_regex_cache(cache);
}

static void porf_gc_scan_kind_block(i32 body) {
  if (!porf_gc_is_block_start(body)) return;
  const u32 kind = porf_gc_kind(body);
  switch (kind) {
    case PORF_GC_KIND_OBJECT_ENTRIES:
      porf_gc_scan_object_entries(body);
      break;
    case PORF_GC_KIND_OBJECT_VALUES:
      porf_gc_scan_object_values(body);
      break;
    case PORF_GC_KIND_ARRAY_ENTRIES:
      porf_gc_mark_array_entries(body, porf_gc_block_size(body) / 8u);
      break;
    case PORF_GC_KIND_FUNCTION: {
      const u32 env = *(u32*)(MEM + body + 4), props = *(u32*)(MEM + body + 8);
      if (env != 0) porf_gc_mark_js((f64)env, ${TYPES.__porffor_closureenv});
      if (props != 0) porf_gc_mark_js((f64)props, ${TYPES.object});
      break;
    }
    // weak, only porf_gc_mark_underlying_stores marks its entries: a stray reference must not keep every key alive
    case PORF_GC_KIND_UNDERLYING_STORE:
      break;
    case PORF_GC_KIND_REGEX_CACHE:
      porf_gc_scan_regex_cache(body);
      break;
    case PORF_GC_KIND_CORO:
      porf_gc_scan_coro(body);
      break;
${frames ? `    case PORF_GC_KIND_FRAME:
      porf_gc_cons_scan_range((const u64*)(MEM + body), (const u64*)(MEM + body + porf_gc_block_size(body)));
      break;
` : ''}    default:
      if (kind >= 1u && kind <= 195u) porf_gc_scan_body(body, (i32)kind);
      break;
  }
}

static i32 porf_gc_array_entries_shallow(i32 arr, u32* len_out) {
  if (arr == 0) { *len_out = 0; return 0; }
  u32 len = *(u32*)(MEM + arr);
  const i32 entries = *(u32*)(MEM + arr + 4);
  const u32 capacity = *(u32*)(MEM + arr + 8);
  if (len > capacity) len = capacity;
  if (entries != arr + 16) porf_gc_mark_body(entries);
  *len_out = len;
  return entries;
}

// a minor gc starts a weakmap at its first entry that may be young
static inline u32 porf_gc_weakmap_from(i32 body, u32 len) {
  const u32 from = porf_gc_minor_mode ? *(u32*)(MEM + body + 20) : 0u;
  return from < len ? from : len;
}

// only weakmaps and weaksets trace their arrays, card scans skip them
static void porf_gc_mark_weak_array(i32 arr) {
  if (arr == 0) return;
  porf_gc_mark_body(arr);
  porf_gc_set_kind(arr, PORF_GC_KIND_WEAK);
  const i32 entries = *(u32*)(MEM + arr + 4);
  if (entries != arr + 16) {
    // marked here so the card is kept while they are young
    porf_gc_mark_body(entries);
    porf_gc_set_kind(entries, PORF_GC_KIND_WEAK);
  }
}

// static objects and functions are never collected
static PORF_NOINLINE int porf_gc_weak_alive(jsval v) {
  return porf_gc_in_static(porf_gc_value_body(porf_gc_val(v), porf_jv_type(v))) || porf_gc_is_marked_js(porf_gc_val(v), porf_jv_type(v));
}

static int porf_gc_mark_weakmap_values_once(void) {
  int changed = 0;
  for (i32 w = 0; w < porf_gc_weakmaps.len; w++) {
    const i32 body = (i32)porf_gc_weakmaps.items[w];
    if (!porf_gc_is_block_start(body)) continue;
    const i32 keys = *(u32*)(MEM + body);
    const i32 vals = *(u32*)(MEM + body + 4);
    u32 keys_len = 0, vals_len = 0;
    const i32 keys_entries = porf_gc_array_entries_shallow(keys, &keys_len);
    const i32 vals_entries = porf_gc_array_entries_shallow(vals, &vals_len);
    const u32 len = keys_len < vals_len ? keys_len : vals_len;
    for (u32 i = porf_gc_weakmap_from(body, len); i < len; i++) {
      const jsbits key_bits = *(jsbits*)(MEM + keys_entries + ((u64)i << 3));
      if (key_bits == 0xffffffffffffffffull) continue;
      if (!porf_gc_weak_alive(porf_unpack(key_bits))) continue;
      const jsval val = (jsval){ *(jsbits*)(MEM + vals_entries + ((u64)i << 3)) };
      const int marked_before = porf_gc_is_marked_js(porf_gc_val(val), porf_jv_type(val));
      porf_gc_mark_js_now(porf_gc_val(val), porf_jv_type(val));
      if (!marked_before && porf_gc_is_marked_js(porf_gc_val(val), porf_jv_type(val))) changed = 1;
    }
  }
  return changed;
}

static int porf_gc_young_value(jsval v) {
  if (!porf_gc_type_can_reference(porf_jv_type(v))) return 0;
  const i32 body = porf_gc_value_body(porf_gc_val(v), porf_jv_type(v));
  return (u32)body >= porf_heap_base && porf_gc_is_block_start(body) && porf_gc_bit(PORF_GC_B_YOUNG, porf_gc_gran(body)) != 0u;
}
static void porf_gc_sweep_weakmaps(void) {
  for (i32 w = 0; w < porf_gc_weakmaps.len; w++) {
    const i32 body = (i32)porf_gc_weakmaps.items[w];
    if (!porf_gc_is_block_start(body)) continue;
    const i32 keys = *(u32*)(MEM + body);
    const i32 vals = *(u32*)(MEM + body + 4);
    u32 keys_len = 0, vals_len = 0;
    const i32 keys_entries = porf_gc_array_entries_shallow(keys, &keys_len);
    const i32 vals_entries = porf_gc_array_entries_shallow(vals, &vals_len);
    // weaksets have no values
    const u32 len = vals == 0 || keys_len < vals_len ? keys_len : vals_len;
    for (u32 i = porf_gc_weakmap_from(body, len); i < len; i++) {
      const i32 key_ptr = keys_entries + (i32)((u64)i << 3);
      const jsbits key_bits = *(jsbits*)(MEM + key_ptr);
      if (key_bits == 0xffffffffffffffffull) continue;
      if (porf_gc_weak_alive(porf_unpack(key_bits))) continue;
      *(jsbits*)(MEM + key_ptr) = 0xffffffffffffffffull;
      if (vals != 0) *(jsbits*)(MEM + vals_entries + ((u64)i << 3)) = JV_UNDEFINED_BITS;
      *(u32*)(MEM + body + 16) += 1u;
    }
    // young keys and values are only seen through the weakmap, so the next minor gc revisits it from the first
    u32 first_young = len;
    if (porf_gc_minor_mode) for (u32 i = porf_gc_weakmap_from(body, len); i < len; i++) {
      const jsbits key_bits = *(jsbits*)(MEM + keys_entries + ((u64)i << 3));
      if (key_bits == 0xffffffffffffffffull) continue;
      if (porf_gc_young_value(porf_unpack(key_bits)) || (vals != 0 && porf_gc_young_value((jsval){ *(jsbits*)(MEM + vals_entries + ((u64)i << 3)) }))) {
        first_young = i;
        porf_gc_cards[(u32)body >> 9] = 1;
        break;
      }
    }
    *(u32*)(MEM + body + 20) = first_young;
  }
}

// weakref targets used in the current job stay alive
static jsbits* porf_weak_kept = NULL;
static i32 porf_weak_kept_len = 0, porf_weak_kept_cap = 0;
static u32 porf_weak_job = 1;
${st}void porf_weak_keep(u32 ref) {
  if (*(u32*)(MEM + ref + 8) == porf_weak_job) return;
  *(u32*)(MEM + ref + 8) = porf_weak_job;
  if (porf_weak_kept_len == porf_weak_kept_cap) {
    porf_weak_kept_cap = porf_weak_kept_cap == 0 ? 64 : porf_weak_kept_cap * 2;
    porf_weak_kept = realloc(porf_weak_kept, (size_t)porf_weak_kept_cap * sizeof(jsbits));
    if (!porf_weak_kept) abort();
  }
  porf_weak_kept[porf_weak_kept_len++] = *(jsbits*)(MEM + ref);
}
${st}void porf_weak_job_end(void) {
  porf_weak_kept_len = 0;
  porf_weak_job++;
}
static void porf_gc_mark_weak_kept(void) {
  for (i32 i = 0; i < porf_weak_kept_len; i++) porf_gc_mark_jsbits(porf_weak_kept[i]);
}

// a weakref is never older than its target
static void porf_gc_clear_weakrefs(void) {
  for (i32 i = 0; i < porf_gc_weakrefs.len; i++) {
    jsbits* const target = (jsbits*)(MEM + porf_gc_weakrefs.items[i]);
    if (!porf_gc_weak_alive(porf_unpack(*target))) *target = JV_UNDEFINED_BITS;
  }
}

// minor gcs start at the first cell that may be young
static inline u32 porf_gc_registry_from(i32 body) {
  return porf_gc_minor_mode ? *(u32*)(MEM + body + 4) : 1u;
}
static void porf_gc_scan_registry(i32 body) {
  const i32 cells = *(u32*)(MEM + body);
  porf_gc_mark_weak_array(cells);
  u32 len = 0;
  const jsbits* const entries = (const jsbits*)(MEM + porf_gc_array_entries_shallow(cells, &len));
  porf_gc_mark_jsbits(entries[0]);
  for (u32 i = porf_gc_registry_from(body); i < len; i += 3u) porf_gc_mark_jsbits(entries[i + 1u]);
  porf_gc_push(&porf_gc_registries, (u32)body);
}
static void porf_gc_sweep_registries(void) {
  for (i32 r = 0; r < porf_gc_registries.len; r++) {
    const i32 body = (i32)porf_gc_registries.items[r];
    u32 len = 0;
    jsbits* const entries = (jsbits*)(MEM + porf_gc_array_entries_shallow(*(u32*)(MEM + body), &len));
    int dead = 0;
    for (u32 i = porf_gc_registry_from(body); i < len; i += 3u) {
      if (entries[i] == 0xffffffffffffffffull) continue;
      if (!porf_gc_weak_alive(porf_unpack(entries[i + 2u]))) entries[i + 2u] = JV_UNDEFINED_BITS;
      if (porf_gc_weak_alive(porf_unpack(entries[i]))) continue;
      entries[i] = 0xffffffffffffffffull;
      dead = 1;
    }
    if (dead) porf_gc_push(&porf_gc_dead_registries, (u32)body);
    // survivors stay young when nothing is promoted
    if (porf_gc_promote) *(u32*)(MEM + body + 4) = len;
  }
}
static void porf_gc_mark_dead_registries(void) {
  for (i32 i = 0; i < porf_gc_dead_registries.len; i++) porf_gc_mark_js((f64)porf_gc_dead_registries.items[i], ${TYPES.finalizationregistry});
}
// a registry with cells to clean up, 0 when there are none
${st}u32 porf_finalization_take(void) {
  return porf_gc_dead_registries.len == 0 ? 0u : porf_gc_dead_registries.items[--porf_gc_dead_registries.len];
}

// weakmap values and underlying objects can each make the other reachable
static void porf_gc_process_weakmaps(void) {
  while (porf_gc_mark_weakmap_values_once() | porf_gc_mark_underlying_stores()) porf_gc_drain_mark_queue();
  porf_gc_sweep_weakmaps();
  porf_gc_clear_weakrefs();
  porf_gc_sweep_registries();
  porf_gc_compact_underlying_stores();
}

${tables ? `// replaced keys (see porf_table_replaced) lead to the next that are alive, without the entries deleted until then.
// else a stray reference to old ones would keep all since, of a map that is used as a queue without end
static void porf_gc_follow_replaced(void) {
  for (i32 r = 0; r < porf_gc_replaced.len; r++) {
    const u32 keys = porf_gc_replaced.items[r];
    jsbits* const list = (jsbits*)(MEM + *(u32*)(MEM + keys + 4));
    u32 next = *(u32*)(MEM + keys + 8);
    while (next != 0 && !porf_gc_is_marked_js((f64)next, ${TYPES.array})) {
      // the map is gone
      if (*(u32*)(MEM + next + 12) != 1u) { next = 0; break; }
      const jsbits* const then = (const jsbits*)(MEM + *(u32*)(MEM + next + 4));
      const u32 len = *(u32*)(MEM + keys), left = *(u32*)(MEM + next);
      u32 end = 0;
      for (u32 i = 0, k = 0; i < len; i++) {
        if (list[i] == ~0ull) continue;
        if (k < left && then[k] != ~0ull) end = i + 1;
          else list[i] = ~0ull;
        k++;
      }
      *(u32*)(MEM + keys) = end;
      next = *(u32*)(MEM + next + 8);
    }
    *(u32*)(MEM + keys + 8) = next;
    // the next ones can be young still
    if (porf_gc_minor_mode && !porf_gc_promote) porf_gc_cards[keys >> 9] = 1;
  }
}

` : ''}static void porf_gc_cons_candidate(u32 c);
static void porf_gc_cons_f64(f64 d) {
  if (d > 0.0 && d < 4294967296.0) {
    const i64 iv = (i64)d;
    if ((f64)iv == d) porf_gc_cons_candidate((u32)(u64)iv);
  }
}
static void porf_gc_cons_mark_block(i32 body) {
  if (!porf_gc_mark_body(body)) return;
  const u32 kind = porf_gc_kinds[porf_gc_gran(body)];
  if (kind != 0u) { porf_gc_scan_kind_block(body); return; }
  if (porf_gc_object_shape_valid(body)) { porf_gc_enqueue_mark(body, ${TYPES.object}); return; }
  if (porf_gc_array_like_shape_valid(body)) { porf_gc_enqueue_mark(body, ${TYPES.array}); return; }
  const u32 size = porf_gc_block_size(body);
  for (u32 off = 0; off + 4u <= size; off += 4u) porf_gc_cons_candidate(*(u32*)(MEM + body + off));
  for (u32 off = 0; off + 8u <= size; off += 8u) porf_gc_cons_f64(*(f64*)(MEM + body + off));
}
static void porf_gc_cons_candidate(u32 c) {
  if (c < porf_heap_low || c >= porf_heap_top) return;
  const u32 pg = c >> PORF_GC_SPAGE_SHIFT;
  const u8 k = porf_gc_page_kind[pg];
  u32 base;
  if (k == PORF_GC_PK_SMALL) {
    const u32 cls = porf_gc_pages[pg].cls;
    const u32 sa = porf_gc_chunk_start(pg);
    base = sa + ((c - sa) / cls) * cls;
  } else if (k == PORF_GC_PK_SPAN) {
    base = pg << PORF_GC_SPAGE_SHIFT;
  } else if (k == PORF_GC_PK_TAIL) {
    base = porf_gc_pages[pg].aux << PORF_GC_SPAGE_SHIFT;
  } else return;
  porf_gc_cons_mark_block((i32)base);
}
// a random number functions of the libraries leave on the stack
#ifdef __APPLE__
extern long __stack_chk_guard[8];
#endif
static u64 porf_gc_canary(void) {
#ifdef __APPLE__
  return (u64)__stack_chk_guard[0];
#elif defined(__linux__) && defined(__x86_64__) && !defined(__TINYC__)
  u64 x;
  __asm__("movq %%fs:40, %0" : "=r"(x));
  return x;
#else
  return 0;
#endif
}
static void porf_gc_cons_scan_range(const u64* lo, const u64* hi) {
  const u64 canary = porf_gc_canary();
  for (const u64* w = lo; w < hi; w++) {
    const u64 v = *w;
    if (v == 0 || v == canary) continue;
    porf_gc_cons_candidate((u32)v);
    porf_gc_cons_candidate((u32)(v >> 32));
    // absolute pointers, for MEM off a 4GB boundary
    const u64 rel = v - (u64)(uintptr_t)MEM;
    if (rel < (1ull << 32)) porf_gc_cons_candidate((u32)rel);
    f64 d;
    memcpy(&d, w, 8);
    porf_gc_cons_f64(d);
  }
}

${parses ? 'static void parse_mark(void);\nstatic void parse_forget(void);\n' : ''}static void porf_gc_mark_cons_roots(void) {
  const u64* const hi = (const u64*)porf_c_stack_top;
  const u64* lo = porf_gc_stack_from;
  if (lo != NULL) porf_gc_cons_scan_range(porf_gc_regs, porf_gc_regs + 20);
  else {
    jmp_buf all;
    memset(&all, 0, sizeof(all)); // not all of it is written
    if (_setjmp(all) == 0) porf_gc_cons_scan_range((const u64*)&all, (const u64*)((const char*)&all + sizeof(all)));
    volatile u64 anchor = 0;
    lo = (const u64*)(((uintptr_t)&anchor + 7) & ~(uintptr_t)7);
  }
  if ((uintptr_t)lo < porf_gc_stack_lo) porf_gc_stack_lo = (uintptr_t)lo;
  if (lo < hi) porf_gc_cons_scan_range(lo, hi);
  if (porf_try_depth > 0) {
#if defined(PORF_TRY_LIBC) && defined(__x86_64__) && defined(__GLIBC__)
    // all but the scrambled ones
    for (i32 i = 0; i < porf_try_depth; i++) {
      const u64* const saved = (const u64*)(porf_try_data + i);
      porf_gc_cons_scan_range(saved, saved + 1);
      porf_gc_cons_scan_range(saved + 2, saved + 6);
    }
#else
    porf_gc_cons_scan_range((const u64*)porf_try_data, (const u64*)(porf_try_data + porf_try_depth));
#endif
  }
${promises ? `  porf_gc_mark_promise_jobs();
` : ''}${parses ? `  parse_mark();
` : ''}  porf_gc_mark_coro_roots();
  porf_gc_drain_mark_queue();
}

// array entries take per-slot cards (porf_arr_set), object entries their owner's
static void porf_gc_scan_card_object(u32 base, u32 from, u32 to) {
  const u8 kind = porf_gc_kinds[porf_gc_gran(base)];
  if (kind == PORF_GC_KIND_ARRAY_ENTRIES) {
    const u32 bs = porf_gc_block_size((i32)base);
    u32 lo = from > base ? from : base;
    const u32 hi = base + bs < to ? base + bs : to;
    lo = base + (((lo - base) >> 3) << 3);
    if (hi > lo) porf_gc_mark_array_entries((i32)lo, (hi - lo) / 8u);
    return;
  }
  if (kind == PORF_GC_KIND_OBJECT_ENTRIES || kind == PORF_GC_KIND_OBJECT_VALUES || kind == PORF_GC_KIND_WEAK) return;
  if (kind == ${TYPES.__porffor_typed}) { porf_gc_scan_typed(base, from, to); return; }
  porf_gc_scan_kind_block((i32)base);
}

static void porf_gc_scan_card(u32 card) {
  const u32 from = card << 9;
  const u32 to = from + 512u;
  const u32 pg = from >> PORF_GC_SPAGE_SHIFT;
  const u8 k = porf_gc_page_kind[pg];
  if (k == PORF_GC_PK_SMALL) {
    const u32 cls = porf_gc_pages[pg].cls;
    const u32 sa = porf_gc_chunk_start(pg);
    const u32 base = sa + ((from - sa) / cls) * cls;
    const u32 g0 = porf_gc_gran(base), g1 = g0 + ((to - base + 15u) >> 4);
    for (u32 g = g0; g < g1; g = (g | 63u) + 1u) {
      const u64* const w = porf_gc_meta + porf_gc_widx(g);
      u64 bits = w[PORF_GC_B_ALLOC] & ~w[PORF_GC_B_YOUNG] & (~0ull << (g & 63u));
      if ((g | 63u) >= g1) bits &= (1ull << (g1 & 63u)) - 1ull;
      for (; bits != 0ull; bits &= bits - 1ull) porf_gc_scan_card_object(base + (((g & ~63u) + (u32)__builtin_ctzll(bits) - g0) << 4), from, to);
    }
    return;
  }
  u32 head;
  if (k == PORF_GC_PK_SPAN) head = pg;
  else if (k == PORF_GC_PK_TAIL) head = porf_gc_pages[pg].aux;
  else return;
  const u32 base = head << PORF_GC_SPAGE_SHIFT;
  if (porf_gc_old_block(base)) porf_gc_scan_card_object(base, from, to);
}

static void porf_gc_scan_cards(void) {
  const u32 c_lo = porf_heap_low >> 9;
  const u32 c_hi = porf_heap_top >> 9;
  for (u32 cw = c_lo & ~7u; cw < c_hi; cw += 8u) {
    u64 w8;
    memcpy(&w8, porf_gc_cards + cw, 8);
    if (w8 == 0) continue;
    for (u32 j = 0; j < 8u; j++) {
      const u32 c = cw + j;
      if (c < c_lo || c >= c_hi || porf_gc_cards[c] == 0) continue;
      porf_gc_scan_young_seen = 0;
      porf_gc_scan_card(c);
      porf_gc_drain_mark_queue();
      porf_gc_cards[c] = porf_gc_scan_young_seen;
    }
  }
}

// a minor gc promotes all survivors or none, so promoted blocks need no card
// gives whether the page has young blocks left
static int porf_gc_sweep_page_small(u32 pg, int minor, u64* young_bytes, u64* live_bytes) {
  struct porf_gc_page* m = &porf_gc_pages[pg];
  const u32 cls = m->cls, stride = cls >> 4;
  const u32 npg = porf_gc_cls_pages[m->cidx];
  u64* blk = porf_gc_meta + ((size_t)pg << 5);
  const u64 keep = porf_gc_promote ? 0ull : ~0ull;
  u32 live = 0, runs = 0; // of live ones
  u64 left = 0, before = 0;
  for (u32 w = 0; w < npg * 8u; w++) {
    u64* grp = blk + ((size_t)w << 2);
    const u64 mk = grp[1], y = grp[2];
    const u64 a = grp[0] & ~(minor ? y & ~mk : ~mk);
    *young_bytes += (u64)__builtin_popcountll(y & mk) * cls;
    grp[0] = a;
    grp[1] = 0;
    left |= grp[2] = y & mk & keep;
    live += (u32)__builtin_popcountll(a);
    if (stride < 64u) runs += (u32)__builtin_popcountll(a & ~(a << stride | before >> (64u - stride)));
    before = a;
  }
  if ((m->flags & PORF_GC_PF_PARTIAL) != 0u) porf_gc_partial_remove(pg);
  if (live == 0) {
    m->flags = 0;
    m->cursor = 0;
    porf_gc_release_run(pg, npg);
    return 0;
  }
  *live_bytes += (u64)live * cls;
  m->cursor = 0;
  const u32 room = (u32)porf_gc_cls_slots[m->cidx] - live;
  if (room != 0) porf_gc_partial_push(pg, room < 8u * runs);
  return left != 0;
}

static int porf_gc_sweep_span(u32 pg, int minor, u64* young_bytes, u64* live_bytes) {
  struct porf_gc_page* m = &porf_gc_pages[pg];
  const u32 npg = m->aux;
  const u32 body = pg << PORF_GC_SPAGE_SHIFT;
  const u32 g = porf_gc_gran(body);
  const int young = porf_gc_bit(PORF_GC_B_YOUNG, g) != 0u;
  const int marked = porf_gc_bit(PORF_GC_B_MARK, g) != 0u;
  if (minor && !young) { *live_bytes += (u64)npg * PORF_GC_SPAGE; return 0; }
  if (porf_gc_promote || !marked) porf_gc_bit_clear(PORF_GC_B_YOUNG, g);
  if (!marked) {
    porf_gc_bit_clear(PORF_GC_B_ALLOC, g);
    m->flags = 0;
    porf_gc_release_run(pg, npg);
    return 0;
  }
  porf_gc_bit_clear(PORF_GC_B_MARK, g);
  *live_bytes += (u64)npg * PORF_GC_SPAGE;
  if (young) *young_bytes += (u64)npg * PORF_GC_SPAGE;
  return !porf_gc_promote;
}

// os pages can be larger than gc pages (16KB on arm64 macos), never touch a partial one
static uintptr_t porf_os_page = 0;
static void porf_gc_madv_dontneed(u8* lo, u8* hi) {
  if (porf_os_page == 0) porf_os_page = sysconf(_SC_PAGESIZE) > 0 ? (uintptr_t)sysconf(_SC_PAGESIZE) : 16384u;
  lo = (u8*)(((uintptr_t)lo + porf_os_page - 1u) & ~(porf_os_page - 1u));
  hi = (u8*)((uintptr_t)hi & ~(porf_os_page - 1u));
  if (hi <= lo) return;
#if PORF_CAN_DECOMMIT && defined(__APPLE__)
  // macos keeps madvised pages resident until memory pressure, a fresh mapping drops them now
  (void)mmap(lo, (size_t)(hi - lo), PROT_READ | PROT_WRITE, MAP_FIXED | MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
#elif PORF_CAN_DECOMMIT && defined(MADV_DONTNEED)
  (void)madvise(lo, (size_t)(hi - lo), MADV_DONTNEED);
#elif PORF_CAN_DECOMMIT && defined(MADV_FREE)
  (void)madvise(lo, (size_t)(hi - lo), MADV_FREE);
#endif
}

static void porf_gc_discard_range(u32 start, u32 end) {
  porf_gc_madv_dontneed(MEM + start, MEM + end);
  // free pages' kinds go unread and their bits are already clear
  porf_gc_madv_dontneed(porf_gc_kinds + (start >> 4), porf_gc_kinds + (end >> 4));
  porf_gc_madv_dontneed((u8*)(porf_gc_meta + ((size_t)(start >> PORF_GC_SPAGE_SHIFT) << 5)), (u8*)(porf_gc_meta + ((size_t)(end >> PORF_GC_SPAGE_SHIFT) << 5)));
}

static void porf_gc_retreat_heap_top(void) {
  while (porf_heap_top > porf_heap_low) {
    const u32 pg = (porf_heap_top >> PORF_GC_SPAGE_SHIFT) - 1u;
    if ((porf_gc_free_pages[pg >> 6] & (1ull << (pg & 63u))) == 0u) break;
    porf_gc_free_pages[pg >> 6] &= ~(1ull << (pg & 63u));
    if (porf_gc_free_page_count > 0) porf_gc_free_page_count--;
    porf_heap_top -= PORF_GC_SPAGE;
  }
}

static void porf_gc_discard_free_runs(u32 min_run) {
  const u32 top = porf_heap_top >> PORF_GC_SPAGE_SHIFT;
  u32 run_start = 0, run_len = 0;
  for (u32 pg = porf_heap_low >> PORF_GC_SPAGE_SHIFT; pg < top; pg++) {
    if ((porf_gc_free_pages[pg >> 6] & (1ull << (pg & 63u))) != 0u) {
      if (run_len == 0) run_start = pg;
      run_len++;
    } else {
      if (run_len >= min_run) porf_gc_discard_range(run_start << PORF_GC_SPAGE_SHIFT, (run_start + run_len) << PORF_GC_SPAGE_SHIFT);
      run_len = 0;
    }
  }
  if (run_len >= min_run) porf_gc_discard_range(run_start << PORF_GC_SPAGE_SHIFT, (run_start + run_len) << PORF_GC_SPAGE_SHIFT);
}

static void porf_gc_maybe_trim_memory(void) {
  const u32 trim_granule = 1u << 20;
  const u64 keep_slack = 16u * 1024u * 1024u + porf_gc_soon_used();

  u64 wanted64 = ((u64)porf_heap_top + keep_slack + trim_granule - 1ull) & ~((u64)trim_granule - 1ull);
  const u64 min_committed = ((u64)porf_heap_low + 65536ull + trim_granule - 1ull) & ~((u64)trim_granule - 1ull);
  if (wanted64 < min_committed) wanted64 = min_committed;
  if (wanted64 >= porf_heap_committed) return;

  const u32 wanted = (u32)wanted64;
  const u64 trim_bytes64 = porf_heap_committed - wanted64;
  if (trim_bytes64 > SIZE_MAX) return;
  const size_t trim_bytes = (size_t)trim_bytes64;
  if (trim_bytes < trim_granule) return;

  if (!PORF_CAN_DECOMMIT) return;
  // replacing the tail drops its pages but keeps the reservation
  if (mmap(MEM + wanted, trim_bytes, PROT_NONE, MAP_FIXED | MAP_PRIVATE | MAP_ANONYMOUS, -1, 0) == MAP_FAILED) return;
#ifdef MADV_NOHUGEPAGE
  (void)madvise(MEM + wanted, trim_bytes, MADV_NOHUGEPAGE);
#endif
  porf_heap_committed = wanted;
}

// a collection since the last idle one, and when the latest ran
static int porf_gc_busy = 0;
static i64 porf_gc_last_cycle_ms = 0;
static i64 porf_gc_now_ms(void) {
  struct timespec now;
  clock_gettime(CLOCK_MONOTONIC, &now);
  return (i64)now.tv_sec * 1000 + now.tv_nsec / 1000000;
}

// percent that survived, the least of the last two: only a program building something up has it again
static i64 porf_gc_survival = 0, porf_gc_survived_last = 0;
// least live bytes after a full gc per 125ms slot over the last 8 slots: what stays, not in-flight work
static u64 porf_gc_live_history[8];
static i64 porf_gc_live_history_slot[8];
static i64 porf_gc_live_slot = 0;
static void porf_gc_record_live(u64 live) {
  const i64 slot = porf_gc_now_ms() / 125;
  if (slot != porf_gc_live_history_slot[slot & 7] || live < porf_gc_live_history[slot & 7]) porf_gc_live_history[slot & 7] = live;
  porf_gc_live_history_slot[slot & 7] = slot;
  porf_gc_live_slot = slot;
}
// slots: how far to look back
static u64 porf_gc_settled_live(i64 slots) {
  u64 least = porf_gc_last_live_bytes;
  for (u32 i = 0; i < 8u; i++) if (porf_gc_live_slot - porf_gc_live_history_slot[i] < slots && porf_gc_live_history[i] < least) least = porf_gc_live_history[i];
  return least;
}

// while most allocations survive the budget is twice live, within the heap headroom
static i64 porf_gc_budget(void) {
  i64 budget = (i64)porf_gc_nursery_bytes;
  // a sixth of a large heap, minor gcs cost about the same however little is new
  if (budget == 33554432ll && porf_gc_last_live_bytes / 6u > 33554432u) budget = porf_gc_last_live_bytes > 805306368u ? 134217728ll : (i64)(porf_gc_last_live_bytes / 6u);
  if (porf_gc_survival > 50) {
    i64 grown = (i64)porf_gc_last_live_bytes * 2;
    if (grown > 134217728ll) grown = 134217728ll;
    if (grown > budget) budget = grown;
  }
  const i64 max_budget = (i64)(porf_gc_headroom() >> 2);
  if (max_budget < budget) budget = max_budget > 1048576ll ? max_budget : 1048576ll;
  return budget;
}

// time collections took lately, of 1000
static i64 porf_gc_share = 0, porf_gc_last_end_ns = 0;
static i64 porf_gc_now_ns(void) {
  struct timespec ts;
  clock_gettime(CLOCK_MONOTONIC, &ts);
  return (i64)ts.tv_sec * 1000000000ll + ts.tv_nsec;
}
static void porf_gc_cycle(i64 allocated) {
  const i64 start = porf_gc_now_ns();
  const i64 now = porf_gc_now_ms(), ms = now - porf_gc_last_cycle_ms;
  porf_gc_last_cycle_ms = now;
  porf_gc_busy = 1;
  // a small heap's nursery stays near eight times what is live: fewer gcs past that only cost memory
  const u64 near_live = porf_gc_last_live_bytes * 8u < 1048576ull ? 1048576ull : porf_gc_last_live_bytes * 8u;
  // from 8 MB up to 32 MB it only grows by what stays live, work in flight passes that now and then
  const u64 settled = porf_gc_settled_live(2), past = settled > 8388608ull ? (settled - 8388608ull) * 8u : 0u;
  u32 cap = near_live < 8388608ull ? (u32)near_live : past < 25165824ull ? 8388608u + (u32)past : 33554432u;
  // up to 16 MB while collecting takes over a sixth of the time, kept until a fortieth
  // undone when a step did not make it a quarter less
  static i64 share_before = 0;
  static u32 trying = 0, wait = 0;
  if (wait != 0) wait = porf_gc_share * 2 > share_before * 3 ? 0 : wait - 1;
  if (trying != 0 && --trying == 0 && porf_gc_share * 4 > share_before * 3 && porf_gc_nursery_bytes > 1048576u) {
    porf_gc_nursery_bytes >>= 1;
    wait = 1024;
  }
  if (porf_gc_share > 25 && cap < porf_gc_nursery_bytes) cap = porf_gc_nursery_bytes < 16777216u ? porf_gc_nursery_bytes : cap < 16777216u ? 16777216u : cap;
  if (ms < 50 && porf_gc_share > 180 && trying == 0 && wait == 0 && cap < porf_gc_nursery_bytes * 2u && porf_gc_nursery_bytes < 16777216u) {
    cap = porf_gc_nursery_bytes * 2u;
    share_before = porf_gc_share;
    trying = 48;
  }
  // large heaps have fewer but slower minor gcs
  const int often = ms < 50 || (porf_gc_share > 50 && porf_gc_last_live_bytes > 67108864ull);
  if (ms > 1000) {
    if (porf_gc_nursery_bytes > 1048576u) porf_gc_nursery_bytes >>= 1;
  } else if (often || porf_gc_nursery_bytes > cap) porf_gc_nursery_bytes = porf_gc_nursery_bytes * 2u <= cap ? porf_gc_nursery_bytes * 2u : cap;
  // only full gcs while most allocations survive
  int full = porf_gc_survival > 50;
  // small heaps promote nothing in minor ones, what is in flight dies soon and would leave holes
  static u32 since_full = 0;
  if (porf_gc_last_live_bytes < 8388608ull) {
    full |= porf_gc_young_survived > porf_gc_last_live_bytes / 2u || ++since_full > 16u;
    porf_gc_promote = full;
  } else full |= ++since_full > 64u; // what is live may have been a passing peak
  if (full) since_full = 0;
  porf_gc_collect_now(!full);
  porf_gc_promote = 1;
  const i64 survived = (i64)porf_gc_young_survived * 100 / (allocated > 0 ? allocated : 1);
  porf_gc_survival = survived < porf_gc_survived_last ? survived : porf_gc_survived_last;
  porf_gc_survived_last = survived;
  if (!full && porf_gc_full_due(0)) porf_gc_collect_now(0);
  const i64 end = porf_gc_now_ns(), whole = end - porf_gc_last_end_ns;
  porf_gc_share += ((whole > 0 ? (end - start) * 1000 / whole : 0) - porf_gc_share) / 16;
  porf_gc_last_end_ns = end;
}

// bytes in blocks (dead ones too) and in the pages holding them
${st}void porf_gc_usage(f64* used, f64* total) {
  for (i32 ci = 0; ci < PORF_GC_NCLASSES; ci++) porf_gc_publish_window(ci);
  *used = *total = 0;
  const u32 top = porf_heap_top >> PORF_GC_SPAGE_SHIFT;
  for (u32 pg = porf_heap_low >> PORF_GC_SPAGE_SHIFT; pg < top; pg++) {
    if (porf_gc_page_kind[pg] == 0) continue;
    *total += PORF_GC_SPAGE;
    if (porf_gc_page_kind[pg] != PORF_GC_PK_SMALL) {
      *used += PORF_GC_SPAGE;
      continue;
    }
    const u64* blk = porf_gc_meta + ((size_t)pg << 5);
    for (u32 w = 0; w < 8u; w++) *used += (f64)__builtin_popcountll(blk[(w << 2) + PORF_GC_B_ALLOC]) * porf_gc_pages[pg].cls;
  }
}

// ms until a second without collections makes an idle one due, -1 when there is nothing to collect
static i64 porf_gc_quiet_from = 0;
#ifdef __GLIBC__
extern int malloc_trim(size_t);
#endif
${st}i64 porf_gc_idle_due(void) {
  const i64 now = porf_gc_now_ms();
  if (!porf_gc_busy) {
    // a large heap may take many requests to its next collection
    if (porf_gc_window_bytes + porf_gc_span_bytes < 1048576) return -1;
    porf_gc_busy = 1;
    porf_gc_quiet_from = now;
  }
  const i64 left = 1000 - (now - (porf_gc_last_cycle_ms > porf_gc_quiet_from ? porf_gc_last_cycle_ms : porf_gc_quiet_from));
  return left > 0 ? left : 0;
}
// the loop found nothing to do for a while after allocating: collect everything and give the free pages back
${st}void porf_gc_idle(void) {
  if (!porf_gc_busy) return;
  porf_gc_busy = 0;
  porf_gc_nursery_bytes = 1048576u;
  porf_gc_span_bytes = 0;
  porf_gc_collect(0);
  porf_gc_discard_free_runs(1u);
#ifdef __GLIBC__
  malloc_trim(0);
#endif
  if ((u64)porf_heap_top < porf_heap_committed) porf_gc_discard_range(porf_heap_top, (u32)(porf_heap_committed > 0xFFFFFFFFull ? 0xFFFFE000ull : porf_heap_committed));
}

static void porf_gc_clear_marks(u32 lo, u32 hi) {
  for (size_t w = (size_t)(lo >> 4 >> 6); w < (size_t)(((hi >> 4) + 63u) >> 6); w++)
    porf_gc_meta[(((w >> 3) << 5) | ((w & 7u) << 2)) + PORF_GC_B_MARK] = 0;
}

static void porf_gc_collect_now(i64 minor);
${st}void porf_gc_collect(int minor) { porf_gc_enter(porf_gc_collect_now, minor); }
static void porf_gc_collect_now(i64 minor) {
  porf_iter_spare = 0;
  porf_gc_count++;
  for (i32 ci = 0; ci < PORF_GC_NCLASSES; ci++) porf_gc_publish_window(ci);
  porf_gc_minor_mode = minor;
  porf_gc_record_used();
  // edges that wait are too late for porf_gc_scan_young_seen, which only matters when young ones stay young
  porf_gc_prefetching = porf_gc_promote && porf_heap_top - porf_heap_low - porf_gc_skipped > 33554432u;
  const i64 before = (i64)porf_gc_last_live_bytes, gained = porf_gc_promoted_since_full;
  if (!minor) {
    porf_gc_promoted_since_full = 0;
    porf_gc_clear_marks(porf_heap_low, porf_heap_top);
  }
  porf_gc_static_marks_len = 0;
  if (porf_gc_static_marks != NULL) memset(porf_gc_static_marks, 0, (size_t)porf_gc_static_marks_cap * sizeof(*porf_gc_static_marks));
  porf_gc_mark_queue_len = 0;
  porf_gc_weakmaps.len = 0;
  porf_gc_weakrefs.len = 0;
  porf_gc_registries.len = 0;
${tables ? '  porf_gc_replaced.len = 0;\n' : ''}  porf_gc_mark_native_roots();
  porf_gc_mark_weak_kept();
  porf_gc_mark_dead_registries();
  porf_gc_mark_cons_roots();
  porf_gc_mark_js(porf_gc_val(porf_exception), porf_jv_type(porf_exception));
  porf_gc_mark_js(porf_gc_val(porf_iter_open), porf_jv_type(porf_iter_open));
  porf_gc_mark_global_roots();
  porf_gc_mark_typed_roots();
  porf_gc_drain_mark_queue();
  if (minor) porf_gc_scan_cards();
  porf_gc_mark_global_raw_roots();
  porf_gc_drain_mark_queue();
  porf_gc_process_weakmaps();
  porf_gc_drain_mark_queue();
${tables ? '  porf_gc_follow_replaced();\n' : ''}  porf_key_forget();
${parses ? '  parse_forget();\n' : ''}
  u64 promoted = 0, live_bytes = 0;
  if (minor) {
    i32 left = 0;
    for (i32 i = 0; i < porf_gc_touched.len; i++) {
      const u32 pg = porf_gc_touched.items[i];
      const u8 k = porf_gc_page_kind[pg];
      int young = 0;
      if (k == PORF_GC_PK_SMALL) young = porf_gc_sweep_page_small(pg, 1, &promoted, &live_bytes);
      else if (k == PORF_GC_PK_SPAN) young = porf_gc_sweep_span(pg, 1, &promoted, &live_bytes);
      if (young) porf_gc_touched.items[left++] = pg;
        else porf_gc_pages[pg].flags &= (u8)~PORF_GC_PF_TOUCHED;
    }
    porf_gc_touched.len = left;
    if (porf_gc_promote) porf_gc_promoted_since_full += (i64)promoted;
    porf_gc_retreat_heap_top();
    porf_gc_maybe_trim_memory();
  } else {
    for (i32 i = 0; i < porf_gc_touched.len; i++)
      porf_gc_pages[porf_gc_touched.items[i]].flags &= (u8)~PORF_GC_PF_TOUCHED;
    porf_gc_touched.len = 0;
    const u32 top = porf_heap_top >> PORF_GC_SPAGE_SHIFT;
    for (u32 pg = porf_heap_low >> PORF_GC_SPAGE_SHIFT; pg < top; pg++) {
      const u8 k = porf_gc_page_kind[pg];
      if (k == PORF_GC_PK_SMALL) {
        if ((porf_gc_pages[pg].flags & PORF_GC_PF_TAIL) != 0u) continue;
        porf_gc_sweep_page_small(pg, 0, &promoted, &live_bytes);
      } else if (k == PORF_GC_PK_SPAN) porf_gc_sweep_span(pg, 0, &promoted, &live_bytes);
    }
    porf_gc_growing = (i64)live_bytes > before + gained - gained / 4;
    porf_gc_last_live_bytes = live_bytes;
    porf_gc_record_live(live_bytes);
    porf_gc_live_bytes = live_bytes;
    memset(porf_gc_cards + (porf_heap_low >> 9), 0, (size_t)((porf_heap_top - porf_heap_low) >> 9) + 1);
    porf_gc_run_cache_drain();
    porf_gc_retreat_heap_top();
    porf_gc_used_then = porf_gc_used_bytes();
    // free pages a busy program will reuse soon stay, more than that go back
    if ((u64)porf_gc_free_page_count * PORF_GC_SPAGE > porf_gc_last_live_bytes + 2ull * porf_gc_nursery_bytes + 16777216ull + porf_gc_soon_used()) porf_gc_discard_free_runs(32u);
    porf_gc_maybe_trim_memory();
  }
  porf_gc_young_survived = promoted;
  memset(porf_gc_active, 0, sizeof(porf_gc_active));
  porf_gc_window_bytes = 0;
  porf_gc_minor_mode = 0;
}
`;
};

// jsval encoding: f64 numbers are themselves, else 0xFFF8 (sign + quiet-NaN) << 48 |
// type:8 << 43 | payload:32
const RUNTIME_HEAD = (prefs, bigints, { toStr, iterClose, fatal, compare, getIc, getIcOther, setIc, proxyGet, tables, joins, walks, ways, walkPlain, dates, promises, proxies, newFrom, parses, asksFrozen, getAt, isIn, setAt, setAtStrict, bigError, detaches, cuts, hiddenCheck, hiddenLoad, hiddenStore, define, hiddenDefine, keyIndex, spread, rest }, { shifts, frames, slices, walking, asking }) => {
  const st = 'static ';
  const sti = 'static inline ';
  return `// generated by porffor ${globalThis.version}
#include <stdint.h>
#include <string.h>
#include <stdio.h>
#include <stdlib.h>
#include <setjmp.h>
#include <math.h>

#include <signal.h>
#include <unistd.h>
#include <sys/random.h>
#include <dirent.h>
#include <sys/mman.h>
#include <sys/resource.h>
#include <sys/stat.h>
#ifndef __wasi__
#include <sys/wait.h>
#endif
#include <time.h>
#if defined(__APPLE__) && !defined(__TINYC__)
#include <mach-o/dyld.h>
#include <mach-o/loader.h>
#endif

${prefs.repl ? `static int porf_repl_output_enabled = 1;
#define printf(...) (porf_repl_output_enabled ? fprintf(stdout, __VA_ARGS__) : 0)
` : ''}

typedef uint8_t u8;
typedef uint16_t u16;
typedef int32_t i32;
typedef uint32_t u32;
typedef int64_t i64;
typedef uint64_t u64;
typedef float f32;
typedef double f64;
// a value: doubles as they are, any other has the highest 13 bits set, then its type and in the lower half an address or what else it is.
// see porf_big_box for BigInts. a struct, so that no number is taken for one
typedef struct jsval { u64 b; } jsval;
${slices ? 'typedef struct { u64 s; u32 at, n; } slice;\n' : ''}typedef u64 jsbits;


// arena base: reserved once at init, NEVER moves. a fixed constant VA is
// not reliably free on macOS (per-process dyld/malloc randomization), and
// x86-64 has no [imm64+reg] addressing so a constant folds to a register
// materialization anyway - a once-set global compiles to the same code.
// 0x400000000 is used as a hint for deterministic debugging when free.
// const in other units, so its load survives stores and calls. a single unit would fold its first value,
// so there the assembler makes room for it and C knows only the constant
#ifndef PORF_SET_ONCE
#define PORF_SET_ONCE
#endif
#define PORF_STR2_(x) #x
#define PORF_STR_(x) PORF_STR2_(x)
#define PORF_ASYM(x) PORF_STR_(__USER_LABEL_PREFIX__) #x
${prefs.split ? `// @file gc
static u8* PORF_SET_ONCE porf_mem;
// @file
#define PORF_SET_MEM(to) (porf_mem = (to))
` : `#if defined(__clang__) && (defined(__APPLE__) || defined(__ELF__)) && !defined(__wasm__)
extern u8* const porf_mem __attribute__((visibility("hidden")));
#ifdef __APPLE__
__asm__(".private_extern " PORF_ASYM(porf_mem) "\\n.zerofill __DATA,__common," PORF_ASYM(porf_mem) ",8,3\\n");
#else
__asm__(".pushsection .bss.porf_mem,\\"aw\\",%nobits\\n.globl porf_mem\\n.hidden porf_mem\\n.balign 8\\nporf_mem: .zero 8\\n.popsection\\n");
#endif
#define PORF_SET_MEM(to) do { u8** at = (u8**)&porf_mem; __asm__("" : "+r"(at)); *at = (to); } while (0)
#else
static u8* porf_mem;
#define PORF_SET_MEM(to) (porf_mem = (to))
#endif
`}#define MEM porf_mem
#define PORF_NOINLINE __attribute__((noinline))
#ifndef PORF_THK_REL
// gcc lto can split the table's asm from the thunks
#if defined(__clang__) && defined(__ELF__) && (defined(__x86_64__) || defined(__aarch64__))
#define PORF_THK_REL 1
#else
#define PORF_THK_REL 0
#endif
#endif
// only asm references them, otherwise unused ones can be stripped
#if PORF_THK_REL
#define PORF_THK_ATTR __attribute__((noinline, used))
#else
#define PORF_THK_ATTR PORF_NOINLINE
#endif
#define PORF_CC
// clang makes no tail call of its own where another return of a jsval joins it, and what needs none gets its frame.
// it may also take from a function's result what no caller looks at, and then it can't make the tail call: not from
// functions that something names, as the empty asm does
#if defined(__clang__) && (defined(__x86_64__) || defined(__aarch64__)) && !defined(__TINYC__)
#define PORF_TAIL(self, call) do { __asm__ volatile("" : : "i"(self)); __attribute__((musttail)) return call; } while (0)
#else
#define PORF_TAIL(self, call) return call
#endif
#if defined(__clang__)
// runs once, optimizing takes longer than it could save
#define PORF_STARTUP __attribute__((noinline, minsize))
#define PORF_HUGE __attribute__((noinline, optnone))
#define PORF_COLD __attribute__((noinline, cold, minsize))
#elif defined(__GNUC__)
#define PORF_STARTUP __attribute__((noinline, optimize("Os")))
#define PORF_HUGE __attribute__((noinline, optimize("O1")))
#define PORF_COLD __attribute__((noinline, cold))
#else
#define PORF_STARTUP
#define PORF_HUGE
#define PORF_COLD
#endif
#define PORF_NORETURN __attribute__((cold, noinline, noreturn))
// what hardly any of its calls gets to, see rare.js
#define PORF_SELDOM PORF_NOINLINE
// and where they do
#define PORF_OFTEN(call) call
#if defined(__x86_64__) && !defined(__SSE4_1__) && !defined(__cplusplus)
// baseline x86-64 rounds by calling libm
static inline f64 porf_trunc(f64 d) { return fabs(d) < 4503599627370496.0 ? copysign((f64)(i64)d, d) : d; }
static inline f64 porf_floor(f64 d) {
  if (!(fabs(d) < 4503599627370496.0)) return d;
  const f64 t = (f64)(i64)d;
  return copysign(t > d ? t - 1.0 : t, d);
}
static inline f64 porf_ceil(f64 d) {
  if (!(fabs(d) < 4503599627370496.0)) return d;
  const f64 t = (f64)(i64)d;
  return copysign(t < d ? t + 1.0 : t, d);
}
#define trunc porf_trunc
#define floor porf_floor
#define ceil porf_ceil
#endif
// most are short, calls to memcpy and memset take longer
static inline void porf_copy(u8* to, const u8* from, size_t n) {
  if (n > 32) { memcpy(to, from, n); return; }
  if (n >= 16) {
    u64 a[2], b[2];
    memcpy(a, from, 16); memcpy(b, from + n - 16, 16);
    memcpy(to, a, 16); memcpy(to + n - 16, b, 16);
  } else if (n >= 8) {
    u64 a, b;
    memcpy(&a, from, 8); memcpy(&b, from + n - 8, 8);
    memcpy(to, &a, 8); memcpy(to + n - 8, &b, 8);
  } else if (n >= 4) {
    u32 a, b;
    memcpy(&a, from, 4); memcpy(&b, from + n - 4, 4);
    memcpy(to, &a, 4); memcpy(to + n - 4, &b, 4);
  } else if (n != 0) {
    const u8 a = from[0], b = from[n >> 1], c = from[n - 1];
    to[0] = a; to[n >> 1] = b; to[n - 1] = c;
  }
}
// n is a multiple of 8
static inline void porf_zero(u8* to, size_t n) {
  if (n > 64) { memset(to, 0, n); return; }
  if (n >= 16) {
    memset(to, 0, 16); memset(to + n - 16, 0, 16);
    if (n > 32) { memset(to + 16, 0, 16); memset(to + n - 32, 0, 16); }
  } else if (n != 0) memset(to, 0, 8);
}
#ifdef __TINYC__
#define PORF_ALWAYS_INLINE
#else
#define PORF_ALWAYS_INLINE __attribute__((always_inline))
#endif
#ifndef MAP_NORESERVE
#define MAP_NORESERVE 0
#endif
#ifdef __wasi__
// wasi's malloc-backed mmap ignores fixed hints and cannot change protections
// or decommit, so use a small, fully committed arena
#define PORF_ARENA_HINT NULL
#define PORF_ARENA_RESERVE (1ull << 26)
#define PORF_MMAP_RESERVE_PROT (PROT_READ | PROT_WRITE)
#define PORF_CAN_DECOMMIT 0
#else
#define PORF_ARENA_HINT ((void*)0x400000000ull)
#define PORF_ARENA_RESERVE (1ull << 32)
#define PORF_MMAP_RESERVE_PROT PROT_NONE
#define PORF_CAN_DECOMMIT 1
#endif
// builtins hold heap offsets in i32s
#define PORF_HEAP_LIMIT (PORF_ARENA_RESERVE < (1ull << 31) ? PORF_ARENA_RESERVE : (1ull << 31))
extern const u32 porf_static_end;
// the heap starts at a page of the collector
#define PORF_HEAP_ALIGN ${prefs.gc === false ? 4096 : 8192}u
extern const u32 porf_heap_base;
extern const u32 porf_num_strs, porf_char_strs;
static inline u32 porf_char_str(u32 c) {
  const u32 s = porf_char_strs + c * 8u;
  *(u64*)(MEM + s) = 1u | (u64)c << 32;
  return s;
}
extern const u32 porf_stack_text;
#define PORF_GC_ENABLED ${prefs.gc === false ? 0 : 1}

#define JV_PATTERN 0xFFF8000000000000ull
#define JV_UNDEFINED_BITS (JV_PATTERN | ((u64)${TYPES.undefined} << 43))
#define JV_UNDEFINED ((jsval){ JV_UNDEFINED_BITS })
// a zero where 0 is a hole
#define JV_ZERO_BITS (JV_PATTERN | ((u64)${TYPES.number} << 43))

${promises ? `// a promise, and the job that settles it when it is what then gave back or follows another one
typedef struct porf_promise {
  jsbits result;   // of a waiting job the function for errors, of a queued one the value it runs with
  u32 waiting;     // the last job waiting for it, whose next is the first. of a coroutine: the promise of its call
  u8 state;        // 0 pending, 1 fulfilled, 2 rejected. of a coroutine: how what it waited for was settled
  u8 handled;
  u8 resolved;     // its resolving functions were used
  u8 job;          // PORF_JOB_*, 0 for none
  jsbits context;  // async context (AsyncLocalStorage) the job runs in
  u32 handler;     // the function the job calls, 0 for none
  u32 next;        // next job waiting for the same promise
} porf_promise;
#define PORF_PROMISE(p) ((porf_promise*)(MEM + (p)))
#define PORF_TYPE_PROMISE ${TYPES.promise}
#define PORF_JOB_THEN 1      // resolve the promise with what the function gives back
#define PORF_JOB_REJECT 2
#define PORF_JOB_SETTLE 3    // fulfil it with the very value
#define PORF_JOB_CORO 4      // go on with a coroutine
#define PORF_JOB_THENABLE 5  // ask the value's own then
#define PORF_JOB_CALL 6      // only call the function
#define PORF_JOB_MICROTASK 7 // without a value, result is the function for errors
#define PORF_JOB_ELEMENT 8   // + 1 when a value decides, + 2 when an error does: tell the promise in handler, result is the index

` : ''}static inline f64 porf_bits_to_f64(u64 b) { f64 d; memcpy(&d, &b, 8); return d; }
static inline u64 porf_f64_to_bits(f64 d) { u64 b; memcpy(&b, &d, 8); return b; }
static inline f64 porf_bits_to_f32(u32 b) { f32 f; memcpy(&f, &b, 4); return (f64)f; }
static inline u32 porf_f32_to_bits(f64 d) { f32 f = (f32)d; u32 b; memcpy(&b, &f, 4); return b; }

static inline PORF_ALWAYS_INLINE int porf_jv_is_num(jsval v) { return v.b < JV_PATTERN; }
// What is above the address, PORF_TAGGED(type) for anything but numbers. As a signed number that's small there, and arm64
// compares with those in one instruction, where it needs two more to have the other side. The barrier keeps C compilers
// from taking the shift apart again
#if defined(__aarch64__) && !defined(__TINYC__)
#define PORF_AS_IS(x) __asm__("" : "+r"(x))
static inline PORF_ALWAYS_INLINE i64 porf_tag(u64 b) { i64 t = (i64)b >> 43; PORF_AS_IS(t); return t; }
#define PORF_TAGGED(type) ((i64)(type) - 256)
#else
#define PORF_AS_IS(x) ((void)0)
#define porf_tag(b) ((u64)(b) >> 43)
#define PORF_TAGGED(type) (JV_PATTERN >> 43 | (type))
#endif
// where o is, worked out once for all that is read and written there
static inline PORF_ALWAYS_INLINE u8* porf_at(u32 o) { u8* m = MEM + o; PORF_AS_IS(m); return m; }
// not for numbers
#define PORF_IS(b, type) (porf_tag(b) == PORF_TAGGED(type))
#define PORF_IS_TEXT(b) ((porf_tag(b) | 128) == PORF_TAGGED(${TYPES.bytestring}))
// of a type before this one, or a number
#define PORF_IS_BELOW(b, type) ((u64)porf_tag(b) < (u64)PORF_TAGGED(type))
static inline PORF_ALWAYS_INLINE int porf_jv_is(jsval v, u32 type) { return PORF_IS(v.b, type); }
// neither a number nor undefined nor a boolean
static inline PORF_ALWAYS_INLINE int porf_jv_refers(jsval v) { return v.b >= (JV_PATTERN | ${TYPES.boolean + 1}ull << 43); }
static inline PORF_ALWAYS_INLINE int porf_jv_is_str(jsval v) { return PORF_IS_TEXT(v.b); }
static inline PORF_ALWAYS_INLINE i32 porf_jv_type(jsval v) {
  const u32 t = (u32)porf_tag(v.b) - (u32)PORF_TAGGED(0);
  return t > 255u ? ${TYPES.number} : (i32)t;
}
// of a number
static inline PORF_ALWAYS_INLINE f64 porf_jv_num(jsval v) { return porf_bits_to_f64(v.b); }
// Whether it is one, asked where arithmetic needs the value: as a double everything else is NaN, so one comparison most
// often tells, for two of them as well. Only NaN is looked at again, behind a barrier so that C compilers don't ask both
// questions at once
#ifdef __TINYC__
static inline PORF_ALWAYS_INLINE u64 porf_odd(f64 d) { return porf_f64_to_bits(d); }
#define PORF_UNORDERED(a, b) ((a) != (a) || (b) != (b))
#else
#ifdef __x86_64__
static inline PORF_ALWAYS_INLINE u64 porf_odd(f64 d) { __asm__("" : "+x"(d)); return porf_f64_to_bits(d); }
#else
static inline PORF_ALWAYS_INLINE u64 porf_odd(f64 d) { __asm__("" : "+w"(d)); return porf_f64_to_bits(d); }
#endif
#define PORF_UNORDERED(a, b) __builtin_isunordered(a, b)
#endif
static inline PORF_ALWAYS_INLINE int porf_is_num(f64 d) { return __builtin_expect(d == d, 1) || porf_odd(d) < JV_PATTERN; }
static inline PORF_ALWAYS_INLINE int porf_are_num(f64 a, f64 b) { return __builtin_expect(!PORF_UNORDERED(a, b), 1) || (porf_odd(a) < JV_PATTERN && porf_odd(b) < JV_PATTERN); }
static inline PORF_ALWAYS_INLINE int porf_jv_are_num(jsval a, jsval b) { return porf_are_num(porf_jv_num(a), porf_jv_num(b)); }
// of anything else
#ifdef PORF_CHECKED
PORF_NORETURN static void porf_jv_wrong(const char* what, u64 b, int line) { fprintf(stderr, "%s of %llx in line %d\\n", what, (unsigned long long)b, line); abort(); }
static inline u32 porf_jv_ptr_at(jsval v, int line) { if (v.b < JV_PATTERN) porf_jv_wrong("address", v.b, line); return (u32)v.b; }
#define porf_jv_ptr(v) porf_jv_ptr_at(v, __LINE__)
static inline u32 porf_jv_low(jsval v) { return v.b < JV_PATTERN ? 4294967280u : (u32)v.b; }
#else
static inline PORF_ALWAYS_INLINE u32 porf_jv_ptr(jsval v) { return (u32)v.b; }
// for code that looks at the type afterwards
static inline PORF_ALWAYS_INLINE u32 porf_jv_low(jsval v) { return (u32)v.b; }
#endif
static inline PORF_ALWAYS_INLINE jsval porf_box_num(f64 d) { return (jsval){ d == d ? porf_f64_to_bits(d) : 0x7FF8000000000000ull }; }
static inline PORF_ALWAYS_INLINE jsval porf_box_ptr(u32 p, u32 type) { return (jsval){ JV_PATTERN | (u64)type << 43 | p }; }
// called from many places but hardly ever run, callers keep their registers
#if defined(__clang__) && defined(__has_attribute) && (defined(__x86_64__) || defined(__aarch64__)) && !defined(__TINYC__)
#if __has_attribute(preserve_all)
#define PORF_RARE __attribute__((preserve_all, noinline, cold))
// and that call nothing themselves. flatten: one call left in them would make them save all registers whenever they run
#define PORF_LEAF __attribute__((preserve_all, noinline, flatten))
// what is in place unless the compiler doesn't want it there
#define PORF_KEEPS __attribute__((preserve_all))
#endif
#endif
#ifndef PORF_RARE
#define PORF_RARE PORF_NOINLINE
#define PORF_LEAF PORF_NOINLINE
#define PORF_KEEPS
#endif
${BIGINT_WORDS}${bigints ? BIGINT_FORMS : ''}// what it is in a double, see porf_box
static inline PORF_ALWAYS_INLINE f64 porf_jv_val(jsval v) {
  if (porf_jv_is_num(v)) return porf_jv_num(v);
${bigints ? `  if (__builtin_expect(porf_jv_is(v, ${TYPES.bigint}), 0)) return porf_bits_to_f64(porf_big_of(v));
` : ''}  return (f64)(u32)v.b;
}
static inline PORF_ALWAYS_INLINE jsval porf_box(f64 val, i32 type) {
  if (type == ${TYPES.number}) return porf_box_num(val);
${bigints ? `  if (__builtin_expect(type == ${TYPES.bigint}, 0)) return porf_big_box(porf_f64_to_bits(val));
` : ''}  return porf_box_ptr((u32)val, (u32)type);
}
static inline PORF_ALWAYS_INLINE jsbits porf_pack(jsval v) { return v.b; }
static inline PORF_ALWAYS_INLINE jsbits porf_arr_pack(jsval v) { return v.b == 0 ? JV_ZERO_BITS : v.b; }
// builtins also give addresses as numbers
static inline PORF_ALWAYS_INLINE jsval porf_as(jsval v, u32 type) { return porf_box_ptr(__builtin_expect(porf_jv_is_num(v), 0) ? (u32)porf_jv_num(v) : (u32)v.b, type); }
static inline PORF_ALWAYS_INLINE jsval porf_unpack(jsbits b) { return (jsval){ b == JV_ZERO_BITS ? 0 : b }; }

${promises ? `// of the running job
static jsbits porf_async_context = JV_UNDEFINED_BITS;
// what runs next, up to the end. the collector looks into them whatever their age: a value put there needs no card
struct porf_job_list { u32* next; u32* end; u32* limit; u32* start; };
static struct porf_job_list porf_jobs = { 0 };
// rejected ones nobody handled so far
static u32* porf_promise_unhandled = NULL;
static u32 porf_promise_unhandled_head = 0;
static u32 porf_promise_unhandled_len = 0;
static u32 porf_promise_unhandled_cap = 0;
` : ''}// bloom filter of key hashes some accessor property was defined for
static u32 porf_accessor_keys[64];
// nothing is at 1
static u32 porf_function_prototype = 1;
// types with values that have an object for properties
static u8 porf_own_props[256];
// by address, most are asked in vain
static u8 porf_underlying_seen[8192];
static inline i32 porf_underlying_maybe(jsval v) {
  const u32 p = porf_jv_low(v);
  if (porf_jv_is(v, ${TYPES.array}) || (u32)porf_jv_type(v) - ${TYPED_ARRAY_TYPES[0]}u < ${TYPED_ARRAY_TYPES.length}u) return *(u32*)(MEM + p + 12) != 0;
  return porf_jv_is(v, ${TYPES.function}) || porf_underlying_seen[(p >> 4 ^ p >> 17) & 8191u];
}
// whether the buffer of a view was moved away. it still says how long it is then, but has nothing any more
${detaches ? `static i32 porf_detached;
#define PORF_VIEW_GONE(p) (__builtin_expect(porf_detached != 0, 0) && *(const i32*)(MEM + *(const u32*)(MEM + (u32)(p) + 4) - *(const u32*)(MEM + (u32)(p) + 8) - 4) < 0)` : '#define PORF_VIEW_GONE(p) 0'}
// how many bytes of a DataView can be read and written without another look, 0 for anything else. see builtins/dataview.ts
${cuts ? `// whether a buffer was moved away or got shorter
static i32 porf_cut;
` : ''}static inline __attribute__((always_inline)) u32 porf_view_bytes(u64 b) {
  if (!PORF_IS(b, ${TYPES.dataview})) return 0;
  const u32* const v = (const u32*)(MEM + (u32)b);${cuts ? `
  if (__builtin_expect(porf_cut != 0, 0) && (i64)v[2] + v[3] > *(const i32*)(MEM + (v[1] - v[2] - 4u))) return 0;` : ''}
  return v[3];
}
// -1 when that takes looking at its buffer
static inline i32 porf_typed_bytes(jsval v) {
  static const u8 size[] = { ${TYPED_ARRAY_TYPES.map(t => /8/.test(TYPE_NAMES[t]) ? 1 : /16/.test(TYPE_NAMES[t]) ? 2 : /32/.test(TYPE_NAMES[t]) ? 4 : 8).join(', ')} };
  const u32 t = (u32)porf_jv_type(v) - ${TYPED_ARRAY_TYPES[0]}u, p = porf_jv_low(v);
  if (t >= ${TYPED_ARRAY_TYPES.length}u) return -1;
  const i32 n = *(i32*)(MEM + p);
  return n < 0 || PORF_VIEW_GONE(p) ? -1 : n * size[t];
}
static u32 porf_species[256][3];
static u32 porf_plain_view[3];
${promises ? `// ic epoch + 1 at which values of a type were last known not to inherit a then
static u32 porf_thenless[256];
` : ''}static u32 porf_instances[64][4];
// see __Porffor_object_merge: state 1 seen, 2 not possible, 3 known
typedef struct { u16 from, source, to; u8 size, state; u32 epoch; u8 at[52]; } porf_merge;
static porf_merge porf_merges[128];
// [prototype, epoch + 1] with nothing enumerable up the chain
static u32 porf_unlisted[16][2];
// until then holes skip prototype lookups
static u8 porf_index_keys;
// computed keys with a shape: where it has the key, or what it becomes with it. short texts are known by what they are, others
// by their address, see porf_key_words
typedef struct { u64 a, b; u32 found, at, epoch; u16 next, last; } porf_key_slot;
static porf_key_slot porf_key_slots[2048];
#define PORF_KEY_ADDRESS 65535u
// the same once more by where a text is, for those that are asked for again. who: its bits with the shape in the upper half,
// at: which value it is, or ~0 when nobody has it for good, next: the shape the object has when it is written, 0 if it can't be
typedef struct { jsbits who; u32 at, next; } porf_key_spot;
static porf_key_spot porf_key_spots[1024];
static u8 porf_keys_young;
${getIc || setIc ? `#define PORF_IC_SITES 1
#define PORF_IC_REST ${SITES * SITE}u
// sites that know more than own data, linked, and whether that's of a prototype a minor collection can free
static u32 porf_ic_sites;
static u8 porf_ic_young;
// how often prototypes that aren't flagged yet are asked until the next one is, each makes everything known about others stale
static i32 porf_ic_wait = 64;
static i32 porf_ic_waited = 64;
// the misses of all sites, see icMega
static u32 porf_ic_mega;
#if PORF_GC_ENABLED
static inline int porf_gc_old_block(u32 p);
#endif
static void porf_ic_link(u32 slot, u32 proto) {
#if PORF_GC_ENABLED
  if (proto != 0 && !porf_gc_old_block(proto)) porf_ic_young = 1;
#endif
  u32* const rest = (u32*)(MEM + slot + PORF_IC_REST);
  if (rest[11] != 0) return;
  rest[11] = porf_ic_sites | 1u;
  porf_ic_sites = slot;
}
// what's known, for shape 0: word for its first place, more for its second, see porf_ic_more
static void porf_ic_keep(u32 slot, u32 shape, u32 word, u32 more) {
  u32* const s = (u32*)(MEM + slot);
  if (s[shape & 15u] == 0) s[shape & 15u] = word ^ (shape >> 2u) << 18u;
    else s[PORF_IC_REST / 4u + 12u + (shape >> 4u & 3u)] = more ^ shape << 16u;
}
// a collection (types 0) leaves what types lack: the prototypes of the language stay where they are
static void porf_ic_forget(i32 types) {
  u32 slot = porf_ic_sites;
  porf_ic_sites = porf_ic_young = 0;
  while (slot != 0) {
    u32* const s = (u32*)(MEM + slot);
    u32* const rest = s + PORF_IC_REST / 4u;
    const u32 next = rest[11] & ~1u;
    for (u32 i = 0; i < 16u; i++) if ((s[i] >> 18u & 3u) != (i >> 2u ^ 3u)) s[i] = 0;
    for (u32 i = 12; i < 16u; i++) if (rest[i] & 0xc000u) rest[i] = 0;
    if (types) rest[10] = 0;
    rest[11] = 0;
    if (rest[10] != 0) porf_ic_link(slot, 0);
    slot = next;
  }
}
` : ''}static u8 porf_keys_none;
// found: index + 1 | flags << 16 or 0, or nobody up the prototype chain has it: for good (see porf_root_lacks), in that epoch.
// next: the shape with it added, which nobody up there prevents as long as that
#define PORF_KEY_NONE 0x40000000u
#define PORF_KEY_LACKING 0x80000000u
// the entry of a dictionary, only a hint: for short texts by what they are, for others by their address with which key of which
// object asked << 16
static u16 porf_text_entries[8192];
static u32 porf_key_entries[32768];
// the entry of a dictionary for a short text that is asked for again (see pairs.js), as long as the dictionary is what it was
// then: every other change moves its head, only what deletes, collects or defines something on a root has to forget it.
// without an entry it's what adding one takes. an object with a shape has its value where an entry would have it, and flags
// that nobody changes
typedef struct { jsbits o, k; u64 head, rest; u8* entry; u8* flags; u32 size, hash, next; } porf_key_memo;
static porf_key_memo porf_kept = { ~0ull };
static u32 porf_kept_flags[2] = { 6u, 14u };
static void porf_key_forget(void) { porf_kept.o = ~0ull; }
// of a text or a symbol
static inline jsbits porf_key_bits(jsval k) { return k.b; }
// small numbers always have the same texts, so an address there tells the number. see porf_num_to_str
#define PORF_NUM_TEXT(p) ((u32)(p) - porf_num_strs < 8192u)
#define PORF_NUM_OF_TEXT(p) (((u32)(p) - porf_num_strs) >> 3)
// the index a text is, else -1. wide: 2 bytes a char
static inline i32 porf_text_index(u32 p, i32 wide) {
  if (PORF_NUM_TEXT(p)) return (i32)PORF_NUM_OF_TEXT(p);
  const u8* const s = MEM + p + 4u;
  const u32 n = *(const u32*)(MEM + p);
  if (n - 1u > 9u) return -1;
  u64 v = 0;
  for (u32 i = 0; i < n; i++) {
    const u32 d = (wide ? *(const u16*)(s + i * 2u) : s[i]) - 48u;
    if (d > 9u || (v == 0u && i != 0u)) return -1;
    v = v * 10u + d;
  }
  return v < 2147483647u ? (i32)v : -1;
}
// hashes no key of Object.prototype has, none until it is made
static u32 porf_root_free[64];
static u8 porf_root_made;
// those its keys have, while they are few
static u32 porf_root_hashes[32];
static u32 porf_root_count;
#define PORF_HASH_PROTO 1852231000u
static inline i32 porf_root_lacks(u32 h) { return porf_root_free[h >> 5 & 63u] >> (h & 31u) & 1u; }
// exact, for objects with so many keys that one of them shares its bit with a name
static inline i32 porf_root_has(u32 h) {
  if (porf_root_lacks(h)) return 0;
  if (!porf_root_made || porf_root_count > 32u) return 1;
  for (u32 i = 0; i < porf_root_count; i++) if (porf_root_hashes[i] == h) return 1;
  return 0;
}
static void porf_root_add(u32 h) {
  if (!porf_root_made) {
    porf_root_made = 1;
    memset(porf_root_free, 255, sizeof(porf_root_free));
    porf_root_add(PORF_HASH_PROTO);
  }
  porf_root_free[h >> 5 & 63u] &= ~(1u << (h & 31u));
  if (porf_root_count < 32u) porf_root_hashes[porf_root_count] = h;
  porf_root_count++;
  if (porf_keys_none) {
    for (u32 i = 0; i < 2048u; i++) if (porf_key_slots[i].found == PORF_KEY_NONE) porf_key_slots[i].a = porf_key_slots[i].b = 0u;
    for (u32 i = 0; i < 1024u; i++) if (porf_key_spots[i].at == ~0u) porf_key_spots[i].who = 0u;
  }
  porf_keys_none = 0;
  porf_key_forget();
}
static inline i32 porf_jv_eq(jsval a, jsval b) { return porf_jv_is_num(a) && porf_jv_is_num(b) ? porf_jv_num(a) == porf_jv_num(b) : a.b == b.b; }

// new on an explicit return: an object stands, else the instance
${st}PORF_LEAF jsval porf_ctor_ret(jsval ret, jsval thisv) {
  const i32 t = porf_jv_type(ret);
  return t > ${TYPES.symbol} && (porf_jv_ptr(ret) != 0 || t != ${TYPES.object}) && t != ${TYPES.string} && t != ${TYPES.bytestring} ? ret : thisv;
}

static inline i32 porf_nullish(jsval v) {
  return v.b == JV_UNDEFINED_BITS || v.b == porf_box_ptr(0, ${TYPES.object}).b;
}

// saturating f64 -> int (JS semantics handled above; this is trunc_sat)
${st}PORF_LEAF i32 porf_sat_i32_call(f64 d) {
  if (d != d) return 0;
  return d < 0.0 ? -2147483648 : 2147483647;
}
${st}PORF_LEAF u32 porf_sat_u32_call(f64 d) {
  return d == d && d > 0.0 ? 4294967295u : 0;
}
// NaN and saturating ends out of line
static inline i32 porf_sat_i32(f64 d) {
  if (d > -2147483649.0 && d < 2147483648.0) return (i32)d;
  return porf_sat_i32_call(d);
}
static inline u32 porf_sat_u32(f64 d) {
  if (d > -1.0 && d < 4294967296.0) return (u32)d;
  return porf_sat_u32_call(d);
}
// arm64 saturates so in one instruction, what the compiler can range stays in c to fold
#if defined(__aarch64__) && !defined(__TINYC__)
#define PORF_FOLDS(d) __builtin_constant_p((d) >= -2147483648.0 && (d) <= 4294967295.0)
static inline i32 porf_f64_to_i32(f64 d) {
  if (PORF_FOLDS(d)) return porf_sat_i32(d);
  i32 r;
  __asm__("fcvtzs %w0, %d1" : "=r"(r) : "w"(d));
  return r;
}
static inline u32 porf_f64_to_u32(f64 d) {
  if (PORF_FOLDS(d)) return porf_sat_u32(d);
  u32 r;
  __asm__("fcvtzu %w0, %d1" : "=r"(r) : "w"(d));
  return r;
}
#else
#define porf_f64_to_i32 porf_sat_i32
#define porf_f64_to_u32 porf_sat_u32
#endif
// js %: fmod takes 20 times as long as a division. Up to 2^53 a quotient cut to an integer is right or one too high, and
// what it leaves is exact in one step
static inline f64 porf_mod(f64 a, f64 b) {
  const f64 x = fabs(a), y = fabs(b);
#if (defined(__aarch64__) || defined(__FMA__)) && !defined(__TINYC__)
  const f64 q = trunc(x / y);
  if (q <= 9007199254740992.0 && y <= 1.7976931348623157e308) {
    const f64 r = __builtin_fma(-q, y, x);
    return copysign(r < 0.0 ? r + y : r, a);
  }
#else
  if (x <= 9007199254740992.0 && y >= 1.0 && y <= 9007199254740992.0) {
    const i64 n = (i64)x, d = (i64)y;
    if ((f64)n == x && (f64)d == y) {
      const i64 r = n - (i64)(x / y) * d;
      return copysign((f64)(r < 0 ? r + d : r), a);
    }
  }
#endif
  return fmod(a, b);
}

// by an integer up to 2^31. The inverse is slightly too low, so the quotient is right or one too low
static inline f64 porf_mod_by(f64 a, f64 b, f64 inverse) {
  const f64 x = fabs(a);
#if (defined(__aarch64__) || defined(__FMA__)) && !defined(__TINYC__)
  const f64 q = trunc(x * inverse);
  if (q <= 1125899906842624.0) {
    const f64 r = __builtin_fma(-q, b, x);
    return copysign(r >= b ? r - b : r, a);
  }
#else
  if (x <= 1125899906842624.0) {
    const f64 r = x - (f64)(i64)(x * inverse) * b;
    return copysign(r >= b ? r - b : r, a);
  }
#endif
  return fmod(a, b);
}

// exact for powers of two, the sign is of what is divided
static inline f64 porf_mod_two(f64 a, f64 b, f64 inverse) {
  const f64 q = a * inverse;
  if (!(q > -9e18 && q < 9e18)) return fmod(a, b);
  return copysign(a - (f64)(i64)q * b, a);
}

// ToUint32: in i64 range the cast truncates and wraps exactly
${st}PORF_SELDOM u32 porf_to_uint32_call(f64 d) {
  if (d != d || d == INFINITY || d == -INFINITY) return 0;
  const f64 w = fmod(d, 4294967296.0);
  return (u32)(i64)(w < 0.0 ? w + 4294967296.0 : w);
}
static inline u32 porf_to_uint32(f64 d) {
  if (d > -9223372036854775808.0 && d < 9223372036854775808.0) return (u32)(i64)d;
  return porf_to_uint32_call(d);
}

static inline i32 porf_clz32(u32 x) { return x ? __builtin_clz(x) : 32; }
// NaN if either is, -0 is below 0
static inline f64 porf_min(f64 a, f64 b) { return a < b ? a : b < a ? b : a == b ? (signbit(a) ? a : b) : a + b; }
static inline f64 porf_max(f64 a, f64 b) { return a > b ? a : b > a ? b : a == b ? (signbit(a) ? b : a) : a + b; }
#ifdef __TINYC__
static inline u16 __builtin_bswap16(u16 x) { return (u16)(x << 8 | x >> 8); }
static inline u32 __builtin_bswap32(u32 x) { return (u32)__builtin_bswap16((u16)x) << 16 | __builtin_bswap16((u16)(x >> 16)); }
static inline u64 __builtin_bswap64(u64 x) { return (u64)__builtin_bswap32((u32)x) << 32 | __builtin_bswap32((u32)(x >> 32)); }
#endif
static inline u16 porf_view_u16(const char* p, i32 le) { u16 x; memcpy(&x, p, 2); return le ? x : __builtin_bswap16(x); }
static inline u32 porf_view_u32(const char* p, i32 le) { u32 x; memcpy(&x, p, 4); return le ? x : __builtin_bswap32(x); }
static inline u64 porf_view_u64(const char* p, i32 le) { u64 x; memcpy(&x, p, 8); return le ? x : __builtin_bswap64(x); }
static inline i32 porf_view_getUint8(const char* p, i32 le) { (void)le; return *(const u8*)p; }
static inline i32 porf_view_getInt8(const char* p, i32 le) { (void)le; return *(const int8_t*)p; }
static inline i32 porf_view_getUint16(const char* p, i32 le) { return porf_view_u16(p, le); }
static inline i32 porf_view_getInt16(const char* p, i32 le) { return (int16_t)porf_view_u16(p, le); }
static inline u32 porf_view_getUint32(const char* p, i32 le) { return porf_view_u32(p, le); }
static inline i32 porf_view_getInt32(const char* p, i32 le) { return (i32)porf_view_u32(p, le); }
static inline f64 porf_view_getFloat32(const char* p, i32 le) { const u32 x = porf_view_u32(p, le); f32 f; memcpy(&f, &x, 4); return f; }
static inline f64 porf_view_getFloat64(const char* p, i32 le) { const u64 x = porf_view_u64(p, le); f64 f; memcpy(&f, &x, 8); return f; }
static inline void porf_view_setUint8(char* p, u32 x, i32 le) { (void)le; *(u8*)p = (u8)x; }
static inline void porf_view_setInt8(char* p, u32 x, i32 le) { porf_view_setUint8(p, x, le); }
static inline void porf_view_setUint16(char* p, u32 v, i32 le) { const u16 x = le ? (u16)v : __builtin_bswap16((u16)v); memcpy(p, &x, 2); }
static inline void porf_view_setInt16(char* p, u32 x, i32 le) { porf_view_setUint16(p, x, le); }
static inline void porf_view_setUint32(char* p, u32 x, i32 le) { if (!le) x = __builtin_bswap32(x); memcpy(p, &x, 4); }
static inline void porf_view_setInt32(char* p, u32 x, i32 le) { porf_view_setUint32(p, x, le); }
static inline void porf_view_setFloat32(char* p, f64 v, i32 le) { const f32 f = (f32)v; u32 x; memcpy(&x, &f, 4); porf_view_setUint32(p, x, le); }
static inline void porf_view_setFloat64(char* p, f64 v, i32 le) { u64 x; memcpy(&x, &v, 8); if (!le) x = __builtin_bswap64(x); memcpy(p, &x, 8); }
static inline f64 porf_round(f64 d) { f64 r = floor(d); if (d - r >= 0.5) r += 1.0; return copysign(r, d); }

static struct timespec porf_performance_start;
static f64 porf_performance_time_origin_value = 0.0;
static int porf_performance_started = 0;

static inline void porf_performance_init(void) {
  if (!porf_performance_started) {
    struct timespec real;
    clock_gettime(CLOCK_REALTIME, &real);
    clock_gettime(CLOCK_MONOTONIC, &porf_performance_start);
    porf_performance_time_origin_value = (f64)real.tv_sec * 1000.0 + (f64)real.tv_nsec / 1.0e6;
    porf_performance_started = 1;
  }
}

${sti}f64 porf_performance_now(void) {
  porf_performance_init();

  struct timespec now;
  clock_gettime(CLOCK_MONOTONIC, &now);

  i64 sec = (i64)now.tv_sec - (i64)porf_performance_start.tv_sec;
  i64 nsec = (i64)now.tv_nsec - (i64)porf_performance_start.tv_nsec;
  if (nsec < 0) {
    sec--;
    nsec += 1000000000ll;
  }
  return (f64)sec * 1000.0 + (f64)nsec / 1.0e6;
}

${sti}f64 porf_performance_time_origin(void) {
  porf_performance_init();
  return porf_performance_time_origin_value;
}

${dates ? '' : `${sti}void porf_tz_changed(void) { tzset(); }

`}// unaligned access (DataView, object entry values): memcpy folds to plain loads on x86/arm
// tcc: plain derefs instead - it emits real memcpy calls, and it never optimizes on alignment UB
#ifdef __TINYC__
#define porf_load_un_u16(p) (*(const u16*)(p))
#define porf_load_un_u32(p) (*(const u32*)(p))
#define porf_load_un_u64(p) (*(const u64*)(p))
#define porf_load_un_f32(p) (*(const f32*)(p))
#define porf_load_un_f64(p) (*(const f64*)(p))
#define porf_store_un_u16(p, v) (*(u16*)(p) = (v))
#define porf_store_un_u32(p, v) (*(u32*)(p) = (v))
#define porf_store_un_u64(p, v) (*(u64*)(p) = (v))
#define porf_store_un_f32(p, v) (*(f32*)(p) = (v))
#define porf_store_un_f64(p, v) (*(f64*)(p) = (v))
#else
#define PORF_UN(ctype) \\
  static inline ctype porf_load_un_##ctype(const u8* p) { ctype v; memcpy(&v, p, sizeof v); return v; } \\
  static inline void porf_store_un_##ctype(u8* p, ctype v) { memcpy(p, &v, sizeof v); }
PORF_UN(u16) PORF_UN(u32) PORF_UN(u64) PORF_UN(f32) PORF_UN(f64)
#endif

// exceptions: a try saves its registers and a throw loads them again, exception is a jsval
#if defined(__LP64__) && (defined(__x86_64__) || (defined(__aarch64__) && defined(__clang__))) && \\
    !defined(__TINYC__) && !defined(__CYGWIN__) && !defined(__CET__) && !defined(__ARM_FEATURE_GCS_DEFAULT)
// setjmp without libc's call, pointer mangling and shadow stack
#ifdef __aarch64__
typedef u64 porf_try_regs[22];
__attribute__((naked, noinline, returns_twice)) ${st}i32 porf_try_save(u64* regs) {
  __asm__("stp x19, x20, [x0]\\n stp x21, x22, [x0, #16]\\n stp x23, x24, [x0, #32]\\n stp x25, x26, [x0, #48]\\n stp x27, x28, [x0, #64]\\n"
          "stp d8, d9, [x0, #80]\\n stp d10, d11, [x0, #96]\\n stp d12, d13, [x0, #112]\\n stp d14, d15, [x0, #128]\\n"
          "mov x1, sp\\n stp x29, x30, [x0, #144]\\n str x1, [x0, #160]\\n mov w0, #0\\n ret");
}
#define porf_try_load(regs) do { \\
    register const u64* _regs __asm__("x1") = (regs); \\
    __asm__ volatile("ldp x19, x20, [x1]\\n ldp x21, x22, [x1, #16]\\n ldp x23, x24, [x1, #32]\\n ldp x25, x26, [x1, #48]\\n ldp x27, x28, [x1, #64]\\n" \\
                     "ldp d8, d9, [x1, #80]\\n ldp d10, d11, [x1, #96]\\n ldp d12, d13, [x1, #112]\\n ldp d14, d15, [x1, #128]\\n" \\
                     "ldp x29, x30, [x1, #144]\\n ldr x1, [x1, #160]\\n mov sp, x1\\n mov w0, #1\\n br x30" : : "r"(_regs) : "memory"); \\
    __builtin_unreachable(); \\
  } while (0)
#else
typedef u64 porf_try_regs[8];
__attribute__((naked, noinline, returns_twice)) ${st}i32 porf_try_save(u64* regs) {
  __asm__("movq %rbx, (%rdi)\\n movq %rbp, 8(%rdi)\\n movq %r12, 16(%rdi)\\n movq %r13, 24(%rdi)\\n movq %r14, 32(%rdi)\\n movq %r15, 40(%rdi)\\n"
          "leaq 8(%rsp), %rax\\n movq %rax, 48(%rdi)\\n movq (%rsp), %rax\\n movq %rax, 56(%rdi)\\n xorl %eax, %eax\\n ret");
}
#define porf_try_load(regs) do { \\
    register const u64* _regs __asm__("rdi") = (regs); \\
    __asm__ volatile("movq (%%rdi), %%rbx\\n movq 8(%%rdi), %%rbp\\n movq 16(%%rdi), %%r12\\n movq 24(%%rdi), %%r13\\n movq 32(%%rdi), %%r14\\n movq 40(%%rdi), %%r15\\n" \\
                     "movq 48(%%rdi), %%rsp\\n movl $1, %%eax\\n jmpq *56(%%rdi)" : : "r"(_regs) : "memory"); \\
    __builtin_unreachable(); \\
  } while (0)
#endif
#else
typedef jmp_buf porf_try_regs;
#define PORF_TRY_LIBC
#define porf_try_save _setjmp
#define porf_try_load(regs) _longjmp(regs, 1)
#endif
// a throw would bring back what a register held at the try
#ifdef __TINYC__
#define PORF_IN_MEMORY(x)
#else
#define PORF_IN_MEMORY(x) __asm__ volatile("" : : "r"(&(x)) : "memory")
#endif
${st}porf_try_regs* porf_try_data;
// what is left below is for throwing
${st}uintptr_t porf_stack_low = 0;
${promises ? `${st}uintptr_t porf_direct_low = UINTPTR_MAX; // below it functions wait instead of going on
` : ''}\
#if defined(__x86_64__) && (defined(__GNUC__) || defined(__clang__))
#define PORF_SP(x) uintptr_t x; __asm__("movq %%rsp, %0" : "=r"(x))
#elif defined(__aarch64__) && (defined(__GNUC__) || defined(__clang__))
#define PORF_SP(x) uintptr_t x; __asm__("mov %0, sp" : "=r"(x))
#else
#define PORF_SP(x) const uintptr_t x = (uintptr_t)__builtin_frame_address(0)
#endif
PORF_NORETURN ${st}void porf_stack_overflow(void);
// a call that goes round forever has to end there, not become a loop
#if defined(__clang__)
#define PORF_ROUND __attribute__((disable_tail_calls))
#elif defined(__GNUC__) && !defined(__TINYC__)
#define PORF_ROUND __attribute__((optimize("no-optimize-sibling-calls")))
#else
#define PORF_ROUND
#endif
#define PORF_STACK() do { PORF_SP(_sp); if (__builtin_expect(_sp < porf_stack_low, 0)) porf_stack_overflow(); } while (0)
${st}i32 porf_try_cap = 0;
${st}i32 porf_try_depth = 0;
${st}jsval porf_exception = { JV_UNDEFINED_BITS };

${st}void porf_try_grow(void) {
  const i32 was = porf_try_cap;
  while (porf_try_depth > porf_try_cap) porf_try_cap = porf_try_cap ? porf_try_cap << 1 : 8;
  porf_try_data = (porf_try_regs*)realloc(porf_try_data, (size_t)porf_try_cap * sizeof(porf_try_regs));
  if (!porf_try_data) abort();
  memset(porf_try_data + was, 0, (size_t)(porf_try_cap - was) * sizeof(porf_try_regs)); // a gc looks through them
}
${sti}porf_try_regs* porf_try_ensure(void) {
  if (porf_try_depth > porf_try_cap) porf_try_grow();
  return porf_try_data;
}

// innermost open iterator record of the running coroutine
${st}jsval porf_iter_open = { JV_UNDEFINED_BITS };
${st}i32 porf_iter_base = 0;
${iterClose ? `static void porf_iter_unwind(void);
` : ''}\
${toStr ? `PORF_CC jsval ${toStr}(jsval);
` : ''}\
${st}u64 (PORF_CC *porf_typed_text)(u64) = NULL;
${fatal ? `PORF_CC jsval ${fatal}(jsval);
` : ''}\
// an array in itself is empty there
typedef struct { u32 of; i32 depth; } porf_joining;
static porf_joining* porf_joins = NULL;
static u32 porf_join_count = 0, porf_join_cap = 0;
${st}i32 porf_join_enter(u32 of) {
  for (u32 i = porf_join_count; i > 0; i--) if (porf_joins[i - 1].of == of) return 0;
  if (porf_join_count == porf_join_cap) {
    porf_join_cap = porf_join_cap ? porf_join_cap * 2 : 16;
    porf_joins = realloc(porf_joins, porf_join_cap * sizeof(*porf_joins));
    if (!porf_joins) abort();
  }
  porf_joins[porf_join_count].of = of;
  porf_joins[porf_join_count++].depth = porf_try_depth;
  return 1;
}
${st}void porf_join_leave(void) { porf_join_count--; }
PORF_NORETURN ${st}void porf_throw(jsval v) {
  while (porf_join_count > 0 && porf_joins[porf_join_count - 1].depth >= porf_try_depth) porf_join_count--;
  porf_exception = v;
${iterClose ? `  porf_iter_unwind();
` : ''}\
  if (porf_try_depth > 0) porf_try_load(porf_try_data[porf_try_depth - 1]);
${fatal ? `  ${fatal}(v);
` : ''}\
${toStr ? `
  static i32 _uncaught_busy = 0;
  if (!_uncaught_busy) {
    _uncaught_busy = 1;
    const jsval _s = porf_typed_text && porf_jv_is(v, ${TYPES.__porffor_typed}) ? porf_unpack(porf_typed_text(porf_pack(v))) : ${toStr}(v);
    const i32 _st = porf_jv_type(_s);
    const u32 _sp = porf_jv_ptr(_s);
    if ((_st == ${TYPES.bytestring} || _st == ${TYPES.string}) && _sp) {
      const u32 _sl = *(u32*)(MEM + _sp);
      u8* const _utf8 = malloc((size_t)_sl * 3 + 1);
      size_t _n = 0;
      for (u32 _i = 0; _utf8 && _i < _sl; _i++) {
        u32 _c = _st == ${TYPES.bytestring} ? MEM[_sp + 4 + _i] : porf_load_un_u16(MEM + _sp + 4 + _i * 2);
        if (_c >> 10 == 0x36 && _i + 1 < _sl) {
          const u32 _d = porf_load_un_u16(MEM + _sp + 6 + _i * 2);
          if (_d >> 10 == 0x37) { _c = 0x10000 + ((_c & 0x3ff) << 10) + (_d & 0x3ff); _i++; }
        }
        if (_c >> 11 == 0x1b) _c = 0xfffd;
        if (_c < 0x80) { _utf8[_n++] = _c; continue; }
        if (_c < 0x800) _utf8[_n++] = 0xc0 | _c >> 6;
        else {
          if (_c < 0x10000) _utf8[_n++] = 0xe0 | _c >> 12;
          else { _utf8[_n++] = 0xf0 | _c >> 18; _utf8[_n++] = 0x80 | (_c >> 12 & 0x3f); }
          _utf8[_n++] = 0x80 | (_c >> 6 & 0x3f);
        }
        _utf8[_n++] = 0x80 | (_c & 0x3f);
      }
      fputs("Uncaught ", stderr);
      if (_n) fwrite(_utf8, 1, _n, stderr);
      fputc('\\n', stderr);
      exit(1);
    }
  }
` : ''}\
  fprintf(stderr, "Uncaught exception\\n");
  exit(1);
}

// internal throws construct a standard error (message jsval at +0, like the error
// builtins) so a caught internal error behaves identically to a \`new X(msg)\` one
${sti}u32 porf_alloc(u32 bytes, u32 typeId);
PORF_NORETURN ${st}void porf_throw_with(i32 errType, jsbits text) {
  const u32 p = porf_alloc(8, (u32)errType);
  *(jsbits*)(MEM + p) = text;
  porf_throw(porf_box((f64)p, errType));
}
PORF_NORETURN ${st}void porf_throw_new(i32 errType, u32 msgId) { porf_throw_with(errType, JV_PATTERN | ((u64)${TYPES.bytestring} << 43) | msgId); }
// with a text only programs that can throw it carry
${st}u32 porf_text(const char* text) {
  const u32 n = (u32)strlen(text), s = porf_alloc(4 + n, ${TYPES.bytestring});
  *(u32*)(MEM + s) = n;
  memcpy(MEM + s + 4, text, n);
  return s;
}
PORF_NORETURN ${st}void porf_throw_text(i32 errType, const char* text) { porf_throw_new(errType, porf_text(text)); }
// a call of something that is none
PORF_NORETURN ${st}void porf_throw_nonfn(jsval fn) {
  porf_throw_text(${TYPES.typeerror}, porf_jv_eq(fn, JV_UNDEFINED) ? "undefined is not a function" : porf_nullish(fn) ? "null is not a function" : "value is not a function");
}

${st}void porf_stack_find(void) {
  struct rlimit lim;
  if (getrlimit(RLIMIT_STACK, &lim) != 0) return;
  const uintptr_t size = lim.rlim_cur == RLIM_INFINITY || lim.rlim_cur > (1u << 28) ? 1u << 28 : (uintptr_t)lim.rlim_cur;
  const uintptr_t here = (uintptr_t)__builtin_frame_address(0), keep = size / 8 < 262144 ? size / 8 : 262144;
  porf_stack_low = here - size + keep + 65536; // arguments and the environment are on it as well
${promises ? `  porf_direct_low = here - size / 2;
` : ''}\
}
PORF_NORETURN ${st}void porf_stack_overflow(void) {
  const uintptr_t low = porf_stack_low;
  porf_stack_low = 0;
  const u32 p = porf_alloc(8, ${TYPES.rangeerror});
  *(jsbits*)(MEM + p) = JV_PATTERN | ((u64)${TYPES.bytestring} << 43) | porf_stack_text;
  porf_stack_low = low;
  porf_throw(porf_box((f64)p, ${TYPES.rangeerror}));
}

PORF_NORETURN ${st}void porf_unreachable(const char* msg) {
  fprintf(stderr, "porffor: unreachable%s%s\\n", msg ? ": " : "", msg ? msg : "");
  abort();
}

// a text that only one place holds can have room: more is added behind it until a read of that place seals it.
// the kind of its block says so, with the size of that as 2 to the power of this. 32 and more are for all others
#define PORF_STR_ROOM(p) ((u32)(u8)(porf_gc_kinds[(p) >> 4] - PORF_GC_KIND_GROWS))
// how many texts were read to add to them while something else runs first, which must not free them
static u32 porf_str_held = 0;
// characters of the longest text, the same as in Node
#define PORF_STR_MOST 536870888u
PORF_NORETURN ${st}void porf_str_too_long(void) { porf_throw_text(${TYPES.rangeerror}, "Invalid string length"); }

// deepest stack a collection has scanned
static uintptr_t porf_gc_stack_lo = UINTPTR_MAX;

// @file gc
// zero the stack below, so stale words don't become false roots
${st}__attribute__((noinline)) void porf_scrub(size_t depth) {
  u8* pad = __builtin_alloca(depth);
  memset(pad, 0, depth);
  __asm__ volatile("" : : "r"(pad) : "memory");
}
${prefs.gc === false ? PORF_BUMP_ALLOC() : PORF_GC_ALLOC(shifts, frames, promises, parses, tables)}
// @file

// before blocking, as deep as a gc has scanned
${st}void porf_scrub_stack(void) {
  const uintptr_t here = (uintptr_t)__builtin_frame_address(0);
  size_t depth = here > porf_gc_stack_lo ? here - porf_gc_stack_lo + 1024 : 0;
  if (depth < 16384) depth = 16384;
  if (depth > 262144) depth = 262144;
  porf_scrub(depth);
}

// event loop waits: an idle collection that comes due meanwhile runs then
${st}void porf_idle_sleep(f64 ms) {
  const i64 idle_in = porf_gc_idle_due();
  const f64 now = idle_in >= 0 && (f64)idle_in < ms ? (f64)idle_in : ms;
  struct timespec ts = { (time_t)(now / 1000), (long)((now - (f64)((i64)now / 1000) * 1000) * 1e6) };
  nanosleep(&ts, NULL);
  if (now == ms) return;
  porf_gc_idle();
  porf_idle_sleep(ms - now);
}

// array:      [len i32 @0][ent u32 @4][cap i32 @8]; entries = jsval[cap]
// object:     [count i32 @0][bcap i32 @4][ent u32 @8][buckets u32 @12]
//             entries = {key jsval, val jsval}[count] in insertion order
//             buckets = i32[bcap] entry indices, -1 empty (ordered hashmap)
// bytestring: [len u32 @0][bytes @4]
// function:   [fnIdx u32 @0][env u32 @4][its properties u32 @8]; env = jsval slots
// array header padded to 16 so inline entries stay 8-aligned
#define PORF_ARR_LEN(a) (*(i32*)(MEM + (a)))
#define PORF_ARR_ENT(a) (*(u32*)(MEM + (a) + 4))
#define PORF_ARR_CAP(a) (*(i32*)(MEM + (a) + 8))
// cached underlying object (props beyond the elements), see __Porffor_object_underlyingPtr
#define PORF_ARR_UNDERLYING(a) (*(u32*)(MEM + (a) + 12))

PORF_NORETURN ${st}void porf_arr_oom(u64 slots) {
  fprintf(stderr, "porffor: out of memory (array of %llu elements)\\n", (unsigned long long)slots);
  abort();
}

${sti}u32 porf_arr_start(u32 a, i32 len) {
  PORF_ARR_LEN(a) = len; PORF_ARR_ENT(a) = a + 16; PORF_ARR_CAP(a) = 4; PORF_ARR_UNDERLYING(a) = 0;
  memset(MEM + a + 16, 0, 32);
  return a;
}
${sti}u32 porf_obj_start(u32 o, u32 head, u32 word) {
  *(u32*)(MEM + o) = head; *(u32*)(MEM + o + 4) = word; *(u32*)(MEM + o + 8) = 0; *(u32*)(MEM + o + 12) = o + 16;
  return o;
}
// what is small and of a known size has no frame, only where its window is used up. the first classes are 16 bytes apart
${st}PORF_NOINLINE u32 porf_arr_small_slow(i32 len) { return porf_arr_start(porf_alloc(48u, ${TYPES.array}), len); }
${st}PORF_NOINLINE u32 porf_obj_small_slow(u32 head, u32 bytes, u32 word) { return porf_obj_start(porf_alloc(bytes, ${TYPES.object}), head, word); }
#if PORF_GC_ENABLED
#define PORF_ROOM(bytes) __builtin_expect(porf_gc_active[((bytes) >> 4) - 1u].cur < porf_gc_active[((bytes) >> 4) - 1u].end, 1)
#define PORF_SMALL(bytes, typeId) porf_alloc_window(((bytes) >> 4) - 1u, bytes, typeId)
// in place whatever the size, which is known mostly
#define PORF_PLACED(bytes, typeId) (__builtin_constant_p(bytes) ? porf_alloc_window(porf_gc_cls_lut[((bytes) + 7u) >> 3], porf_gc_cls_size[porf_gc_cls_lut[((bytes) + 7u) >> 3]], typeId) : porf_alloc(bytes, typeId))
#else
#define PORF_ROOM(bytes) 1
#define PORF_SMALL(bytes, typeId) porf_alloc(bytes, typeId)
#define PORF_PLACED(bytes, typeId) porf_alloc(bytes, typeId)
#endif
${st}PORF_NOINLINE u32 porf_arr_small(i32 len) { return PORF_ROOM(48u) ? porf_arr_start(PORF_SMALL(48u, ${TYPES.array}), len) : porf_arr_small_slow(len); }
// head: how many properties it has and has room for, up to eight, word: its shape << 16. their values are still to be set
${st}PORF_NOINLINE u32 porf_obj_small(u32 head, u32 bytes, u32 word) { return PORF_ROOM(bytes) ? porf_obj_start(PORF_SMALL(bytes, ${TYPES.object}), head, word) : porf_obj_small_slow(head, bytes, word); }
// the same for who keeps its registers, see rare.js
${st}PORF_RARE u32 porf_arr_small_rare(i32 len) { return porf_arr_small_slow(len); }
${st}PORF_RARE u32 porf_obj_small_rare(u32 head, u32 bytes, u32 word) { return porf_obj_small_slow(head, bytes, word); }
${st}PORF_LEAF u32 rare_porf_arr_small(i32 len) { return PORF_ROOM(48u) ? porf_arr_start(PORF_SMALL(48u, ${TYPES.array}), len) : porf_arr_small_rare(len); }
${st}PORF_LEAF u32 rare_porf_obj_small(u32 head, u32 bytes, u32 word) { return PORF_ROOM(bytes) ? porf_obj_start(PORF_SMALL(bytes, ${TYPES.object}), head, word) : porf_obj_small_rare(head, bytes, word); }
${st}u32 porf_arr_room(i32 len, i32 cap) {
  if (cap < len) cap = len;
  if (cap < 4) cap = 4;
  if ((u64)cap > (PORF_HEAP_LIMIT >> 3)) porf_arr_oom((u64)cap);
  const u32 a = porf_alloc(16 + ((u32)cap << 3), ${TYPES.array});
  PORF_ARR_LEN(a) = len; PORF_ARR_ENT(a) = a + 16; PORF_ARR_CAP(a) = cap; PORF_ARR_UNDERLYING(a) = 0;
  porf_zero(MEM + a + 16, (size_t)cap << 3);
  return a;
}
${sti}u32 porf_arr_new(i32 len, i32 cap) {
  return len <= 4 && cap <= 4 ? porf_arr_small(len) : porf_arr_room(len, cap);
}



// for as many elements as another array has, which can be mostly holes
static inline u32 porf_room(f64 n) { return n > 4 ? n < 1048576 ? (u32)n : 1048576u : 4u; }

// length can exceed capacity (a.length = n doesn't grow): slots past cap are holes
${sti}int porf_arr_has_own(u32 a, u32 i) {
  if (i >= (u32)PORF_ARR_LEN(a) || i >= (u32)PORF_ARR_CAP(a)) return 0;
  return *(jsbits*)(MEM + PORF_ARR_ENT(a) + ((u64)i << 3)) != 0;
}

// packed with the bit of heap BigInts so other reads don't look for it
#define PORF_ROPE_BITS (JV_PATTERN | (${TYPES.__porffor_rope}ull << 43) | (1ull << 42))
${st}PORF_NOINLINE jsval porf_arr_get_rope(u32 a, u32 i, jsbits b);
${sti}jsval porf_arr_get(u32 a, u32 i) {
  if (i >= (u32)PORF_ARR_LEN(a) || i >= (u32)PORF_ARR_CAP(a)) return JV_UNDEFINED;
  const jsbits b = *(jsbits*)(MEM + PORF_ARR_ENT(a) + ((u64)i << 3));
  if (b == 0) return JV_UNDEFINED;
  if (__builtin_expect((b & PORF_ROPE_BITS) == PORF_ROPE_BITS, 0)) return porf_arr_get_rope(a, i, b);
  return porf_unpack(b);
}

${st}PORF_SELDOM u32 porf_arr_grow(u32 a, u32 need) {
  u64 cap = (u32)PORF_ARR_CAP(a);
  if (need <= cap) return PORF_ARR_ENT(a);
  const u32 copy = (u32)PORF_ARR_LEN(a) < cap ? (u32)PORF_ARR_LEN(a) : (u32)cap;
  while (cap < need) cap += (cap >> 1) + 8;
  if (cap > (PORF_HEAP_LIMIT >> 3)) {
    if ((u64)need > (PORF_HEAP_LIMIT >> 3)) porf_arr_oom(need);
    cap = need;
  }
  const u32 req = (u32)cap << 3;
  const u32 ent = porf_alloc(req, 250u);
  const u32 old = PORF_ARR_ENT(a);
  memcpy(MEM + ent, MEM + old, (size_t)copy << 3);
  const u32 zend = porf_gc_alloc_size(ent, req);
  if (zend > (copy << 3)) memset(MEM + ent + ((u64)copy << 3), 0, (size_t)zend - ((size_t)copy << 3));
  if (zend > req && (zend >> 3) <= (PORF_HEAP_LIMIT >> 3)) cap = zend >> 3;
  porf_gc_entries_moved(old != a + 16u ? old : 0u, ent);
  PORF_ARR_ENT(a) = ent; PORF_ARR_CAP(a) = (i32)cap;
  porf_gc_card_fast(a);
  return ent;
}

// frozen, sealed, not extensible, or with setters, read-only elements or a read-only length
${sti}i32 porf_arr_fixed(u32 a) { const u32 u = PORF_ARR_UNDERLYING(a); return __builtin_expect(u != 0, 0) && (MEM[u + 4] & 4) != 0; }
// the bits of an element that may be written, 0 for gaps and everything else
${sti}jsbits porf_arr_writable(u32 a, i64 i) { return i >= 0 && i < (i64)PORF_ARR_LEN(a) && i < (i64)PORF_ARR_CAP(a) && !porf_arr_fixed(a) ? *(jsbits*)(MEM + PORF_ARR_ENT(a) + ((u64)i << 3)) : 0; }
${sti}void porf_arr_set(u32 a, u32 i, jsval v) {
  const i32 len = PORF_ARR_LEN(a);
  if (__builtin_expect(i >= (u32)PORF_ARR_CAP(a), 0)) porf_arr_grow(a, i + 1u);
  if (i >= (u32)len) PORF_ARR_LEN(a) = (i32)i + 1;
  const u32 ent = PORF_ARR_ENT(a);
  *(jsbits*)(MEM + ent + ((u64)i << 3)) = porf_arr_pack(v);
  // separate entries take the slot's card, the header's would rescan every element
  if (porf_gc_type_can_reference(porf_jv_type(v))) {
    if (ent != a + 16u) porf_gc_barrier_slot(a, ent, ent + (i << 3));
      else porf_gc_card_fast(a);
  }
}

// a function value: [fnIdx u32][env u32][its properties u32, 0 until something asks]
${sti}u32 porf_fn_start(u32 rec, u32 idx, u32 env) {
  *(u32*)(MEM + rec) = idx;
  *(u32*)(MEM + rec + 4) = env;
  *(u32*)(MEM + rec + 8) = 0;
  return rec;
}
${st}PORF_NOINLINE u32 porf_fn_new(u32 idx, u32 env) { return porf_fn_start(porf_alloc(12, ${TYPES.function}), idx, env); }
${st}PORF_RARE u32 porf_fn_rare(u32 idx, u32 env) { return porf_fn_new(idx, env); }
${st}PORF_LEAF u32 rare_porf_fn_new(u32 idx, u32 env) { return PORF_ROOM(16u) ? porf_fn_start(PORF_SMALL(16u, ${TYPES.function}), idx, env) : porf_fn_rare(idx, env); }


// copy of a static array template, nested ones too
${st}u32 porf_arr_clone_static(u32 src) {
  const i32 len = PORF_ARR_LEN(src);
  const u32 a = porf_arr_new(len, len);
  memcpy(MEM + PORF_ARR_ENT(a), MEM + src + 16, (size_t)len << 3);
  for (i32 i = 0; i < len; i++) {
    const jsbits b = *(jsbits*)(MEM + src + 16 + ((u64)i << 3));
    if ((b & (JV_PATTERN | (0xFFull << 43))) == (JV_PATTERN | ((u64)${TYPES.array} << 43))) porf_arr_set(a, (u32)i, porf_box(porf_arr_clone_static((u32)b), ${TYPES.array}));
  }
  return a;
}
${iterClose ? `
${st}void porf_iter_link(jsval rec) {
  porf_arr_set(porf_jv_ptr(rec), 4, porf_iter_open);
  porf_arr_set(porf_jv_ptr(rec), 5, porf_box_num((f64)(porf_try_depth - porf_iter_base)));
  porf_iter_open = rec;
}

${st}void porf_iter_unlink(void) {
  porf_iter_open = porf_arr_get(porf_jv_ptr(porf_iter_open), 4);
}

// nothing has the record any more
${st}void porf_iter_done(u32 rec) {
  porf_iter_unlink();
  if (porf_jv_val(porf_unpack(((const jsbits*)(MEM + PORF_ARR_ENT(rec)))[3])) == 0.0) porf_iter_spare = rec;
}

PORF_CC jsval ${iterClose}(jsval);

// close the records a throw leaves, dropping errors from closing unless it is a generator return
static void porf_iter_unwind(void) {
  jsval exception = porf_exception;
  while (porf_jv_type(porf_iter_open) != ${TYPES.undefined} &&
         porf_iter_base + (i32)porf_jv_val(porf_arr_get(porf_jv_ptr(porf_iter_open), 5)) >= porf_try_depth) {
    const jsval rec = porf_iter_open;
    porf_iter_open = porf_arr_get(porf_jv_ptr(rec), 4);
    const i32 depth = porf_try_depth++;
    if (porf_try_save(porf_try_ensure()[depth]) == 0) ${iterClose}(rec);
      else if (porf_jv_eq(exception, porf_box(0.0, ${TYPES.__porffor_generator}))) exception = porf_exception;
    porf_try_depth = depth;
  }
  porf_exception = exception;
}
` : ''}
${st}void porf_arr_delete(u32 a, u32 i) {
  if (i >= (u32)PORF_ARR_LEN(a) || i >= (u32)PORF_ARR_CAP(a)) return;
  *(jsbits*)(MEM + PORF_ARR_ENT(a) + ((u64)i << 3)) = 0;
}

${st}void porf_arr_set_len(u32 a, u32 new_len) {
  const u32 old_len = (u32)PORF_ARR_LEN(a);
  if (new_len < old_len) {
    const u32 cap = (u32)PORF_ARR_CAP(a);
    const u32 clear = old_len < cap ? old_len : cap;
    if (new_len < clear) memset(MEM + PORF_ARR_ENT(a) + ((u64)new_len << 3), 0, ((size_t)clear - new_len) << 3);
  }
  PORF_ARR_LEN(a) = (i32)new_len;
}

${st}jsval porf_arr_push(u32 a, jsval v) {
  const i32 len = PORF_ARR_LEN(a);
  const u32 ent = (u32)len < (u32)PORF_ARR_CAP(a) ? PORF_ARR_ENT(a) : porf_arr_grow(a, len + 1);
  *(jsbits*)(MEM + ent + ((u64)len << 3)) = porf_arr_pack(v);
  PORF_ARR_LEN(a) = len + 1;
  if (porf_gc_type_can_reference(porf_jv_type(v))) {
    if (ent != a + 16u) porf_gc_barrier_slot(a, ent, ent + ((u32)len << 3));
      else porf_gc_card_fast(a);
  }
  return porf_box_num((f64)(len + 1));
}

${st}jsval porf_rope_flat(jsval r);
${st}PORF_NOINLINE jsval porf_arr_get_rope(u32 a, u32 i, jsbits b) {
  volatile u32 keep_a = a;
  const jsval v = porf_rope_flat(porf_unpack(b));
  const u32 ent = PORF_ARR_ENT(keep_a);
  *(jsbits*)(MEM + ent + ((u64)i << 3)) = porf_arr_pack(v);
  if (ent != keep_a + 16u) porf_gc_barrier_slot(keep_a, ent, ent + (i << 3));
    else porf_gc_barrier(keep_a, ${TYPES.array});
  return v;
}
${st}void porf_arr_set_append(u32 a, u32 i, jsval v) {
  porf_arr_set(a, i, v);
  if (porf_jv_is(v, ${TYPES.__porffor_rope})) *(jsbits*)(MEM + PORF_ARR_ENT(a) + ((u64)i << 3)) = PORF_ROPE_BITS | porf_jv_ptr(v);
}

${st}u32 porf_arr_of(u32 n, const jsval* v) {
  const u32 a = n > 4 ? porf_alloc(16 + (n << 3), ${TYPES.array}) : porf_arr_small((i32)n);
  if (n > 4) { PORF_ARR_LEN(a) = (i32)n; PORF_ARR_ENT(a) = a + 16; PORF_ARR_CAP(a) = (i32)n; PORF_ARR_UNDERLYING(a) = 0; }
  jsbits* ent = (jsbits*)(MEM + a + 16);
  for (u32 i = 0; i < n; i++) ent[i] = porf_arr_pack(v[i]);
  return a;
}
${sti}i32 porf_strict_eq(jsval a, jsval b);
${st}i32 porf_strict_eq_call(jsval a, jsval b);
${st}PORF_NOINLINE i32 porf_str_eq(jsval a, jsval b);
// [ source, index, done, 0, prev, depth, kind (1 keys, 2 values, 3 entries), keys the index is for ]
${st}u32 porf_iter_record(jsval of, i32 kind) {
  const u32 spare = porf_iter_spare, table = porf_jv_is(of, ${TYPES.set}) || porf_jv_is(of, ${TYPES.map}) ? porf_jv_ptr(of) : 0;
  const u32 a = spare ? spare : PORF_ROOM(80u) ? PORF_SMALL(80u, ${TYPES.array}) : porf_alloc(80u, ${TYPES.array});
  porf_iter_spare = 0;
  PORF_ARR_LEN(a) = table ? 8 : 7; PORF_ARR_ENT(a) = a + 16; PORF_ARR_CAP(a) = 8; PORF_ARR_UNDERLYING(a) = 0;
  jsbits* r = (jsbits*)(MEM + a + 16);
  r[0] = porf_arr_pack(of);
  r[1] = table ? porf_arr_pack(porf_box_num((f64)*(i32*)(MEM + table + 20))) : JV_ZERO_BITS;
  r[2] = porf_pack(porf_box(0.0, ${TYPES.boolean}));
  r[3] = JV_ZERO_BITS;
  r[4] = r[5] = JV_UNDEFINED_BITS;
  r[6] = porf_arr_pack(porf_box_num((f64)kind));
  r[7] = table ? porf_pack(porf_box((f64)*(u32*)(MEM + table), ${TYPES.array})) : 0;
  if (spare) porf_gc_card_fast(a);
  return a;
}
// 0 with a value, 1 at the end, -1 for what only __Porffor_iterator_step can do
${st}int porf_iter_step(u32 rec, jsbits* out) {
  jsbits* r = (jsbits*)(MEM + PORF_ARR_ENT(rec));
  jsbits* const outer = r;
  const jsbits done = porf_pack(porf_box(1.0, ${TYPES.boolean}));
  const f64 through = porf_jv_val(porf_unpack(r[3]));
  *out = JV_UNDEFINED_BITS;
  if (r[2] == done) return 1;
  if (through == 4.0) {
    rec = porf_jv_ptr(porf_unpack(r[0]));
    r = (jsbits*)(MEM + PORF_ARR_ENT(rec));
    // also when more was added since
    if (r[2] == done) return outer[2] = done, 1;
  } else if (through != 0.0) return -1;
  const jsval of = porf_unpack(r[0]);
  const int list = porf_jv_is(of, ${TYPES.array}), map = porf_jv_is(of, ${TYPES.map});
  if (!list && !map && !porf_jv_is(of, ${TYPES.set})) return -1;
  const i32 kind = (i32)porf_jv_val(porf_unpack(r[6]));
  u32 i = (u32)porf_jv_num(porf_unpack(r[1]));
  jsval both[2];
  if (list) {
    const u32 a = porf_jv_ptr(of);
    if (i >= (u32)PORF_ARR_LEN(a)) return outer[2] = r[2] = done, 1;
    const jsbits v = i < (u32)PORF_ARR_CAP(a) ? ((const jsbits*)(MEM + PORF_ARR_ENT(a)))[i] : 0;
    if (v == 0 || (v & PORF_ROPE_BITS) == PORF_ROPE_BITS) return -1;
    both[0] = porf_box_num((f64)i); both[1] = porf_unpack(v);
  } else {
    const u32 table = porf_jv_ptr(of), keys = *(u32*)(MEM + table);
    if (porf_jv_ptr(porf_unpack(r[7])) != keys) return -1;
    const jsbits* k = (const jsbits*)(MEM + PORF_ARR_ENT(keys));
    const u32 n = (u32)PORF_ARR_LEN(keys);
    while (i < n && k[i] == ~0ull) i++;
    if (i >= n) return outer[2] = r[2] = done, 1;
    both[0] = porf_unpack(k[i]);
    both[1] = !map ? both[0] : porf_unpack(((const jsbits*)(MEM + PORF_ARR_ENT(*(u32*)(MEM + table + 4))))[i]);
  }
  r[1] = porf_pack(porf_box_num((f64)(i + 1)));
  *out = kind == 3 || kind == 0 && map ? porf_pack(porf_box(porf_arr_of(2, both), ${TYPES.array})) : porf_arr_pack(both[kind != 1]);
  return 0;
}
${sti}i32 porf_arr_plain(u32 a) { return PORF_ARR_UNDERLYING(a) == 0 && !porf_index_keys && PORF_ARR_LEN(a) >= 0 && PORF_ARR_LEN(a) < 2147483392; }
// whether making numbers of what it holds runs nothing of the program
${sti}i32 porf_arr_simple(u32 a) {
  const i32 n = PORF_ARR_LEN(a) < PORF_ARR_CAP(a) ? PORF_ARR_LEN(a) : PORF_ARR_CAP(a);
  for (i32 i = 0; i < n; i++) {
    const i32 t = porf_jv_type(porf_unpack(((const jsbits*)(MEM + PORF_ARR_ENT(a)))[i]));
    if (t > ${TYPES.symbol} && (t | 128) != ${TYPES.bytestring}) return 0;
  }
  return 1;
}
// whether all elements are where porf_arr_find looks, unless there are holes
${sti}i32 porf_arr_listed(u32 a) { return PORF_ARR_LEN(a) >= 0 && (PORF_ARR_LEN(a) <= PORF_ARR_CAP(a) || porf_arr_plain(a)); }
// -1 when absent, -3 at holes that can have a value. === or SameValueZero
${st}i32 porf_arr_find(u32 a, u32 from, jsval key, i32 same) {
  const u32 cap = (u32)PORF_ARR_CAP(a), len = (u32)PORF_ARR_LEN(a), n = len < cap ? len : cap;
  const jsbits* ent = (const jsbits*)(MEM + PORF_ARR_ENT(a));
  const i32 plain = porf_arr_plain(a);
  if (porf_jv_is_str(key)) {
    const u32 size = *(const u32*)(MEM + porf_jv_ptr(key));
    // of short ones all chars are looked at once
    const u32 mask = size >= 4 ? ~0u : (1u << (size * 8)) - 1u, head = *(const u32*)(MEM + porf_jv_ptr(key) + 4) & mask;
    const int same_kind = porf_jv_is(key, ${TYPES.bytestring});
    for (u32 i = from; i < n; i++) {
      if ((ent[i] & PORF_ROPE_BITS) == PORF_ROPE_BITS) (void)porf_arr_get(a, i);
      const jsbits b = ent[i];
      if ((b & (JV_PATTERN | (127ull << 43))) != (JV_PATTERN | (${TYPES.string}ull << 43))) {
        if (b == 0 && !plain) return -3;
        continue;
      }
      const u32 p = (u32)b;
      if (p == porf_jv_ptr(key)) return (i32)i;
      if (*(const u32*)(MEM + p) != size) continue;
      if (same_kind && (b >> 43 & 128)) {
        if ((*(const u32*)(MEM + p + 4) & mask) != head) continue;
        if (size <= 4) return (i32)i;
      }
      if (porf_str_eq(porf_unpack(b), key)) return (i32)i;
    }
    return -1;
  }
  if (porf_jv_is(key, ${TYPES.undefined}) && same) {
    for (u32 i = from; i < n; i++) if (ent[i] == 0 || porf_jv_is(porf_unpack(ent[i]), ${TYPES.undefined})) return ent[i] == 0 && !plain ? -3 : (i32)i;
    return len > cap && len > from ? (i32)(from > cap ? from : cap) : -1;
  }
  // BigInts, -0 and NaNs can be equal with other bits
  if (!porf_jv_is(key, ${TYPES.bigint}) && !(porf_jv_is_num(key) && !(porf_jv_val(key) != 0.0 && porf_jv_val(key) == porf_jv_val(key)))) {
    const jsbits bits = porf_arr_pack(key);
    for (u32 i = from; i < n; i++) {
      if (ent[i] == bits) return (i32)i;
      if (ent[i] == 0 && !plain) return -3;
    }
    return -1;
  }
  for (u32 i = from; i < n; i++) if (ent[i] != 0) {
    const jsval x = porf_unpack(ent[i]);
    if (porf_strict_eq_call(x, key) || (same && porf_jv_is_num(x) && porf_jv_is_num(key) && porf_jv_val(x) != porf_jv_val(x) && porf_jv_val(key) != porf_jv_val(key))) return (i32)i;
  } else if (!plain) return -3;
  return -1;
}
// for arrays without own properties, while no index can be inherited
${st}jsval porf_arr_push_all(u32 a, u32 n, const jsval* v) {
  const u32 len = (u32)PORF_ARR_LEN(a), ent = len + n <= (u32)PORF_ARR_CAP(a) ? PORF_ARR_ENT(a) : porf_arr_grow(a, len + n);
  jsbits* to = (jsbits*)(MEM + ent) + len;
  i32 refs = 0;
  for (u32 i = 0; i < n; i++) {
    to[i] = porf_arr_pack(v[i]);
    if (porf_gc_type_can_reference(porf_jv_type(v[i]))) {
      if (ent != a + 16u) porf_gc_barrier_slot(a, ent, ent + ((len + i) << 3));
        else refs = 1;
    }
  }
  if (refs) porf_gc_barrier(a, ${TYPES.array});
  PORF_ARR_LEN(a) = (i32)(len + n);
  return porf_box_num((f64)(len + n));
}

// only texts of more than PORF_STR_NEAR characters can be too long. up to there they fit in a small block, which saves the allocator asking
#define PORF_STR_NEAR 4000u
${st}PORF_NOINLINE u32 porf_str_new_far(u32 n, u32 wide) {
  if (n > PORF_STR_MOST) porf_str_too_long();
  return porf_alloc(4 + (n << wide), wide ? ${TYPES.string} : ${TYPES.bytestring});
}
${st}u32 porf_bstr_new(u32 len) {
  const u32 s = porf_alloc(4 + len, ${TYPES.bytestring});
  *(u32*)(MEM + s) = len;
  return s;
}

${sti}PORF_ALWAYS_INLINE void porf_str_seal_at(u32 p) {
  u8* const kind = porf_gc_kinds + (p >> 4);
  if (__builtin_expect((u8)(*kind - PORF_GC_KIND_GROWS) < 32u, 0)) *kind = (u8)PORF_GC_KIND_LEAF;
}
${sti}PORF_ALWAYS_INLINE jsval porf_str_seal(jsval v) {
  if (porf_jv_is_str(v)) porf_str_seal_at(porf_jv_ptr(v));
  return v;
}

// log2 of the block for a growing text with that many bytes of characters. 16 bytes behind them stay free,
// and while it is short there is room for as much again
${sti}PORF_ALWAYS_INLINE u32 porf_str_bits(u64 bytes) {
  const u64 twice = bytes * 2u + 20u, least = bytes > 236u ? bytes + 20u : 256u;
  return 64u - (u32)__builtin_clzll((twice < least ? twice : least) - 1u);
}
// a short text again with room for n characters more. 0 when its size has no free block left in the window
${sti}PORF_ALWAYS_INLINE u32 porf_str_again(u32 a, u64 n) {
#if PORF_GC_ENABLED
  const u32 la = *(u32*)(MEM + a);
  if (la + n > 236u) return 0;
  const u32 bits = porf_str_bits(la + n);
  struct porf_gc_window* const w = &porf_gc_active[(1u << bits >> 4) - 1u];
  const u32 s = w->cur;
  if (__builtin_expect(s >= w->end, 0)) return 0;
  w->cur = s + (1u << bits);
  porf_gc_kinds[s >> 4] = (u8)(PORF_GC_KIND_GROWS + bits);
  for (u32 i = 0; i < la; i += 16u) memcpy(MEM + s + 4 + i, MEM + a + 4 + i, 16);
  return s;
#else
  return 0;
#endif
}
// a, or what takes its place, with room for n characters more
${st}PORF_NOINLINE jsval porf_str_widen(jsval a, u64 n, u32 wide) {
  volatile u32 keep_a = porf_jv_ptr(a);
  const u32 pa = keep_a, la = *(u32*)(MEM + pa), room = PORF_STR_ROOM(pa), was = porf_jv_is(a, ${TYPES.string});
  if (la + n > PORF_STR_MOST) porf_str_too_long();
  const u64 bytes = (la + n) << wide;
  if (room < 32u && wide == was && bytes + 20u <= 1ull << room) return a;
  const u32 bits = porf_str_bits(bytes), s = porf_alloc(1u << bits, wide ? ${TYPES.string} : ${TYPES.bytestring});
  porf_gc_kinds[s >> 4] = (u8)(PORF_GC_KIND_GROWS + bits);
  if (wide == was) memcpy(MEM + s + 4, MEM + pa + 4, (size_t)la << wide);
    else for (u32 i = 0; i < la; i++) ((u16*)(MEM + s + 4))[i] = MEM[pa + 4 + i];
  *(u32*)(MEM + s) = la;
  // only the place it grows in had the old one
  if (room < 32u && porf_str_held == 0) porf_gc_free_large(pa);
  return porf_box((f64)s, wide ? ${TYPES.string} : ${TYPES.bytestring});
}
${st}PORF_NOINLINE jsval porf_str_append_far(jsval a, jsval b) {
  volatile u32 keep_b = porf_jv_ptr(b);
  const u32 pb = keep_b, la = *(u32*)(MEM + porf_jv_ptr(a)), lb = *(u32*)(MEM + pb), from = porf_jv_is(b, ${TYPES.string});
  const u32 wide = porf_jv_is(a, ${TYPES.string}) || from;
  a = porf_str_widen(a, lb, wide);
  const u32 pa = porf_jv_ptr(a);
  if (wide == from) memcpy(MEM + pa + 4 + ((size_t)la << wide), MEM + pb + 4, (size_t)lb << wide);
    else for (u32 i = 0; i < lb; i++) ((u16*)(MEM + pa + 4))[la + i] = MEM[pb + 4 + i];
  *(u32*)(MEM + pa) = la + lb;
  return a;
}
${st}PORF_NOINLINE jsval porf_str_append_slow(jsval a, jsval b) {
  const u32 pa = porf_jv_ptr(a), pb = porf_jv_ptr(b), la = *(u32*)(MEM + pa), lb = *(u32*)(MEM + pb), narrow = (a.b & b.b) >> 50 & 1u;
  if (lb == 0) return a;
  if (la == 0 && (narrow || porf_jv_is(b, ${TYPES.string}))) return porf_str_seal(b);
  const u32 s = narrow ? porf_str_again(pa, lb) : 0;
  if (__builtin_expect(s == 0, 0)) return porf_str_append_far(a, b);
  for (u32 i = 0; i < lb; i += 16u) memcpy(MEM + s + 4 + la + i, MEM + pb + 4 + i, 16);
  *(u32*)(MEM + s) = la + lb;
  return porf_box_ptr(s, ${TYPES.bytestring});
}
// a + b, where a can grow from then on: porf_str_seal before anything else can see it
${st}PORF_NOINLINE jsval porf_str_append(jsval a, jsval b) {
  const u32 pa = porf_jv_ptr(a), pb = porf_jv_ptr(b), la = *(u32*)(MEM + pa), lb = *(u32*)(MEM + pb), room = PORF_STR_ROOM(pa);
  if (__builtin_expect(room < 32u && (a.b & b.b) >> 50 & 1u && (u64)la + lb + 20u <= 1ull << room, 1)) {
    u8* const to = MEM + pa + 4 + la;
    const u8* const from = MEM + pb + 4;
    u32 i = 0;
    if (lb > 128u) memcpy(to, from, lb);
      else do { memcpy(to + i, from + i, 16); i += 16u; } while (i < lb);
    *(u32*)(MEM + pa) = la + lb;
    return a;
  }
  return porf_str_append_slow(a, b);
}

${sti}__attribute__((always_inline)) jsval porf_str_concat(jsval a, jsval b) {
  volatile u32 keep_a = porf_jv_ptr(a), keep_b = porf_jv_ptr(b);
  const u32 pa = keep_a, pb = keep_b;
  const u32 la = *(u32*)(MEM + pa), lb = *(u32*)(MEM + pb);
  // builtins count on the result being wide when one side is
  if (la == 0 && (porf_jv_is(a, ${TYPES.bytestring}) || porf_jv_is(b, ${TYPES.string}))) return porf_str_seal(b);
  if (lb == 0 && (porf_jv_is(b, ${TYPES.bytestring}) || porf_jv_is(a, ${TYPES.string}))) return porf_str_seal(a);
  if (porf_jv_is(a, ${TYPES.bytestring}) && porf_jv_is(b, ${TYPES.bytestring})) {
    const u32 s = la + lb > PORF_STR_NEAR ? porf_str_new_far(la + lb, 0) : porf_alloc(4 + la + lb, ${TYPES.bytestring});
    *(u32*)(MEM + s) = la + lb;
    porf_copy(MEM + s + 4, MEM + pa + 4, la);
    porf_copy(MEM + s + 4 + la, MEM + pb + 4, lb);
    return porf_box((f64)s, ${TYPES.bytestring});
  }

  const u32 s = la + lb > PORF_STR_NEAR ? porf_str_new_far(la + lb, 1) : porf_alloc(4 + (la + lb) * 2, ${TYPES.string});
  *(u32*)(MEM + s) = la + lb;
  u16* out = (u16*)(MEM + s + 4);
  if (porf_jv_is(a, ${TYPES.bytestring})) {
    for (u32 i = 0; i < la; i++) out[i] = MEM[pa + 4 + i];
  } else {
    memcpy(out, MEM + pa + 4, (size_t)la * 2);
  }
  out += la;
  if (porf_jv_is(b, ${TYPES.bytestring})) {
    for (u32 i = 0; i < lb; i++) out[i] = MEM[pb + 4 + i];
  } else {
    memcpy(out, MEM + pb + 4, (size_t)lb * 2);
  }
  return porf_box((f64)s, ${TYPES.string});
}

// for what is asked of null and undefined, name: how errors call the property, undefined for none
PORF_NORETURN ${st}void porf_throw_nil(int null, jsval name, int sets) {
  char start[48];
  const int named = porf_jv_is_str(name);
  snprintf(start, sizeof(start), "Cannot %s properties of %s%s", sets ? "set" : "read", null ? "null" : "undefined", !named ? "" : sets ? " (setting '" : " (reading '");
  jsval text = porf_box((f64)porf_text(start), ${TYPES.bytestring});
  if (named) text = porf_str_concat(porf_str_concat(text, name), porf_box((f64)porf_text("')"), ${TYPES.bytestring}));
  porf_throw_with(${TYPES.typeerror}, porf_pack(text));
}

// rope:   [len u32 @0][buf u32 @4][flat u32 @8], the first len chars of buf, flat once made
// buffer: [used u32 @0][cap u32 @4][wide u32 @8][chars @12], the newest view appends in place
${st}u32 porf_rope_buffer(u32 cap, u32 wide) {
  const u32 buf = porf_alloc(12 + (cap << wide), 0);
  *(u32*)(MEM + buf + 4) = cap;
  *(u32*)(MEM + buf + 8) = wide;
  return buf;
}

${st}jsval porf_rope_new(u32 len, u32 buf) {
  volatile u32 keep_buf = buf;
  const u32 r = porf_alloc(12, ${TYPES.__porffor_rope});
  *(u32*)(MEM + r) = len;
  *(u32*)(MEM + r + 4) = keep_buf;
  *(u32*)(MEM + r + 8) = 0;
  return porf_box((f64)r, ${TYPES.__porffor_rope});
}

${sti}void porf_rope_copy(u32 buf, const u8* from, u32 n, u32 from_wide) {
  const u32 used = *(u32*)(MEM + buf), wide = *(u32*)(MEM + buf + 8);
  if (wide == from_wide) {
    porf_copy(MEM + buf + 12 + (used << wide), from, (size_t)n << wide);
  } else {
    u16* out = (u16*)(MEM + buf + 12) + used;
    for (u32 i = 0; i < n; i++) out[i] = from[i];
  }
  *(u32*)(MEM + buf) = used + n;
}

${st}jsval porf_rope_append(jsval r, jsval s) {
  volatile u32 keep_r = porf_jv_ptr(r), keep_s = porf_jv_ptr(s);
  const u32 pr = keep_r, ps = keep_s;
  const u32 len = *(u32*)(MEM + pr), ls = *(u32*)(MEM + ps), wide = porf_jv_is(s, ${TYPES.string});
  if (ls == 0) return r;
  u32 buf = *(u32*)(MEM + pr + 4);
  const u32 buf_wide = *(u32*)(MEM + buf + 8);
  if (len != *(u32*)(MEM + buf) || len + ls > *(u32*)(MEM + buf + 4) || wide > buf_wide) {
    if (len + ls > PORF_STR_MOST) porf_str_too_long();
    const u32 grown = porf_rope_buffer(len + ls < PORF_STR_MOST / 2 ? (len + ls) * 2 : PORF_STR_MOST, wide | buf_wide);
    porf_rope_copy(grown, MEM + buf + 12, len, buf_wide);
    buf = grown;
  }
  volatile u32 keep_buf = buf;
  porf_rope_copy(buf, MEM + ps + 4, ls, wide);
  return porf_rope_new(len + ls, keep_buf);
}

// a + b of strings for x[k] += b: long results become ropes
${st}jsval porf_rope_add(jsval a, jsval b) {
  if (!porf_jv_is(a, ${TYPES.__porffor_rope})) {
    const u32 len = *(u32*)(MEM + porf_jv_ptr(a)) + *(u32*)(MEM + porf_jv_ptr(b));
    if (len < 1024) return porf_str_concat(a, b);
    if (len > PORF_STR_MOST) porf_str_too_long();
    volatile u32 keep_a = porf_jv_ptr(a), keep_b = porf_jv_ptr(b);
    a = porf_rope_append(porf_rope_new(0, porf_rope_buffer(0, 0)), a);
  }
  return porf_rope_append(a, b);
}

${st}jsval porf_rope_flat(jsval r) {
  volatile u32 keep_r = porf_jv_ptr(r);
  const u32 pr = keep_r, wide = *(u32*)(MEM + *(u32*)(MEM + pr + 4) + 8);
  if (*(u32*)(MEM + pr + 8) == 0) {
    const u32 len = *(u32*)(MEM + pr);
    const u32 flat = porf_alloc(4 + (len << wide), wide ? ${TYPES.string} : ${TYPES.bytestring});
    *(u32*)(MEM + flat) = len;
    memcpy(MEM + flat + 4, MEM + *(u32*)(MEM + pr + 4) + 12, (size_t)len << wide);
    *(u32*)(MEM + pr + 8) = flat;
    porf_gc_barrier(pr, ${TYPES.__porffor_rope});
  }
  return porf_box((f64)*(u32*)(MEM + pr + 8), wide ? ${TYPES.string} : ${TYPES.bytestring});
}

// a bytestring against a string of the same length
${st}PORF_NOINLINE i32 porf_str_eq_mixed(u32 pa, u32 pb, u32 la) {
  for (u32 i = 0; i < la; i++) if ((u16)MEM[pa + 4 + i] != *(u16*)(MEM + pb + 4 + i * 2)) return 0;
  return 1;
}

// v === a bytestring literal of length n
${st}PORF_NOINLINE i32 porf_str_is_call(jsval v, u32 lit, u32 n) {
  if (!porf_jv_is_str(v)) return 0;
  const u32 p = porf_jv_ptr(v);
  if (p == lit) return 1;
  if (*(u32*)(MEM + p) != n) return 0;
  if (!porf_jv_is(v, ${TYPES.bytestring})) return porf_str_eq_mixed(lit, p, n);
  const u8* x = MEM + p + 4;
  const u8* y = MEM + lit + 4;
  // short: first and last word, overlapping
  if (n >= 8 && n <= 16) {
    u64 x0, y0, x1, y1;
    memcpy(&x0, x, 8); memcpy(&y0, y, 8); memcpy(&x1, x + n - 8, 8); memcpy(&y1, y + n - 8, 8);
    return x0 == y0 && x1 == y1;
  }
  if (n >= 4 && n < 8) {
    u32 x0, y0, x1, y1;
    memcpy(&x0, x, 4); memcpy(&y0, y, 4); memcpy(&x1, x + n - 4, 4); memcpy(&y1, y + n - 4, 4);
    return x0 == y0 && x1 == y1;
  }
  for (u32 i = 0; i < n; i++) if (x[i] != y[i]) return 0;
  return 1;
}
static inline PORF_ALWAYS_INLINE i32 porf_str_is(jsval v, u32 lit, u32 n) {
  return porf_jv_is_str(v) && *(u32*)(MEM + porf_jv_ptr(v)) == n && porf_str_is_call(v, lit, n);
}

${st}PORF_NOINLINE i32 porf_str_eq(jsval a, jsval b) {
  const u32 pa = porf_jv_ptr(a), pb = porf_jv_ptr(b);
  if (pa == pb) return 1;
  const u32 la = *(u32*)(MEM + pa);
  if (la != *(u32*)(MEM + pb)) return 0;
  const i32 ta = porf_jv_type(a), tb = porf_jv_type(b);
  if (ta == tb) {
    const u8* x = MEM + pa + 4;
    const u8* y = MEM + pb + 4;
    const size_t n = (size_t)la * (ta == ${TYPES.string} ? 2 : 1);
    // short ones (most keys): first and last word, overlapping
    if (n >= 8 && n <= 16) {
      u64 x0, y0, x1, y1;
      memcpy(&x0, x, 8); memcpy(&y0, y, 8); memcpy(&x1, x + n - 8, 8); memcpy(&y1, y + n - 8, 8);
      return x0 == y0 && x1 == y1;
    }
    if (n >= 4 && n < 8) {
      u32 x0, y0, x1, y1;
      memcpy(&x0, x, 4); memcpy(&y0, y, 4); memcpy(&x1, x + n - 4, 4); memcpy(&y1, y + n - 4, 4);
      return x0 == y0 && x1 == y1;
    }
    if (n <= 3) {
      if (n == 0) return 1;
      if (x[0] != y[0]) return 0;
      if (n == 1) return 1;
      if (x[1] != y[1]) return 0;
      return n == 2 || x[2] == y[2];
    }
    return memcmp(x, y, n) == 0;
  }
  return ta == ${TYPES.bytestring} ? porf_str_eq_mixed(pa, pb, la) : porf_str_eq_mixed(pb, pa, la);
}

${st}jsval porf_bstr_of(const char* buf, u32 len) {
  const u32 s = porf_bstr_new(len);
  porf_copy(MEM + s + 4, (const u8*)buf, len);
  return porf_box((f64)s, ${TYPES.bytestring});
}

// would rounding x * 10^k to an integer hit an exact tie
static int porf_num_tie(f64 x, i32 k) {
  x = fabs(x);
  if (k >= 0) {
    const f64 t = ldexp(x, k + 1);
    return t == trunc(t) && fmod(t, 2.0) == 1.0;
  }
  if (k < -22) return 0;
  f64 m = 1;
  for (i32 i = 0; i < -k; i++) m *= 10;
  return fmod(x, m) == m / 2;
}

static int porf_digits_inc(char* s, i32 n) {
  for (i32 i = n - 1; i >= 0; i--) {
    if (s[i] == '.') continue;
    if (s[i] != '9') {
      s[i]++;
      return 0;
    }
    s[i] = '0';
  }
  return 1;
}

${numbersOf(st)}
${st}PORF_NOINLINE jsval porf_num_to_str_rest(f64 d) {
  if (d > -1e9 && d < 1e9 && (f64)(i32)d == d) {
    u8 small[12];
    const i32 v = (i32)d;
    if ((u32)v < 1024u) {
      // up to 4 digits after the length
      const u32 s = porf_num_strs + (u32)v * 8u;
      if (*(u32*)(MEM + s) == 0) {
        porf_write_u32(MEM + s + 4, (u32)v);
        *(u32*)(MEM + s) = porf_digits((u32)v);
      }
      return porf_box((f64)s, ${TYPES.bytestring});
    }
    small[0] = '-';
    return porf_bstr_of((const char*)small, (u32)(porf_write_u32(small + (v < 0), v < 0 ? (u32)-v : (u32)v) - small));
  }
  if (d != d) return porf_bstr_of("NaN", 3);
  if (d == INFINITY) return porf_bstr_of("Infinity", 8);
  if (d == -INFINITY) return porf_bstr_of("-Infinity", 9);

  u8 buf[32];
  return porf_bstr_of((const char*)buf, (u32)(porf_num_write(buf, d) - buf));
}
// small numbers have their texts once somebody needed them
${st}PORF_NOINLINE jsval porf_num_to_str(f64 d) {
  const u32 v = porf_f64_to_u32(d);
  if (v < 1024u && (f64)v == d && *(const u32*)(MEM + porf_num_strs + v * 8u) != 0) return porf_box_ptr(porf_num_strs + v * 8u, ${TYPES.bytestring});
  return porf_num_to_str_rest(d);
}

// x above 0 as a whole number of prec digits, what is in the middle goes up, and where the first one is. 0 when it has to
// be found another way
static inline u64 porf_num_rounded(f64 x, i32 prec, i32* e) {
  u64 m, n, low, none;
  memcpy(&m, &x, 8);
  // x is 2^two or a bit more: 10^ten <= x < 2 * 10^(ten + 1)
  const i32 two = (i32)(m >> 52) - 1023, ten = (two * 78913) >> 18, k = prec - ten;
  if (prec > 17 || k > 55) return 0;
  // x * 10^k without what is behind the point: exact, and one or two digits more than asked for
  if (k < 0) {
    if (two > 63) return 0;
    n = (u64)x / porf_tens[-k];
  } else {
    const u64* pow = porf_pow10s[k + 342];
    if (!pow[0]) pow = porf_pow10(k);
    m = m << 11 | 1ull << 63;
    n = porf_mul64(m, pow[0], &low);
    const u64 rest = porf_mul64(m, pow[1], &none);
    n = (n + (low + rest < low)) >> (62 - two - (k * 217707 >> 16));
  }
  const i32 two_more = n >= porf_tens[prec + 1];
  n = two_more ? (n + 50) / 100 : (n + 5) / 10;
  const i32 over = n == porf_tens[prec];
  *e = ten + two_more + over;
  return over ? porf_tens[prec - 1] : n;
}
// C rounds exact ties to even, JS away from zero. digits has room for 128
static i32 porf_num_digits(f64 x, i32 prec, char* digits) {
  i32 e;
  u64 n = porf_num_rounded(x, prec, &e), text[2];
  if (n) {
    if (prec > 16) {
      *digits++ = (char)('0' + n / 10000000000000000);
      n %= 10000000000000000;
      prec = 16;
    }
    porf_16_digits(n * porf_tens[16 - prec], text, text + 1);
    memcpy(digits, text, 16);
    return e;
  }
  char buf[128];
  snprintf(buf, sizeof buf, "%.*e", prec - 1, x);
  e = atoi(strchr(buf, 'e') + 1);
  const int tie = porf_num_tie(x, prec - 1 - e);
  if (tie) snprintf(buf, sizeof buf, "%.*e", prec, x);
  digits[0] = buf[0];
  memcpy(digits + 1, buf + 2, (size_t)(prec - 1));
  if (tie && porf_digits_inc(digits, prec)) {
    digits[0] = '1';
    e++;
  }
  return e;
}

${st}jsval porf_num_to_fixed(f64 d, i32 f) {
  char buf[128];
  const f64 x = fabs(d);
  if (f < 16 && x * (f64)porf_tens[f] < 4e15) {
    // x is m / 2^(down + 1), what is in the middle goes up
    u64 m, low, n = 0;
    memcpy(&m, &x, 8);
    const i32 down = 1074 - (i32)(m >> 52);
    const u64 high = porf_mul64((m & ((1ull << 52) - 1)) | 1ull << 52, porf_tens[f], &low);
    if (down < 64) n = high << 1 << (63 - down) | low >> down;
      else if (down < 128) n = high >> (down - 64);
    n = (n + 1) >> 1;

    u8* p = (u8*)buf;
    *p = '-';
    p += d < 0;
    const u64 whole = n / porf_tens[f];
    u64 rest = n - whole * porf_tens[f], text;
    p = porf_write_16(p, whole);
    if (f) *p++ = '.';
    if (f > 8) {
      text = __builtin_bswap64((porf_8_digits(rest / 100000000) | PORF_ZEROS) << (16 - f) * 8);
      memcpy(p, &text, 8);
      p += f - 8;
      rest %= 100000000;
      f = 8;
    }
    if (f) {
      text = __builtin_bswap64((porf_8_digits(rest) | PORF_ZEROS) << (8 - f) * 8);
      memcpy(p, &text, 8);
    }
    return porf_bstr_of(buf, (u32)(p + f - (u8*)buf));
  }
  if (!(x < 1e21)) return porf_num_to_str(d);
  if (d == 0) d = 0;
  if (!porf_num_tie(d, f)) return porf_bstr_of(buf, (u32)snprintf(buf, sizeof buf, "%.*f", f, d));

  i32 n = snprintf(buf, sizeof buf, "%.*f", f + 1, d) - (f == 0 ? 2 : 1);
  const i32 start = d < 0;
  if (porf_digits_inc(buf + start, n - start)) {
    memmove(buf + start + 1, buf + start, (size_t)(n - start));
    buf[start] = '1';
    n++;
  }
  return porf_bstr_of(buf, (u32)n);
}

// f < 0: as many digits as needed
${st}jsval porf_num_to_exponential(f64 d, i32 f) {
  if (!isfinite(d)) return porf_num_to_str(d);
  char buf[128], digits[128];
  char* p = buf;
  if (d < 0) {
    *p++ = '-';
    d = -d;
  }

  i32 k, e = 0;
  if (d == 0) {
    k = f < 0 ? 1 : f + 1;
    memset(digits, '0', (size_t)k);
  } else if (f < 0) k = porf_num_shortest(d, digits, &e);
    else e = porf_num_digits(d, k = f + 1, digits);
  p = porf_num_write_exp(p, digits, k, e);
  return porf_bstr_of(buf, (u32)(p - buf));
}

static inline char* porf_digits_put(char* p, const char* digits, i32 n) {
  if (n <= 24) memcpy(p, digits, 24);
    else memcpy(p, digits, (size_t)n);
  return p + n;
}
${st}jsval porf_num_to_precision(f64 d, i32 prec) {
  if (!isfinite(d)) return porf_num_to_str(d);
  char buf[160], digits[128];
  char* p = buf;
  if (d < 0) {
    *p++ = '-';
    d = -d;
  }

  i32 e = 0;
  if (d == 0) memset(digits, '0', (size_t)prec);
    else e = porf_num_digits(d, prec, digits);
  if (e < -6 || e >= prec) p = porf_num_write_exp(p, digits, prec, e);
  else if (e < 0) {
    memcpy(p, "0.000000", 8);
    p = porf_digits_put(p + 1 - e, digits, prec);
  } else {
    char* const end = porf_digits_put(p, digits, prec);
    p += e + 1;
    if (p < end) {
      *p++ = '.';
      porf_digits_put(p, digits + e + 1, prec - e - 1);
      p = end + 1;
    }
  }
  return porf_bstr_of(buf, (u32)(p - buf));
}

${st}jsval porf_num_to_radix(f64 d, i32 radix) {
  if (radix == 10 || !isfinite(d)) return porf_num_to_str(d);
  static const char chars[] = "0123456789abcdefghijklmnopqrstuvwxyz";
  char buf[2200];
  i32 lo = 1100, hi = 1100;
  const int negative = d < 0;
  if (negative) d = -d;

  f64 integer = floor(d), fraction = d - integer;
  f64 delta = fraction > 0 ? fmax(0.5 * (nextafter(d, INFINITY) - d), nextafter(0.0, 1.0)) : 1;
  if (fraction >= delta) {
    buf[hi++] = '.';
    do {
      fraction *= radix;
      delta *= radix;
      const i32 digit = (i32)fraction;
      buf[hi++] = chars[digit];
      fraction -= digit;
      if ((fraction > 0.5 || (fraction == 0.5 && (digit & 1))) && fraction + delta > 1) {
        while (1) {
          if (--hi == 1100) {
            integer += 1;
            break;
          }
          const char c = buf[hi];
          const i32 v = c > '9' ? c - 'a' + 10 : c - '0';
          if (v + 1 < radix) {
            buf[hi++] = chars[v + 1];
            break;
          }
        }
        break;
      }
    } while (fraction >= delta);
  }

  while (integer / radix >= 9007199254740992.0) {
    integer /= radix;
    buf[--lo] = '0';
  }
  if (integer >= 9007199254740992.0) {
    const f64 r = fmod(integer, radix);
    buf[--lo] = chars[(i32)r];
    integer = (integer - r) / radix;
  }
  const i32 shift = radix & (radix - 1) ? 0 : __builtin_ctz(radix);
  u64 n = (u64)integer;
  do {
    buf[--lo] = chars[shift ? n & (radix - 1) : n % radix];
    n = shift ? n >> shift : n / radix;
  } while (n > 0);

  if (negative) buf[--lo] = '-';
  return porf_bstr_of(buf + lo, (u32)(hi - lo));
}

// non-ascii as 0x7f so strtod stops there
static char* porf_str_cstr(jsval s, char* small, u32 cap) {
  const u32 p = porf_jv_ptr(s), len = *(u32*)(MEM + p);
  char* buf = len < cap ? small : (char*)malloc(len + 1);
  for (u32 i = 0; i < len; i++) {
    const u32 c = porf_jv_is(s, ${TYPES.string}) ? ((u16*)(MEM + p + 4))[i] : MEM[p + 4 + i];
    buf[i] = c < 0x80 ? (char)c : 0x7f;
  }
  buf[len] = 0;
  return buf;
}

// a power of two as the radix rounds once: behind the first 58 bits digits only tell whether the rest is 0.
// others add as many digits as 32 bits hold at a time, like v8, whose compilers make one step of it on arm
static f64 porf_digits_radix(const char* q, i32 radix, const char** end) {
  const i32 shift = radix & (radix - 1) ? 0 : __builtin_ctz(radix);
  u64 bits = 0;
  i32 more = 0;
  f64 n = 0;
  u32 part = 0, by = 1;
  while (*q == '0') q++;
  for (;; q++) {
    const i32 v = *q >= '0' && *q <= '9' ? *q - '0' : (*q | 32) >= 'a' && (*q | 32) <= 'z' ? (*q | 32) - 'a' + 10 : 36;
    if (v >= radix || by * (u32)radix > 0xffffffffu / 36) {
#ifdef __aarch64__
      n = fma(n, by, part);
#else
      n = n * by + part;
#endif
      if (v >= radix) break;
      part = 0;
      by = 1;
    }
    if (!shift) {
      part = part * (u32)radix + (u32)v;
      by *= (u32)radix;
    } else if (bits >> 58) {
      bits |= v != 0;
      if (more < 2048) more += shift;
    } else bits = bits << shift | (u64)v;
  }
  *end = q;
  return shift ? ldexp((f64)bits, more) : n;
}

// a decimal number of up to 19 digits. whole: nothing may follow, NaN if something does. 0: it can be something else
${st}int porf_dec(const u8* p, const u8* end, int whole, f64* out) {
  const int neg = p < end && *p == '-';
  if (p < end && (*p == '-' || *p == '+')) p++;
  const u8* from = p;
  u64 m = 0;
  p = porf_read_all(p, end, &m);
  i64 n = p - from;
  i32 e = 0;
  if (p < end && *p == '.') {
    from = ++p;
    p = porf_read_all(p, end, &m);
    e = (i32)(from - p);
    n -= e;
  }
  if (n == 0 || n > 19) return 0;
  if (p < end && (*p | 32) == 'e') {
    const u8* q = p + 1;
    const int down = q < end && *q == '-';
    if (q < end && (*q == '-' || *q == '+')) q++;
    const u8* const digits = q;
    i32 by = 0;
    while (q < end && (u8)(*q - '0') < 10 && q - digits < 4) by = by * 10 + (*q++ - '0');
    if (q - digits == 4) return 0;
    if (q != digits) {
      p = q;
      e += down ? -by : by;
    }
  }
  if (whole && p != end) {
    const u32 c = *p | 32;
    *out = NAN;
    return *p > 32 && *p != 160 && c != 'x' && c != 'o' && c != 'b';
  }
  const f64 d = m >> 53 || (u32)(e + 22) > 44 ? porf_read_num(m, e) : e < 0 ? (f64)(i64)m / porf_powers[-e] : (f64)(i64)m * porf_powers[e];
  *out = neg ? -d : d;
  return 1;
}

// a text that is a decimal number and nothing else, as most are that become numbers
${st}int porf_text_num(jsval s, f64* out) {
  const u8* const p = (const u8*)MEM + porf_jv_ptr(s) + 4;
  if (PORF_NUM_TEXT(porf_jv_ptr(s))) *out = (f64)PORF_NUM_OF_TEXT(porf_jv_ptr(s));
    else return porf_jv_is(s, ${TYPES.bytestring}) && porf_dec(p, p + *(u32*)(p - 4), 1, out);
  return 1;
}
${st}f64 porf_str_to_num(jsval s, i32 strict) {
  const u8* const p = (const u8*)MEM + porf_jv_ptr(s) + 4;
  const u32 first = porf_jv_is(s, ${TYPES.string}) ? *(u16*)p : *p;
  // a sign, a point, a digit or Infinity
  if (first - '+' > '9' - '+' && first != 'I') return NAN;
  f64 n = NAN;
  if (porf_jv_is(s, ${TYPES.bytestring}) && porf_dec(p, p + *(u32*)(p - 4), strict, &n)) return n;
  char small[256];
  char* buf = porf_str_cstr(s, small, sizeof small);
  const char* q = buf + (buf[0] == '+' || buf[0] == '-');
  const char* end = q;

  // strtod also takes hex floats, inf and nan
  if (q[0] == '0' && ((q[1] | 32) == 'x' || (q[1] | 32) == 'o' || (q[1] | 32) == 'b')) {
    const i32 radix = (q[1] | 32) == 'x' ? 16 : (q[1] | 32) == 'o' ? 8 : 2;
    if (strict) {
      if (q == buf && q[2]) n = porf_digits_radix(q + 2, radix, &end);
    } else {
      n = buf[0] == '-' ? -0.0 : 0;
      end = q + 1;
    }
  } else if ((q[0] | 32) == 'i' || (q[0] | 32) == 'n') {
    if (strncmp(q, "Infinity", 8) == 0) {
      n = buf[0] == '-' ? -INFINITY : INFINITY;
      end = q + 8;
    }
  } else n = strtod(buf, (char**)&end);

  // the string may hold nul, only its real end counts
  if (end <= q || (strict && end != buf + *(u32*)(MEM + porf_jv_ptr(s)))) n = NAN;
  if (buf != small) free(buf);
  return n;
}

static int porf_is_space(u32 c) {
  return (c >= 9 && c <= 13) || c == 32 || c == 0xa0 || (c >= 0x1680 && (c == 0x1680 || (c >= 0x2000 && c <= 0x200a) || c == 0x2028 || c == 0x2029 || c == 0x202f || c == 0x205f || c == 0x3000 || c == 0xfeff));
}
${st}f64 porf_parse_int(jsval s, i32 radix) {
  if (PORF_NUM_TEXT(porf_jv_ptr(s)) && (radix == 0 || radix == 10)) return (f64)PORF_NUM_OF_TEXT(porf_jv_ptr(s));
  char small[256];
  char* buf = porf_str_cstr(s, small, sizeof small);
  const u32 len = *(u32*)(MEM + porf_jv_ptr(s));
  u32 from = 0;
  while (from < len && porf_is_space(porf_jv_is(s, ${TYPES.string}) ? ((u16*)(MEM + porf_jv_ptr(s) + 4))[from] : MEM[porf_jv_ptr(s) + 4 + from])) from++;
  const char sign = buf[from];
  char* q = buf + from + (sign == '+' || sign == '-');
  f64 n = NAN;
  if (radix == 0 || radix == 16) {
    if (q[0] == '0' && (q[1] | 32) == 'x') {
      q += 2;
      radix = 16;
    }
  }
  if (radix == 0) radix = 10;

  if (radix >= 2 && radix <= 36) {
    const char* end;
    n = porf_digits_radix(q, radix, &end);
    if (end == q) n = NAN;
    else if (radix == 10 && n > 9007199254740992.0) {
      const char c = *end;
      *(char*)end = 0;
      n = strtod(q, NULL);
      *(char*)end = c;
    }
    if (sign == '-') n = -n;
  }
  if (buf != small) free(buf);
  return n;
}

// ToString for + and template literals
${st}jsval porf_to_str(jsval v);
${sti}jsval porf_str_concat(jsval a, jsval b);
${st}jsval porf_to_str(jsval v) {
  if (porf_jv_is_num(v)) return porf_num_to_str(porf_jv_val(v));
  const i32 t = porf_jv_type(v);
  if (t == ${TYPES.bytestring} || t == ${TYPES.string}) return v;
  if (t == ${TYPES.array}) {
    // join(',')
    const u32 a = porf_jv_ptr(v);
    const i32 n = PORF_ARR_LEN(a);
    jsval acc = porf_box((f64)porf_bstr_new(0), ${TYPES.bytestring});
    for (i32 i = 0; i < n; i++) {
      if (i) {
        const u32 c = porf_bstr_new(1); MEM[c + 4] = 44;
        acc = porf_str_concat(acc, porf_box((f64)c, ${TYPES.bytestring}));
      }
      const jsval e = porf_arr_get(a, (u32)i);
      const i32 et = porf_jv_type(e);
      if (et != ${TYPES.undefined} && !(et == ${TYPES.object} && porf_jv_ptr(e) == 0))
        acc = porf_str_concat(acc, porf_to_str(e));
    }
    return acc;
  }
  const char* lit =
    t == ${TYPES.undefined} ? "undefined" :
    t == ${TYPES.boolean} ? (porf_jv_ptr(v) ? "true" : "false") :
    t == ${TYPES.object} && porf_jv_ptr(v) == 0 ? "null" :
    t == ${TYPES.function} ? "function" : "[object Object]";
  const u32 len = (u32)strlen(lit);
  const u32 s = porf_bstr_new(len);
  memcpy(MEM + s + 4, lit, len);
  return porf_box((f64)s, ${TYPES.bytestring});
}

// template literals: primitives become strings, then one allocation for the whole result
${st}jsval porf_str_join(i32 n, jsval* parts) {
  u32 len = 0;
  int wide = 0;
  // no text
  const u32 ints = ${TYPES.undefined};
  for (i32 i = 0; i < n; i++) {
    if (!porf_jv_is(parts[i], ${TYPES.bytestring}) && !porf_jv_is(parts[i], ${TYPES.string})) {
      const f64 d = porf_jv_val(parts[i]);
      if (porf_jv_is_num(parts[i]) && d >= 0 && d < 1e9 && (f64)(i32)d == d) {
        const u32 v = (u32)d;
        len += porf_digits(v);
        parts[i] = porf_box_ptr(v, ints);
        continue;
      }
      parts[i] = porf_to_str(parts[i]);
    }
    len += *(u32*)(MEM + porf_jv_ptr(parts[i]));
    wide |= porf_jv_is(parts[i], ${TYPES.string});
  }
  if (!wide) {
    const u32 s = porf_bstr_new(len);
    u8* out = MEM + s + 4;
    for (i32 i = 0; i < n; i++) {
      if (porf_jv_is(parts[i], ints)) { out = porf_write_u32(out, porf_jv_ptr(parts[i])); continue; }
      const u32 p = porf_jv_ptr(parts[i]), l = *(u32*)(MEM + p);
      porf_copy(out, MEM + p + 4, l);
      out += l;
    }
    return porf_box((f64)s, ${TYPES.bytestring});
  }
  for (i32 i = 0; i < n; i++) if (porf_jv_is(parts[i], ints)) parts[i] = porf_num_to_str((f64)porf_jv_ptr(parts[i]));
  const u32 s = porf_alloc(4 + len * 2, ${TYPES.string});
  *(u32*)(MEM + s) = len;
  u16* out = (u16*)(MEM + s + 4);
  for (i32 i = 0; i < n; i++) {
    const u32 p = porf_jv_ptr(parts[i]), l = *(u32*)(MEM + p);
    if (porf_jv_is(parts[i], ${TYPES.bytestring})) for (u32 k = 0; k < l; k++) out[k] = MEM[p + 4 + k];
      else memcpy(out, MEM + p + 4, (size_t)l * 2);
    out += l;
  }
  return porf_box((f64)s, ${TYPES.string});
}

// undefined when elements are not bytestrings, small integers or nullish
${st}jsval porf_arr_join(u32 a, jsval sep) {
  volatile u32 keep_a = a, keep_sep = porf_jv_ptr(sep);
  const u32 len = (u32)PORF_ARR_LEN(a), sep_len = *(u32*)(MEM + keep_sep);
  if (len > (u32)PORF_ARR_CAP(a)) return JV_UNDEFINED;
  u64 total = (u64)sep_len * (len - 1u);
  for (u32 i = 0; i < len; i++) {
    const jsval v = porf_arr_get(a, i);
    if (porf_jv_is(v, ${TYPES.bytestring})) total += *(u32*)(MEM + porf_jv_ptr(v));
      else if (porf_jv_is_num(v) && porf_jv_val(v) >= 0 && porf_jv_val(v) < 1e9 && (f64)(i32)porf_jv_val(v) == porf_jv_val(v)) total += porf_digits((u32)porf_jv_num(v));
      else if (!(porf_jv_is(v, ${TYPES.undefined}) || (porf_jv_is(v, ${TYPES.object}) && porf_jv_ptr(v) == 0))) return JV_UNDEFINED;
  }
  if (total > 536870911u) return JV_UNDEFINED;
  const u32 s = porf_bstr_new((u32)total);
  u8* out = MEM + s + 4;
  for (u32 i = 0; i < len; i++) {
    if (i && sep_len) { porf_copy(out, MEM + keep_sep + 4, sep_len); out += sep_len; }
    const jsval v = porf_arr_get(keep_a, i);
    if (porf_jv_is(v, ${TYPES.bytestring})) {
      const u32 p = porf_jv_ptr(v), n = *(u32*)(MEM + p);
      porf_copy(out, MEM + p + 4, n);
      out += n;
    } else if (porf_jv_is_num(v)) out = porf_write_u32(out, (u32)porf_jv_num(v));
  }
  return porf_box((f64)s, ${TYPES.bytestring});
}

// basic ToNumber (string parsing arrives with builtins port)
${sti}f64 porf_to_num(jsval v) {
  if (porf_jv_is_num(v)) return porf_jv_val(v);
  const i32 t = porf_jv_type(v);
  if (t == ${TYPES.boolean}) return (f64)porf_jv_ptr(v);
  if (t == ${TYPES.object} && porf_jv_ptr(v) == 0) return 0.0; // null
  return porf_bits_to_f64(0x7FF8000000000000ull); // NaN
}

${bigints ? BIGINT_RUNTIME(bigError, prefs.gc !== false) : ''}${sti}int porf_is_strlike(jsval v) {
  if (porf_jv_is_num(v)) return 0;
  const i32 t = porf_jv_type(v);
  return t == ${TYPES.bytestring} || t == ${TYPES.string} ||
    t == ${TYPES.object} && porf_jv_ptr(v) != 0 || t == ${TYPES.array} || t == ${TYPES.function};
}

// JS + : string-ish on either side concats; else numeric coercion
${sti}jsval porf_add(jsval a, jsval b) {
  if (porf_jv_is_num(a) && porf_jv_is_num(b))
    return porf_box_num(porf_jv_val(a) + porf_jv_val(b));
  if (porf_jv_is(a, ${TYPES.symbol}) || porf_jv_is(b, ${TYPES.symbol})) porf_throw_text(${TYPES.typeerror}, porf_is_strlike(a) || porf_is_strlike(b) ? "Cannot convert a Symbol value to a string" : "Cannot convert a Symbol value to a number");
  if (porf_is_strlike(a) || porf_is_strlike(b)) {
    jsval sa = porf_to_str(a);
    volatile u32 keep_sa = porf_gc_type_can_reference(porf_jv_type(sa)) ? porf_jv_ptr(sa) : 0u;
    jsval sb = porf_to_str(b);
    (void)keep_sa;
    return porf_str_concat(sa, sb);
  }
  if (porf_jv_is(a, ${TYPES.bigint}) || porf_jv_is(b, ${TYPES.bigint})) porf_throw_text(${TYPES.typeerror}, "Cannot mix BigInt and other types, use explicit conversions");
  return porf_box_num(porf_to_num(a) + porf_to_num(b));
}

// JS abstract relational comparison: -1/0/1, 2 = unordered (NaN involved).
// 3 = takes __Porffor_compare
static inline int porf_cmp_numish(jsval v) {
  const i32 t = porf_jv_type(v);
  return t == ${TYPES.number} || t == ${TYPES.boolean} || t == ${TYPES.undefined} || (t == ${TYPES.object} && porf_jv_ptr(v) == 0);
}

// two texts by their characters: -1/0/1
${st}PORF_NOINLINE __attribute__((pure)) i32 porf_str_cmp(u32 a, i32 wideA, u32 b, i32 wideB) {
  const u32 n = *(u32*)(MEM + a), m = *(u32*)(MEM + b), both = n < m ? n : m;
  const u8* s = MEM + a + 4;
  const u8* t = MEM + b + 4;
  if (wideA == wideB) {
    const u32 size = both << wideA, unit = wideA ? 16 : 8;
    // eight bytes at once, strings can be read past their end
    for (u32 i = 0; i < size; i += 8) {
      u64 x, y;
      memcpy(&x, s + i, 8);
      memcpy(&y, t + i, 8);
      if (x == y) continue;
      const u32 at = (u32)__builtin_ctzll(x ^ y) & ~(unit - 1u);
      if (i + (at >> 3) >= size) break;
      return x << (64 - unit - at) < y << (64 - unit - at) ? -1 : 1;
    }
  } else {
    for (u32 i = 0; i < both; i++) {
      const u32 x = wideA ? ((const u16*)s)[i] : s[i], y = wideB ? ((const u16*)t)[i] : t[i];
      if (x != y) return x < y ? -1 : 1;
    }
  }
  return n == m ? 0 : n < m ? -1 : 1;
}

${st}PORF_NOINLINE i32 porf_cmp_call(jsval a, jsval b) {
  const i32 ta = porf_jv_type(a), tb = porf_jv_type(b);
${bigints ? `  if (ta == ${TYPES.bigint} && tb == ${TYPES.bigint}) return porf_big_cmp(porf_big_of(a), porf_big_of(b));
` : ''}  if ((ta == ${TYPES.bytestring} || ta == ${TYPES.string}) && (tb == ${TYPES.bytestring} || tb == ${TYPES.string})) {
    return porf_str_cmp(porf_jv_ptr(a), ta == ${TYPES.string}, porf_jv_ptr(b), tb == ${TYPES.string});
  }
  if (!porf_cmp_numish(a) || !porf_cmp_numish(b)) return 3;
  const f64 x = porf_to_num(a), y = porf_to_num(b);
  if (x != x || y != y) return 2;
  return x < y ? -1 : x > y ? 1 : 0;
}
${sti}PORF_ALWAYS_INLINE i32 porf_cmp(jsval a, jsval b) {
  if (__builtin_expect(porf_jv_is_num(a) & porf_jv_is_num(b), 1)) return porf_jv_val(a) < porf_jv_val(b) ? -1 : porf_jv_val(a) > porf_jv_val(b) ? 1 : porf_jv_val(a) == porf_jv_val(b) ? 0 : 2;
  return porf_cmp_call(a, b);
}

${compare ? `PORF_CC i32 ${compare}(jsval, jsval);
${st}PORF_NOINLINE i32 porf_cmp_js_slow(jsval a, jsval b) {
  const i32 c = porf_cmp(a, b);
  return c == 3 ? ${compare}(a, b) : c;
}
// relational ops: numbers inline, the rest out of line
${sti}i32 porf_lt_js(jsval a, jsval b) { return porf_jv_are_num(a, b) ? porf_jv_num(a) < porf_jv_num(b) : porf_cmp_js_slow(a, b) == -1; }
${sti}i32 porf_gt_js(jsval a, jsval b) { return porf_jv_are_num(a, b) ? porf_jv_num(a) > porf_jv_num(b) : porf_cmp_js_slow(a, b) == 1; }
${sti}i32 porf_le_js(jsval a, jsval b) { return porf_jv_are_num(a, b) ? porf_jv_num(a) <= porf_jv_num(b) : porf_cmp_js_slow(a, b) <= 0; }
${sti}i32 porf_ge_js(jsval a, jsval b) { return porf_jv_are_num(a, b) ? porf_jv_num(a) >= porf_jv_num(b) : (u32)porf_cmp_js_slow(a, b) <= 1u; }
` : ''}
// 0/1, or 2 when it takes __Porffor_looseEq
static inline int porf_is_prim_type(i32 t) {
  return t == ${TYPES.undefined} || t == ${TYPES.number} || t == ${TYPES.boolean} || t == ${TYPES.string} ||
    t == ${TYPES.bytestring} || t == ${TYPES.bigint} || t == ${TYPES.symbol};
}

${sti}i32 porf_loose_eq(jsval a, jsval b) {
  const i32 ta = porf_jv_type(a), tb = porf_jv_type(b);
  if (ta == ${TYPES.number} && tb == ${TYPES.number}) return porf_jv_val(a) == porf_jv_val(b);
  const int an = ta == ${TYPES.undefined} || (ta == ${TYPES.object} && porf_jv_ptr(a) == 0);
  const int bn = tb == ${TYPES.undefined} || (tb == ${TYPES.object} && porf_jv_ptr(b) == 0);
  if (an || bn) return an && bn;
  const int sa = ta == ${TYPES.bytestring} || ta == ${TYPES.string}, sb = tb == ${TYPES.bytestring} || tb == ${TYPES.string};
  if (sa && sb) return porf_str_eq(a, b);
  if (ta == ${TYPES.boolean}) return porf_loose_eq(porf_box_num((f64)porf_jv_ptr(a)), b);
  if (tb == ${TYPES.boolean}) return porf_loose_eq(a, porf_box_num((f64)porf_jv_ptr(b)));
${bigints ? `  if (ta == ${TYPES.bigint} && tb == ${TYPES.bigint}) return porf_big_eq(porf_big_of(a), porf_big_of(b));
` : ''}  const int pa = porf_is_prim_type(ta), pb = porf_is_prim_type(tb);
  if (!pa && !pb) return porf_jv_eq(a, b);
  if (pa && pb) {
    // string/number and BigInt/string|number coerce, symbols only equal themselves
    if (ta == ${TYPES.symbol} || tb == ${TYPES.symbol}) return porf_jv_eq(a, b);
    if (ta == tb) return porf_jv_eq(a, b);
  }
  return 2;
}

// == inside builtins: pointer/zero checks (x == 0) must not coerce, strings only equal 0 when empty
${sti}i32 porf_loose_eq_raw(jsval a, jsval b) {
  const i32 r = porf_loose_eq(a, b);
  if (r != 2) return r;
  if (porf_jv_type(a) == ${TYPES.boolean}) a = porf_box_num((f64)porf_jv_ptr(a));
  if (porf_jv_type(b) == ${TYPES.boolean}) b = porf_box_num((f64)porf_jv_ptr(b));
  const i32 ta = porf_jv_type(a), tb = porf_jv_type(b);
  if ((ta == ${TYPES.bytestring} || ta == ${TYPES.string}) && tb == ${TYPES.number})
    return porf_jv_val(b) == 0.0 && (porf_jv_ptr(a) == 0u || *(u32*)(MEM + porf_jv_ptr(a)) == 0u);
  if (ta == ${TYPES.number} && (tb == ${TYPES.bytestring} || tb == ${TYPES.string}))
    return porf_jv_val(a) == 0.0 && (porf_jv_ptr(b) == 0u || *(u32*)(MEM + porf_jv_ptr(b)) == 0u);
  return 0;
}

// number entries of an array, for qsort
${sti}int porf_num_cmp(const void* a, const void* b) {
  const f64 x = porf_jv_val(porf_unpack(*(const jsbits*)a)), y = porf_jv_val(porf_unpack(*(const jsbits*)b));
  return (x > y) - (x < y);
}

${sti}i32 porf_is_const(jsval a, u32 type, u32 val) { return a.b == porf_box_ptr(val, type).b; }
${st}PORF_NOINLINE i32 porf_strict_eq_call(jsval a, jsval b) {
  if (porf_jv_is_num(a)) return porf_jv_is_num(b) && porf_jv_val(a) == porf_jv_val(b);
  const i32 ta = porf_jv_type(a), tb = porf_jv_type(b);
  if ((ta | 128) == ${TYPES.bytestring} && (tb | 128) == ${TYPES.bytestring}) return porf_str_eq(a, b);
  if (ta != tb) return 0;
${bigints ? `  if (ta == ${TYPES.bigint}) return porf_big_eq(porf_big_of(a), porf_big_of(b));
` : ''}  return porf_jv_ptr(a) == porf_jv_ptr(b);
}
${sti}PORF_ALWAYS_INLINE i32 porf_strict_eq(jsval a, jsval b) {
${bigints ? `  // a BigInt's bits can look like -0 or NaN
  if (porf_jv_is(a, ${TYPES.bigint})) return porf_jv_is(b, ${TYPES.bigint}) && porf_big_eq(porf_big_of(a), porf_big_of(b));
` : ''}  if (porf_jv_type(a) == porf_jv_type(b) && (porf_jv_val(a) == porf_jv_val(b) || !porf_jv_type(a))) return 1;
  // only texts can be equal without being the same
  return porf_jv_is_str(a) && porf_jv_is_str(b) ? porf_strict_eq_call(a, b) : 0;
}

#define PORF_HASH 0x1E3779B185EBCA87ull
// strings of up to 12 bytes are read as the length with the first four and the last eight, below four as the former
// twice, shifted to get rid of what follows the string
#define PORF_TEXT_LAST(n) ((n) < 4 ? 0 : (n) - 4)
#define PORF_TEXT_SHIFT(n) ((n) < 4 ? 32 - (n) * 8 : 0)
static inline u64 porf_load8(const u8* p) { u64 x; memcpy(&x, p, 8); return x; }
static inline u32 porf_hash_mix(u64 x) {
  x *= PORF_HASH;
  return (u32)((x ^ x >> 32) * PORF_HASH >> 32) | 0x80000000u;
}
${sti}PORF_ALWAYS_INLINE u32 porf_hash_eights(const u8* p, u32 n) {
  u64 h = n;
  for (; n > 8; n -= 8, p += 8) {
    h = (h ^ porf_load8(p)) * PORF_HASH;
    h ^= h >> 32;
  }
  return porf_hash_mix(h ^ porf_load8(p + n - 8));
}
${st}PORF_NOINLINE u32 porf_hash_long(const u8* p, u32 n) { return porf_hash_eights(p, n); }
// n bytes behind the length. turned by half a byte, digits in one part can't undo those in the other
${sti}u32 porf_hash_short(const u8* p, u32 n) {
  const u64 end = porf_load8(p + PORF_TEXT_LAST(n)) << PORF_TEXT_SHIFT(n);
  return porf_hash_mix(porf_load8(p) << PORF_TEXT_SHIFT(n) ^ (end << 28 | end >> 36));
}
${sti}u32 porf_hash_bytes(const u8* p, u32 n) { return n > 12 ? porf_hash_long(p + 4, n) : porf_hash_short(p, n); }
// as the same string with a byte per character when that is enough
${st}PORF_NOINLINE u32 porf_hash_wide(u32 text) {
  const u32 n = *(u32*)(MEM + text);
  const u16* s = (const u16*)(MEM + text + 4);
  u32 all = 0;
  for (u32 i = 0; i < n; i++) all |= s[i];
  if (all > 255) return porf_hash_bytes(MEM + text, n * 2);
  u8 few[256], *to = n <= 252 ? few : malloc((size_t)n + 4);
  const u64 head = n;
  memcpy(to, &head, 8);
  for (u32 i = 0; i < n; i++) to[i + 4] = (u8)s[i];
  const u32 hash = porf_hash_bytes(to, n);
  if (to != few) free(to);
  return hash;
}
// whether two of up to 12 bytes are the same
${sti}i32 porf_short_eq(const u8* p, const u8* q, u32 n) {
  return ((porf_load8(p) ^ porf_load8(q)) | (porf_load8(p + PORF_TEXT_LAST(n)) ^ porf_load8(q + PORF_TEXT_LAST(n)))) << PORF_TEXT_SHIFT(n) == 0;
}
// the same for longer ones
${sti}i32 porf_long_eq(const u8* p, const u8* q, u32 n) {
  if (*(const u32*)p != *(const u32*)q) return 0;
  for (u32 i = 4; i < n - 4u; i += 8) if (porf_load8(p + i) != porf_load8(q + i)) return 0;
  return porf_load8(p + n - 4u) == porf_load8(q + n - 4u);
}

// ordered hash tables of maps and sets, laid out as _internal_hashtable.ts says
typedef struct { u32 keys, vals, slots, mask, gone, first, key, val; } porf_table;
#define PORF_TABLE(p) ((porf_table*)(MEM + (p)))
// an index into replaced keys as one into the current ones. pure, so loops read the table once
static __attribute__((noinline, cold, pure)) u32 porf_table_forward(u32 table, u32 keys, u32 at) {
  const u32 now = PORF_TABLE(table)->keys;
  while (keys != now) {
    const jsbits* const list = (const jsbits*)(MEM + PORF_ARR_ENT(keys));
    const u32 n = (u32)PORF_ARR_LEN(keys);
    u32 live = 0;
    for (u32 i = 0; i < at && i < n; i++) live += list[i] != ~0ull;
    at = live;
    keys = (u32)PORF_ARR_CAP(keys);
  }
  return at;
}
${joins || walks ? `// where methods of the language are, see __Porffor_object_keep: first the epoch that was true at, then two numbers for each
static u32 porf_methods${asking ? '[5][13]' : '[4][11]'};
${sti}i32 porf_method_is(const u32* e) { return e[0] == 0 ? (i32)e[1] : *(const jsbits*)(MEM + e[0]) == porf_pack(porf_box_ptr(e[1], ${TYPES.function})); }
` : ''}${walks ? `// see __Porffor_iterator_plain, -1 when that isn't known at this epoch
${sti}i32 porf_walks(i32 kind, u32 epoch, i32 how) {
  const u32* const e = porf_methods[2 + kind];
  return e[0] != epoch ? -1 : porf_method_is(e + 1) && porf_method_is(e + 3 + 2 * how)${asking ? ' && (how == 0 || porf_method_is(e + 11))' : ''};
}
` : ''}${ways ? `// see __Porffor_iterator_hasOwn: epoch, shape and type, and what was found. shapes stand for the place of a prototype, another one there isn't flagged yet
static u32 porf_ways[8][3];
${sti}i32 porf_own_ways(u32 own, u32 type, u32 epoch) {
  const u32 shape = *(const u16*)(MEM + own + 6), proto = *(const u32*)(MEM + own + 8);
  const u32* const e = porf_ways[shape & 7u];
  return e[0] == epoch && e[1] == (shape | type << 16) && (proto == 0 || MEM[proto + 4u] & 16u) ? (i32)e[2] : -1;
}
${sti}void porf_ways_learnt(u32 own, u32 type, u32 epoch, u32 ways) {
  const u32 shape = *(const u16*)(MEM + own + 6);
  u32* const e = porf_ways[shape & 7u];
  e[0] = epoch;
  e[1] = shape | type << 16;
  e[2] = ways;
}
` : ''}${walking ? `// loops over what can be a map or set. how as in __Porffor_iterator_plain, list and at: the keys it reads and how far it is
#define PORF_TABLES ${walkPlain ? 1 : 0}
` : ''}${walkPlain ? `PORF_CC i32 ${walkPlain}(jsval, i32);
` : ''}${walkPlain && (tables || !asking) ? `static inline PORF_ALWAYS_INLINE i32 porf_walk_start(jsbits of, i32 how, u32* list, u32* at) {
  if ((u32)(porf_tag(of) - PORF_TAGGED(${TYPES.set})) > 1u || !${walkPlain}(porf_unpack(of), how)) return 0;
  *list = PORF_TABLE((u32)of)->keys;
  *at = PORF_TABLE((u32)of)->first;
  return 1;
}
// whether there are no more. with a value the key is that of an entry, which for sets is just the key
static inline PORF_ALWAYS_INLINE i32 porf_walk_step(jsbits of, i32 how, u32* list, u32* at, jsbits* key, jsbits* value) {
  const porf_table* const t = PORF_TABLE((u32)of);
  const u32 keys = t->keys, n = (u32)PORF_ARR_LEN(keys);
  const jsbits* const k = (const jsbits*)(MEM + PORF_ARR_ENT(keys));
  if (__builtin_expect(keys != *list, 0)) { *at = porf_table_forward((u32)of, *list, *at); *list = keys; }
  u32 i = *at;
  while (i < n && k[i] == ~0ull) i++;
  if (i >= n) return 1;
  *at = i + 1;
  const u32 vals = how == 1 ? 0 : t->vals;
  const jsbits v = vals ? ((const jsbits*)(MEM + PORF_ARR_ENT(vals)))[i] : how == 3 ? k[i] : 0;
  *key = how == 2 && vals ? v : k[i];
  if (how == 0 || how == 3) *value = v;
  return 0;
}
` : walking ? `#define porf_walk_start(of, how, list, at) 0
#define porf_walk_step(of, how, list, at, key, value) 1
` : ''}${walkPlain ? `${st}jsbits porf_pair(jsbits key, jsbits value) {
  const u32 a = porf_arr_small(2);
  ((jsbits*)(MEM + a + 16))[0] = key;
  ((jsbits*)(MEM + a + 16))[1] = value;
  return JV_PATTERN | (u64)${TYPES.array} << 43 | a;
}
` : walking ? `#define porf_pair(key, value) 0
` : ''}${asking ? `// the same for lists, how is never 0
static inline PORF_ALWAYS_INLINE i32 porf_list_start(jsbits of, i32 how) { return PORF_IS(of, ${TYPES.array}) && ${walkPlain}(porf_unpack(of), how); }
` : ''}${tables ? `// entries that fit: three quarters of the slots
#define PORF_TABLE_ROOM(mask) ((mask) - ((mask) >> 2) + 6)
#define PORF_TABLE_CARD(at) ${prefs.gc === false ? '(void)0' : 'porf_gc_cards[(at) >> 9] = 1'}
// the top bit is always set, a slot's byte of 0 is a free one
${sti}u32 porf_hash_word(u32 x) { return (u32)((u64)x * PORF_HASH >> 32) | 0x80000000u; }
// keys are equal when their bits are, except for strings and BigInts: -0 is kept as 0 and all NaNs as one
${sti}jsbits porf_key_int(i32 x) { return x == 0 ? JV_ZERO_BITS : porf_f64_to_bits((f64)x); }
${sti}jsbits porf_key_num(f64 x) { return x == 0 ? JV_ZERO_BITS : x != x ? 0x7FF8000000000000ull : porf_f64_to_bits(x); }
${sti}u32 porf_hash_num(f64 x) {
  const i32 i = porf_f64_to_i32(x);
  if ((f64)i == x) return porf_hash_word((u32)i);
  const u64 b = porf_key_num(x);
  return porf_hash_word((u32)(b ^ b >> 32));
}
${st}u32 porf_hash_text(jsbits key) {
  const u8* const p = MEM + (u32)key;
  return key >> 50 & 1 ? porf_hash_bytes(p, *(u32*)p) : porf_hash_wide((u32)key);
}
// key is a string
${sti}i32 porf_key_eq(jsbits had, jsbits key) {
  if ((had ^ key) >> 32 != 0) return PORF_IS_TEXT(had) && porf_str_eq(porf_unpack(had), porf_unpack(key));
  const u8 *const p = MEM + (u32)had, *const q = MEM + (u32)key;
  const u32 n = *(u32*)q;
  return *(u32*)p == n && memcmp(p + 4, q + 4, key >> 50 & 1 ? n : (size_t)n * 2) == 0;
}
// the entry or -1, eight slots at a time. those in use come first, so the subtraction never borrows for a lower free one
// and all are in use when the last one is
// deep: 1 for strings${bigints ? ', 2 for BigInts, 3 for those with one digit, 4 below 0' : ''}
${sti}PORF_ALWAYS_INLINE i32 porf_table_look(u32 table, jsbits key, u32 hash, const int deep) {
  const porf_table* const t = PORF_TABLE(table);
  const jsbits* const keys = (const jsbits*)(MEM + t->key);
  const u8* const slots = MEM + t->slots;
  const u32 mask = t->mask;
  const u64 like = (u64)(hash >> 24) * 0x0101010101010101ull;
  for (u32 at = hash & mask;; at = (at + 8) & mask) {
    const u64 w = porf_load8(slots + at), x = w ^ like;
    for (u64 m = (0x8080808080808080ull - x) & ~x & 0x8080808080808080ull; m != 0; m &= m - 1) {
      const u32 i = *(const u32*)(slots + mask + 8 + ((at + ((u32)__builtin_ctzll(m) >> 3)) << 2));
      const jsbits had = keys[i];
      if (${bigints ? 'deep < 3 && ' : ''}had == key) return (i32)i;
      if (deep == 1 && porf_key_eq(had, key)) return (i32)i;
${bigints ? `      if (deep > 1 && PORF_BIG_BOXED(had)) {
        const porf_bigint* const b = (porf_bigint*)(MEM + (u32)had);
        if (deep == 2 ? porf_big_eq(PORF_BIG_AT((u32)had), PORF_BIG_AT((u32)key)) : b->d[0] == key && b->len == 1 && (b->neg != 0) == (deep == 4)) return (i32)i;
      }
` : ''}    }
    if ((i64)w >= 0) return -1;
  }
}
${sti}i32 porf_table_find(u32 table, jsbits key, u32 hash) { return porf_table_look(table, key, hash, 0); }
${sti}void porf_table_put(u32 table, u32 entry, jsbits value) {
  const u32 at = PORF_TABLE(table)->val + (entry << 3);
  *(jsbits*)(MEM + at) = value;
  PORF_TABLE_CARD(at);
}
// w: the slots at at. eight are written as eight are read, one alone would keep the next lookup waiting
${sti}void porf_table_take(u8* slots, u32 mask, u32 at, u64 w, u32 hash, u32 entry) {
  const u32 k = (u32)__builtin_ctzll(~w & 0x8080808080808080ull);
  *(u64*)(slots + at) = w | (u64)(hash >> 24) << (k - 7);
  ((u32*)(slots + mask + 8))[at + (k >> 3)] = entry;
}
// all of a new entry but its slot
${sti}void porf_table_add(porf_table* t, u32 i, jsbits key, u32 hash, jsbits value) {
  const u32 at = i << 3;
  PORF_ARR_LEN(t->keys) = (i32)i + 1;
  *(jsbits*)(MEM + t->key + at) = key;
  PORF_TABLE_CARD(t->key + at);
  *(u32*)(MEM + t->slots + 5 * (t->mask + 8) + (i << 2)) = hash;
  if (t->vals == 0) return;
  PORF_ARR_LEN(t->vals) = (i32)i + 1;
  *(jsbits*)(MEM + t->val + at) = value;
  PORF_TABLE_CARD(t->val + at);
}
// the first with the same byte is nearly always it: -2 when that isn't so and when there is no room for a new one
// n: the bytes of a string, ~0 for other keys. value: what set puts there
${sti}PORF_ALWAYS_INLINE i32 porf_table_seek(u32 table, jsbits key, u32 hash, u32 n, const int set, jsbits value) {
  porf_table* const t = PORF_TABLE(table);
  u8* const slots = MEM + t->slots;
  const u32 mask = t->mask;
  const u64 like = (u64)(hash >> 24) * 0x0101010101010101ull;
  for (u32 at = hash & mask;; at = (at + 8) & mask) {
    const u64 w = porf_load8(slots + at), x = w ^ like, m = (0x8080808080808080ull - x) & ~x & 0x8080808080808080ull;
    if (m != 0) {
      const u32 i = *(const u32*)(slots + mask + 8 + ((at + ((u32)__builtin_ctzll(m) >> 3)) << 2));
      const jsbits had = ((const jsbits*)(MEM + t->key))[i];
      if (had != key) {
        const u8 *const p = MEM + (u32)had, *const q = MEM + (u32)key;
        if (n == ~0u || had >> 32 != key >> 32 || !(n > 12 ? porf_long_eq(p, q, n) : porf_short_eq(p, q, n))) return -2;
      }
      if (set && t->vals != 0) porf_table_put(table, i, value);
      if (i >> 31) __builtin_unreachable();
      return (i32)i;
    }
    if ((i64)w < 0) continue;
    if (!set) return -1;
    const u32 i = (u32)PORF_ARR_LEN(t->keys);
    if (i == PORF_TABLE_ROOM(mask)) return -2;
    porf_table_take(slots, mask, at, w, hash, i);
    porf_table_add(t, i, key, hash, value);
    return 0;
  }
}
// hash: 0 when it isn't known yet
${st}PORF_NOINLINE i32 porf_table_look_text(u32 table, jsbits key, u32 hash) { return porf_table_look(table, key, hash != 0 ? hash : porf_hash_text(key), 1); }
${sti}u32 porf_text_bytes(jsbits key) { return *(u32*)(MEM + (u32)key) << (~key >> 50 & 1); }
// of a string with n bytes, 0 for one of two bytes a character that can have the hash of one with a byte
${sti}PORF_ALWAYS_INLINE u32 porf_hash_near(jsbits key, u32 n) {
  const u8* const p = MEM + (u32)key;
  return !(key >> 50 & 1) && (n == 0 || p[5] == 0) ? 0 : n > 12 ? porf_hash_eights(p + 4, n) : porf_hash_short(p, n);
}
${st}i32 porf_table_find_text(u32 table, jsbits key, u32 hash) {
  const i32 i = porf_table_seek(table, key, hash, porf_text_bytes(key), 0, 0);
  return i != -2 ? i : porf_table_look_text(table, key, hash);
}
// only calls to end with
${st}PORF_NOINLINE i32 porf_table_find_long(u32 table, jsbits key) {
  const u32 n = porf_text_bytes(key), hash = porf_hash_near(key, n);
  const i32 i = hash != 0 ? porf_table_seek(table, key, hash, n, 0, 0) : -2;
  return i != -2 ? i : porf_table_look_text(table, key, hash);
}
${st}i32 porf_table_find_string(u32 table, jsbits key) {
  const u8* const q = MEM + (u32)key;
  const u32 n = *(u32*)q;
  if (!(key >> 50 & 1) || n > 12) return porf_table_find_long(table, key);
  const u32 hash = porf_hash_short(q, n);
  const i32 i = porf_table_seek(table, key, hash, n, 0, 0);
  return i != -2 ? i : porf_table_look_text(table, key, hash);
}
${bigints ? `// BigInts by their lowest 64 bits and the digits above
${sti}u32 porf_hash_low(u64 h) {
  h = (h ^ h >> 32) * PORF_HASH;
  return porf_hash_word((u32)(h ^ h >> 32));
}
${st}PORF_NOINLINE u32 porf_hash_block(u32 p) {
  const porf_bigint* const b = (porf_bigint*)(MEM + p);
  u64 h = b->neg ? 0 - b->d[0] : b->d[0];
  for (u32 i = 1; i < b->len; i++) h = h * PORF_HASH + b->d[i];
  return porf_hash_low(h);
}
${sti}u32 porf_hash_big(jsbits key) { return PORF_BIG_BOXED(key) ? porf_hash_block((u32)key) : porf_hash_low(porf_big_low_of(key)); }
${sti}u32 porf_hash_big_word(u64 w) { return w & 1 ? porf_hash_block((u32)(w >> 32)) : porf_hash_low((u64)((i64)w >> 1)); }
// those that need a block, without one
${st}PORF_NOINLINE i32 porf_table_find_digit(u32 table, u64 digit, u32 hash) { return porf_table_look(table, digit, hash, 3); }
${st}PORF_NOINLINE i32 porf_table_find_below(u32 table, u64 digit, u32 hash) { return porf_table_look(table, digit, hash, 4); }
${st}PORF_NOINLINE i32 porf_table_find_block(u32 table, jsbits key, u32 hash) {
  const porf_bigint* const b = (porf_bigint*)(MEM + (u32)key);
  if (b->len > 1) return porf_table_look(table, key, hash, 2);
  return b->neg ? porf_table_find_below(table, b->d[0], hash) : porf_table_find_digit(table, b->d[0], hash);
}
${sti}i32 porf_table_find_big(u32 table, jsbits key, u32 hash) { return PORF_BIG_BOXED(key) ? porf_table_find_block(table, key, hash) : porf_table_find(table, key, hash); }
${sti}i32 porf_table_find_u64(u32 table, u64 x, u32 hash) { return x >> 41 == 0 ? porf_table_find(table, PORF_BIG_SHORT(x), hash) : porf_table_find_digit(table, x, hash); }
${sti}i32 porf_table_find_s64(u32 table, i64 x, u32 hash) {
  return PORF_BIG_IS_SHORT(x) ? porf_table_find(table, PORF_BIG_SHORT(x), hash) : x < 0 ? porf_table_find_below(table, 0 - (u64)x, hash) : porf_table_find_digit(table, (u64)x, hash);
}
${sti}i32 porf_table_find_big_word(u32 table, u64 w, u32 hash) { return w & 1 ? porf_table_find_block(table, PORF_BIG_BOX(w >> 32), hash) : porf_table_find_s64(table, (i64)w >> 1, hash); }
` : ''}// for all kinds of keys
#define PORF_KEY_NUM(key) (((key) & JV_PATTERN) != JV_PATTERN)
#define PORF_KEY_TEXT PORF_IS_TEXT
${sti}PORF_ALWAYS_INLINE jsbits porf_key_any(jsbits key) { return PORF_KEY_NUM(key) ? porf_key_num(porf_bits_to_f64(key)) : key; }
${sti}u32 porf_hash_any(jsbits key) {
  return PORF_KEY_TEXT(key) ? porf_hash_text(key) : PORF_KEY_NUM(key) ? porf_hash_num(porf_bits_to_f64(key))
    : ${bigints ? `PORF_IS(key, ${TYPES.bigint}) ? porf_hash_big(key) : ` : ''}porf_hash_word((u32)key);
}
${sti}i32 porf_table_find_hashed(u32 table, jsbits key, u32 hash) {
  return PORF_KEY_TEXT(key) ? porf_table_find_text(table, key, hash)
    : ${bigints ? 'PORF_BIG_BOXED(key) ? porf_table_find_block(table, key, hash) : ' : ''}porf_table_find(table, key, hash);
}
${st}PORF_NOINLINE i32 porf_table_find_rest(u32 table, jsbits key) { return porf_table_find_hashed(table, key, porf_hash_any(key)); }
${st}i32 porf_table_find_any(u32 table, jsbits key) {
  if (PORF_KEY_TEXT(key)) return porf_table_find_string(table, key);
  if (!PORF_KEY_NUM(key)) return porf_table_find_rest(table, key);
  const f64 x = porf_bits_to_f64(key);
  return porf_table_find(table, porf_key_num(x), porf_hash_num(x));
}

${sti}void porf_table_slot(u8* slots, u32 mask, u32 hash, u32 entry) {
  u32 at = hash & mask;
  u64 w;
  while ((i64)(w = porf_load8(slots + at)) < 0) at = (at + 8) & mask;
  porf_table_take(slots, mask, at, w, hash, entry);
}
// a list for keys or values. nobody looks behind its length but at the first one, so only that is zeroed
${sti}PORF_ALWAYS_INLINE u32 porf_table_list(u32 cap) {
  const u32 a = PORF_PLACED(16 + (cap << 3), ${TYPES.array});
  PORF_ARR_LEN(a) = 0; PORF_ARR_ENT(a) = a + 16; PORF_ARR_CAP(a) = (i32)cap; PORF_ARR_UNDERLYING(a) = 0;
  *(jsbits*)(MEM + a + 16) = 0;
  return a;
}
// for those who are still going over them: which were deleted, and the new ones as capacity
static void porf_table_replaced(u32 old, u32 keys) {
  porf_gc_values_moved(old, PORF_ARR_ENT(old));
  PORF_ARR_CAP(old) = (i32)keys;
  PORF_ARR_UNDERLYING(old) = 1;
  porf_gc_card_fast(old);
}
// just as many as the slots take
static void porf_table_room(u32 a, u32 cap) {
  const u32 ent = porf_alloc(cap << 3, 250u), old = PORF_ARR_ENT(a), used = (u32)PORF_ARR_LEN(a) << 3;
  memcpy(MEM + ent, MEM + old, used);
  memset(MEM + ent + used, 0, porf_gc_alloc_size(ent, cap << 3) - used);
  porf_gc_entries_moved(old != a + 16u ? old : 0u, ent);
  PORF_ARR_ENT(a) = ent; PORF_ARR_CAP(a) = (i32)cap;
  porf_gc_card_fast(a);
  if (old != a + 16u) porf_gc_free_large(old);
}
// twice as many
static u32 porf_table_widen(u32 a, u32 cap) {
  const u32 ent = porf_alloc(cap << 3, 250u), old = PORF_ARR_ENT(a), n = cap << 2;
  if (n > 192) {
    memcpy(MEM + ent, MEM + old, n);
    memset(MEM + ent + n, 0, porf_gc_alloc_size(ent, cap << 3) - n);
  } else for (u32 i = 0; i < n; i += 48) {
    porf_copy(MEM + ent + i, MEM + old + i, 32);
    porf_copy(MEM + ent + i + 32, MEM + old + i + 32, 16);
    porf_zero(MEM + ent + n + i, 48);
  }
  PORF_ARR_ENT(a) = ent; PORF_ARR_CAP(a) = (i32)cap;
  porf_gc_card_fast(a);
  return ent;
}
// twice the slots, or only without the deleted entries when those are half of them
${st}PORF_NOINLINE void porf_table_grow(u32 table) {
  porf_table* const t = PORF_TABLE(table);
  const u32 old = t->keys, before = t->slots, was = t->mask, n = (u32)PORF_ARR_LEN(old);
  if (t->gone == 0) {
    const u32 cap = n * 2, mask = was * 2 + 8, keys = t->key, vals = t->val;
    const int both = t->vals != 0 && (u32)PORF_ARR_CAP(t->vals) < cap;
    // those of weak ones are only found through the table
    t->key = porf_table_widen(old, cap);
    porf_gc_card_fast(table);
    if (both) {
      t->val = porf_table_widen(t->vals, cap);
      porf_gc_card_fast(table);
    }
    const u32 slots = porf_alloc(8 * (mask + 8), ${TYPES.bytestring});
    if (both && vals != t->vals + 16) porf_gc_free_last(vals, n << 3);
    if (keys != old + 16) porf_gc_free_last(keys, n << 3);
    // weak entries can be gone since the start
    if (t->gone == 0) {
      const u32* const had = (const u32*)(MEM + before + 5 * (was + 8));
      u32* const hashes = (u32*)(MEM + slots + 5 * (mask + 8));
      porf_zero(MEM + slots, mask + 8);
      for (u32 k = 0; k < n; k++) porf_table_slot(MEM + slots, mask, hashes[k] = had[k], k);
      t->slots = slots; t->mask = mask; t->first = 0;
      porf_gc_card_fast(table);
      if (before != table + 32u) porf_gc_free_last(before, 8 * (was + 8));
      return;
    }
  }
  const u32 mask = (n - t->gone) * 2 > n ? was * 2 + 8 : was, room = PORF_TABLE_ROOM(mask);
  const u32 keys = t->gone != 0 ? porf_arr_new(0, 4) : old;
  porf_table_room(keys, room);
  if (keys == old) { t->key = PORF_ARR_ENT(keys); porf_gc_card_fast(table); }
  if (t->vals != 0 && (u32)PORF_ARR_CAP(t->vals) < room) {
    porf_table_room(t->vals, room);
    t->val = PORF_ARR_ENT(t->vals);
    porf_gc_card_fast(table);
  }
  const u32 slots = mask != was ? porf_alloc(8 * (mask + 8), ${TYPES.bytestring}) : before;

  // from here on nothing is allocated. weak entries can be gone since the start
  const jsbits* const from = (const jsbits*)(MEM + PORF_ARR_ENT(old));
  jsbits *const to = (jsbits*)(MEM + PORF_ARR_ENT(keys)), *const vals = (jsbits*)(MEM + t->val);
  const u32* const had = (const u32*)(MEM + before + 5 * (was + 8));
  u32* const hashes = (u32*)(MEM + slots + 5 * (mask + 8));
  memset(MEM + slots, 0, mask + 8);
  u32 k = 0;
  if (t->gone == 0) {
    memcpy(hashes, had, (size_t)n * 4);
    for (; k < n; k++) porf_table_slot(MEM + slots, mask, had[k], k);
  } else for (u32 i = 0; i < n; i++) {
    if (from[i] == ~0ull) continue;
    const u32 hash = had[i];
    to[k] = from[i];
    if (t->vals != 0) vals[k] = vals[i];
    hashes[k] = hash;
    porf_table_slot(MEM + slots, mask, hash, k++);
  }
  if (keys != old) {
    porf_table_replaced(old, keys);
    PORF_ARR_LEN(keys) = (i32)k;
    t->keys = keys; t->key = PORF_ARR_ENT(keys);
  } else porf_arr_set_len(keys, k);
  if (t->vals != 0) {
    porf_arr_set_len(t->vals, k);
    porf_gc_card_fast(t->vals);
  }
  t->slots = slots; t->mask = mask; t->gone = t->first = 0;
  porf_gc_card_fast(table);
  if (slots != before) porf_gc_free_large(before);
}
// gives where it is
${sti}u32 porf_table_append(u32 table, jsbits key, u32 hash, jsbits value);
${st}PORF_NOINLINE u32 porf_table_append_grown(u32 table, jsbits key, u32 hash, jsbits value) {
  porf_table_grow(table);
  return porf_table_append(table, key, hash, value);
}
${sti}u32 porf_table_append(u32 table, jsbits key, u32 hash, jsbits value) {
  porf_table* const t = PORF_TABLE(table);
  const u32 i = (u32)PORF_ARR_LEN(t->keys);
  if (i == PORF_TABLE_ROOM(t->mask)) return porf_table_append_grown(table, key, hash, value);
  porf_table_slot(MEM + t->slots, t->mask, hash, i);
  porf_table_add(t, i, key, hash, value);
  return i;
}
// the entry found, or a new one when that is -1
${sti}void porf_table_set(u32 table, i32 entry, jsbits key, u32 hash, jsbits value) {
  if (entry < 0) (void)porf_table_append(table, key, hash, value);
    else if (PORF_TABLE(table)->vals != 0) porf_table_put(table, (u32)entry, value);
}
${st}PORF_NOINLINE void porf_table_set_text(u32 table, jsbits key, u32 hash, jsbits value) {
  if (hash == 0) hash = porf_hash_text(key);
  porf_table_set(table, porf_table_look(table, key, hash, 1), key, hash, value);
}
${st}PORF_NOINLINE void porf_table_set_long(u32 table, jsbits key, jsbits value) {
  const u32 n = porf_text_bytes(key), hash = porf_hash_near(key, n);
  if (hash == 0 || porf_table_seek(table, key, hash, n, 1, value) == -2) porf_table_set_text(table, key, hash, value);
}
${st}void porf_table_set_string(u32 table, jsbits key, jsbits value) {
  const u8* const q = MEM + (u32)key;
  const u32 n = *(u32*)q;
  if (!(key >> 50 & 1) || n > 12) { porf_table_set_long(table, key, value); return; }
  const u32 hash = porf_hash_short(q, n);
  if (porf_table_seek(table, key, hash, n, 1, value) == -2) porf_table_set_text(table, key, hash, value);
}
${st}PORF_NOINLINE void porf_table_set_again(u32 table, jsbits key, u32 hash, jsbits value) { porf_table_set(table, porf_table_find(table, key, hash), key, hash, value); }
${st}void porf_table_set_same(u32 table, jsbits key, u32 hash, jsbits value) {
  if (porf_table_seek(table, key, hash, ~0u, 1, value) == -2) porf_table_set_again(table, key, hash, value);
}
${st}void porf_table_set_any(u32 table, jsbits key, jsbits value) {
  if (PORF_KEY_TEXT(key)) { porf_table_set_string(table, key, value); return; }
  key = porf_key_any(key);
  const u32 hash = porf_hash_any(key);
${bigints ? `  if (PORF_BIG_BOXED(key)) { porf_table_set(table, porf_table_find_block(table, key, hash), key, hash, value); return; }
` : ''}  porf_table_set_same(table, key, hash, value);
}
// the gc finds what weak ones hold only through them, from the first entry that may be young
${st}void porf_table_set_weak(u32 table, jsbits key, jsbits value) {
  const u32 hash = porf_hash_any(key);
  i32 entry = porf_table_find_hashed(table, key, hash);
  porf_table_set(table, entry, key, hash, value);
  porf_table* const t = PORF_TABLE(table);
  if (entry < 0) entry = PORF_ARR_LEN(t->keys) - 1;
  if ((u32)entry < t->first) t->first = (u32)entry;
  porf_gc_card_fast(table);
}
// nothing went past a group with a free slot, so the one of the entry is free again, with the last in use moved there
${st}void porf_table_drop(u32 table, u32 i) {
  porf_table* const t = PORF_TABLE(table);
  jsbits* const keys = (jsbits*)(MEM + t->key);
  u8* const slots = MEM + t->slots;
  const u32 mask = t->mask, hash = *(u32*)(slots + 5 * (mask + 8) + (i << 2));
  u32* const entries = (u32*)(slots + mask + 8);
  u32 at = hash & mask, k = 0;
  while (slots[at + k] != hash >> 24 || entries[at + k] != i) {
    if (++k == 8) at = (at + 8) & mask, k = 0;
  }
  const u64 open = ~porf_load8(slots + at) & 0x8080808080808080ull;
  if (open != 0) {
    const u32 last = at + ((u32)__builtin_ctzll(open) >> 3) - 1;
    slots[at + k] = slots[last]; entries[at + k] = entries[last];
    slots[last] = 0;
  } else slots[at + k] ^= 1;
  keys[i] = ~0ull;
  if (t->vals != 0) *(jsbits*)(MEM + t->val + (i << 3)) = JV_UNDEFINED_BITS;
  t->gone++;
  // else taking the oldest entry walks every one deleted before it
  if (i == t->first) {
    const u32 n = (u32)PORF_ARR_LEN(t->keys);
    while (i < n && keys[i] == ~0ull) i++;
    t->first = i;
  }
}
${st}void porf_table_clear(u32 table) {
  porf_table* const t = PORF_TABLE(table);
  const u32 old = t->keys, before = t->slots;
  if (PORF_ARR_LEN(old) == 0) return;
  const u32 keys = porf_table_list(6);
  PORF_ARR_LEN(old) = 0;
  porf_table_replaced(old, keys);
  if (t->vals != 0) porf_arr_set_len(t->vals, 0);
  t->keys = keys; t->key = keys + 16;
  t->slots = table + 32; t->mask = t->gone = t->first = 0;
  memset(MEM + table + 32, 0, 8);
  porf_gc_card_fast(table);
  porf_gc_free_large(before);
}
// one with up to 48 entries, all but the lists in one block
${sti}PORF_ALWAYS_INLINE u32 porf_table_near(u32 type, u32 mask) {
  const u32 cap = PORF_TABLE_ROOM(mask), keys = porf_table_list(cap), vals = type == ${TYPES.map} || type == ${TYPES.weakmap} ? porf_table_list(cap) : 0u;
  const u32 table = PORF_PLACED(32 + 8 * (mask + 8), type);
  *PORF_TABLE(table) = (porf_table){ keys, vals, table + 32, mask, 0, 0, keys + 16, vals + 16 };
  // the slots, and more behind few of them
  memset(MEM + table + 32, 0, 64);
  return table;
}
${st}PORF_NOINLINE u32 porf_table_new(u32 type) { return porf_table_near(type, 0); }
// with room for n entries
${st}PORF_NOINLINE u32 porf_table_new_for(u32 type, u32 n) {
  if (n <= 6) return porf_table_new(type);
  if (n <= 12) return porf_table_near(type, 8);
  if (n <= 24) return porf_table_near(type, 24);
  if (n <= 48) return porf_table_near(type, 56);
  const u32 mask = (8u << (32 - __builtin_clz((n - 1) / 6))) - 8, room = PORF_TABLE_ROOM(mask), table = porf_table_new(type);
  porf_table* const t = PORF_TABLE(table);
  porf_table_room(t->keys, room);
  t->key = PORF_ARR_ENT(t->keys);
  if (t->vals != 0) { porf_table_room(t->vals, room); t->val = PORF_ARR_ENT(t->vals); }
  const u32 slots = porf_alloc(8 * (mask + 8), ${TYPES.bytestring});
  porf_zero(MEM + slots, mask + 8);
  t->slots = slots; t->mask = mask;
  porf_gc_card_fast(table);
  return table;
}
// n entries stored at once
static void porf_table_filled(u32 a, u32 n) {
  PORF_ARR_LEN(a) = (i32)n;
${prefs.gc === false ? '' : `  const u32 ent = PORF_ARR_ENT(a);
  if (ent == a + 16u) porf_gc_card_fast(a);
    else if (porf_gc_old_block(ent)) for (u32 c = ent >> 9; c << 9 < ent + (n << 3); c++) porf_gc_cards[c] = 1;
`}}
// n entries for a new table with room for at most 48, which has k already. used: how many slots of a group are taken is the byte at its place
${sti}PORF_ALWAYS_INLINE u64 porf_table_lay(const porf_table* t, u32 k, u64 used, const jsbits* from, const u32* hashes, u32 n) {
  const u32 mask = t->mask;
  u8* const slots = MEM + t->slots;
  jsbits* const to = (jsbits*)(MEM + t->key);
  u32 *const entries = (u32*)(slots + mask + 8), *const had = (u32*)(slots + 5 * (mask + 8));
  // so that one number tells where to read and where to write
  const jsbits* const keys = (const jsbits*)((uintptr_t)from - (uintptr_t)k * 8);
  hashes = (const u32*)((uintptr_t)hashes - (uintptr_t)k * 4);
  for (const u32 end = k + n; k < end; k++) {
    const u32 hash = hashes[k];
    to[k] = keys[k];
    had[k] = hash;
    u32 at = hash & mask, c = (u32)(used >> at) & 15;
    if (__builtin_expect(c == 8, 0)) do c = (u32)(used >> (at = (at + 8) & mask)) & 15; while (c == 8);
    used += 1ull << at;
    slots[at + c] = (u8)(hash >> 24);
    entries[at + c] = k;
  }
  return used;
}
// n entries that aren't in a table, for which it has to have room. deleted ones are left out
${st}PORF_NOINLINE void porf_table_join(u32 table, const jsbits* keys, const jsbits* vals, const u32* hashes, u32 n) {
  const porf_table* const t = PORF_TABLE(table);
  const u32 mask = t->mask;
  u8* const slots = MEM + t->slots;
  jsbits *const to = (jsbits*)(MEM + t->key), *const values = (jsbits*)(MEM + t->val);
  u32* const had = (u32*)(slots + 5 * (mask + 8));
  const int both = t->vals != 0;
  u32 k = (u32)PORF_ARR_LEN(t->keys);
  for (u32 i = 0; i < n; i++) {
    const jsbits key = keys[i];
    if (key == ~0ull) continue;
    to[k] = key;
    if (both) values[k] = vals[i];
    porf_table_slot(slots, mask, had[k] = hashes[i], k);
    k++;
  }
  porf_table_filled(t->keys, k);
  if (both) porf_table_filled(t->vals, k);
}
// all that another one holds, together with its slots when it has as many
${st}PORF_NOINLINE void porf_table_copy(u32 table, u32 from) {
  porf_table *const t = PORF_TABLE(table), *const f = PORF_TABLE(from);
  const u32 n = (u32)PORF_ARR_LEN(f->keys), mask = f->mask, empty = PORF_ARR_LEN(t->keys) == 0;
  if (empty && f->gone == 0 && t->mask == mask) {
    memcpy(MEM + t->key, MEM + f->key, n << 3);
    if (t->vals != 0) { memcpy(MEM + t->val, MEM + f->val, n << 3); porf_table_filled(t->vals, n); }
    memcpy(MEM + t->slots, MEM + f->slots, 5 * (mask + 8) + (n << 2));
    porf_table_filled(t->keys, n);
    return;
  }
  if (empty && PORF_TABLE_ROOM(t->mask) >= n - f->gone) {
    const jsbits *const keys = (const jsbits*)(MEM + f->key), *const vals = (const jsbits*)(MEM + f->val);
    porf_table_join(table, keys + f->first, vals + f->first, (const u32*)(MEM + f->slots + 5 * (mask + 8)) + f->first, n - f->first);
    return;
  }
  for (u32 i = f->first; i < n; i++) {
    const jsbits key = ((const jsbits*)(MEM + f->key))[i];
    if (key == ~0ull) continue;
    const u32 hash = ((const u32*)(MEM + f->slots + 5 * (mask + 8)))[i];
    const jsbits value = t->vals != 0 ? ((const jsbits*)(MEM + f->val))[i] : JV_UNDEFINED_BITS;
    porf_table_set(table, empty ? -1 : porf_table_find_hashed(table, key, hash), key, hash, value);
  }
}
// room for a list, but many of its elements can be equal
#define PORF_TABLE_FEW(n) ((u32)(n) < 48u ? (u32)(n) : 48u)
// with room for what it will be made from
${st}u32 porf_table_new_from(u32 type, jsbits from) {
  const u32 at = (u32)from, of = (u32)(from >> 43 ^ JV_PATTERN >> 43);
  if (of == ${TYPES.array}) return porf_table_new_for(type, PORF_TABLE_FEW(PORF_ARR_LEN(at)));
  return porf_table_new_for(type, of == ${TYPES.set} || of == ${TYPES.map} ? (u32)PORF_ARR_LEN(PORF_TABLE(at)->keys) - PORF_TABLE(at)->gone : 0);
}
${st}u32 porf_table_copied(u32 type, u32 from) {
  const u32 table = porf_table_new_for(type, (u32)PORF_ARR_LEN(PORF_TABLE(from)->keys) - PORF_TABLE(from)->gone);
  porf_table_copy(table, from);
  return table;
}
// adds the elements of an array, for maps its pairs, up to one that has to be looked at: gives which
${st}PORF_NOINLINE u32 porf_table_fill(u32 table, u32 a, u32 i) {
  const int pairs = PORF_TABLE(table)->vals != 0;
  const u32 len = (u32)PORF_ARR_LEN(a), cap = (u32)PORF_ARR_CAP(a), n = len < cap ? len : cap;
  const jsbits* const from = (const jsbits*)(MEM + PORF_ARR_ENT(a));
  for (; i < n && from[i] != 0; i++) {
    u32 of = a, at = i;
    jsbits key = from[i], value = JV_UNDEFINED_BITS;
    if (pairs) {
      of = (u32)key; at = 0;
      if (!PORF_IS(key, ${TYPES.array}) || PORF_ARR_LEN(of) < 2 || PORF_ARR_CAP(of) < 2) break;
      const jsbits* const pair = (const jsbits*)(MEM + PORF_ARR_ENT(of));
      key = pair[0]; value = pair[1];
      if (key == 0 || value == 0) break;
      if ((value & PORF_ROPE_BITS) == PORF_ROPE_BITS) value = porf_arr_pack(porf_arr_get(of, 1));
    }
    if (PORF_KEY_TEXT(key)) { porf_table_set_string(table, key, value); continue; }
    if (PORF_KEY_NUM(key) || (key & 1ull << 42) == 0) {
      const u32 hash = PORF_KEY_NUM(key) ? porf_hash_num(porf_bits_to_f64(key)) : porf_hash_word((u32)key);
      if (porf_table_seek(table, porf_key_any(key), hash, ~0u, 1, value) != -2) continue;
    } else if ((key & PORF_ROPE_BITS) == PORF_ROPE_BITS) key = porf_pack(porf_arr_get(of, at));
    porf_table_set_any(table, key, value);
  }
  return i;
}
// where set of Map.prototype and add of Set.prototype were found, and at which epoch
static u32 porf_adders[2][2];
// whether it still is f, -1 when that isn't known at this epoch
${sti}i32 porf_adds(i32 set, u32 epoch, i32 f) {
  const u32* const e = porf_adders[set];
  return e[1] != epoch ? -1 : *(const jsbits*)(MEM + e[0]) == porf_pack(porf_box_ptr((u32)f, ${TYPES.function}));
}
${joins ? `// how one can be looked into: 2 directly, 1 after its own has, keys and size were read, 0 not at all, -1 not known at this epoch
${sti}i32 porf_set_how(i32 map, u32 epoch, i32 own) {
  const u32* const e = porf_methods[map];
  return e[0] != epoch ? -1 : !porf_method_is(e + 5) ? 0 : own == 0 && porf_method_is(e + 1) && porf_method_is(e + 3) ? 2 : 1;
}
${sti}u32 porf_table_live(u32 table) { return (u32)PORF_ARR_LEN(PORF_TABLE(table)->keys) - PORF_TABLE(table)->gone; }
// whether a table has the key. nearly always known without a branch that depends on it, for strings when they are the same object
${sti}PORF_ALWAYS_INLINE u32 porf_table_has(u32 table, const jsbits* keys, const u8* slots, u32 mask, jsbits key, u32 hash) {
  const u32 at = hash & mask;
  const u64 w = porf_load8(slots + at), x = w ^ (u64)(hash >> 24) * 0x0101010101010101ull, m = (0x8080808080808080ull - x) & ~x & 0x8080808080808080ull;
  const u32 some = m != 0, i = ((const u32*)(slots + mask + 8))[at + ((some ? (u32)__builtin_ctzll(m) : 64u) >> 3)] & (0u - some);
  const jsbits had = keys[i];
  const u32 found = (u32)(had == key);
  if (__builtin_expect(found | (u32)((m | w >> 63) == 0), 1)) return found;
  if (some && PORF_KEY_TEXT(key) && (had ^ key) >> 32 == 0) {
    const u8 *const p = MEM + (u32)had, *const q = MEM + (u32)key;
    const u32 n = porf_text_bytes(key);
    if (n > 12 ? porf_long_eq(p, q, n) : porf_short_eq(p, q, n)) return 1;
  }
  return porf_table_find_hashed(table, key, hash) >= 0;
}
// the keys of a table that another one has, or that it lacks, with their hashes
${st}PORF_NOINLINE u32 porf_table_pick(u32 from, u32 other, u32 lacks, jsbits* to, u32* picked) {
  const porf_table *const f = PORF_TABLE(from), *const t = PORF_TABLE(other);
  const jsbits *const keys = (const jsbits*)(MEM + f->key), *const had = (const jsbits*)(MEM + t->key);
  const u32* const hashes = (const u32*)(MEM + f->slots + 5 * (f->mask + 8));
  const u8* const slots = MEM + t->slots;
  const u32 n = (u32)PORF_ARR_LEN(f->keys), mask = t->mask, gone = f->gone;
  u32 k = 0;
  for (u32 i = f->first; i < n; i++) {
    const jsbits key = keys[i];
    if (gone != 0 && key == ~0ull) continue;
    const u32 hash = hashes[i];
    to[k] = key;
    picked[k] = hash;
    k += porf_table_has(other, had, slots, mask, key, hash) ^ lacks;
  }
  return k;
}
// whether another table has every key of one, or none of them
${st}PORF_NOINLINE i32 porf_table_covers(u32 from, u32 other, u32 has) {
  const porf_table *const f = PORF_TABLE(from), *const t = PORF_TABLE(other);
  const jsbits *const keys = (const jsbits*)(MEM + f->key), *const had = (const jsbits*)(MEM + t->key);
  const u32* const hashes = (const u32*)(MEM + f->slots + 5 * (f->mask + 8));
  const u8* const slots = MEM + t->slots;
  const u32 n = (u32)PORF_ARR_LEN(f->keys), mask = t->mask;
  for (u32 i = f->first; i < n; i++) {
    const jsbits key = keys[i];
    if (key != ~0ull && porf_table_has(other, had, slots, mask, key, hashes[i]) != has) return 0;
  }
  return 1;
}
// deletes what another one has
${st}void porf_table_drop_all(u32 table, u32 other) {
  const porf_table* const t = PORF_TABLE(other);
  const u32 n = (u32)PORF_ARR_LEN(t->keys);
  for (u32 i = t->first; i < n; i++) {
    const jsbits key = ((const jsbits*)(MEM + t->key))[i];
    const i32 at = key == ~0ull ? -1 : porf_table_find_hashed(table, key, ((const u32*)(MEM + t->slots + 5 * (t->mask + 8)))[i]);
    if (at >= 0) porf_table_drop(table, (u32)at);
  }
}
// room for n keys of the sets a and b with their hashes. the collector doesn't look there when they are many, so the sets have to stay
#define PORF_PICKED(n) volatile u32 keep_a = a, keep_b = b; const u32 most = n; jsbits few[96], *const keys = most <= 64 ? few : malloc((size_t)most * 12); u32* const hashes = (u32*)(keys + most)
#define PORF_PICKED_END do { (void)keep_a; (void)keep_b; if (keys != few) free(keys); } while (0)
#define PORF_TABLE_ALL(table) ((u32)PORF_ARR_LEN(PORF_TABLE(table)->keys))
${st}PORF_NOINLINE u32 porf_set_of(const jsbits* keys, const u32* hashes, u32 n) {
  const u32 out = porf_table_new_for(${TYPES.set}, n);
  if (n > 48) porf_table_join(out, keys, NULL, hashes, n);
  else {
    (void)porf_table_lay(PORF_TABLE(out), 0, 0, keys, hashes, n);
    PORF_ARR_LEN(PORF_TABLE(out)->keys) = (i32)n;
  }
  return out;
}
// the methods of sets that give another one, in the order the language wants
${st}PORF_NOINLINE u32 porf_set_union(u32 a, u32 b) {
  PORF_PICKED(PORF_TABLE_ALL(b));
  const porf_table* const t = PORF_TABLE(a);
  const u32 more = porf_table_pick(b, a, 1, keys, hashes), had = porf_table_live(a), n = had + more, out = porf_table_new_for(${TYPES.set}, n);
  if (n > 48 || t->gone != 0) {
    porf_table_copy(out, a);
    porf_table_join(out, keys, NULL, hashes, more);
  } else {
    const u64 used = porf_table_lay(PORF_TABLE(out), 0, 0, (const jsbits*)(MEM + t->key), (const u32*)(MEM + t->slots + 5 * (t->mask + 8)), had);
    (void)porf_table_lay(PORF_TABLE(out), had, used, keys, hashes, more);
    PORF_ARR_LEN(PORF_TABLE(out)->keys) = (i32)n;
  }
  PORF_PICKED_END;
  return out;
}
${st}PORF_NOINLINE u32 porf_set_intersection(u32 a, u32 b) {
  if (porf_table_live(a) > porf_table_live(b)) { const u32 x = a; a = b; b = x; }
  PORF_PICKED(PORF_TABLE_ALL(a));
  const u32 out = porf_set_of(keys, hashes, porf_table_pick(a, b, 0, keys, hashes));
  PORF_PICKED_END;
  return out;
}
// a much smaller one is taken out of a copy
#define PORF_TABLE_LITTLE(a, b) (porf_table_live(b) < porf_table_live(a) >> 3)
${st}PORF_NOINLINE u32 porf_set_difference(u32 a, u32 b) {
  if (PORF_TABLE_LITTLE(a, b)) {
    const u32 out = porf_table_copied(${TYPES.set}, a);
    porf_table_drop_all(out, b);
    return out;
  }
  PORF_PICKED(PORF_TABLE_ALL(a));
  const u32 out = porf_set_of(keys, hashes, porf_table_pick(a, b, 1, keys, hashes));
  PORF_PICKED_END;
  return out;
}
${st}PORF_NOINLINE u32 porf_set_symmetric(u32 a, u32 b) {
  const int little = PORF_TABLE_LITTLE(a, b);
  PORF_PICKED((little ? 0 : PORF_TABLE_ALL(a)) + PORF_TABLE_ALL(b));
  u32 n = little ? 0 : porf_table_pick(a, b, 1, keys, hashes), out;
  n += porf_table_pick(b, a, 1, keys + n, hashes + n);
  if (!little) out = porf_set_of(keys, hashes, n);
  else {
    out = porf_table_new_for(${TYPES.set}, porf_table_live(a) + n);
    porf_table_copy(out, a);
    porf_table_drop_all(out, b);
    porf_table_join(out, keys, NULL, hashes, n);
  }
  PORF_PICKED_END;
  return out;
}
${sti}i32 porf_set_subset(u32 a, u32 b) { return porf_table_live(a) <= porf_table_live(b) && porf_table_covers(a, b, 1); }
${sti}i32 porf_set_disjoint(u32 a, u32 b) { return porf_table_live(a) <= porf_table_live(b) ? porf_table_covers(a, b, 0) : porf_table_covers(b, a, 0); }
` : ''}
` : ''}${getIc || setIc ? `// what a site keeps of own data at shape & 15: shape >> 2 inverted, so an empty word fits no object, then which value it is.
// The place fixes the two lowest bits of shape >> 2: nothing has the key when PORF_IC_ABSENT is the other way round, and the
// prototype has it there when PORF_IC_PROTO is
${sti}u32 porf_ic_word(u32 shape, u32 i) {
  return (shape >> 2u ^ 16383u) << 18u | i;
}
${sti}u32 porf_ic_index(u32 word) {
  return word & 0x3ffffu;
}
#define PORF_IC_ABSENT 0x40000u
#define PORF_IC_PROTO 0x80000u
// what the word of an object and that of the site for it have to do with each other, for these, in their order
#define PORF_IC_OWNS(known) ((known) < PORF_IC_ABSENT)
#define PORF_IC_LACKS(known) ((known) < PORF_IC_PROTO)
#define PORF_IC_INHERITS(known) ((known) < (PORF_IC_PROTO | PORF_IC_ABSENT))
${sti}u32 porf_ic_known(u32 w, u32 at) {
  u32 known = ~(w ^ at);
  PORF_AS_IS(known);
  return known;
}
${sti}u32 porf_ic_ask(u32 o, u32 slot, u32* at) {
  const u32 w = *(const u32*)(porf_at(o) + 4);
  *at = ((const u32*)(MEM + slot))[w >> 16u & 15u];
  return porf_ic_known(w, *at);
}
${sti}i32 porf_ic_has(u32 o, u32 slot, u32* at) { return PORF_IC_OWNS(porf_ic_ask(o, slot, at)); }
${sti}jsval porf_ic_own(u32 o, u32 at) {
  return (jsval){ ((const jsbits*)(MEM + *(const u32*)(porf_at(o) + 12)))[at & 0x3ffffu] };
}
// what reads of the same object share that nothing comes between which could change it. no site knows a shape like PORF_IC_UNSEEN
typedef struct { u32 word; const u8* sites; const jsbits* values; } porf_ic_seen;
#define PORF_IC_UNSEEN 0xfff00000u
${sti}porf_ic_seen porf_ic_see(u32 o, u32 slot) {
  const u8* const m = porf_at(o);
  const u32 w = *(const u32*)(m + 4);
  return (porf_ic_seen){ w, MEM + slot + (w >> 16u & 15u) * 4u, (const jsbits*)(MEM + *(const u32*)(m + 12)) };
}
// what found its first place taken is at shape >> 4 & 3: the shape inverted, then the index of own data,
// or of data the prototype has with PORF_IC_MORE_PROTO, or PORF_IC_MORE_ABSENT
#define PORF_IC_MORE_ABSENT 0x4000u
#define PORF_IC_MORE_PROTO 0x8000u
${sti}u32 porf_ic_more(const u32* s, u32 shape) { return s[PORF_IC_REST / 4u + 12u + (shape >> 4u & 3u)] ^ shape << 16u ^ 0xffff0000u; }
${sti}i32 porf_ic_room(const u32* s, u32 shape) { return s[shape & 15u] == 0 || s[PORF_IC_REST / 4u + 12u + (shape >> 4u & 3u)] == 0; }
${sti}jsval porf_ic_at(const u8* o, u32 i) {
  return (jsval){ ((const jsbits*)(MEM + *(const u32*)(o + 12)))[i] };
}
// own data always has its first place, and what was there goes to its second when that is free
${sti}PORF_ALWAYS_INLINE void porf_ic_put(u32 slot, u32 shape, u32 word) {
  u32* const s = (u32*)(MEM + slot);
  const u32 old = s[shape & 15u], was = (old >> 20u ^ 4095u) << 4u | (shape & 15u);
  u32* const second = s + PORF_IC_REST / 4u + 12u + (was >> 4u & 3u);
  if (old != 0 && *second == 0) *second = (was ^ 65535u) << 16u | ((old >> 18u ^ shape >> 2u ^ 3u) & 3u) << 14u | (porf_ic_index(old) & 0x3fffu);
  s[shape & 15u] = word;
}
` : ''}${getIc || setIc ? `#define PORF_IC_KEY(k) porf_box((f64)((u32)(k) & ~1u), (k) & 1 ? ${TYPES.symbol} : ${TYPES.bytestring})
` : ''}${setIc ? `PORF_CC jsval ${setIc}(jsval, i32, jsval, i32, i32);
// writes own data the site knows. may: whether v can refer to something
${sti}void porf_ic_write(u32 o, u32 at, jsval v, i32 may) {
  ((jsbits*)(MEM + *(const u32*)(porf_at(o) + 12)))[at & 0x3ffffu] = porf_pack(v);
  if (may && porf_jv_refers(v)) porf_gc_card_inline(o);
}
${sti}void porf_ic_write_far(jsval o, i32 key, jsval v, i32 slot, i32 strict) { (void)${setIc}(o, key, v, slot, strict); }
// the same for who keeps its registers, see rare.js
${st}PORF_RARE void rare_porf_ic_write_far(jsval o, i32 key, jsval v, i32 slot, i32 strict) { porf_ic_write_far(o, key, v, slot, strict); }
// n new properties at once: where the values go, 0 when the site doesn't know what the object becomes with them
${sti}u32 porf_ic_extend(jsval o, u32 slot, u32 n) {
  if (!porf_jv_is(o, ${TYPES.object})) return 0;
  u8* const m = MEM + porf_jv_ptr(o);
  const u32 count = *(const u16*)m;
  u32 at;
  const u32 known = porf_ic_ask(porf_jv_ptr(o), slot, &at);
  if (PORF_IC_OWNS(known) || !PORF_IC_LACKS(known) || m[4] != 0 || count + n > *(const u16*)(m + 2)) return 0;
  *(u16*)m = (u16)(count + n);
  *(u16*)(m + 6) = (u16)at;
  return *(const u32*)(m + 12) + count * 8u;
}
// where the values of n properties go that it gets, or has one after the other, 0 when the site doesn't know
${sti}u32 porf_ic_place(jsval o, u32 slot, u32 n) {
  if (!porf_jv_is(o, ${TYPES.object})) return 0;
  u8* const m = MEM + porf_jv_ptr(o);
  const u32 count = *(const u16*)m;
  u32 at;
  const u32 known = porf_ic_ask(porf_jv_ptr(o), slot, &at);
  if (PORF_IC_OWNS(known)) return *(const u32*)(m + 12) + porf_ic_index(at) * 8u;
  if (!PORF_IC_LACKS(known) || m[4] != 0 || count + n > *(const u16*)(m + 2)) return 0;
  *(u16*)m = (u16)(count + n);
  *(u16*)(m + 6) = (u16)at;
  return *(const u32*)(m + 12) + count * 8u;
}
// where the values of properties go that it got one after the other, 0 when the site doesn't know
${sti}u32 porf_ic_over(jsval o, u32 slot) {
  u32 at;
  return porf_jv_is(o, ${TYPES.object}) && porf_ic_has(porf_jv_ptr(o), slot, &at) ? *(const u32*)(MEM + porf_jv_ptr(o) + 12u) + porf_ic_index(at) * 8u : 0;
}
${hiddenCheck && hiddenStore ? `PORF_CC i32 ${hiddenCheck}(jsval, jsval);
PORF_CC jsval ${hiddenStore}(jsval, jsval, jsval);
// only who has a private name gets into its sites, so there is nothing else to ask when they know where
${st}PORF_NOINLINE PORF_CC void porf_ic_private_put(jsval o, i32 key, jsval v, i32 slot) {
  u32 at;
  if (porf_jv_is(o, ${TYPES.object}) && porf_ic_has(porf_jv_ptr(o), (u32)slot, &at)) { porf_ic_write(porf_jv_ptr(o), at, v, 1); return; }
  (void)${hiddenCheck}(o, PORF_IC_KEY(key));
  if (porf_jv_is(o, ${TYPES.object})) (void)${setIc}(o, key, v, slot, 1); else (void)${hiddenStore}(o, PORF_IC_KEY(key), v);
}
${st}PORF_RARE void rare_porf_ic_private_put(jsval o, i32 key, jsval v, i32 slot) { porf_ic_private_put(o, key, v, slot); }
` : ''}// one by one, and when each was new or all of them stand together the site knows it from now on. at: their keys and sites,
// how: strict, and from the second bit on whether that key is a private name
${st}PORF_SELDOM void porf_ic_run(jsval o, u32 slot, u32 n, u32 how, const u32* at, const jsbits* v) {
  const u8* const m = MEM + porf_jv_ptr(o);
  const u32 before = porf_jv_is(o, ${TYPES.object}) ? *(const u16*)(m + 6) : 0, proto = before != 0 ? *(const u32*)(m + 8) : 0;
  for (u32 i = 0; i < n; i++) ${hiddenCheck && hiddenStore ? 'if (how >> (i + 1u) & 1u) porf_ic_private_put(o, (i32)at[i * 2u], (jsval){ v[i] }, (i32)at[i * 2u + 1u]); else ' : ''}(void)${setIc}(o, (i32)at[i * 2u], (jsval){ v[i] }, (i32)at[i * 2u + 1u], (i32)(how & 1u));
  u32 shape = before;
  const u32 first = ((const u32*)(MEM + at[1]))[before & 15u];
  if (shape != 0 && PORF_IC_OWNS(porf_ic_known(shape << 16u, first))) {
    for (u32 i = 1; i < n; i++) if (((const u32*)(MEM + at[i * 2u + 1u]))[before & 15u] != first + i) return;
    ((u32*)(MEM + slot))[before & 15u] = first;
    return;
  }
  for (u32 i = 0; i < n && shape != 0; i++) {
    const u32 word = ((const u32*)(MEM + at[i * 2u + 1u]))[shape & 15u];
    const u32 known = porf_ic_known(shape << 16u, word);
    shape = !PORF_IC_OWNS(known) && PORF_IC_LACKS(known) ? word & 0xffffu : 0;
  }
  if (shape == 0) return;
  ((u32*)(MEM + slot))[before & 15u] = porf_ic_word(before, shape) ^ PORF_IC_ABSENT;
  porf_ic_link(slot, proto);
}
${define ? `PORF_CC jsval ${define}(jsval, jsval, jsval);
PORF_CC i32 ${keyIndex}(jsval, jsval);
${hiddenDefine ? `PORF_CC jsval ${hiddenDefine}(jsval, jsval, jsval);
` : ''}// the same for what is defined, like the fields of a class, where nothing but the object itself matters. hidden: which keys are private names,
// sites: each key's own one, for when only some of them are new
${st}PORF_SELDOM void porf_ic_init(jsval o, u32 slot, u32 n, u32 hidden, const u32* keys, const jsbits* v, const u32* sites) {
  const u8* const m = MEM + porf_jv_ptr(o);
  const u32 before = porf_jv_is(o, ${TYPES.object}) && m[4] == 0 ? *(const u16*)(m + 6) : 0, count = before != 0 ? *(const u16*)m : 0;
  u32 i = 0;
  if (sites != NULL) {
    for (; i < n; i++) {
      const u32 at = porf_ic_place(o, sites[i], 1);
      if (at == 0) break;
      *(jsbits*)(MEM + at) = v[i];
      porf_gc_card_inline(porf_jv_ptr(o));
    }
    if (i == n) return;
  }
  for (; i < n; i++) {
    if (sites != NULL) porf_ic_init(o, sites[i], 1, hidden >> i & 1u, keys + i, v + i, NULL);
    else (void)${hiddenDefine ? `(hidden >> i & 1u ? ${hiddenDefine} : ${define})` : define}(o, PORF_IC_KEY(keys[i]), (jsval){ v[i] });
  }
  const u32 after = before != 0 ? *(const u16*)(m + 6) : 0;
  if (after == 0) return;
  u32* const word = (u32*)(MEM + slot) + (before & 15u);
  if (*(const u16*)m == count + n) *word = porf_ic_word(before, after) ^ PORF_IC_ABSENT;
  if (after != before) return;
  // the index + 1 of each, and that it is data like what is written here
  const u32 first = (u32)${keyIndex}(o, PORF_IC_KEY(keys[0]));
  for (i = 0; i < n; i++) if (((u32)${keyIndex}(o, PORF_IC_KEY(keys[i])) & 0x1fffffu) != (0xe0000u | ((first & 0xffffu) + i))) return;
  *word = porf_ic_word(before, (first & 0xffffu) - 1u);
}
` : ''}` : ''}${getIc ? `PORF_CC jsval ${getIc}(jsval, i32, i32);
PORF_CC jsval ${getIcOther}(jsval, i32, i32);
${proxyGet ? `PORF_CC jsval ${proxyGet}(jsval, jsval, jsval);
` : ''}// what the site or the table for all sites knows of an object: own data, that nothing has it, or what the prototype has
${sti}PORF_ALWAYS_INLINE i32 porf_ic_knows(u32 o, i32 key, i32 slot, jsval* v) {
  const u8* const p = porf_at(o);
  const u32 w = *(const u32*)(p + 4), shape = w >> 16u, more = porf_ic_more((const u32*)(MEM + (u32)slot), shape);
  if (more < PORF_IC_MORE_ABSENT) { *v = porf_ic_at(p, more); return 1; }
  if (more < PORF_IC_MORE_PROTO) { *v = JV_UNDEFINED; return 1; }
  if (more < 0xc000u) { *v = porf_ic_at(MEM + *(const u32*)(p + 8), more & 0x3fffu); return 1; }
  const u32 at = ((const u32*)(MEM + (u32)slot))[shape & 15u], known = porf_ic_known(w, at);
  // the first two when it was seen before something ran
  if (PORF_IC_INHERITS(known)) {
    *v = PORF_IC_OWNS(known) ? porf_ic_own(o, at) : PORF_IC_LACKS(known) ? JV_UNDEFINED : porf_ic_own(*(const u32*)(p + 8), at);
    return 1;
  }
  // own data, but the site sees more shapes than it has words for. placed as icMegaAt does
  if (shape != 0 && porf_ic_mega != 0) {
    const u32* const e = (const u32*)(MEM + porf_ic_mega + ((((u32)key >> 2u) * 0x9e3779b1u ^ shape * 0x85ebca6bu) >> 20u) * 20u);
    if (e[0] == shape && e[4] == ((u32)key & ~1u) && e[3] == (u32)-3) {
      porf_ic_put((u32)slot, shape, e[1]);
      *v = porf_ic_own(o, e[1]);
      return 1;
    }
  }
  return 0;
}
// and of what is no object: own data of functions and arrays, or that nothing of its type has it
${sti}PORF_ALWAYS_INLINE i32 porf_ic_knows_type(jsval o, i32 slot, jsval* v) {
  const u32 type = (u32)porf_jv_type(o);
  const u32 own = type == ${TYPES.function} ? *(const u32*)(MEM + porf_jv_ptr(o) + 8u) : type == ${TYPES.array} ? *(const u32*)(MEM + porf_jv_ptr(o) + 12u) : 0;
  u32 at;
  if (own != 0 ? !porf_ic_has(own, (u32)slot, &at) : !((u64)*(const u32*)(MEM + (u32)slot + PORF_IC_REST + 40u) >> (type & 63u) & 1u)) return 0;
  *v = own != 0 ? porf_ic_own(own, at) : JV_UNDEFINED;
  return 1;
}
// where code repeats the site is asked in place, and these are for the rest. o: also as a list holds it
${st}PORF_NOINLINE PORF_CC jsval porf_ic_miss(jsval o, i32 key, i32 slot) {
  jsval v;
  if (!porf_jv_is(o, ${TYPES.object})) {
    ${proxyGet ? `if (porf_jv_is(o, ${TYPES.proxy})) return ${proxyGet}(o, PORF_IC_KEY(key), o);
    ` : ''}if (porf_ic_knows_type(o, slot, &v)) return v;
    PORF_TAIL(porf_ic_miss, ${getIcOther}(porf_unpack(o.b), key, slot));
  }
  if (porf_ic_knows(porf_jv_ptr(o), key, slot, &v)) return v;
  PORF_TAIL(porf_ic_miss, ${getIc}(o, key, slot));
}
${st}PORF_NOINLINE PORF_CC jsval porf_ic_get(jsval o, i32 key, i32 slot) {
  if (__builtin_expect(porf_jv_is(o, ${TYPES.object}), 1)) {
    u32 at;
    const u32 known = porf_ic_ask(porf_jv_ptr(o), (u32)slot, &at);
    if (__builtin_expect(PORF_IC_OWNS(known), 1)) return porf_ic_own(porf_jv_ptr(o), at);
    if (PORF_IC_LACKS(known)) return JV_UNDEFINED;
    if (PORF_IC_INHERITS(known)) return porf_ic_own(*(const u32*)(porf_at(porf_jv_ptr(o)) + 8), at);
  }
  PORF_TAIL(porf_ic_get, porf_ic_miss(o, key, slot));
}
// the same for who keeps its registers, see rare.js
${st}PORF_RARE jsval porf_ic_rest(jsval o, i32 key, i32 slot) { return porf_ic_miss(o, key, slot); }
${st}PORF_LEAF jsval rare_porf_ic_miss(jsval o, i32 key, i32 slot) {
  jsval v;
  return (porf_jv_is(o, ${TYPES.object}) ? porf_ic_knows(porf_jv_ptr(o), key, slot, &v) : porf_ic_knows_type(o, slot, &v)) ? v : porf_ic_rest(o, key, slot);
}
${st}PORF_LEAF jsval rare_porf_ic_get(jsval o, i32 key, i32 slot) {
  jsval v;
  if (porf_jv_is(o, ${TYPES.object})) {
    u32 at;
    const u32 known = porf_ic_ask(porf_jv_ptr(o), (u32)slot, &at);
    if (__builtin_expect(PORF_IC_OWNS(known), 1)) return porf_ic_own(porf_jv_ptr(o), at);
    if (PORF_IC_LACKS(known)) return JV_UNDEFINED;
    if (PORF_IC_INHERITS(known)) return porf_ic_own(*(const u32*)(porf_at(porf_jv_ptr(o)) + 8), at);
    if (porf_ic_knows(porf_jv_ptr(o), key, slot, &v)) return v;
  } else if (porf_ic_knows_type(o, slot, &v)) return v;
  return porf_ic_rest(o, key, slot);
}
${hiddenCheck && hiddenLoad ? `PORF_CC i32 ${hiddenCheck}(jsval, jsval);
PORF_CC jsval ${hiddenLoad}(jsval, jsval);
// what a private name is, see porf_ic_private_put
${st}PORF_NOINLINE PORF_CC jsval porf_ic_private_miss(jsbits b, i32 key, i32 slot) {
  const jsval o = porf_unpack(b);
  (void)${hiddenCheck}(o, PORF_IC_KEY(key));
  const i32 type = porf_jv_type(o);
  return type == ${TYPES.object} ? ${getIc}(o, key, slot) : type == ${TYPES.function} || type == ${TYPES.array} ? ${getIcOther}(o, key, slot) : ${hiddenLoad}(o, PORF_IC_KEY(key));
}
${sti}i32 porf_ic_knows_private(jsbits b, i32 key, i32 slot, jsval* v) {
  u32 at;
  if (!PORF_IS(b, ${TYPES.object})) return porf_ic_knows_type((jsval){ b }, slot, v);
  if (!porf_ic_has((u32)b, (u32)slot, &at)) return porf_ic_knows((u32)b, key, slot, v);
  *v = porf_ic_own((u32)b, at);
  return 1;
}
${st}PORF_NOINLINE PORF_CC jsval porf_ic_private(jsbits b, i32 key, i32 slot) {
  jsval v;
  if (porf_ic_knows_private(b, key, slot, &v)) return v;
  PORF_TAIL(porf_ic_private, porf_ic_private_miss(b, key, slot));
}
${st}PORF_RARE jsval porf_ic_private_rest(jsbits b, i32 key, i32 slot) { return porf_ic_private_miss(b, key, slot); }
${st}PORF_LEAF jsval rare_porf_ic_private(jsbits b, i32 key, i32 slot) {
  jsval v;
  return porf_ic_knows_private(b, key, slot, &v) ? v : porf_ic_private_rest(b, key, slot);
}
` : ''}` : ''}
// o[k] by the key's address. null has shape 0 and no entries
#define PORF_IS_OBJECT(b) PORF_IS(b, ${TYPES.object})
#define PORF_IS_BYTES(b) PORF_IS(b, ${TYPES.bytestring})
#define PORF_IS_ARRAY(b) PORF_IS(b, ${TYPES.array})
// texts and symbols. any other key becomes one of them first
#define PORF_IS_NAME(b) (PORF_IS_BYTES(b) || PORF_IS(b, ${TYPES.symbol}) || PORF_IS(b, ${TYPES.string}))
// an index hashes to itself with the top bit, which no other hash has
${sti}u32 porf_index_hash(u32 i) { return i | 0x80000000u; }
// from one slot to the next while others have them. indexes next to each other take a whole row of slots
${sti}u32 porf_hash_step(u32 h) { return h * 2654435769u >> 16 | 1u; }
// -1 for anything else
${sti}i32 porf_index_of(f64 d) { const u32 i = porf_f64_to_u32(d); return (f64)i == d && i < 2147483647u ? (i32)i : -1; }
// only numbers and undefined are up to the bits of +0
${sti}i32 porf_bits_number(jsbits k) { return k <= JV_ZERO_BITS && k != JV_PATTERN; }
${sti}f64 porf_bits_num(jsbits k) { return k == JV_ZERO_BITS ? 0 : porf_bits_to_f64(k); }
${sti}i32 porf_bits_index(jsbits k) { return porf_bits_number(k) ? porf_index_of(porf_bits_num(k)) : -1; }
// the element of an array a key stands for, -1 for other keys
${sti}i32 porf_key_element(jsbits k) {
  if (PORF_IS_BYTES(k)) return porf_text_index((u32)k, 0);
  return porf_bits_index(k);
}
${sti}i32 porf_key_is_length(jsbits k) { return PORF_IS_BYTES(k) && *(const u32*)(MEM + (u32)k) == 6u && memcmp(MEM + (u32)k + 4u, "length", 6) == 0; }
#define PORF_KEY_DIGIT(p) (MEM[(p) + 4u] - 48u < 10u)
// see __Porffor_object_hash. wide: 2 bytes a character
${st}PORF_NOINLINE u32 porf_key_hash(u32 p, i32 wide) {
  const i32 i = PORF_KEY_DIGIT(p) ? porf_text_index(p, wide) : -1;
  return i >= 0 ? porf_index_hash((u32)i) : (wide ? porf_hash_wide(p) : porf_hash_bytes(MEM + p, *(const u32*)(MEM + p))) & 0x7fffffffu;
}
// texts of up to 12 bytes are two words: the length with the first four, and the last eight
#define PORF_IS_SHORT(k) (PORF_IS_BYTES(k) && *(const u32*)(MEM + (u32)(k)) <= 12u)
typedef struct { u64 a, b; } porf_words;
${sti}porf_words porf_words_of(const u8* p, u32 n) { return (porf_words){ porf_load8(p) << PORF_TEXT_SHIFT(n), porf_load8(p + PORF_TEXT_LAST(n)) << PORF_TEXT_SHIFT(n) }; }
${sti}i32 porf_words_same(porf_words x, porf_words y) { return ((x.a ^ y.a) | (x.b ^ y.b)) == 0u; }
${sti}u64 porf_words_mix(porf_words x) { return x.a ^ (x.b << 28 | x.b >> 36); }
// the index it is, else -1: when there are only digits, neighbours are put together until there is one number
${st}PORF_NOINLINE i32 porf_digits_index(u32 p, porf_words x) {
  if (PORF_NUM_TEXT(p)) return (i32)PORF_NUM_OF_TEXT(p);
  const u32 n = *(const u32*)(MEM + p), first = MEM[p + 4u] - 48u;
  if (n - 1u > 9u || (first == 0u && n > 1u)) return -1;
  u64 d = (x.b ^ 0x3030303030303030ull) & ~0ull << (n < 8u ? 64u - n * 8u : 0u);
  const u64 start = n > 8u ? x.a >> 32 ^ 0x30303030u : 0u;
  if ((((d + 0x0606060606060606ull) | d | (start + 0x06060606u) | start) & 0xf0f0f0f0f0f0f0f0ull) != 0u) return -1;
  d = d * 10u + (d >> 8);
  d = ((d & 0xff000000ffull) * 0xf424000000064ull + (d >> 16 & 0xff000000ffull) * 0x271000000001ull) >> 32;
  if (n > 8u) d = (u32)d + (n == 9u ? first : first * 10u + MEM[p + 5u] - 48u) * 100000000ull;
  return d < 2147483647u ? (i32)d : -1;
}
${sti}PORF_ALWAYS_INLINE i32 porf_short_index(u32 p, porf_words x) { return PORF_KEY_DIGIT(p) ? porf_digits_index(p, x) : -1; }
// see porf_key_hash
${sti}u32 porf_words_hash(porf_words x) { return porf_hash_mix(porf_words_mix(x)) & 0x7fffffffu; }
${sti}u32 porf_short_hash(u32 p, porf_words x) {
  const i32 i = porf_short_index(p, x);
  return i >= 0 ? porf_index_hash((u32)i) : porf_words_hash(x);
}
// other keys: their address where the length isn't as large. a text can still grow in the library
${sti}porf_words porf_address_words(jsbits k) { return (porf_words){ k << 32 | PORF_KEY_ADDRESS, (u64)*(const u32*)(MEM + (u32)k) << 8 | (k >> 43 & 255u) }; }
${sti}porf_words porf_key_words(jsbits k) { return PORF_IS_SHORT(k) ? porf_words_of(MEM + (u32)k, *(const u32*)(MEM + (u32)k)) : porf_address_words(k); }
// '12' is the same key as 12, which needs no search for what it is
${st}PORF_NOINLINE jsbits porf_key_number(jsbits k) {
  const i32 i = PORF_IS_SHORT(k) ? porf_short_index((u32)k, porf_key_words(k)) : -1;
  return i < 0 ? k : porf_pack(porf_box_num((f64)i));
}
${sti}PORF_ALWAYS_INLINE jsbits porf_text_once(jsbits k) { return PORF_KEY_DIGIT((u32)k) ? porf_key_number(k) : k; }
${sti}PORF_ALWAYS_INLINE jsbits porf_key_once(jsbits k) { return PORF_IS_BYTES(k) ? porf_text_once(k) : k; }
// with the shape in what both leave free. the second slot is for the one of two that came first
${sti}porf_words porf_shape_words(porf_words x, u32 shape) { return (porf_words){ x.a ^ (u64)shape << 16, x.b }; }
${sti}porf_key_slot* porf_slot_at(porf_words x) { return &porf_key_slots[porf_words_mix(x) * PORF_HASH >> 54 << 1]; }
${sti}porf_key_slot* porf_slot_known(porf_words key, u32 shape) {
  const porf_words x = porf_shape_words(key, shape);
  porf_key_slot* const s = porf_slot_at(x);
  return porf_words_same((porf_words){ s->a, s->b }, x) ? s : porf_words_same((porf_words){ s[1].a, s[1].b }, x) ? s + 1 : NULL;
}
${sti}porf_key_slot* porf_key_known(jsbits k, u32 shape) { return porf_slot_known(porf_key_words(k), shape); }
${st}porf_key_slot* porf_key_learn(jsbits k, u32 shape, u32 found) {
  const porf_words x = porf_shape_words(porf_key_words(k), shape);
  porf_key_slot* const s = porf_slot_at(x);
  // index + 1 of its value, whether it is writable
  const u32 at = (found & 0x1ffffu) - 1u >= 32767u ? 0u : (found & 0x80000u) >> 4u | (found & 65535u);
  s[1] = s[0];
  s[0] = (porf_key_slot){ x.a, x.b, found, at, 0u, 0u, 0u };
  if (!PORF_IS_SHORT(k)) porf_keys_young = 1;
  return s;
}
${sti}jsbits porf_spot_who(jsbits k, u32 shape) { return k ^ (jsbits)shape << 32; }
${sti}u32 porf_spot_at(jsbits k, u32 shape) { return ((u32)k >> 2 ^ shape << 4) & 1023u; }
// the place next to it is for the one of two that came first
${sti}const porf_key_spot* porf_spot_known(jsbits k, u32 shape) {
  const jsbits who = porf_spot_who(k, shape);
  const u32 i = porf_spot_at(k, shape);
  const porf_key_spot* s = &porf_key_spots[i];
  if (__builtin_expect(s->who == who, 1)) return s;
  s = &porf_key_spots[i ^ 1u];
  return s->who == who ? s : NULL;
}
// texts that are only asked for once don't get one
${sti}void porf_spot_learn(jsbits k, u32 shape, porf_key_slot* s) {
  const u32 own = s->at & 32767u;
  if (s->last != (u16)((u32)k >> 2)) { s->last = (u16)((u32)k >> 2); return; }
  if (!PORF_IS_BYTES(k) || (own == 0u && s->found != PORF_KEY_NONE)) return;
  porf_key_spot* const to = porf_key_spots, spot = { porf_spot_who(k, shape), own - 1u, own == 0u ? s->next : s->at & 32768u ? shape : 0u };
  const u32 i = porf_spot_at(k, shape);
  if (to[i].who != spot.who) to[i ^ 1u] = to[i];
  to[i] = spot;
  if ((u32)k >= porf_heap_base) porf_keys_young = 1;
}
// for a key the shape itself doesn't have
${st}porf_key_slot* porf_key_absent(jsbits k, u32 shape, u32 epoch) {
  porf_key_slot* s = porf_key_known(k, shape);
  if (s == NULL) s = porf_key_learn(k, shape, 0u);
  if (s->epoch != epoch && s->found != PORF_KEY_NONE) s->found = s->next = 0u;
  s->epoch = epoch;
  return s;
}
// of a text or an index, -1 for other keys
${sti}i64 porf_hash_of(jsbits k) {
  if (PORF_IS_BYTES(k)) return (i64)porf_key_hash((u32)k, 0);
  const i32 i = porf_bits_index(k);
  return i < 0 ? -1 : (i64)porf_index_hash((u32)i);
}
${sti}i32 porf_text_is(u32 a, u32 b) {
  const u32 n = *(const u32*)(MEM + b);
  return n <= 12u ? porf_short_eq(MEM + a, MEM + b, n) : *(const u32*)(MEM + a) == n && memcmp(MEM + a + 4, MEM + b + 4, n) == 0;
}
// what an entry holds unless it's an accessor: a word as porf_pack makes it
${sti}jsval porf_entry_value(const u8* e) { return (jsval){ porf_load_un_u64(e + 8) }; }
// from the word with its flags: no accessor, and no text that still grows. and that it can be written
#define PORF_ENTRY_PLAIN(w) (((w) & 0xff01u) == 0u)
#define PORF_ENTRY_THERE(w) (((w) & 0xff11u) == 0u) // and not deleted
#define PORF_ENTRY_OWN(w) (((w) & 0xff09u) == 8u)
// has an entry with this hash this key: an index is its hash. k is odd for symbols, which are equal by address
${sti}i32 porf_entry_is(const u8* e, u32 k, u32 h) {
  const u32 own = *(const u32*)(e + 4);
  if ((i32)h < 0) return 1;
  if (k & 1u) return own == k - 1u && e[18] == ${TYPES.symbol};
  if (e[18] == ${TYPES.bytestring}) return own == k || porf_text_is(own, k);
  return e[18] == ${TYPES.string} && porf_str_eq(porf_box(own, ${TYPES.string}), porf_box(k, ${TYPES.bytestring}));
}
${sti}i32 porf_entry_dead(const u8* e) { return *(const u32*)(e + 4) == 0u && e[18] == ${TYPES.symbol}; }
${sti}void porf_entry_kill(u8* e) {
  memset(e, 0, 19);
  e[16] = 16;
  e[18] = ${TYPES.symbol};
}
// whether entry i is the one of index i and there are no other keys (see __Porffor_object_arrange). The first one always has
// its hash then: porf_index_guess counts from there
${sti}i32 porf_dict_arranged(const u8* p) { return (p[4] & 40u) == 32u; }
// makes entry i of such a dictionary one of its entries
${sti}void porf_dict_reach(u8* p, u32 i) {
  u8* const entries = MEM + *(const u32*)(p + 12);
  u32 n = *(const u32*)p;
  if (i < n) return;
  *(u32*)p = i + 1u;
  if (i == n) return;
  p[4] |= 128u;
  for (; n < i; n++) porf_entry_kill(entries + n * 20ull);
  if (porf_entry_dead(entries)) *(u32*)entries = 0x80000000u;
}
${sti}void porf_dict_remove(u8* p, u8* e) {
  porf_key_forget();
  porf_entry_kill(e);
  p[4] |= 128u;
  if (porf_dict_arranged(p) && e == MEM + *(const u32*)(p + 12)) *(u32*)e = 0x80000000u;
}
// slot s of the index of a dictionary, which starts after its capacity of entries
${sti}u32 porf_dict_slot(const u8* index, u32 capacity, u32 s) {
  return capacity > 32768u ? *(const u32*)(index + (s >> 2) * 20ull + (s & 3u) * 4u) : *(const u16*)(index + (s >> 3) * 20ull + (s & 7u) * 2u);
}
// where a dictionary has a key. n: index + 1, 0 when absent, -1 when the library has to look. at: where its index would have it
typedef struct { i32 n; u32 at; u64 hash; } porf_place;
// the same without a call, -2 when it takes one. quick is 1 for texts of up to 12 bytes and 2 for what sites have: any text, often at the same address
${sti}i32 porf_entry_quick(const u8* e, u32 k, i32 quick) {
  const u32 own = *(const u32*)(e + 4);
  if (quick == 2 && k & 1u) return own == k - 1u && e[18] == ${TYPES.symbol};
  if (e[18] != ${TYPES.bytestring}) return -2;
  if (quick == 2 && own == k) return 1;
  const u32 n = *(const u32*)(MEM + k);
  return quick == 2 && n > 12u ? porf_long_eq(MEM + own, MEM + k, n) : porf_short_eq(MEM + own, MEM + k, n);
}
${sti}PORF_ALWAYS_INLINE porf_place porf_dict_search(const u8* p, u32 k, u32 h, i32 quick) {
  const u8* const entries = MEM + *(const u32*)(p + 12);
  if (porf_dict_arranged(p)) {
    const u32 i = h & 0x7fffffffu;
    return (porf_place){ (i32)h < 0 && i < *(const u32*)p && !(entries[i * 20ull + 16u] & 16u) ? (i32)i + 1 : 0, 0u, h };
  }
  if (p[4] & 8u) {
    const u32 n = 1u << (entries[19] & 31u), mask = n * 2u - 1u, step = porf_hash_step(h);
    const u8* const index = entries + n * 20ull;
    if (p[4] & 32u) return (porf_place){ -1, 0u, h };
    u32 dead = ~0u;
    for (u32 s = h & mask;; s = (s + step) & mask) {
      const u32 i = porf_dict_slot(index, n, s);
      if (i == 0u) return (porf_place){ 0, dead != ~0u ? dead : s, h };
      const u8* const e = entries + (i - 1u) * 20ull;
      if (*(const u32*)e != h) {
        // a new key takes the first slot of a deleted one
        if (*(const u32*)e == 0u && dead == ~0u && porf_entry_dead(e)) dead = s;
        continue;
      }
      const i32 is = quick ? porf_entry_quick(e, k, quick) : porf_entry_is(e, k, h);
      if (is != 0) return (porf_place){ is < 0 ? is : (i32)i, s, h };
    }
  }
  const u32 size = *(const u32*)p;
  for (u32 i = 0; i < size; i++) {
    const u8* const e = entries + i * 20ull;
    if (*(const u32*)e != h) continue;
    const i32 is = quick ? porf_entry_quick(e, k, quick) : porf_entry_is(e, k, h);
    if (is != 0) return (porf_place){ is < 0 ? is : (i32)i + 1, 0u, h };
  }
  return (porf_place){ 0, 0u, h };
}
// where it is when they were added in order. finds the deleted first one of an arranged dictionary
${sti}PORF_ALWAYS_INLINE u8* porf_index_guess(const u8* p, u32 h) {
  u8* const entries = MEM + *(const u32*)(p + 12);
  const u32 i = h - *(const u32*)entries;
  return *(const u16*)(p + 6) == 0u && i < *(const u32*)p && *(const u32*)(entries + i * 20ull) == h ? entries + i * 20ull : NULL;
}
// adds entry i to the index, where it was looked for
${sti}void porf_dict_added(const u8* p, u8* entries, u32 capacity, u32 at, u32 i) {
  if (capacity > 32768u) *(u32*)(entries + capacity * 20ull + (at >> 2) * 20ull + (at & 3u) * 4u) = i + 1u;
    else if (p[4] & 8u) *(u16*)(entries + capacity * 20ull + (at >> 3) * 20ull + (at & 7u) * 2u) = (u16)(i + 1u);
}
// the entry for key k, which x didn't find. NULL when there is no room
${sti}u8* porf_dict_new(u8* p, porf_place x, u32 k, u32 type) {
  u8* const entries = MEM + *(const u32*)(p + 12);
  const u32 h = (u32)x.hash, arranged = (u32)porf_dict_arranged(p), capacity = 1u << (entries[19] & 31u);
  const u32 i = arranged ? h ^ 0x80000000u : *(const u32*)p;
  if ((p[4] & 0x17u) != 0u || i >= capacity) return NULL;
  if (arranged) porf_dict_reach(p, i);
  else {
    porf_dict_added(p, entries, capacity, x.at, i);
    *(u32*)p = i + 1u;
  }
  u8* const e = entries + i * 20ull;
  *(u32*)e = h;
  *(u32*)(e + 4) = k;
  e[16] = 14;
  e[18] = (u8)type;
  return e;
}
static u32 porf_shapes;
// an object of that prototype, which has that root shape. 0 when it needs more than a small block at hand. see __Porffor_object_newRooted
${sti}u32 porf_obj_rooted(u32 prototype, u32 shape, u32 least) {
  u8* const root = MEM + porf_shapes + shape * 24u;
  const u32 bytes = ((root[23] + 1u & ~1u) + 2u) << 3;
  if (__builtin_expect(bytes > 256u || root[23] < least || !PORF_ROOM(bytes), 0)) return 0;
  if (__builtin_expect(root[21] != 0, 0)) root[21]--;
  const u32 o = PORF_SMALL(bytes, ${TYPES.object});
  u32* const made = (u32*)(MEM + o);
  made[0] = ((bytes >> 3) - 2u) << 16;
  made[1] = shape << 16 | ${TYPES.object << 8}u;
  made[2] = prototype;
  made[3] = o + 16u;
  return o;
}
${newFrom ? `PORF_CC jsval ${newFrom}(jsval, i32, i32);
// the same for a site, which keeps the last prototype and its root shape
${st}PORF_NOINLINE PORF_CC jsval porf_new_from(jsval prototype, i32 least, i32 at) {
  const u32* const site = (const u32*)(MEM + (u32)at);
  if (__builtin_expect(site[1] != 0u && prototype.b == porf_box_ptr(site[0], ${TYPES.object}).b, 1)) {
    const u32 o = porf_obj_rooted(site[0], site[1], (u32)least);
    if (__builtin_expect(o != 0, 1)) return porf_box_ptr(o, ${TYPES.object});
  }
  PORF_TAIL(porf_new_from, ${newFrom}(prototype, least, at));
}
` : ''}${asksFrozen ? `// see __Object_isFrozen, -1 when only that can say it
${sti}i32 porf_is_frozen(jsbits x) {
  const u8* const p = MEM + (u32)x;
  if (!PORF_IS_OBJECT(x) || (u32)x == 0u) return PORF_IS_ARRAY(x) && *(const u32*)(p + 12) == 0u ? 0 : -1;
  if (!(p[4] & 1u)) return 0;
  const u32 shape = *(const u16*)(p + 6);
  return shape == 0u ? -1 : shape == 1u || !(MEM[porf_shapes + shape * 24u + 22u] & 8u);
}
` : ''}${proxies ? `// where handlers with a shape have a trap (see __Porffor_proxy_trap for n), and in which object: 0 none, 1 the handler itself.
// Prototypes count while no cached one changed, as in the caches of reads
typedef struct { u32 key, epoch, from, at; } porf_trap;
static porf_trap porf_traps[256];
${sti}void porf_trap_learn(u32 handler, u32 n, u32 epoch, u32 from, u32 i) {
  const u32 shape = *(const u16*)(MEM + handler + 6u);
  porf_traps[shape * 16u + n & 255u] = (porf_trap){ shape << 16 | n + 1u, epoch, from, i };
}
// false when the library has to look
${sti}i32 porf_trap_known(u32 handler, u32 n, u32 epoch, jsval* out) {
  const u8* const h = MEM + handler;
  const u32 shape = *(const u16*)(h + 6);
  const porf_trap* const t = porf_traps + (shape * 16u + n & 255u);
  if (t->key != (shape << 16 | n + 1u)) return 0;
  u32 from = handler;
  if (t->from != 1u) {
    const u32 proto = *(const u32*)(h + 8);
    if (t->epoch != epoch || !(proto == 0u || MEM[proto + 4u] & 16u)) return 0;
    if (t->from == 0u) { *out = JV_UNDEFINED; return 1; }
    from = t->from;
  }
  *out = (jsval){ ((const jsbits*)(MEM + *(const u32*)(MEM + from + 12u)))[t->at] };
  return porf_jv_is(*out, ${TYPES.function}) || porf_jv_is(*out, ${TYPES.undefined});
}
// not for exports of modules, those have three (see __Porffor_proxy_exports). Four: see __Porffor_proxy_given
// for targets with a layout, see __Porffor_proxy_over: gives an object their names, a copy to print
static void (PORF_CC *porf_typed_keys)(u64, u64) = NULL;
// in front of them, when they take no more names
#define PORF_SHUT 0x2000000u
static u64 (PORF_CC *porf_typed_shown)(u64) = NULL;
${sti}void porf_trap_of(u32 proxy, u32 n, u32 epoch, jsval* trap, jsval* handler, jsval* target) {
  const jsbits* const record = (const jsbits*)(MEM + *(const u32*)(MEM + proxy + 4u));
  const u32 has = *(const u32*)(MEM + proxy);
  if ((has & 1u) != 0u || !PORF_IS_OBJECT(record[1]) || !porf_trap_known((u32)record[1], n, epoch, trap)) return;
  *handler = porf_box((f64)(u32)record[1], ${TYPES.object});
  *target = porf_unpack(record[has - 2u]);
}
// can the target change all it has? arrays only have a length that can't be deleted
${sti}i32 porf_trap_free(u32 proxy) {
  const jsbits target = *(const jsbits*)(MEM + *(const u32*)(MEM + proxy + 4u));
  const u8* const t = MEM + (u32)target;
  if (PORF_IS_ARRAY(target)) return *(const u32*)(t + 12) == 0u;
  const u32 shape = *(const u16*)(t + 6);
  return PORF_IS_OBJECT(target) && shape != 0u && !(MEM[porf_shapes + shape * 24u + 22u] & 2u);
}
` : ''}${rest ? `// const { a, ...rest } = from: what a site knows of the layouts from can have, which values are left and the layout of the object with them
typedef struct { u16 from, to; u32 n; u64 left; } porf_part;
// 0 when the site doesn't know
${st}PORF_NOINLINE u32 porf_obj_part(jsval from, u32 site) {
  if (!porf_jv_is(from, ${TYPES.object})) return 0;
  const u8* const p = MEM + porf_jv_ptr(from);
  const u32 shape = *(const u16*)(p + 6);
  const porf_part* const e = (const porf_part*)(MEM + site) + (shape & 3u);
  if (e->from != shape || shape == 0u) return 0;
  const u32 room = e->n < 2u ? 2u : (e->n + 1u) & ~1u, head = e->n | room << 16, bytes = 16u + room * 8u, word = (u32)e->to << 16;
  const u32 o = room <= 8u ? porf_obj_small(head, bytes, word) : porf_obj_small_slow(head, bytes, word);
  const jsbits* const v = (const jsbits*)(MEM + *(const u32*)(p + 12));
  jsbits* to = (jsbits*)(MEM + o + 16u);
  for (u64 left = e->left; left != 0; left &= left - 1u) *to++ = v[__builtin_ctzll(left)];
  return o;
}
${st}PORF_SELDOM void porf_obj_part_learn(jsval from, jsval to, u32 site) {
  if (!porf_jv_is(from, ${TYPES.object}) || !porf_jv_is(to, ${TYPES.object})) return;
  const u8* const p = MEM + porf_jv_ptr(from);
  const u8* const q = MEM + porf_jv_ptr(to);
  const u32 shape = *(const u16*)(p + 6), made = *(const u16*)(q + 6), n = *(const u16*)p, m = *(const u16*)q;
  const u8* const a = MEM + porf_shapes + shape * 24u;
  const u8* const b = MEM + porf_shapes + made * 24u;
  if (shape <= 3u || made == 0u || ((a[22] | b[22]) & 6u) != 0u || n > 64u) return;
  const u32 had = *(const u32*)(a + 8) + 8u, have = *(const u32*)(b + 8) + 8u;
  u64 left = 0;
  u32 found = 0;
  for (u32 i = 0; i < n && found < m; i++) if (*(const u64*)(MEM + had + i * 12u) == *(const u64*)(MEM + have + found * 12u)) { left |= 1ull << i; found++; }
  if (found == m) ((porf_part*)(MEM + site))[shape & 3u] = (porf_part){ (u16)shape, (u16)made, m, left };
}
` : ''}${spread ? `PORF_CC jsval ${spread}(jsval, jsval);
// { ...from, … }: a new object with what from has and room for more, in one piece. it can share from's layout when all in there is plain data.
// open: another object follows, then with room for what others that went on from here needed
${st}PORF_NOINLINE jsval porf_obj_copy(jsval from, u32 more, i32 open) {
  const u8* const p = MEM + porf_jv_ptr(from);
  const u32 shape = porf_jv_is(from, ${TYPES.object}) ? *(const u16*)(p + 6) : 0u;
  const i32 shares = shape > 3u && (MEM[porf_shapes + shape * 24u + 22u] & 6u) == 0u;
  const u32 n = shares ? *(const u16*)p : 0u, had = open && shares ? MEM[porf_shapes + shape * 24u + 23u] : 0u;
  more += n;
  if (had > more) more = had < more * 2u ? had : more * 2u;
  const u32 room = more < 2u ? 2u : (more + 1u) & ~1u, head = n | room << 16, bytes = 16u + room * 8u, word = (shares ? shape : 1u) << 16;
  const u32 o = room <= 8u ? porf_obj_small(head, bytes, word) : porf_obj_small_slow(head, bytes, word);
  const jsval to = porf_box_ptr(o, ${TYPES.object});
  if (!shares) { (void)${spread}(to, from); return to; }
  const jsbits* const v = (const jsbits*)(MEM + *(const u32*)(p + 12));
  for (u32 i = 0; i < n; i++) ((jsbits*)(MEM + o + 16u))[i] = v[i];
  return to;
}
` : ''}// values with room for so many, see __Porffor_object_ensureCapacity
${st}PORF_NOINLINE u32 porf_shape_grow(u32 o, u32 needed) {
  u8* const p = MEM + o;
  const u32 n = *(const u16*)p, from = *(const u32*)(p + 12);
  u32 shape = *(const u16*)(p + 6), capacity = *(const u16*)(p + 2);
  // what others that went on from here got to
  const u32 room = MEM[porf_shapes + shape * 24u + 23u];
  if (capacity < 2u) capacity = 2u;
  while (capacity < needed) capacity *= 2u;
  if (room > capacity) capacity = room < capacity * 4u ? room : capacity * 4u;
  capacity = (capacity + 1u) & ~1u;
  if (capacity <= 255u) while (shape > 3u) {
    u8* const node = MEM + porf_shapes + shape * 24u;
    shape = *(const u16*)(node + 4);
    if (shape - 2u >= 2u) {
      if (node[23] < capacity) node[23] = (u8)capacity;
      continue;
    }
    // those made with this prototype start with what one needed, above 8 with what most do
    const u32 had = node[23], start = had < 2u ? 2u : (had + 1u) & ~1u;
    if (needed <= 8u) {
      if (had < needed) node[23] = (u8)needed;
    } else if (had < 64u && *(const u16*)(p + 2) == start && (node[21] += 3u) > 3u) {
      node[21] = 0;
      node[23] = (u8)(start + 2u);
    }
  }
  const u32 to = porf_alloc(capacity * 8u, 0);
  // slots past the size stay zero for the gc's whole-block scans
  memcpy(MEM + to, MEM + from, n * 8u);
  *(u16*)(p + 2) = (u16)capacity;
  *(u32*)(p + 12) = to;
  porf_gc_barrier(o, ${TYPES.object});
  porf_gc_values_moved(o, from);
  return to;
}
// index + 1 of a hash in the keys of a shape, 0 when absent, -1 when its index has to be made first. see __Porffor_object_shapeFind
${sti}i32 porf_shape_find(u32 shape, u32 h) {
  if (shape == 1u) return 0;
  const u8* const node = MEM + porf_shapes + shape * 24u;
  const u8* const keys = MEM + *(const u32*)(node + 8) + 8u;
  const u32 n = *(const u16*)(node + 6);
  if (n < 12u) {
    for (u32 i = 0; i < n; i++) if (*(const u32*)(keys + i * 12u) == h) return (i32)i + 1;
    return 0;
  }
  if (*(const u32*)(node + 12) == 0u) return -1;
  const u16* const index = (const u16*)(MEM + *(const u32*)(node + 12));
  const u32 mask = 0xffffffffu >> __builtin_clz(n * 2u - 1u);
  for (u32 s = h & mask, step = porf_hash_step(h);; s = (s + step) & mask) {
    const u32 i = index[s];
    if (i == 0u || *(const u32*)(keys + (i - 1u) * 12u) == h) return (i32)i;
  }
}
${sti}i32 porf_is_dict(jsbits o) { return PORF_IS_OBJECT(o) && (u32)o != 0u && *(const u16*)(MEM + (u32)o + 6u) == 0u; }
${sti}u32 porf_address_mix(jsbits k, u32 o) { return ((u32)k + o * 3u) * 2654435769u; }
// mixed twice: keys that differ in a few digits would often share one otherwise
${sti}u16* porf_text_hint(porf_words x, u32 o) {
  const u64 m = porf_words_mix(x) * PORF_HASH;
  return &porf_text_entries[(m ^ m >> 32 ^ o) * PORF_HASH >> 51];
}
// the entry a dictionary had for a short text, NULL when that isn't known or it has another one. most often it has this very text:
// that takes only its address, for a text that was made anew it is what it says
${sti}PORF_ALWAYS_INLINE u8* porf_text_entry(u32 o, jsbits k) {
  const u32 m = porf_address_mix(k, o), count = *(const u32*)(MEM + o), own = porf_key_entries[m >> 17] & 65535u;
  if (count == 0u) return NULL;
  u8* const entries = MEM + *(const u32*)(MEM + o + 12u);
  // a table that has become shorter: the first entry, without a branch. whether keys are there can't be predicted
  u8* e = entries + (own < count ? own : 0u) * 20ull;
  if ((*(const u32*)(e + 4) == (u32)k) & (e[18] == ${TYPES.bytestring})) return e;
  const u32 n = *(const u32*)(MEM + (u32)k);
  const porf_words x = porf_words_of(MEM + (u32)k, n);
  const u32 i = *porf_text_hint(x, o);
  e = entries + (i < count ? i : 0u) * 20ull;
  if (e[18] != ${TYPES.bytestring} || !porf_words_same(x, porf_words_of(MEM + *(const u32*)(e + 4), n))) return NULL;
  if (*(const u32*)(e + 4) == (u32)k) porf_key_entries[m >> 17] = (m << 15 & 0xffff0000u) | i;
  return e;
}
// the same for a long one or a symbol
${sti}u8* porf_address_entry(u32 o, jsbits k) {
  const u32 m = porf_address_mix(k, o), hint = porf_key_entries[m >> 17], i = hint & 65535u;
  u8* const e = MEM + *(const u32*)(MEM + o + 12u) + i * 20ull;
  if (i >= *(const u32*)(MEM + o) || (e[18] | (u32)(JV_PATTERN >> 43)) != (u32)(k >> 43)) return NULL;
  // or this key led to it before, and it has the same text from somewhere else
  return *(const u32*)(e + 4) == (u32)k || ((hint ^ m << 15) >> 16 == 0u && e[18] == ${TYPES.bytestring} && porf_text_is(*(const u32*)(e + 4), (u32)k)) ? e : NULL;
}
${sti}u8* porf_key_entry(u32 o, jsbits k) {
  return PORF_IS_SHORT(k) ? porf_text_entry(o, k) : PORF_IS_NAME(k) ? porf_address_entry(o, k) : NULL;
}
${sti}void porf_address_hinted(u32 o, jsbits k, u32 i) {
  const u32 m = porf_address_mix(k, o);
  porf_key_entries[m >> 17] = (m << 15 & 0xffff0000u) | (i & 65535u);
}
${sti}void porf_key_hinted(u32 o, jsbits k, u32 i) {
  if (PORF_IS_SHORT(k)) {
    *porf_text_hint(porf_key_words(k), o) = (u16)i;
    if (*(const u32*)(MEM + *(const u32*)(MEM + o + 12u) + i * 20ull + 4u) != (u32)k) return;
  }
  porf_address_hinted(o, k, i);
}
// nobody up the prototype chain has a key with this hash
${sti}i32 porf_chain_lacks(const u8* p, u32 h) { return *(const u32*)(p + 8) == 0u && (p[5] != 0u || porf_root_lacks(h)); }
${sti}i32 porf_chain_indexless(const u8* p) { return *(const u32*)(p + 8) == 0u && (p[5] != 0u || !porf_index_keys); }
// what porf_key_slots would know of a text and a shape, ~0 when the library has to look. most long texts are cut out for this
// once, so only what comes again is kept
static u32 porf_keys_seen[1024];
${sti}PORF_ALWAYS_INLINE u32 porf_shape_search(const u8* p, u32 shape, jsbits k, u32 h, i32 quick) {
  const i32 n = porf_shape_find(shape, h);
  if (n < 0) return ~0u;
  u32 found = 0u;
  if (n > 0) {
    const u8* const d = MEM + *(const u32*)(MEM + porf_shapes + shape * 24u + 8u) + (u32)n * 12u - 4u;
    if (d[9] != ${TYPES.bytestring} || !(quick ? porf_short_eq(MEM + *(const u32*)(d + 4), MEM + (u32)k, *(const u32*)(MEM + (u32)k)) : porf_text_is(*(const u32*)(d + 4), (u32)k))) return ~0u;
    found = (u32)n | (u32)d[8] << 16;
  } else if (porf_chain_lacks(p, h)) found = PORF_KEY_NONE;
  u32* const seen = &porf_keys_seen[((u32)k + (shape << 16)) * 2654435769u >> 22];
  if (!quick && *seen != (u32)k) *seen = (u32)k;
  else {
    if (found == PORF_KEY_NONE) porf_keys_none = 1;
    porf_key_learn(k, shape, found);
  }
  return found;
}
${st}PORF_NOINLINE u32 porf_shape_look_far(const u8* p, u32 shape, jsbits k) { return PORF_IS_BYTES(k) ? porf_shape_search(p, shape, k, porf_key_hash((u32)k, 0), 0) : ~0u; }
${st}PORF_NOINLINE u32 porf_shape_look(const u8* p, u32 shape, jsbits k) {
  return PORF_IS_SHORT(k) ? porf_shape_search(p, shape, k, porf_short_hash((u32)k, porf_key_words(k)), 1) : porf_shape_look_far(p, shape, k);
}
// for any key. an index in the dictionary keeps the text it's asked for with
${st}PORF_NOINLINE porf_place porf_dict_look_far(u32 o, jsbits k) {
  u8* const p = MEM + o;
  const i64 hash = porf_hash_of(k);
  if (hash < 0) return (porf_place){ -1, 0u, 0u };
  const u32 h = (u32)hash;
  u8* e = (i32)h < 0 ? porf_index_guess(p, h) : NULL;
  u8* const entries = MEM + *(const u32*)(p + 12);
  const porf_place x = e != NULL && !(e[16] & 16u) ? (porf_place){ (i32)(h - *(const u32*)entries) + 1, 0u, h } : porf_dict_search(p, (u32)k, h, 0);
  if (x.n <= 0 || !PORF_IS_BYTES(k)) return x;
  e = entries + (u32)(x.n - 1) * 20ull;
  if (e[18] == ${TYPES.number}) {
    *(u32*)(e + 4) = (u32)k;
    e[18] = ${TYPES.bytestring};
    porf_gc_barrier(o, ${TYPES.object});
  }
  porf_key_hinted(o, k, (u32)x.n - 1u);
  return x;
}
${st}PORF_NOINLINE porf_place porf_index_place(const u8* p, u32 i) {
  const u32 h = porf_index_hash(i);
  const u8* const e = porf_index_guess(p, h);
  return e != NULL && !(e[16] & 16u) ? (porf_place){ (i32)(h - *(const u32*)(MEM + *(const u32*)(p + 12))) + 1, 0u, h } : porf_dict_search(p, 0u, h, 0);
}
// the hint doesn't know it, but will. an index needs none
${st}PORF_NOINLINE porf_place porf_dict_look(u32 o, jsbits k) {
  if (PORF_IS_SHORT(k)) {
    const porf_words w = porf_key_words(k);
    const i32 i = porf_short_index((u32)k, w);
    if (i >= 0) return porf_index_place(MEM + o, (u32)i);
    const porf_place x = porf_dict_search(MEM + o, (u32)k, porf_words_hash(w), 1);
    if (x.n > 0) porf_key_hinted(o, k, (u32)x.n - 1u);
    if (x.n != -2) return x;
  }
  return porf_dict_look_far(o, k);
}
// by one address, not one for each of its fields
${sti}porf_key_memo* porf_kept_at(void) {
  porf_key_memo* m = &porf_kept;
  __asm__("" : "+r"(m));
  return m;
}
${sti}PORF_ALWAYS_INLINE i32 porf_kept_is(const porf_key_memo* m, jsbits o, jsbits k) {
  if (m->o != o || m->k != k) return 0;
  const u64* const p = (const u64*)(MEM + (u32)o);
  return p[0] == m->head && p[1] == m->rest && *(const u32*)(MEM + (u32)k) == m->size;
}
${sti}void porf_kept_head(porf_key_memo* m, jsbits o) {
  const u64* const p = (const u64*)(MEM + (u32)o);
  m->o = o;
  m->head = p[0];
  m->rest = p[1];
}
${sti}PORF_ALWAYS_INLINE void porf_kept_entry(porf_key_memo* m, jsbits o, jsbits k, u32 n, u8* e, u8* flags) {
  porf_kept_head(m, o);
  m->k = k;
  m->entry = e;
  m->flags = flags;
  m->size = n;
}
// of a dictionary and a short text, when the hint says it has it
${sti}PORF_ALWAYS_INLINE u8* porf_key_keep_hinted(jsbits o, jsbits k) {
  u8* const e = porf_text_entry((u32)o, k);
  if (e != NULL) porf_kept_entry(porf_kept_at(), o, k, *(const u32*)(MEM + (u32)k), e, e + 16);
  return e;
}
// when it doesn't, digit: it begins with one. 1: has it, 2: hasn't, 0: not known
${sti}PORF_ALWAYS_INLINE i32 porf_key_keep(porf_key_memo* m, jsbits o, jsbits k, i32 digit) {
  const u8* const p = MEM + (u32)o;
  const u32 n = *(const u32*)(MEM + (u32)k);
  const porf_words x = porf_words_of(MEM + (u32)k, n);
  if ((u32)o == 0u) return 0;
  const i32 i = digit ? porf_digits_index((u32)k, x) : -1;
  const porf_place at = i >= 0 ? porf_index_place(p, (u32)i) : porf_dict_search(p, (u32)k, porf_words_hash(x), 1);
  if (at.n < 0) return 0;
  u8* const e = at.n != 0 ? MEM + *(const u32*)(p + 12) + (u32)(at.n - 1) * 20ull : NULL;
  if (!digit && e != NULL) porf_key_hinted((u32)o, k, (u32)at.n - 1u);
  porf_kept_entry(m, o, k, n, e, e + 16);
  m->hash = (u32)at.hash;
  m->next = at.at;
  return e != NULL ? 1 : 2;
}
// when it hasn't: neither have its prototypes. an arranged one can have got it since, which its head doesn't tell
${sti}i32 porf_kept_lacks(const porf_key_memo* m, jsbits o) {
  const u8* const p = MEM + (u32)o;
  if ((i32)m->hash < 0 && porf_dict_arranged(p) && porf_dict_search(p, 0u, m->hash, 0).n != 0) return 0;
  return porf_chain_lacks(p, m->hash);
}
${sti}i32 porf_arr_key_own(u32 a, jsbits k) {
  const i32 i = porf_key_element(k);
  if (i < 0) return porf_key_is_length(k) ? 1 : -1;
  return porf_arr_has_own(a, (u32)i) ? 1 : PORF_ARR_UNDERLYING(a) != 0u ? -1 : porf_index_keys ? 2 : 0;
}
${st}PORF_NOINLINE i32 porf_index_own(jsbits o, jsbits i) {
  const u8* const p = MEM + (u32)o;
  const u32 shape = *(const u16*)(p + 6), h = porf_index_hash((u32)i);
  if (shape == 0u) {
    const u8* const e = porf_index_guess(p, h);
    if (e != NULL && !(e[16] & 16u)) return 1;
    const i32 n = porf_dict_search(p, 0u, h, 0).n;
    if (n != 0) return n < 0 ? -1 : 1;
  } else {
    const i32 n = porf_shape_find(shape, h);
    if (n != 0) return n < 0 ? -1 : 1;
  }
  return porf_chain_indexless(p) ? 0 : 2;
}
${st}PORF_NOINLINE i32 porf_key_own_far(jsbits o, jsbits k) {
  if (PORF_IS_ARRAY(o)) return porf_arr_key_own((u32)o, k);
  if (!PORF_IS_OBJECT(o) || (u32)o == 0u) return -1;
  if (!PORF_IS_NAME(k)) {
    const i32 i = porf_bits_index(k);
    return i < 0 ? -1 : porf_index_own(o, (jsbits)i);
  }
  const u8* const p = MEM + (u32)o;
  const u32 shape = *(const u16*)(p + 6);
  if (shape == 0u) {
    if (!PORF_IS_SHORT(k) && porf_address_entry((u32)o, k) != NULL) return 1;
    const porf_place x = porf_dict_look((u32)o, k);
    return x.n < 0 ? -1 : x.n > 0 ? 1 : porf_chain_lacks(p, (u32)x.hash) ? 0 : 2;
  }
  const porf_key_slot* const s = PORF_IS_SHORT(k) ? NULL : porf_key_known(k, shape);
  const u32 found = s != NULL ? s->found : porf_shape_look(p, shape, k);
  return found == ~0u ? -1 : found == PORF_KEY_NONE ? 0 : (found & 65535u) != 0u ? 1 : 2;
}
// 1: has it, 0: neither it nor its prototypes, 2: not itself, -1: not known here
${sti}PORF_ALWAYS_INLINE i32 porf_key_own_near(jsbits o, jsbits k) {
  if (!PORF_IS_OBJECT(o)) return -1;
  const u32 shape = *(const u16*)(porf_at((u32)o) + 6);
  if (shape != 0u) {
    const porf_key_spot* const s = porf_spot_known(k, shape);
    if (s != NULL) return s->at != ~0u;
  }
  if (!PORF_IS_SHORT(k)) return -1;
  if (shape == 0u) return porf_text_entry((u32)o, k) != NULL ? 1 : -1;
  porf_key_slot* const s = porf_slot_known(porf_key_words(k), shape);
  if (s == NULL) return -1;
  porf_spot_learn(k, shape, s);
  return s->found == PORF_KEY_NONE ? 0 : (s->found & 65535u) != 0u ? 1 : 2;
}
${st}PORF_NOINLINE i32 porf_key_own(jsbits o, jsbits k) {
  const i32 own = porf_key_own_near(o, k);
  if (own != -1) return own;
  PORF_TAIL(porf_key_own, porf_key_own_far(o, k));
}
// the _keep ones are for a key that is asked for again, the _kept ones after them. these ask only dictionaries for it
${[ '_digit', '' ].map(kind => `${st}PORF_NOINLINE i32 porf_dict_own_keep${kind}(jsbits o, jsbits k) {
${kind ? '' : `  if (PORF_KEY_DIGIT((u32)k)) PORF_TAIL(porf_dict_own_keep${kind}, porf_dict_own_keep_digit(o, k));
`}  porf_key_memo* const m = porf_kept_at();
  const i32 has = porf_key_keep(m, o, k, ${kind ? 1 : 0});
  if (has == 1) return 1;
  if (has == 2) return porf_kept_lacks(m, o) ? 0 : 2;
  PORF_TAIL(porf_dict_own_keep${kind}, porf_key_own(o, k));
}
`).join('')}${st}PORF_NOINLINE i32 porf_key_own_keep(jsbits o, jsbits k) {
  if (PORF_IS_OBJECT(o) && PORF_IS_SHORT(k) && *(const u16*)(MEM + (u32)o + 6u) == 0u) {
    if (porf_key_keep_hinted(o, k) != NULL) return 1;
    PORF_TAIL(porf_key_own_keep, porf_dict_own_keep(o, k));
  }
  PORF_TAIL(porf_key_own_keep, porf_key_own(o, k));
}
${isIn ? `PORF_CC jsval ${isIn}(jsval, jsval);
${st}PORF_NOINLINE i32 porf_key_in_far(jsbits o, jsbits k) {
  const i32 own = porf_key_own_far(o, k);
  return (u32)own < 2u ? own : porf_jv_val(${isIn}(porf_unpack(o), porf_unpack(k))) != 0;
}
// k in o
${st}PORF_NOINLINE i32 porf_key_in(jsbits o, jsbits k) {
  const i32 own = porf_key_own_near(o, k);
  if ((u32)own < 2u) return own;
  PORF_TAIL(porf_key_in, porf_key_in_far(o, k));
}
${[ '_digit', '' ].map(kind => `${st}PORF_NOINLINE i32 porf_dict_in_keep${kind}(jsbits o, jsbits k) {
${kind ? '' : `  if (PORF_KEY_DIGIT((u32)k)) PORF_TAIL(porf_dict_in_keep${kind}, porf_dict_in_keep_digit(o, k));
`}  porf_key_memo* const m = porf_kept_at();
  const i32 has = porf_key_keep(m, o, k, ${kind ? 1 : 0});
  if (has == 1) return 1;
  if (has == 2 && porf_kept_lacks(m, o)) return 0;
  PORF_TAIL(porf_dict_in_keep${kind}, porf_key_in(o, k));
}
`).join('')}${st}PORF_NOINLINE i32 porf_key_in_keep(jsbits o, jsbits k) {
  if (PORF_IS_OBJECT(o) && PORF_IS_SHORT(k) && *(const u16*)(MEM + (u32)o + 6u) == 0u) {
    if (porf_key_keep_hinted(o, k) != NULL) return 1;
    PORF_TAIL(porf_key_in_keep, porf_dict_in_keep(o, k));
  }
  PORF_TAIL(porf_key_in_keep, porf_key_in(o, k));
}
` : ''}// indexes in the upper halves, in order
static void porf_index_sort(u64* a, u32 n) {
  if (n < 48u) {
    for (u32 i = 1; i < n; i++) {
      const u64 x = a[i];
      u32 j = i;
      for (; j != 0u && a[j - 1u] > x; j--) a[j] = a[j - 1u];
      a[j] = x;
    }
    return;
  }
  u64* const other = (u64*)malloc((size_t)n * 8u);
  u64* from = a;
  u64* to = other;
  for (u32 shift = 32; shift < 64u; shift += 8u) {
    u32 starts[257] = { 0 };
    for (u32 i = 0; i < n; i++) starts[(from[i] >> shift & 255u) + 1u]++;
    if (starts[(from[0] >> shift & 255u) + 1u] == n) continue;
    for (u32 i = 1; i < 256u; i++) starts[i] += starts[i - 1u];
    for (u32 i = 0; i < n; i++) to[starts[from[i] >> shift & 255u]++] = from[i];
    u64* const swapped = from;
    from = to;
    to = swapped;
  }
  if (from != a) memcpy(a, from, (size_t)n * 8u);
  free(other);
}
// [ a, b ]
${sti}PORF_ALWAYS_INLINE jsbits porf_arr_pair(jsbits a, jsbits b) {
#if PORF_GC_ENABLED
  const u32 p = porf_alloc_window(2u, 48u, ${TYPES.array});
#else
  const u32 p = porf_alloc(48u, ${TYPES.array});
#endif
  PORF_ARR_LEN(p) = 2; PORF_ARR_ENT(p) = p + 16u; PORF_ARR_CAP(p) = 4; PORF_ARR_UNDERLYING(p) = 0;
  jsbits* const to = (jsbits*)(MEM + p + 16u);
  to[0] = a; to[1] = b; to[2] = 0; to[3] = 0;
  return JV_PATTERN | (u64)${TYPES.array} << 43 | p;
}
typedef struct { u8* keys; const u8* values; u32 o, what, dict, out; } porf_listing;
// those of the groups 1 (indexes), 2 (other texts) and 4 (symbols) from (at) on, or the count ones in order
static u32 porf_list_run(const porf_listing* l, u32 at, u32 groups, u32 count, const u64* order) {
  u8* const keys = l->keys;
  const u8* const values = l->values;
  const u32 what = l->what, dict = l->dict, out = l->out, step = dict ? 20u : 12u, meta = dict ? 16u : 8u, typeAt = dict ? 18u : 9u;
  const u32 mask = what > 2u ? 16u : 20u, wanted = mask & 4u;
  jsbits* const to = (jsbits*)(MEM + out + 16u);
  for (u32 n = 0; n < count; n++) {
    const u32 i = order != NULL ? (u32)order[n] : n;
    u8* const e = keys + i * (u64)step;
    u32 type = e[typeAt];
    if (!((type == ${TYPES.symbol} ? 4u : *(const i32*)e < 0 ? 1u : 2u) & groups) || (e[meta] & mask) != wanted) continue;
    // whatever allocates can make the list old
    if (type == ${TYPES.number} && what != 1u) {
      const jsval text = porf_num_to_str((f64)*(const u32*)(e + 4));
      *(u32*)(e + 4) = porf_jv_ptr(text);
      e[typeAt] = (u8)(type = (u32)porf_jv_type(text));
      porf_gc_barrier(l->o, ${TYPES.object});
      porf_gc_card_fast(out);
    }
    const jsbits key = JV_PATTERN | (u64)type << 43 | *(const u32*)(e + 4);
    if (what - 1u > 1u) {
      to[at++] = key;
      continue;
    }
    jsval v = dict ? porf_entry_value(e) : (jsval){ ((const jsbits*)values)[i] };
    if (porf_jv_is(v, ${TYPES.__porffor_rope})) {
      v = porf_rope_flat(v);
      porf_gc_card_fast(out);
    }
    const jsbits value = porf_arr_pack(v);
    to[at++] = what == 1u ? value : porf_arr_pair(key, value);
    if (what == 2u || porf_jv_is(v, ${TYPES.bigint})) porf_gc_card_fast(out);
  }
  return at;
}
// indexes in ascending order
${st}PORF_NOINLINE u32 porf_list_sorted(const porf_listing* l, u32 indexes) {
  u64 few[64];
  u64* const order = indexes <= 64u ? few : (u64*)malloc((size_t)indexes * 8u);
  const u32 step = l->dict ? 20u : 12u, meta = l->dict ? 16u : 8u, mask = l->what > 2u ? 16u : 20u, wanted = mask & 4u;
  for (u32 i = 0, k = 0; k < indexes; i++) {
    const u8* const e = l->keys + i * (u64)step;
    if (*(const i32*)e < 0 && (e[meta] & mask) == wanted) order[k++] = (u64)*(const u32*)e << 32 | i;
  }
  porf_index_sort(order, indexes);
  const u32 at = porf_list_run(l, 0u, 1u, indexes, order);
  if (order != few) free(order);
  return at;
}
${st}PORF_NOINLINE u32 porf_list_any(u32 o, u32 what) {
  const u8* const p = MEM + o;
  const u32 shape = *(const u16*)(p + 6), dict = shape == 0u, n = dict ? *(const u32*)p : *(const u16*)p, node = porf_shapes + shape * 24u;
  porf_listing l = { MEM + (dict ? *(const u32*)(p + 12) : *(const u32*)(MEM + node + 8u) + 8u), MEM + *(const u32*)(p + 12), o, what, dict, 0u };
  const u32 step = dict ? 20u : 12u, meta = dict ? 16u : 8u, mask = what > 2u ? 16u : 20u, wanted = mask & 4u;
  const u8* e = l.keys;
  u32 names = 0, indexes = 0, symbols = 0, sorted = 1, last = 0, all = 0;
  for (u32 i = 0; i < n; i++, e += step) {
    if ((e[meta] & mask) != wanted) continue;
    const u32 h = *(const u32*)e;
    if ((i32)h < 0) {
      sorted &= h >= last;
      last = h;
      indexes++;
    } else if (e[dict ? 18 : 9] == ${TYPES.symbol}) {
      symbols++;
      continue;
    } else names++;
    all |= e[meta];
  }
  if (all & 1u && what - 1u < 2u) return 0;
  if (what != 4u) symbols = 0;
  const u32 total = names + indexes + symbols;
  l.out = porf_arr_new((i32)total, (i32)total);
  u32 at = indexes == 0u ? 0u : sorted ? porf_list_run(&l, 0u, 1u, n, NULL) : porf_list_sorted(&l, indexes);
  if (names != 0u) at = porf_list_run(&l, at, 2u, n, NULL);
  if (symbols != 0u) at = porf_list_run(&l, at, 4u, n, NULL);
  PORF_ARR_LEN(l.out) = (i32)at;
  return l.out;
}
// of a shape without indexes, hidden ones and getters
${st}PORF_NOINLINE u32 porf_list_plain(const u8* d, const u8* values, u32 what, u32 n) {
  const u32 out = porf_arr_new((i32)n, (i32)n), count = porf_gc_count;
  jsbits* const to = (jsbits*)(MEM + out + 16u);
  u32 at = 0;
  if (what - 1u > 1u) {
    for (u32 i = 0; i < n; i++) {
      const u32 type = d[i * 12u + 9u];
      to[at] = JV_PATTERN | (u64)type << 43 | *(const u32*)(d + i * 12u + 4u);
      at += type != ${TYPES.symbol};
    }
    if (at < n) to[at] = 0;
    if (what == 4u) for (u32 i = 0; at < n; i++) if (d[i * 12u + 9u] == ${TYPES.symbol}) to[at++] = JV_PATTERN | ${TYPES.symbol}ull << 43 | *(const u32*)(d + i * 12u + 4u);
  } else for (u32 i = 0; i < n; i++, d += 12) {
    if (d[9] == ${TYPES.symbol}) continue;
    // both can collect
    const jsbits value = porf_arr_pack((jsval){ ((const jsbits*)values)[i] });
    to[at++] = what == 1u ? value : porf_arr_pair(JV_PATTERN | (u64)d[9] << 43 | *(const u32*)(d + 4), value);
    if (count != porf_gc_count) porf_gc_card_fast(out);
  }
  PORF_ARR_LEN(out) = (i32)at;
  return out;
}
// an array of its enumerable keys (0), values (1) or pairs (2), all names (3) or keys (4). 0 when getters would run in between
${st}u32 porf_own_list(u32 o, u32 what) {
  const u8* const p = MEM + o;
  const u32 shape = *(const u16*)(p + 6);
  const u8* const node = MEM + porf_shapes + shape * 24u;
  if (shape == 0u || node[22] & 3u) return porf_list_any(o, what);
  return porf_list_plain(MEM + *(const u32*)(node + 8) + 8u, MEM + *(const u32*)(p + 12), what, *(const u16*)p);
}
// 1: gone or never there, see __Porffor_object_removeEntry
${st}PORF_NOINLINE i32 porf_key_delete(jsbits o, jsbits k) {
  if (!porf_is_dict(o)) return 0;
  u8* const p = MEM + (u32)o;
  u8* const entries = MEM + *(const u32*)(p + 12);
  const porf_key_memo* const m = porf_kept_at();
  u8* e = porf_kept_is(m, o, k) && m->entry != NULL ? m->entry : porf_key_entry((u32)o, k);
  if (e == NULL) {
    const i32 n = porf_dict_look((u32)o, k).n;
    if (n <= 0) return n == 0;
    e = entries + (u32)(n - 1) * 20ull;
  }
  if (!(e[16] & 2u) || (p[4] & 16u)) return 0;
  if (!(p[4] & 8u) && e == entries + (*(const u32*)p - 1u) * 20ull) {
    porf_key_forget();
    memset(e, 0, 19);
    *(u32*)p -= 1u;
  } else porf_dict_remove(p, e);
  return 1;
}
${getAt ? `PORF_CC jsval ${getAt}(jsval, jsval);
${st}PORF_NOINLINE PORF_CC jsval porf_index_other(jsbits o, i64 i, f64 d) { return ${getAt}(porf_unpack(o), porf_box_num(d)); }
${st}PORF_NOINLINE PORF_CC jsval porf_index_far(jsbits o, i64 i, f64 d) {
  if (PORF_IS_OBJECT(o) && (u64)i < 2147483647u) {
    const u8* const p = MEM + (u32)o;
    const u8* const values = MEM + *(const u32*)(p + 12);
    const u32 shape = *(const u16*)(p + 6), h = porf_index_hash((u32)i);
    i32 n;
    if (shape == 0u) {
      n = porf_dict_search(p, 0u, h, 0).n;
      if (n > 0) {
        const u8* const e = values + (u32)(n - 1) * 20ull;
        if (PORF_ENTRY_PLAIN(*(const u32*)(e + 16))) return porf_entry_value(e);
      }
    } else {
      n = porf_shape_find(shape, h);
      if (n > 0) {
        const jsval v = { ((const jsbits*)values)[n - 1] };
        if (!porf_jv_is(v, 255)) return v;
      }
    }
    if (n == 0 && (u32)o != 0u && porf_chain_indexless(p)) return JV_UNDEFINED;
  }
  PORF_TAIL(porf_index_far, porf_index_other(o, i, d));
}
// o[d], i is the index it is
${st}PORF_NOINLINE PORF_CC jsval porf_index_get(jsbits o, i64 i, f64 d) {
  if (PORF_IS_OBJECT(o) && (u64)i < 2147483647u) {
    const u8* const e = porf_index_guess(MEM + (u32)o, porf_index_hash((u32)i));
    if (e != NULL && PORF_ENTRY_THERE(*(const u32*)(e + 16))) return porf_entry_value(e);
  }
  PORF_TAIL(porf_index_get, porf_index_far(o, i, d));
}
// the same for who keeps its registers, see rare.js
${st}PORF_RARE jsval porf_index_rest(jsbits o, i64 i, f64 d) { return porf_index_far(o, i, d); }
${st}PORF_LEAF jsval rare_porf_index_get(jsbits o, i64 i, f64 d) {
  const u8* const e = PORF_IS_OBJECT(o) && (u64)i < 2147483647u ? porf_index_guess(MEM + (u32)o, porf_index_hash((u32)i)) : NULL;
  return e != NULL && PORF_ENTRY_THERE(*(const u32*)(e + 16)) ? porf_entry_value(e) : porf_index_rest(o, i, d);
}
${sti}PORF_CC jsval porf_num_get(jsbits o, f64 d) { return porf_index_get(o, porf_index_of(d), d); }
${sti}PORF_CC jsval porf_int_get(jsbits o, i64 i) { return porf_index_get(o, i, (f64)i); }
// arrays, and what isn't an object
${st}PORF_NOINLINE PORF_CC jsval porf_key_find(jsbits o, jsbits k) {
  const i32 i = PORF_IS_ARRAY(o) ? porf_key_element(k) : porf_bits_index(k);
  if (!PORF_IS_ARRAY(o)) { if (i >= 0) return porf_index_get(o, i, (f64)i); }
    else if (i < 0) { if (porf_key_is_length(k)) return porf_box_num((f64)(u32)PORF_ARR_LEN((u32)o)); }
    else if (porf_arr_has_own((u32)o, (u32)i)) return porf_arr_get((u32)o, (u32)i);
  return ${getAt}(porf_unpack(o), porf_unpack(k));
}
// an accessor's getter, 0 without one
${prefs.split ? '' : 'static inline '}PORF_CC jsval porf_call0(jsval, jsval);
${st}PORF_NOINLINE PORF_ROUND PORF_CC jsval porf_getter_call(jsbits o, jsbits get) {
  return (u32)get == 0u ? JV_UNDEFINED : porf_call0(porf_box((f64)(u32)get, ${TYPES.function}), porf_unpack(o));
}
// a dictionary whose hint doesn't know the key
${st}PORF_NOINLINE PORF_CC jsval porf_dict_get(jsbits o, jsbits k) {
  const u8* const p = MEM + (u32)o;
  const porf_place x = porf_dict_look((u32)o, k);
  if (x.n > 0) {
    const u8* const e = MEM + *(const u32*)(p + 12) + (u32)(x.n - 1) * 20ull;
    const u32 w = *(const u32*)(e + 16);
    if (PORF_ENTRY_PLAIN(w)) return porf_entry_value(e);
    if (w & 1u) PORF_TAIL(porf_dict_get, porf_getter_call(o, *(const u32*)(e + 8)));
  } else if (x.n == 0 && (u32)o != 0u && porf_chain_lacks(p, (u32)x.hash)) return JV_UNDEFINED;
  return ${getAt}(porf_unpack(o), porf_unpack(k));
}
// one with a shape porf_key_slots doesn't know the key of
${st}PORF_NOINLINE PORF_CC jsval porf_shape_get(jsbits o, jsbits k) {
  const u8* const p = MEM + (u32)o;
  const u32 found = porf_shape_look(p, *(const u16*)(p + 6), k), i = (found & 65535u) - 1u;
  if (found == PORF_KEY_NONE) return JV_UNDEFINED;
  if (i < 65534u) {
    const u8* const values = MEM + *(const u32*)(p + 12);
    if (found & 65536u) PORF_TAIL(porf_shape_get, porf_getter_call(o, *(const u32*)(MEM + (u32)((const jsbits*)values)[i])));
    return (jsval){ ((const jsbits*)values)[i] };
  }
  PORF_TAIL(porf_shape_get, porf_key_find(o, k));
}
${sti}PORF_ALWAYS_INLINE i32 porf_entry_read(const u8* e, jsval* to) {
  if (!PORF_ENTRY_PLAIN(*(const u32*)(e + 16))) return 0;
  *to = porf_entry_value(e);
  return 1;
}
${sti}PORF_ALWAYS_INLINE i32 porf_kept_read(const porf_key_memo* m, jsval* to) {
  if (!PORF_ENTRY_PLAIN(*(const u32*)m->flags)) return 0;
  *to = porf_entry_value(m->entry);
  return 1;
}
// o[k] when it is known where that is. quick: k is a short text, otherwise another one or a symbol
${sti}PORF_ALWAYS_INLINE i32 porf_key_read(jsbits o, jsbits k, i32 quick, jsval* to) {
  const u8* const p = MEM + (u32)o;
  const u8* const values = MEM + *(const u32*)(p + 12);
  const u32 shape = *(const u16*)(p + 6);
  if (shape == 0u) {
    const u8* const e = quick ? porf_text_entry((u32)o, k) : porf_address_entry((u32)o, k);
    return e != NULL && porf_entry_read(e, to);
  }
  porf_key_slot* const s = porf_slot_known(quick ? porf_key_words(k) : porf_address_words(k), shape);
  if (s == NULL) return 0;
  const u32 at = s->at;
  if (at != 0u) *to = (jsval){ ((const jsbits*)(values - 8))[at & 32767u] };
    else if (s->found == PORF_KEY_NONE) *to = JV_UNDEFINED;
    else return 0;
  porf_spot_learn(k, shape, s);
  return 1;
}
// the same for a key that was asked for before
${sti}PORF_ALWAYS_INLINE i32 porf_spot_read(jsbits o, jsbits k, jsval* to) {
  const u8* const p = porf_at((u32)o);
  const u32 shape = *(const u16*)(p + 6);
  if (shape == 0u) return 0;
  const porf_key_spot* const s = porf_spot_known(k, shape);
  if (s == NULL) return 0;
  *to = s->at == ~0u ? JV_UNDEFINED : (jsval){ ((const jsbits*)(MEM + *(const u32*)(p + 12)))[s->at] };
  return 1;
}
// of a dictionary, k begins with a digit
${st}PORF_NOINLINE PORF_CC jsval porf_digits_get(jsbits o, jsbits k) {
  const i32 i = porf_short_index((u32)k, porf_key_words(k));
  return i < 0 ? porf_dict_get(o, k) : porf_index_get(o, i, (f64)i);
}
// when it isn't, and for getters
${st}PORF_NOINLINE PORF_CC jsval porf_key_get_new(jsbits o, jsbits k) {
  const u8* const p = MEM + (u32)o;
  const u32 shape = *(const u16*)(p + 6);
  if (shape == 0u) {
    if (PORF_IS_SHORT(k) && PORF_KEY_DIGIT((u32)k)) PORF_TAIL(porf_key_get_new, porf_digits_get(o, k));
    PORF_TAIL(porf_key_get_new, porf_dict_get(o, k));
  }
  const porf_key_slot* const s = porf_key_known(k, shape);
  if (s == NULL) PORF_TAIL(porf_key_get_new, porf_shape_get(o, k));
  if (s->found & 65536u) {
    const u32 i = (s->found & 65535u) - 1u;
    PORF_TAIL(porf_key_get_new, porf_getter_call(o, *(const u32*)(MEM + (u32)((const jsbits*)(MEM + *(const u32*)(p + 12)))[i])));
  }
  PORF_TAIL(porf_key_get_new, porf_key_find(o, k));
}
${st}PORF_NOINLINE PORF_CC jsval porf_key_get_far(jsbits o, jsbits k) {
  if (porf_bits_number(k)) return porf_num_get(o, porf_bits_num(k));
  if (!PORF_IS_NAME(k)) PORF_TAIL(porf_key_get_far, porf_key_find(o, k));
  jsval x;
  if (porf_key_read(o, k, 0, &x)) return x;
  PORF_TAIL(porf_key_get_far, porf_key_get_new(o, k));
}
${st}PORF_NOINLINE PORF_CC jsval porf_key_get(jsbits o, jsbits k) {
  if (!PORF_IS_OBJECT(o)) PORF_TAIL(porf_key_get, porf_key_find(o, k));
  jsval x;
  if (porf_spot_read(o, k, &x)) return x;
  if (!PORF_IS_SHORT(k)) PORF_TAIL(porf_key_get, porf_key_get_far(o, k));
  if (porf_key_read(o, k, 1, &x)) return x;
  PORF_TAIL(porf_key_get, porf_key_get_new(o, k));
}
${[ '_digit', '' ].map(kind => `${st}PORF_NOINLINE PORF_CC jsval porf_dict_get_keep${kind}(jsbits o, jsbits k) {
${kind ? '' : `  if (PORF_KEY_DIGIT((u32)k)) PORF_TAIL(porf_dict_get_keep${kind}, porf_dict_get_keep_digit(o, k));
`}  porf_key_memo* const m = porf_kept_at();
  const i32 has = porf_key_keep(m, o, k, ${kind ? 1 : 0});
  jsval x;
  if (has == 1 && porf_kept_read(m, &x)) return x;
  if (has == 2 && porf_kept_lacks(m, o)) return JV_UNDEFINED;
  PORF_TAIL(porf_dict_get_keep${kind}, porf_key_get(o, k));
}
`).join('')}${st}PORF_NOINLINE PORF_CC jsval porf_key_get_keep(jsbits o, jsbits k) {
  if (!PORF_IS_OBJECT(o)) PORF_TAIL(porf_key_get_keep, porf_key_find(o, k));
  jsval x;
  if (porf_spot_read(o, k, &x)) return x;
  if (!PORF_IS_SHORT(k)) PORF_TAIL(porf_key_get_keep, porf_key_get_far(o, k));
  const u8* const p = MEM + (u32)o;
  const u32 shape = *(const u16*)(p + 6), n = *(const u32*)(MEM + (u32)k);
  if (shape == 0u) {
    const u8* const e = porf_key_keep_hinted(o, k);
    if (e != NULL && porf_entry_read(e, &x)) return x;
    PORF_TAIL(porf_key_get_keep, porf_dict_get_keep(o, k));
  }
  porf_key_slot* const s = porf_slot_known(porf_words_of(MEM + (u32)k, n), shape);
  if (s == NULL || s->at == 0u) PORF_TAIL(porf_key_get_keep, porf_key_get(o, k));
  porf_spot_learn(k, shape, s);
  u8* const e = MEM + *(const u32*)(p + 12) + (s->at & 32767u) * 8ull - 16u;
  porf_kept_entry(porf_kept_at(), o, k, n, e, (u8*)&porf_kept_flags[s->at >> 15]);
  return porf_entry_value(e);
}
${st}PORF_NOINLINE PORF_CC jsval porf_key_get_kept(jsbits o, jsbits k) {
  const porf_key_memo* const m = porf_kept_at();
  jsval x;
  if (porf_kept_is(m, o, k)) {
    if (m->entry != NULL) { if (porf_kept_read(m, &x)) return x; }
      else if (porf_kept_lacks(m, o)) return JV_UNDEFINED;
  }
  PORF_TAIL(porf_key_get_kept, porf_key_get_keep(o, k));
}
` : ''}
${setAt || setAtStrict ? `// has to be there and writable, or be what an object like this got before
${sti}PORF_ALWAYS_INLINE i32 porf_key_put(jsbits o, jsbits k, jsval v, i32 quick) {
  u8* const p = MEM + (u32)o;
  u8* const values = MEM + *(const u32*)(p + 12);
  const u32 shape = *(const u16*)(p + 6);
  if (shape == 0u) {
    u8* const e = quick ? porf_text_entry((u32)o, k) : porf_address_entry((u32)o, k);
    if (e == NULL || !PORF_ENTRY_OWN(*(const u32*)(e + 16))) return 0;
    porf_store_un_u64(e + 8, porf_pack(v));
  } else {
    porf_key_slot* const s = porf_slot_known(quick ? porf_key_words(k) : porf_address_words(k), shape);
    if (s == NULL) return 0;
    u32 at = s->at;
    if (!(at & 32768u)) {
      const u32 n = *(const u32*)p, i = n & 65535u;
      if (s->next == 0u || s->found != PORF_KEY_NONE || p[4] != 0u || i >= n >> 16u) return 0;
      *(u16*)p = (u16)(i + 1u);
      *(u16*)(p + 6) = (u16)s->next;
      at = i + 1u;
    }
    porf_spot_learn(k, shape, s);
    ((jsbits*)(values - 8))[at & 32767u] = porf_pack(v);
  }
  if (porf_gc_type_can_reference(porf_jv_type(v))) porf_gc_barrier((u32)o, ${TYPES.object});
  return 1;
}
${sti}PORF_ALWAYS_INLINE i32 porf_spot_put(jsbits o, jsbits k, jsval v) {
  u8* const p = porf_at((u32)o);
  const u32 shape = *(const u16*)(p + 6);
  if (shape == 0u) return 0;
  const porf_key_spot* const s = porf_spot_known(k, shape);
  const u32 next = s != NULL ? s->next : 0u;
  if (next == 0u) return 0;
  u32 at = s->at;
  if (at == ~0u) {
    const u32 n = *(const u32*)p;
    at = n & 65535u;
    if (p[4] != 0u || at >= n >> 16u) return 0;
    *(u16*)p = (u16)(at + 1u);
    *(u16*)(p + 6) = (u16)next;
  }
  ((jsbits*)(MEM + *(const u32*)(p + 12)))[at] = porf_pack(v);
  if (porf_jv_refers(v)) porf_gc_card_inline((u32)o);
  return 1;
}
// the same for an index. k is its text or the number: a new one gets its text when somebody asks for it then
${sti}PORF_ALWAYS_INLINE i32 porf_index_put(jsbits o, i64 i, jsval v, u32 k, u32 type) {
  if (!PORF_IS_OBJECT(o) || (u64)i >= 2147483647u || (u32)o == 0u) return 0;
  u8* const p = MEM + (u32)o;
  const u32 shape = *(const u16*)(p + 6), h = porf_index_hash((u32)i);
  if (shape == 0u) {
    const porf_place x = porf_dict_search(p, 0u, h, 0);
    u8* const entries = MEM + *(const u32*)(p + 12);
    u8* e = entries + (u32)(x.n - 1) * 20ull;
    if (x.n > 0) { if ((e[16] & 9u) != 8u) return 0; }
    else {
      if (x.n < 0 || !porf_chain_indexless(p)) return 0;
      e = porf_dict_new(p, x, k, type);
      if (e == NULL) return 0;
    }
    porf_store_un_u64(e + 8, porf_pack(v));
    e[17] = 0;
  } else {
    const i32 n = porf_shape_find(shape, h);
    const u32 j = (u32)n - 1u;
    if (n <= 0 || (MEM[*(const u32*)(MEM + porf_shapes + shape * 24u + 8u) + 16u + j * 12u] & 9u) != 8u) return 0;
    u8* const values = MEM + *(const u32*)(p + 12);
    ((jsbits*)values)[j] = porf_pack(v);
  }
  if (porf_gc_type_can_reference(porf_jv_type(v))) porf_gc_barrier((u32)o, ${TYPES.object});
  return 1;
}
// what porf_key_put didn't find. adds it when there is room
${st}i32 porf_dict_put(jsbits o, jsbits k, jsval v) {
  if (!PORF_IS_OBJECT(o) || !PORF_IS_BYTES(k) || (u32)o == 0u) return 0;
  u8* const p = MEM + (u32)o;
  u8* const entries = MEM + *(const u32*)(p + 12);
  const u32 shape = *(const u16*)(p + 6);
  if (shape != 0u) {
    const porf_key_slot* const s = porf_key_known(k, shape);
    if (s != NULL) {
      const u32 n = *(const u16*)p, next = s->next;
      if (next == 0u || s->found != PORF_KEY_NONE || p[4] != 0u || n != *(const u16*)(p + 2)) return 0;
      u8* const values = MEM + porf_shape_grow((u32)o, n + 1u);
      *(u16*)p = (u16)(n + 1u);
      *(u16*)(p + 6) = (u16)next;
      ((jsbits*)values)[n] = porf_pack(v);
      porf_gc_barrier((u32)o, ${TYPES.object});
      return 1;
    }
    const u32 found = porf_shape_look(p, shape, k), i = (found & 65535u) - 1u;
    if (i >= 65534u || (found & 0x90000u) != 0x80000u) return 0;
    ((jsbits*)entries)[i] = porf_pack(v);
    porf_gc_barrier((u32)o, ${TYPES.object});
    return 1;
  }
  const porf_place x = porf_dict_look((u32)o, k);
  if (x.n < 0) return 0;
  u8* e = entries + (u32)(x.n - 1) * 20ull;
  if (x.n > 0) { if ((e[16] & 9u) != 8u) return 0; }
  else {
    if ((u32)x.hash == PORF_HASH_PROTO || !porf_chain_lacks(p, (u32)x.hash)) return 0;
    e = porf_dict_new(p, x, (u32)k, ${TYPES.bytestring});
    if (e == NULL) return 0;
    if ((i32)x.hash >= 0) porf_key_hinted((u32)o, k, (u32)(e - entries) / 20u);
  }
  porf_store_un_u64(e + 8, porf_pack(v));
  e[17] = 0;
  porf_gc_barrier((u32)o, ${TYPES.object});
  return 1;
}
` : ''}
${setAt || setAtStrict ? `// an element by its text
${st}i32 porf_arr_put(jsbits o, jsbits k, jsval v) {
  if (!PORF_IS_ARRAY(o) || !PORF_IS_BYTES(k) || PORF_ARR_UNDERLYING((u32)o) != 0u) return 0;
  const i32 i = porf_text_index((u32)k, 0);
  if (i < 0 || (porf_index_keys && !porf_arr_has_own((u32)o, (u32)i))) return 0;
  porf_arr_set((u32)o, (u32)i, v);
  return 1;
}
` : ''}${[ [ setAt, '' ], [ setAtStrict, '_strict' ] ].map(([ other, mode ]) => other ? `PORF_CC jsval ${other}(jsval, jsval, jsval);
${st}PORF_NOINLINE PORF_CC void porf_index_set${mode}_other(jsbits o, f64 d, jsval v) { ${other}(porf_unpack(o), porf_box_num(d), v); }
${st}PORF_NOINLINE PORF_CC void porf_index_set${mode}_far(jsbits o, i64 i, f64 d, jsval v) { if (!porf_index_put(o, i, v, (u32)i, ${TYPES.number})) porf_index_set${mode}_other(o, d, v); }
${st}PORF_NOINLINE PORF_CC void porf_index_set${mode}(jsbits o, i64 i, f64 d, jsval v) {
  if (PORF_IS_ARRAY(o) && (u64)i < 2147483647u && !porf_arr_fixed((u32)o)) { porf_arr_set((u32)o, (u32)i, v); return; }
  if (PORF_IS_OBJECT(o) && (u64)i < 2147483647u) {
    u8* const e = porf_index_guess(MEM + (u32)o, porf_index_hash((u32)i));
    if (e != NULL && PORF_ENTRY_OWN(*(const u32*)(e + 16))) {
      porf_store_un_u64(e + 8, porf_pack(v));
      if (porf_gc_type_can_reference(porf_jv_type(v))) porf_gc_barrier((u32)o, ${TYPES.object});
      return;
    }
  }
  porf_index_set${mode}_far(o, i, d, v);
}
${sti}PORF_CC void porf_num_set${mode}(jsbits o, f64 d, jsval v) { porf_index_set${mode}(o, porf_index_of(d), d, v); }
${sti}PORF_CC void porf_int_set${mode}(jsbits o, i64 i, jsval v) { porf_index_set${mode}(o, i, (f64)i, v); }
${st}PORF_NOINLINE PORF_CC void porf_key_set${mode}_other(jsbits o, jsbits k, jsval v) {
  const i32 i = porf_bits_index(k);
  if (i >= 0 && PORF_IS_OBJECT(o)) porf_index_set${mode}(o, i, (f64)i, v);
    else if (!porf_dict_put(o, k, v) && !porf_arr_put(o, k, v)) ${other}(porf_unpack(o), porf_unpack(k), v);
}
${st}PORF_NOINLINE PORF_CC void porf_key_set${mode}_far(jsbits o, jsbits k, jsval v) {
  if (porf_bits_number(k) && PORF_IS_OBJECT(o)) porf_num_set${mode}(o, porf_bits_num(k), v);
    else if (!PORF_IS_OBJECT(o) || !PORF_IS_NAME(k) || !porf_key_put(o, k, v, 0)) porf_key_set${mode}_other(o, k, v);
}
${st}PORF_NOINLINE PORF_CC void porf_digits_set${mode}(jsbits o, jsbits k, jsval v) {
  const i32 i = porf_short_index((u32)k, porf_key_words(k));
  if (i < 0 || !porf_index_put(o, i, v, (u32)k, ${TYPES.bytestring})) PORF_TAIL(porf_digits_set${mode}, porf_key_set${mode}_other(o, k, v));
}
${st}PORF_NOINLINE PORF_CC void porf_key_set${mode}(jsbits o, jsbits k, jsval v) {
  if (PORF_IS_OBJECT(o) && porf_spot_put(o, k, v)) return;
  if (!PORF_IS_OBJECT(o) || !PORF_IS_SHORT(k)) PORF_TAIL(porf_key_set${mode}, porf_key_set${mode}_far(o, k, v));
  if (porf_key_put(o, k, v, 1)) return;
  if (*(const u16*)(MEM + (u32)o + 6u) == 0u && PORF_KEY_DIGIT((u32)k)) PORF_TAIL(porf_key_set${mode}, porf_digits_set${mode}(o, k, v));
  PORF_TAIL(porf_key_set${mode}, porf_key_set${mode}_other(o, k, v));
}
// of a dictionary that hasn't got it
${st}PORF_NOINLINE PORF_CC void porf_dict_add${mode}(jsbits o, jsbits k, jsval v) {
  porf_key_memo* const m = porf_kept_at();
  u8* const p = MEM + (u32)o;
  u8* const e = m->hash != PORF_HASH_PROTO && porf_kept_lacks(m, o) ? porf_dict_new(p, (porf_place){ 0, m->next, m->hash }, (u32)k, ${TYPES.bytestring}) : NULL;
  if (e == NULL) PORF_TAIL(porf_dict_add${mode}, porf_key_set${mode}(o, k, v));
  porf_store_un_u64(e + 8, porf_pack(v));
  e[17] = 0;
  porf_kept_head(m, o);
  m->entry = e;
  m->flags = e + 16;
  porf_gc_barrier((u32)o, ${TYPES.object});
}
${st}PORF_NOINLINE PORF_CC void porf_key_set${mode}_kept(jsbits o, jsbits k, jsval v) {
  const porf_key_memo* const m = porf_kept_at();
  if (!porf_kept_is(m, o, k)) PORF_TAIL(porf_key_set${mode}_kept, porf_key_set${mode}(o, k, v));
  u8* const e = m->entry;
  if (e == NULL) PORF_TAIL(porf_key_set${mode}_kept, porf_dict_add${mode}(o, k, v));
  if ((m->flags[0] & 9u) != 8u) PORF_TAIL(porf_key_set${mode}_kept, porf_key_set${mode}(o, k, v));
  porf_store_un_u64(e + 8, porf_pack(v));
  m->flags[1] = 0;
  if (porf_gc_type_can_reference(porf_jv_type(v))) porf_gc_barrier((u32)o, ${TYPES.object});
}
` : '').join('')}

static char** porf_argv;
static void porf_init(int argc, char** argv) {
  (void)argc;
  porf_argv = argv;
  porf_arena_map();
  porf_arena_init();
}

`;
};

const DATE_RUNTIME = `// like node, TZ rules and missing zone files are utc
static int porf_tz_ok = -1;
static int porf_tz_known(void) {
  if (porf_tz_ok < 0) {
    const char* tz = getenv("TZ");
    porf_tz_ok = 1;
    if (tz && tz[0]) {
      if (tz[0] == ':') tz++;
      const char* dir = getenv("TZDIR");
      char path[1024], magic[4] = { 0 };
      snprintf(path, sizeof(path), tz[0] == '/' ? "%.0s%s" : "%s/%s", dir && dir[0] ? dir : "/usr/share/zoneinfo", tz);
      FILE* f = fopen(path, "rb");
      porf_tz_ok = (f != NULL && fread(magic, 1, 4, f) == 4 && memcmp(magic, "TZif", 4) == 0) || (!strchr(tz, ',') && !strchr(tz, '/'));
      if (f) fclose(f);
    }
  }
  return porf_tz_ok;
}

// dates count ms and days from march 1st of the year -2000000, so they are never negative and leap days come last in a year
#define PORF_DATE_DAYS 731204468
#define PORF_DATE_MS (PORF_DATE_DAYS * 86400000ll)

// what a time zone has had: offset in ms and text, +0100 (CET)
typedef struct { i32 off; u32 len; char text[48]; } porf_tz_kind;
static porf_tz_kind porf_tz_kinds[32];
static i32 porf_tz_kind_count = 0;

// 5 days and the 16 hours to either side (offsets go up to 15:56), so one entry does for utc and local times.
// no time zone has changed twice within 6.9 days
typedef struct { i64 change; u32 key; u8 before; u8 after; } porf_tz_window;
static porf_tz_window porf_tz_windows[4096];
static i32 porf_tz_epoch = 0;

static PORF_NOINLINE void porf_tz_changed(void) {
  tzset();
  porf_tz_epoch++;
  porf_tz_ok = -1;
  porf_tz_kind_count = 0;
  memset(porf_tz_windows, 0, sizeof(porf_tz_windows));
}

static u8 porf_tz_kind_at(i64 ms) {
  const time_t s = (time_t)(ms / 1000 - PORF_DATE_DAYS * 86400ll);
  const char* name = "UTC";
  porf_tz_kind kind;
  struct tm tm;
  kind.off = 0;
  if (porf_tz_known() && localtime_r(&s, &tm) != NULL) {
    kind.off = (i32)tm.tm_gmtoff * 1000;
    if (tm.tm_zone && tm.tm_zone[0]) name = tm.tm_zone;
  }

  const i32 mins = kind.off / 60000, a = mins < 0 ? -mins : mins, hh = a / 60 % 100, mm = a % 60;
  char* out = kind.text;
  out[0] = mins < 0 ? '-' : '+';
  out[1] = (char)('0' + hh / 10); out[2] = (char)('0' + hh % 10);
  out[3] = (char)('0' + mm / 10); out[4] = (char)('0' + mm % 10);
  out[5] = ' '; out[6] = '(';
  u32 n = 7;
  while (*name && n < 38) out[n++] = *name++;
  out[n++] = ')';
  kind.len = n;

  i32 i = 0;
  while (i < porf_tz_kind_count && (porf_tz_kinds[i].off != kind.off || porf_tz_kinds[i].len != n || memcmp(porf_tz_kinds[i].text, out, n) != 0)) i++;
  if (i == porf_tz_kind_count && i < 31) porf_tz_kind_count++;
  porf_tz_kinds[i] = kind;
  return (u8)i;
}

static PORF_NOINLINE const porf_tz_window* porf_tz_fill(u32 key) {
  const porf_tz_window* prev = &porf_tz_windows[(key - 1) & 4095u];
  const porf_tz_window* next = &porf_tz_windows[(key + 1) & 4095u];
  i64 lo = (i64)key * 432000000 - 57600000, hi = lo + 432000000 + 2 * 57600000;
  porf_tz_window w;
  w.key = key;
  w.before = prev->key == key - 1 ? (lo < prev->change ? prev->before : prev->after) : porf_tz_kind_at(lo);
  w.after = next->key == key + 1 ? (hi < next->change ? next->before : next->after) : porf_tz_kind_at(hi);
  if (w.before != w.after) {
    while (hi - lo > 1000) {
      const i64 mid = lo + (hi - lo) / 2000 * 1000;
      if (porf_tz_kind_at(mid) == w.before) lo = mid;
      else hi = mid;
    }
  }
  w.change = hi;
  porf_tz_windows[key & 4095u] = w;
  return &porf_tz_windows[key & 4095u];
}

static inline const porf_tz_window* porf_tz_window_of(i64 ms) {
  const u32 key = (u32)((u64)ms / 432000000u);
  const porf_tz_window* w = &porf_tz_windows[key & 4095u];
  return w->key == key ? w : porf_tz_fill(key);
}

// the same for the same time and porf_tz_epoch, so what several getters of a date need is looked up once
static PORF_NOINLINE __attribute__((const)) i64 porf_local_ms(i64 ms, i32 epoch) {
  (void)epoch;
  const porf_tz_window* w = porf_tz_window_of(ms);
  return ms + porf_tz_kinds[ms < w->change ? w->before : w->after].off;
}

// times of dates in ms since PORF_DATE_MS before 1970, anything for NaN
static inline u64 porf_date_ms(f64 t) { return (u64)((t == t ? (i64)t : 0) + PORF_DATE_MS); }
static inline u64 porf_date_local_ms(f64 t) { return (u64)porf_local_ms((i64)porf_date_ms(t), porf_tz_epoch); }
static inline f64 porf_local_time(f64 t) { return t != t ? t : (f64)((i64)porf_date_local_ms(t) - PORF_DATE_MS); }

// the time value of a local time: the earlier of two instants, the offset before a skipped hour
static f64 porf_utc_time(f64 t) {
  if (!(fabs(t) < 8.65e15)) return NAN;
  const i64 ms = (i64)t + PORF_DATE_MS;
  const porf_tz_window* w = porf_tz_window_of(ms);
  const i32 before = porf_tz_kinds[w->before].off, after = porf_tz_kinds[w->after].off;
  return t - (ms - before < w->change || ms - after < w->change ? before : after);
}

static inline u32 porf_date_day(f64 t) { return (u32)(porf_date_ms(t) / 86400000u); }
static inline u32 porf_date_weekday(u32 day) { return (day + 3) % 7; }

// month from 0, date from 1. cassio neri and lorenz schneider, euclidean affine functions
typedef struct { i32 year; i32 month; i32 date; } porf_ymd;
static inline porf_ymd porf_date_ymd(u32 day) {
  const u32 n = 4 * day + 3, century = n / 146097, rest = n % 146097 | 3;
  const u64 p = 2939745ull * rest;
  const u32 yday = (u32)p / 2939745 / 4, m = 2141 * yday + 197913;
  const i32 next = yday >= 306;
  porf_ymd out;
  out.year = (i32)(100 * century + (u32)(p >> 32)) - 2000000 + next;
  out.month = (i32)(m >> 16) - 1 - (next ? 12 : 0);
  out.date = (i32)((m & 0xffff) / 2141) + 1;
  return out;
}

// the getters, for local time or utc
${[ [ 'fullyear', 'porf_date_ymd((u32)(ms / 86400000u)).year' ], [ 'month', 'porf_date_ymd((u32)(ms / 86400000u)).month' ], [ 'date', 'porf_date_ymd((u32)(ms / 86400000u)).date' ],
    [ 'day', 'porf_date_weekday((u32)(ms / 86400000u))' ], [ 'hours', '(u32)(ms % 86400000u) / 3600000u' ], [ 'minutes', '(u32)(ms % 3600000u) / 60000u' ], [ 'seconds', '(u32)(ms % 60000u) / 1000u' ], [ 'milliseconds', 'ms % 1000u' ] ].map(([ x, y ]) => `static inline f64 porf_get_${x}(f64 t, i32 local) {
  const u64 ms = local ? porf_date_local_ms(t) : porf_date_ms(t);
  return t == t ? (f64)(${y}) : t;
}`).join('\n')}

// ToIntegerOrInfinity
static inline f64 porf_date_whole(f64 x) { return fabs(x) < 9e15 ? (f64)(i64)x : x; }

// MakeDay, NaN for years and months out of any range as in v8
static f64 porf_make_day(f64 year, f64 month, f64 date) {
  if (!(fabs(year) <= 1e6 && fabs(month) <= 1e7 && fabs(date) < INFINITY)) return NAN;
  const u32 months = (u32)(((i32)year + 2000000) * 12 + (i32)month - 2), y = months / 12;
  const u32 day = 365 * y + y / 4 - y / 100 + y / 400 + (153 * (months % 12) + 2) / 5;
  return (f64)((i32)day - PORF_DATE_DAYS) + porf_date_whole(date) - 1.0;
}

static f64 porf_make_time(f64 h, f64 m, f64 s, f64 ms) {
  if (!(fabs(h) < INFINITY && fabs(m) < INFINITY && fabs(s) < INFINITY && fabs(ms) < INFINITY)) return NAN;
  return ((porf_date_whole(h) * 3600000.0 + porf_date_whole(m) * 60000.0) + porf_date_whole(s) * 1000.0) + porf_date_whole(ms);
}

// MakeDate(MakeDay(MakeFullYear(y), m, dt), MakeTime(h, min, s, ms))
static f64 porf_make_date(f64 y, f64 m, f64 dt, f64 h, f64 min, f64 s, f64 ms) {
  y = porf_date_whole(y);
  if (y >= 0.0 && y <= 99.0) y += 1900.0;
  return porf_make_day(y, m, dt) * 86400000.0 + porf_make_time(h, min, s, ms);
}

static inline f64 porf_time_clip(f64 t) { return fabs(t) <= 8.64e15 ? (f64)(i64)t : NAN; }

static inline f64 porf_date_now(void) {
  struct timespec now;
  clock_gettime(CLOCK_REALTIME, &now);
  return (f64)now.tv_sec * 1000.0 + (f64)(now.tv_nsec / 1000000);
}

static inline jsbits porf_date_new(f64 t) {
  const u32 p = porf_alloc(8, ${TYPES.date});
  *(f64*)(MEM + p) = t;
  return JV_PATTERN | ${TYPES.date}ull << 43 | p;
}

// two digits, the first one in the low byte
static inline u32 porf_date_2(u32 n) { return (n << 8) - 2559u * (n * 103u >> 10) + 0x3030u; }
// HH:MM:SS
static inline u64 porf_date_clock(u32 s) {
  return ((u64)(porf_date_2(s % 60) << 8 | (u32)':') << 40) | ((u64)(porf_date_2(s / 60 % 60) << 8 | (u32)':') << 16) | porf_date_2(s / 3600);
}
// both may write a byte more
static inline char* porf_date_put_2(char* p, u32 n, char end) {
  const u32 w = porf_date_2(n) | (u32)end << 16;
  memcpy(p, &w, 4);
  return p + 3;
}
static inline char* porf_date_put_time(char* p, u64 ms, char end) {
  const u64 w = porf_date_clock((u32)(ms % 86400000u) / 1000);
  memcpy(p, &w, 8);
  p[8] = end;
  return p + 9;
}
// 4 to 6 digits
static char* porf_date_put_year(char* p, i32 year) {
  if (year < 0) {
    *p++ = '-';
    year = -year;
  }
  if (year > 9999) {
    if (year > 99999) *p++ = (char)('0' + year / 100000);
    *p++ = (char)('0' + year / 10000 % 10);
    year %= 10000;
  }
  const u32 w = porf_date_2((u32)year / 100) | porf_date_2((u32)year % 100) << 16;
  memcpy(p, &w, 4);
  return p + 4;
}

// local time: 1 DateString, 2 TimeString and TimeZoneString, 3 all. Tue Dec 29 2026 09:06:41 GMT+0100 (CET)
static jsval porf_date_text(f64 tv, i32 parts) {
  char buf[96];
  char* p = buf;
  const i64 utc = (i64)tv + PORF_DATE_MS;
  const porf_tz_window* w = porf_tz_window_of(utc);
  const porf_tz_kind* kind = &porf_tz_kinds[utc < w->change ? w->before : w->after];
  const u64 ms = (u64)(utc + kind->off);
  if (parts & 1) {
    const u32 day = (u32)(ms / 86400000u);
    const porf_ymd d = porf_date_ymd(day);
    memcpy(p, &"Sun Mon Tue Wed Thu Fri Sat "[porf_date_weekday(day) * 4], 4);
    memcpy(p + 4, &"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec "[d.month * 4], 4);
    p = porf_date_put_2(p + 8, (u32)d.date, ' ');
    p = porf_date_put_year(p, d.year);
  }
  if (parts == 3) *p++ = ' ';
  if (parts & 2) {
    p = porf_date_put_time(p, ms, ' ');
    memcpy(p, "GMT", 3);
    memcpy(p + 3, kind->text, 48);
    p += 3 + kind->len;
  }
  return porf_bstr_of(buf, (u32)(p - buf));
}

// Tue, 29 Dec 2026 08:06:41 GMT
static jsval porf_date_utc_text(f64 t) {
  char buf[64];
  const u32 day = porf_date_day(t);
  const porf_ymd d = porf_date_ymd(day);
  memcpy(buf, &"Sun,Mon,Tue,Wed,Thu,Fri,Sat,"[porf_date_weekday(day) * 4], 4);
  buf[4] = ' ';
  char* p = porf_date_put_2(buf + 5, (u32)d.date, ' ');
  memcpy(p, &"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec "[d.month * 4], 4);
  p = porf_date_put_year(p + 4, d.year);
  *p++ = ' ';
  p = porf_date_put_time(p, porf_date_ms(t), ' ');
  memcpy(p, "GMT", 3);
  return porf_bstr_of(buf, (u32)(p + 3 - buf));
}

// 2026-12-29T08:06:41.123Z
static char* porf_date_put_iso(char* p, f64 t) {
  const u64 ms = porf_date_ms(t);
  const u32 day = (u32)(ms / 86400000u), rest = (u32)(ms % 86400000u), s = rest / 1000, m = s / 60;
  const porf_ymd d = porf_date_ymd(day);
  u32 year = (u32)d.year;
  if (year > 9999) {
    // -000001 or +010000
    *p++ = d.year < 0 ? '-' : '+';
    if (d.year < 0) year = 0u - year;
    const u32 w = porf_date_2(year / 10000);
    memcpy(p, &w, 4);
    p += 2;
    year %= 10000;
  }
  const u64 a = (u64)'-' << 56 | (u64)porf_date_2((u32)d.month + 1) << 40 | (u64)'-' << 32 | porf_date_2(year % 100) << 16 | porf_date_2(year / 100);
  const u64 b = (u64)porf_date_2(m % 60) << 48 | (u64)':' << 40 | (u64)porf_date_2(m / 60) << 24 | (u32)'T' << 16 | porf_date_2((u32)d.date);
  const u32 sss = rest % 1000;
  const u64 c = (u64)'Z' << 56 | (u64)porf_date_2(sss % 100) << 40 | (u64)('0' + sss / 100) << 32 | (u32)'.' << 24 | porf_date_2(s % 60) << 8 | (u32)':';
  memcpy(p, &a, 8);
  memcpy(p + 8, &b, 8);
  memcpy(p + 16, &c, 8);
  return p + 24;
}
static inline jsval porf_date_iso_text(f64 t) {
  char buf[32];
  return porf_bstr_of(buf, (u32)(porf_date_put_iso(buf, t) - buf));
}

static const char porf_month_names[12][10] = { "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December" };
static const char porf_day_names[7][10] = { "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday" };

// a date in the years 1 to 9999 by a plan of up to 60 bytes (see intl.js): below 32 a field, all others are text
static jsval porf_date_format(u32 plan, f64 t, f64 offset) {
  const u64 ms = porf_date_ms(t + offset);
  const u32 day = (u32)(ms / 86400000u), rest = (u32)(ms % 86400000u), s = rest / 1000, h = s / 3600;
  const porf_ymd d = porf_date_ymd(day);
  // each once as it is and once with two digits
  const u32 fields[9] = { (u32)d.year, (u32)d.month + 1, (u32)d.date, h, h % 12 == 0 ? 12 : h % 12, h % 12, h == 0 ? 24 : h, s / 60 % 60, s % 60 };
  char buf[640];
  char* p = buf;
  const u8* at = MEM + plan + 4;
  for (const u8* end = at + *(u32*)(MEM + plan); at < end; at++) {
    const u32 c = *at;
    if (c >= 32) {
      *p++ = (char)c;
    } else if (c < 19) {
      u32 n = fields[(c - 1) >> 1];
      if (c <= 2) {
        if (c == 1 && n > 99) {
          if (n > 999) *p++ = (char)('0' + n / 1000);
          *p++ = (char)('0' + n / 100 % 10);
          p[0] = (char)('0' + n / 10 % 10);
          p[1] = (char)('0' + n % 10);
          p += 2;
          continue;
        }
        n %= 100;
      }
      const u32 w = porf_date_2(n);
      if ((c & 1) && n < 10) {
        *p++ = (char)(w >> 8);
      } else {
        p[0] = (char)w;
        p[1] = (char)(w >> 8);
        p += 2;
      }
    } else if (c < 22) {
      const u32 sss = rest % 1000, w = porf_date_2(sss % 100);
      p[0] = (char)('0' + sss / 100);
      p[1] = (char)w;
      p[2] = (char)(w >> 8);
      p += c - 18;
    } else if (c < 28) {
      const char* name = c < 25 ? porf_month_names[d.month] : porf_day_names[porf_date_weekday(day)];
      const u32 kind = (c - 22) % 3;
      if (kind == 0) while (*name) *p++ = *name++;
      else {
        memcpy(p, name, 3);
        p += kind == 1 ? 3 : 1;
      }
    } else {
      // am and pm
      memcpy(p, &"AM  PM  am  pm  a.m.p.m."[(c - 28) * 8 + (h < 12 ? 0 : 4)], 4);
      p += c == 30 ? 4 : 2;
    }
  }
  return porf_bstr_of(buf, (u32)(p - buf));
}

// n digits, -1 when there are fewer
static i32 porf_date_digits(const u8** at, const u8* end, i32 n) {
  const u8* p = *at;
  i32 out = 0;
  if (end - p < n) return -1;
  for (; n > 0; n--) {
    const u32 d = *p++ - (u32)'0';
    if (d > 9) return -1;
    out = out * 10 + (i32)d;
  }
  *at = p;
  return out;
}

// YYYY[-MM[-DD]][THH:mm[:ss[.sss]][Z|+HH:mm|-HH:mm]], expanded years are +YYYYYY or -YYYYYY. NaN for all else
static f64 porf_date_parse_iso(u32 str) {
  const u8* p = MEM + str + 4;
  const u8* end = p + *(u32*)(MEM + str);
  i32 year, month = 1, date = 1, h = 0, m = 0, s = 0, ms = 0;
  if (p == end) return NAN;
  const u8 sign = *p;
  if (sign == '+' || sign == '-') {
    p++;
    year = porf_date_digits(&p, end, 6);
    if (year < 0 || (sign == '-' && year == 0)) return NAN;
    if (sign == '-') year = -year;
  } else {
    year = porf_date_digits(&p, end, 4);
    if (year < 0) return NAN;
  }

  // YYYY/MM/DD is a common local time variant
  const u8 sep = p < end ? *p : 0;
  i32 local = sep == '/';
  if (sep == '-' || sep == '/') {
    p++;
    month = porf_date_digits(&p, end, 2);
    if (p < end && *p == sep) {
      p++;
      date = porf_date_digits(&p, end, 2);
    }
    if (month < 1 || month > 12 || date < 1 || date > 31) return NAN;
  }

  if (p + 1 < end && (*p == 'T' || *p == 't' || (*p == ' ' && p[1] >= '0' && p[1] <= '9'))) {
    // date-time forms without an offset are local time
    local = 1;
    p++;
    h = porf_date_digits(&p, end, 2);
    if (h < 0 || p == end || *p++ != ':') return NAN;
    m = porf_date_digits(&p, end, 2);
    if (m < 0) return NAN;
    if (p < end && *p == ':') {
      p++;
      s = porf_date_digits(&p, end, 2);
      if (s < 0) return NAN;
      if (p < end && *p == '.') {
        // any number of fraction digits, only milliseconds count
        const u8* start = ++p;
        for (i32 scale = 100; p < end && *p >= '0' && *p <= '9'; p++, scale /= 10) ms += (*p - '0') * scale;
        if (p == start) return NAN;
      }
    }
    if (h > 24 || m > 59 || s > 59 || (h == 24 && m + s + ms > 0)) return NAN;

    if (p < end && (*p == 'Z' || *p == 'z')) {
      local = 0;
      p++;
    } else if (p < end && (*p == '+' || *p == '-')) {
      // +HH:mm, +HHmm or +HH
      const i32 west = *p++ == '-';
      const i32 zone_h = porf_date_digits(&p, end, 2);
      i32 zone_m = 0;
      if (p < end && *p == ':') {
        p++;
        zone_m = porf_date_digits(&p, end, 2);
      } else if (p < end && *p >= '0' && *p <= '9') zone_m = porf_date_digits(&p, end, 2);
      if (zone_h < 0 || zone_h > 23 || zone_m < 0 || zone_m > 59) return NAN;
      m += west ? zone_h * 60 + zone_m : -(zone_h * 60 + zone_m);
      local = 0;
    }
  }
  if (p != end) return NAN;

  f64 t = porf_make_day(year, month - 1, date) * 86400000.0 + (f64)((h * 60 + m) * 60000 + s * 1000 + ms);
  if (local) t = porf_utc_time(t);
  return porf_time_clip(t);
}

// Europe/Stockholm from TZ or /etc/localtime, empty when unknown
static i32 porf_local_zone_id(char* out, i32 cap) {
  out[0] = 0;
  if (!porf_tz_known()) return 0;
  const char* tz = getenv("TZ");
  char buf[512];
  if (tz) {
    if (tz[0] == ':') tz++;
    if (!tz[0]) tz = "UTC";
  } else {
    const ssize_t n = readlink("/etc/localtime", buf, sizeof(buf) - 1);
    if (n <= 0) return 0;
    buf[n] = 0;
    tz = buf;
  }
  const char* z = strstr(tz, "zoneinfo/");
  if (z) tz = z + 9;
  if (tz[0] == '/' || tz[0] == '.') return 0;
  const i32 n = (i32)strlen(tz);
  if (n == 0 || n >= cap) return 0;
  memcpy(out, tz, (size_t)n + 1);
  return n;
}
`;

// what runs user code or built-ins is in promiseCalls
const PROMISE_RUNTIME = (combining, making) => `static void porf_promise_resolve(u32 p, jsval v);
static jsval porf_promise_of(jsval v);
static jsval porf_promise_of_error(jsval reason);
static jsbits porf_promise_then_of(u32 p, u32 ok, u32 error);
static jsbits porf_promise_catch_of(u32 p, jsbits error);
static u32 porf_promise_run(u32 until);
${combining ? `static void porf_promise_element(u32 p, u32 i, jsbits value, u32 state, u32 decides);
static jsval porf_promise_combine(u32 from, u32 decides);
` : ''}\
${making ? 'static jsval porf_promise_made(jsval fn, u32 resolve, u32 reject);\n' : ''}\

static inline u32 porf_promise_new(jsbits result, u32 state) {
  const u32 p = PORF_SMALL(32u, ${TYPES.promise});
  porf_promise* const a = PORF_PROMISE(p);
  a->result = result;
  a->waiting = 0;
  a->state = (u8)state;
  a->handled = 0;
  a->resolved = 0;
  a->job = 0;
  return p;
}

// at the end: what ran makes room when that is half of it
static PORF_NOINLINE void porf_promise_make_room(void) {
  const size_t n = (size_t)(porf_jobs.end - porf_jobs.next), had = (size_t)(porf_jobs.limit - porf_jobs.start), cap = had == 0 ? 64 : n * 2 > had ? had * 2 : had;
  u32* const to = cap == had ? porf_jobs.start : (u32*)malloc(cap * sizeof(u32));
  if (!to) abort();
  if (n != 0) memmove(to, porf_jobs.next, n * sizeof(u32));
  if (cap != had) free(porf_jobs.start);
  porf_jobs.start = porf_jobs.next = to;
  porf_jobs.end = to + n;
  porf_jobs.limit = to + cap;
}
// clang for ARM saves registers below the stack when such a function needs many itself
static PORF_RARE void porf_promise_more_jobs(void) { porf_promise_make_room(); }
static inline void porf_promise_enqueue(u32 job) {
  if (__builtin_expect(porf_jobs.end == porf_jobs.limit, 0)) porf_promise_more_jobs();
  *porf_jobs.end++ = job;
}

// what the job waited for was settled
static inline void porf_promise_queue(u32 job, jsbits value, u32 state) {
  porf_promise* const a = PORF_PROMISE(job);
${combining ? `  if (a->job >= PORF_JOB_ELEMENT) {
    porf_promise_element(a->handler, (u32)a->result, value, state, a->job & 3u);
    return;
  }
` : ''}\
  if (a->job == PORF_JOB_CORO) a->state = (u8)state;
  else if (state == 2u) {
    a->handler = (u32)a->result;
    if (a->handler == 0) a->job = PORF_JOB_REJECT;
  }
  a->result = value;
  porf_promise_enqueue(job);
}

// they stay the promise's own until all know: what allSettled makes for one can collect
static PORF_NOINLINE void porf_promise_tell(u32 p, u32 last, jsbits value, u32 state) {
  for (u32 job = PORF_PROMISE(last)->next;;) {
    const u32 next = PORF_PROMISE(job)->next;
    porf_promise_queue(job, value, state);
    if (job == last) break;
    job = next;
  }
  PORF_PROMISE(p)->waiting = 0;
}
static inline void porf_promise_settle(u32 p, jsbits value, u32 state) {
  porf_promise* const a = PORF_PROMISE(p);
  const u32 last = a->waiting;
  a->result = value;
  a->state = (u8)state;
  if ((u32)value >= porf_heap_base) porf_gc_card_fast(p);
  if (last != 0) porf_promise_tell(p, last, value, state);
}

static PORF_NOINLINE void porf_promise_grow_unhandled(void) {
  u32 len = 0;
  for (u32 i = porf_promise_unhandled_head; i < porf_promise_unhandled_len; i++) if (!PORF_PROMISE(porf_promise_unhandled[i])->handled) porf_promise_unhandled[len++] = porf_promise_unhandled[i];
  porf_promise_unhandled_head = 0;
  porf_promise_unhandled_len = len;
  if (len * 2u < porf_promise_unhandled_cap) return;
  porf_promise_unhandled_cap = porf_promise_unhandled_cap == 0 ? 16u : porf_promise_unhandled_cap * 2u;
  porf_promise_unhandled = (u32*)realloc(porf_promise_unhandled, (size_t)porf_promise_unhandled_cap * sizeof(u32));
  if (!porf_promise_unhandled) abort();
}
static void porf_promise_reject(u32 p, jsbits reason) {
  if (!PORF_PROMISE(p)->handled) {
    if (porf_promise_unhandled_len == porf_promise_unhandled_cap) porf_promise_grow_unhandled();
    porf_promise_unhandled[porf_promise_unhandled_len++] = p;
  }
  porf_promise_settle(p, reason, 2);
}
// calls of the functions new Promise hands out where f is known to be one. v: no thenable for fulfill
static inline u32 porf_promise_unused(u32 f) {
  const u32 p = *(u32*)(MEM + f + 4);
  if (PORF_PROMISE(p)->resolved) return 0;
  PORF_PROMISE(p)->resolved = 1;
  return p;
}
static void porf_promise_fulfill_by(u32 f, jsbits v) {
  const u32 p = porf_promise_unused(f);
  if (p != 0) porf_promise_settle(p, v, 1);
}
static void porf_promise_resolve_by(u32 f, jsbits v) {
  const u32 p = porf_promise_unused(f);
  if (p != 0) porf_promise_resolve(p, porf_unpack(v));
}
static void porf_promise_reject_by(u32 f, jsbits v) {
  const u32 p = porf_promise_unused(f);
  if (p != 0) porf_promise_reject(p, v);
}
// the oldest rejected promise nobody handled, 0 when there is none left
static u32 porf_promise_take_unhandled(void) {
  while (porf_promise_unhandled_head < porf_promise_unhandled_len) {
    const u32 p = porf_promise_unhandled[porf_promise_unhandled_head++];
    if (!PORF_PROMISE(p)->handled) return p;
  }
  porf_promise_unhandled_head = porf_promise_unhandled_len = 0;
  return 0;
}
static void porf_promise_handle(u32 p) {
  porf_promise* const a = PORF_PROMISE(p);
  if (a->state == 2u && !a->handled && porf_promise_unhandled_len > porf_promise_unhandled_head && porf_promise_unhandled[porf_promise_unhandled_len - 1u] == p) porf_promise_unhandled_len--;
  a->handled = 1;
}

// an async function that would be the next to run after waiting need not wait: when nothing but the jobs run after it,
// none of them is queued and what this points to is 0
static const u8 porf_always = 0;
static const u8 porf_never = 1;
static const u8* porf_direct = &porf_never;
static inline i32 porf_goes_on(const u8* direct) { return *direct == 0 && porf_jobs.next == porf_jobs.end; }
// what is awaited turned into its value, 0 while it has none
static inline i32 porf_promise_ready(jsbits* value) {
  if (!PORF_IS(*value, ${TYPES.promise})) return 1;
  porf_promise* const a = PORF_PROMISE((u32)*value);
  if (a->state == 0) return 0;
  porf_promise_handle((u32)*value);
  if (a->state == 2u) porf_throw(porf_unpack(a->result));
  *value = a->result;
  return 1;
}

static inline void porf_promise_attach(u32 p, u32 job) {
  porf_promise* const a = PORF_PROMISE(p);
  if (a->state != 0) {
    porf_promise_handle(p);
    porf_promise_queue(job, a->result, a->state);
    return;
  }
  a->handled = 1;
  if (a->waiting == 0) PORF_PROMISE(job)->next = job;
  else {
    porf_promise* const last = PORF_PROMISE(a->waiting);
    PORF_PROMISE(job)->next = last->next;
    last->next = job;
  }
  a->waiting = job;
  porf_gc_card_fast(p);
}

// a job for when a promise is settled. ok, error: functions, 0 for none
static inline u32 porf_promise_after(u32 of, u32 ok, u32 error, u32 job) {
  const i32 ready = PORF_PROMISE(of)->state == 1u;
  const u32 p = porf_promise_new(ready ? PORF_PROMISE(of)->result : error == 0 ? 0 : porf_pack(porf_box_ptr(error, ${TYPES.function})), 0);
  porf_promise* const a = PORF_PROMISE(p);
  a->job = (u8)job;
  a->context = porf_async_context;
  a->handler = ok;
  if (ready) porf_promise_enqueue(p);
    else porf_promise_attach(of, p);
  return p;
}
static inline u32 porf_promise_handler(jsval f) { return porf_jv_is(f, ${TYPES.function}) ? porf_jv_ptr(f) : 0; }
static inline jsval porf_promise_given(u32 f) { return f == 0 ? JV_UNDEFINED : porf_box_ptr(f, ${TYPES.function}); }
// any other value is as good as fulfilled
static jsval porf_promise_then(jsval value, jsval ok, jsval error, u32 job) {
  const u32 of = porf_jv_is(value, ${TYPES.promise}) ? porf_jv_ptr(value) : porf_promise_new(porf_pack(value), 1);
  return porf_box((f64)porf_promise_after(of, porf_promise_handler(ok), porf_promise_handler(error), job), ${TYPES.promise});
}
static void porf_promise_microtask(jsval callback, jsval error) {
  const jsbits bits = porf_pack(error);
  const u32 p = porf_promise_new(bits, 0);
  porf_promise* const a = PORF_PROMISE(p);
  a->job = PORF_JOB_MICROTASK;
  a->context = porf_async_context;
  a->handler = porf_jv_ptr(callback);
  porf_promise_enqueue(p);
}
// p gets settled like another promise
static void porf_promise_follow(u32 p, u32 other) {
  porf_promise* const a = PORF_PROMISE(p);
  a->result = 0;
  a->job = PORF_JOB_THEN;
  a->context = porf_async_context;
  a->handler = 0;
  porf_gc_card_fast(p);
  porf_promise_attach(other, p);
}
// then: 0 for the one of all promises
static void porf_promise_queue_thenable(u32 p, jsval value, u32 then) {
  porf_promise* const a = PORF_PROMISE(p);
  a->result = porf_pack(value);
  a->job = PORF_JOB_THENABLE;
  a->context = porf_async_context;
  a->handler = then;
  porf_gc_card_fast(p);
  porf_promise_enqueue(p);
}

`;

const CORO_RUNTIME = promises => `// record: header, frame, args. a generator is its record
typedef struct porf_coro_call {
${promises ? `  porf_promise job;       // of an async function waiting for a promise
` : ''}\
  jsval callee;
  jsval thisv;
  jsval newtv;
  jsval result;
  jsval channel;          // value (or thrown exception) crossing the boundary
  jsval iter_open;        // porf_iter_open inside it
  jsval caller_iter_open;
  struct porf_coro_call* parent;
  u32 heap;               // block offset in the GC heap, 0 while on the C stack
  u32 idx;
  u32 env;
  u32 frame_size;
  i32 argc;
  i32 state;              // 0 idle, 1 running, 2 suspended, 3 done
  i32 resume;             // suspend point to re-enter at, 0 = start
  i32 throw_pending;      // resume delivers channel as a throw at the suspend point
  i32 raw;                // channel is an iterator result to pass through as-is
  i32 awaiting;           // suspended at an await (channel is its promise), not a yield
  i32 caller_iter_base;
  u32 requests;           // async generators: 0 idle, 1 running, or an array of requests to run next
} porf_coro_call;
#define PORF_CORO_HDR ((u32)((sizeof(porf_coro_call) + 7u) & ~7u))
#define PORF_CORO_BYTES(frame, argc) (PORF_CORO_HDR + (frame) + (u32)(argc) * 8u)

static porf_coro_call* porf_coro_cur = 0;
#define PORF_CORO_RETURN porf_box(0.0, ${TYPES.__porffor_generator})
static i32 porf_coro_mode = 0;
static jsval porf_coro_dispatch(porf_coro_call* call);
static u32 porf_coro_frame_bytes(u32 idx);
#ifndef PORF_GC_KIND_CORO
#define PORF_GC_KIND_CORO 247u
#endif

static inline void* porf_coro_frame(porf_coro_call* c) { return (u8*)c + PORF_CORO_HDR; }
static inline jsbits* porf_coro_argv(porf_coro_call* c) { return (jsbits*)((u8*)c + PORF_CORO_HDR + c->frame_size); }
static inline void porf_coro_touch(porf_coro_call* c) { if (c->heap) porf_gc_barrier(c->heap, 0); }

${promises ? `static void porf_coro_await(porf_coro_call* c) {
  c->job.context = porf_async_context;
  if (porf_jv_is(c->channel, ${TYPES.promise})) porf_promise_attach(porf_jv_ptr(c->channel), c->heap);
    else porf_promise_queue(c->heap, porf_pack(c->channel), 1);
}

` : ''}\
static void porf_coro_init(porf_coro_call* c, u32 heap, u32 frame, u32 idx, jsval callee, u32 env, jsval thisv, jsval newtv, i32 argc, jsbits* argv) {
${promises ? `  c->job.job = 0;
` : ''}\
  c->callee = callee;
  c->thisv = thisv;
  c->newtv = newtv;
  c->result = JV_UNDEFINED;
  c->channel = JV_UNDEFINED;
  c->parent = 0;
  c->heap = heap;
  c->idx = idx;
  c->env = env;
  c->frame_size = frame;
  c->argc = argc;
  c->state = 0;
  c->resume = 0;
  c->throw_pending = 0;
  c->raw = 0;
  c->awaiting = 0;
  c->requests = 0;
  c->iter_open = JV_UNDEFINED;
  c->caller_iter_open = JV_UNDEFINED;
  jsbits* a = porf_coro_argv(c);
  for (i32 i = 0; i < argc; i++) a[i] = argv[i];
}

static porf_coro_call* porf_coro_alloc(u32 kind, u32 frame, i32 argc) {
  const u32 p = porf_alloc(PORF_CORO_BYTES(frame, argc), kind);
#if PORF_GC_ENABLED
  porf_gc_set_kind((i32)p, kind);
#endif
  porf_coro_call* c = (porf_coro_call*)(MEM + p);
  c->heap = p;
  return c;
}

static void porf_coro_finish(porf_coro_call* c) {
  c->state = 3;
  c->resume = 0;
}

// yield* gets throw/return as values, porf_yield_mode says which
static inline jsval porf_coro_received(porf_coro_call* c, i32 delegate) {
  c->resume = 0;
  if (c->throw_pending) {
    c->throw_pending = 0;
    if (!delegate) porf_throw(c->channel);
    porf_coro_mode = porf_jv_eq(c->channel, PORF_CORO_RETURN) ? 2 : 1;
    return porf_coro_mode == 2 ? c->result : c->channel;
  }
  porf_coro_mode = 0;
  return c->channel;
}

// @file gc
#if PORF_GC_ENABLED
static void porf_coro_gc_scan(porf_coro_call* call) {
${promises ? `  if (call->job.job != 0) {
    porf_gc_mark_jsbits(call->job.result);
    porf_gc_mark_jsbits(call->job.context);
    if (call->job.waiting != 0) porf_gc_mark_js((f64)call->job.waiting, ${TYPES.promise});
  }
` : ''}\
  porf_gc_mark_js(porf_gc_val(call->callee), porf_jv_type(call->callee));
  porf_gc_mark_js(porf_gc_val(call->thisv), porf_jv_type(call->thisv));
  porf_gc_mark_js(porf_gc_val(call->newtv), porf_jv_type(call->newtv));
  porf_gc_mark_js(porf_gc_val(call->result), porf_jv_type(call->result));
  porf_gc_mark_js(porf_gc_val(call->channel), porf_jv_type(call->channel));
  porf_gc_mark_js(porf_gc_val(call->iter_open), porf_jv_type(call->iter_open));
  if (call->state == 1) porf_gc_mark_js(porf_gc_val(call->caller_iter_open), porf_jv_type(call->caller_iter_open));
  if (call->requests > 1) porf_gc_mark_js((f64)call->requests, ${TYPES.array});
  const jsbits* argv = porf_coro_argv(call);
  for (i32 i = 0; i < call->argc; i++) porf_gc_mark_jsbits(argv[i]);
  if (call->state == 2) {
    const u8* frame = (const u8*)porf_coro_frame(call);
    porf_gc_cons_scan_range((const u64*)frame, (const u64*)(frame + call->frame_size));
  }
}
#endif
// @file

static void porf_coro_restore_caller(porf_coro_call* c) {
  porf_coro_cur = c->parent;
  c->iter_open = porf_iter_open;
  porf_iter_open = c->caller_iter_open;
  porf_iter_base = c->caller_iter_base;
  porf_coro_touch(c);
}

static i32 porf_coro_run(porf_coro_call* c) {
  c->state = 1;
  c->parent = porf_coro_cur;
  porf_coro_cur = c;
  c->caller_iter_open = porf_iter_open;
  c->caller_iter_base = porf_iter_base;
  porf_coro_touch(c);
  porf_iter_open = c->iter_open;
  porf_iter_base = porf_try_depth;
  const jsval r = porf_coro_dispatch(c);
  if (c->resume == 0) c->result = r;
  porf_coro_restore_caller(c);
  c->state = c->resume != 0 ? 2 : 3;
  return c->state == 3;
}

static i32 porf_coro_call_step(porf_coro_call* call, jsval value, i32 is_throw) {
  if (call->state == 0) return porf_coro_run(call);
  if (call->state != 2) porf_unreachable("resume of non-suspended coroutine");
  call->channel = value;
  call->raw = 0;
  call->awaiting = 0;
  call->throw_pending = is_throw;
  porf_coro_touch(call);
  return porf_coro_run(call);
}

static void porf_coro_abort(porf_coro_call* call) {
  porf_coro_restore_caller(call);
  porf_coro_finish(call);
}

static porf_coro_call* porf_coro_promote(porf_coro_call* c) {
  if (c->heap) return c;
  porf_coro_call* h = porf_coro_alloc(PORF_GC_KIND_CORO, c->frame_size, 0);
  const u32 heap = h->heap;
  memcpy(h, c, PORF_CORO_HDR + c->frame_size);
  h->heap = heap;
  h->argc = 0;
  h->parent = 0;
  return h;
}

static i32 porf_yield_mode(void) {
  return porf_coro_mode;
}

`;
