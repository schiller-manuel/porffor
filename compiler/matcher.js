// Goes over texts with the bytecode __Porffor_regex_compileBlob makes of a regular expression. builtins/regexp.ts says what
// it looks like. This is for expressions only known at runtime, emit/regex.js writes C for the others.
// Nothing in here allocates in the heap of the program, so it can hold on to addresses

export const MATCHER_CALLS = [ '__Porffor_regex_mapCp' ];

const BYTECODE = `
// @file regexp
enum {
  RE_ACCEPT, RE_CHAR, RE_WIDE, RE_PAIR, RE_SET, RE_CLASS, RE_ANY, RE_RUN_CHAR, RE_RUN_SET, RE_RUN_CLASS, RE_RUN_ANY, RE_FORK, RE_JUMP,
  RE_LOOP, RE_LOOP_END, RE_RESET, RE_COUNTED, RE_COUNT, RE_GROUP, RE_CLEAR, RE_BACK, RE_BACKS, RE_START, RE_END, RE_EDGE, RE_NO_EDGE,
  RE_LOOK, RE_LOOK_END, RE_REJECT, RE_POINT, RE_COUNTED_END, RE_LAZY_LOOP, RE_RUN_NOT, RE_LINE_START = 0x22, RE_LINE_END, RE_EDGE_I,
  RE_NO_EDGE_I, RE_BACK_I, RE_BACKS_I, RE_SWITCH, RE_TEXT, RE_CHOOSE,
  // those that take characters have another one for going backwards
  RE_BEHIND = 0x40, RE_FOLDS = 0x20
};
// flags of runs. In texts of bytes and in wide ones: no use in giving characters back. A character has to follow, the run
// itself can go over it. Takes as few as it can, and nothing behind it can make it take more
enum { RUN_NARROW = 1, RUN_WIDE = 2, RUN_NEXT = 4, RUN_MORE = 8, RUN_LAZY = 16, RUN_ONCE = 32 };
#define PORF_RE_U16(p) ((u32)porf_load_un_u16(p))
#define PORF_RE_U32(p) porf_load_un_u32(p)
#define PORF_RE_U24(p) (PORF_RE_U32(p) & 0xffffff)
#define PORF_RE_ALL 0xffffffffu
// of a run, its characters are 12 bytes from its start
#define PORF_RE_MIN(pc) PORF_RE_U32((pc) + 2)
#define PORF_RE_MAX(pc) PORF_RE_U32((pc) + 6)
#define PORF_RE_NEXT(pc) PORF_RE_U16((pc) + 10)
#define PORF_RE_IN(set, c) ((set)[(c) >> 3] >> ((c) & 7) & 1)
#define PORF_RE_LEAD(c) ((c) >> 10 == 0x36)
#define PORF_RE_TRAIL(c) ((c) >> 10 == 0x37)
#define PORF_RE_POINT(a, b) (((u32)(a) << 10) + (b) - 0x35fdc00u)
static const u32 porf_re_words[] = { 0, 0x03ff0000, 0x87fffffe, 0x07fffffe, 0, 0, 0, 0 };
static const u8 porf_re_lines[] = { 0, 0x24, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 };
static inline PORF_ALWAYS_INLINE int porf_re_is_word(u32 c) { return c < 128 && (porf_re_words[c >> 5] >> (c & 31) & 1); }
static inline PORF_ALWAYS_INLINE int porf_re_is_line(u32 c) { return c == 10 || c == 13 || c == 0x2028 || c == 0x2029; }
static inline PORF_ALWAYS_INLINE int porf_re_is_run(u32 op) { return (op >= RE_RUN_CHAR && op <= RE_RUN_ANY) || op == RE_RUN_NOT; }
static u32 porf_re_size(const u8* pc) {
  switch (*pc & 63) {
    case RE_CHAR: return 2;
    case RE_WIDE: case RE_RESET: case RE_COUNT: case RE_GROUP: case RE_BACK: case RE_BACK_I: return 3;
    case RE_PAIR: case RE_JUMP: case RE_CLEAR: case RE_POINT: return 5;
    case RE_LOOK: return 6;
    case RE_LOOP_END: case RE_LAZY_LOOP: return 7;
    case RE_FORK: case RE_CHOOSE: return 9;
    case RE_LOOP: case RE_COUNTED_END: return 11;
    case RE_RUN_ANY: return 12;
    case RE_RUN_CHAR: case RE_RUN_NOT: return 14;
    case RE_COUNTED: return 16;
    case RE_SET: return 33;
    case RE_RUN_SET: return 44;
    case RE_CLASS: return 35 + PORF_RE_U16(pc + 1) * 8;
    case RE_RUN_CLASS: return 46 + PORF_RE_U16(pc + 12) * 8;
    case RE_BACKS: case RE_BACKS_I: return 3 + PORF_RE_U16(pc + 1) * 2;
    case RE_SWITCH: return 3 + PORF_RE_U16(pc + 1) * 5;
    case RE_TEXT: return 2 + pc[1];
    default: return 1;
  }
}
// the one of n sorted ranges that has c, or NULL
static const u8* porf_re_range(const u8* ranges, u32 n, u32 c) {
  while (n != 0) {
    const u8* const at = ranges + (n >> 1) * 8;
    if (c < PORF_RE_U32(at)) n >>= 1;
      else if (c <= PORF_RE_U32(at + 4)) return at;
      else { ranges = at + 8; n -= (n >> 1) + 1; }
  }
  return NULL;
}
// whether a class has c
static inline int porf_re_in(const u8* at, u32 c) { return c < 256 ? PORF_RE_IN(at + 2, c) : porf_re_range(at + 34, PORF_RE_U16(at), c) != NULL; }
// whether a run goes over c
static int porf_re_goes(const u8* pc, u32 c) {
  if ((pc[1] & RUN_MORE) && c == PORF_RE_NEXT(pc)) return 1;
  switch (*pc & 63) {
    case RE_RUN_CHAR: return c == PORF_RE_U16(pc + 12);
    case RE_RUN_NOT: return c != PORF_RE_U16(pc + 12);
    case RE_RUN_SET: return c < 256 && PORF_RE_IN(pc + 12, c);
    case RE_RUN_CLASS: return porf_re_in(pc + 12, c);
    default: return 1;
  }
}

// characters: a bit for each below 256, the others in n ranges
typedef struct { u32 low[8], own[4]; const u8* ranges; u32 n; } porf_re_chars;
static void porf_re_add(porf_re_chars* to, u32 c) {
  if (c < 256) { to->low[c >> 5] |= 1u << (c & 31); return; }
  // in order
  u32 at = to->n * 2;
  if (at != 0 && to->own[0] > c) { to->own[2] = to->own[3] = to->own[0]; at = 0; }
  to->own[at] = to->own[at + 1] = c;
  to->n++;
}
// those an operation can take
static void porf_re_takes(const u8* pc, porf_re_chars* to) {
  const u32 op = *pc;
  // the one left out of its set
  const u32 more = op == RE_RUN_SET || op == RE_RUN_CLASS ? pc[1] & RUN_MORE : 0;
  memset(to->low, op == RE_ANY || op == RE_RUN_ANY || op == RE_RUN_NOT ? 255 : 0, 32);
  to->ranges = (const u8*)to->own;
  to->n = 0;
  switch (op) {
    case RE_CHAR: porf_re_add(to, pc[1]); break;
    case RE_TEXT: porf_re_add(to, pc[2]); break;
    case RE_WIDE: porf_re_add(to, PORF_RE_U16(pc + 1)); break;
    case RE_RUN_CHAR: porf_re_add(to, PORF_RE_U16(pc + 12)); break;
    case RE_POINT: porf_re_add(to, PORF_RE_U32(pc + 1)); break;
    case RE_PAIR: porf_re_add(to, PORF_RE_U16(pc + 1)); porf_re_add(to, PORF_RE_U16(pc + 3)); break;
    case RE_LINE_END: porf_re_add(to, 10); porf_re_add(to, 13); porf_re_add(to, 0x2028); porf_re_add(to, 0x2029); break;
    case RE_SWITCH: for (u32 i = 0; i < PORF_RE_U16(pc + 1); i++) porf_re_add(to, pc[3 + i]); break;
    case RE_SET: memcpy(to->low, pc + 1, 32); break;
    case RE_RUN_SET: memcpy(to->low, pc + 12, 32); break;
    case RE_CLASS: case RE_RUN_CLASS: {
      const u8* const at = pc + (op == RE_CLASS ? 1 : 12);
      memcpy(to->low, at + 2, 32);
      to->ranges = at + 34;
      to->n = PORF_RE_U16(at);
      break;
    }
    default: {
      const u32 not = op == RE_RUN_NOT ? PORF_RE_U16(pc + 12) : PORF_RE_ALL;
      to->own[0] = 256;
      to->own[1] = to->own[3] = 0x10ffff;
      to->n = 1;
      if (not < 256) to->low[not >> 5] &= ~(1u << (not & 31));
        else if (op == RE_RUN_NOT) { to->own[1] = not - 1; to->own[2] = not + 1; to->n = 2; }
    }
  }
  if (more && PORF_RE_NEXT(pc) < 256) to->low[PORF_RE_NEXT(pc) >> 5] |= 1u << (PORF_RE_NEXT(pc) & 31);
}
// RUN_NARROW when both have the same character below 256, RUN_WIDE for the others
static u32 porf_re_share(const porf_re_chars* a, const porf_re_chars* b) {
  u32 both = 0;
  for (u32 i = 0; i < 8; i++) both |= a->low[i] & b->low[i];
  both = both ? RUN_NARROW | RUN_WIDE : 0;
  for (u32 i = 0, k = 0; i < a->n && k < b->n;) {
    const u32 lo = PORF_RE_U32(a->ranges + i * 8), hi = PORF_RE_U32(a->ranges + i * 8 + 4);
    const u32 from = PORF_RE_U32(b->ranges + k * 8), to = PORF_RE_U32(b->ranges + k * 8 + 4);
    if ((lo > from ? lo : from) <= (hi < to ? hi : to)) return both | RUN_WIDE;
    if (hi < to) i++; else k++;
  }
  return both;
}
// for going over all that can come next: each place once, gives up when there are many
#define PORF_RE_GO(at, how) { const u32 _x = (at) << 2 | (how); u32 _i = 0; while (_i < n && places[_i] != _x) _i++; if (_i == n) { if (n == 64) return 0; places[n++] = _x; } }
// where giving characters back is no use to a run: when anything fits behind it, or when what follows begins with none of
// its characters, because one of those is what comes after fewer of them
static u32 porf_re_keeps(const u8* code, const u8* run) {
  // places behind the run << 2 | what had to hold on the way there: 0 nothing, 1 only what holds behind more characters
  // if it does behind fewer, 2 something else
  u32 places[64], n = 0, bad = 0;
  porf_re_chars own, next;
  porf_re_takes(run, &own);
  PORF_RE_GO((u32)(run - code) + porf_re_size(run), 0);
  for (u32 i = 0; i < n; i++) {
    const u32 at = places[i] >> 2, how = places[i] & 3, some = how ? how : 1;
    const u8* const pc = code + at;
    const u32 after = at + porf_re_size(pc);
    switch (*pc) {
      case RE_ACCEPT: case RE_LOOK_END:
        if (how == 0) return RUN_NARROW | RUN_WIDE;
        if (how == 2) bad = RUN_NARROW | RUN_WIDE;
        break;
      case RE_REJECT: case RE_END: break;
      case RE_JUMP: PORF_RE_GO(PORF_RE_U32(pc + 1), how); break;
      case RE_FORK: PORF_RE_GO(PORF_RE_U32(pc + 1), how); PORF_RE_GO(PORF_RE_U32(pc + 5), how); break;
      case RE_LOOP: PORF_RE_GO(PORF_RE_U32(pc + 3), how); PORF_RE_GO(PORF_RE_U32(pc + 7), how); break;
      case RE_LAZY_LOOP: PORF_RE_GO(after, how); PORF_RE_GO(PORF_RE_U32(pc + 3), how); break;
      case RE_LOOP_END: PORF_RE_GO(PORF_RE_U32(pc + 3), some); break;
      case RE_COUNTED: PORF_RE_GO(after, some); PORF_RE_GO(PORF_RE_U32(pc + 12), some); break;
      case RE_COUNTED_END: PORF_RE_GO(PORF_RE_U32(pc + 7), some); break;
      case RE_RESET: case RE_COUNT: case RE_GROUP: case RE_CLEAR: PORF_RE_GO(after, how); break;
      case RE_LOOK: PORF_RE_GO(PORF_RE_U32(pc + 2), 2); break;
      case RE_LINE_START: case RE_NO_EDGE: case RE_NO_EDGE_I: PORF_RE_GO(after, 2); break;
      case RE_START: if (PORF_RE_MIN(run) == 0) PORF_RE_GO(after, 2); break;
      case RE_EDGE: case RE_EDGE_I: {
        // none is between two characters that are both of words, or both not
        u32 words = 0, others = 0;
        for (u32 k = 0; k < 8; k++) { words |= own.low[k] & porf_re_words[k]; others |= own.low[k] & ~porf_re_words[k]; }
        if (PORF_RE_MIN(run) == 0 || (words && others)) PORF_RE_GO(after, 2)
          else if (own.n != 0 && (words || *pc == RE_EDGE_I)) bad |= RUN_WIDE;
        break;
      }
      case RE_BACK: case RE_BACKS: case RE_BACK_I: case RE_BACKS_I: return 0;
      default:
        porf_re_takes(pc, &next);
        bad |= porf_re_share(&own, &next);
        if (porf_re_is_run(*pc) && PORF_RE_MIN(pc) == 0) PORF_RE_GO(after, how);
    }
  }
  return (RUN_NARROW | RUN_WIDE) & ~bad;
}
// what can come at a place for the bytecode there to hold: characters below 256, any above, the end of the text
typedef struct { u32 low[8], above, end; } porf_re_begin;
// 0 when it may hold whatever comes
static int porf_re_begins(const u8* code, u32 from, porf_re_begin* to) {
  u32 places[64], n = 0;
  porf_re_chars own;
  memset(to, 0, sizeof(porf_re_begin));
  PORF_RE_GO(from, 0);
  for (u32 i = 0; i < n; i++) {
    const u32 at = places[i] >> 2;
    const u8* const pc = code + at;
    const u32 after = at + porf_re_size(pc);
    if (*pc & RE_BEHIND) return 0;
    switch (*pc) {
      case RE_ACCEPT: case RE_LOOK_END: case RE_BACK: case RE_BACKS: case RE_BACK_I: case RE_BACKS_I: return 0;
      case RE_REJECT: break;
      case RE_END: to->end = 1; break;
      case RE_JUMP: PORF_RE_GO(PORF_RE_U32(pc + 1), 0); break;
      case RE_FORK: PORF_RE_GO(PORF_RE_U32(pc + 1), 0); PORF_RE_GO(PORF_RE_U32(pc + 5), 0); break;
      case RE_CHOOSE: PORF_RE_GO(PORF_RE_U24(pc + 1), 0); PORF_RE_GO(PORF_RE_U24(pc + 4), 0); break;
      case RE_LOOP: PORF_RE_GO(PORF_RE_U32(pc + 3), 0); PORF_RE_GO(PORF_RE_U32(pc + 7), 0); break;
      case RE_LAZY_LOOP: PORF_RE_GO(after, 0); PORF_RE_GO(PORF_RE_U32(pc + 3), 0); break;
      case RE_LOOP_END: PORF_RE_GO(PORF_RE_U32(pc + 3), 0); break;
      case RE_COUNTED: PORF_RE_GO(after, 0); PORF_RE_GO(PORF_RE_U32(pc + 12), 0); break;
      case RE_COUNTED_END: PORF_RE_GO(PORF_RE_U32(pc + 7), 0); break;
      case RE_LOOK: PORF_RE_GO(PORF_RE_U32(pc + 2), 0); break;
      case RE_RESET: case RE_COUNT: case RE_GROUP: case RE_CLEAR: case RE_START: case RE_LINE_START:
      case RE_EDGE: case RE_NO_EDGE: case RE_EDGE_I: case RE_NO_EDGE_I: PORF_RE_GO(after, 0); break;
      default:
        porf_re_takes(pc, &own);
        for (u32 k = 0; k < 8; k++) to->low[k] |= own.low[k];
        if (own.n != 0) to->above = 1;
        if (*pc == RE_LINE_END) to->end = 1;
        if (porf_re_is_run(*pc) && PORF_RE_MIN(pc) == 0) PORF_RE_GO(after, 0);
    }
  }
  return 1;
}
static u32 porf_re_behind_groups(const u8* code, u32 at) {
  while (code[at] == RE_GROUP || code[at] == RE_JUMP) at = code[at] == RE_JUMP ? PORF_RE_U32(code + at + 1) : at + 3;
  return at;
}
// what can be known before there is a text. Sets that decide forks are put behind the n bytes, which have room for
// PORF_RE_SETS of them. Gives the texts that never make it go back, as RUN_NARROW and RUN_WIDE
#define PORF_RE_SETS 32u
static u32 porf_re_learn(u8* code, i32* size, u32 flags) {
  const u32 n = (u32)*size;
  u32 straight = RUN_NARROW | RUN_WIDE, sets = 0;
  for (u32 at = 0; at < n; at += porf_re_size(code + at)) {
    u8* const pc = code + at;
    if (!porf_re_is_run(*pc)) continue;
    const u8* const then = code + porf_re_behind_groups(code, at + porf_re_size(pc));
    const u32 c = *then == RE_CHAR ? then[1] : *then == RE_TEXT ? then[2] : *then == RE_WIDE ? PORF_RE_U16(then + 1) : PORF_RE_ALL;
    // the second half of a pair is none by itself with u and v
    if (c != PORF_RE_ALL && !(PORF_RE_TRAIL(c) && (flags & 144))) {
      const int more = (pc[1] & RUN_LAZY) && porf_re_goes(pc, c);
      pc[1] |= more ? RUN_NEXT | RUN_MORE : RUN_NEXT;
      porf_store_un_u16(pc + 10, (u16)c);
      // so a lazy run stops there by itself
      if (more && c < 256 && (*pc == RE_RUN_SET || *pc == RE_RUN_CLASS)) pc[(*pc == RE_RUN_SET ? 12 : 14) + (c >> 3)] &= (u8)~(1u << (c & 7));
      const u32 last = *then == RE_TEXT ? RE_TEXT : code[porf_re_behind_groups(code, (u32)(then - code) + porf_re_size(then))];
      if (!more || last == RE_ACCEPT || last == RE_LOOK_END) pc[1] |= RUN_ONCE;
    }
    if (!(pc[1] & RUN_LAZY)) straight &= pc[1] |= (u8)porf_re_keeps(code, pc);
      else if (!(pc[1] & RUN_ONCE)) straight = 0;
  }
  for (u32 at = 0; at < n; at += porf_re_size(code + at)) {
    u8* const pc = code + at;
    if (*pc == RE_LOOP || *pc == RE_LAZY_LOOP || *pc == RE_LOOK || (*pc == RE_COUNTED && PORF_RE_U32(pc + 4) != PORF_RE_U32(pc + 8))) straight = 0;
    if (*pc != RE_FORK) continue;
    porf_re_begin a, b;
    u32 one = PORF_RE_U32(pc + 1), other = PORF_RE_U32(pc + 5), both = 0;
    if (sets < PORF_RE_SETS && n + sets * 33 - at < 65536 && n < 1u << 24 && porf_re_begins(code, one, &a) && porf_re_begins(code, other, &b)) {
      for (u32 k = 0; k < 8; k++) both |= a.low[k] & b.low[k];
      if (!both && !(a.above && b.above) && !(a.end && b.end)) {
        // only one of them can hold, so it doesn't matter which was to be tried first
        u8* const set = code + n + sets++ * 33;
        if (a.end) { const u32 x = one; one = other; other = x; a = b; }
        memcpy(set, a.low, 32);
        set[32] = (u8)a.above;
        pc[0] = RE_CHOOSE;
        porf_store_un_u32(pc + 1, one);
        porf_store_un_u32(pc + 4, other);
        porf_store_un_u16(pc + 7, (u16)(set - pc));
        continue;
      }
    }
    straight = 0;
  }
  *size = (i32)(n + sets * 33);
  return straight;
}

#ifndef __TINYC__
typedef u8 porf_re_8x8 __attribute__((vector_size(8)));
// four bits for each byte of a comparison
static inline PORF_ALWAYS_INLINE u64 porf_re_bits(porf_16x8 x) {
  const porf_re_8x8 y = __builtin_convertvector((porf_8x16)x >> 4, porf_re_8x8);
  u64 bits;
  memcpy(&bits, &y, 8);
  return bits;
}
#endif
#if defined(__aarch64__) && !defined(__TINYC__)
#define PORF_RE_TABLES 1
// which of 16 characters a set has: the row of each, and its bit in there
static inline PORF_ALWAYS_INLINE porf_16x8 porf_re_has(porf_16x8 x, porf_16x8 low, porf_16x8 high) {
  register porf_16x8 a __asm__("v30") = low;
  register porf_16x8 b __asm__("v31") = high;
  porf_16x8 rows = x >> 3;
  __asm__("tbl %0.16b, {v30.16b, v31.16b}, %0.16b" : "+w"(rows) : "w"(a), "w"(b));
  return (porf_16x8)((rows & ((porf_16x8){ 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1 } << (x & 7))) != 0);
}
static inline PORF_ALWAYS_INLINE u64 porf_re_marks_u8(const u8* p, porf_16x8 low, porf_16x8 high) {
  porf_16x8 x;
  memcpy(&x, p, 16);
  return porf_re_bits(porf_re_has(x, low, high));
}
static inline PORF_ALWAYS_INLINE u64 porf_re_marks_u16(const u16* p, porf_16x8 low, porf_16x8 high) {
  porf_16x8 x, y;
  memcpy(&x, p, 16);
  memcpy(&y, p + 8, 16);
  const porf_16x8 units = __builtin_shufflevector(x, y, 0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30);
  const porf_16x8 above = __builtin_shufflevector(x, y, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31);
  return porf_re_bits(porf_re_has(units, low, high) & (porf_16x8)(above == 0));
}
#endif
// the same for characters that only differ in case
static inline u32 porf_re_lower(u32 c) { return c - 65 < 26 || (c - 0xc0 < 31 && c != 0xd7) ? c + 32 : c; }
`;

// ways through a text of bytes or of 16 bit units
const WAYS = (U, wide) => `
// the first character from p on that isn't in the set, or with flip 0 the first that is. ${wide ? 'Those above 255 are in none' : 'Up to 4096 bytes behind a text can be read'}
static PORF_NOINLINE const ${U}* porf_re_far_${U}(const ${U}* p, const ${U}* end, const u8* set, u64 flip) {
#ifdef PORF_RE_TABLES
  porf_16x8 rows[2];
  memcpy(rows, set, 32);
  for (; p < end; p += 16) {
    const u64 in = porf_re_marks_${U}(p, rows[0], rows[1]) ^ flip;
    if (in) { p += __builtin_ctzll(in) >> 2; break; }
  }
  return p < end ? p : end;
#else
  while (p < end && ${wide ? '(*p < 256 && PORF_RE_IN(set, *p))' : 'PORF_RE_IN(set, *p)'} == (flip != 0)) p++;
  return p;
#endif
}
static inline PORF_ALWAYS_INLINE const ${U}* porf_re_seek_${U}(const ${U}* p, const ${U}* end, const u8* set, u64 flip) {
#ifdef PORF_RE_TABLES
  porf_16x8 rows[2];
  memcpy(rows, set, 32);
  const u64 in = porf_re_marks_${U}(p, rows[0], rows[1]) ^ flip;
  if (in) { p += __builtin_ctzll(in) >> 2; return p < end ? p : end; }
  if (end - p <= 16) return end;
  p += 16;
#endif
  return porf_re_far_${U}(p, end, set, flip);
}
// how far a run over a set gets. Most are short and a branch for each of their characters can be foreseen, what comes out
// of the vectors has to be waited for
static inline PORF_ALWAYS_INLINE const ${U}* porf_re_over_${U}(const ${U}* p, const ${U}* end, const u8* set) {
#ifdef PORF_RE_TABLES
  #define PORF_RE_OUT(k) ${wide ? '(p[k] > 255 || !(PORF_RE_U32(set + (p[k] >> 5) * 4) >> (p[k] & 31) & 1))' : '(!(PORF_RE_U32(set + (p[k] >> 5) * 4) >> (p[k] & 31) & 1))'}
  if (PORF_RE_OUT(0)) return p;
  if (PORF_RE_OUT(1)) return p + 1 < end ? p + 1 : end;
  if (PORF_RE_OUT(2)) return p + 2 < end ? p + 2 : end;
  if (PORF_RE_OUT(3)) return p + 3 < end ? p + 3 : end;
  #undef PORF_RE_OUT
#endif
  return porf_re_seek_${U}(p, end, set, ~0ull);
}
// the first c from p on, or end
static inline PORF_ALWAYS_INLINE const ${U}* porf_re_unit_${U}(const ${U}* p, const ${U}* end, u32 c) {
${wide ? `#ifndef __TINYC__
  for (; p < end; p += 8) {
    porf_8x16 x;
    memcpy(&x, p, 16);
    const porf_re_8x8 is = __builtin_convertvector((porf_8x16)(x == (u16)c), porf_re_8x8);
    u64 in;
    memcpy(&in, &is, 8);
    if (in) { p += __builtin_ctzll(in) >> 3; break; }
  }
  return p < end ? p : end;
#else
  while (p < end && *p != c) p++;
  return p;
#endif` : `  if (c > 255) return end;
#ifndef __TINYC__
  porf_16x8 x;
  memcpy(&x, p, 16);
  const u64 in = porf_re_bits((porf_16x8)(x == (u8)c));
  if (in) { p += __builtin_ctzll(in) >> 2; return p < end ? p : end; }
  if (end - p <= 16) return end;
  p += 16;
#endif
  p = (const u8*)memchr(p, (int)c, (size_t)(end - p));
  return p ? p : end;`}
}
// the last c between two places, NULL without one
static const ${U}* porf_re_before_${U}(const ${U}* low, const ${U}* p, u32 c) {
${wide ? '' : `  if (c > 255) return NULL;
#ifndef __TINYC__
  for (; p - low >= 16; p -= 16) {
    porf_16x8 x;
    memcpy(&x, p - 16, 16);
    const u64 in = porf_re_bits((porf_16x8)(x == (u8)c));
    if (in) return p - 1 - (__builtin_clzll(in) >> 2);
  }
#endif
`}  while (p > low) if (*--p == c) return p;
  return NULL;
}
// behind what a class has from p on. None of them is the unit stop
static inline PORF_ALWAYS_INLINE const ${U}* porf_re_class_${U}(const ${U}* p, const ${U}* end, const u8* at, u32 stop) {
${wide ? `  const u32 n = PORF_RE_U16(at);
  for (;;) {
    p = porf_re_over_u16(p, end, at + 2);
    if (p == end || *p < 256) return p;
    do {
      const u8* const range = porf_re_range(at + 34, n, *p);
      if (!range) return p;
      const u32 from = PORF_RE_U32(range), most = PORF_RE_U32(range + 4) - from;
      for (;; p++) {
        if (p == end || *p == stop) return p;
        if ((u32)*p - from > most) break;
      }
    } while (*p > 255);
  }` : `  (void)stop;
  return porf_re_over_u8(p, end, at + 2);`}
}
// where a run backwards from p ends, NULL when it is too short. low becomes the place behind the first min
static const ${U}* porf_re_behind_${U}(const u8* pc, const ${U}* s, const ${U}* p, const ${U}** low${wide ? ', u32 points' : ''}) {
  const u32 min = PORF_RE_MIN(pc), max = PORF_RE_MAX(pc);
  for (u32 n = 0;; n++) {
    if (n == min) *low = p;
    if (p == s || n == max) return n < min ? NULL : p;
    u32 c = p[-1], size = 1;
${wide ? `    if (points && PORF_RE_TRAIL(c) && p - s > 1 && PORF_RE_LEAD(p[-2])) { c = PORF_RE_POINT(p[-2], c); size = 2; }
` : ''}    if (!porf_re_goes(pc, c)) return n < min ? NULL : p;
    p -= size;
  }
}
// where the n characters at a are again at p, or end there. Gives the other end, NULL when they aren't
static const ${U}* porf_re_again_${U}(const ${U}* s, const ${U}* end, const ${U}* p, const ${U}* a, u32 n, u32 op, u32 flags) {
  const u32 back = op & RE_BEHIND, folds = op & RE_FOLDS;
  if ((size_t)(back ? p - s : end - p) < n) return NULL;
  const ${U}* const from = back ? p - n : p, *b = from;
${wide ? `  const u32 points = flags & 144;
  for (const u16* const all = a + n; a < all; a++, b++) {
    u32 x = *a, y = *b;
    if (points) {
      if (PORF_RE_LEAD(x) && all - a > 1 && PORF_RE_TRAIL(a[1])) { x = PORF_RE_POINT(x, a[1]); a++; }
      if (PORF_RE_LEAD(y) && end - b > 1 && PORF_RE_TRAIL(b[1])) { y = PORF_RE_POINT(y, b[1]); b++; }
    }
    if (x != y && !(folds && PORF_RE_FOLD(points == 0, x) == PORF_RE_FOLD(points == 0, y))) return NULL;
  }
  if (b != from + n || (points && back && from > s && PORF_RE_LEAD(from[-1]) && PORF_RE_TRAIL(*from))) return NULL;` : `  (void)flags;
  if (!folds) { if (memcmp(from, a, n) != 0) return NULL; }
    else for (u32 i = 0; i < n; i++) if (porf_re_lower(a[i]) != porf_re_lower(b[i])) return NULL;`}
  return back ? from : from + n;
}
`;

// ways back: where to go on in the bytecode << 4 | one of these. What else is kept:
const STACK = `
enum {
  WAY_NONE,
  WAY_FORK,   // x: place
  WAY_RUN,    // gives one character back. x: first place it can stop at, y: where it is, z: what has to follow or PORF_RE_ALL
  WAY_POINTS, // the same over whole pairs
  WAY_BEHIND, // the same for a run backwards
  WAY_LAZY,   // takes one character more, goes on at the run. x: where it is, y: last place it can get to
  WAY_BODY,   // into a loop. x: place, y: what keeps where the round began
  WAY_LOOK,   // end of a lookaround. x: place, y: the one around it, z: negated
  WAY_UNDO    // x: which number, y: what it was
};
typedef struct { u32 what, x, y, z; } porf_re_way;
#define PORF_RE_FEW 1024u
#define PORF_RE_MOST (1u << 23)
// for the matchers: an operation first asks for room, without having changed anything
#define PORF_RE_ROOM() if (ways && __builtin_expect(sp >= top, 0)) goto more
#define PORF_RE_WAYS() if (!ways) PORF_RE_NEVER(); PORF_RE_ROOM()
#define PORF_RE_PUSH(kind, to, a, b, d) { sp->what = (u32)((to) - code) << 4 | (kind); sp->x = (u32)(a); sp->y = (u32)(b); sp->z = (u32)(d); sp++; }
#define PORF_RE_SET(which, value) { const u32 _k = (which); if (ways && sp != base) { sp->what = WAY_UNDO; sp->x = _k; sp->y = (u32)caps[_k]; sp++; } caps[_k] = (i32)(value); }
#ifdef __TINYC__
#define PORF_RE_NEVER() goto fail
#else
#define PORF_RE_NEVER() __builtin_unreachable()
#endif
static porf_re_way porf_re_few[PORF_RE_FEW];
static porf_re_way* porf_re_ways = porf_re_few;
static u32 porf_re_room = PORF_RE_FEW;
static PORF_NOINLINE int porf_re_grow(void) {
  if (porf_re_room >= PORF_RE_MOST) return 0;
  const int first = porf_re_ways == porf_re_few;
  porf_re_way* const to = (porf_re_way*)realloc(first ? NULL : porf_re_ways, (size_t)porf_re_room * 2 * sizeof(porf_re_way));
  if (!to) return 0;
  if (first) memcpy(to, porf_re_few, sizeof(porf_re_few));
  porf_re_ways = to;
  porf_re_room *= 2;
  return 1;
}
static PORF_NOINLINE void porf_re_shrink(void) {
  free(porf_re_ways);
  porf_re_ways = porf_re_few;
  porf_re_room = PORF_RE_FEW;
}
// where a match ends, or one of these: not here, nowhere in the text, too many ways back
#define PORF_RE_NO 0xffffffffu
#define PORF_RE_FULL 0xfffffffeu
#define PORF_RE_NOWHERE 0xfffffffdu
#define PORF_RE_CLEAR(caps, places) memset(caps, 255, 32); if (places > 8) memset((caps) + 8, 255, ((places) - 8) * sizeof(i32))
// how often a search can still fail before it asks an automaton whether there is a match at all. Only for texts of bytes
static u32 porf_re_patience = 0;
static PORF_NOINLINE u32 porf_re_doubt(const u8* code, const u8* s, const u8* end, const u8* at, u32 flags) {
  const int anchored = code[-42] == 1 && !(flags & 4);
  porf_re_patience = 0xffffffff;
  if ((flags & 32) || porf_regex_has((u32)(code - 44 - MEM), s, (u32)(end - s), at > s ? (u32)(at - s) - 1 : 0, anchored) != 0) return PORF_RE_NO;
  return PORF_RE_NOWHERE;
}
// whether a place is between the halves of a pair
static inline int porf_re_half(const u16* s, const u16* end, const u16* p) { return p > s && p < end && PORF_RE_LEAD(p[-1]) && PORF_RE_TRAIL(*p); }
// how far a run gets over whole pairs, NULL when it is too short. low becomes the place behind the first min
static const u16* porf_re_points(const u8* pc, const u16* p, const u16* end, const u16** low) {
  const u32 min = PORF_RE_MIN(pc), max = PORF_RE_MAX(pc);
  for (u32 n = 0;; n++) {
    if (n == min) *low = p;
    if (p == end || n == max) return n < min ? NULL : p;
    u32 c = *p, size = 1;
    if (PORF_RE_LEAD(c) && end - p > 1 && PORF_RE_TRAIL(p[1])) { c = PORF_RE_POINT(c, p[1]); size = 2; }
    if (!porf_re_goes(pc, c)) return n < min ? NULL : p;
    p += size;
  }
}
`;

const MATCHER = (U, wide) => {
  // where a run can get to, and the first place it can stop at
  const run = after => `{
        const u32 min = PORF_RE_MIN(pc), max = PORF_RE_MAX(pc);
        PORF_RE_ROOM();
        then = pc + ${after};
        limit = (size_t)(end - p) <= max ? end : p + max;
        if (pc[1] & RUN_LAZY) {
          if ((size_t)(end - p) < min) goto fail;
          for (u32 i = 0; i < min; i++) if (!porf_re_goes(pc, *p++)) goto fail;
          goto lazy;
        }
        low = p + min;
      }`;
  // a run over pairs is one of its own
  const pairs = wide ? 'if (points) goto pairs;\n        ' : '';
  // the operations that take characters, forwards and backwards
  const takes = back => {
    const op = back ? ' + RE_BEHIND' : '', none = back ? 'p == s' : 'p == end', at = back ? '*--p' : '*p++';
    // u and v only know whole pairs
    const half = wide ? `if (points && c >> 11 == 0x1b && (porf_re_half(s, end, p) || porf_re_half(s, end, p ${back ? '-' : '+'} 1))) goto fail;\n        ` : '';
    const whole = !wide ? '' : back ? `if (points && PORF_RE_TRAIL(c) && p > s && PORF_RE_LEAD(p[-1])) { p--; c = PORF_RE_POINT(*p, c); }\n        ` :
      `if (points && PORF_RE_LEAD(c) && p < end && PORF_RE_TRAIL(*p)) { c = PORF_RE_POINT(c, *p); p++; }\n        `;
    return `
      case RE_CHAR${op}:
        if (${none} || ${at} != pc[1]) goto fail;
        pc += 2;
        continue;
      case RE_WIDE${op}:
        ${wide ? `c = PORF_RE_U16(pc + 1);
        if (${none} || ${back ? 'p[-1]' : '*p'} != c) goto fail;
        ${half}p${back ? '--' : '++'};
        pc += 3;
        continue;` : 'goto fail;'}
      case RE_PAIR${op}:
        if (${none}) goto fail;
        c = ${at};
        if (c != PORF_RE_U16(pc + 1) && c != PORF_RE_U16(pc + 3)) goto fail;
        pc += 5;
        continue;
      case RE_SET${op}:
        if (${none}) goto fail;
        c = ${at};
        if (${wide ? 'c > 255 || ' : ''}!PORF_RE_IN(pc + 1, c)) goto fail;
        pc += 33;
        continue;
      case RE_CLASS${op}:
        if (${none}) goto fail;
        c = ${at};
        ${whole}if (!${wide ? 'porf_re_in(pc + 1, c)' : 'PORF_RE_IN(pc + 3, c)'}) goto fail;
        pc += 35 + PORF_RE_U16(pc + 1) * 8;
        continue;
      case RE_ANY${op}:
        if (${none}) goto fail;
        ${wide ? `c = ${at};\n        ${whole}` : `${back ? 'p--' : 'p++'};\n        `}pc++;
        continue;
      case RE_POINT${op}:
        ${wide ? `if (${back ? 'p - s' : 'end - p'} < 2 || PORF_RE_POINT(${back ? 'p[-2], p[-1]' : '*p, p[1]'}) != PORF_RE_U32(pc + 1)) goto fail;
        p ${back ? '-' : '+'}= 2;
        pc += 5;
        continue;` : 'goto fail;'}`;
  };
  return `
// where a match that begins at p ends. Puts its groups into caps, and behind them what is counted. Without ways for bytecode
// that never has to go back
static inline PORF_ALWAYS_INLINE u32 porf_re_at_${U}(const u8* code, const ${U}* s, const ${U}* end, const ${U}* p, i32* caps, u32 flags, const int ways) {
  const u8* pc = code, *then;
  const ${U}* ${wide ? '' : 'const at = p, *'}q, *low, *limit;
  porf_re_way* base = porf_re_ways + 1, *sp = base, *top = porf_re_ways + porf_re_room - 2;
  u32 look = 0, c, to;
${wide ? '  const u32 points = flags & 144;\n' : ''}  for (;;) {
    switch (*pc) {
      case RE_ACCEPT:
        to = (u32)(p - s);
        goto done;
      case RE_REJECT: goto fail;${takes(false)}
      case RE_TEXT: {
        const u32 n = pc[1];
        if ((size_t)(end - p) < n) goto fail;
        ${wide ? 'for (u32 i = 0; i < n; i++) if (p[i] != pc[2 + i]) goto fail;' : `if (n <= 8 ? (porf_load_un_u64(p) ^ porf_load_un_u64(pc + 2)) << (64 - n * 8) != 0 : memcmp(p, pc + 2, n) != 0) goto fail;`}
        p += n;
        pc += 2 + n;
        continue;
      }
      case RE_SWITCH: {
        const u32 n = PORF_RE_U16(pc + 1);
        u32 i = 0;
        if (p == end) goto fail;
        c = *p;
        while (i < n && pc[3 + i] != c) i++;
        if (i == n) goto fail;
        p++;
        pc = code + PORF_RE_U32(pc + 3 + n + i * 4);
        continue;
      }
      case RE_RUN_SET: ${run(44)}
        q = porf_re_over_${U}(p, limit, pc + 12);
        goto ran;
      case RE_RUN_CLASS: ${pairs}${run('46 + PORF_RE_U16(pc + 12) * 8')}
        q = porf_re_class_${U}(p, limit, pc + 12, PORF_RE_ALL);
        goto ran;
      case RE_RUN_NOT: ${pairs}${run(14)}
        q = porf_re_unit_${U}(p, limit, PORF_RE_U16(pc + 12));
        goto ran;
      case RE_RUN_ANY: ${pairs}${run(12)}
        q = limit;
        goto ran;
      case RE_RUN_CHAR: ${wide ? 'if (points && PORF_RE_U16(pc + 12) >> 11 == 0x1b) goto pairs;\n        ' : ''}${run(14)}
        c = PORF_RE_U16(pc + 12);
        for (q = p; q < limit && *q == c;) q++;
        goto ran;
      case RE_RUN_CHAR + RE_BEHIND: case RE_RUN_SET + RE_BEHIND: case RE_RUN_CLASS + RE_BEHIND: case RE_RUN_ANY + RE_BEHIND: case RE_RUN_NOT + RE_BEHIND:
        PORF_RE_WAYS();
        p = porf_re_behind_${U}(pc, s, p, &low${wide ? ', points' : ''});
        if (!p) goto fail;
        pc += porf_re_size(pc);
        if (p < low) PORF_RE_PUSH(WAY_BEHIND, pc, low - s, p - s, 0);
        continue;
      case RE_JUMP:
        pc = code + PORF_RE_U32(pc + 1);
        continue;
      case RE_FORK:
        PORF_RE_WAYS();
        PORF_RE_PUSH(WAY_FORK, code + PORF_RE_U32(pc + 5), p - s, 0, 0);
        pc = code + PORF_RE_U32(pc + 1);
        continue;
      case RE_CHOOSE: {
        const u8* const set = pc + PORF_RE_U16(pc + 7);
        pc = code + PORF_RE_U24(pc + (p < end && ${wide ? '(*p > 255 ? set[32] : PORF_RE_IN(set, *p))' : 'PORF_RE_IN(set, *p)'} ? 1 : 4));
        continue;
      }
      case RE_LOOP:
        PORF_RE_WAYS();
        PORF_RE_SET(PORF_RE_U16(pc + 1) + 1, p - s);
        PORF_RE_PUSH(WAY_FORK, code + PORF_RE_U32(pc + 7), p - s, 0, 0);
        pc = code + PORF_RE_U32(pc + 3);
        continue;
      case RE_LAZY_LOOP:
        PORF_RE_WAYS();
        PORF_RE_PUSH(WAY_BODY, pc + 7, p - s, PORF_RE_U16(pc + 1) + 1, 0);
        pc = code + PORF_RE_U32(pc + 3);
        continue;
      case RE_LOOP_END:
        PORF_RE_WAYS();
        if (caps[PORF_RE_U16(pc + 1) + 1] == (i32)(p - s)) goto fail;
        pc = code + PORF_RE_U32(pc + 3);
        continue;
      case RE_RESET:
        PORF_RE_ROOM();
        PORF_RE_SET(PORF_RE_U16(pc + 1), 0);
        pc += 3;
        continue;
      case RE_COUNT: {
        const u32 k = PORF_RE_U16(pc + 1);
        PORF_RE_ROOM();
        PORF_RE_SET(k, caps[k] + 1);
        pc += 3;
        continue;
      }
      case RE_COUNTED: {
        const u32 k = PORF_RE_U16(pc + 1), n = (u32)caps[k];
        PORF_RE_ROOM();
        if (n >= PORF_RE_U32(pc + 4)) {
          const u8* const out = code + PORF_RE_U32(pc + 12);
          if (!ways || n >= PORF_RE_U32(pc + 8)) { pc = out; continue; }
          if (pc[3]) {
            PORF_RE_PUSH(WAY_BODY, pc + 16, p - s, k + 1, 0);
            pc = out;
            continue;
          }
          PORF_RE_SET(k + 1, p - s);
          PORF_RE_PUSH(WAY_FORK, out, p - s, 0, 0);
        } else PORF_RE_SET(k + 1, p - s);
        pc += 16;
        continue;
      }
      case RE_COUNTED_END: {
        const u32 k = PORF_RE_U16(pc + 1);
        if (caps[k + 1] == (i32)(p - s) && (u32)caps[k] > PORF_RE_U32(pc + 3)) goto fail;
        pc = code + PORF_RE_U32(pc + 7);
        continue;
      }
      case RE_GROUP:
        PORF_RE_ROOM();
        PORF_RE_SET(PORF_RE_U16(pc + 1), p - s);
        pc += 3;
        continue;
      case RE_CLEAR: {
        const u32 last = PORF_RE_U16(pc + 3) * 2u;
        u32 k = PORF_RE_U16(pc + 1) * 2u;
        if (ways && sp + (last - k) > top) goto more;
        for (; k < last; k++) if (caps[k] != -1) PORF_RE_SET(k, -1);
        pc += 5;
        continue;
      }
      case RE_BACK: case RE_BACK_I: case RE_BACKS: case RE_BACKS_I:
      case RE_BACK + RE_BEHIND: case RE_BACK_I + RE_BEHIND: case RE_BACKS + RE_BEHIND: case RE_BACKS_I + RE_BEHIND: {
        // of several groups with one name the one that took part
        const u32 several = *pc & 1, n = several ? PORF_RE_U16(pc + 1) : 1;
        const u8* const of = pc + (several ? 3 : 1);
        for (u32 i = 0; i < n; i++) {
          const i32* const group = caps + (PORF_RE_U16(of + i * 2) - 1) * 2;
          if (group[0] == -1 || group[1] == -1) continue;
          if (group[1] > group[0] && !(p = porf_re_again_${U}(s, end, p, s + group[0], (u32)(group[1] - group[0]), *pc, flags))) goto fail;
          break;
        }
        pc = of + n * 2;
        continue;
      }
      case RE_START:
        if (p != s) goto fail;
        pc++;
        continue;
      case RE_END:
        if (p != end) goto fail;
        pc++;
        continue;
      case RE_LINE_START:
        if (p != s && !porf_re_is_line(p[-1])) goto fail;
        pc++;
        continue;
      case RE_LINE_END:
        if (p != end && !porf_re_is_line(*p)) goto fail;
        pc++;
        continue;
      case RE_EDGE: case RE_NO_EDGE: case RE_EDGE_I: case RE_NO_EDGE_I: {
        ${wide ? `const int folds = (*pc & RE_FOLDS) && points;
        const int a = p > s && (porf_re_is_word(p[-1]) || (folds && (p[-1] == 0x17f || p[-1] == 0x212a)));
        const int b = p < end && (porf_re_is_word(*p) || (folds && (*p == 0x17f || *p == 0x212a)));` : `const int a = p > s && porf_re_is_word(p[-1]), b = p < end && porf_re_is_word(*p);`}
        if (((a ^ b ^ *pc) & 1) == 0) goto fail;
        pc++;
        continue;
      }
      case RE_LOOK:
        PORF_RE_WAYS();
        PORF_RE_PUSH(WAY_LOOK, code + PORF_RE_U32(pc + 2), p - s, look, pc[1]);
        look = (u32)(sp - 1 - base);
        pc += 6;
        continue;
      case RE_LOOK_END: {
        PORF_RE_WAYS();
        porf_re_way* const from = base + look, *kept = from;
        p = s + from->x;
        pc = code + (from->what >> 4);
        look = from->y;
        if (from->z) {
          // found what must not be there
          while (--sp > from) if (sp->what == WAY_UNDO) caps[sp->x] = (i32)sp->y;
          goto fail;
        }
        // no way back into it, but its groups can still be taken back
        for (porf_re_way* w = from + 1; w < sp; w++) if (w->what == WAY_UNDO) *kept++ = *w;
        sp = kept;
        continue;
      }${takes(true)}
      default: PORF_RE_NEVER();
    }
    ran: {
      // q: how far a run gets, low: where it can stop first
      if (q < low) goto fail;
      p = q;
      if (ways && !(pc[1] & ${wide ? 'RUN_WIDE' : 'RUN_NARROW'})) {
        c = PORF_RE_ALL;
        if (pc[1] & RUN_NEXT) {
          c = PORF_RE_NEXT(pc);
          if ((p == end || *p != c) && !(p = porf_re_before_${U}(low, p, c))) goto fail;
        }
        if (p > low) PORF_RE_PUSH(WAY_RUN, then, low - s, p - s, c);
      }
      pc = then;
      continue;
    }
${wide ? `    pairs:
      PORF_RE_ROOM();
      p = porf_re_points(pc, p, end, &low);
      if (!p) goto fail;
      then = pc + porf_re_size(pc);
      if (ways && p > low && !(pc[1] & RUN_WIDE)) PORF_RE_PUSH(WAY_POINTS, then, low - s, p - s, PORF_RE_ALL);
      pc = then;
      continue;
` : ''}    lazy: {
      // all up to p fits. The next place where what follows can begin, not behind limit
      q = p;
      c = *pc;
      if (!ways || (pc[1] & RUN_NEXT)) {
        const u32 next = PORF_RE_NEXT(pc);
        const ${U}* const stop = limit < end ? limit + 1 : end;
        if (c == RE_RUN_SET) q = porf_re_seek_${U}(p, stop, pc + 12, ~0ull);
          else if (c == RE_RUN_CLASS) q = porf_re_class_${U}(p, stop, pc + 12, next);
          else if (c == RE_RUN_ANY || (c == RE_RUN_NOT && next == PORF_RE_U16(pc + 12))) q = porf_re_unit_${U}(p, stop, next);
          else while (q < stop && *q != next && porf_re_goes(pc, *q)) q++;
        if (q == stop || *q != next) goto fail;
        if (ways && q < limit && !(pc[1] & RUN_ONCE)) PORF_RE_PUSH(WAY_LAZY, pc, q - s, limit - s, 0);
      } else if (q < limit && porf_re_goes(pc, *q)) PORF_RE_PUSH(WAY_LAZY, pc, q - s, limit - s, 0);
      p = q;
      pc = then;
      continue;
    }
    more: {
      const size_t used = (size_t)(sp - base);
      if (!porf_re_grow()) { to = PORF_RE_FULL; goto done; }
      base = porf_re_ways + 1;
      sp = base + used;
      top = porf_re_ways + porf_re_room - 2;
      continue;
    }
    fail:
    to = PORF_RE_NO;
    if (!ways) goto done;
${wide ? '' : `    if (__builtin_expect(porf_re_patience-- == 0, 0) && (to = porf_re_doubt(code, s, end, at, flags)) != PORF_RE_NO) goto done;
`}    for (;;) {
      porf_re_way* const way = sp - 1;
      pc = code + (way->what >> 4);
      switch (way->what & 15) {
        case WAY_NONE: goto done;
        case WAY_FORK:
          sp = way;
          p = s + way->x;
          break;
        case WAY_RUN:
          low = s + way->x;
          p = s + way->y - 1;
          if (way->z != PORF_RE_ALL && !(p = porf_re_before_${U}(low, p + 1, way->z))) { sp = way; continue; }
          if (p > low) way->y = (u32)(p - s); else sp = way;
          break;
${wide ? `        case WAY_POINTS:
          low = s + way->x;
          p = s + way->y - 1;
          if (p > low && PORF_RE_TRAIL(*p) && PORF_RE_LEAD(p[-1])) p--;
          if (p > low) way->y = (u32)(p - s); else sp = way;
          break;
` : ''}        case WAY_BEHIND:
          low = s + way->x;
          p = s + way->y + 1;
${wide ? `          if (points && p < low && PORF_RE_TRAIL(*p) && PORF_RE_LEAD(p[-1])) p++;
` : ''}          if (p < low) way->y = (u32)(p - s); else sp = way;
          break;
        case WAY_LAZY:
          sp = way;
          p = s + way->x + 1;
          limit = s + way->y;
          then = pc + porf_re_size(pc);
          goto lazy;
        case WAY_BODY: {
          const u32 k = way->y;
          sp = way;
          p = s + way->x;
          PORF_RE_SET(k, p - s);
          break;
        }
        case WAY_LOOK:
          sp = way;
          look = way->y;
          // nothing found where nothing must be
          if (!way->z) continue;
          p = s + way->x;
          break;
        default:
          sp = way;
          caps[way->x] = (i32)way->y;
          continue;
      }
      break;
    }
  }
  done:
  if (ways && __builtin_expect((size_t)(top - base) > 65536, 0)) porf_re_shrink();
  return to;
}
static PORF_NOINLINE u32 porf_re_ways_${U}(const u8* code, const ${U}* s, const ${U}* end, const ${U}* p, i32* caps, u32 flags) {
  return porf_re_at_${U}(code, s, end, p, caps, flags, 1);
}
static PORF_NOINLINE u32 porf_re_straight_${U}(const u8* code, const ${U}* s, const ${U}* end, const ${U}* p, i32* caps, u32 flags) {
  return porf_re_at_${U}(code, s, end, p, caps, flags, 0);
}
static PORF_NOINLINE u64 porf_re_search_${U}(const u8* blob, const ${U}* s, const ${U}* end, const ${U}* at, i32* caps, u32 places, u32 flags) {
  const int straight = blob[3] & ${wide ? 4 : 2};
  const ${U}* const last = end - PORF_RE_U16(blob);
  // where it can begin: 0 everywhere, 1 behind a line end, 2 at a character, 3 at one of a set, 4 only here
  const u32 how = (flags & 32) || (blob[2] == 1 && !(flags & 4)) ? 4 : ${wide ? 'blob[2] == 3 && (blob[3] & 1) ? 0 : ' : ''}blob[2];
${wide ? '' : '  porf_re_patience = (u32)(end - at) / 4 + 32;\n'}  for (;; at++) {
    switch (how) {
      case 1: ${wide ? 'while (at != s && at <= last && !porf_re_is_line(at[-1])) at++;' : 'if (at != s) at = porf_re_seek_u8(at - 1, last, porf_re_lines, 0) + 1;'} break;
      case 2: at = porf_re_unit_${U}(at, last + 1, PORF_RE_U16(blob + 4)); break;
      case 3: at = porf_re_seek_${U}(at, last + 1, blob + 8, 0); break;
    }
    if (at > last) return PORF_RE_NO;
    PORF_RE_CLEAR(caps, places);
    const u32 to = straight ? porf_re_straight_${U}(blob + 44, s, end, at, caps, flags) : porf_re_ways_${U}(blob + 44, s, end, at, caps, flags);
    if (to < PORF_RE_NOWHERE) return (u64)(at - s) << 32 | to;
    if (to == PORF_RE_FULL) return to;
    if (to == PORF_RE_NOWHERE || how == 4) return PORF_RE_NO;
${wide ? '    if ((flags & 144) && end - at > 1 && PORF_RE_TRAIL(at[1]) && PORF_RE_LEAD(*at)) at++;\n' : `    if (straight && porf_re_patience-- == 0 && porf_re_doubt(blob + 44, s, end, at, flags) != PORF_RE_NO) return PORF_RE_NO;
`}  }
}
// the first match that begins at from or later: where it begins << 32 | where it ends, or one of those
static inline u64 porf_re_find_${U}(const u8* blob, const ${U}* s, u32 len, u32 from, i32* caps, u32 places, u32 flags) {
  if ((u64)from + PORF_RE_U16(blob) > len) return PORF_RE_NO;
  if (blob[2] == 1 && !(flags & 36)) {
    if (from != 0) return PORF_RE_NO;
    if (blob[3] & ${wide ? 4 : 2}) {
      PORF_RE_CLEAR(caps, places);
      return porf_re_straight_${U}(blob + 44, s, s + len, s, caps, flags);
    }
  }
  return porf_re_search_${U}(blob, s, s + len, s + from, caps, places, flags);
}
`;
};

// whether there is a match at all, without ways back: what the matcher asks when it goes back too often
const AUTOMATON = `
// next holds the row to go to per character and for the end
#define PORF_DFA_ROW 257u
#define PORF_DFA_ROWS 64u
#define PORF_DFA_ITEMS 24u
#define PORF_DFA_MOST 240u
typedef struct {
  u32 bc, count;
  int anchored, word, line;
  u16* next;
  u32 size[PORF_DFA_ROWS], items[PORF_DFA_ROWS][PORF_DFA_ITEMS];
  u8 before[PORF_DFA_ROWS];
} porf_dfa;
// byte 40 of a blob is the number of its own, from 1, or 255 when there can't be one
static porf_dfa* porf_dfas[PORF_DFA_MOST];
static u32 porf_dfa_count = 0;
// before: 1 start of the input, 2 word, 4 line terminator
static u32 porf_dfa_state(porf_dfa* d, const u32* items, u32 n, u8 before) {
  for (u32 i = 0; i < d->count; i++) if (d->size[i] == n && d->before[i] == before && memcmp(d->items[i], items, n * 4) == 0) return i;
  if (d->count == PORF_DFA_ROWS) return ~0u;
  const u32 i = d->count;
  if ((i & 3u) == 0) {
    u16* const to = (u16*)realloc(d->next, (i + 4) * PORF_DFA_ROW * 2);
    if (!to) return ~0u;
    d->next = to;
  }
  memset(d->next + i * PORF_DFA_ROW, 0xff, PORF_DFA_ROW * 2);
  d->size[i] = n;
  d->before[i] = before;
  memcpy(d->items[i], items, n * 4);
  d->count = i + 1;
  return i;
}
// 0xfffe: matched, 0xfffd: never will, 0xfffc: not for an automaton, 0xfffb: starts over, else a row
PORF_NOINLINE static u32 porf_dfa_step(porf_dfa* d, u32 row, u32 c) {
  const u32 from = row / PORF_DFA_ROW;
  const u8* const bc = MEM + d->bc;
  const u8 before = d->before[from];
  // places in the bytecode << 8 | how much of a run or a text is done
  u32 stack[PORF_DFA_ITEMS * 8], seen[PORF_DFA_ITEMS * 8], out[PORF_DFA_ITEMS + 1], top = 0, saw = 0, n = 0;
  #define PORF_DFA_BAIL() { d->next[row + c] = 0xfffc; return 0xfffc; }
  #define PORF_DFA_ADD(item) { const u32 _x = (item); u32 _i = 0; while (_i < saw && seen[_i] != _x) _i++; if (_i == saw) { if (saw == PORF_DFA_ITEMS * 8) PORF_DFA_BAIL(); seen[saw++] = _x; stack[top++] = _x; } }
  #define PORF_DFA_EAT(item) { const u32 _x = (item); u32 _i = 0; while (_i < n && out[_i] < _x) _i++; if (_i == n || out[_i] != _x) { if (n == PORF_DFA_ITEMS) PORF_DFA_BAIL(); memmove(out + _i + 1, out + _i, (n - _i) * 4); out[_i] = _x; n++; } }
  #define PORF_DFA_GO(at) PORF_DFA_ADD(PORF_RE_U32(at) << 8)
  for (u32 i = 0; i < d->size[from]; i++) PORF_DFA_ADD(d->items[from][i]);
  while (top != 0) {
    const u32 item = stack[--top], at = item >> 8, k = item & 255u;
    if (at >= 1u << 23) PORF_DFA_BAIL();
    const u8* const pc = bc + at;
    const u32 after = (at + porf_re_size(pc)) << 8;
    switch (*pc) {
      case RE_ACCEPT: d->next[row + c] = 0xfffe; return 0xfffe;
      case RE_CHAR: if (c == pc[1]) PORF_DFA_EAT(after); break;
      case RE_WIDE: if (c < 256 && c == PORF_RE_U16(pc + 1)) PORF_DFA_EAT(after); break;
      case RE_PAIR: if (c < 256 && (c == PORF_RE_U16(pc + 1) || c == PORF_RE_U16(pc + 3))) PORF_DFA_EAT(after); break;
      case RE_SET: if (c < 256 && PORF_RE_IN(pc + 1, c)) PORF_DFA_EAT(after); break;
      case RE_CLASS: if (c < 256 && PORF_RE_IN(pc + 3, c)) PORF_DFA_EAT(after); break;
      case RE_ANY: if (c < 256) PORF_DFA_EAT(after); break;
      // lazy or not is all the same here
      case RE_RUN_CHAR: case RE_RUN_SET: case RE_RUN_CLASS: case RE_RUN_ANY: case RE_RUN_NOT: {
        const u32 min = PORF_RE_MIN(pc), max = PORF_RE_MAX(pc);
        if (min > 255 || (max != PORF_RE_ALL && max > 255)) PORF_DFA_BAIL();
        if (k >= min) PORF_DFA_ADD(after);
        if (c < 256 && k < max && porf_re_goes(pc, c)) PORF_DFA_EAT(at << 8 | (max == PORF_RE_ALL && k >= min ? k : k + 1));
        break;
      }
      case RE_FORK: PORF_DFA_GO(pc + 1); PORF_DFA_GO(pc + 5); break;
      case RE_CHOOSE: PORF_DFA_ADD(PORF_RE_U24(pc + 1) << 8); PORF_DFA_ADD(PORF_RE_U24(pc + 4) << 8); break;
      case RE_JUMP: PORF_DFA_GO(pc + 1); break;
      case RE_LOOP: PORF_DFA_GO(pc + 3); PORF_DFA_GO(pc + 7); break;
      case RE_LOOP_END: PORF_DFA_GO(pc + 3); break;
      case RE_LAZY_LOOP: PORF_DFA_ADD(after); PORF_DFA_GO(pc + 3); break;
      case RE_GROUP: case RE_CLEAR: PORF_DFA_ADD(after); break;
      case RE_START: if (before == 1) PORF_DFA_ADD(after); break;
      case RE_END: if (c == 256) PORF_DFA_ADD(after); break;
      case RE_EDGE: case RE_NO_EDGE: case RE_EDGE_I: case RE_NO_EDGE_I: {
        if (!d->word) { d->word = 1; return 0xfffb; }
        const int edge = (before == 2) != porf_re_is_word(c);
        if (edge == !(*pc & 1)) PORF_DFA_ADD(after);
        break;
      }
      case RE_LINE_START: if (!d->line) { d->line = 1; return 0xfffb; } if (before == 1 || before == 4) PORF_DFA_ADD(after); break;
      case RE_LINE_END: if (c == 256 || porf_re_is_line(c)) PORF_DFA_ADD(after); break;
      case RE_REJECT: case RE_POINT: break;
      case RE_SWITCH: {
        const u32 cases = PORF_RE_U16(pc + 1);
        for (u32 i = 0; i < cases; i++) if (pc[3 + i] == c) { PORF_DFA_EAT(PORF_RE_U32(pc + 3 + cases + i * 4) << 8); break; }
        break;
      }
      case RE_TEXT: if (c == pc[2 + k]) PORF_DFA_EAT(k + 1 == pc[1] ? after : item + 1); break;
      // no lookaround, repeated groups or counted loops
      default: PORF_DFA_BAIL();
    }
  }
  if (c == 256) return d->next[row + c] = 0xfffd;
  // the rest of the input is another chance
  if (!d->anchored) PORF_DFA_EAT(0);
  if (n == 0) return d->next[row + c] = 0xfffd;
  const u32 to = porf_dfa_state(d, out, n, d->word && porf_re_is_word(c) ? 2 : d->line && (c == 10 || c == 13) ? 4 : 0);
  if (to == ~0u) PORF_DFA_BAIL();
  return d->next[row + c] = (u16)(to * PORF_DFA_ROW);
}
// whether an expression can match from a place in n bytes on: 0 when it surely can't, -1 when there is no telling. What
// is before that place is not looked at, as if they began there
static i32 porf_regex_has(u32 blob, const u8* s, u32 n, u32 from, i32 anchored) {
  u8* const own = MEM + blob + 40;
  const u32 start = 0;
  if (*own == 255) return -1;
  if (*own == 0) {
    porf_dfa* const d = porf_dfa_count == PORF_DFA_MOST ? NULL : (porf_dfa*)calloc(1, sizeof(porf_dfa));
    if (!d) return -1;
    d->bc = blob + 44;
    d->anchored = anchored;
    if (porf_dfa_state(d, &start, 1, 1) != 0) { free(d); return -1; }
    porf_dfas[porf_dfa_count++] = d;
    *own = (u8)porf_dfa_count;
  }
  porf_dfa* const d = porf_dfas[*own - 1];
  u32 row = 0;
  const u16* next = d->next;
  for (u32 i = from; i <= n; i++) {
    // most chars change nothing, four can be looked up at once
    for (const u16* at = next + row; i + 4 <= n && at[s[i]] == row && at[s[i + 1]] == row && at[s[i + 2]] == row && at[s[i + 3]] == row;) i += 4;
    const u32 c = i == n ? 256u : s[i];
    u32 to = next[row + c];
    if (to >= 0xfffb) {
      if (to == 0xffff) { to = porf_dfa_step(d, row, c); next = d->next; }
      if (to == 0xfffe) return 1;
      if (to == 0xfffb) {
        d->count = 0;
        (void)porf_dfa_state(d, &start, 1, 1);
        next = d->next;
        row = 0;
        i = from - 1;
        continue;
      }
      if (to == 0xfffd) return 0;
      if (to == 0xfffc) { free(d->next); free(d); porf_dfas[*own - 1] = NULL; *own = 255; return -1; }
    }
    row = to;
  }
  return 0;
}
`;

export default call => BYTECODE + WAYS('u8', false) + `#define PORF_RE_FOLD(plain, c) (u32)${call('__Porffor_regex_mapCp')}((i32)(plain), (i32)(c))
PORF_CC i32 ${call('__Porffor_regex_mapCp')}(i32, i32);
` + WAYS('u16', true) + AUTOMATON + STACK + MATCHER('u8', false) + MATCHER('u16', true) + `
// what an expression of the library finds from a place on
static inline u64 porf_regex_find(u32 regexp, u32 input, i32 wide, u32 from, i32* caps) {
  const u8* const it = MEM + regexp, *const text = MEM + input;
  const u8* const blob = MEM + porf_load_un_u32(it + 12);
  const u32 flags = PORF_RE_U16(it + 4), places = PORF_RE_U16(it + 6) * 2, n = porf_load_un_u32(text);
  return wide ? porf_re_find_u16(blob, (const u16*)(text + 4), n, from, caps, places, flags) : porf_re_find_u8(blob, text + 4, n, from, caps, places, flags);
}
// @file
`;
