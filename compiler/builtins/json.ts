export const __Porffor_json_hexDigit = (n: i32, upper: boolean): i32 => n < 10 ? n + 48 : n + (upper ? 55 : 87);

// JSON.stringify is in compiler/json.js, which calls what is here up to JSON.rawJSON
export const __Porffor_json_fail = (circular: i32): void => {
  if (circular != 0) throw new TypeError('Converting circular structure to JSON');
  throw new RangeError('Invalid string length');
};

export const __Porffor_json_isPlain = (value: any): boolean => Porffor.fastOr(
  value === null,
  value === true,
  value === false,
  (Porffor.type(value) | 0b10000000) == Porffor.TYPES.bytestring,
  Porffor.type(value) == Porffor.TYPES.number
);

// what is written for a value: after its toJSON and the replacer, undefined for nothing
export const __Porffor_json_getValue = (holder: any, key: any, value: any, replacer: any): any => {
  if (Porffor.fastAnd(replacer === undefined, __Porffor_json_isPlain(value))) return value;

  if (Porffor.object.isObject(value) || Porffor.type(value) == Porffor.TYPES.bigint) {
    const toJSON: any = value.toJSON;
    if (Porffor.type(toJSON) == Porffor.TYPES.function) value = toJSON.call(value, ecma262.ToString(key));
  }
  if (replacer !== undefined) value = replacer.call(holder, ecma262.ToString(key), value);

  if (Porffor.type(value) == Porffor.TYPES.numberobject) return ecma262.ToNumber(value);
  if (Porffor.type(value) == Porffor.TYPES.stringobject) return ecma262.ToString(value);
  if (Porffor.type(value) == Porffor.TYPES.booleanobject) return Porffor.callThis(__Boolean_prototype_valueOf, value);

  if (Porffor.type(value) == Porffor.TYPES.bigint) throw new TypeError('Cannot serialize BigInts');
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(value) == Porffor.TYPES.proxy) if (typeof value == 'function') return undefined;
  }
  if (__Porffor_json_isPlain(value) || Porffor.type(value) == Porffor.TYPES.array || Porffor.type(value) > Porffor.TYPES.function) return value;
  return undefined;
};

export const __Porffor_json_read = (holder: any, key: any, replacer: any): any =>
  __Porffor_json_getValue(holder, key, Porffor.type(key) == Porffor.TYPES.number ? __Porffor_array_get(holder, key) : holder[key], replacer);

// what an object consists of: raw JSON, how many elements or its keys
export const __Porffor_json_parts = (value: any, keys: any): any => {
  if (__JSON_isRawJSON(value)) return value.rawJSON;
  if (Array.isArray(value)) return __Porffor_array_lengthOf(value);
  return keys === undefined ? Object.keys(value) : keys;
};

// whether an object or array inherits no toJSON, which stays like that until the epoch changes
export const __Porffor_json_clean = (value: any): i32 => {
  const hash: i32 = __Porffor_object_hash('toJSON');
  let last: any = value;
  while (true) {
    const proto: any = __Porffor_object_getPrototypeWithHidden(last, Porffor.type(last));
    if (Porffor.fastOr(proto === null, Porffor.IR.ptr(proto) == Porffor.IR.ptr(last))) return 1;
    if (Porffor.type(proto) != Porffor.TYPES.object) return 0;
    if (__Porffor_object_find(proto, 'toJSON', hash) != 0) return 0;
    __Porffor_object_icFlagProto(proto);
    last = proto;
  }
};

export const __JSON_rawJSON = (text: any): object => {
  const jsonString: any = ecma262.ToString(text);
  const len: i32 = jsonString.length;
  if (len == 0) throw new SyntaxError('Invalid raw JSON text');

  // no surrounding whitespace, objects or arrays
  const first: i32 = jsonString.charCodeAt(0);
  const last: i32 = jsonString.charCodeAt(len - 1);
  if (Porffor.fastOr(first == 9, first == 10, first == 13, first == 32, first == 91, first == 123,
    last == 9, last == 10, last == 13, last == 32)) throw new SyntaxError('Invalid raw JSON text');
  __JSON_parse(jsonString, undefined);

  const out: object = __Object_create(null);
  __Porffor_object_fastAdd(out, 'rawJSON', jsonString, 0b0100);

  // inextensible + [[IsRawJSON]]
  Porffor.IR.storeU8(out, 4, Porffor.IR.loadU8(out, 4) | 0b0101);
  return out;
};

export const __JSON_isRawJSON = (O: any): boolean => {
  if (Porffor.fastOr(Porffor.type(O) != Porffor.TYPES.object, O === null)) return false;
  return (Porffor.IR.loadU8(O, 4) & 0b0100) != 0;
};

export const __JSON_stringify = (value: any, replacer: any, space: any): string | bytestring | undefined => {
  let keys: any = undefined;
  if (Porffor.type(replacer) != Porffor.TYPES.function) {
    if (Array.isArray(replacer)) {
      keys = Porffor.array.new(0);
      const seen: object = {};
      const len: number = __Porffor_array_lengthOf(replacer);
      for (let i: number = 0; i < len; i++) {
        const x: any = __Porffor_array_get(replacer, i);
        let k: any = undefined;
        if (Porffor.fastOr((Porffor.type(x) | 0b10000000) == Porffor.TYPES.bytestring, Porffor.type(x) == Porffor.TYPES.number,
          Porffor.type(x) == Porffor.TYPES.stringobject, Porffor.type(x) == Porffor.TYPES.numberobject)) k = ecma262.ToString(x);
        if (k === undefined) continue;
        const hash: i32 = __Porffor_object_hash(k);
        if (__Porffor_object_find(seen, k, hash) != 0) continue;
        __Porffor_object_add(seen, k, hash, 0b1110);
        Porffor.array.fastPush(keys, k);
      }
    }
    replacer = undefined;
  }

  if (Porffor.type(space) == Porffor.TYPES.numberobject) space = ecma262.ToNumber(space);
    else if (Porffor.type(space) == Porffor.TYPES.stringobject) space = ecma262.ToString(space);
    else if (Porffor.fastAnd(Porffor.type(space) != Porffor.TYPES.number, (Porffor.type(space) | 0b10000000) != Porffor.TYPES.bytestring)) space = undefined;

  let ready: i32 = 0;
  if (replacer !== undefined) {
    const holder: object = { '': value };
    value = __Porffor_json_getValue(holder, '', value, replacer);
    ready = 1;
  }

  let out: any = undefined;
  Porffor.c`${out} = porf_json_stringify(${value}, ${ready}, ${replacer}, ${keys}, ${space});`;
  return out;
};

export const __Porffor_json_skipWhitespace = (text: bytestring, pos: i32, len: i32): i32 => {
  while (pos < len) {
    const c: i32 = text.charCodeAt(pos);
    if (c > 32) break; // fast path

    if (c == 32 || c == 9 || c == 10 || c == 13) pos++;
      else break;
  }

  return pos;
};

export const __Porffor_json_skipDigits = (text: bytestring, pos: i32, len: i32): i32 => {
  while (pos < len) {
    const c: i32 = text.charCodeAt(pos);
    if (c < 48 || c > 57) break;
    pos++;
  }

  return pos;
};

// parse records for reviver source text: [ value, source or child records ]
export const __Porffor_json_parseRecord = (text: bytestring, posPtr: i32, len: i32): any[] => {
  const start: i32 = __Porffor_json_skipWhitespace(text, Porffor.IR.loadI32(posPtr, 0), len);
  Porffor.IR.storeI32(posPtr, 0, start);

  const rec: any[] = Porffor.array.new(2);
  rec.length = 2;
  rec[0] = __Porffor_json_parseValue(text, posPtr, len, rec);
  if (!Porffor.object.isObject(rec[0])) rec[1] = Porffor.callThis(__ByteString_prototype_slice, text, start, Porffor.IR.loadI32(posPtr, 0));
  return rec;
};

export const __Porffor_json_scan = (text: bytestring, pos: i32, len: i32): i32 => {
  const src: i32 = Porffor.IR.ptr(text);
  let at: i32 = pos;
  Porffor.c`{
    const u8* const s = MEM + (u32)${src} + 4;
    const u64 ones = 0x0101010101010101ull;
    i32 i = ${pos};
    for (; i + 8 <= ${len}; i += 8) {
      u64 w;
      memcpy(&w, s + i, 8);
      const u64 x = w ^ (ones * 34), y = w ^ (ones * 92);
      if (((((w - ones * 32) & ~w) | ((x - ones) & ~x) | ((y - ones) & ~y)) & ones * 128) != 0) break;
    }
    while (i < ${len} && s[i] >= 32 && s[i] != 34 && s[i] != 92) i++;
    ${at} = i;
  }`;
  return at;
};

export const __Porffor_json_copy = (out: i32, to: i32, text: bytestring, from: i32, n: i32): void => {
  const src: i32 = Porffor.IR.ptr(text);
  Porffor.c`porf_copy(MEM + (u32)${out} + 4 + ${to}, MEM + (u32)${src} + 4 + ${from}, (size_t)${n});`;
};

// which shape followed a shape last, 256 of [from, to] (u16)
let __Porffor_json_next: i32 = 0;

export const __Porffor_json_guess = (shape: i32, text: bytestring, pos: i32, len: i32): i32 => {
  if (__Porffor_json_next == 0) {
    __Porffor_json_next = Porffor.malloc(1024);
    Porffor.IR.fill(__Porffor_json_next, 0, 1024);
  }
  const p: i32 = __Porffor_json_next + (shape & 255) * 4;
  if (Porffor.IR.loadU16(p, 0) != shape) return 0;
  const to: i32 = Porffor.IR.loadU16(p, 2);
  const key: i32 = __Porffor_object_shapeKey(to);
  const n: i32 = Porffor.IR.loadI32(key, 0);
  if (pos + n + 1 >= len) return 0;
  const src: i32 = Porffor.IR.ptr(text);
  let same: i32 = 0;
  Porffor.c`{ const u8* const s = MEM + (u32)${src} + 5 + ${pos}; ${same} = s[${n}] == 34 && memcmp(s, MEM + (u32)${key} + 4, (size_t)${n}) == 0; }`;
  return same != 0 ? to : 0;
};

export const __Porffor_json_parseValue = (text: bytestring, posPtr: i32, len: i32, rec: any): any => {
  let pos: i32 = __Porffor_json_skipWhitespace(text, Porffor.IR.loadI32(posPtr, 0), len);
  if (pos >= len) throw new SyntaxError('Unexpected end of JSON input');

  const c: i32 = text.charCodeAt(pos);
  if (c == 110) { // 'n' - null
    if (pos + 4 <= len &&
        text.charCodeAt(pos + 1) == 117 && // 'u'
        text.charCodeAt(pos + 2) == 108 && // 'l'
        text.charCodeAt(pos + 3) == 108) { // 'l'
      pos += 4;
      Porffor.IR.storeI32(posPtr, 0, pos);
      return null;
    }
    throw new SyntaxError('Unexpected token');
  }

  if (c == 116) { // 't' - true
    if (pos + 4 <= len &&
        text.charCodeAt(pos + 1) == 114 && // 'r'
        text.charCodeAt(pos + 2) == 117 && // 'u'
        text.charCodeAt(pos + 3) == 101) { // 'e'
      pos += 4;
      Porffor.IR.storeI32(posPtr, 0, pos);
      return true;
    }
    throw new SyntaxError('Unexpected token');
  }

  if (c == 102) { // 'f' - false
    if (pos + 5 <= len &&
        text.charCodeAt(pos + 1) == 97 && // 'a'
        text.charCodeAt(pos + 2) == 108 && // 'l'
        text.charCodeAt(pos + 3) == 115 && // 's'
        text.charCodeAt(pos + 4) == 101) { // 'e'
      pos += 5;
      Porffor.IR.storeI32(posPtr, 0, pos);
      return false;
    }
    throw new SyntaxError('Unexpected token');
  }

  if (c == 34) { // '"' - string
    pos++;
    const start: i32 = pos;

    let strEnd: i32 = __Porffor_json_scan(text, pos, len);
    if (strEnd < len) if (text.charCodeAt(strEnd) == 34) {
      const out: bytestring = Porffor.malloc(6 + (strEnd - pos));
      Porffor.IR.storeI32(out, 0, strEnd - pos);
      __Porffor_json_copy(out as i32, 0, text, pos, strEnd - pos);
      Porffor.IR.storeI32(posPtr, 0, strEnd + 1);
      return out;
    }

    while (strEnd < len) {
      const ch: i32 = text.charCodeAt(strEnd);
      if (ch == 34) break;
      strEnd = __Porffor_json_scan(text, ch == 92 ? strEnd + 2 : strEnd + 1, len);
    }
    if (strEnd >= len) throw new SyntaxError('Unterminated string');

    const out: bytestring = Porffor.malloc(6 + (strEnd - pos));
    let n: i32 = 0;
    while (pos < len) {
      const next: i32 = __Porffor_json_scan(text, pos, len);
      __Porffor_json_copy(out as i32, n, text, pos, next - pos);
      n += next - pos;
      pos = next;
      if (pos >= len) break;

      const ch: i32 = text.charCodeAt(pos++);
      if (ch == 34) { // closing "
        Porffor.IR.storeI32(out, 0, n);
        Porffor.IR.storeI32(posPtr, 0, pos);
        return out;
      }
      if (ch != 92) throw new SyntaxError('Unescaped control character');
      if (pos >= len) throw new SyntaxError('Unterminated string');

      let esc: i32 = text.charCodeAt(pos++);
      if (esc == 98) esc = 8; // \b
        else if (esc == 102) esc = 12; // \f
        else if (esc == 110) esc = 10; // \n
        else if (esc == 114) esc = 13; // \r
        else if (esc == 116) esc = 9; // \t
        else if (esc == 117) { // \u
          esc = __Porffor_json_hex4(text, pos, len);
          pos += 4;
          if (esc > 0xff) return __Porffor_json_parseWideString(text, start, posPtr, len, strEnd);
        } else if (Porffor.fastAnd(esc != 34, esc != 92, esc != 47)) throw new SyntaxError('Invalid escape sequence');
      Porffor.IR.storeU8((out as i32) + n, 4, esc);
      n++;
    }
    throw new SyntaxError('Unterminated string');
  }

  if (c == 91) { // '[' - array
    pos++;
    const arr: any[] = Porffor.array.new(4);
    if (rec !== undefined) rec[1] = Porffor.array.new(4);
    pos = __Porffor_json_skipWhitespace(text, pos, len);

    if (pos < len && text.charCodeAt(pos) == 93) { // empty array
      pos++;
      Porffor.IR.storeI32(posPtr, 0, pos);
      return arr;
    }

    while (true) {
      Porffor.IR.storeI32(posPtr, 0, pos);
      if (rec === undefined) {
        Porffor.array.fastPush(arr, __Porffor_json_parseValue(text, posPtr, len, undefined));
      } else {
        const child: any[] = __Porffor_json_parseRecord(text, posPtr, len);
        Porffor.array.fastPush(rec[1], child);
        Porffor.array.fastPush(arr, child[0]);
      }
      pos = __Porffor_json_skipWhitespace(text, Porffor.IR.loadI32(posPtr, 0), len);
      if (pos >= len) throw new SyntaxError('Unterminated array');

      const next: i32 = text.charCodeAt(pos);
      if (next == 93) { // ]
        pos++;
        Porffor.IR.storeI32(posPtr, 0, pos);
        break;
      }
      if (next == 44) { // ,
        pos++;
        continue;
      }
      throw new SyntaxError('Expected , or ]');
    }
    return arr;
  }

  if (c == 123) { // '{' - object
    pos++;
    const obj: any = {};
    if (rec !== undefined) rec[1] = __Object_create(null);
    pos = __Porffor_json_skipWhitespace(text, pos, len);

    if (pos < len && text.charCodeAt(pos) == 125) { // empty object
      pos++;
      Porffor.IR.storeI32(posPtr, 0, pos);
      return obj;
    }

    while (true) {
      pos = __Porffor_json_skipWhitespace(text, pos, len);
      if (pos >= len || text.charCodeAt(pos) != 34) throw new SyntaxError('Expected string key');

      const shape: i32 = Porffor.IR.loadU16(obj, 6);
      let to: i32 = 0;
      if (Porffor.fastAnd(rec === undefined, shape != 0)) to = __Porffor_json_guess(shape, text, pos, len);
      let key: any = undefined;
      let keyEnd: i32 = 0;
      if (to != 0) {
        Porffor.IR.storeI32(posPtr, 0, pos + 2 + Porffor.IR.loadI32(__Porffor_object_shapeKey(to), 0));
      } else {
        Porffor.IR.storeI32(posPtr, 0, pos);
        key = __Porffor_json_parseValue(text, posPtr, len, undefined);
        // as long as its text: nothing was escaped
        if (Porffor.type(key) == Porffor.TYPES.bytestring) if (Porffor.IR.loadI32(posPtr, 0) - pos == key.length + 2) keyEnd = 1;
      }
      pos = __Porffor_json_skipWhitespace(text, Porffor.IR.loadI32(posPtr, 0), len);
      if (pos >= len || text.charCodeAt(pos) != 58) throw new SyntaxError('Expected :');
      pos++;

      Porffor.IR.storeI32(posPtr, 0, pos);
      if (to != 0) {
        const value: any = __Porffor_json_parseValue(text, posPtr, len, undefined);
        const size: i32 = Porffor.IR.loadU16(obj, 0);
        __Porffor_object_ensureCapacity(obj, size + 1);
        Porffor.IR.storeU16(obj, 0, size + 1);
        Porffor.IR.storeU16(obj, 6, to);
        __Porffor_object_slotWrite(obj, size, value);
      } else if (rec === undefined) {
        __Porffor_object_define(obj, key, __Porffor_json_parseValue(text, posPtr, len, undefined), 0b1110);
        const next: i32 = Porffor.IR.loadU16(obj, 6);
        if (Porffor.fastAnd(keyEnd != 0, next != 0, next != shape)) {
          const p: i32 = __Porffor_json_next + (shape & 255) * 4;
          Porffor.IR.storeU16(p, 0, shape);
          Porffor.IR.storeU16(p, 2, next);
        }
      } else {
        const child: any[] = __Porffor_json_parseRecord(text, posPtr, len);
        __Porffor_object_define(rec[1], key, child, 0b1110);
        __Porffor_object_define(obj, key, child[0], 0b1110);
      }

      pos = __Porffor_json_skipWhitespace(text, Porffor.IR.loadI32(posPtr, 0), len);
      if (pos >= len) throw new SyntaxError('Unterminated object');

      const next: i32 = text.charCodeAt(pos);
      if (next == 125) { // }
        pos++;
        Porffor.IR.storeI32(posPtr, 0, pos);
        break;
      }
      if (next == 44) { // ,
        pos++;
        continue;
      }
      throw new SyntaxError('Expected , or }');
    }
    return obj;
  }

  // number
  if ((c >= 48 && c <= 57) || c == 45) { // 0-9 or -
    const start: i32 = pos;
    if (c == 45) pos++; // skip -

    // int part is 0 or starts with 1-9
    const intStart: i32 = pos;
    pos = __Porffor_json_skipDigits(text, pos, len);
    if (pos == intStart || (text.charCodeAt(intStart) == 48 && pos > intStart + 1)) throw new SyntaxError('Invalid number');

    // integers of up to 15 digits are exact
    let after: i32 = 0;
    if (pos < len) after = text.charCodeAt(pos);
    if (Porffor.fastAnd(pos - intStart <= 15, after != 46, (after | 32) != 101)) {
      const src: i32 = Porffor.IR.ptr(text);
      let whole: f64 = 0;
      Porffor.c`{ i64 v = 0; for (i32 i = ${intStart}; i < ${pos}; i++) v = v * 10 + (MEM[(u32)${src} + 4 + i] - 48); ${whole} = ${start} != ${intStart} ? -(f64)v : (f64)v; }`;
      Porffor.IR.storeI32(posPtr, 0, pos);
      return whole;
    }

    if (pos < len && text.charCodeAt(pos) == 46) { // .
      const fracStart: i32 = ++pos;
      pos = __Porffor_json_skipDigits(text, pos, len);
      if (pos == fracStart) throw new SyntaxError('Invalid number');
    }

    if (pos < len && (text.charCodeAt(pos) | 32) == 101) { // e E
      pos++;
      if (pos < len && (text.charCodeAt(pos) == 43 || text.charCodeAt(pos) == 45)) pos++; // + -
      const expStart: i32 = pos;
      pos = __Porffor_json_skipDigits(text, pos, len);
      if (pos == expStart) throw new SyntaxError('Invalid number');
    }

    Porffor.IR.storeI32(posPtr, 0, pos);
    return ecma262.StringToNumber(Porffor.callThis(__ByteString_prototype_slice, text, start, pos));
  }

  throw new SyntaxError('Unexpected token');
};

export const __Porffor_json_internalize = (holder: any, name: any, reviver: any, rec: any): any => {
  const val: any = holder[name];
  const context: object = {};

  // records only describe values the reviver has not replaced
  let recs: any = undefined;
  if (rec != null) if (__Object_is(rec[0], val)) recs = rec[1];
  if (Porffor.object.isObject(val)) {
    const isArray: boolean = Array.isArray(val);
    const keys: any = isArray ? undefined : __Object_keys(val);
    const len: number = isArray ? __Porffor_array_lengthOf(val) : keys.length;
    for (let i: number = 0; i < len; i++) {
      const k: any = isArray ? ecma262.ToString(i) : keys[i];
      const v: any = __Porffor_json_internalize(val, k, reviver, recs === undefined ? undefined : recs[k]);
      if (v === undefined) __Reflect_deleteProperty(val, k);
        else __Reflect_defineProperty(val, k, { value: v, writable: true, enumerable: true, configurable: true });
    }
  } else if (recs !== undefined) __Porffor_object_fastAdd(context, 'source', recs, 0b1110);

  return reviver.call(holder, name, val, context);
};

// the 4 hex digits of a \u escape at pos
export const __Porffor_json_hex4 = (text: bytestring, pos: i32, len: i32): i32 => {
  if (pos + 4 >= len) throw new SyntaxError('Invalid unicode escape');
  let out: i32 = 0;
  for (let i: i32 = 0; i < 4; i++) {
    const hex: i32 = text.charCodeAt(pos + i);
    out <<= 4;
    if (hex >= 48 && hex <= 57) out |= hex - 48; // 0-9
      else if (hex >= 65 && hex <= 70) out |= hex - 55; // A-F
      else if (hex >= 97 && hex <= 102) out |= hex - 87; // a-f
      else throw new SyntaxError('Invalid unicode escape');
  }
  return out;
};

// strings with \u escapes past latin-1, from after the opening quote to the closing one at end
export const __Porffor_json_parseWideString = (text: bytestring, start: i32, posPtr: i32, len: i32, end: i32): string => {
  const out: string = Porffor.malloc(6 + (end - start) * 2);
  let n: i32 = 0, pos: i32 = start;
  while (pos < len) {
    let ch: i32 = text.charCodeAt(pos++);
    if (ch == 34) {
      out.length = n;
      Porffor.IR.storeI32(posPtr, 0, pos);
      return out;
    }
    if (ch < 0x20) throw new SyntaxError('Unescaped control character');
    if (ch == 92) {
      if (pos >= len) throw new SyntaxError('Unterminated string');
      const esc: i32 = text.charCodeAt(pos++);
      if (esc == 98) ch = 8;
        else if (esc == 102) ch = 12;
        else if (esc == 110) ch = 10;
        else if (esc == 114) ch = 13;
        else if (esc == 116) ch = 9;
        else if (esc == 117) {
          ch = __Porffor_json_hex4(text, pos, len);
          pos += 4;
        } else if (Porffor.fastOr(esc == 34, esc == 92, esc == 47)) ch = esc;
        else throw new SyntaxError('Invalid escape sequence');
    }
    Porffor.IR.storeU16((out as i32) + n * 2, 4, ch);
    n++;
  }
  throw new SyntaxError('Unterminated string');
};

// wide chars are only valid inside strings, so escaped they parse as a bytestring
export const __Porffor_json_escapeWide = (str: string): bytestring => {
  const len: i32 = str.length;
  let wide: i32 = 0;
  for (let i: i32 = 0; i < len; i++) if (str.charCodeAt(i) > 0xff) wide++;

  const out: bytestring = Porffor.malloc(6 + len + wide * 5);
  Porffor.IR.storeI32(out, 0, 0);
  let escaped: boolean = false;
  for (let i: i32 = 0; i < len; i++) {
    const c: i32 = str.charCodeAt(i);
    if (c > 0xff) {
      if (escaped) throw new SyntaxError('Invalid escape sequence');
      Porffor.bytestring.append2Char(out, 92, 117);
      Porffor.bytestring.append2Char(out, __Porffor_json_hexDigit(c >> 12, true), __Porffor_json_hexDigit((c >> 8) & 15, true));
      Porffor.bytestring.append2Char(out, __Porffor_json_hexDigit((c >> 4) & 15, true), __Porffor_json_hexDigit(c & 15, true));
    } else Porffor.bytestring.appendChar(out, c);
    escaped = c == 92 && !escaped;
  }
  return out;
};

export const __JSON_parse = (_: any, reviver: any): any => {
  const raw: any = ecma262.ToString(_);
  const text: bytestring = Porffor.type(raw) == Porffor.TYPES.string ? __Porffor_json_escapeWide(raw) : raw;
  const posPtr: i32 = Porffor.malloc(4);
  Porffor.IR.storeI32(posPtr, 0, 0);

  const len: i32 = text.length;
  if (Porffor.comptime.flag`hasFunc.__Porffor_json_reviverUsed`) {
    if (Porffor.type(reviver) == Porffor.TYPES.function) {
      const rec: any = __Porffor_json_parseRecord(text, posPtr, len);
      if (__Porffor_json_skipWhitespace(text, Porffor.IR.loadI32(posPtr, 0), len) < len) throw new SyntaxError('Unexpected token after JSON');

      const root: object = {};
      __Porffor_object_fastAdd(root, '', rec[0], 0b1110);
      return __Porffor_json_internalize(root, '', reviver, rec);
    }
  }

  const value: any = __Porffor_json_parseValue(text, posPtr, len, undefined);
  if (__Porffor_json_skipWhitespace(text, Porffor.IR.loadI32(posPtr, 0), len) < len) throw new SyntaxError('Unexpected token after JSON');
  return value;
};

export const __Porffor_json_reviverUsed = (): void => {};
