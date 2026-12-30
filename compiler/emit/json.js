// JSON.stringify of objects with a layout: a C function for each, which knows the names and where the values are
import { U, N, S, O, BIG, SYM, ANY, STRING, UNDEF, constOf, int, isBot, isTyped, join, withFlags } from '../analyze/value.js';
import { SIZE, CTYPE } from './layout.js';
import { C } from './c.js';

// how far after json_end the text can get, when a function is called and when it returns
const SPARE = 1024, CALLED = 128, RETURNED = 512;
const runtime = tooLong => `
// JSON text is put together outside the heap. wide characters are a 2, their number, then themselves
typedef struct { u64 more, space; u32 gap_n, gap_more, depth, base; u8 gap[32]; } json_state;
static json_state json; // more: bytes that are no characters
static u8 *json_buf, *json_end; // with ${SPARE} bytes after the end
static u32 *json_stack, json_room;
static COLD u8 *json_grow(u8 *p, u64 n) {
  const u64 at = p - json_buf, size = (at + n) * 2 + 4096;
  if (at + n > 0x7ffff000) ${tooLong}
  json_buf = realloc(json_buf, size + ${SPARE});
  if (!json_buf) abort();
  json_end = json_buf + size;
  return json_buf + at;
}
// where the text of a call begins: after what the calls around it have so far
static NOINLINE u64 json_start(void) {
  u32 k = porf_join_count;
  while (k && !(porf_joins[k - 1].of & 1)) k--;
  const u64 at = k ? porf_joins[k - 1].of & ~1u : 0;
  json.base = json.depth = k ? json.depth : 0;
  json.more = json.gap_n = json.gap_more = 0;
  json.space = JV_UNDEFINED_BITS;
  if (json_buf + at >= json_end) json_grow(json_buf + at, 0);
  return at;
}
static NOINLINE u64 json_finish(u8 *p, u64 at) {
  const u8 *q = json_buf + at;
  const int wide = json.more != 0;
  const u32 n = (u32)(p - q - json.more), s = str_new(n, wide);
  u8 *out = MEM + s + 4;
  if (!wide) memcpy(out, q, n);
  else while (q < p) {
    const u8 *r = memchr(q, 2, p - q);
    const u64 k = (r ? r : p) - q;
    for (u64 i = 0; i < k; i++) ((u16*)out)[i] = q[i];
    out += k * 2; q += k;
    if (r) { u32 m; memcpy(&m, q + 1, 4); memcpy(out, q + 5, m * 2); out += m * 2; q += 5 + m * 2; }
  }
  if (!at && json_end - json_buf > 1 << 22) { free(json_buf); json_buf = json_end = 0; }
  return STR_B(s, wide);
}
static u8 *json_put(u8 *p, const char *s, u32 n) {
  if (UNLIKELY((i64)n > json_end - p)) p = json_grow(p, n);
  memcpy(p, s, n);
  return p + n;
}
// bytes that are no plain characters, the lowest is always right
#define JSON_ODD(x) (((((x) - 0x2020202020202020ull) & ~(x)) | ((((x) ^ 0x2222222222222222ull) - 0x0101010101010101ull) & ~((x) ^ 0x2222222222222222ull)) | ((((x) ^ 0x5C5C5C5C5C5C5C5Cull) - 0x0101010101010101ull) & ~((x) ^ 0x5C5C5C5C5C5C5C5Cull))) & 0x8080808080808080ull)
static u8 *json_escape(u8 *p, u32 c) {
  *p++ = '\\\\';
  if (c == '"' || c == '\\\\') *p++ = c;
    else if (c >= 8 && c <= 13 && c != 11) *p++ = "btn.fr"[c - 8];
    else { memcpy(p, "u00", 3); p[3] = '0' + (c >> 4); p[4] = "0123456789abcdef"[c & 15]; p += 5; }
  return p;
}
static u8 *json_wide(u8 *p, u64 s) {
  const u32 n = SLEN(s);
  if (UNLIKELY((i64)n * 2 + 16 > json_end - p)) p = json_grow(p, (u64)n * 2 + 16);
  const u64 head = p - json_buf;
  *p = 2; p += 5;
  for (u32 i = 0; i < n; i++) {
    const u16 c = str_unit(s, i);
    if (c >= 0x20 && c != '"' && c != '\\\\' && (c & 0xF800) != 0xD800) { memcpy(p, &c, 2); p += 2; continue; }
    if ((c & 0xFC00) == 0xD800 && i + 1 < n && (str_unit(s, i + 1) & 0xFC00) == 0xDC00) { memcpy(p, SCHARS(s) + i * 2, 4); p += 4; i++; continue; }
    u8 e[8];
    u32 k = 6;
    if (c < 0x80) k = (u32)(json_escape(e, c) - e);
      else { e[0] = '\\\\'; e[1] = 'u'; for (u32 j = 0; j < 4; j++) e[2 + j] = "0123456789abcdef"[c >> (12 - j * 4) & 15]; }
    if (UNLIKELY((i64)(n - i) * 2 + 32 > json_end - p)) p = json_grow(p, (u64)(n - i) * 2 + 32);
    for (u32 j = 0; j < k; j++, p += 2) { const u16 u = e[j]; memcpy(p, &u, 2); }
  }
  const u32 count = (u32)(p - json_buf - head - 5) / 2;
  memcpy(json_buf + head + 1, &count, 4);
  json.more += 5 + (u64)count;
  return p;
}
static NOINLINE u8 *json_long(u8 *p, u64 s) {
  if (SWIDE(s)) return json_wide(p, s);
  const u32 n = SLEN(s);
  const u8 *q = SCHARS(s);
  if (UNLIKELY((i64)n + 16 > json_end - p)) p = json_grow(p, (u64)n + 16);
  for (u32 i = 0; i < n;) {
    const u32 left = n - i;
    u64 x;
    memcpy(&x, q + i, 8);
    memcpy(p, &x, 8);
    u64 odd = JSON_ODD(x);
    if (left < 8) odd &= (1ull << left * 8) - 1;
    const u32 k = odd ? __builtin_ctzll(odd) >> 3 : left < 8 ? left : 8;
    p += k; i += k;
    if (LIKELY(!odd)) continue;
    if (UNLIKELY((i64)(n - i) + 24 > json_end - p)) p = json_grow(p, (u64)(n - i) + 24);
    p = json_escape(p, q[i++]);
  }
  return p;
}
static inline u8 *json_str(u8 *p, u64 s) {
  const u32 n = SLEN(s);
  if (LIKELY(n <= 16 && !SWIDE(s))) {
    const u8 *q = SCHARS(s);
    u64 a, z, odd;
    memcpy(&a, q, 8);
    memcpy(p, &a, 8);
    odd = JSON_ODD(a);
    if (n < 8) odd &= (1ull << n * 8) - 1;
      else { memcpy(&z, q + n - 8, 8); memcpy(p + n - 8, &z, 8); odd |= JSON_ODD(z); }
    if (LIKELY(!odd)) return p + n;
  }
  return json_long(p, s);
}
static inline u8 *json_bool(u8 *p, int x) { memcpy(p, x ? "true\\0\\0\\0" : "false\\0\\0", 8); return p + 5 - x; }
static inline u8 *json_int(u8 *p, int x) {
  const u32 v = x < 0 ? -(u32)x : (u32)x;
  *p = '-'; p += x < 0;
  if (UNLIKELY(v >= 100000000)) return porf_write_u32(p, v);
  // halves, pairs, then digits, the first one lowest
  u64 a = v / 10000 | (u64)(v % 10000) << 32, q = a * 5243 >> 19 & 0x7F0000007Full;
  a = q | (a - q * 100) << 16;
  q = a * 103 >> 10 & 0xF000F000F000Full;
  a = q | (a - q * 10) << 8;
  const u32 zeros = __builtin_ctzll(a | 1ull << 56) >> 3;
  a = (a | 0x3030303030303030ull) >> zeros * 8;
  memcpy(p, &a, 8);
  return p + 8 - zeros;
}
static NOINLINE u8 *json_double(u8 *p, double d) {
  if (d - d != 0) { memcpy(p, "null", 4); return p + 4; }
  return p + porf_num_write((char*)p, d);
}
static inline u8 *json_num(u8 *p, double d) {
  const int x = d > -2e9 && d < 2e9 ? (int)d : 0;
  return LIKELY((double)x == d) ? json_int(p, x) : json_double(p, d);
}
static inline u8 *json_ti(u8 *p, u64 x) { return ISI(x) ? json_int(p, (int)x) : json_num(p, TD(x)); }
// 0 when it is something else
static NOINLINE u8 *json_box(u8 *p, u64 x) {
  if (ISSTR(x)) { *p = '"'; p = json_str(p + 1, x); *p = '"'; return p + 1; }
  if (ISNUM(x)) return json_num(p, UD(x));
  if (ISBOOL(x)) return json_bool(p, (int)(x & 1));
  if (x == NULL_B) { memcpy(p, "null", 4); return p + 4; }
  return 0;
}
// what is JSON already
static u8 *json_raw(u8 *p, u64 s) {
  const u32 n = SLEN(s);
  if (UNLIKELY((i64)n * 2 + 8 > json_end - p)) p = json_grow(p, (u64)n * 2 + 8);
  if (!SWIDE(s) && !(json.gap_more && memchr(SCHARS(s), 2, n))) { memcpy(p, SCHARS(s), n); return p + n; }
  *p = 2; memcpy(p + 1, &n, 4); p += 5;
  for (u32 i = 0; i < n; i++, p += 2) { const u16 c = str_unit(s, i); memcpy(p, &c, 2); }
  json.more += 5 + (u64)n;
  return p;
}
// whether it is inside itself. deep down not always seen the first time around
static inline int json_enter(u32 o) {
  const u32 n = json.depth;
  if (UNLIKELY(n >= json_room)) { json_stack = realloc(json_stack, (json_room = n * 2 + 64) * 4); if (!json_stack) abort(); }
  if (n - json.base < 16 || !(n & (n - 1))) for (u32 i = json.base; i < n; i++) if (json_stack[i] == o) return 1;
  json_stack[n] = o;
  json.depth = n + 1;
  return 0;
}
static void json_gap(u64 x) {
  json.space = x;
  if (ISNUM(x)) { const double d = UD(x); json.gap_n = d >= 10 ? 10 : d >= 1 ? (u32)d : 0; memset(json.gap, ' ', 10); }
  if (!ISSTR(x) || !SLEN(x)) return;
  const u32 n = SLEN(x) < 10 ? SLEN(x) : 10;
  json.gap_n = n;
  if (!SWIDE(x) && !memchr(SCHARS(x), 2, n)) { memcpy(json.gap, SCHARS(x), n); return; }
  json.gap_more = 5 + n; json.gap_n += json.gap_more;
  json.gap[0] = 2; memcpy(json.gap + 1, &n, 4);
  for (u32 i = 0; i < n; i++) { const u16 c = str_unit(x, i); memcpy(json.gap + 5 + i * 2, &c, 2); }
}
static NOINLINE u8 *json_line(u8 *p, u32 level) {
  if (UNLIKELY((i64)level * 32 >= json_end - p)) p = json_grow(p, (u64)level * 32 + 1);
  *p++ = '\\n';
  for (u32 i = 0; i < level; i++) { memcpy(p, json.gap, 32); p += json.gap_n; }
  json.more += (u64)level * json.gap_more;
  return p;
}
`;

const bytesOf = text => {
  const out = [];
  let more = 0;
  for (const part of text.match(/[\0-\xff]+|[^\0-\xff]+/g) ?? []) {
    const n = part.length, wide = part.charCodeAt(0) > 255;
    if (wide) { out.push(2, n & 255, n >> 8 & 255, n >> 16 & 255, n >>> 24); more += 5 + n; }
    for (let i = 0; i < n; i++) { const c = part.charCodeAt(i); out.push(c & 255); if (wide) out.push(c >> 8); }
  }
  return { out, more };
};
const quoted = l => l.map(c => c >= 32 && c < 127 && !'"\\?(){};\'/'.includes(String.fromCharCode(c)) ? String.fromCharCode(c) : '\\' + c.toString(8).padStart(3, '0')).join('');
const absent = (rep, x) => rep === 'ref' ? `${x} == UNDEF` : rep === 'box' ? `${x} == JV_UNDEFINED_BITS` : `${rep === 'f64' ? `BD(${x})` : x} == UNDEF_N`;
const silent = c => c.kind === 'func' || c.kind === 'native' || !!c.bound;
const LINE = '\n'; // a new line is never text, all of those are escaped

// the text of a value or of what is in one. constant text is kept back to be put together
class Writer {
  constructor(b, pretty) { Object.assign(this, { b, pretty, room: CALLED, text: '' }); }

  check() { this.b.line('if (UNLIKELY(p >= json_end)) p = json_grow(p, 0);'); this.room = 0; }
  need(n) { if (this.room + n > SPARE) this.check(); this.room += n; }
  line(s) { this.flush(); this.b.line(s); }
  flush() {
    const { text, b } = this;
    if (!text) return;
    this.text = '';
    for (const part of text.split(/(\n)/)) {
      if (part === LINE) { b.line('p = json_line(p, tlevel + 1);'); this.room = 1; }
      if (part === LINE || !part) continue;
      const { out, more } = bytesOf(part), n = out.length;
      if (more) b.line(`json.more += ${more};`);
      if (n > 128) { b.line(`p = json_put(p, "${quoted(out)}", ${n});`); this.room = 0; continue; }
      const r = n > 8 ? n + 15 & ~15 : n > 4 ? 8 : n > 2 ? 4 : n;
      this.need(r);
      b.line(n === 1 ? `*p++ = ${out[0]};` : `memcpy(p, "${quoted(out)}${'\\000'.repeat(Math.max(r - n - 1, 0))}", ${r}); p += ${n};`);
    }
  }
  choose(test, yes, no) {
    this.line(`if (${test}) {`);
    const { room } = this;
    yes();
    this.flush();
    const after = this.room;
    this.room = room;
    if (no) { this.b.line('} else {'); no(); this.flush(); }
    this.b.line('}');
    this.room = Math.max(this.room, after);
  }
  // code gives 0 when it has no text
  call(code, sure, before, after, other) {
    const { b } = this;
    let back = '';
    if (!sure) {
      this.flush();
      back = `p = json_buf + ${b.temp('const u64', 'p - json_buf')};`;
      if (this.pretty || bytesOf(before).more) back += ` json.more = ${b.temp('const u64', 'json.more')};`;
    }
    this.text += before;
    this.flush();
    if (this.room > CALLED) this.check();
    if (sure) b.line(`p = (u8*)${code};`);
    this.room = RETURNED;
    if (sure) { this.text = after; return; }
    const q = b.temp('u8 *const', `(u8*)${code}`);
    this.choose(q, () => { b.line(`p = ${q};`); this.text = after; }, () => { b.line(back); this.text = other; });
  }

  // other: written instead when it has no text
  value(v, before, after, other, key) {
    const { b } = this, { av, rep } = v, known = b.em.jsonText(av);
    if (known !== null && (known === undefined || constOf(av) || !this.pretty && known.length <= 128)) { this.text += known === undefined ? other : before + known + after; return; }
    this.flush();
    v = { ...v, code: b.temp(CTYPE[rep], v.code) };
    if (av.f & U) return this.choose(absent(rep, v.code), () => { this.text = other; }, () => this.present({ ...v, av: withFlags(av, ~U) }, before, after, other, key));
    this.present(v, before, after, other, key);
  }
  present(v, before, after, other, key) {
    const { b } = this, { em } = b, { av, rep, code } = v, typed = av.o.filter(isTyped), rest = withFlags(av, -1, av.o.filter(x => !isTyped(x)));
    const objects = () => this.call(`${em.jsonSet(typed, this.pretty)}((u64)p, (u32)${code}${this.pretty ? ', tlevel + 1' : ''})`, !typed.some(silent), before, after, other);
    const text = f => {
      if (f & (O | BIG | SYM) || rest.o.length) return this.call(`${em.jsonAny()}((u64)p, ${em.conv({ ...v, av: rest }, 'box')}, ${key}, ${this.pretty ? 'tlevel + 1' : '0'})`, false, before, after, other);
      this.text += before + (f === N ? 'null' : f === S ? '"' : '');
      if (f !== N) {
        this.flush();
        const [ n, call ] = f === S ? [ 16, `json_str(p, ${code})` ] : rep === 'b' ? [ 8, `json_bool(p, ${code})` ] : rep === 'i32' || rep === 'ti' ? [ rep === 'ti' ? 26 : 11, `json_${rep === 'ti' ? 'ti' : 'int'}(p, ${code})` ] : [ 26, rep === 'box' ? `json_box(p, ${code})` : `json_num(p, ${em.conv(v, 'f64')})` ];
        this.need(n);
        b.line(`p = ${call};`);
      }
      this.text += (f === S ? '"' : '') + after;
    };
    if (!typed.length) return rest.f === (S | N) && !rest.o.length ? this.choose(`${code} == NULL_B`, () => text(N), () => text(S)) : text(rest.f);
    if (isBot(rest)) return objects();
    this.choose(rep === 'ref' ? `${code} > 1` : `ISTYPED(${code})`, objects, () => text(rest.f));
  }

  object(c) {
    const { b } = this, { em } = b, { a } = em, line = this.pretty ? LINE : '', colon = this.pretty ? ': ' : ':';
    const list = [];
    for (const name of a.keysOf(c, [], true)) {
      const { v } = b.source(c, name, '(u32)to'), known = em.jsonText(v.av);
      if (known !== undefined) list.push({ name, v, sure: known !== null || !(v.av.f & (U | O | BIG | SYM)) && !v.av.o.some(x => silent(x) || !isTyped(x)) });
    }
    // no comma needs a test when one is always there
    const first = list.findIndex(x => x.sure);
    this.text += '{';
    list.forEach(({ name, v }, k) => {
      const comma = first !== -1 && k > first;
      this.value(v, (comma ? ',' : '') + line + JSON.stringify(name) + colon, comma || k === first ? '' : ',', '', em.str(name));
    });
    if (!list.length) this.text += '}';
      else if (first === -1) this.choose('p[-1] == \',\'', () => { this.b.line('p--;'); this.close('}'); }, () => { this.text = '}'; });
      else this.close('}');
  }
  close(end) {
    if (this.pretty) { this.line('p = json_line(p, tlevel);'); this.room = 1; }
    this.text += end;
  }

  array(c) {
    const { b } = this, { layout } = b, g = layout.group(c.elem), rep = layout.repOf(g), size = SIZE[rep], { av } = c.elem;
    if (isBot(av)) { this.text += '[]'; return; }
    const n = b.temp('const u32', 'LEN(to)');
    // nothing else runs in between
    const simple = !av.o.length && !(av.f & (O | BIG | SYM)), els = simple ? b.temp('const u32', 'ELS(to)') : 'ELS(to)';
    this.text += '[';
    this.flush();
    if (this.room > CALLED) this.check();
    b.line(`for (u32 i = 0; i < ${n}; i++) {`);
    this.room = CALLED;
    const line = this.pretty ? LINE : '', one = () => this.value({ av, rep, code: `M(G${g.id}, ${els}, 8 + i * ${size})` }, line, ',', line + 'null,', 'BD((double)i)');
    if (simple) one(); else this.choose('i < LEN(to)', one, () => { this.text = line + 'null,'; });
    this.flush();
    if (this.room > CALLED) this.check();
    b.line('}');
    this.room = CALLED;
    if (this.pretty) this.choose(n, () => { b.line('p--;'); this.close(''); }); else b.line(`p -= ${n} != 0;`);
    this.text += ']';
  }
}

export default (Body, Emitter) => {
  const E = Emitter.prototype;
  const ON = [ { name: '#p', type: C.u64 }, { name: '#o', type: C.u64 } ], AT = [ ...ON, { name: '#level', type: C.u32 } ];

  // the text when it is always the same, undefined when there is none, null when it depends
  E.jsonText = function (av) {
    const k = constOf(av), [ c ] = av.o, all = this.jsonTexts ??= new Map();
    if (k) return typeof k.v === 'bigint' ? null : JSON.stringify(k.v);
    if (!(av.f & ~(U | SYM)) && av.o.every(silent)) return undefined;
    if (av.f || av.o.length > 1 || !isTyped(c) || c.kind === 'array') return null;
    if (c.kind === 'regexp') return '{}';
    if (all.has(c)) return all.get(c);
    all.set(c, null);
    const out = [];
    for (const name of this.a.keysOf(c, [], true)) {
      const text = this.jsonText(this.a.lookup(c, name));
      if (text === null) return null;
      if (text !== undefined) out.push(JSON.stringify(name) + ':' + text);
    }
    all.set(c, `{${out.join(',')}}`);
    return all.get(c);
  };

  // u8 *(u8 *p, object), pretty ones with their level. 0 for functions
  E.jsonMade = function (pretty) { return this.link.newFunc({ name: '#json', params: pretty ? AT : ON, retType: C.u64 }); };
  E.jsonBody = function (pretty, b, f, before = '', after = '') {
    b.end('');
    const text = [ before, ...b.f.body.map(x => x.text.trim()), after ].filter(Boolean).join('\n'), key = +pretty + text, same = this.jsonSame ??= new Map();
    if (!f && same.has(key)) return same.get(key);
    f ??= this.jsonMade(pretty);
    f.body = [ { text } ];
    same.set(key, f);
    return f;
  };
  E.jsonSet = function (classes, pretty) {
    const of = new Map(classes.map(c => [ c, silent(c) ? null : this.jsonOf(c, pretty) ])), call = f => `\x01F${f.index}\x01`;
    if (new Set(of.values()).size === 1 && of.get(classes[0])) return call(of.get(classes[0]));
    const b = this.scratch({});
    b.dispatch([ ...classes ].sort((x, y) => x.cid - y.cid), '(u32)to', c => ({ text: String(of.get(c)?.index), v: of.get(c) }), f => b.line(f ? `return ${call(f)}(tp, to${pretty ? ', tlevel' : ''});` : 'return 0;'));
    return call(this.jsonBody(pretty, b));
  };
  E.jsonOf = function (c, pretty) {
    const all = (this.jsons ??= [ new Map(), new Map() ])[+pretty];
    let w = all.get(c);
    if (w) { if (!w.done) { w.within = true; w.f ??= this.jsonMade(pretty); } return w.f; }
    all.set(c, w = { f: null, done: false, within: false });
    const b = this.scratch({}), t = new Writer(b, pretty);
    if (c.kind === 'array') t.array(c); else if (c.kind === 'regexp') t.text = '{}'; else t.object(c);
    t.flush();
    if (t.room > RETURNED) t.check();
    w.done = true;
    // every circle comes back to one of these
    const enter = w.within ? `if (UNLIKELY(json_enter((u32)to))) ${b.throwText('TypeError', 'Converting circular structure to JSON')}` : '';
    return w.f = this.jsonBody(pretty, b, w.f, `u8 *p = (u8*)tp;\n${enter}`.trim(), `${w.within ? 'json.depth--;\n' : ''}return (u64)p;`);
  };

  // something without a layout inside
  E.jsonAny = function () {
    return this.helper('#json_any', [ ON[0], { name: '#x', type: C.u64 }, { name: '#key', type: C.u64 }, AT[2] ], C.u64, b => {
      const box = code => ({ av: ANY, rep: 'box', code });
      b.line('u8 *p = (u8*)tp, *q = json_box(p, tx);');
      b.line('if (q || tx == JV_UNDEFINED_BITS) return (u64)q;');
      b.line('const u64 at = p - json_buf; const json_state was = json;');
      b.line('porf_join_enter((u32)((at + 7) & ~7ull) | 1);');
      const r = b.temp('const u64', this.conv(b.builtin('__Porffor_json_inside', [ box('tx'), box('tkey'), box('was.space'), { av: int(0, 2 ** 31 - 1), rep: 'i32', code: '(int)tlevel' } ]), 'box'));
      b.line('porf_join_leave();');
      b.line('json = was; p = json_buf + at;');
      b.line(`return ${r} == JV_UNDEFINED_BITS ? 0 : (u64)json_raw(p, ${r});`);
    });
  };

  Body.prototype.json = function (i, name, thisv, args) {
    const [ v, , space ] = args, { em } = this;
    if (!v?.av.o.some(isTyped)) return null;
    const k = space ? constOf(space.av) : { v: undefined };
    const plain = !!k && !(typeof k.v === 'number' ? k.v >= 1 : k.v?.length), text = plain ? em.jsonText(v.av) : null;
    if (text !== null) return em.constV(text);
    if (!em.extra.some(x => x.json)) em.extra.push({ json: true, text: runtime(this.throwText('RangeError', 'Invalid string length')) });
    const r = this.temp('u64', 'JV_UNDEFINED_BITS');
    this.split(v, o => {
      const list = o.av.o, sets = [ plain || !k ? em.jsonSet(list, false) : null, plain ? null : em.jsonSet(list, true) ];
      const f = em.helper(`#json_text ${sets.join(' ')}`, plain ? [ ON[1] ] : [ ON[1], { name: '#space', type: C.u64 } ], C.u64, b => {
        b.line('const u64 at = json_start(); u8 *p = json_buf + at;');
        if (!plain) b.line('volatile u64 keep = tspace; (void)keep; json_gap(tspace);');
        const [ x, y ] = [ `${sets[0]}((u64)p, to)`, `${sets[1]}((u64)p, to, 0)` ];
        b.line(`p = (u8*)${plain ? x : k ? y : `(json.gap_n ? ${y} : ${x})`};`);
        if (list.some(silent)) b.line('if (!p) return JV_UNDEFINED_BITS;');
        b.line(`if (UNLIKELY((u64)(p - json_buf) - at - json.more > 536870888)) ${b.throwText('RangeError', 'Invalid string length')}`);
        b.line('return json_finish(p, at);');
      });
      this.line(`${r} = ${f}(${o.code}${plain ? '' : `, ${em.conv(space, 'box')}`});`);
    }, x => {
      if (x.av.f & ~U || x.av.o.length) this.genericNative(i, name, thisv, [ x, ...args.slice(1) ], false, y => this.line(`${r} = ${em.conv(y, 'box')};`));
    });
    return { av: join(STRING, UNDEF), rep: 'box', code: r };
  };
};
