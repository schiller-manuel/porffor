// compiler/bigint.js does the work

// what it can't do, kinds as in porf_big_fail
export const __Porffor_bigint_error = (kind: i32, n: f64): void => {
  if (kind == 0) throw new RangeError('Division by zero');
  if (kind == 1) throw new RangeError('Maximum BigInt size exceeded');
  if (kind == 2) throw new RangeError('Exponent must be positive');
  if (kind == 3) throw new RangeError('The number ' + ecma262.ToString(n) + ' cannot be converted to a BigInt because it is not an integer');
  throw new TypeError('BigInts have no unsigned right shift, use >> instead');
};

export const __Porffor_bigint_fromNumber = (n: number): bigint => {
  let out: any = undefined;
  Porffor.c`${out} = porf_big_box(porf_big_from_num(${n}));`;
  return out;
};
export const __Porffor_bigint_fromU64 = (x: i64): bigint => {
  let out: any = undefined;
  Porffor.c`${out} = porf_big_box(porf_big_u64((u64)${x}));`;
  return out;
};
export const __Porffor_bigint_fromS64 = (x: i64): bigint => {
  let out: any = undefined;
  Porffor.c`${out} = porf_big_box(porf_big_s64((u64)${x}));`;
  return out;
};
export const __Porffor_bigint_toI64 = (x: any): i64 => {
  let out: i64 = 0;
  Porffor.c`${out} = (i64)porf_big_low(porf_big_of(${x}));`;
  return out;
};
export const __Porffor_bigint_toNumber = (x: any): f64 => {
  let out: f64 = 0;
  Porffor.c`${out} = porf_big_num(porf_big_of(${x}));`;
  return out;
};

export const __Porffor_bigint_toString = (x: any, radix: any): bytestring => {
  let r: number = 10;
  if (radix !== undefined) {
    r = Math.trunc(ecma262.ToNumber(radix));
    if (!(r >= 2 && r <= 36)) throw new RangeError('toString() radix argument must be between 2 and 36');
  }
  let out: any = undefined;
  Porffor.c`${out} = porf_big_text(porf_big_of(${x}), (u32)${r});`;
  return out;
};

// 7.1.14 StringToBigInt (str)
export const __Porffor_bigint_fromStringOrUndefined = (str: any): any => {
  let out: any = undefined;
  Porffor.c`const u64 n = porf_big_parse(${str});
if (n != 1) ${out} = porf_big_box(n);`;
  return out;
};

// 7.1.13 ToBigInt (argument)
// https://tc39.es/ecma262/#sec-tobigint
export const __ecma262_ToBigInt = (argument: any): bigint => {
  // BigInt: already primitive, ToPrimitive would return it unchanged
  if (Porffor.type(argument) == Porffor.TYPES.bigint) return argument;

  // 1. Let prim be ? ToPrimitive(argument, number).
  const prim: any = ecma262.ToPrimitive.Number(argument);

  // 2. Return the value that prim corresponds to in Table 12.
  // Table 12: BigInt Conversions
  // Argument Type 	Result
  // BigInt 	Return prim.
  if (Porffor.type(prim) == Porffor.TYPES.bigint) return prim;

  // String
  //     1. Let n be StringToBigInt(prim).
  //     2. If n is undefined, throw a SyntaxError exception.
  //     3. Return n.
  if ((Porffor.type(prim) | 0b10000000) == Porffor.TYPES.bytestring) {
    const n: any = __Porffor_bigint_fromStringOrUndefined(prim);
    if (Porffor.type(n) == Porffor.TYPES.undefined) throw new SyntaxError('Cannot convert ' + prim + ' to a BigInt');
    return n;
  }

  // Boolean 	Return 1n if prim is true and 0n if prim is false.
  if (Porffor.type(prim) == Porffor.TYPES.boolean) return prim ? 1n : 0n;

  // Number 	Throw a TypeError exception.
  // Symbol 	Throw a TypeError exception.
  // Undefined 	Throw a TypeError exception.
  // Null 	Throw a TypeError exception.
  throw new TypeError('Cannot convert ' + ecma262.ToString(__Porffor_object_keyText(prim)) + ' to a BigInt');
};

// 21.2.1.1 BigInt (value)
// https://tc39.es/ecma262/#sec-bigint-constructor-number-value
export const BigInt = (value: any): bigint => {
  // 1. If NewTarget is not undefined, throw a TypeError exception.
  // 2. Let prim be ? ToPrimitive(value, number).
  const prim: any = ecma262.ToPrimitive.Number(value);

  // 3. If prim is a Number, return ? NumberToBigInt(prim).
  if (Porffor.type(prim) == Porffor.TYPES.number) return __Porffor_bigint_fromNumber(prim);

  // 4. Otherwise, return ? ToBigInt(prim).
  return __ecma262_ToBigInt(prim);
};

export const __BigInt_asIntN = (bits: any, bigint: any): bigint => {
  const size: number = ecma262.ToIndex(bits);
  let out: any = __ecma262_ToBigInt(bigint);
  Porffor.c`${out} = porf_big_box(porf_big_wrap(${size}, porf_big_of(${out}), 1));`;
  return out;
};

export const __BigInt_asUintN = (bits: any, bigint: any): bigint => {
  const size: number = ecma262.ToIndex(bits);
  let out: any = __ecma262_ToBigInt(bigint);
  Porffor.c`${out} = porf_big_box(porf_big_wrap(${size}, porf_big_of(${out}), 0));`;
  return out;
};

export const __BigInt_prototype_toString = function (this: any, radix: any): bytestring {
  if (Porffor.type(this) != Porffor.TYPES.bigint) throw new TypeError("BigInt.prototype.toString requires that 'this' be a BigInt");
  return __Porffor_bigint_toString(this, radix);
};

export const __BigInt_prototype_toLocaleString = function (this: any): bytestring {
  if (Porffor.type(this) != Porffor.TYPES.bigint) throw new TypeError("BigInt.prototype.toLocaleString requires that 'this' be a BigInt");
  return __Porffor_bigint_toString(this, 10);
};

export const __BigInt_prototype_valueOf = function (this: any): bigint {
  if (Porffor.type(this) != Porffor.TYPES.bigint) throw new TypeError("BigInt.prototype.valueOf requires that 'this' be a BigInt");
  return this;
};

// of two BigInts, op as in porf_big_op
export const __Porffor_bigint_arith = (op: i32, a: any, b: any): bigint => {
  let out: any = undefined;
  Porffor.c`${out} = porf_big_box(porf_big_op(${op}, porf_big_of(${a}), porf_big_of(${b})));`;
  return out;
};
// of a BigInt and another primitive value, which only + takes
export const __Porffor_bigint_binop = (op: i32, a: any, b: any): any => {
  if (Porffor.fastAnd(Porffor.type(a) == Porffor.TYPES.bigint, Porffor.type(b) == Porffor.TYPES.bigint)) return __Porffor_bigint_arith(op, a, b);
  if (op == 0) if (Porffor.fastOr((Porffor.type(a) | 0b10000000) == Porffor.TYPES.bytestring, (Porffor.type(b) | 0b10000000) == Porffor.TYPES.bytestring)) {
    const sa: any = ecma262.ToString(a);
    const sb: any = ecma262.ToString(b);
    return sa + sb;
  }
  throw new TypeError('Cannot mix BigInt and other types, use explicit conversions');
};
