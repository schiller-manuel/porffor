// proxies are [ target, handler ] arrays retagged as proxy, revoked = null handler
export const __Porffor_proxy_target = (proxy: any): any => Porffor.IR.loadJv(Porffor.IR.loadI32(proxy, 4), 0);

// what traps get: one with a layout is the third of four, see __Porffor_proxy_over
export const __Porffor_proxy_given = (proxy: any): any => Porffor.IR.loadJv(Porffor.IR.loadI32(proxy, 4) + (Porffor.IR.loadI32(proxy, 0) == 4 ? 16 : 0), 0);

// the target as far as it limits what a trap can say, asked for once that ran.
// One with a layout only does when it takes no more names, what stands in for it has them from then on
export const __Porffor_proxy_own = (proxy: any): any => {
  const own: any = __Porffor_proxy_target(proxy);
  if (Porffor.comptime.flag`hasFunc.__Porffor_proxy_over`) {
    if (Porffor.IR.loadI32(proxy, 0) != 4) return own;
    const given: any = __Porffor_proxy_given(proxy);
    let shut: i32 = 0;
    Porffor.c`${shut} = (*(const u32*)(MEM + porf_jv_ptr(${given})) & PORF_SHUT) != 0u;`;
    if (shut != 0) if (__Object_isExtensible(own)) {
      Porffor.c`porf_typed_keys(porf_pack(${given}), porf_pack(${own}));`;
      __Reflect_preventExtensions(own);
    }
  }
  return own;
};

export const __Porffor_proxy_shown = (proxy: any): any => {
  let shown: any = __Porffor_proxy_given(proxy);
  if (Porffor.type(shown) != Porffor.TYPES.__porffor_typed) return shown;
  Porffor.c`${shown} = porf_typed_shown ? porf_unpack(porf_typed_shown(porf_pack(${shown}))) : JV_UNDEFINED;`;
  return shown;
};

export const __Porffor_proxy_handler = (proxy: any): any => {
  const handler: any = Porffor.IR.loadJv(Porffor.IR.loadI32(proxy, 4), 8);
  if (handler == null) throw new TypeError('Cannot perform operation on a revoked proxy');
  return handler;
};

// trap n of a handler, undefined without one. see porf_trap
export const __Porffor_proxy_trap = (handler: any, n: i32): any => {
  if (Porffor.type(handler) == Porffor.TYPES.object) {
    const epoch: i32 = __Porffor_object_icEpoch();
    Porffor.c`{
      jsval trap;
      if (porf_trap_known(porf_jv_ptr(${handler}), (u32)${n}, (u32)${epoch}, &trap)) return trap;
    }`;
  }
  return __Porffor_proxy_trapAsked(handler, n);
};

export const __Porffor_proxy_trapAsked = (handler: any, n: i32): any => {
  const name: any = [
    'get', 'set', 'has', 'getOwnPropertyDescriptor', 'defineProperty', 'deleteProperty', 'ownKeys', 'getPrototypeOf', 'setPrototypeOf',
    'isExtensible', 'preventExtensions', 'apply', 'construct'
  ][n];
  if (Porffor.type(handler) == Porffor.TYPES.object) if (Porffor.IR.loadU16(handler, 6) != 0) __Porffor_proxy_trapLearn(handler, name, n);
  const trap: any = __Porffor_object_get(handler, name);
  if (Porffor.type(trap) == Porffor.TYPES.function) return trap;
  if (trap == null) return undefined;
  if (typeof trap != 'function') throw new TypeError('Proxy trap is not a function');
  return trap;
};

// keeps where handlers of this shape have a trap, when it is data of objects with a shape
export const __Porffor_proxy_trapLearn = (handler: any, name: any, n: i32): void => {
  const hash: i32 = __Porffor_object_hash(name);
  let at: i32 = __Porffor_object_find(handler, name, hash);
  let holder: any = handler;
  let from: i32 = 1;
  if (at == 0) {
    if (!__Porffor_object_icFlagChain(handler)) return;
    let last: any = handler;
    while (at == 0) {
      holder = __Porffor_object_getPrototype(last);
      if (Porffor.type(holder) == Porffor.TYPES.undefined) holder = __Object_prototype;
      from = Porffor.IR.ptr(holder);
      if (Porffor.fastOr(from == 0, from == Porffor.IR.ptr(last))) break;
      at = __Porffor_object_find(holder, name, hash);
      last = holder;
    }
  }
  if (at == 0) from = 0;
    else if (Porffor.fastOr(at > 227, Porffor.IR.loadU16(holder, 6) == 0, (__Porffor_object_slotFlags(holder, at - 1) & 0b0001) != 0)) return;

  const epoch: i32 = __Porffor_object_icEpoch();
  Porffor.c`porf_trap_learn(porf_jv_ptr(${handler}), (u32)${n}, (u32)${epoch}, (u32)${from}, (u32)${at} - 1u);`;
};

export const __Porffor_proxy_key = (key: any): any => {
  if ((Porffor.type(key) | 0b10000000) == Porffor.TYPES.bytestring) return key;
  if (Porffor.type(key) != Porffor.TYPES.number) return ecma262.ToPropertyKey(key);
  let text: any = undefined;
  Porffor.c`${text} = porf_num_to_str(porf_jv_val(${key}));`;
  return text;
};

// false when no property target can have at key limits what a trap says: those are configurable, or writable for sure
export const __Porffor_proxy_limits = (target: any, key: any): boolean => {
  if (Porffor.type(target) == Porffor.TYPES.array) {
    if (Porffor.IR.loadI32(target, 12) == 0) return false;
    if (__Porffor_array_fixed(target as any[]) != 0) return true;
    if (__Porffor_array_propertyKeyIndex(key) != -1) if (__Porffor_array_has(target as any[], __Porffor_array_propertyKeyIndex(key))) return false;
    target = __Porffor_object_underlyingIfAny(target);
  }
  if (Porffor.type(target) != Porffor.TYPES.object) return true;
  const shape: i32 = Porffor.IR.loadU16(target, 6);
  if (shape != 0) if ((__Porffor_object_shapeKind(shape) & 2) == 0) return false;
  const slot: i32 = __Porffor_object_find(target, key, __Porffor_object_hash(key));
  if (slot == 0) return false;
  const flags: i32 = __Porffor_object_slotFlags(target, slot - 1);
  return Porffor.fastAnd((flags & 0b0010) == 0, (flags & 0b1001) != 0b1000);
};

export const Proxy = function (target: any, handler: any): Proxy {
  if (!new.target) throw new TypeError("Constructor Proxy requires 'new'");
  if (!__Porffor_object_isObject(target)) throw new TypeError('Cannot create proxy with a non-object as target');
  if (!__Porffor_object_isObject(handler)) throw new TypeError('Cannot create proxy with a non-object as handler');

  return Porffor.as([ target, handler ], Porffor.TYPES.proxy);
};

// a target with a layout stays as it is when no trap is missing that could show what it has.
// What the language itself asks of targets, an empty object or array answers in its place
export const __Porffor_proxy_over = (target: any, handler: any, list: i32): any => {
  if (!__Porffor_object_isObject(handler)) throw new TypeError('Cannot create proxy with a non-object as handler');
  let own: any = undefined;
  if (list != 0) own = []; else own = {};
  return Porffor.as([ own, handler, target, undefined ], Porffor.TYPES.proxy);
};

export const __Proxy_revocable = (target: any, handler: any): object => {
  const proxy: any = new Proxy(target, handler);
  return {
    proxy,
    // without a name
    revoke: (0, (): void => { __Porffor_proxy_revoke(proxy); })
  };
};
export const __Porffor_proxy_revoke = (proxy: any): void => {
  const record: any[] = Porffor.as(proxy, Porffor.TYPES.array);
  record[1] = null;
};

export const __Porffor_proxy_sameValue = (a: any, b: any): boolean => __Object_is(a, b);
export const __Porffor_proxy_isDataDesc = (desc: any): boolean => Porffor.fastOr('value' in desc, 'writable' in desc);

// third element: getters of their exports
export const __Porffor_proxy_exports = (proxy: any, key: any): any => {
  if (Porffor.fastOr(Porffor.IR.loadI32(proxy, 0) != 3, Porffor.type(key) == Porffor.TYPES.symbol)) return undefined;
  const record: any[] = Porffor.as(proxy, Porffor.TYPES.array);
  return record[2];
};

export const __Porffor_proxy_checkGet = (target: any, key: any, result: any): void => {
  if (!__Porffor_proxy_limits(target, key)) return;
  const desc: any = __Object_getOwnPropertyDescriptor(target, key);
  if (desc === undefined || desc.configurable !== false) return;
  if (__Porffor_proxy_isDataDesc(desc)) {
    if (desc.writable === false && !__Porffor_proxy_sameValue(result, desc.value)) throw new TypeError('Proxy get trap result differs from a non-writable, non-configurable target property');
  } else if (desc.get === undefined && result !== undefined) throw new TypeError('Proxy get trap returned a value for a non-configurable accessor without a getter');
};

export const __Porffor_proxy_get = (proxy: any, key: any, receiver: any): any => {
  let handler: any = undefined;
  let target: any = undefined;
  let trap: any = undefined;
  const epoch: i32 = __Porffor_object_icEpoch();
  Porffor.c`porf_trap_of(porf_jv_ptr(${proxy}), 0, (u32)${epoch}, &${trap}, &${handler}, &${target});`;
  if (Porffor.type(trap) != Porffor.TYPES.function) return __Porffor_proxy_getRest(proxy, key, receiver);

  const result: any = Porffor.callThis(trap, handler, target, key, receiver);
  let free: i32 = 0;
  Porffor.c`${free} = porf_trap_free(porf_jv_ptr(${proxy}));`;
  if (free == 0) __Porffor_proxy_checkGet(__Porffor_proxy_target(proxy), key, result);
  return result;
};

export const __Porffor_proxy_getRest = (proxy: any, key: any, receiver: any): any => {
  const exports: any = __Porffor_proxy_exports(proxy, key);
  if (exports !== undefined) return __Porffor_object_get(exports, key);

  const handler: any = __Porffor_proxy_handler(proxy);
  const target: any = __Porffor_proxy_target(proxy);
  const trap: any = __Porffor_proxy_trap(handler, 0 /* get */);
  if (trap === undefined) {
    return __Porffor_object_getWithReceiver(target, key, receiver);
  }

  const result: any = Porffor.callThis(trap, handler, __Porffor_proxy_given(proxy), key, receiver);
  __Porffor_proxy_checkGet(target, key, result);
  return result;
};

export const __Porffor_proxy_checkSet = (target: any, key: any, value: any): void => {
  if (!__Porffor_proxy_limits(target, key)) return;
  const desc: any = __Object_getOwnPropertyDescriptor(target, key);
  if (desc === undefined || desc.configurable !== false) return;
  if (__Porffor_proxy_isDataDesc(desc)) {
    if (desc.writable === false && !__Porffor_proxy_sameValue(value, desc.value)) throw new TypeError('Proxy set trap succeeded for a non-writable, non-configurable target property');
  } else if (desc.set === undefined) throw new TypeError('Proxy set trap succeeded for a non-configurable accessor without a setter');
};

export const __Porffor_proxy_set = (proxy: any, key: any, value: any, receiver: any): boolean => {
  let handler: any = undefined;
  let target: any = undefined;
  let trap: any = undefined;
  const epoch: i32 = __Porffor_object_icEpoch();
  Porffor.c`porf_trap_of(porf_jv_ptr(${proxy}), 1, (u32)${epoch}, &${trap}, &${handler}, &${target});`;
  if (Porffor.type(trap) != Porffor.TYPES.function) return __Porffor_proxy_setRest(proxy, key, value, receiver);

  if (!Porffor.callThis(trap, handler, target, key, value, receiver)) return false;
  let free: i32 = 0;
  Porffor.c`${free} = porf_trap_free(porf_jv_ptr(${proxy}));`;
  if (free == 0) __Porffor_proxy_checkSet(__Porffor_proxy_target(proxy), key, value);
  return true;
};

export const __Porffor_proxy_setRest = (proxy: any, key: any, value: any, receiver: any): boolean => {
  const handler: any = __Porffor_proxy_handler(proxy);
  const target: any = __Porffor_proxy_target(proxy);
  const trap: any = __Porffor_proxy_trap(handler, 1 /* set */);
  if (trap === undefined) {
    return __Porffor_object_setWithReceiver(target, key, value, receiver);
  }

  const ok: boolean = !!Porffor.callThis(trap, handler, __Porffor_proxy_given(proxy), key, value, receiver);
  if (!ok) return false;
  __Porffor_proxy_checkSet(target, key, value);
  return true;
};

export const __Porffor_proxy_put = (proxy: any, key: any, value: any, receiver: any, strict: boolean): void => {
  const ok: boolean = __Porffor_proxy_set(proxy, key, value, receiver);
  if (Porffor.fastAnd(!ok, strict)) throw new TypeError('Cannot assign to read only property of proxy');
};

// OrdinarySet's last steps with a proxy as the receiver
export const __Porffor_proxy_setOwn = (proxy: any, key: any, hash: i32, value: any): boolean => {
  const handler: any = __Porffor_proxy_handler(proxy);
  const target: any = __Porffor_proxy_target(proxy);
  const describe: any = __Porffor_proxy_trap(handler, 3 /* getOwnPropertyDescriptor */);
  let state: i32 = 0;
  if (describe === undefined) state = __Porffor_object_ownState(target, key, hash);
    else {
      const desc: any = __Porffor_proxy_describe(describe, handler, proxy, key);
      if (desc !== undefined) state = desc.writable === true ? 1 : 2;
    }
  if (state == 2) return false;

  // the first trap can have revoked it
  __Porffor_proxy_handler(proxy);
  const define: any = __Porffor_proxy_trap(handler, 4 /* defineProperty */);
  if (define === undefined) return __Porffor_object_defineValue(target, key, hash, value, state);
  if (state == 1) return __Porffor_proxy_define(define, handler, proxy, key, { value });
  return __Porffor_proxy_define(define, handler, proxy, key, { value, writable: true, enumerable: true, configurable: true });
};

export const __Porffor_proxy_has = (proxy: any, key: any): boolean => {
  let handler: any = undefined;
  let target: any = undefined;
  let trap: any = undefined;
  const epoch: i32 = __Porffor_object_icEpoch();
  Porffor.c`porf_trap_of(porf_jv_ptr(${proxy}), 2, (u32)${epoch}, &${trap}, &${handler}, &${target});`;
  if (Porffor.type(trap) != Porffor.TYPES.function) return __Porffor_proxy_hasRest(proxy, key);

  if (Porffor.callThis(trap, handler, target, key)) return true;
  __Porffor_proxy_checkHas(__Porffor_proxy_own(proxy), key);
  return false;
};

export const __Porffor_proxy_hasRest = (proxy: any, key: any): boolean => {
  const handler: any = __Porffor_proxy_handler(proxy);
  const target: any = __Porffor_proxy_target(proxy);
  const trap: any = __Porffor_proxy_trap(handler, 2 /* has */);
  if (trap === undefined) return key in target;

  const ok: boolean = !!Porffor.callThis(trap, handler, __Porffor_proxy_given(proxy), key);
  if (!ok) __Porffor_proxy_checkHas(__Porffor_proxy_own(proxy), key);
  return ok;
};

export const __Porffor_proxy_checkHas = (target: any, key: any): void => {
  const flags: i32 = __Porffor_object_ownFlags(target, key, __Porffor_object_hash(key));
  if (flags == -1) return;
  if ((flags & 0b0010) == 0) throw new TypeError('Proxy has trap hid a non-configurable target property');
  if (!__Object_isExtensible(target)) throw new TypeError('Proxy has trap hid a property of a non-extensible target');
};

export const __Porffor_proxy_delete = (proxy: any, key: any): boolean => {
  const handler: any = __Porffor_proxy_handler(proxy);
  const target: any = __Porffor_proxy_target(proxy);
  const trap: any = __Porffor_proxy_trap(handler, 5 /* deleteProperty */);
  if (trap === undefined) return __Porffor_object_delete(target, key);

  const ok: boolean = !!Porffor.callThis(trap, handler, __Porffor_proxy_given(proxy), key);
  if (!ok) return false;
  const own: any = __Porffor_proxy_own(proxy);
  const flags: i32 = __Porffor_object_ownFlags(own, key, __Porffor_object_hash(key));
  if (flags != -1) {
    if ((flags & 0b0010) == 0) throw new TypeError('Proxy deleteProperty trap removed a non-configurable target property');
    if (!__Object_isExtensible(own)) throw new TypeError('Proxy deleteProperty trap removed a property of a non-extensible target');
  }
  return true;
};

export const __Porffor_proxy_getOwnPropertyDescriptor = (proxy: any, key: any): any => {
  const handler: any = __Porffor_proxy_handler(proxy);
  const target: any = __Porffor_proxy_target(proxy);
  const trap: any = __Porffor_proxy_trap(handler, 3 /* getOwnPropertyDescriptor */);
  if (trap === undefined) return __Object_getOwnPropertyDescriptor(target, key);
  return __Porffor_proxy_describe(trap, handler, proxy, key);
};

export const __Porffor_proxy_describe = (trap: any, handler: any, proxy: any, key: any): any => {
  const result: any = Porffor.callThis(trap, handler, __Porffor_proxy_given(proxy), key);
  const target: any = __Porffor_proxy_own(proxy);
  if (result !== undefined && !__Porffor_object_isObject(result)) throw new TypeError('Proxy getOwnPropertyDescriptor trap returned neither object nor undefined');

  // what the target says itself, in full only when it can't change
  let fixed: any = undefined;
  let flags: i32 = -1;
  if (Porffor.type(target) == Porffor.TYPES.proxy) {
    fixed = __Object_getOwnPropertyDescriptor(target, key);
    flags = __Porffor_object_descFlags(fixed);
  } else {
    flags = __Porffor_object_ownFlags(target, key, __Porffor_object_hash(key));
    if (flags != -1) if ((flags & 0b0010) == 0) fixed = __Object_getOwnPropertyDescriptor(target, key);
  }

  if (result === undefined) {
    if (flags == -1) return undefined;
    if ((flags & 0b0010) == 0) throw new TypeError('Proxy getOwnPropertyDescriptor trap hid a non-configurable target property');
    if (!__Object_isExtensible(target)) throw new TypeError('Proxy getOwnPropertyDescriptor trap hid a property of a non-extensible target');
    return undefined;
  }

  // ToPropertyDescriptor + CompletePropertyDescriptor
  const extensible: boolean = __Object_isExtensible(target);
  const enumerable: boolean = 'enumerable' in result ? !!result.enumerable : false;
  const configurable: boolean = 'configurable' in result ? !!result.configurable : false;
  const hasValue: boolean = 'value' in result;
  const value: any = hasValue ? result.value : undefined;
  const hasWritable: boolean = 'writable' in result;
  const writable: boolean = hasWritable ? !!result.writable : false;
  const hasGet: boolean = 'get' in result;
  const get: any = hasGet ? result.get : undefined;
  if (get !== undefined) if (typeof get != 'function') throw new TypeError('Getter must be a function');
  const hasSet: boolean = 'set' in result;
  const set: any = hasSet ? result.set : undefined;
  if (set !== undefined) if (typeof set != 'function') throw new TypeError('Setter must be a function');
  const accessor: boolean = Porffor.fastOr(hasGet, hasSet);
  if (Porffor.fastAnd(accessor, Porffor.fastOr(hasValue, hasWritable))) throw new TypeError('Invalid property descriptor. Cannot both specify accessors and a value or writable attribute');

  if (flags == -1) {
    if (!extensible) throw new TypeError('Proxy getOwnPropertyDescriptor trap reported a new property on a non-extensible target');
    if (!configurable) throw new TypeError('Proxy getOwnPropertyDescriptor trap reported a non-configurable property that does not exist on the target');
  } else if ((flags & 0b0010) == 0) {
    let same: boolean = Porffor.fastAnd(!configurable, enumerable == ((flags & 0b0100) != 0), accessor == ((flags & 1) != 0));
    if (same) {
      if (accessor) same = fixed.get === get && fixed.set === set;
        else if ((flags & 0b1000) == 0) same = !writable && __Porffor_proxy_sameValue(value, fixed.value);
    }
    if (!same) throw new TypeError('Proxy getOwnPropertyDescriptor trap reported something else than a non-configurable target property');
    if (Porffor.fastAnd(!accessor, !writable, (flags & 0b1000) != 0)) throw new TypeError('Proxy getOwnPropertyDescriptor trap reported a writable target property as non-writable');
  } else if (!configurable) throw new TypeError('Proxy getOwnPropertyDescriptor trap reported a configurable target property as non-configurable');

  if (accessor) return { get, set, enumerable, configurable };
  return { value, writable, enumerable, configurable };
};

// see __Porffor_object_ownFlags
export const __Porffor_proxy_ownFlags = (proxy: any, key: any): i32 => {
  const handler: any = __Porffor_proxy_handler(proxy);
  const target: any = __Porffor_proxy_target(proxy);
  const trap: any = __Porffor_proxy_trap(handler, 3 /* getOwnPropertyDescriptor */);
  if (trap === undefined) return __Porffor_object_ownFlags(target, key, __Porffor_object_hash(key));
  return __Porffor_object_descFlags(__Porffor_proxy_describe(trap, handler, proxy, key));
};

export const __Porffor_proxy_defineProperty = (proxy: any, key: any, desc: any): boolean => {
  const handler: any = __Porffor_proxy_handler(proxy);
  const target: any = __Porffor_proxy_target(proxy);
  const trap: any = __Porffor_proxy_trap(handler, 4 /* defineProperty */);
  if (trap === undefined) return __Reflect_defineProperty(target, key, desc);
  return __Porffor_proxy_define(trap, handler, proxy, key, desc);
};

export const __Porffor_proxy_define = (trap: any, handler: any, proxy: any, key: any, desc: any): boolean => {
  const ok: boolean = !!Porffor.callThis(trap, handler, __Porffor_proxy_given(proxy), key, desc);
  if (!ok) return false;
  const target: any = __Porffor_proxy_own(proxy);
  const targetDesc: any = __Object_getOwnPropertyDescriptor(target, key);
  const extensible: boolean = __Object_isExtensible(target);
  const settingConfigFalse: boolean = Porffor.fastAnd('configurable' in desc, !desc.configurable);
  if (targetDesc === undefined) {
    if (!extensible) throw new TypeError('Proxy defineProperty trap added a property to a non-extensible target');
    if (settingConfigFalse) throw new TypeError('Proxy defineProperty trap defined a non-configurable property that does not exist on the target');
  } else {
    if (Porffor.fastAnd(settingConfigFalse, targetDesc.configurable === true)) throw new TypeError('Proxy defineProperty trap defined a configurable target property as non-configurable');
    if (Porffor.fastAnd(__Porffor_proxy_isDataDesc(targetDesc), targetDesc.configurable === false, targetDesc.writable === true, 'writable' in desc, !desc.writable)) throw new TypeError('Proxy defineProperty trap made a non-configurable writable target property non-writable');
  }
  return true;
};

export const __Porffor_proxy_ownKeys = (proxy: any): any[] => {
  const handler: any = __Porffor_proxy_handler(proxy);
  const target: any = __Porffor_proxy_target(proxy);
  const trap: any = __Porffor_proxy_trap(handler, 6 /* ownKeys */);
  if (trap === undefined) return __Reflect_ownKeys(target);

  const result: any = Porffor.callThis(trap, handler, __Porffor_proxy_given(proxy));
  if (!__Porffor_object_isObject(result)) throw new TypeError('Proxy ownKeys trap result is not an object');
  const len: number = __Porffor_array_lengthOf(result);
  const keys: any[] = Porffor.array.new(4);
  let seen: any = undefined;
  for (let i: number = 0; i < len; i++) {
    const key: any = result[i];
    const t: i32 = Porffor.type(key);
    if (Porffor.fastAnd(t != Porffor.TYPES.string, t != Porffor.TYPES.bytestring, t != Porffor.TYPES.symbol)) throw new TypeError('Proxy ownKeys trap result must contain only strings and symbols');
    if (i == 8) {
      seen = new Set();
      for (let j: i32 = 0; j < 8; j++) seen.add(keys[j]);
    }
    if (__Porffor_proxy_listed(keys, seen, key)) throw new TypeError('Proxy ownKeys trap result contains duplicate entries');
    if (i >= 8) seen.add(key);
    Porffor.array.fastPush(keys, key);
  }

  const own: any = __Porffor_proxy_own(proxy);
  const extensible: boolean = __Object_isExtensible(own);
  // nothing it has to list
  if (Porffor.fastAnd(extensible, Porffor.type(own) == Porffor.TYPES.object)) {
    const shape: i32 = Porffor.IR.loadU16(own, 6);
    if (shape != 0) if ((__Porffor_object_shapeKind(shape) & 2) == 0) return keys;
  }

  const targetKeys: any[] = __Reflect_ownKeys(own);
  let uncheckedCount: i32 = keys.length;
  for (let i: i32 = 0; i < targetKeys.length; i++) {
    const key: any = targetKeys[i];
    const flags: i32 = __Porffor_object_ownFlags(own, key, __Porffor_object_hash(key));
    const fixed: boolean = Porffor.fastAnd(flags != -1, (flags & 0b0010) == 0);
    if (Porffor.fastAnd(extensible, !fixed)) continue;
    if (!__Porffor_proxy_listed(keys, seen, key)) {
      if (fixed) throw new TypeError('Proxy ownKeys trap result must include all non-configurable target keys');
      throw new TypeError('Proxy ownKeys trap result must include all keys of a non-extensible target');
    }
    uncheckedCount--;
  }
  if (Porffor.fastAnd(!extensible, uncheckedCount != 0)) throw new TypeError('Proxy ownKeys trap result must not add keys to a non-extensible target');
  return keys;
};

// what a proxy stands for while its handler has no say in which properties that has, else the proxy
export const __Porffor_proxy_lister = (obj: any): any => {
  while (Porffor.type(obj) == Porffor.TYPES.proxy) {
    const handler: any = __Porffor_proxy_handler(obj);
    // looking for the traps can run something when it inherits from more than Object.prototype
    if (Porffor.type(handler) != Porffor.TYPES.object || Porffor.IR.loadI32(handler, 8) != 0) break;
    if ('ownKeys' in handler || 'getOwnPropertyDescriptor' in handler || 'getPrototypeOf' in handler) break;
    obj = __Porffor_proxy_target(obj);
  }
  return obj;
};

// seen: a set of the keys when there are more than a few
export const __Porffor_proxy_listed = (keys: any[], seen: any, key: any): boolean => {
  if (seen !== undefined) return seen.has(key);
  for (let i: i32 = 0; i < keys.length; i++) if (keys[i] === key) return true;
  return false;
};

export const __Porffor_proxy_getPrototypeOf = (proxy: any): any => {
  const handler: any = __Porffor_proxy_handler(proxy);
  const target: any = __Porffor_proxy_target(proxy);
  const trap: any = __Porffor_proxy_trap(handler, 7 /* getPrototypeOf */);
  if (trap === undefined) return __Object_getPrototypeOf(target);

  const proto: any = Porffor.callThis(trap, handler, __Porffor_proxy_given(proxy));
  if (!__Porffor_object_isObjectOrNull(proto)) throw new TypeError('Proxy getPrototypeOf trap returned neither object nor null');
  const own: any = __Porffor_proxy_own(proxy);
  if (__Object_isExtensible(own)) return proto;
  if (!__Porffor_proxy_sameValue(proto, __Object_getPrototypeOf(own))) throw new TypeError('Proxy getPrototypeOf trap result differs from the prototype of a non-extensible target');
  return proto;
};

export const __Porffor_proxy_setPrototypeOf = (proxy: any, proto: any): boolean => {
  const handler: any = __Porffor_proxy_handler(proxy);
  const target: any = __Porffor_proxy_target(proxy);
  const trap: any = __Porffor_proxy_trap(handler, 8 /* setPrototypeOf */);
  if (trap === undefined) return __Reflect_setPrototypeOf(target, proto);

  const ok: boolean = !!Porffor.callThis(trap, handler, __Porffor_proxy_given(proxy), proto);
  if (!ok) return false;
  const own: any = __Porffor_proxy_own(proxy);
  if (__Object_isExtensible(own)) return true;
  if (!__Porffor_proxy_sameValue(proto, __Object_getPrototypeOf(own))) throw new TypeError('Proxy setPrototypeOf trap changed the prototype of a non-extensible target');
  return true;
};

export const __Porffor_proxy_isExtensible = (proxy: any): boolean => {
  const handler: any = __Porffor_proxy_handler(proxy);
  const trap: any = __Porffor_proxy_trap(handler, 9 /* isExtensible */);
  if (trap === undefined) return __Object_isExtensible(__Porffor_proxy_own(proxy));

  const ok: boolean = !!Porffor.callThis(trap, handler, __Porffor_proxy_given(proxy));
  if (ok != __Object_isExtensible(__Porffor_proxy_own(proxy))) throw new TypeError('Proxy isExtensible trap result differs from the target');
  return ok;
};

export const __Porffor_proxy_preventExtensions = (proxy: any): boolean => {
  const handler: any = __Porffor_proxy_handler(proxy);
  const target: any = __Porffor_proxy_target(proxy);
  const trap: any = __Porffor_proxy_trap(handler, 10 /* preventExtensions */);
  if (trap === undefined) {
    if (Porffor.IR.loadI32(proxy, 0) != 4) return __Reflect_preventExtensions(target);
    const given: any = __Porffor_proxy_given(proxy);
    Porffor.c`*(u32*)(MEM + porf_jv_ptr(${given})) |= PORF_SHUT;`;
    return true;
  }

  const ok: boolean = !!Porffor.callThis(trap, handler, __Porffor_proxy_given(proxy));
  if (Porffor.fastAnd(ok, __Object_isExtensible(__Porffor_proxy_own(proxy)))) throw new TypeError('Proxy preventExtensions trap reported success for an extensible target');
  return ok;
};

// 7.3.14 SetIntegrityLevel (O, level)
export const __Porffor_proxy_fix = (proxy: any, frozen: boolean): void => {
  if (!__Porffor_proxy_preventExtensions(proxy)) throw new TypeError('Proxy preventExtensions trap returned false');
  const keys: any[] = __Porffor_proxy_ownKeys(proxy);
  for (let i: i32 = 0; i < keys.length; i++) {
    const desc: object = {};
    if (frozen) {
      const own: any = __Porffor_proxy_getOwnPropertyDescriptor(proxy, keys[i]);
      if (own === undefined) continue;
      if (__Porffor_proxy_isDataDesc(own)) desc.writable = false;
    }
    desc.configurable = false;
    if (!__Porffor_proxy_defineProperty(proxy, keys[i], desc)) throw new TypeError('Proxy defineProperty trap returned false');
  }
};

// 7.3.15 TestIntegrityLevel (O, level)
export const __Porffor_proxy_isFixed = (proxy: any, frozen: boolean): boolean => {
  if (__Porffor_proxy_isExtensible(proxy)) return false;
  const keys: any[] = __Porffor_proxy_ownKeys(proxy);
  for (let i: i32 = 0; i < keys.length; i++) {
    const own: any = __Porffor_proxy_getOwnPropertyDescriptor(proxy, keys[i]);
    if (own === undefined) continue;
    if (own.configurable) return false;
    if (frozen) if (own.writable) return false;
  }
  return true;
};

export const __Porffor_proxy_typeof = (proxy: any): bytestring => {
  const target: any = __Porffor_proxy_target(proxy);
  if (Porffor.type(target) == Porffor.TYPES.function) return 'function';
  if (Porffor.type(target) == Porffor.TYPES.proxy) return __Porffor_proxy_typeof(target);
  return 'object';
};

export const __Porffor_proxy_isCallable = (proxy: any): boolean => {
  const target: any = __Porffor_proxy_target(proxy);
  if (Porffor.type(target) == Porffor.TYPES.function) return true;
  if (Porffor.type(target) == Porffor.TYPES.proxy) return __Porffor_proxy_isCallable(target);
  return false;
};

// apart: what a function in here takes with it is allocated on every call
export const __Porffor_proxy_caller = (proxy: any): any => function (this: any, ...args: any[]): any {
  return Porffor.call(proxy, args, this, undefined);
};

// for places that only hold functions: one that calls the proxy the way it is called
export const __Porffor_proxy_function = (f: any): any => {
  if (Porffor.type(f) != Porffor.TYPES.proxy) return f;
  if (!__Porffor_proxy_isCallable(f)) return f;
  return __Porffor_proxy_caller(f);
};

export const __Porffor_proxy_call = (proxy: any, thisArg: any, newTarget: any, ...args: any[]): any => {
  const target: any = __Porffor_proxy_target(proxy);
  const handler: any = __Porffor_proxy_handler(proxy);
  if (!__Porffor_proxy_isCallable(proxy)) throw new TypeError('proxy target is not a function');

  if (Porffor.type(newTarget) != Porffor.TYPES.undefined) {
    if (!__ecma262_IsConstructor(target)) throw new TypeError('proxy target is not a constructor');
    const trap: any = __Porffor_proxy_trap(handler, 12 /* construct */);
    if (trap === undefined) return Porffor.call(target, args, null, newTarget);

    const result: any = Porffor.callThis(trap, handler, target, args, newTarget);
    if (!__Porffor_object_isObject(result)) throw new TypeError('proxy [[Construct]] must return an object');
    return result;
  }

  const trap: any = __Porffor_proxy_trap(handler, 11 /* apply */);
  if (trap === undefined) return Porffor.call(target, args, thisArg, null);
  return Porffor.callThis(trap, handler, target, thisArg, args);
};
