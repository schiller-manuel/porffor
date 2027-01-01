// `eval` is invalid syntax so work around
export const _eval = (): never => {
  throw new SyntaxError('Dynamic code evaluation is not supported');
};

export { _eval as eval };

export const Function = function (_argc: i32): Function {
  if (_argc == 0) return function anonymous() {};
  throw new SyntaxError('Dynamic code evaluation is not supported');
};

// the constructors of functions that wait
export const __Porffor_AsyncFunction = function (_argc: i32): Function {
  if (_argc == 0) return async function anonymous() {};
  throw new SyntaxError('Dynamic code evaluation is not supported');
};
export const __Porffor_GeneratorFunction = function (_argc: i32): Function {
  if (_argc == 0) return function* anonymous() {};
  throw new SyntaxError('Dynamic code evaluation is not supported');
};
export const __Porffor_AsyncGeneratorFunction = function (_argc: i32): Function {
  if (_argc == 0) return async function* anonymous() {};
  throw new SyntaxError('Dynamic code evaluation is not supported');
};

export const __Porffor_function_setName = (fn: any, key: any, prefix: any): void => {
  let name: any = key;
  if (Porffor.type(key) == Porffor.TYPES.symbol) {
    const description: any = (key as Symbol).description;
    name = description === undefined ? '' : '[' + description + ']';
  }

  __Porffor_object_define(__Porffor_object_underlying(fn), 'name', prefix + name, 0b0010);
};

// only there when something can be one
export const __Porffor_function_isBound = (f: any): boolean =>
  Porffor.fastAnd((__Porffor_funcLut_flags(f) & 0b100) != 0, __Porffor_funcLut_coroKind(f) == 0);

export const __Function_prototype_toString = function (this: Function): bytestring {
  let name: bytestring = '';
  if (Porffor.type(this as any) == Porffor.TYPES.function) name = __Porffor_funcLut_name(this);
  if (Porffor.comptime.flag`hasFunc.__Porffor_function_isBound`) {
    if (Porffor.type(this as any) == Porffor.TYPES.function) if (__Porffor_function_isBound(this)) name = '';
  }
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(this as any) == Porffor.TYPES.proxy) if (!__Porffor_proxy_isCallable(this)) throw new TypeError("Function.prototype.toString expects 'this' to be a Function");
  }

  const out: bytestring = Porffor.malloc(name.length + 64);
  Porffor.IR.storeI32(out, 0, 0);

  Porffor.bytestring.appendStr(out, 'function ');
  Porffor.bytestring.appendStr(out, name);
  Porffor.bytestring.appendStr(out, '() { [native code] }');
  return out;
};

// %ThrowTypeError%, sloppy functions read null
export const __Function_prototype_caller$get = function (this: any): null {
  if (Porffor.type(this) == Porffor.TYPES.function && (__Porffor_funcLut_flags(this) & 0b1000) != 0) return null;
  throw new TypeError("'caller' and 'arguments' cannot be accessed on strict functions");
};
export const __Function_prototype_arguments$get = function (this: any): null { return Porffor.callThis(__Function_prototype_caller$get, this); };

// 7.3.20 CreateListFromArrayLike (obj)
// https://tc39.es/ecma262/#sec-createlistfromarraylike
export const __ecma262_CreateListFromArrayLike = (obj: any): any[] => {
  if (!Porffor.object.isObject(obj)) throw new TypeError('CreateListFromArrayLike called on non-object');
  const len: i32 = __Porffor_array_lengthOf(obj);
  const out: any[] = Porffor.array.new(len);
  for (let i: i32 = 0; i < len; i++) Porffor.array.fastPush(out, obj[i]);
  return out;
};

// the same for Porffor.call, which reads the list before anything else runs
export const __Porffor_function_argsOf = (obj: any): any => {
  if (Porffor.type(obj) == Porffor.TYPES.array) {
    const ptr: i32 = Porffor.IR.ptr(obj);
    let plain: i32 = 0;
    Porffor.c`${plain} = porf_arr_plain((u32)${ptr});`;
    if (plain != 0) return obj;
  }
  return __ecma262_CreateListFromArrayLike(obj);
};

export const __Function_prototype_apply = function (this: Function, thisArg: any, argsArray: any): any {
  return Porffor.call(this, argsArray == null ? [] : __Porffor_function_argsOf(argsArray), thisArg, null);
};

export const __Function_prototype_call = function (this: Function, thisArg: any, ...args: any[]): any {
  return Porffor.call(this, args, thisArg, null);
};

export const __Function_prototype_Symbol_hasInstance = function (this: any, V: any): boolean {
  return __Porffor_object_ordinaryHasInstance(this, V);
};

// what a function is bound from is where others have their environment: target, this and arguments
export const __Porffor_function_held = (held: i32, i: i32): any => {
  let out: any = undefined;
  Porffor.c`${out} = ((jsval*)(MEM + (u32)${held} + 8))[${i}];`;
  return out;
};

export const __Porffor_function_boundArgs = (held: i32, args: any[]): any[] => {
  const n: i32 = Porffor.IR.loadI32(held, 4);
  if (n == 2) return args;
  const m: i32 = args.length;
  const out: any[] = Porffor.array.new(n - 2 + m);
  for (let i: i32 = 2; i < n; i++) Porffor.array.fastPush(out, __Porffor_function_held(held, i));
  for (let i: i32 = 0; i < m; i++) Porffor.array.fastPush(out, args[i]);
  return out;
};

// whether a constructor makes its object itself and asks new.target for the prototype: those of the library
// and bound ones do, as does what a proxy stands for. the others are given the object they fill
export const __Porffor_function_makes = (f: any): i32 => {
  if (Porffor.type(f) != Porffor.TYPES.function) return 1;
  return __Porffor_funcLut_makes(f);
};

// what new gives f, undefined when f makes its own. porf_new only asks for functions it keeps nothing of
export const __Porffor_function_madeFor = (f: any): any => {
  if (!ecma262.IsConstructor(f)) throw new TypeError('value is not a constructor');
  if (__Porffor_function_makes(f)) return undefined;

  const proto: any = f.prototype;
  if (Porffor.type(proto) == Porffor.TYPES.object) if (Porffor.IR.ptr(proto) != 0) {
    const root: i32 = __Porffor_object_shapeTransition(2, proto, Porffor.IR.ptr(proto), 0);
    if (root != 0) {
      const own: any = __Porffor_object_underlying(f);
      if (Porffor.IR.loadU16(own, 6) != 0) {
        const at: i32 = __Porffor_object_find(own, 'prototype', __Porffor_object_hash('prototype')) - 1;
        Porffor.c`porf_maker_keep(porf_jv_ptr(${f}), porf_jv_ptr(${own}), (u32)${at}, (u32)${root});`;
      }
      return __Porffor_object_newRooted(proto, root, 4);
    }
  }

  const obj: object = __Porffor_object_new(4);
  if (Porffor.object.isObject(proto)) __Porffor_object_setPrototype(obj, proto);
  return obj;
};

// functions are bound to one of these, only constructors to the second. calls with few arguments don't get here
export const __Porffor_function_boundCall = (_env: i32, ...args: any[]): any =>
  Porffor.call(__Porffor_function_held(_env, 0), __Porffor_function_boundArgs(_env, args), __Porffor_function_held(_env, 1), undefined);

export const __Porffor_function_boundConstruct = function (_env: i32, ...args: any[]): any {
  const target: any = __Porffor_function_held(_env, 0);
  const all: any[] = __Porffor_function_boundArgs(_env, args);
  if (new.target === undefined) return Porffor.call(target, all, __Porffor_function_held(_env, 1), undefined);
  // new.target passes through, the function itself maps to the target
  if (Porffor.type(new.target) == Porffor.TYPES.function) if (Porffor.IR.loadI32(new.target, 4) == _env) return Porffor.call(target, all, null, target);
  return Porffor.call(target, all, null, new.target);
};

// what a function was bound from, undefined for others and for those the compiler wrote out
export const __Porffor_function_targetOf = (f: any): any => {
  const code: i32 = Porffor.IR.loadI32(f, 0);
  if (Porffor.fastAnd(code != Porffor.IR.loadI32(__Porffor_function_boundCall, 0), code != Porffor.IR.loadI32(__Porffor_function_boundConstruct, 0))) return undefined;
  return __Porffor_function_held(Porffor.IR.loadI32(f, 4), 0);
};

// whose name and length it has, when these were not looked up as it was bound
export const __Porffor_function_boundNames = (f: any, underlying: any): void => {
  let name: any = '';
  let taken: i32 = 0;
  let from: any = f;
  while (Porffor.type(from) == Porffor.TYPES.function) {
    const target: any = __Porffor_function_targetOf(from);
    if (target === undefined) break;
    name += 'bound ';
    taken += Porffor.IR.loadI32(Porffor.IR.loadI32(from, 4), 4) - 2;
    from = target;
  }
  // bind itself looks those of a proxy or Function.prototype up
  const own: boolean = Porffor.type(from) == Porffor.TYPES.function;
  __Porffor_object_fastAdd(underlying, 'length', own ? Math.max(__Porffor_funcLut_length(from) - taken, 0) : 0, 0b0010);
  __Porffor_object_fastAdd(underlying, 'name', own ? name + __Porffor_funcLut_name(from) : name, 0b0010);
};

// those the compiler wrote out are constructed with null to learn whether obj is an instance of what they were bound from
export const __Porffor_function_asks = (f: any, obj: any, by: any): boolean => !!Porffor.call(f, [ obj ], undefined, by);

export const __Function_prototype_bind = function (this: Function, thisArg: any, ...args: any[]): Function {
  const target: any = this;
  const code: any = ecma262.IsConstructor(target) ? __Porffor_function_boundConstruct : __Porffor_function_boundCall;
  const kind: i32 = Porffor.TYPES.__porffor_closureenv;
  let bound: any = undefined;
  // nothing may allocate while it is filled
  Porffor.c`{
    const u32 list = porf_jv_ptr(${args}), n = (u32)PORF_ARR_LEN(list);
    const u32 held = porf_alloc(24u + n * 8u, ${kind});
    *(u32*)(MEM + held) = 0;
    *(u32*)(MEM + held + 4) = n + 2u;
    jsval* const to = (jsval*)(MEM + held + 8);
    to[0] = ${target};
    to[1] = ${thisArg};
    for (u32 i = 0; i < n; i++) to[i + 2u] = porf_arr_get(list, i);
    ${bound} = porf_box((f64)porf_fn_new(*(u32*)(MEM + porf_jv_ptr(${code})), held), porf_jv_type(${code}));
  }`;
  // has the name and length its target has now. nobody can change them without giving it an object
  if (Porffor.type(target) == Porffor.TYPES.function) if (__Porffor_object_underlyingPtr(target) == 0) return bound;

  const underlying: any = __Porffor_object_underlying(bound);
  let name: any = target.name;
  let length: number = 0;
  const lengthDesc: any = Object.getOwnPropertyDescriptor(target, 'length');
  if (lengthDesc !== undefined && Porffor.type(lengthDesc.value) == Porffor.TYPES.number) length = Math.max(ecma262.ToIntegerOrInfinity(lengthDesc.value) - args.length, 0);
  if ((Porffor.type(name) | 0b10000000) != Porffor.TYPES.bytestring) name = '';
  __Porffor_object_slotWrite(underlying, 0, length);
  __Porffor_object_slotWrite(underlying, 1, 'bound ' + name);
  return bound;
};
