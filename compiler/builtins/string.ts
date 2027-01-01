export const __Porffor_strcmp = (a: any, b: any): boolean => {
  // a and b must be string or bytestring
  let eq: i32 = 0;
  Porffor.c`${eq} = porf_str_eq(${a}, ${b});`;
  return eq != 0;
};

export const __Porffor_strcat = (a: any, b: any): any => {
  // a and b must be string or bytestring
  let out: any = a;
  Porffor.c`${out} = porf_str_concat(${a}, ${b});`;
  return out;
};


export const __String_prototype_at = function (this: string, _index: any): string | undefined {
  const len: i32 = this.length;
  let index: number = ecma262.ToIntegerOrInfinity(_index);

  if (index < 0) index = len + index;
  if (Porffor.fastOr(index < 0, index >= len)) return undefined;

  const out: string = Porffor.malloc(8);
  Porffor.IR.storeI32(out, 0, 1); // out.length = 1

  Porffor.IR.storeU16(Porffor.IR.ptr(out), 4, Porffor.IR.loadU16(Porffor.IR.ptr(this) + index * 2, 4));
  return out;
};

export const __ByteString_prototype_at = function (this: bytestring, _index: any): bytestring | undefined {
  const len: i32 = this.length;
  let index: number = ecma262.ToIntegerOrInfinity(_index);

  if (index < 0) index = len + index;
  if (Porffor.fastOr(index < 0, index >= len)) return undefined;

  return __Porffor_bytestring_char(Porffor.IR.loadU8(Porffor.IR.ptr(this) + index, 4));
};

export const __String_prototype_charAt = function (this: string, _index: any): string | bytestring {
  const len: i32 = this.length;
  const index: number = ecma262.ToIntegerOrInfinity(_index);

  if (Porffor.fastOr(index < 0, index >= len)) return '';

  const out: string = Porffor.malloc(8);
  Porffor.IR.storeI32(out, 0, 1); // out.length = 1

  Porffor.IR.storeU16(Porffor.IR.ptr(out), 4, Porffor.IR.loadU16(Porffor.IR.ptr(this) + index * 2, 4));
  return out;
};

export const __ByteString_prototype_charAt = function (this: bytestring, _index: any): bytestring {
  const len: i32 = this.length;
  const index: number = ecma262.ToIntegerOrInfinity(_index);

  if (Porffor.fastOr(index < 0, index >= len)) return '';

  return __Porffor_bytestring_char(Porffor.IR.loadU8(Porffor.IR.ptr(this) + index, 4));
};

// str[index], out of range or non-integer indices are property lookups
export const __Porffor_string_get = (str: any, index: number): any => {
  if (Porffor.type(str) == Porffor.TYPES.bytestring) {
    const at: f64 = index;
    const ptr: i32 = Porffor.IR.ptr(str);
    let c: i32 = -1;
    Porffor.c`{ const u32 i = (u32)(i32)${at}; if (${at} >= 0.0 && ${at} < (f64)*(const u32*)(MEM + (u32)${ptr}) && (f64)i == ${at}) ${c} = MEM[(u32)${ptr} + 4u + i]; }`;
    if (c != -1) return __Porffor_bytestring_char(c);
  }
  if (Porffor.fastOr(index < 0, index >= str.length, Math.trunc(index) != index)) return __Porffor_object_get(str, index);

  if (Porffor.type(str) == Porffor.TYPES.bytestring) return __Porffor_bytestring_char(Porffor.IR.loadU8(Porffor.IR.ptr(str) + index, 4));

  const out: string = Porffor.malloc(8);
  Porffor.IR.storeI32(out, 0, 1);
  Porffor.IR.storeU16(Porffor.IR.ptr(out), 4, Porffor.IR.loadU16(Porffor.IR.ptr(str) + index * 2, 4));
  return out;
};

// Σ is ς after a cased letter and not before one, skipping case ignorables
export const __Porffor_string_finalSigma = (str: string, i: i32): boolean => {
  const len: i32 = str.length;
  const ptr: i32 = Porffor.IR.ptr(str);
  const cased: i32 = Porffor.IR.ptr(__Porffor_regex_ucdCased()) + 4;
  const ignorable: i32 = Porffor.IR.ptr(__Porffor_regex_ucdCaseIgnorable()) + 4;
  let k: i32 = i - 1;
  let after: boolean = false;
  while (k >= 0) {
    let cp: i32 = Porffor.IR.loadU16(ptr + k * 2, 4);
    k--;
    if (Porffor.fastAnd(cp >= 0xDC00, cp <= 0xDFFF, k >= 0)) {
      const hi: i32 = Porffor.IR.loadU16(ptr + k * 2, 4);
      if (Porffor.fastAnd(hi >= 0xD800, hi <= 0xDBFF)) {
        cp = 0x10000 + ((hi - 0xD800) << 10) + (cp - 0xDC00);
        k--;
      }
    }
    if (!__Porffor_regex_inRanges(ignorable, cp)) {
      after = __Porffor_regex_inRanges(cased, cp);
      break;
    }
  }
  if (!after) return false;

  k = i + 1;
  while (k < len) {
    let cp: i32 = Porffor.IR.loadU16(ptr + k * 2, 4);
    k++;
    if (Porffor.fastAnd(cp >= 0xD800, cp <= 0xDBFF, k < len)) {
      const lo: i32 = Porffor.IR.loadU16(ptr + k * 2, 4);
      if (Porffor.fastAnd(lo >= 0xDC00, lo <= 0xDFFF)) {
        cp = 0x10000 + ((cp - 0xD800) << 10) + (lo - 0xDC00);
        k++;
      }
    }
    if (!__Porffor_regex_inRanges(ignorable, cp)) return !__Porffor_regex_inRanges(cased, cp);
  }
  return true;
};

// case mappings of cps below 0x600, 0 for multi-cp ones
let __Porffor_string_upperTable: any = 0;
let __Porffor_string_lowerTable: any = 0;

export const __Porffor_string_caseTable = (upper: i32): i32 => {
  let table: any = upper ? __Porffor_string_upperTable : __Porffor_string_lowerTable;
  if (table === 0) {
    // typed so the gc marks it through the global
    table = __Porffor_regex_alloc(0x600 * 2);
    const ptr: i32 = Porffor.IR.ptr(table);
    for (let cp: i32 = 0; cp < 0x600; cp++) {
      let mapped: i32 = cp;
      if (cp < 128) {
        if (upper) {
          if (Porffor.fastAnd(cp >= 97, cp <= 122)) mapped -= 32;
        } else if (Porffor.fastAnd(cp >= 65, cp <= 90)) mapped += 32;
      } else {
        mapped = __Porffor_regex_mapCp(upper ? 2 : 3, cp);
        if (mapped > 0x10FFFF) mapped = 0;
      }
      Porffor.IR.storeU16(ptr + cp * 2, 0, mapped);
    }
    if (upper) __Porffor_string_upperTable = table;
      else __Porffor_string_lowerTable = table;
  }
  return Porffor.IR.ptr(table);
};

export const __Porffor_string_caseMap = (str: any, upper: i32): string => {
  const len: i32 = str.length;
  let wide: i32 = 0;
  if (Porffor.type(str) == Porffor.TYPES.string) wide = 1;
  const src: i32 = Porffor.IR.ptr(str);
  // only multi-cp mappings grow, to at most 3 units
  let cap: i32 = len;
  let out: string = Porffor.malloc(6 + cap * 2);
  if (wide) {
    // all ascii: plain loops that vectorize
    let acc: i32 = 0;
    let p: i32 = src;
    const end: i32 = src + len * 2;
    while (p < end) {
      acc |= Porffor.IR.loadU16(p, 4);
      p += 2;
    }
    if (acc < 128) {
      p = src;
      let q: i32 = Porffor.IR.ptr(out);
      if (upper) while (p < end) {
        let chr: i32 = Porffor.IR.loadU16(p, 4);
        if (Porffor.fastAnd(chr >= 97, chr <= 122)) chr -= 32;
        Porffor.IR.storeU16(q, 4, chr);
        p += 2;
        q += 2;
      } else while (p < end) {
        let chr: i32 = Porffor.IR.loadU16(p, 4);
        if (Porffor.fastAnd(chr >= 65, chr <= 90)) chr += 32;
        Porffor.IR.storeU16(q, 4, chr);
        p += 2;
        q += 2;
      }
      Porffor.IR.storeI32(out, 0, len);
      return out;
    }
  }
  const table: i32 = __Porffor_string_caseTable(upper);
  let i: i32 = 0;
  if (wide) {
    // ascii prefix, the rest below
    let p: i32 = src;
    let q: i32 = Porffor.IR.ptr(out);
    const end: i32 = src + len * 2;
    while (p < end) {
      let chr: i32 = Porffor.IR.loadU16(p, 4);
      if (chr >= 128) break;
      if (upper) {
        if (Porffor.fastAnd(chr >= 97, chr <= 122)) chr -= 32;
      } else if (Porffor.fastAnd(chr >= 65, chr <= 90)) chr += 32;
      Porffor.IR.storeU16(q, 4, chr);
      p += 2;
      q += 2;
    }
    i = (p - src) >> 1;
  }
  let j: i32 = i;
  for (; i < len; i++) {
    let cp: i32 = 0;
    if (wide) cp = Porffor.IR.loadU16(src + i * 2, 4);
      else cp = Porffor.IR.loadU8(src + i, 4);
    if (cp < 128) {
      if (upper) {
        if (Porffor.fastAnd(cp >= 97, cp <= 122)) cp -= 32;
      } else if (Porffor.fastAnd(cp >= 65, cp <= 90)) cp += 32;
      Porffor.IR.storeU16(Porffor.IR.ptr(out) + j * 2, 4, cp);
      j++;
      continue;
    }
    let mapped: i32 = 0x110000;
    if (cp < 0x600) {
      mapped = Porffor.IR.loadU16(table + cp * 2, 0);
      if (Porffor.fastAnd(mapped == 0, cp != 0)) mapped = 0x110000;
      if (Porffor.fastAnd(cp == 0x3A3, !upper)) if (__Porffor_string_finalSigma(str, i)) mapped = 0x3C2;
      if (mapped < 0x600) {
        Porffor.IR.storeU16(Porffor.IR.ptr(out) + j * 2, 4, mapped);
        j++;
        continue;
      }
    } else {
      if (Porffor.fastAnd(cp >= 0xD800, cp <= 0xDBFF, i + 1 < len)) {
        const lo: i32 = Porffor.IR.loadU16(src + (i + 1) * 2, 4);
        if (Porffor.fastAnd(lo >= 0xDC00, lo <= 0xDFFF)) {
          cp = 0x10000 + ((cp - 0xD800) << 10) + (lo - 0xDC00);
          i++;
        }
      }
      // lone surrogates stay
      if (Porffor.fastAnd(cp >= 0xD800, cp <= 0xDFFF)) mapped = cp;
        else mapped = __Porffor_regex_mapCp(upper ? 2 : 3, cp);
    }

    if (mapped > 0x10FFFF) {
      if (j + 3 + (len - i - 1) > cap) {
        cap = j + 3 + (len - i - 1) * 3;
        const grown: string = Porffor.malloc(6 + cap * 2);
        Porffor.IR.copy(Porffor.IR.ptr(grown) + 4, Porffor.IR.ptr(out) + 4, j * 2);
        out = grown;
      }
      j += __Porffor_regex_caseSpecial(upper, cp, Porffor.IR.ptr(out) + 4 + j * 2);
    } else if (mapped >= 0x10000) {
      mapped -= 0x10000;
      Porffor.IR.storeU16(Porffor.IR.ptr(out) + j * 2, 4, 0xD800 + (mapped >> 10));
      Porffor.IR.storeU16(Porffor.IR.ptr(out) + j * 2, 6, 0xDC00 + (mapped & 0x3FF));
      j += 2;
    } else {
      Porffor.IR.storeU16(Porffor.IR.ptr(out) + j * 2, 4, mapped);
      j++;
    }
  }

  Porffor.IR.storeI32(out, 0, j);
  return out;
};

export const __String_prototype_toUpperCase = function (this: string): string {
  return __Porffor_string_caseMap(this, 1);
};

export const __ByteString_prototype_toUpperCase = function (this: bytestring): string | bytestring {
  const len: i32 = this.length;

  // most already are: ascii without a-z
  const text: i32 = Porffor.IR.ptr(this);
  let same: i32 = 0;
  Porffor.c`{
    const u8* const s = MEM + (u32)${text} + 4;
    const u64 ones = 0x0101010101010101ull;
    u64 seen = 0;
    for (i32 i = 0; i < ${len}; i += 8) {
      u64 x;
      memcpy(&x, s + i, 8);
      if (${len} - i < 8) x &= (1ull << ((${len} - i) * 8)) - 1ull;
      const u64 low = x & ones * 127;
      seen |= x | ((low + ones * 31) & ~(low + ones * 5));
    }
    ${same} = (seen & ones * 128) == 0;
  }`;
  if (same != 0) return this;

  const out: bytestring = Porffor.malloc(6 + len);
  Porffor.IR.storeI32(out, 0, len);

  let i: i32 = Porffor.IR.ptr(this),
      j: i32 = Porffor.IR.ptr(out);

  const endPtr: i32 = i + len;
  while (i < endPtr) {
    let chr: i32 = Porffor.IR.loadU8(i++, 4);

    if (chr >= 97) {
      if (chr <= 122) chr -= 32;
        else if (chr >= 224) {
          // à-þ except ÷, ÿ µ ß leave latin-1
          if (chr == 255) return __Porffor_string_caseMap(this, 1);
          if (chr != 247) chr -= 32;
        } else if (Porffor.fastOr(chr == 181, chr == 223)) return __Porffor_string_caseMap(this, 1);
    }

    Porffor.IR.storeU8(j++, 4, chr);
  }

  return out;
};

export const __String_prototype_toLowerCase = function (this: string): string {
  return __Porffor_string_caseMap(this, 0);
};

export const __ByteString_prototype_toLowerCase = function (this: bytestring): bytestring {
  const len: i32 = this.length;

  // most already are: ascii without A-Z
  const text: i32 = Porffor.IR.ptr(this);
  let same: i32 = 0;
  Porffor.c`{
    const u8* const s = MEM + (u32)${text} + 4;
    const u64 ones = 0x0101010101010101ull;
    u64 seen = 0;
    for (i32 i = 0; i < ${len}; i += 8) {
      u64 x;
      memcpy(&x, s + i, 8);
      if (${len} - i < 8) x &= (1ull << ((${len} - i) * 8)) - 1ull;
      const u64 low = x & ones * 127;
      seen |= x | ((low + ones * 63) & ~(low + ones * 37));
    }
    ${same} = (seen & ones * 128) == 0;
  }`;
  if (same != 0) return this;

  const out: bytestring = Porffor.malloc(6 + len);
  Porffor.IR.storeI32(out, 0, len);

  let i: i32 = Porffor.IR.ptr(this),
      j: i32 = Porffor.IR.ptr(out);

  const endPtr: i32 = i + len;
  while (i < endPtr) {
    let chr: i32 = Porffor.IR.loadU8(i++, 4);

    // A-Z, À-Þ but ×
    if (chr <= 90) {
      if (chr >= 65) chr += 32;
    } else if (chr >= 192) if (Porffor.fastAnd(chr <= 222, chr != 215)) chr += 32;

    Porffor.IR.storeU8(j++, 4, chr);
  }

  return out;
};

export const __String_prototype_toLocaleUpperCase = function (this: string): string { return Porffor.callThis(__String_prototype_toUpperCase, this); };
export const __ByteString_prototype_toLocaleUpperCase = function (this: bytestring): string | bytestring { return Porffor.callThis(__ByteString_prototype_toUpperCase, this); };
export const __String_prototype_toLocaleLowerCase = function (this: string): string { return Porffor.callThis(__String_prototype_toLowerCase, this); };
export const __ByteString_prototype_toLocaleLowerCase = function (this: bytestring): bytestring { return Porffor.callThis(__ByteString_prototype_toLowerCase, this); };

export const __String_prototype_codePointAt = function (this: string, _index: any): u31 | undefined {
  const len: i32 = this.length;
  const index: number = ecma262.ToIntegerOrInfinity(_index);

  if (Porffor.fastOr(index < 0, index >= len)) return undefined;

  const c1: i32 = Porffor.IR.loadU16(Porffor.IR.ptr(this) + index * 2, 4);
  if (Porffor.fastAnd(c1 >= 0xD800, c1 <= 0xDBFF)) {
    // 1st char is leading surrogate, handle 2nd char
    // check oob
    if (index + 1 >= len) return c1;

    const c2: i32 = Porffor.IR.loadU16(Porffor.IR.ptr(this) + index * 2 + 2, 4);
    if (Porffor.fastAnd(c2 >= 0xDC00, c2 <= 0xDFFF)) {
      // 2nd char is trailing surrogate, return code point
      return (c1 << 10) + c2 - 56613888;
    }
  }

  return c1;
};

export const __ByteString_prototype_codePointAt = function (this: bytestring, _index: any): u8 | undefined {
  const len: i32 = this.length;
  const index: number = ecma262.ToIntegerOrInfinity(_index);

  if (Porffor.fastOr(index < 0, index >= len)) return undefined;

  // bytestrings cannot have surrogates, so just do charCodeAt
  return Porffor.IR.loadU8(Porffor.IR.ptr(this) + index, 4);
};

export const __Porffor_string_searchArg = (searchString: any): any => {
  if (Porffor.object.isObject(searchString)) {
    let isRegExp: boolean = false;
    if (Porffor.comptime.flag`hasType.regexp`) {
      isRegExp = __Porffor_regex_isRegExp(searchString);
    } else {
      const matcher: any = Porffor.object.get(searchString, Symbol.match);
      isRegExp = matcher !== undefined && !!matcher;
    }
    if (isRegExp) throw new TypeError('First argument must not be a regular expression');
  }
  if ((Porffor.type(searchString) | 0b10000000) == Porffor.TYPES.bytestring) return searchString;
  return ecma262.ToString(searchString);
};

// a utf-16 string as latin-1, undefined if a char does not fit
export const __Porffor_string_toLatin1 = (str: string): any => {
  const len: i32 = str.length;
  const out: bytestring = Porffor.malloc(6 + len);
  for (let i: i32 = 0; i < len; i++) {
    const c: i32 = Porffor.IR.loadU16(Porffor.IR.ptr(str) + i * 2, 4);
    if (c > 0xff) return undefined;
    Porffor.IR.storeU8(Porffor.IR.ptr(out) + i, 4, c);
  }

  out.length = len;
  return out;
};

export const __Porffor_string_clampPos = (pos: any, len: i32): i32 => {
  const n: number = ecma262.ToIntegerOrInfinity(pos);
  if (n <= 0) return 0;
  if (n >= len) return len;
  return n;
};

export const __Porffor_string_like = (str: any, other: any): any => {
  if (Porffor.type(str) == Porffor.type(other)) return other;
  return Porffor.type(str) == Porffor.TYPES.bytestring ? __Porffor_string_toLatin1(other) : Porffor.bytestringToString(other);
};

export const __Porffor_string_matches = (str: any, search: any, at: i32): boolean => {
  const wide: i32 = Porffor.type(str) == Porffor.TYPES.string ? 1 : 0;
  const len: i32 = Porffor.IR.loadI32(search, 0);
  let same: i32 = 0;
  Porffor.c`
    const u8* a = MEM + porf_jv_ptr(${str}) + 4 + (${at} << ${wide});
    const u8* b = MEM + porf_jv_ptr(${search}) + 4;
    ${same} = ${len} == 0 || (*a == *b && memcmp(a, b, (size_t)${len} << ${wide}) == 0);`;
  return same != 0;
};

export const __Porffor_string_startsWith = (str: any, search: any, position: any): boolean => {
  search = __Porffor_string_searchArg(search);
  const start: i32 = __Porffor_string_clampPos(position, Porffor.IR.loadI32(str, 0));
  search = __Porffor_string_like(str, search);
  if (search === undefined || Porffor.IR.loadI32(search, 0) > Porffor.IR.loadI32(str, 0) - start) return false;
  return __Porffor_string_matches(str, search, start);
};
export const __String_prototype_startsWith = function (this: string, searchString: any, position: any = undefined): boolean { return __Porffor_string_startsWith(this, searchString, position); };
export const __ByteString_prototype_startsWith = function (this: bytestring, searchString: any, position: any = undefined): boolean { return __Porffor_string_startsWith(this, searchString, position); };

export const __Porffor_string_endsWith = (str: any, search: any, endPosition: any): boolean => {
  search = __Porffor_string_searchArg(search);
  const len: i32 = Porffor.IR.loadI32(str, 0);
  const end: i32 = endPosition === undefined ? len : __Porffor_string_clampPos(endPosition, len);
  search = __Porffor_string_like(str, search);
  if (search === undefined || Porffor.IR.loadI32(search, 0) > end) return false;
  return __Porffor_string_matches(str, search, end - Porffor.IR.loadI32(search, 0));
};
export const __String_prototype_endsWith = function (this: string, searchString: any, endPosition: any = undefined): boolean { return __Porffor_string_endsWith(this, searchString, endPosition); };
export const __ByteString_prototype_endsWith = function (this: bytestring, searchString: any, endPosition: any = undefined): boolean { return __Porffor_string_endsWith(this, searchString, endPosition); };

// index of the first match from pos, else -1
export const __Porffor_string_find = (str: any, search: any, pos: i32): i32 => {
  let at: i32 = 0;
  Porffor.c`${at} = str_index(pk_obj(${str}), pk_obj(${search}), ${pos});`;
  return at;
};

export const __Porffor_string_indexOf = (str: any, search: any, position: any): i32 => {
  search = ecma262.ToString(search);
  return __Porffor_string_find(str, search, __Porffor_string_clampPos(position, Porffor.IR.loadI32(str, 0)));
};
export const __String_prototype_indexOf = function (this: string, searchString: any, position: any = 0): -1 | u31 { return __Porffor_string_indexOf(this, searchString, position); };
export const __ByteString_prototype_indexOf = function (this: bytestring, searchString: any, position: any = 0): -1 | u31 { return __Porffor_string_indexOf(this, searchString, position); };


export const __Porffor_string_lastPos = (position: any): number => {
  const n: number = ecma262.ToNumber(position);
  if (n != n) return Infinity;
  return ecma262.ToIntegerOrInfinity(n);
};

export const __Porffor_string_lastIndexOf = (str: any, search: any, position: any): i32 => {
  search = ecma262.ToString(search);
  const pos: number = __Porffor_string_lastPos(position);
  search = __Porffor_string_like(str, search);
  if (search === undefined || Porffor.IR.loadI32(search, 0) > Porffor.IR.loadI32(str, 0)) return -1;

  let start: i32 = Porffor.IR.loadI32(str, 0) - Porffor.IR.loadI32(search, 0);
  if (pos < start) start = pos < 0 ? 0 : pos;
  while (start >= 0 && !__Porffor_string_matches(str, search, start)) start--;
  return start;
};
export const __String_prototype_lastIndexOf = function (this: string, searchString: any, position: any = undefined): -1 | u31 { return __Porffor_string_lastIndexOf(this, searchString, position); };
export const __ByteString_prototype_lastIndexOf = function (this: bytestring, searchString: any, position: any = undefined): -1 | u31 { return __Porffor_string_lastIndexOf(this, searchString, position); };

export const __Porffor_string_includes = (str: any, search: any, position: any): boolean => {
  search = __Porffor_string_searchArg(search);
  return __Porffor_string_find(str, search, __Porffor_string_clampPos(position, Porffor.IR.loadI32(str, 0))) != -1;
};
export const __String_prototype_includes = function (this: string, searchString: any, position: any = undefined): boolean { return __Porffor_string_includes(this, searchString, position); };
export const __ByteString_prototype_includes = function (this: bytestring, searchString: any, position: any = undefined): boolean { return __Porffor_string_includes(this, searchString, position); };

export const __Porffor_string_pad = (str: any, _targetLength: any, padString: any, before: boolean): any => {
  const targetLength: number = ecma262.ToLength(_targetLength);
  if (targetLength <= Porffor.IR.loadI32(str, 0)) return str;

  let fill: any = padString === undefined ? ' ' : ecma262.ToString(padString);
  if (Porffor.IR.loadI32(fill, 0) == 0) return str;
  // as in v8
  if (targetLength > 536870888) throw new RangeError('Invalid string length');

  const wide: i32 = Porffor.fastAnd(Porffor.type(str) == Porffor.TYPES.bytestring, Porffor.type(fill) == Porffor.TYPES.bytestring) ? 0 : 1;
  if (wide) {
    if (Porffor.type(str) == Porffor.TYPES.bytestring) str = Porffor.bytestringToString(str);
    if (Porffor.type(fill) == Porffor.TYPES.bytestring) fill = Porffor.bytestringToString(fill);
  }

  const size: i32 = Porffor.IR.loadI32(str, 0) << wide;
  const todo: i32 = (targetLength << wide) - size;
  const out: i32 = Porffor.malloc(6 + size + todo);
  __Porffor_string_fill(before ? out : out + size, fill, Porffor.IR.loadI32(fill, 0) << wide, todo);
  Porffor.IR.copy(before ? out + 4 + todo : out + 4, Porffor.IR.ptr(str) + 4, size);
  Porffor.IR.storeI32(out, 0, targetLength);
  return wide ? (out as string) : (out as bytestring);
};
export const __String_prototype_padStart = function (this: string, _targetLength: any, padString: any = undefined): string { return __Porffor_string_pad(this, _targetLength, padString, true); };
export const __ByteString_prototype_padStart = function (this: bytestring, _targetLength: any, padString: any = undefined): string | bytestring { return __Porffor_string_pad(this, _targetLength, padString, true); };
export const __String_prototype_padEnd = function (this: string, _targetLength: any, padString: any = undefined): string { return __Porffor_string_pad(this, _targetLength, padString, false); };
export const __ByteString_prototype_padEnd = function (this: bytestring, _targetLength: any, padString: any = undefined): string | bytestring { return __Porffor_string_pad(this, _targetLength, padString, false); };


// relative: negative ones are from the end
export const __Porffor_string_range = (str: any, _start: any, _end: any, relative: i32): any => {
  const len: i32 = Porffor.IR.loadI32(str, 0);
  const first: f64 = Porffor.type(_start) == Porffor.TYPES.number ? _start : ecma262.ToNumber(_start);
  const last: f64 = Porffor.type(_end) == Porffor.TYPES.undefined ? len : Porffor.type(_end) == Porffor.TYPES.number ? _end : ecma262.ToNumber(_end);
  let start: i32 = 0;
  let end: i32 = 0;
  Porffor.c`f64 a = ${first} != ${first} ? 0.0 : trunc(${first}), b = ${last} != ${last} ? 0.0 : trunc(${last});
    if (${relative}) { if (a < 0) a += ${len}; if (b < 0) b += ${len}; }
    a = a < 0 ? 0 : a > ${len} ? ${len} : a;
    b = b < 0 ? 0 : b > ${len} ? ${len} : b;
    ${start} = (i32)(a < b || ${relative} ? a : b);
    ${end} = (i32)(a < b ? b : a);`;
  return __Porffor_string_cut(str, start, end);
};
export const __String_prototype_substring = function (this: string, _start: any, _end: any): string | bytestring { return __Porffor_string_range(this, _start, _end, 0); };
export const __ByteString_prototype_substring = function (this: bytestring, _start: any, _end: any): bytestring { return __Porffor_string_range(this, _start, _end, 0); };
export const __String_prototype_slice = function (this: string, _start: any, _end: any): string | bytestring { return __Porffor_string_range(this, _start, _end, 1); };
export const __ByteString_prototype_slice = function (this: bytestring, _start: any, _end: any): bytestring { return __Porffor_string_range(this, _start, _end, 1); };

export const __Porffor_string_substr = (str: any, _start: any, _length: any): any => {
  const len: i32 = Porffor.IR.loadI32(str, 0);
  let start: number = ecma262.ToIntegerOrInfinity(_start);
  if (start < 0) {
    start = len + start;
    if (start < 0) start = 0;
  }

  if (Porffor.type(_length) == Porffor.TYPES.undefined) _length = len - start;

  if (start > len) start = len;
  let length: number = ecma262.ToIntegerOrInfinity(_length);
  if (start + length > len) length = len - start;
  if (length < 0) length = 0;

  return __Porffor_string_cut(str, start, start + length);
};
export const __String_prototype_substr = function (this: string, _start: any, _length: any): string | bytestring { return __Porffor_string_substr(this, _start, _length); };
export const __ByteString_prototype_substr = function (this: bytestring, _start: any, _length: any): bytestring { return __Porffor_string_substr(this, _start, _length); };


// WhiteSpace and LineTerminator code units
export const __Porffor_string_isSpace = (c: i32): boolean =>
  Porffor.fastOr(c == 0x20, Porffor.fastAnd(c >= 0x9, c <= 0xd), c == 0xa0, c == 0x1680, Porffor.fastAnd(c >= 0x2000, c <= 0x200a), c == 0x2028, c == 0x2029, c == 0x202f, c == 0x205f, c == 0x3000, c == 0xfeff);

export const __Porffor_string_sub = (str: string, start: i32, end: i32): string => {
  if (Porffor.fastAnd(start == 0, end == str.length)) return str;
  const out: string = Porffor.malloc(6 + (end - start) * 2);
  Porffor.IR.copy(Porffor.IR.ptr(out) + 4, Porffor.IR.ptr(str) + 4 + start * 2, (end - start) * 2);
  out.length = end - start;
  return out;
};

export const __Porffor_bytestring_sub = (str: bytestring, start: i32, end: i32): bytestring => {
  if (Porffor.fastAnd(start == 0, end == str.length)) return str;
  const size: i32 = end - start;
  const out: bytestring = Porffor.malloc(6 + size);
  const to: i32 = Porffor.IR.ptr(out);
  const from: i32 = Porffor.IR.ptr(str) + start;
  Porffor.c`*(u32*)(MEM + (u32)${to}) = (u32)${size}; porf_copy(MEM + (u32)${to} + 4, MEM + (u32)${from} + 4, (size_t)${size});`;
  return out;
};

export const __Porffor_string_cut = (str: any, start: i32, end: i32): any =>
  Porffor.type(str) == Porffor.TYPES.bytestring ? __Porffor_bytestring_sub(str, start, end) : __Porffor_string_sub(str, start, end);

export const __String_prototype_trimStart = function (this: string): string {
  const len: i32 = this.length, ptr: i32 = Porffor.IR.ptr(this);
  let start: i32 = 0;
  while (start < len && __Porffor_string_isSpace(Porffor.IR.loadU16(ptr + start * 2, 4))) start++;
  return __Porffor_string_sub(this, start, len);
};

export const __ByteString_prototype_trimStart = function (this: bytestring): bytestring {
  const len: i32 = this.length, ptr: i32 = Porffor.IR.ptr(this);
  let start: i32 = 0;
  while (start < len && __Porffor_string_isSpace(Porffor.IR.loadU8(ptr + start, 4))) start++;
  return __Porffor_bytestring_sub(this, start, len);
};

export const __String_prototype_trimEnd = function (this: string): string {
  const ptr: i32 = Porffor.IR.ptr(this);
  let end: i32 = this.length;
  while (end > 0 && __Porffor_string_isSpace(Porffor.IR.loadU16(ptr + end * 2 - 2, 4))) end--;
  return __Porffor_string_sub(this, 0, end);
};

export const __ByteString_prototype_trimEnd = function (this: bytestring): bytestring {
  const ptr: i32 = Porffor.IR.ptr(this);
  let end: i32 = this.length;
  while (end > 0 && __Porffor_string_isSpace(Porffor.IR.loadU8(ptr + end - 1, 4))) end--;
  return __Porffor_bytestring_sub(this, 0, end);
};

export const __String_prototype_trim = function (this: string): string {
  const ptr: i32 = Porffor.IR.ptr(this);
  let start: i32 = 0, end: i32 = this.length;
  while (start < end && __Porffor_string_isSpace(Porffor.IR.loadU16(ptr + start * 2, 4))) start++;
  while (end > start && __Porffor_string_isSpace(Porffor.IR.loadU16(ptr + end * 2 - 2, 4))) end--;
  return __Porffor_string_sub(this, start, end);
};

export const __ByteString_prototype_trim = function (this: bytestring): bytestring {
  const ptr: i32 = Porffor.IR.ptr(this);
  let start: i32 = 0, end: i32 = this.length;
  while (start < end && __Porffor_string_isSpace(Porffor.IR.loadU8(ptr + start, 4))) start++;
  while (end > start && __Porffor_string_isSpace(Porffor.IR.loadU8(ptr + end - 1, 4))) end--;
  return __Porffor_bytestring_sub(this, start, end);
};


export const __Porffor_string_concat = (str: any, vals: any[]): any => {
  const valsLen: i32 = vals.length;
  for (let i: i32 = 0; i < valsLen; i++) str = __Porffor_concatStrings(str, vals[i]);
  return str;
};
export const __String_prototype_concat = function (this: string, ...vals: any[]): string { return __Porffor_string_concat(this, vals); };
export const __ByteString_prototype_concat = function (this: bytestring, ...vals: any[]): string | bytestring { return __Porffor_string_concat(this, vals); };

export const __Porffor_string_fill = (to: i32, str: any, size: i32, total: i32): void => {
  Porffor.c`
    u8* out = MEM + (u32)${to} + 4;
    const u8* in = MEM + porf_jv_ptr(${str}) + 4;
    u32 n = ${size} < ${total} ? ${size} : ${total};
    if (n == 1) { memset(out, *in, (size_t)${total}); n = (u32)${total}; } else porf_copy(out, in, n);
    for (; n < (u32)${total}; n *= 2) porf_copy(out + n, out, n < (u32)${total} - n ? n : (u32)${total} - n);`;
};

export const __Porffor_string_repeat = (str: any, cnt: any): any => {
  const count: number = ecma262.ToIntegerOrInfinity(cnt);
  if (Porffor.fastOr(count < 0, count == Infinity)) throw new RangeError('Invalid count value');

  const len: i32 = Porffor.IR.loadI32(str, 0);
  if (len == 0) return str;
  if (len * count > 536870888) throw new RangeError('Invalid string length');

  const wide: boolean = Porffor.type(str) == Porffor.TYPES.string;
  const size: i32 = wide ? len * 2 : len;
  const out: i32 = Porffor.malloc(6 + size * count);
  __Porffor_string_fill(out, str, size, size * count);
  Porffor.IR.storeI32(out, 0, len * count);
  return wide ? (out as string) : (out as bytestring);
};
export const __String_prototype_repeat = function (this: string, cnt: any): string { return __Porffor_string_repeat(this, cnt); };
export const __ByteString_prototype_repeat = function (this: bytestring, cnt: any): bytestring { return __Porffor_string_repeat(this, cnt); };

export const __Porffor_string_replaceText = (str: any, search: any, to: any, all: i32): any => {
  let out: any = str;
  Porffor.c`${out} = up_obj(str_replace(pk_obj(${str}), pk_obj(${search}), pk_obj(${to}), ${all}));`;
  return out;
};

// where a text is found in another, in str_spots. how many there are, at most this many
export const __Porffor_string_spots = (str: any, search: any, most: i32): i32 => {
  let count: i32 = 0;
  Porffor.c`${count} = (i32)str_finds(pk_obj(${str}), pk_obj(${search}), 0, (u32)${most});`;
  return count;
};

// the text between two numbers in memory, undefined when they are -1
export const __Porffor_string_atSpot = (str: any, at: i32): any => {
  let out: any = undefined;
  Porffor.c`const i32 *const p = (const i32*)(MEM + (u32)${at});
  if (p[0] >= 0) ${out} = up_obj(str_sub(pk_obj(${str}), (u32)p[0], (u32)p[1]));`;
  return out;
};

// a text with what f gives for each place in str_spots. names: of its groups, each with its number
export const __Porffor_string_replaceCalling = (str: any, count: i32, groups: i32, names: i32, f: any): any => {
  if (count == 0) return str;
  // f can search as well
  const size: i32 = groups * 8 + 8;
  let places: any = '';
  Porffor.c`const size_t bytes = (size_t)(u32)${count} * (u32)${size};
  ${places} = up_obj(STR_B(porf_bstr_new((u32)bytes), 0));
  memcpy(MEM + porf_jv_ptr(${places}) + 4, str_spots, bytes);`;

  const texts: any[] = Porffor.array.new(count);
  const many: boolean = Porffor.fastOr(groups > 1, names != 0);
  const args: any[] = Porffor.array.new(many ? groups + 4 : 0);
  let at: i32 = Porffor.IR.ptr(places) + 4;
  for (let i: i32 = 0; i < count; i++) {
    const start: i32 = Porffor.IR.loadI32(at, 0);
    const found: any = __Porffor_string_atSpot(str, at);
    let text: any;
    if (many) {
      Porffor.IR.storeI32(args, 0, 0);
      Porffor.array.fastPush(args, found);
      for (let k: i32 = 8; k < size; k += 8) Porffor.array.fastPush(args, __Porffor_string_atSpot(str, at + k));
      Porffor.array.fastPush(args, start);
      Porffor.array.fastPush(args, str);
      if (names != 0) Porffor.array.fastPush(args, __Porffor_regex_groupsObj(names, at + 8, str, Porffor.type(str), false));
      text = Porffor.call(f, args, undefined, undefined);
    } else if (groups == 0) text = f(found, start, str);
      else text = f(found, __Porffor_string_atSpot(str, at + 8), start, str);
    Porffor.array.fastPush(texts, ecma262.ToString(text));
    at += size;
  }

  const error: i32 = Porffor.TYPES.rangeerror;
  let out: any = '';
  Porffor.c`const u64 s = pk_obj(${str}), *text = (const u64*)(MEM + PORF_ARR_ENT(porf_jv_ptr(${texts})));
  const i32 *const from = (const i32*)(MEM + porf_jv_ptr(${places}) + 4);
  const u32 n = SLEN(s), each = (u32)${size} / 4;
  u32 wide = SWIDE(s), last = 0;
  u64 total = n;
  for (u32 i = 0; i < (u32)${count}; i++) {
    total += SLEN(text[i]) - (u64)(from[i * each + 1] - from[i * each]);
    wide |= SWIDE(text[i]);
  }
  if (total > 0x1FFFFFE8) porf_throw_text(${error}, "Invalid string length");
  if (total != 0) {
    const u32 r = str_new((u32)total, wide);
    u8 *to = MEM + r + 4;
    const u8 *const end = MEM + r + ((4 + (total << wide) + 15) & ~15ull) - 16;
    for (u32 i = 0; i < (u32)${count}; i++) {
      to = put_part(to, s, last, (u32)from[i * each], wide, end);
      to = put_part(to, text[i], 0, SLEN(text[i]), wide, end);
      last = (u32)from[i * each + 1];
    }
    put_part(to, s, last, n, wide, end);
    ${out} = up_obj(STR_B(r, wide));
  }`;
  return out;
};

export const __Porffor_string_replace = (str: any, searchValue: any, replaceValue: any) => {
  if (Porffor.comptime.flag`hasType.regexp`) {
    if (Porffor.fastOr((Porffor.type(replaceValue) | 0b10000000) == Porffor.TYPES.bytestring, Porffor.type(replaceValue) == Porffor.TYPES.function)) if (__Porffor_regex_plain(str, searchValue, 3, Symbol.replace, __RegExp_prototype_Symbol_replace)) {
      const replaced: any = __Porffor_regex_replaceDirect(searchValue, str, replaceValue);
      if (replaced !== undefined) return replaced;
    }
  }

  if (Porffor.object.isObject(searchValue)) {
    const replacer: any = __Porffor_regex_getData(searchValue, Symbol.replace);
    if (Porffor.comptime.flag`hasType.regexp`) {
      if (replacer === __RegExp_prototype_Symbol_replace) return Porffor.callThis(__RegExp_prototype_Symbol_replace, searchValue, str, replaceValue);
    }
    if (replacer != null) return Porffor.callThis(replacer, searchValue, str, replaceValue);
  }

  if ((Porffor.type(str) | 0b10000000) != Porffor.TYPES.bytestring) str = ecma262.ToString(str);
  searchValue = ecma262.ToString(searchValue);
  if (typeof replaceValue != 'function') return __Porffor_string_replaceText(str, searchValue, ecma262.ToString(replaceValue), 0);
  return __Porffor_string_replaceCalling(str, __Porffor_string_spots(str, searchValue, 1), 0, 0, replaceValue);
};

export const __String_prototype_replace = function <T>(this: any, searchValue: T, replaceValue: any): T extends RegExp ? string | bytestring : T extends object ? any : string | bytestring {
  if (this == null) throw new TypeError('String.prototype.replace called on null or undefined');
  return __Porffor_string_replace(this, searchValue, replaceValue);
};

export const __ByteString_prototype_replace = function <T>(this: bytestring, searchValue: T, replaceValue: any): T extends RegExp ? string | bytestring : T extends object ? any : string | bytestring {
  return __Porffor_string_replace(this, searchValue, replaceValue);
};

export const __Porffor_string_replaceAll = (str: any, searchValue: any, replaceValue: any) => {
  if (Porffor.object.isObject(searchValue)) {
    if (__Porffor_regex_isRegExp(searchValue)) {
      const flags: any = __Porffor_regex_getData(searchValue, 'flags');
      if (flags == null) throw new TypeError('RegExp flags is null or undefined');
      if (!__Porffor_regex_flagIn(ecma262.ToString(flags), 103)) throw new TypeError('String.prototype.replaceAll called with a non-global RegExp argument');
    }

    const replacer: any = __Porffor_regex_getData(searchValue, Symbol.replace);
    if (Porffor.comptime.flag`hasType.regexp`) {
      if (replacer === __RegExp_prototype_Symbol_replace) return Porffor.callThis(__RegExp_prototype_Symbol_replace, searchValue, str, replaceValue);
    }
    if (replacer != null) return Porffor.callThis(replacer, searchValue, str, replaceValue);
  }

  if ((Porffor.type(str) | 0b10000000) != Porffor.TYPES.bytestring) str = ecma262.ToString(str);
  searchValue = ecma262.ToString(searchValue);
  if (typeof replaceValue != 'function') return __Porffor_string_replaceText(str, searchValue, ecma262.ToString(replaceValue), 1);
  return __Porffor_string_replaceCalling(str, __Porffor_string_spots(str, searchValue, -1), 0, 0, replaceValue);
};

export const __String_prototype_replaceAll = function <T>(this: any, searchValue: T, replaceValue: any): T extends RegExp ? string | bytestring : T extends object ? any : string | bytestring {
  if (this == null) throw new TypeError('String.prototype.replaceAll called on null or undefined');
  return __Porffor_string_replaceAll(this, searchValue, replaceValue);
};

export const __ByteString_prototype_replaceAll = function <T>(this: bytestring, searchValue: T, replaceValue: any): T extends RegExp ? string | bytestring : T extends object ? any : string | bytestring {
  return __Porffor_string_replaceAll(this, searchValue, replaceValue);
};


// the texts between the places in str_spots and those of their groups, at most this many. split: 0 for only those at the places, -1 for each character
export const __Porffor_string_parts = (str: any, count: i32, groups: i32, most: number, split: i32): any[] => {
  const type: i32 = Porffor.TYPES.array;
  let out: any = undefined;
  Porffor.c`const u64 s = pk_obj(${str});
  const u32 each = (u32)${groups} + 1, all = (u32)${count} * each + (${split} > 0), n = ${most} < all ? (u32)${most} : all;
  // many are in a block of their own: the collector only looks at the new ones
  const u32 a = porf_arr_new(n > 512 ? 0 : (i32)n, 4), entries = porf_arr_grow(a, n);
  PORF_ARR_LEN(a) = (i32)n;
  const i32 *p = str_spots;
  for (u32 k = 0, i = 0, at = 0; k < n; k++) {
    u64 part;
    if (${split} < 0) part = str_char(str_unit(s, k));
      else if (i != 0 || !${split}) part = p[i * 2] < 0 ? JV_UNDEFINED_BITS : str_sub(s, (u32)p[i * 2], (u32)p[i * 2 + 1]);
      else part = str_sub(s, at, k + 1 < all ? (u32)p[0] : SLEN(s));
    *(u64*)(MEM + entries + (size_t)k * 8) = part;
    if (entries == a + 16) porf_gc_card_fast(a); else porf_gc_barrier_slot(a, entries, entries + k * 8);
    if (${split} >= 0 && ++i == each && k + 1 < all) { at = (u32)p[1]; p += each * 2; i = 0; }
  }
  ${out} = porf_box(a, ${type});`;
  return out;
};

// by a regexp without own props that isn't sticky
export const __Porffor_string_splitRegex = (str: any, regexp: any, limit: number): any[] => {
  if (limit == 0) return Porffor.array.new(4);
  const groups: i32 = Porffor.IR.loadU16(regexp, 6);
  let count: i32 = 0;
  if (Porffor.IR.loadI32(str, 0) == 0) {
    if (__Porffor_regex_seek(regexp, str, 0) != -1) {
      if (Porffor.comptime.flag`hasFunc.__Porffor_regex_legacyGet`) __Porffor_regex_legacyLast(regexp, str, 0);
      return Porffor.array.new(4);
    }
  } else count = __Porffor_regex_spots(regexp, str, 0, limit < 2147483647 ? Math.ceil(limit / (groups + 1)) : -1, groups, 1);
  return __Porffor_string_parts(str, count, groups, limit, 1);
};

export const __Porffor_string_split = (str: any, separator: any, limit: any): any => {
  if (Porffor.comptime.flag`hasType.regexp`) {
    if (Porffor.fastOr(limit === undefined, Porffor.type(limit) == Porffor.TYPES.number)) if (__Porffor_regex_plain(str, separator, 4, Symbol.split, __RegExp_prototype_Symbol_split)) {
      if ((Porffor.IR.loadU16(separator, 4) & 0b00100000) == 0) if (__Porffor_object_speciesKnown(Porffor.TYPES.regexp)) return __Porffor_string_splitRegex(str, separator, __Porffor_regex_splitLimit(limit));
    }
  }
  if (Porffor.object.isObject(separator)) {
    const splitter: any = __Porffor_regex_getData(separator, Symbol.split);
    if (Porffor.comptime.flag`hasType.regexp`) {
      if (splitter === __RegExp_prototype_Symbol_split) return Porffor.callThis(__RegExp_prototype_Symbol_split, separator, str, limit);
    }
    if (splitter != null) return Porffor.callThis(splitter, separator, str, limit);
  }

  const most: number = __Porffor_regex_splitLimit(limit);
  const whole: boolean = separator === undefined;
  separator = ecma262.ToString(separator);
  if (most == 0) return Porffor.array.new(4);
  if (whole) return __Porffor_string_parts(str, 0, 0, 1, 1);
  if (Porffor.IR.loadI32(separator, 0) == 0) return __Porffor_string_parts(str, Porffor.IR.loadI32(str, 0), 0, most, -1);
  return __Porffor_string_parts(str, __Porffor_string_spots(str, separator, most < 2147483647 ? most : -1), 0, most, 1);
};
export const __String_prototype_split = function <T>(this: string, separator: T, limit: any): T extends RegExp ? (string | bytestring | undefined)[] : T extends object ? any : (string | bytestring)[] { return __Porffor_string_split(this, separator, limit); };
export const __ByteString_prototype_split = function <T>(this: bytestring, separator: T, limit: any): T extends RegExp ? (string | bytestring | undefined)[] : T extends object ? any : (string | bytestring)[] { return __Porffor_string_split(this, separator, limit); };


// decoded normalization data: page number per cp >> 8 (u8), pages of record indices (u16),
// records (i32 mapping length << 10 | not composed back << 9 | compat << 8 | ccc, then its cps), hash of composed cps (i32)
let __Porffor_string_normData: any = 0;
let __Porffor_string_normPages: i32 = 0;
let __Porffor_string_normRecords: i32 = 0;
let __Porffor_string_normPairs: i32 = 0;
let __Porffor_string_normPos: i32 = 0;

export const __Porffor_string_normVarint = (): i32 => {
  let v: i32 = 0;
  let shift: i32 = 0;
  while (true) {
    const b: i32 = Porffor.IR.loadU8(__Porffor_string_normPos, 0);
    __Porffor_string_normPos += 1;
    v |= (b & 127) << shift;
    if (b < 128) return v;
    shift += 7;
  }
};

export const __Porffor_string_normSetRecord = (cp: i32, index: i32): void => {
  const data: i32 = Porffor.IR.ptr(__Porffor_string_normData);
  let page: i32 = Porffor.IR.loadU8(data + (cp >> 8), 0);
  if (page == 0) {
    page = ++__Porffor_string_normPages;
    Porffor.IR.storeU8(data + (cp >> 8), 0, page);
  }
  Porffor.IR.storeU16(data + 768 + page * 512 + (cp & 255) * 2, 0, index);
};

// address of cp's record, an empty one for most
export const __Porffor_string_normRecord = (cp: i32): i32 => {
  if (cp >= 0x30000) return __Porffor_string_normRecords;
  const data: i32 = Porffor.IR.ptr(__Porffor_string_normData);
  return __Porffor_string_normRecords + Porffor.IR.loadU16(data + 768 + Porffor.IR.loadU8(data + (cp >> 8), 0) * 512 + (cp & 255) * 2, 0) * 4;
};

export const __Porffor_string_normPair = (a: i32, b: i32): i32 => (a * 67 + b * 3) & 2047;

// see compiler/gen/unicode.mjs for the encoding
export const __Porffor_string_normInit = (): void => {
  if (__Porffor_string_normData !== 0) return;
  __Porffor_string_normPos = Porffor.IR.ptr(__Porffor_regex_ucdNorm()) + 4;
  const pagesSize: i32 = 768 + (__Porffor_string_normVarint() + 1) * 512;
  const recordsSize: i32 = __Porffor_string_normVarint() * 4;
  __Porffor_string_normData = __Porffor_regex_alloc(pagesSize + recordsSize + 2048 * 4);
  const data: i32 = Porffor.IR.ptr(__Porffor_string_normData);
  Porffor.IR.fill(data, 0, pagesSize + recordsSize + 2048 * 4);
  __Porffor_string_normRecords = data + pagesSize;
  __Porffor_string_normPairs = data + pagesSize + recordsSize;

  const column: i32 = Porffor.malloc(18 * 4);
  Porffor.IR.fill(column, 0, 18 * 4);
  let next: i32 = 1;
  let cp: i32 = 0;
  for (let runs: i32 = __Porffor_string_normVarint(); runs > 0; runs--) {
    cp += __Porffor_string_normVarint();
    const flags: i32 = __Porffor_string_normVarint();
    const count: i32 = __Porffor_string_normVarint() + 1;
    const len: i32 = (flags >> 2) + 1;
    for (let i: i32 = 0; i < count; i++) {
      __Porffor_string_normSetRecord(cp + i, next + i * (len + 1));
      Porffor.IR.storeI32(__Porffor_string_normRecords + (next + i * (len + 1)) * 4, 0, len << 10 | (flags & 3) << 8);
    }

    for (let j: i32 = 0; j < len; j++) {
      let x: i32 = Porffor.IR.loadI32(column + j * 4, 0);
      let delta: i32 = 0;
      let repeats: i32 = 0;
      for (let i: i32 = 0; i < count; i++) {
        if (repeats > 0) repeats--;
          else {
            delta = __Porffor_string_normVarint();
            if (delta == 1) {
              delta = __Porffor_string_normVarint();
              repeats = __Porffor_string_normVarint() + 2;
            } else if (delta > 0) delta--;
          }

        if (delta & 1) x -= (delta + 1) >> 1;
          else x += delta >> 1;
        Porffor.IR.storeI32(__Porffor_string_normRecords + (next + i * (len + 1) + j) * 4, 4, x);
      }
      Porffor.IR.storeI32(column + j * 4, 0, x);
    }

    if ((flags & 3) == 0) for (let i: i32 = 0; i < count; i++) {
      const record: i32 = __Porffor_string_normRecord(cp + i);
      let slot: i32 = __Porffor_string_normPair(Porffor.IR.loadI32(record, 4), Porffor.IR.loadI32(record, 8));
      while (Porffor.IR.loadI32(__Porffor_string_normPairs + slot * 4, 0) != 0) slot = (slot + 1) & 2047;
      Porffor.IR.storeI32(__Porffor_string_normPairs + slot * 4, 0, cp + i);
    }

    next += count * (len + 1);
    cp += count;
  }

  cp = 0;
  for (let runs: i32 = __Porffor_string_normVarint(); runs > 0; runs--) {
    cp += __Porffor_string_normVarint();
    const end: i32 = cp + __Porffor_string_normVarint() + 1;
    // starters here can follow in a composition
    const ccc: i32 = Porffor.IR.loadU8(__Porffor_string_normPos, 0);
    __Porffor_string_normPos += 1;
    Porffor.IR.storeI32(__Porffor_string_normRecords + next * 4, 0, 0x200 | ccc);
    for (; cp < end; cp++) __Porffor_string_normSetRecord(cp, next);
    next++;
  }
};

// buffer: count, capacity, then cp << 8 | ccc in canonical order, moves to grow
export const __Porffor_string_normPush = (_buffer: i32, cp: i32, ccc: i32): i32 => {
  let buffer: i32 = _buffer;
  let i: i32 = Porffor.IR.loadI32(buffer, 0);
  if (i == Porffor.IR.loadI32(buffer, 4)) {
    buffer = Porffor.malloc(8 + i * 8);
    Porffor.IR.copy(buffer, _buffer, 8 + i * 4);
    Porffor.IR.storeI32(buffer, 4, i * 2);
  }
  Porffor.IR.storeI32(buffer, 0, i + 1);

  if (ccc != 0) while (i > 0) {
    const last: i32 = Porffor.IR.loadI32(buffer + i * 4, 4);
    if ((last & 255) <= ccc) break;
    Porffor.IR.storeI32(buffer + i * 4, 8, last);
    i--;
  }
  Porffor.IR.storeI32(buffer + i * 4, 8, cp << 8 | ccc);
  return buffer;
};

export const __Porffor_string_normDecompose = (_buffer: i32, cp: i32, compat: boolean): i32 => {
  let buffer: i32 = _buffer;
  if (Porffor.fastAnd(cp >= 0xAC00, cp <= 0xD7A3)) {
    const s: i32 = cp - 0xAC00;
    const t: i32 = s % 28;
    buffer = __Porffor_string_normPush(buffer, 0x1100 + Math.floor(s / 588), 0);
    buffer = __Porffor_string_normPush(buffer, 0x1161 + Math.floor((s % 588) / 28), 0);
    if (t != 0) buffer = __Porffor_string_normPush(buffer, 0x11A7 + t, 0);
    return buffer;
  }

  const record: i32 = __Porffor_string_normRecord(cp);
  const flags: i32 = Porffor.IR.loadI32(record, 0);
  const len: i32 = flags >> 10;
  if (len == 0 || ((flags & 0x100) != 0 && !compat)) return __Porffor_string_normPush(buffer, cp, flags & 255);
  for (let i: i32 = 0; i < len; i++) buffer = __Porffor_string_normDecompose(buffer, Porffor.IR.loadI32(record + i * 4, 4), compat);
  return buffer;
};

// 0 if a and b do not compose
export const __Porffor_string_normCompose = (a: i32, b: i32): i32 => {
  if (Porffor.fastAnd(a >= 0x1100, a <= 0x1112, b >= 0x1161, b <= 0x1175)) return 0xAC00 + ((a - 0x1100) * 21 + (b - 0x1161)) * 28;
  if (Porffor.fastAnd(a >= 0xAC00, a <= 0xD7A3, b >= 0x11A8, b <= 0x11C2)) return (a - 0xAC00) % 28 == 0 ? a + (b - 0x11A7) : 0;

  let slot: i32 = __Porffor_string_normPair(a, b);
  while (true) {
    const cp: i32 = Porffor.IR.loadI32(__Porffor_string_normPairs + slot * 4, 0);
    if (cp == 0) return 0;
    const record: i32 = __Porffor_string_normRecord(cp);
    if (Porffor.fastAnd(Porffor.IR.loadI32(record, 4) == a, Porffor.IR.loadI32(record, 8) == b)) return cp;
    slot = (slot + 1) & 2047;
  }
};

export const __Porffor_string_cpAt = (str: string, i: i32): i32 => {
  const c: i32 = str.charCodeAt(i);
  if (Porffor.fastAnd(c >= 0xD800, c <= 0xDBFF, i + 1 < str.length)) {
    const lo: i32 = str.charCodeAt(i + 1);
    if (Porffor.fastAnd(lo >= 0xDC00, lo <= 0xDFFF)) return 0x10000 + ((c - 0xD800) << 10) + (lo - 0xDC00);
  }
  return c;
};

// may miss some normalized strings
export const __Porffor_string_isNormalized = (str: string, i: i32, compat: boolean, compose: boolean): boolean => {
  const len: i32 = str.length;
  for (; i < len; i++) {
    const cp: i32 = __Porffor_string_cpAt(str, i);
    if (cp > 0xFFFF) i++;
    if (Porffor.fastAnd(!compose, cp >= 0xAC00, cp <= 0xD7A3)) return false;
    let record: i32 = __Porffor_string_normRecord(cp);
    let flags: i32 = Porffor.IR.loadI32(record, 0);
    while (flags != 0) {
      if (compat || !compose || (flags & 0x300) != 0) return false;
      // composed, but its first part could follow in another composition
      record = __Porffor_string_normRecord(Porffor.IR.loadI32(record, 4));
      flags = Porffor.IR.loadI32(record, 0);
    }
  }
  return true;
};

export const __Porffor_string_normalize = (_str: any, form: any): any => {
  let compat: boolean = false;
  let compose: boolean = true;
  if (form !== undefined) {
    form = ecma262.ToString(form);
    compat = form == 'NFKC' || form == 'NFKD';
    compose = form == 'NFC' || form == 'NFKC';
    if (!compat && !compose && form != 'NFD') throw new RangeError('Invalid normalization form');
  }

  // the first char the form could change
  let limit: i32 = 0xC0;
  if (compat) limit = 0xA0;
    else if (compose) limit = 0x300;

  const len: i32 = _str.length;
  let start: i32 = 0;
  while (start < len && _str.charCodeAt(start) < limit) start++;
  if (start == len) return _str;

  __Porffor_string_normInit();
  let str: string = _str;
  if (Porffor.type(_str) == Porffor.TYPES.bytestring) str = Porffor.bytestringToString(_str);
  if (__Porffor_string_isNormalized(str, start, compat, compose)) return _str;

  let buffer: i32 = Porffor.malloc(8 + (len + 16) * 4);
  Porffor.IR.storeI32(buffer, 0, 0);
  Porffor.IR.storeI32(buffer, 4, len + 16);
  for (let i: i32 = 0; i < len; i++) {
    const cp: i32 = __Porffor_string_cpAt(str, i);
    if (cp > 0xFFFF) i++;
    if (cp < 0xA0) buffer = __Porffor_string_normPush(buffer, cp, 0);
      else buffer = __Porffor_string_normDecompose(buffer, cp, compat);
  }

  let count: i32 = Porffor.IR.loadI32(buffer, 0);
  if (compose) {
    const all: i32 = count;
    let starter: i32 = 0; // address of the last starter
    let lastCcc: i32 = 0;
    count = 0;
    for (let i: i32 = 0; i < all; i++) {
      const x: i32 = Porffor.IR.loadI32(buffer + i * 4, 8);
      const ccc: i32 = x & 255;
      // blocked by a mark of the same or a higher class in between
      if (starter != 0 && (lastCcc == 0 || lastCcc < ccc)) {
        const cp: i32 = __Porffor_string_normCompose(Porffor.IR.loadI32(starter, 8) >> 8, x >> 8);
        if (cp != 0) {
          Porffor.IR.storeI32(starter, 8, cp << 8);
          continue;
        }
      }

      Porffor.IR.storeI32(buffer + count * 4, 8, x);
      if (ccc == 0) starter = buffer + count * 4;
      lastCcc = ccc;
      count++;
    }
  }

  let units: i32 = count;
  let bits: i32 = 0;
  for (let i: i32 = 0; i < count; i++) {
    const cp: i32 = Porffor.IR.loadI32(buffer + i * 4, 8) >> 8;
    bits |= cp;
    if (cp > 0xFFFF) units++;
  }

  if (bits < 0x100) {
    const out: bytestring = Porffor.malloc(6 + units);
    for (let i: i32 = 0; i < count; i++) Porffor.IR.storeU8(Porffor.IR.ptr(out) + i, 4, Porffor.IR.loadI32(buffer + i * 4, 8) >> 8);
    out.length = units;
    return out;
  }

  const out: string = Porffor.malloc(6 + units * 2);
  let ptr: i32 = Porffor.IR.ptr(out);
  for (let i: i32 = 0; i < count; i++) {
    let cp: i32 = Porffor.IR.loadI32(buffer + i * 4, 8) >> 8;
    if (cp > 0xFFFF) {
      cp -= 0x10000;
      Porffor.IR.storeU16(ptr, 4, 0xD800 + (cp >> 10));
      ptr += 2;
      cp = 0xDC00 + (cp & 0x3FF);
    }
    Porffor.IR.storeU16(ptr, 4, cp);
    ptr += 2;
  }
  out.length = units;
  return out;
};

// 22.1.3.15 String.prototype.normalize ([ form ])
// https://tc39.es/ecma262/#sec-string.prototype.normalize
export const __String_prototype_normalize = function (this: string, form: any = undefined): string | bytestring { return __Porffor_string_normalize(this, form); };
export const __ByteString_prototype_normalize = function (this: bytestring, form: any = undefined): string | bytestring { return __Porffor_string_normalize(this, form); };


// replaced by intl when the program names localeCompare
export const __Porffor_string_compare = (a: any, b: any): i32 => {
  const aLen: i32 = a.length;
  const bLen: i32 = b.length;
  const len: i32 = aLen < bLen ? aLen : bLen;
  for (let i: i32 = 0; i < len; i++) {
    const x: i32 = a.charCodeAt(i);
    const y: i32 = b.charCodeAt(i);
    if (x > y) return 1;
    if (y > x) return -1;
  }

  if (aLen > bLen) return 1;
  if (bLen > aLen) return -1;
  return 0;
};

// in en-US, 2 when it takes more than this. per character: order of the letters << 8 | accent << 1 | upper case
export const __Porffor_string_localeOrder = (a: i32, b: i32, aWide: i32, bWide: i32): i32 => {
  let out: i32 = 0;
  Porffor.c`{
    static const u16 ranks[256] = {
      0, 0, 0, 0, 0, 0, 0, 0, 0, 256, 512, 768, 1024, 1280, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      1536, 3072, 4096, 7168, 9728, 7424, 6912, 3840, 4352, 4608, 6144, 8192, 2304, 2048, 3584, 6400, 9984, 10240, 10496, 10752, 11008, 11264, 11520, 11776, 12032, 12288, 2816, 2560, 8448, 8704, 8960, 3328,
      5888, 12545, 12801, 13057, 13313, 13569, 13825, 14081, 14337, 14593, 14849, 15105, 15361, 15617, 15873, 16129, 16385, 16641, 16897, 17153, 17409, 17665, 17921, 18177, 18433, 18689, 18945, 4864, 6656, 5120, 7936, 1792,
      7680, 12544, 12800, 13056, 13312, 13568, 13824, 14080, 14336, 14592, 14848, 15104, 15360, 15616, 15872, 16128, 16384, 16640, 16896, 17152, 17408, 17664, 17920, 18176, 18432, 18688, 18944, 5376, 9216, 5632, 9472, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      12559, 12555, 12565, 12579, 12573, 12569, 0, 13097, 13583, 13579, 13589, 13597, 14607, 14603, 14613, 14621, 13361, 15907, 16143, 16139, 16149, 16163, 16157, 0, 16167, 17679, 17675, 17685, 17693, 18699, 19201, 0,
      12558, 12554, 12564, 12578, 12572, 12568, 0, 13096, 13582, 13578, 13588, 13596, 14606, 14602, 14612, 14620, 13360, 15906, 16142, 16138, 16148, 16162, 16156, 0, 16166, 17678, 17674, 17684, 17692, 18698, 19200, 18716
    };
    const u8 *const p = MEM + (u32)${a} + 4, *const q = MEM + (u32)${b} + 4;
    const u32 n = *(const u32*)(p - 4), m = *(const u32*)(q - 4), l = n < m ? n : m;
    int accent = 0, upper = 0;
    u32 i = 0;
    for (;; i++) {
      // reading past the end stays inside the heap
      if (!(${aWide} | ${bWide})) for (; i < l; i += 8) {
        u64 x, y;
        memcpy(&x, p + i, 8); memcpy(&y, q + i, 8);
        if (x != y) { i += (u32)__builtin_ctzll(x ^ y) >> 3; break; }
      }
        else while (i < l && (${aWide} ? ((const u16*)p)[i] : p[i]) == (${bWide} ? ((const u16*)q)[i] : q[i])) i++;
      if (i >= l) i = l;
      const u32 c = i >= n ? 0 : ${aWide} ? ((const u16*)p)[i] : p[i], d = i >= m ? 0 : ${bWide} ? ((const u16*)q)[i] : q[i];
      const int r = c > 255 ? 0 : ranks[c], s = d > 255 ? 0 : ranks[d];
      if (i == l) { ${out} = n == m ? accent ? accent < 0 ? -1 : 1 : upper : !(r | s) ? 2 : n < m ? -1 : 1; break; }
      if (!r || !s) { ${out} = 2; break; }
      if ((r ^ s) >> 8) { ${out} = r < s ? -1 : 1; break; }
      if (!accent) accent = (r >> 1) - (s >> 1);
      if (!upper) upper = (r & 1) - (s & 1);
    }
  }`;
  return out;
};

export const __String_prototype_localeCompare = function (this: string, compareString: any): -1 | 0 | 1 { return __Porffor_string_compare(this, ecma262.ToString(compareString)); };
export const __ByteString_prototype_localeCompare = function (this: bytestring, compareString: any): -1 | 0 | 1 { return __Porffor_string_compare(this, ecma262.ToString(compareString)); };


export const __String_prototype_isWellFormed = function (this: string): boolean {
  let ptr: i32 = Porffor.IR.ptr(this);
  const endPtr: i32 = ptr + this.length * 2;
  while (ptr < endPtr) {
    const c1: i32 = Porffor.IR.loadU16(ptr, 4);

    if (Porffor.fastAnd(c1 >= 0xDC00, c1 <= 0xDFFF)) {
      // lone trailing surrogate, bad
      return false;
    }

    if (Porffor.fastAnd(c1 >= 0xD800, c1 <= 0xDBFF)) {
      // leading surrogate, peek if next is trailing
      const c2: i32 = ptr + 2 < endPtr ? Porffor.IR.loadU16(ptr + 2, 4) : 0;

      if (Porffor.fastAnd(c2 >= 0xDC00, c2 <= 0xDFFF)) {
        // next is trailing surrogate, skip it too
        ptr += 2;
      } else {
        // lone leading surrogate, bad
        return false;
      }
    }

    ptr += 2;
  }

  return true;
};

export const __ByteString_prototype_isWellFormed = function (this: bytestring): true {
  // bytestrings cannot have surrogates, so always true
  return true;
};

export const __String_prototype_toWellFormed = function (this: string): string {
  const len: i32 = this.length;
  const out: string = Porffor.malloc(6 + len * 2);
  Porffor.IR.copy(out, this, 4 + len * 2);

  let ptr: i32 = Porffor.IR.ptr(out);
  const endPtr: i32 = ptr + len * 2;
  while (ptr < endPtr) {
    const c1: i32 = Porffor.IR.loadU16(ptr, 4);

    if (Porffor.fastAnd(c1 >= 0xDC00, c1 <= 0xDFFF)) {
      // lone trailing surrogate, bad
      Porffor.IR.storeU16(ptr, 4, 0xFFFD);
    }

    if (Porffor.fastAnd(c1 >= 0xD800, c1 <= 0xDBFF)) {
      // leading surrogate, peek if next is trailing
      const c2: i32 = ptr + 2 < endPtr ? Porffor.IR.loadU16(ptr + 2, 4) : 0;

      if (Porffor.fastAnd(c2 >= 0xDC00, c2 <= 0xDFFF)) {
        // next is trailing surrogate, skip it too
        ptr += 2;
      } else {
        // lone leading surrogate, bad
        Porffor.IR.storeU16(ptr, 4, 0xFFFD);
      }
    }

    ptr += 2;
  }

  return out;
};

export const __ByteString_prototype_toWellFormed = function (this: bytestring): bytestring {
  // bytestrings cannot have surrogates, so just return this
  return this;
};


// 22.1.3.29 String.prototype.toString ()
// https://tc39.es/ecma262/#sec-string.prototype.tostring
export const __String_prototype_toString = function (this: any): string | bytestring {
  // 1. Return ? ThisStringValue(this value).
  if (Porffor.type(this) == Porffor.TYPES.stringobject) return this as string;
  if (Porffor.isPrototype(this, 'String')) return '';
  if ((Porffor.type(this) | 0b10000000) != Porffor.TYPES.bytestring) throw new TypeError('String.prototype.toString requires that \'this\' be a String');
  return this;
};

export const __ByteString_prototype_toString = function (this: bytestring): bytestring {
  // 1. Return ? ThisStringValue(this value).
  return this;
};

// 22.1.3.35 String.prototype.valueOf ()
// https://tc39.es/ecma262/#sec-string.prototype.valueof
export const __String_prototype_valueOf = function (this: any): string | bytestring {
  // 1. Return ? ThisStringValue(this value).
  if (Porffor.type(this) == Porffor.TYPES.stringobject) return this as string;
  if (Porffor.isPrototype(this, 'String')) return '';
  if ((Porffor.type(this) | 0b10000000) != Porffor.TYPES.bytestring) throw new TypeError('String.prototype.valueOf requires that \'this\' be a String');
  return this;
};

export const __ByteString_prototype_valueOf = function (this: bytestring): bytestring {
  // 1. Return ? ThisStringValue(this value).
  return this;
};

export const __String_prototype_Symbol_iterator = function (this: string): __Porffor_StringIterator {
  return __Porffor_StringIterator_new(this);
};
