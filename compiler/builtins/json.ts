// JSON.stringify is in compiler/json.js, which calls what is here up to JSON.rawJSON, JSON.parse in json-parse.js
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
  let out: any = undefined;
  if (Porffor.fastAnd(Porffor.fastOr(Porffor.type(replacer) == Porffor.TYPES.undefined, replacer === null), Porffor.type(space) == Porffor.TYPES.undefined)) {
    Porffor.c`${out} = porf_json_plain(${value});`;
    return out;
  }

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

  Porffor.c`${out} = porf_json_stringify(${value}, ${ready}, ${replacer}, ${keys}, ${space});`;
  return out;
};

export const __Porffor_json_error = (what: i32): void => {
  throw new SyntaxError(
    what == 1 ? 'Unexpected end of JSON input' :
    what == 2 ? 'Unexpected token' :
    what == 3 ? 'Unterminated string' :
    what == 4 ? 'Unescaped control character' :
    what == 5 ? 'Invalid escape sequence' :
    what == 6 ? 'Invalid unicode escape' :
    what == 7 ? 'Unterminated array' :
    what == 8 ? 'Unterminated object' :
    what == 9 ? 'Expected string key' :
    what == 10 ? 'Expected :' :
    what == 11 ? 'Expected , or }' :
    what == 12 ? 'Expected , or ]' :
    what == 13 ? 'Invalid number' : 'Unexpected token after JSON'
  );
};

// what a reviver gets to know of a value: [ value, its text or this for everything in it ]. sources: the same value with
// texts in it
export const __Porffor_json_record = (value: any, sources: any): any[] => {
  if (Array.isArray(value)) {
    const len: number = __Porffor_array_lengthOf(value);
    for (let i: number = 0; i < len; i++) sources[i] = __Porffor_json_record(value[i], sources[i]);
  } else if (Porffor.object.isObject(value)) {
    const keys: any = __Object_keys(value);
    for (const k of keys) __Porffor_object_define(sources, k, __Porffor_json_record(value[k], sources[k]), 0b1110);
  }

  const out: any[] = Porffor.array.new(2);
  out.length = 2;
  out[0] = value;
  out[1] = sources;
  return out;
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
      __Porffor_json_put(val, k, __Porffor_json_internalize(val, k, reviver, recs === undefined ? undefined : recs[k]));
    }
  } else if (recs !== undefined) __Porffor_object_fastAdd(context, 'source', recs, 0b1110);

  return reviver.call(holder, name, val, context);
};

export const __JSON_parse = (_: any, reviver: any): any => {
  const text: any = ecma262.ToString(_);
  let value: any = undefined, what: i32 = 0;
  Porffor.c`${value} = porf_json_parse(${text}, 0); ${what} = ${value}.type ? 0 : (i32)${value}.val;`;
  if (what != 0) __Porffor_json_error(what);

  if (Porffor.comptime.flag`hasFunc.__Porffor_json_reviverUsed`) {
    if (__Porffor_json_callable(reviver)) {
      const root: object = {};
      __Porffor_object_fastAdd(root, '', value, 0b1110);
      if (Porffor.comptime.flag`hasFunc.__Porffor_json_sourcesUsed`) {
        if (Porffor.fastOr(Porffor.type(reviver) != Porffor.TYPES.function, __Porffor_funcLut_takes(reviver) > 2)) {
          let sources: any = undefined;
          Porffor.c`${sources} = porf_json_parse(${text}, 1);`;
          return __Porffor_json_internalize(root, '', reviver, __Porffor_json_record(value, sources));
        }
      }
      const name: any = '';
      let out: any = undefined;
      Porffor.c`${out} = porf_json_revive(${root}, ${name}, ${value}, ${reviver});`;
      return out;
    }
  }
  return value;
};

export const __Porffor_json_callable = (f: any): boolean => {
  if (Porffor.comptime.flag`hasFunc.Proxy`) if (Porffor.type(f) == Porffor.TYPES.proxy) return __Porffor_proxy_isCallable(f);
  return Porffor.type(f) == Porffor.TYPES.function;
};

// what a reviver gave back
export const __Porffor_json_put = (of: any, key: any, value: any): void => {
  if (value === undefined) {
    __Reflect_deleteProperty(of, key);
    return;
  }
  if (Porffor.type(of) == Porffor.TYPES.object) {
    const slot: i32 = __Porffor_object_find(of, key, __Porffor_object_hash(key));
    if (slot != 0) if (__Porffor_object_slotFlags(of, slot - 1) == 0b1110) {
      __Porffor_object_slotWrite(of, slot - 1, value);
      return;
    }
  }
  __Reflect_defineProperty(of, key, { value, writable: true, enumerable: true, configurable: true });
};

export const __Porffor_json_reviveProxy = (of: any, reviver: any): void => {
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    const isArray: boolean = Array.isArray(of);
    const keys: any = isArray ? undefined : __Object_keys(of);
    const len: number = isArray ? __Porffor_array_lengthOf(of) : keys.length;
    for (let i: number = 0; i < len; i++) {
      const key: any = isArray ? ecma262.ToString(i) : keys[i];
      let value: any = of[key];
      Porffor.c`${value} = porf_json_revive(${of}, ${key}, ${value}, ${reviver});`;
      __Porffor_json_put(of, key, value);
    }
  }
};

// there is a reviver, and one that can look at a third argument
export const __Porffor_json_reviverUsed = (): void => {};
export const __Porffor_json_sourcesUsed = (): void => {};
