export const Object = function (value: any): object | symbol | bigint {
  // for something that extends it, whatever that got
  if (new.target !== undefined) if (new.target !== Object) return Porffor.object.new();

  if (value == null) {
    // if nullish, return new empty object
    return Porffor.object.new();
  }

  // primitives into primitive objects
  if ((Porffor.type(value) | 0b10000000) == Porffor.TYPES.bytestring) return new String(value);
  if (Porffor.type(value) == Porffor.TYPES.number) return new Number(value);
  if (Porffor.type(value) == Porffor.TYPES.boolean) return new Boolean(value);

  // return input
  return value;
};

// proxies enumerate through their ownKeys and getOwnPropertyDescriptor traps
export const __Porffor_proxy_keys = (proxy: any, kind: i32): any[] => {
  const keys: any[] = __Porffor_proxy_ownKeys(proxy);
  const out: any[] = Porffor.array.new(4);
  for (let i: i32 = 0; i < keys.length; i++) {
    const key: any = keys[i];
    const isSymbol: boolean = Porffor.type(key) == Porffor.TYPES.symbol;
    if (kind == 2) {
      if (isSymbol) Porffor.array.fastPush(out, key);
      continue;
    }
    if (isSymbol) continue;
    if (kind == 0) if (!__Porffor_proxy_enumerable(proxy, key)) continue;
    Porffor.array.fastPush(out, key);
  }
  return out;
};

export const __Porffor_proxy_enumerable = (proxy: any, key: any): boolean => {
  const flags: i32 = __Porffor_proxy_ownFlags(proxy, key);
  return Porffor.fastAnd(flags != -1, (flags & 0b0100) != 0);
};

// values (1) or pairs (2), each read before the next key is asked for
export const __Porffor_proxy_list = (proxy: any, what: i32): any[] => {
  const out: any[] = Porffor.array.new(4);
  for (const key of __Porffor_proxy_ownKeys(proxy)) {
    if (Porffor.type(key) == Porffor.TYPES.symbol) continue;
    if (!__Porffor_proxy_enumerable(proxy, key)) continue;
    const value: any = __Porffor_proxy_get(proxy, key, proxy);
    if (what == 1) Porffor.array.fastPush(out, value);
      else Porffor.array.fastPush(out, [ key, value ]);
  }
  return out;
};

export const __Porffor_object_ownKeys = (_obj: any, kind: i32): any[] => {
  const out: any[] = Porffor.array.new(4);
  const wantStrings: boolean = (kind & 1) != 0;
  const wantSymbols: boolean = (kind & 2) != 0;
  const enumerableOnly: boolean = (kind & 4) != 0;
  const wantIndices: boolean = Porffor.fastAnd(wantStrings, (kind & 8) == 0);

  const indices: any[] = Porffor.array.new(4);
  let indicesLen: i32 = 0;
  if (Porffor.fastAnd(wantIndices, Porffor.type(_obj) == Porffor.TYPES.array)) {
    const arrayLen: i32 = (_obj as any[]).length;
    for (let j: i32 = 0; j < arrayLen; j++) {
      if (__Porffor_array_has(_obj as any[], j)) indices[indicesLen++] = j;
    }
  }

  const taType: i32 = Porffor.type(_obj);
  if (Porffor.fastAnd(wantIndices, taType >= Porffor.TYPES.uint8clampedarray, taType <= Porffor.TYPES.float64array)) {
    const taLen: i32 = __Porffor_typedArray_length(_obj);
    for (let j: i32 = 0; j < taLen; j++) indices[indicesLen++] = j;
  }
  if (Porffor.fastAnd(wantStrings, __Porffor_object_isStringType(taType))) {
    const stringLen: i32 = Porffor.IR.loadI32(_obj, 0);
    for (let j: i32 = 0; j < stringLen; j++) indices[indicesLen++] = j;
  }
  const denseLen: i32 = indicesLen;

  const obj: any = Porffor.fastAnd(wantStrings, !enumerableOnly) ? __Porffor_object_underlying(_obj) : __Porffor_object_underlyingToRead(_obj, taType);
  if (Porffor.fastAnd(Porffor.type(obj) == Porffor.TYPES.object, Porffor.IR.ptr(obj) != 0)) {
    const size: i32 = __Porffor_object_size(obj);

    if (wantIndices) {
      let last: i32 = denseLen == 0 ? 0 : indices[denseLen - 1];
      let sorted: boolean = true;
      for (let n: i32 = 0; n < size; n++) {
        const key: any = __Porffor_object_slotKey(obj, n);
        if (Porffor.type(key) == Porffor.TYPES.symbol) continue;
        const flags: i32 = __Porffor_object_slotFlags(obj, n);
        if (flags & 0b10000) continue;
        if (enumerableOnly) if ((flags & 0b0100) == 0) continue;

        const index: i32 = __Porffor_array_propertyKeyIndex(key);
        if (index != -1) {
          if (Porffor.fastAnd(taType == Porffor.TYPES.stringobject, index < denseLen)) continue;
          if (index < last) sorted = false;
          last = index;
          indices[indicesLen++] = index;
        }
      }
      if (!sorted) {
        const entries: i32 = Porffor.IR.loadI32(indices, 4);
        Porffor.c`qsort(MEM + (u32)${entries}, (size_t)${indicesLen}, sizeof(jsbits), porf_num_cmp);`;
      }
    }

    let i: i32 = 0;
    for (let k: i32 = 0; k < indicesLen; k++) out[i++] = Porffor.callThis(__Number_prototype_toString, indices[k]);

    if (wantStrings) {
      for (let n: i32 = 0; n < size; n++) {
        const key: any = __Porffor_object_slotKey(obj, n);
        if (Porffor.type(key) == Porffor.TYPES.symbol) continue;
        const flags: i32 = __Porffor_object_slotFlags(obj, n);
        if (flags & 0b10000) continue;
        if (enumerableOnly) if ((flags & 0b0100) == 0) continue;

        if (__Porffor_array_propertyKeyIndex(key) == -1) out[i++] = key;
      }
    }

    if (wantSymbols) {
      for (let n: i32 = 0; n < size; n++) {
        const key: any = __Porffor_object_slotKey(obj, n);
        if (Porffor.type(key) != Porffor.TYPES.symbol) continue;
        const flags: i32 = __Porffor_object_slotFlags(obj, n);
        if (flags & 0b10000) continue;
        if (enumerableOnly) if ((flags & 0b0100) == 0) continue;

        out[i++] = key;
      }
    }

    out.length = i;
    return out;
  }

  for (let k: i32 = 0; k < denseLen; k++) out[k] = Porffor.callThis(__Number_prototype_toString, indices[k]);
  out.length = denseLen;
  return out;
};

// keys (0), values (1) or pairs (2) of a plain object, its names (3), names and symbols (4), see porf_own_list.
// undefined when it isn't one or getters could run
export const __Porffor_object_list = (obj: any, what: i32): any => {
  if (Porffor.type(obj) != Porffor.TYPES.object) return undefined;
  const p: i32 = Porffor.IR.ptr(obj);
  if (p == 0) return undefined;
  let list: i32 = 0;
  Porffor.c`${list} = (i32)porf_own_list((u32)${p}, (u32)${what});`;
  if (list == 0) return undefined;
  return Porffor.as(list, Porffor.TYPES.array);
};

export const __Object_keys = (obj: any): (string | bytestring)[] => {
  const list: any = __Porffor_object_list(obj, 0);
  if (list !== undefined) return list;
  if (obj == null) throw new TypeError('Cannot convert undefined or null to object');
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(obj) == Porffor.TYPES.proxy) {
      const lister: any = __Porffor_proxy_lister(obj);
      if (Porffor.type(lister) == Porffor.TYPES.proxy) return __Porffor_proxy_keys(lister, 0);
      return __Object_keys(lister);
    }
  }

  return __Porffor_object_ownKeys(obj, 0b101);
};

// whether getters can change which keys obj has while they are read
export const __Porffor_object_listChanges = (obj: any): boolean => {
  if (Porffor.type(obj) == Porffor.TYPES.object) return true;
  if (Porffor.type(obj) == Porffor.TYPES.array) return __Porffor_array_hasGetters(obj);
  return __Porffor_object_hasUnderlying(obj) != 0;
};
export const __Porffor_object_stillListed = (obj: any, key: any): boolean => {
  const flags: i32 = __Porffor_object_ownFlags(obj, key, __Porffor_object_hash(key));
  return Porffor.fastAnd(flags != -1, (flags & 0b0100) != 0);
};

export const __Object_values = (obj: any): any[] => {
  const list: any = __Porffor_object_list(obj, 1);
  if (list !== undefined) return list;
  if (obj == null) throw new TypeError('Cannot convert undefined or null to object');
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(obj) == Porffor.TYPES.proxy) return __Porffor_proxy_list(obj, 1);
  }

  const keys: any[] = __Object_keys(obj);
  const size: i32 = keys.length;
  const out: any[] = Porffor.array.new(size);
  const changes: boolean = __Porffor_object_listChanges(obj);
  let n: i32 = 0;
  for (let i: i32 = 0; i < size; i++) {
    if (changes) if (!__Porffor_object_stillListed(obj, keys[i])) continue;
    out[n++] = __Porffor_object_get(obj, keys[i]);
  }

  out.length = n;
  return out;
};

export const __Object_entries = (obj: any): [ string | bytestring, any ][] => {
  const list: any = __Porffor_object_list(obj, 2);
  if (list !== undefined) return list;
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(obj) == Porffor.TYPES.proxy) return __Porffor_proxy_list(obj, 2);
  }
  const keys: any[] = __Object_keys(obj);
  const size: i32 = keys.length;
  const out: any[] = Porffor.array.new(size);
  const changes: boolean = __Porffor_object_listChanges(obj);
  let n: i32 = 0;

  for (let i: i32 = 0; i < size; i++) {
    if (changes) if (!__Porffor_object_stillListed(obj, keys[i])) continue;
    const entry: any[] = Porffor.array.new(2);

    entry.length = 2;
    entry[0] = keys[i];
    entry[1] = __Porffor_object_get(obj, keys[i]);

    out[n++] = entry;
  }

  out.length = n;
  return out;
};

export const __Object_fromEntries = (iterable: any): object => {
  const out: object = {};

  for (const x of iterable) {
    if (!Porffor.object.isObject(x)) throw new TypeError('Iterator contains non-object');
    __Porffor_object_define(out, ecma262.ToPropertyKey(x[0]), x[1], 0b1110);
  }

  return out;
};


// see porf_key_own
export const __Porffor_object_owns = (obj: any, prop: any): i32 => {
  let own: i32 = 0;
  Porffor.c`${own} = porf_key_own(porf_pack(${obj}), porf_pack(${prop}));`;
  return own;
};
export const __Object_prototype_hasOwnProperty = function (this: any, prop: any): boolean {
  const own: i32 = __Porffor_object_owns(this, prop);
  if (own != -1) return own == 1;
  const p: any = ecma262.ToPropertyKey(prop);
  if (this == null) throw new TypeError('Cannot convert undefined or null to object');
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(this) == Porffor.TYPES.proxy) return __Porffor_proxy_ownFlags(this, p) != -1;
  }

  if (Porffor.type(this) == Porffor.TYPES.object) {
    const at: i32 = __Porffor_object_keyIndex(this, p);
    if (at != -1) return at != 0;
    return __Porffor_object_find(this, p, __Porffor_object_hash(p)) != 0;
  }

  if (Porffor.fastAnd(Porffor.type(this) >= Porffor.TYPES.uint8clampedarray, Porffor.type(this) <= Porffor.TYPES.float64array)) {
    const n: any = __Porffor_typedArray_numericKey(p);
    if (Porffor.type(n) == Porffor.TYPES.number) return __Porffor_typedArray_validIndex(this, n);
  }

  if (Porffor.type(this) == Porffor.TYPES.array) {
    const idx: i32 = __Porffor_array_propertyKeyIndex(p);
    if (idx != -1) {
      if (__Porffor_object_find(__Porffor_object_underlyingIfAny(this), p, __Porffor_object_hash(p)) != 0) return true;
      return __Porffor_array_has(this as any[], idx);
    }
    if (__Porffor_array_isLengthKey(p)) return true;
  }

  if (__Porffor_object_isStringType(Porffor.type(this))) if (__Porffor_string_ownGet(this, p) !== undefined) return true;

  return __Porffor_object_find(__Porffor_object_underlyingToRead(this, Porffor.type(this)), p, __Porffor_object_hash(p)) != 0;
};

export const __Object_hasOwn = (obj: any, prop: any): boolean => {
  const own: i32 = __Porffor_object_owns(obj, prop);
  if (own != -1) return own == 1;
  if (obj == null) throw new TypeError('Cannot convert undefined or null to object');
  return Porffor.callThis(__Object_prototype_hasOwnProperty, obj, prop);
};

export const __Porffor_object_in = (obj: any, prop: any): boolean => {
  const own: i32 = __Porffor_object_owns(obj, prop);
  if (Porffor.fastAnd(own != -1, own != 2)) return own == 1;
  if (!Porffor.object.isObject(obj)) throw new TypeError("Cannot use 'in' operator to search for a property in a primitive");
  // once for all objects of the chain
  if (Porffor.object.isObject(prop)) prop = ecma262.ToPropertyKey(prop);
  let seen: boolean = false;
  if (Porffor.type(obj) == Porffor.TYPES.object) if (Porffor.IR.ptr(obj) != 0) {
    const at: i32 = __Porffor_object_keyIndex(obj, prop);
    if (at > 0) return true;
    seen = at == 0;
    if (seen) if (__Porffor_object_knownAbsent(obj)) return false;
  }
  const start: any = obj;
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(obj) == Porffor.TYPES.proxy) return __Porffor_proxy_has(obj, ecma262.ToPropertyKey(prop));
  }

  if (Porffor.fastAnd(Porffor.type(obj) >= Porffor.TYPES.uint8clampedarray, Porffor.type(obj) <= Porffor.TYPES.float64array)) {
    const n: any = __Porffor_typedArray_numericKey(ecma262.ToPropertyKey(prop));
    if (Porffor.type(n) == Porffor.TYPES.number) return __Porffor_typedArray_validIndex(obj, n);
  }

  if (Porffor.callThis(__Object_prototype_hasOwnProperty, obj, prop)) {
    return true;
  }

  let lastProto: any = obj;
  while (true) {
    obj = Porffor.object.getPrototypeWithHidden(obj, Porffor.type(obj));
    if (Porffor.comptime.flag`hasFunc.Proxy`) {
      if (Porffor.type(obj) == Porffor.TYPES.proxy) return __Porffor_proxy_has(obj, ecma262.ToPropertyKey(prop));
    }
    if (Porffor.fastOr(obj == null, Porffor.IR.ptr(obj) == Porffor.IR.ptr(lastProto))) break;

    if (Porffor.callThis(__Object_prototype_hasOwnProperty, obj, prop)) return true;
    if (Porffor.type(obj) != Porffor.TYPES.object) if (__Porffor_object_ownElement(obj, ecma262.ToPropertyKey(prop)) == -1) return false;
    lastProto = obj;
  }

  if (seen) __Porffor_object_learnAbsent(start, prop);
  return false;
};

// 13.10.2 InstanceofOperator (V, target)
// https://tc39.es/ecma262/#sec-instanceofoperator
export const __Porffor_object_hasInstanceUsed = (): void => {};

export const __Porffor_object_instanceof = (obj: any, constr: any): boolean => {
  let proto: i32 = 0;
  if (Porffor.type(constr) == Porffor.TYPES.function) proto = __Porffor_object_instanceProto(constr);
  if (proto == 0) {
    if (!Porffor.object.isObject(constr)) throw new TypeError('instanceof right-hand side is not an object');

    if (Porffor.comptime.flag`hasFunc.Proxy`) {
      if (Porffor.type(constr) == Porffor.TYPES.proxy) {
        const handler: any = constr[Symbol.hasInstance];
        if (handler != null) return !!Porffor.callThis(handler, constr, obj);
        if (!__Porffor_proxy_isCallable(constr)) throw new TypeError('instanceof right-hand side is not a function');
        return __Porffor_object_ordinaryHasInstance(constr, obj);
      }
    }

    // only programs mentioning Symbol.hasInstance can override it
    if (Porffor.comptime.flag`hasFunc.__Porffor_object_hasInstanceUsed`) {
      const handler: any = constr[Symbol.hasInstance];
      if (handler === __Function_prototype_Symbol_hasInstance) {
        __Porffor_object_instanceProtoLearn(constr);
        return __Porffor_object_ordinaryHasInstance(constr, obj);
      }
      if (handler != null) return !!Porffor.callThis(handler, constr, obj);
    }
    if (Porffor.type(constr) != Porffor.TYPES.function) throw new TypeError('instanceof right-hand side is not a function');

    __Porffor_object_instanceProtoLearn(constr);
    return __Porffor_object_ordinaryHasInstance(constr, obj);
  }

  if (!Porffor.object.isObject(obj)) return false;
  return __Porffor_object_inherits(obj, Porffor.as(proto, Porffor.TYPES.object));
};

// 7.3.22 OrdinaryHasInstance (C, O)
// https://tc39.es/ecma262/#sec-ordinaryhasinstance
export const __Porffor_object_ordinaryHasInstance = (constr: any, obj: any): boolean => {
  let callable: boolean = Porffor.type(constr) == Porffor.TYPES.function;
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(constr) == Porffor.TYPES.proxy) callable = __Porffor_proxy_isCallable(constr);
  }
  if (!callable) return false;

  if (Porffor.comptime.flag`hasFunc.__Function_prototype_bind`) {
    if (Porffor.type(constr) == Porffor.TYPES.function) {
      const target: any = __Porffor_function_targetOf(constr);
      if (target !== undefined) return __Porffor_object_instanceof(obj, target);
    }
  }
  if (Porffor.comptime.flag`hasFunc.__Porffor_function_isBound`) {
    if (Porffor.type(constr) == Porffor.TYPES.function) if (Porffor.fastAnd(__Porffor_function_isBound(constr), (__Porffor_funcLut_flags(constr) & 0b10) != 0)) return __Porffor_function_asks(constr, obj, null);
  }
  if (!Porffor.object.isObject(obj)) return false;

  const checkProto: any = constr.prototype;
  if (!Porffor.object.isObject(checkProto)) throw new TypeError('instanceof prototype is not an object');
  return __Porffor_object_inherits(obj, checkProto);
};

export const __Porffor_object_inherits = (obj: any, proto: any): boolean => {
  let state: i32 = 0;
  const objectProto: i32 = Porffor.IR.ptr(__Object_prototype);
  Porffor.c`if (porf_jv_is(${obj}, 7) && porf_jv_is(${proto}, 7)) {
    u32 o = porf_jv_ptr(${obj});
    const u32 p = porf_jv_ptr(${proto});
    while (MEM[o + 5] == 7) {
      const u32 next = *(const u32*)(MEM + o + 8);
      if (next == p) { ${state} = 1; break; }
      if (next == 0 || next == o) { ${state} = 2; break; }
      o = next;
    }
    if (${state} == 0 && MEM[o + 5] == 0) ${state} = p == (u32)${objectProto} ? 1 : 2;
  }`;
  if (state != 0) return state == 1;

  let lastProto: any = obj;
  while (true) {
    obj = Porffor.object.getPrototypeWithHidden(obj, Porffor.type(obj));
    if (Porffor.fastOr(obj == null, Porffor.IR.ptr(obj) == Porffor.IR.ptr(lastProto))) break;

    if (obj === proto) return true;
    lastProto = obj;
  }

  return false;
};

// instanceof a builtin constructor, proto is 0 if nothing read its prototype
export const __Porffor_object_instanceofType = (obj: any, type: i32, proto: i32): boolean => {
  let list: i32 = 0;
  if (Porffor.comptime.flag`hasObject.__Array_prototype`) list = Porffor.IR.ptr(__Array_prototype);
  let is: i32 = -1;
  Porffor.c`{
    const u32 t = (u32)porf_jv_type(${obj});
    if (t == (u32)${type}) {
      // nothing set on it, or on any other of its type
      if (t == 72u || t - 80u < 12u ? *(const u32*)(MEM + porf_jv_ptr(${obj}) + 12) == 0 : t == 6u ? *(const u32*)(MEM + porf_jv_ptr(${obj}) + 8) == 0 : !porf_own_props[t & 255u]) ${is} = 1;
    } else if (t <= 5u || (t & 127u) == 67u) ${is} = 0;
    else if (t == 7u || t == 72u) {
      u32 o = porf_jv_ptr(${obj});
      // what is set on an array has the array's prototype, 0 is the usual one
      if (t == 72u && ((o = *(const u32*)(MEM + o + 12)) == 0 || MEM[o + 5] == 0)) o = (u32)${list};
      ${is} = 0;
      while (o != 0 && MEM[o + 5] != 0) {
        if (MEM[o + 5] != 7) { ${is} = -1; break; }
        o = *(const u32*)(MEM + o + 8);
        if (o != 0 && o == (u32)${proto}) { ${is} = 1; break; }
      }
    }
  }`;
  if (is >= 0) return is != 0;
  return __Porffor_object_instanceofTypeWalk(obj, type, proto);
};

export const __Porffor_object_instanceofTypeWalk = (obj: any, type: i32, proto: i32): boolean => {
  if (!Porffor.object.isObject(obj)) return false;

  while (true) {
    const t: i32 = Porffor.type(obj);
    let ptr: i32 = Porffor.IR.ptr(obj);
    if (t != Porffor.TYPES.object) ptr = Porffor.IR.ptr(__Porffor_object_underlyingIfAny(obj));

    let next: i32 = 0;
    let nextType: i32 = Porffor.TYPES.undefined;
    if (Porffor.comptime.flag`hasFunc.Proxy`) {
      if (t == Porffor.TYPES.proxy) {
        const above: any = __Porffor_proxy_getPrototypeOf(obj);
        next = Porffor.IR.ptr(above);
        nextType = Porffor.type(above);
        ptr = 0;
      }
    }
    if (ptr != 0) {
      next = Porffor.IR.loadI32(ptr, 8);
      nextType = Porffor.IR.loadU8(ptr, 5);
    }
    if (nextType == Porffor.TYPES.undefined) {
      if (t == type) return true;
      if (t == Porffor.TYPES.object) return false;
      obj = __Porffor_object_getHiddenPrototype(t);
      next = Porffor.IR.ptr(obj);
      nextType = Porffor.type(obj);
    } else obj = Porffor.as(next, nextType);

    if (next == 0) return false;
    if (Porffor.fastAnd(next == proto, nextType == Porffor.TYPES.object)) return true;
  }
};

// getters can change what is copied after them. All keys are listed first then, and asked for again
export const __Porffor_object_hasGetters = (obj: object): boolean => {
  const size: i32 = __Porffor_object_size(obj);
  for (let n: i32 = 0; n < size; n++) if ((__Porffor_object_slotFlags(obj, n) & 0b0001) != 0) return true;
  return false;
};
// those of an array aren't where its other elements are
export const __Porffor_array_hasGetters = (arr: any): boolean => {
  const own: i32 = Porffor.IR.loadI32(arr, 12);
  if (own == 0) return false;
  return __Porffor_object_hasGetters(own as object);
};

export const __Object_assign = <T>(target: T, ...sources: any[]): T | NumberObject | StringObject | BooleanObject => {
  target = ecma262.ToObject(target);

  for (let src of sources) {
    if (src == null) continue;

    if (Porffor.comptime.flag`hasFunc.Proxy`) {
      if (Porffor.type(src) == Porffor.TYPES.proxy) {
        for (const key of __Porffor_proxy_ownKeys(src)) {
          if (__Porffor_proxy_enumerable(src, key)) target[key] = __Porffor_proxy_get(src, key, src);
        }
        continue;
      }
    }

    if (Porffor.type(src) == Porffor.TYPES.array) {
      if (__Porffor_array_hasGetters(src)) {
        for (const key of __Porffor_object_ownKeys(src, 0b111)) if (__Porffor_object_stillListed(src, key)) target[key] = __Porffor_object_get(src, key);
        continue;
      }
      const arrayLen: i32 = (src as any[]).length;
      for (let j: i32 = 0; j < arrayLen; j++) {
        if (!__Porffor_array_has(src as any[], j)) continue;
        target[Porffor.callThis(__Number_prototype_toString, j)] = (src as any[])[j];
      }
    }

    if (__Porffor_object_isStringType(Porffor.type(src)) || Porffor.fastAnd(Porffor.type(src) >= Porffor.TYPES.uint8clampedarray, Porffor.type(src) <= Porffor.TYPES.float64array)) {
      for (const key of __Porffor_object_ownKeys(src, 0b111)) target[key] = src[key];
      continue;
    }

    const of: any = src;
    src = __Porffor_object_underlying(src);
    if (Porffor.type(src) == Porffor.TYPES.object) {
      const plain: boolean = Porffor.type(target) == Porffor.TYPES.object;
      if (plain) {
        if (__Porffor_object_merge(target, src)) continue;
        if (__Porffor_object_cloneEntries(target, src, false)) continue;
      }
      const from: i32 = plain ? Porffor.IR.loadU16(target, 6) : 0;
      const had: i32 = plain ? __Porffor_object_size(target) : 0;
      const size: i32 = __Porffor_object_size(src);
      // indexes go first and ascend, however they were added
      let sorted: boolean = !__Porffor_object_hasGetters(src);
      let last: i32 = -1;
      if (sorted) for (let n: i32 = 0; n < size; n++) {
        const key: any = __Porffor_object_slotKey(src, n);
        let index: i32 = -1;
        if (Porffor.type(key) == Porffor.TYPES.bytestring) if (Porffor.IR.loadU8(key, 4) <= 57) index = __Porffor_array_propertyKeyIndex(key);
        if (index == -1) last = 2147483647;
          else if (index < last) {
            sorted = false;
            break;
          } else last = index;
      }
      if (!sorted) {
        for (const key of __Porffor_object_ownKeys(src, 0b111)) if (__Porffor_object_stillListed(src, key)) target[key] = __Porffor_object_get(of, key);
      } else for (let n: i32 = 0; n < size; n++) {
        if (n >= __Porffor_object_size(src)) break; // a setter took some away
        if ((__Porffor_object_slotFlags(src, n) & 0b0100) == 0) continue; // not enumerable

        const key: any = __Porffor_object_slotKey(src, n);
        const hash: i32 = __Porffor_object_slotHash(src, n);
        const value: any = __Porffor_object_slotRead(src, n, src);
        if (Porffor.fastAnd(plain, hash != 1852231000)) __Porffor_object_setStrict_withHash(target, key, value, hash);
          else target[key] = value;
      }
      if (from != 0) __Porffor_object_mergeLearn(target, src, from, had);
    }
  }

  return target;
};

export const __Object_prototype_propertyIsEnumerable = function (this: any, prop: any): boolean {
  const p: any = ecma262.ToPropertyKey(prop);
  if (this == null) throw new TypeError('Cannot convert undefined or null to object');
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(this) == Porffor.TYPES.proxy) return __Porffor_proxy_enumerable(this, p);
  }
  if (Porffor.fastAnd(Porffor.type(this) >= Porffor.TYPES.uint8clampedarray, Porffor.type(this) <= Porffor.TYPES.float64array)) {
    const n: any = __Porffor_typedArray_numericKey(p);
    if (Porffor.type(n) == Porffor.TYPES.number) return __Porffor_typedArray_validIndex(this, n);
  }

  if (Porffor.type(this) == Porffor.TYPES.object) {
    const slot: i32 = __Porffor_object_find(this, p, __Porffor_object_hash(p));
    if (slot == 0) return false;

    return (__Porffor_object_slotFlags(this, slot - 1) & 0b0100) != 0;
  }

  if (Porffor.type(this) == Porffor.TYPES.array) {
    const idx: i32 = __Porffor_array_propertyKeyIndex(p);
    if (idx != -1) {
      const obj: any = __Porffor_object_underlyingIfAny(this);
      const slot: i32 = __Porffor_object_find(obj, p, __Porffor_object_hash(p));
      if (slot != 0) return (__Porffor_object_slotFlags(obj, slot - 1) & 0b0100) != 0;
      return __Porffor_array_has(this as any[], idx);
    }
  }

  if (__Porffor_object_isStringType(Porffor.type(this))) if (__Porffor_string_ownGet(this, p) !== undefined) return p != 'length';

  const obj: any = __Porffor_object_underlyingToRead(this, Porffor.type(this));
  const slot: i32 = __Porffor_object_find(obj, p, __Porffor_object_hash(p));
  return slot != 0 && (__Porffor_object_slotFlags(obj, slot - 1) & 0b0100) != 0;
};


export const __Object_is = (x: any, y: any): boolean => {
  if (x === y) {
    if (x === 0) {
      // check +0 vs -0
      return 1 / x == 1 / y;
    }

    return true;
  }

  // check NaN
  if (Porffor.type(x) == Porffor.TYPES.number && Number.isNaN(x)) {
    return Number.isNaN(y);
  }

  return false;
};


export const __Object_preventExtensions = <T>(obj: T): T => {
  Porffor.object.preventExtensions(obj);
  return obj;
};

export const __Object_isExtensible = (obj: any): boolean => {
  if (!Porffor.object.isObject(obj)) {
    return false;
  }

  return !Porffor.object.isInextensible(obj);
};


export const __Porffor_object_freezeOwn = (obj: any): void => {
  const shape: i32 = Porffor.IR.loadU16(obj, 6);
  if (shape == 0) return __Porffor_object_freezeEntries(obj);
  if (__Porffor_object_freezeKnown(obj)) return;
  Porffor.IR.storeU8(obj, 4, Porffor.IR.loadU8(obj, 4) | 0b0001);
  __Porffor_object_overrideAllFlags(obj, 0b0000, 0b10101);
  __Porffor_object_markAllSetKeys(obj);
  __Porffor_object_freezeLearn(shape, Porffor.IR.loadU16(obj, 6));
};

export const __Object_freeze = <T>(obj: T): T => {
  if (Porffor.type(obj) == Porffor.TYPES.object) {
    if (Porffor.IR.ptr(obj) != 0) __Porffor_object_freezeOwn(obj);
    return obj;
  }

  if (Porffor.type(obj) == Porffor.TYPES.array) {
    __Porffor_array_frozen(obj);
    __Porffor_object_freezeOwn(__Porffor_object_underlying(obj));
    return obj;
  }
  if (Porffor.comptime.flag`hasFunc.Proxy`) if (Porffor.type(obj) == Porffor.TYPES.proxy) {
    __Porffor_proxy_fix(obj, true);
    return obj;
  }

  // make inextensible
  Porffor.object.preventExtensions(obj);

  // make all properties non-configurable and non-writable (if data descriptor)
  Porffor.object.overrideAllFlags(obj, 0b0000, 0b10101);
  __Porffor_object_markAllSetKeys(obj);
  if (__Porffor_array_isTyped(obj)) if (__Porffor_typedArray_length(obj) > 0) throw new TypeError('Cannot freeze array buffer views with elements');

  return obj;
};

// objects of their own properties
export const __Porffor_object_isFrozenOwn = (obj: any): boolean => {
  if ((Porffor.IR.loadU8(obj, 4) & 0b0001) == 0) return false;
  const shape: i32 = Porffor.IR.loadU16(obj, 6);
  if (shape != 0) return shape == 1 || (__Porffor_object_shapeKind(shape) & 8) == 0;
  if (__Porffor_object_entriesFrozen(obj)) return true;
  if (!__Porffor_object_checkAllFlags(obj, 0b1010, 0b0010, 0, 0)) return false;
  const entries: i32 = Porffor.IR.loadI32(obj, 12);
  Porffor.IR.storeU8(entries, 19, Porffor.IR.loadU8(entries, 19) | 0x40);
  return true;
};

export const __Object_isFrozen = (obj: any): boolean => {
  if (Porffor.type(obj) == Porffor.TYPES.object) return Porffor.IR.ptr(obj) == 0 || __Porffor_object_isFrozenOwn(obj);

  if (Porffor.type(obj) == Porffor.TYPES.array) {
    const own: i32 = __Porffor_object_underlyingPtr(obj);
    if (own == 0) return false;
    if (!__Porffor_object_isFrozenOwn(own as object)) return false;
    return __Porffor_array_fixed(obj as any[]) == 2 || !__Porffor_array_anyElement(obj as any[]);
  }
  if (Porffor.comptime.flag`hasFunc.Proxy`) if (Porffor.type(obj) == Porffor.TYPES.proxy) return __Porffor_proxy_isFixed(obj, true);

  if (!Porffor.object.isObject(obj)) {
    return true;
  }

  // check obj is inextensible
  if (!Porffor.object.isInextensible(obj)) {
    return false;
  }

  // check all properties are non-configurable and non-writable (if data descriptor)
  return Porffor.object.checkAllFlags(obj, 0b1010, 0b0010, 0, 0);
};


export const __Object_seal = <T>(obj: T): T => {
  if (Porffor.comptime.flag`hasFunc.Proxy`) if (Porffor.type(obj) == Porffor.TYPES.proxy) {
    __Porffor_proxy_fix(obj, false);
    return obj;
  }

  // make inextensible
  Porffor.object.preventExtensions(obj);

  // make all properties non-configurable
  Porffor.object.overrideAllFlags(obj, 0b0000, 0b11101);
  if (Porffor.type(obj) == Porffor.TYPES.array) if (__Porffor_array_fixed(obj as any[]) == 0) {
    __Porffor_array_mark(obj, 0b0110);
    if (__Porffor_array_fixed(obj as any[]) == 2) __Porffor_array_flagElements(obj as any[]);
  }
  if (__Porffor_array_isTyped(obj)) if (__Porffor_typedArray_length(obj) > 0) throw new TypeError('Cannot seal array buffer views with elements');

  return obj;
};

export const __Object_isSealed = (obj: any): boolean => {
  if (Porffor.comptime.flag`hasFunc.Proxy`) if (Porffor.type(obj) == Porffor.TYPES.proxy) return __Porffor_proxy_isFixed(obj, false);
  if (!Porffor.object.isObject(obj)) {
    return true;
  }

  // check obj is inextensible
  if (!Porffor.object.isInextensible(obj)) {
    return false;
  }

  if (Porffor.type(obj) == Porffor.TYPES.array) if (__Porffor_array_fixed(obj as any[]) == 0) if (__Porffor_array_anyElement(obj as any[])) return false;

  // check all properties are non-configurable
  return Porffor.object.checkAllFlags(obj, 0b0010, 0b0010, 0, 0);
};


export const __Object_getOwnPropertyDescriptor = (obj: any, prop: any): object | undefined => {
  if (obj == null) throw new TypeError('Cannot convert undefined or null to object');
  const p: any = ecma262.ToPropertyKey(prop);
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(obj) == Porffor.TYPES.proxy) return __Porffor_proxy_getOwnPropertyDescriptor(obj, p);
  }
  if (Porffor.fastAnd(Porffor.type(obj) >= Porffor.TYPES.uint8clampedarray, Porffor.type(obj) <= Porffor.TYPES.float64array)) {
    const n: any = __Porffor_typedArray_numericKey(p);
    if (Porffor.type(n) == Porffor.TYPES.number) {
      if (!__Porffor_typedArray_validIndex(obj, n)) return undefined;
      return { value: obj[n], writable: true, enumerable: true, configurable: true };
    }
  }

  const arr: any[] = obj as any[];
  let idx: i32 = -1;

  if (Porffor.type(obj) == Porffor.TYPES.array) {
    idx = __Porffor_array_propertyKeyIndex(p);
  }

  if (Porffor.type(obj) == Porffor.TYPES.array) if (__Porffor_array_isLengthKey(p)) __Porffor_array_lengthEntry(arr);
  if (__Porffor_object_isStringType(Porffor.type(obj))) {
    const own: any = __Porffor_string_ownGet(obj, p);
    if (own !== undefined) {
      const out: object = {};
      out.value = own;
      out.writable = false;
      out.enumerable = Porffor.type(own) != Porffor.TYPES.number;
      out.configurable = false;
      return out;
    }
  }
  obj = __Porffor_object_underlyingToRead(obj, Porffor.type(obj));
  const slot: i32 = __Porffor_object_find(obj, p, __Porffor_object_hash(p));
  if (slot == 0) {
    if (idx != -1) {
      if (!__Porffor_array_has(arr, idx)) return undefined;
      const fixed: i32 = __Porffor_array_fixed(arr);
      return { value: arr[idx], writable: fixed != 2, enumerable: true, configurable: fixed == 0 };
    }

    return undefined;
  }

  const tail: i32 = __Porffor_object_slotFlags(obj, slot - 1);
  const enumerable: boolean = !!(tail & 0b0100), configurable: boolean = !!(tail & 0b0010);
  if (tail & 0b0001) return { get: __Porffor_object_slotGetter(obj, slot - 1), set: __Porffor_object_slotSetter(obj, slot - 1), enumerable, configurable };
  return { value: __Porffor_object_slotValue(obj, slot - 1), writable: !!(tail & 0b1000), enumerable, configurable };
};

export const __Object_getOwnPropertyDescriptors = (obj: any): object => {
  if (obj == null) throw new TypeError('Cannot convert undefined or null to object');
  const out: object = {};

  const keys: any[] = Porffor.object.isObject(obj) ? Reflect.ownKeys(obj) : __Porffor_object_ownKeys(obj, 0b011);
  for (const x of keys) {
    out[x] = __Object_getOwnPropertyDescriptor(obj, x);
  }

  return out;
};


export const __Object_getOwnPropertyNames = (obj: any): (string | bytestring)[] => {
  if (obj == null) throw new TypeError('Cannot convert undefined or null to object');
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(obj) == Porffor.TYPES.proxy) return __Porffor_proxy_keys(obj, 1);
  }

  const list: any = __Porffor_object_list(obj, 3);
  if (list !== undefined) return list;
  return __Porffor_object_ownKeys(obj, 0b001);
};

export const __Object_getOwnPropertySymbols = (obj: any): symbol[] => {
  if (obj == null) throw new TypeError('Cannot convert undefined or null to object');
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(obj) == Porffor.TYPES.proxy) return __Porffor_proxy_keys(obj, 2);
  }

  return __Porffor_object_ownKeys(obj, 0b010);
};


// ToPropertyDescriptor and back: a new object with what the descriptor says, each asked for once
export const __Porffor_object_descriptor = (desc: any): any => {
  if (!Porffor.object.isObject(desc)) throw new TypeError('Descriptor is a non-object');
  const hasEnumerable: boolean = 'enumerable' in desc;
  const enumerable: boolean = hasEnumerable ? !!desc.enumerable : false;
  const hasConfigurable: boolean = 'configurable' in desc;
  const configurable: boolean = hasConfigurable ? !!desc.configurable : false;
  const hasValue: boolean = 'value' in desc;
  const value: any = hasValue ? desc.value : undefined;
  const hasWritable: boolean = 'writable' in desc;
  const writable: boolean = hasWritable ? !!desc.writable : false;
  const hasGet: boolean = 'get' in desc;
  const get: any = hasGet ? desc.get : undefined;
  if (get !== undefined) if (typeof get != 'function') throw new TypeError('Getter must be a function');
  const hasSet: boolean = 'set' in desc;
  const set: any = hasSet ? desc.set : undefined;
  if (set !== undefined) if (typeof set != 'function') throw new TypeError('Setter must be a function');
  if (Porffor.fastOr(hasGet, hasSet)) if (Porffor.fastOr(hasValue, hasWritable)) throw new TypeError('Descriptor cannot define both accessor and data descriptor attributes');

  const out: any = {};
  if (hasValue) __Porffor_object_define(out, 'value', value, 0b1110);
  if (hasWritable) __Porffor_object_define(out, 'writable', writable, 0b1110);
  if (hasGet) __Porffor_object_define(out, 'get', get, 0b1110);
  if (hasSet) __Porffor_object_define(out, 'set', set, 0b1110);
  if (hasEnumerable) __Porffor_object_define(out, 'enumerable', enumerable, 0b1110);
  if (hasConfigurable) __Porffor_object_define(out, 'configurable', configurable, 0b1110);
  return out;
};

export const __Object_defineProperty = <T>(target: T, prop: any, desc: any): T => {
  if (!Porffor.object.isObject(target)) throw new TypeError('Target is a non-object');
  const p: any = ecma262.ToPropertyKey(prop);
  if (!Porffor.object.isObject(desc)) throw new TypeError('Descriptor is a non-object');
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(target) == Porffor.TYPES.proxy) {
      if (!__Porffor_proxy_defineProperty(target, p, __Porffor_object_descriptor(desc))) throw new TypeError('Proxy defineProperty trap returned false');
      return target;
    }
  }
  if (Porffor.fastAnd(Porffor.type(target) >= Porffor.TYPES.uint8clampedarray, Porffor.type(target) <= Porffor.TYPES.float64array)) {
    const n: any = __Porffor_typedArray_numericKey(p);
    if (Porffor.type(n) == Porffor.TYPES.number) {
      if (!__Porffor_typedArray_defineIndex(target, n, desc)) {
        if (!__Porffor_typedArray_validIndex(target, n)) throw new TypeError('Invalid typed array index');
        __Porffor_object_refuseKey(p, true);
      }
      return target;
    }
  }

  let arrayIndex: i32 = -1;

  if (Porffor.type(target) == Porffor.TYPES.array) {
    // 10.4.2.1 [[DefineOwnProperty]] (P, Desc) of array exotic objects
    if (__Porffor_array_isLengthKey(p)) {
      __Porffor_array_defineLength(target as any[], desc);
      return target;
    }

    arrayIndex = __Porffor_array_propertyKeyIndex(p);
    if (arrayIndex != -1) if (arrayIndex >= (target as any[]).length) {
      const lengthEntry: i32 = __Porffor_array_lengthEntry(target as any[]);
      if (lengthEntry != 0) if ((Porffor.IR.loadU8(lengthEntry, 16) & 0b1000) == 0) __Porffor_object_refuseKey(p, false);
    }
  }

  // 6.2.6.5 ToPropertyDescriptor (Obj)
  const hasEnumerable: boolean = 'enumerable' in desc;
  let enumerable: any = hasEnumerable ? !!desc.enumerable : false;
  const hasConfigurable: boolean = 'configurable' in desc;
  let configurable: any = hasConfigurable ? !!desc.configurable : false;
  const hasValue: boolean = 'value' in desc;
  let value: any = hasValue ? desc.value : undefined;
  const hasWritable: boolean = 'writable' in desc;
  let writable: any = hasWritable ? !!desc.writable : false;
  const hasGet: boolean = 'get' in desc;
  let get: any = hasGet ? desc.get : undefined;
  if (hasGet) if (get !== undefined) if (typeof get != 'function') throw new TypeError('Getter must be a function');
  const hasSet: boolean = 'set' in desc;
  let set: any = hasSet ? desc.set : undefined;
  if (hasSet) if (set !== undefined) if (typeof set != 'function') throw new TypeError('Setter must be a function');
  if (Porffor.fastOr(hasGet, hasSet)) if (Porffor.fastOr(hasValue, hasWritable)) throw new TypeError('Descriptor cannot define both accessor and data descriptor attributes');

  let accessor: boolean = Porffor.fastOr(hasGet, hasSet);
  const existingDesc: any = __Object_getOwnPropertyDescriptor(target, p);
  if (existingDesc) {
    // generic descriptors keep the existing kind
    if (Porffor.fastAnd(!accessor, !hasValue, !hasWritable)) accessor = 'get' in existingDesc;

    // absent fields keep their existing values (if the kind does not change)
    if (!hasConfigurable) configurable = existingDesc.configurable;
    if (!hasEnumerable) enumerable = existingDesc.enumerable;

    const existingAccessor: boolean = 'get' in existingDesc;
    if (accessor) {
      if (existingAccessor) {
        if (!hasGet) get = existingDesc.get;
        if (!hasSet) set = existingDesc.set;
      }
    } else if (!existingAccessor) {
      if (!hasValue) value = existingDesc.value;
      if (!hasWritable) writable = existingDesc.writable;
    }
  }

  let flags: i32 = 0b0000;
  if (accessor) flags |= 0b0001;
  if (configurable) flags |= 0b0010;
  if (enumerable) flags |= 0b0100;
  if (writable) flags |= 0b1000;

  if (arrayIndex != -1) if (__Porffor_array_has(target as any[], arrayIndex)) {
    const fixed: i32 = __Porffor_array_fixed(target as any[]);
    if (fixed != 0) {
      if (Porffor.fastOr(accessor, (flags & 0b0110) != 0b0100, Porffor.fastAnd(fixed == 2, writable))) __Porffor_object_refuseKey(p, true);
      if (fixed == 2) {
        if (!Object.is(value, (target as any[])[arrayIndex])) __Porffor_object_refuseKey(p, true);
        return target;
      }
      if (writable) {
        (target as any[])[arrayIndex] = value;
        return target;
      }
    }
  }

  if (arrayIndex != -1) if (Porffor.fastAnd(!accessor, flags == 0b1110)) {
    // a default data property is kept as a dense element
    const u: any = __Porffor_object_underlying(target);
    const slot: i32 = __Porffor_object_find(u, p, __Porffor_object_hash(p));
    if (slot != 0) {
      if ((__Porffor_object_slotFlags(u, slot - 1) & 0b0010) == 0) __Porffor_object_refuseKey(p, true);
      __Porffor_object_delete(u, p);
    } else if (!__Porffor_array_has(target as any[], arrayIndex)) {
      if (Porffor.object.isInextensible(u)) __Porffor_object_refuseKey(p, false);
    }

    (target as any[])[arrayIndex] = value;
    return target;
  }

  if (arrayIndex != -1) if (!__Porffor_array_has(target as any[], arrayIndex)) if (__Porffor_object_isInextensible(target)) {
    if (__Porffor_object_find(__Porffor_object_underlying(target), p, __Porffor_object_hash(p)) == 0) __Porffor_object_refuseKey(p, false);
  }

  // an element that is there moves to the properties even when nothing can be added to them
  if (arrayIndex != -1) if (__Porffor_array_has(target as any[], arrayIndex)) {
    const u: any = __Porffor_object_underlying(target);
    if (__Porffor_object_isInextensible(u)) __Porffor_object_fastAdd(u, p, undefined, 0b1110);
  }

  if (accessor) Porffor.object.defineAccessor(target, p, get, set, flags);
    else Porffor.object.define(target, p, value, flags);

  if (arrayIndex != -1) {
    if (arrayIndex >= (target as any[]).length) __Porffor_array_setLength(target as any[], arrayIndex + 1);
    __Porffor_array_delete(target as any[], arrayIndex);
    __Porffor_array_mark(target, 0b0100);
  }

  return target;
};

export const __Object_defineProperties = <T>(target: T, props: any): T => {
  if (!Porffor.object.isObject(target)) throw new TypeError('Target is a non-object');

  // 20.1.2.3.1 ObjectDefineProperties (O, Properties)
  // 1. Let props be ? ToObject(Properties).
  const P: any = ecma262.ToObject(props);

  // 2. Let keys be ? props.[[OwnPropertyKeys]]().
  const keys: any[] = __Reflect_ownKeys(P);
  const keysLen: i32 = keys.length;

  // 3-4. Collect the descriptors of enumerable own props
  const descKeys: any[] = Porffor.array.new(keysLen);
  const descs: any[] = Porffor.array.new(keysLen);
  let n: i32 = 0;
  for (let i: i32 = 0; i < keysLen; i++) {
    const nextKey: any = keys[i];
    const propDesc: any = __Object_getOwnPropertyDescriptor(P, nextKey);
    if (propDesc === undefined) continue;
    if (!propDesc.enumerable) continue;

    const descObj: any = P[nextKey];
    if (!Porffor.object.isObject(descObj)) throw new TypeError('Property description must be an object');
    descKeys[n] = nextKey;
    descs[n++] = descObj;
  }

  // 5. For each element property of descriptors, do
  //   a. Perform ? DefinePropertyOrThrow(O, property.[[Key]], property.[[Descriptor]]).
  for (let i: i32 = 0; i < n; i++) __Object_defineProperty(target, descKeys[i], descs[i]);

  // 6. Return O.
  return target;
};

// prototypes it was called with and their root shapes, by address
let createdFrom: i32 = 0;

export const __Object_create = (proto: any, props: any): object => {
  if (!Porffor.object.isObjectOrNull(proto)) throw new TypeError('Prototype should be an object or null');

  let out: object;
  // the shapes of literals
  if (proto === __Object_prototype) out = {};
  else {
    if (createdFrom == 0) createdFrom = Porffor.malloc(64);
    const at: i32 = createdFrom + ((Porffor.IR.ptr(proto) >> 4) & 7) * 8;
    out = __Porffor_object_newFrom(proto, 4, at);
    // new doesn't take null for a prototype
    if (proto === null) if (Porffor.IR.loadU8(out, 5) == 0) {
      __Porffor_object_setPrototype(out, null);
      Porffor.IR.storeI32(at, 0, 0);
      Porffor.IR.storeI32(at, 4, Porffor.IR.loadU16(out, 6));
    }
  }

  if (props !== undefined) __Object_defineProperties(out, props);

  return out;
};


export const __Object_groupBy = (items: any, callbackFn: any): object => {
  if (typeof callbackFn != 'function') throw new TypeError('callbackFn is not a function');
  const out: object = {};
  Porffor.object.setPrototype(out, null);

  let i: i32 = 0;
  for (const x of items) {
    const k: any = ecma262.ToPropertyKey(callbackFn(x, i++));
    if (!__Object_hasOwn(out, k)) {
      const arr: any[] = Porffor.array.new(4);
      out[k] = arr;
    }

    Porffor.array.fastPush(out[k], x);
  }

  return out;
};



// whether for-in has inherited enumerable keys to visit
export const __Porffor_object_hasInheritedEnumerable = (obj: any): i32 => {
  // by prototype, while no chain changed
  let own: i32 = -1;
  if (Porffor.type(obj) == Porffor.TYPES.object) if (Porffor.IR.ptr(obj) != 0) {
    const protoType: i32 = Porffor.IR.loadU8(obj, 5);
    if (Porffor.fastOr(protoType == Porffor.TYPES.undefined, protoType == Porffor.TYPES.object)) own = Porffor.IR.loadI32(obj, 8);
    if (Porffor.fastAnd(own == 0, protoType == Porffor.TYPES.object)) return 0;
    if (own != -1) {
      const epoch: i32 = __Porffor_object_icEpoch() + 1;
      let none: i32 = 0;
      Porffor.c`{
        const u32* const e = porf_unlisted[(u32)${own} >> 4 & 15u];
        ${none} = e[0] == (u32)${own} && e[1] == (u32)${epoch} && (${own} == 0 || (MEM[(u32)${own} + 4] & 16) != 0);
      }`;
      if (none != 0) return 0;
    }
  }

  let proto: any = Porffor.object.getPrototypeWithHidden(obj, Porffor.type(obj));
  while (proto != null) {
    if (Porffor.type(proto) != Porffor.TYPES.object) return 1;
    const size: i32 = __Porffor_object_size(proto);
    for (let n: i32 = 0; n < size; n++) {
      if (__Porffor_object_slotFlags(proto, n) & 0b0100) if (Porffor.type(__Porffor_object_slotKey(proto, n)) != Porffor.TYPES.symbol) return 1;
    }
    proto = Porffor.object.getPrototypeWithHidden(proto, Porffor.type(proto));
  }
  if (own != -1) if (__Porffor_object_icFlagChain(obj)) {
    const epoch: i32 = __Porffor_object_icEpoch() + 1;
    Porffor.c`{ u32* const e = porf_unlisted[(u32)${own} >> 4 & 15u]; e[0] = (u32)${own}; e[1] = (u32)${epoch}; }`;
  }
  return 0;
};

// whether an object is a proxy or inherits from one
export const __Porffor_object_proxied = (obj: any): i32 => {
  let o: any = obj;
  while (o != null) {
    if (Porffor.type(o) == Porffor.TYPES.proxy) return 1;
    o = Porffor.object.getPrototypeWithHidden(o, Porffor.type(o));
  }
  return 0;
};

// whether for-in visits a key when it is its turn: proxies are only then asked for it
export const __Porffor_object_visits = (obj: any, key: any): i32 => {
  if (__Porffor_object_proxied(obj) == 0) {
    if (key in obj) return 1;
    return 0;
  }
  let o: any = obj;
  while (o != null) {
    if (Porffor.type(o) == Porffor.TYPES.proxy) {
      const flags: i32 = __Porffor_proxy_ownFlags(o, key);
      if (flags != -1) return flags & 0b0100;
    } else if (__Porffor_object_ownFlags(o, key, __Porffor_object_hash(key)) != -1) return 1;
    o = Porffor.object.getPrototypeWithHidden(o, Porffor.type(o));
  }
  return 0;
};

// 14.7.5.9 EnumerateObjectProperties (O)
export const __Porffor_object_forInKeys = (obj: any): any[] => {
  if (obj == null) return Porffor.array.new(0);
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    obj = __Porffor_proxy_lister(obj);
    if (__Porffor_object_proxied(obj) != 0) {
      const all: any[] = [];
      const met: object = {};
      let o: any = obj;
      while (o != null) {
        const keys: any[] = __Object_getOwnPropertyNames(o);
        let enumerable: any[] = keys;
        if (Porffor.type(o) != Porffor.TYPES.proxy) enumerable = __Object_keys(o);
        let next: i32 = 0;
        for (let i: i32 = 0; i < keys.length; i++) {
          const key: any = keys[i];
          const visit: boolean = next < enumerable.length && enumerable[next] === key;
          if (visit) next++;
          const hash: i32 = __Porffor_object_hash(key);
          if (__Porffor_object_find(met, key, hash) != 0) continue;
          __Porffor_object_add(met, key, hash, 0b1110);
          if (visit) Porffor.array.fastPush(all, key);
        }
        o = Porffor.object.getPrototypeWithHidden(o, Porffor.type(o));
      }
      return all;
    }
  }

  const none: boolean = __Porffor_object_hasInheritedEnumerable(obj) == 0;
  if (none) {
    const list: any = __Porffor_object_list(obj, 0);
    if (list !== undefined) return list;
  }
  const out: any[] = __Object_keys(obj);
  if (none) return out;

  const seen: object = {};
  for (const key of __Object_getOwnPropertyNames(obj)) __Porffor_object_add(seen, key, __Porffor_object_hash(key), 0b1110);
  let proto: any = Porffor.object.getPrototypeWithHidden(obj, Porffor.type(obj));
  while (proto != null) {
    const keys: any[] = __Object_getOwnPropertyNames(proto);
    const enumerable: any[] = __Object_keys(proto);
    // enumerable ones are in the same order
    let next: i32 = 0;
    for (let i: i32 = 0; i < keys.length; i++) {
      const key: any = keys[i];
      const visit: boolean = next < enumerable.length && enumerable[next] === key;
      if (visit) next++;
      const hash: i32 = __Porffor_object_hash(key);
      if (__Porffor_object_find(seen, key, hash) != 0) continue;
      __Porffor_object_add(seen, key, hash, 0b1110);
      if (visit) Porffor.array.fastPush(out, key);
    }
    proto = Porffor.object.getPrototypeWithHidden(proto, Porffor.type(proto));
  }
  return out;
};

export const __Object_getPrototypeOf = (obj: any): object | null => {
  if (obj == null) throw new TypeError('Cannot convert undefined or null to object');
  return Porffor.object.getPrototypeWithHidden(obj, Porffor.type(obj));
};

export const __Object_setPrototypeOf = <T>(obj: T, proto: any): T => {
  if (obj == null) throw new TypeError('Object.setPrototypeOf called on null or undefined');
  if (!Porffor.object.isObjectOrNull(proto)) throw new TypeError('Prototype should be an object or null');
  if (!Porffor.object.isObject(obj)) return obj;

  // proxies run their own trap
  if (Porffor.type(obj) != Porffor.TYPES.proxy) {
    if (proto === Porffor.object.getPrototypeWithHidden(obj, Porffor.type(obj))) return obj;
    if (Porffor.object.isInextensible(obj)) throw new TypeError(__Porffor_strcat(__Porffor_object_shown(obj), ' is not extensible'));
    if (obj === __Object_prototype) throw new TypeError('Immutable prototype object \'Object.prototype\' cannot have their prototype set');

    let p: any = proto;
    while (p != null) {
      if (p === obj) throw new TypeError('Cyclic __proto__ value');
      if (Porffor.type(p) == Porffor.TYPES.proxy) break;
      p = Porffor.object.getPrototypeWithHidden(p, Porffor.type(p));
    }
  }

  Porffor.object.setPrototype(obj, proto);
  return obj;
};

export const __Object_prototype___proto__$get = function (this: any): object | null {
  return __Object_getPrototypeOf(this);
};

export const __Object_prototype___proto__$set = function (this: any, proto: any): void {
  if (this == null) throw new TypeError('set Object.prototype.__proto__ called on null or undefined');
  if (Porffor.fastAnd(Porffor.object.isObject(this), Porffor.object.isObjectOrNull(proto))) __Object_setPrototypeOf(this, proto);
};

export const __Object_prototype_isPrototypeOf = function (this: any, obj: any): boolean {
  if (!Porffor.object.isObject(obj)) return false;
  if (this == null) throw new TypeError('Cannot convert undefined or null to object');
  // these get here only when they don't inherit from it
  if (Porffor.comptime.flag`blandTexts`) if (Porffor.type(obj) == Porffor.TYPES.__porffor_typed) return false;

  let proto: any = Porffor.object.getPrototypeWithHidden(obj, Porffor.type(obj));
  while (proto != null) {
    if (this == proto) return true;
    proto = Porffor.object.getPrototypeWithHidden(proto, Porffor.type(proto));
  }

  return false;
};


// the last tag found and the text made of it
let __Porffor_object_lastTag: any = 0;
let __Porffor_object_lastTagged: any = 0;

export const __Object_prototype_toString = function (this: any): string | bytestring {
  // 1. If the this value is undefined, return "[object Undefined]".
  if (this === undefined) return '[object Undefined]';

  // 2. If the this value is null, return "[object Null]".
  if (this === null) return '[object Null]';

  const t: i32 = Porffor.type(this);
  let builtin: any = '[object Object]';
  if (t == Porffor.TYPES.object) {
    // the prototypes of these are such values themselves
    if (Porffor.isPrototype(this, 'String')) builtin = '[object String]';
      else if (Porffor.isPrototype(this, 'Number')) builtin = '[object Number]';
      else if (Porffor.isPrototype(this, 'Boolean')) builtin = '[object Boolean]';
      else if (Porffor.isPrototype(this, 'Function')) builtin = '[object Function]';
      else if (__Array_isArray(this)) builtin = '[object Array]';
  } else if (__Array_isArray(this)) builtin = '[object Array]';
    else if (t == Porffor.TYPES.function) builtin = '[object Function]';
    else if (Porffor.fastAnd(t >= Porffor.TYPES.error, t <= Porffor.TYPES.suppressederror)) builtin = '[object Error]';
    else if (Porffor.fastOr(t == Porffor.TYPES.boolean, t == Porffor.TYPES.booleanobject)) builtin = '[object Boolean]';
    else if (Porffor.fastOr(t == Porffor.TYPES.number, t == Porffor.TYPES.numberobject)) builtin = '[object Number]';
    else if (Porffor.fastOr((t | 0b10000000) == Porffor.TYPES.bytestring, t == Porffor.TYPES.stringobject)) builtin = '[object String]';
    else if (t == Porffor.TYPES.date) builtin = '[object Date]';
    else if (t == Porffor.TYPES.regexp) builtin = '[object RegExp]';

  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (t == Porffor.TYPES.proxy) {
      let target: any = this;
      while (Porffor.type(target) == Porffor.TYPES.proxy) target = __Porffor_proxy_target(target);
      if (Porffor.type(target) == Porffor.TYPES.function) builtin = '[object Function]';
    }
  }

  const tag: any = this[Symbol.toStringTag];
  if (Porffor.fastOr(Porffor.type(tag) == Porffor.TYPES.bytestring, Porffor.type(tag) == Porffor.TYPES.string)) {
    if (Porffor.IR.ptr(tag) == Porffor.IR.ptr(__Porffor_object_lastTag)) if ((__Porffor_object_lastTagged as string).length == (tag as string).length + 9) return __Porffor_object_lastTagged;
    const tagged: any = '[object ' + tag + ']';
    __Porffor_object_lastTag = tag;
    __Porffor_object_lastTagged = tagged;
    return tagged;
  }
  if (Porffor.fastOr(tag !== undefined, t == Porffor.TYPES.object, t == Porffor.TYPES.array)) return builtin;
  if (t == Porffor.TYPES.function) {
    // what these inherit from is only there when the program could look at it
    if (!Porffor.comptime.flag`hasObject.__Porffor_AsyncFunction_prototype`) if (__Porffor_funcLut_coroKind(this) == 1) return '[object AsyncFunction]';
    return builtin;
  }

  // builtin prototypes are built lazily: use their own toStringTag
  let lazy: any = undefined;
  if (t == Porffor.TYPES.map) lazy = '[object Map]';
    else if (t == Porffor.TYPES.set) lazy = '[object Set]';
    else if (t == Porffor.TYPES.weakmap) lazy = '[object WeakMap]';
    else if (t == Porffor.TYPES.weakset) lazy = '[object WeakSet]';
    else if (t == Porffor.TYPES.weakref) lazy = '[object WeakRef]';
    else if (t == Porffor.TYPES.promise) lazy = '[object Promise]';
    else if (t == Porffor.TYPES.symbol) lazy = '[object Symbol]';
    else if (t == Porffor.TYPES.bigint) lazy = '[object BigInt]';
    else if (t == Porffor.TYPES.arraybuffer) lazy = '[object ArrayBuffer]';
    else if (t == Porffor.TYPES.sharedarraybuffer) lazy = '[object SharedArrayBuffer]';
    else if (t == Porffor.TYPES.dataview) lazy = '[object DataView]';
    else if (t == Porffor.TYPES.finalizationregistry) lazy = '[object FinalizationRegistry]';
    else if (t == Porffor.TYPES.disposablestack) lazy = '[object DisposableStack]';
    else if (t == Porffor.TYPES.asyncdisposablestack) lazy = '[object AsyncDisposableStack]';
  // unless it was given another one
  if (lazy !== undefined) if (Porffor.type(__Porffor_object_getPrototype(this)) == Porffor.TYPES.undefined) if (__Porffor_object_getHiddenPrototype(t) === __Object_prototype) return lazy;
  return builtin;
};

export const __Object_prototype_toLocaleString = function (this: any): any {
  if (this == null) throw new TypeError('Object.prototype.toLocaleString called on null or undefined');
  const fn: any = this.toString;
  if (typeof fn != 'function') throw new TypeError('toString is not a function');
  return Porffor.callThis(fn, this);
};

// 20.1.3.7 Object.prototype.valueOf ()
// https://tc39.es/ecma262/#sec-object.prototype.valueof
export const __Object_prototype_valueOf = function (this: any): this | symbol | bigint {
  // 1. Return ? ToObject(this value).
  return ecma262.ToObject(this);
};

// B.2.2.2/3 Object.prototype.__defineGetter__/__defineSetter__ (P, getter)
export const __Porffor_object_defineGetterSetter = (_this: any, P: any, fn: any, setter: boolean): void => {
  // 1. Let O be ? ToObject(this value).
  const O: any = ecma262.ToObject(_this);

  // 2. If IsCallable(getter) is false, throw a TypeError exception.
  if (typeof fn != 'function') {
    if (setter) throw new TypeError('Setter must be a function');
    throw new TypeError('Getter must be a function');
  }

  // 3. Let desc be PropertyDescriptor { [[Get]] (or [[Set]]): getter, [[Enumerable]]: true, [[Configurable]]: true }.
  const desc: object = {};
  if (setter) desc.set = fn;
    else desc.get = fn;
  desc.enumerable = true;
  desc.configurable = true;

  // 4. Let key be ? ToPropertyKey(P).
  // 5. Perform ? DefinePropertyOrThrow(O, key, desc).
  __Object_defineProperty(O, ecma262.ToPropertyKey(P), desc);
};

// B.2.2.2 Object.prototype.__defineGetter__ (P, getter)
// https://tc39.es/ecma262/#sec-object.prototype.__defineGetter__
export const __Object_prototype___defineGetter__ = function (this: any, P: any, getter: any): void {
  __Porffor_object_defineGetterSetter(this, P, getter, false);
};

// B.2.2.3 Object.prototype.__defineSetter__ (P, setter)
// https://tc39.es/ecma262/#sec-object.prototype.__defineSetter__
export const __Object_prototype___defineSetter__ = function (this: any, P: any, setter: any): void {
  __Porffor_object_defineGetterSetter(this, P, setter, true);
};

// B.2.2.4/5 Object.prototype.__lookupGetter__/__lookupSetter__ (P)
export const __Porffor_object_lookupAccessor = (_this: any, P: any, setter: boolean): any => {
  // 1. Let O be ? ToObject(this value).
  let O: any = ecma262.ToObject(_this);

  // 2. Let key be ? ToPropertyKey(P).
  const key: any = ecma262.ToPropertyKey(P);

  // 3. Repeat,
  while (true) {
    // a. Let desc be ? O.[[GetOwnProperty]](key).
    const desc: any = __Object_getOwnPropertyDescriptor(O, key);

    // b. If desc is not undefined, then
    if (desc !== undefined) {
      // i. If IsAccessorDescriptor(desc) is true, return desc.[[Get]] (or [[Set]]).
      // ii. Return undefined.
      // data descriptors have neither, unless Object.prototype does
      const fn: any = setter ? desc.set : desc.get;
      return typeof fn == 'function' ? fn : undefined;
    }

    // c. Set O to ? O.[[GetPrototypeOf]]().
    O = __Object_getPrototypeOf(O);

    // d. If O is null, return undefined.
    if (O == null) return undefined;
  }
};

// B.2.2.4 Object.prototype.__lookupGetter__ (P)
// https://tc39.es/ecma262/#sec-object.prototype.__lookupGetter__
export const __Object_prototype___lookupGetter__ = function (this: any, P: any): Function | undefined {
  return __Porffor_object_lookupAccessor(this, P, false);
};

// B.2.2.5 Object.prototype.__lookupSetter__ (P)
// https://tc39.es/ecma262/#sec-object.prototype.__lookupSetter__
export const __Object_prototype___lookupSetter__ = function (this: any, P: any): Function | undefined {
  return __Porffor_object_lookupAccessor(this, P, true);
};


export const __Porffor_object_spread = (dst: object, src: any): object => {
  if (src == null) return dst;
  if (Porffor.type(src) == Porffor.TYPES.object) if (__Porffor_object_clone(dst, src)) return dst;

  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(src) == Porffor.TYPES.proxy) {
      for (const key of __Porffor_proxy_ownKeys(src)) {
        if (__Porffor_proxy_enumerable(src, key)) Porffor.object.expr.init(dst, key, __Porffor_proxy_get(src, key, src));
      }
      return dst;
    }
  }

  if (Porffor.type(src) == Porffor.TYPES.array) {
    if (__Porffor_array_hasGetters(src)) {
      for (const key of __Porffor_object_ownKeys(src, 0b111)) if (__Porffor_object_stillListed(src, key)) Porffor.object.expr.init(dst, key, __Porffor_object_get(src, key));
      return dst;
    }
    const arrayLen: i32 = (src as any[]).length;
    for (let j: i32 = 0; j < arrayLen; j++) {
      if (!__Porffor_array_has(src as any[], j)) continue;
      Porffor.object.expr.init(dst, Porffor.callThis(__Number_prototype_toString, j), (src as any[])[j]);
    }
  }

  if (__Porffor_object_isStringType(Porffor.type(src)) || Porffor.fastAnd(Porffor.type(src) >= Porffor.TYPES.uint8clampedarray, Porffor.type(src) <= Porffor.TYPES.float64array)) {
    for (const key of __Porffor_object_ownKeys(src, 0b111)) Porffor.object.expr.init(dst, key, src[key]);
    return dst;
  }

  const of: any = src;
  src = __Porffor_object_underlying(src);
  if (Porffor.type(src) == Porffor.TYPES.object) {
    if (__Porffor_object_merge(dst, src)) return dst;
    if (__Porffor_object_cloneEntries(dst, src, true)) return dst;
    if (__Porffor_object_hasGetters(src)) {
      for (const key of __Porffor_object_ownKeys(src, 0b111)) if (__Porffor_object_stillListed(src, key)) Porffor.object.expr.init(dst, key, __Porffor_object_get(of, key));
      return dst;
    }
    const from: i32 = Porffor.IR.loadU16(dst, 6);
    const had: i32 = __Porffor_object_size(dst);
    const size: i32 = __Porffor_object_size(src);
    for (let n: i32 = 0; n < size; n++) {
      if ((__Porffor_object_slotFlags(src, n) & 0b0100) == 0) continue; // not enumerable

      const hash: i32 = __Porffor_object_slotHash(src, n);
      __Porffor_object_initKey(dst, __Porffor_object_slotKey(src, n), __Porffor_object_slotRead(src, n, src), hash, false);
    }
    __Porffor_object_mergeLearn(dst, src, from, had);
  }

  return dst;
};

export const __Porffor_object_rest = (dst: object, src: any, ...blocklist: any[]): object => {
  if (src == null) return dst;

  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(src) == Porffor.TYPES.proxy) {
      for (const key of __Porffor_proxy_ownKeys(src)) {
        if (Porffor.callThis(__Array_prototype_includes, blocklist, key)) continue;
        if (__Porffor_proxy_enumerable(src, key)) Porffor.object.expr.init(dst, key, __Porffor_proxy_get(src, key, src));
      }
      return dst;
    }
  }

  if (Porffor.type(src) == Porffor.TYPES.array) {
    if (__Porffor_array_hasGetters(src)) {
      for (const key of __Porffor_object_ownKeys(src, 0b111)) {
        if (Porffor.callThis(__Array_prototype_includes, blocklist, key)) continue;
        if (__Porffor_object_stillListed(src, key)) Porffor.object.expr.init(dst, key, __Porffor_object_get(src, key));
      }
      return dst;
    }
    const arrayLen: i32 = (src as any[]).length;
    for (let j: i32 = 0; j < arrayLen; j++) {
      if (!__Porffor_array_has(src as any[], j)) continue;
      const indexKey: any = Porffor.callThis(__Number_prototype_toString, j);
      if (Porffor.callThis(__Array_prototype_includes, blocklist, indexKey)) continue;
      Porffor.object.expr.init(dst, indexKey, (src as any[])[j]);
    }
  }

  if (__Porffor_object_isStringType(Porffor.type(src)) || Porffor.fastAnd(Porffor.type(src) >= Porffor.TYPES.uint8clampedarray, Porffor.type(src) <= Porffor.TYPES.float64array)) {
    for (const key of __Porffor_object_ownKeys(src, 0b111)) {
      if (!Porffor.callThis(__Array_prototype_includes, blocklist, key)) Porffor.object.expr.init(dst, key, src[key]);
    }
    return dst;
  }

  // todo: use ToPropertyKey on blocklist?
  const of: any = src;
  src = __Porffor_object_underlying(src);
  if (Porffor.type(src) == Porffor.TYPES.object) {
    if (__Porffor_object_hasGetters(src)) {
      for (const key of __Porffor_object_ownKeys(src, 0b111)) {
        if (Porffor.callThis(__Array_prototype_includes, blocklist, key)) continue;
        if (__Porffor_object_stillListed(src, key)) Porffor.object.expr.init(dst, key, __Porffor_object_get(of, key));
      }
      return dst;
    }
    const size: i32 = __Porffor_object_size(src);
    const blocklistLen: i32 = blocklist.length;

    for (let n: i32 = 0; n < size; n++) {
      if ((__Porffor_object_slotFlags(src, n) & 0b0100) == 0) continue; // not enumerable

      const key: any = __Porffor_object_slotKey(src, n);
      let blocked: boolean = false;
      for (let i: i32 = 0; i < blocklistLen; i++) {
        if (blocklist[i] === key) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      Porffor.object.expr.init(dst, key, __Porffor_object_slotRead(src, n, src));
    }
  }

  return dst;
};
