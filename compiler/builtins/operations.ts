export const __Porffor_get_at = (o: any, k: any): any => {
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(o) == Porffor.TYPES.proxy) return __Porffor_proxy_get(o, __Porffor_proxy_key(k), o);
  }
  if (Porffor.type(k) == Porffor.TYPES.number) {
    if (Porffor.type(o) == Porffor.TYPES.array) {
      const arr: any[] = o as any[];
      const n: number = k;
      const i: i32 = n;
      if (Porffor.fastAnd(i >= 0, i === n)) {
        const v: any = arr[i];
        if (v !== undefined) return v;
        return __Porffor_array_undefinedGet(o, i);
      }
      return __Porffor_object_get(o, k);
    }
    if ((Porffor.type(o) | 0b10000000) == Porffor.TYPES.bytestring) return __Porffor_string_get(o, k);
    if (Porffor.fastAnd(Porffor.type(o) >= Porffor.TYPES.uint8clampedarray, Porffor.type(o) <= Porffor.TYPES.float64array)) return __Porffor_typedArray_getIndex(o, k);
  }
  return __Porffor_object_get(o, k);
};

export const __Porffor_set_number = (o: any, k: any, v: any): boolean => {
  if (Porffor.type(k) != Porffor.TYPES.number) return false;
  if (Porffor.type(o) == Porffor.TYPES.array) {
    const n: number = k;
    const i: i32 = n;
    let fixed: i32 = 0;
    const at: i32 = Porffor.IR.ptr(o);
    Porffor.c`${fixed} = porf_arr_fixed((u32)${at});`;
    if (Porffor.fastAnd(i >= 0, i !== 2147483647, i === n, fixed == 0)) {
      const arr: any[] = o as any[];
      arr[i] = v;
      return true;
    }
    return false;
  }
  if (Porffor.fastAnd(Porffor.type(o) >= Porffor.TYPES.uint8clampedarray, Porffor.type(o) <= Porffor.TYPES.float64array)) {
    __Porffor_typedArray_setIndex(o, k, v);
    return true;
  }
  return false;
};
export const __Porffor_set_at = (o: any, k: any, v: any): void => {
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(o) == Porffor.TYPES.proxy) {
      __Porffor_proxy_put(o, __Porffor_proxy_key(k), v, o, false);
      return;
    }
  }
  if (!__Porffor_set_number(o, k, v)) __Porffor_object_set(o, k, v);
};
export const __Porffor_set_atStrict = (o: any, k: any, v: any): void => {
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(o) == Porffor.TYPES.proxy) {
      __Porffor_proxy_put(o, __Porffor_proxy_key(k), v, o, true);
      return;
    }
  }
  if (!__Porffor_set_number(o, k, v)) __Porffor_object_setStrict(o, k, v);
};

export const __Porffor_get_length = (o: any): any => {
  if (Porffor.hasLength(o)) {
    if (Porffor.comptime.flag`sizes.hidden`) {
      if (__Porffor_object_isTypedArray(Porffor.type(o))) if (__Porffor_typedArray_hides(o)) return Porffor.get(o, 'length');
    }
    const n: i32 = Porffor.IR.loadI32(o, 0);
    if (n < 0) return __Porffor_typedArray_length(o);
    if (Porffor.comptime.flag`hasFunc.__Porffor_arraybuffer_detach`) {
      if (__Porffor_object_isTypedArray(Porffor.type(o))) return __Porffor_typedArray_length(o);
    }
    return n;
  }
  return Porffor.get(o, 'length');
};
export const __Porffor_set_length = (o: any, v: any): void => {
  if (Porffor.type(o) == Porffor.TYPES.array) __Porffor_array_setLengthValue(o, v, false);
    else __Porffor_object_set(o, 'length', v);
};
export const __Porffor_set_lengthStrict = (o: any, v: any): void => {
  if (Porffor.type(o) == Porffor.TYPES.array) __Porffor_array_setLengthValue(o, v, true);
    else __Porffor_object_setStrict(o, 'length', v);
};

export const __Porffor_typeof = (v: any): bytestring => {
  switch (Porffor.type(v)) {
    case Porffor.TYPES.number: return 'number';
    case Porffor.TYPES.boolean: return 'boolean';
    case Porffor.TYPES.string: case Porffor.TYPES.bytestring: return 'string';
    case Porffor.TYPES.undefined: return 'undefined';
    case Porffor.TYPES.function: return 'function';
    case Porffor.TYPES.symbol: return 'symbol';
    case Porffor.TYPES.bigint: return 'bigint';
    case Porffor.TYPES.proxy: return __Porffor_proxy_typeof(v);
  }
  return typeof v == 'function' ? 'function' : 'object';
};

// op as in porf_big_op
export const __Porffor_arithmetic = (op: i32, a: any, b: any): any => {
  if (Porffor.fastAnd(Porffor.type(a) == Porffor.TYPES.bigint, Porffor.type(b) == Porffor.TYPES.bigint)) return __Porffor_bigint_arith(op, a, b);
  a = __ecma262_ToNumeric(a);
  b = __ecma262_ToNumeric(b);
  if (Porffor.fastOr(Porffor.type(a) == Porffor.TYPES.bigint, Porffor.type(b) == Porffor.TYPES.bigint)) return __Porffor_bigint_binop(op, a, b);
  const x: number = a;
  const y: number = b;
  switch (op) {
    case 1: return x - y;
    case 2: return x * y;
    case 3: return x / y;
    case 4: return x % y;
    case 5: return x ** y;
    case 6: return x & y;
    case 7: return x | y;
    case 8: return x ^ y;
    case 9: return x << y;
    case 10: return x >> y;
  }
  return x >>> y;
};
export const __Porffor_negate = (v: any): any => {
  v = __ecma262_ToNumeric(v);
  if (Porffor.type(v) == Porffor.TYPES.bigint) return __Porffor_bigint_arith(1, 0n, v);
  const x: number = v;
  return -x;
};
export const __Porffor_not = (v: any): any => {
  v = __ecma262_ToNumeric(v);
  if (Porffor.type(v) == Porffor.TYPES.bigint) return __Porffor_bigint_arith(8, v, -1n);
  const x: number = v;
  return ~x;
};
