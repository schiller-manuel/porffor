// host event loop step for awaitSync before it deadlocks
let idleHook: any = undefined;
// host handler for unhandled rejections, oldest first
let rejectionHook: any = undefined;

export const __ecma262_IsPromise = (x: any): boolean => {
  return Porffor.type(x) == Porffor.TYPES.promise;
};

// porf_promise in render.js is the layout
export const __Porffor_promise_state = (promise: any): i32 => {
  return Porffor.IR.loadU8(promise, 12);
};

export const __Porffor_promise_result = (promise: any): any => {
  return Porffor.IR.loadJv(promise, 0);
};

export const __Porffor_promise_isHandled = (promise: any): boolean => {
  return Porffor.IR.loadU8(promise, 13) != 0;
};

export const __Porffor_promise_setHandled = (promise: any): void => {
  Porffor.c`porf_promise_handle(porf_jv_ptr(${promise}));`;
};

export const __Porffor_promise_getContext = (): any => {
  let out: any;
  Porffor.c`${out} = porf_unpack(porf_async_context);`;
  return out;
};

export const __Porffor_promise_setContext = (context: any): void => {
  Porffor.c`porf_async_context = porf_pack(${context});`;
};

export const __ecma262_FulfillPromise = (promise: any, value: any): void => {
  if (__Porffor_promise_state(promise) == 0) Porffor.c`porf_promise_settle(porf_jv_ptr(${promise}), porf_pack(${value}), 1);`;
};

export const __ecma262_RejectPromise = (promise: any, reason: any): void => {
  if (__Porffor_promise_state(promise) == 0) Porffor.c`porf_promise_reject(porf_jv_ptr(${promise}), porf_pack(${reason}));`;
};

// what then of a promise nobody changed gives back
export const __Porffor_then = (promise: any, onFulfilled: any, onRejected: any): any => {
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    onFulfilled = __Porffor_proxy_function(onFulfilled);
    onRejected = __Porffor_proxy_function(onRejected);
  }

  let out: any;
  Porffor.c`${out} = porf_promise_then(${promise}, ${onFulfilled}, ${onRejected}, PORF_JOB_THEN);`;
  return out;
};

// calls a function after the jobs queued so far, another one with what it throws
export const __Porffor_promise_microtask = (callback: any, onError: any): void => {
  if (Porffor.comptime.flag`hasFunc.Proxy`) callback = __Porffor_proxy_function(callback);
  Porffor.c`porf_promise_microtask(${callback}, ${onError});`;
};

// ic epoch at which Promise.prototype was last searched for then, and where that keeps it
let thenEpoch: i32 = -1;
let thenAt: i32 = 0;

export const __Porffor_promise_findThen = (): void => {
  const proto: any = __Porffor_object_underlying(__Porffor_object_getHiddenPrototype(Porffor.TYPES.promise));
  const slot: i32 = __Porffor_object_methodSlot(proto, 'then');
  thenEpoch = __Porffor_object_icEpoch();
  thenAt = 0;
  if (slot == 0) return;
  const values: i32 = Porffor.IR.loadI32(proto, 12);
  thenAt = __Porffor_object_valueAt(values, slot - 1);
};

export const __Porffor_promise_isThenKept = (): i32 => {
  if (thenEpoch != __Porffor_object_icEpoch()) __Porffor_promise_findThen();
  if (thenAt == 0) return 0;
  let kept: i32 = 0;
  Porffor.c`${kept} = *(const jsbits*)(MEM + (u32)${thenAt}) == porf_pack(${__Promise_prototype_then});`;
  return kept;
};

// whether the constructor, species and then of a promise are the standard ones, found without user code
export const __Porffor_promise_isStandard = (promise: any): i32 => {
  if (!__Porffor_promise_isPlain(promise)) return 0;
  return __Porffor_promise_isThenKept();
};

// whether looking up then on a value finds nothing. does not invoke getters
export const __Porffor_promise_isThenless = (value: any): i32 => {
  const type: i32 = Porffor.type(value);
  if (type != Porffor.TYPES.object) {
    if (!Porffor.object.isObject(value)) return 1;
    // 1 for values without anything of their own, 2 when that takes a closer look
    let known: i32 = 0;
    const epoch: i32 = __Porffor_object_icEpoch();
    Porffor.c`if (porf_thenless[${type}] == (u32)${epoch} + 1u) ${known} = 1 + (porf_underlying_maybe(${value}) != 0);`;
    if (known != 0) if (type == Porffor.TYPES.array ? Porffor.IR.loadI32(value, 12) == 0 : known == 1) return 1;
    if (Porffor.fastOr(type == Porffor.TYPES.proxy, __Porffor_object_underlyingPtr(value) != 0)) return 0;
    if (known != 0) return 1;
  } else {
    if (Porffor.IR.ptr(value) == 0) return 1;
    const at: i32 = __Porffor_object_keyIndex(value, 'then');
    if (at > 0) return 0;
    if (at == 0) if (__Porffor_object_knownAbsent(value)) return 1;
  }

  const hash: i32 = __Porffor_object_hash('then');
  let proto: any = value;
  if (type != Porffor.TYPES.object) proto = __Porffor_object_getHiddenPrototype(type);
  while (Porffor.IR.ptr(proto) != 0) {
    if (Porffor.type(proto) == Porffor.TYPES.proxy) return 0;
    const own: any = __Porffor_object_underlying(proto);
    if (__Porffor_object_find(own, 'then', hash) != 0) return 0;
    if (type != Porffor.TYPES.object) __Porffor_object_icFlagProto(own);

    let next: any = __Porffor_object_getPrototype(own);
    if (Porffor.type(next) == Porffor.TYPES.undefined) {
      next = __Porffor_object_getHiddenPrototype(Porffor.type(proto));
      if (Porffor.IR.ptr(next) == Porffor.IR.ptr(proto)) next = __Object_prototype;
    }
    if (Porffor.IR.ptr(next) == Porffor.IR.ptr(proto)) break;
    proto = next;
  }

  if (type == Porffor.TYPES.object) __Porffor_object_learnAbsent(value, 'then');
  else {
    const epoch: i32 = __Porffor_object_icEpoch();
    Porffor.c`porf_thenless[${type}] = (u32)${epoch} + 1u;`;
  }
  return 1;
};

export const __Porffor_promise_resolve = (value: any, promise: any): void => {
  if (__ecma262_IsPromise(value)) {
    if (value === promise) {
      __ecma262_RejectPromise(promise, new TypeError('Chaining cycle detected: cannot resolve promise with itself'));
      return;
    }
    if (__Porffor_promise_isStandard(value)) {
      Porffor.c`porf_promise_queue_thenable(porf_jv_ptr(${promise}), ${value}, 0);`;
      return;
    }
  } else if (__Porffor_promise_isThenless(value)) {
    __ecma262_FulfillPromise(promise, value);
    return;
  }

  let then: any;
  try {
    then = Porffor.object.get(value, 'then');
  } catch (e) {
    __ecma262_RejectPromise(promise, e);
    return;
  }

  if (Porffor.comptime.flag`hasFunc.Proxy`) then = __Porffor_proxy_function(then);
  if (Porffor.type(then) == Porffor.TYPES.function) Porffor.c`porf_promise_queue_thenable(porf_jv_ptr(${promise}), ${value}, porf_jv_ptr(${then}));`;
    else __ecma262_FulfillPromise(promise, value);
};

export const __Porffor_promise_reject = (reason: any, promise: any): void => {
  __ecma262_RejectPromise(promise, reason);
};

export const __Porffor_promise_create = (): Promise => {
  let out: any;
  Porffor.c`${out} = porf_box((f64)porf_promise_new(JV_UNDEFINED_BITS, 0), PORF_TYPE_PROMISE);`;
  return out;
};

export const __Porffor_promise_runThenable = (then: any, value: any, promise: any): void => {
  // the then of all promises, called on one
  if (Porffor.fastAnd(then === __Promise_prototype_then, __ecma262_IsPromise(value))) {
    let C: any;
    try {
      C = __Porffor_promise_speciesConstructor(value);
    } catch (e) {
      __ecma262_RejectPromise(promise, e);
      return;
    }
    if (C === Promise) {
      Porffor.c`porf_promise_follow(porf_jv_ptr(${promise}), porf_jv_ptr(${value}));`;
      return;
    }
  }

  const resolvers: any[] = __Porffor_promise_createResolvingFunctions(promise);
  try {
    Porffor.callThis(then, value, resolvers[0], resolvers[1]);
  } catch (e) {
    const reject: any = resolvers[1];
    reject(e);
  }
};

// a job porf_promise_run gave back
export const __Porffor_promise_runJob = (job: i32): void => {
  const outer: any = __Porffor_promise_getContext();
  const value: any = Porffor.IR.loadJv(job, 0);
  const handler: i32 = Porffor.IR.loadI32(job, 24);
  const kind: i32 = Porffor.IR.loadU8(job, 15);
  __Porffor_promise_setContext(Porffor.IR.loadJv(job, 16));
  Porffor.IR.storeU8(job, 15, 0);

  let f: any = __Promise_prototype_then;
  if (handler != 0) f = Porffor.as(handler, Porffor.TYPES.function);
  if (kind == 6) f(value);
    else __Porffor_promise_runThenable(f, value, Porffor.as(job, Porffor.TYPES.promise));
  __Porffor_promise_setContext(outer);
};

export const __Porffor_promise_runReactions = (): void => {
  let job: i32 = 0;
  while (true) {
    Porffor.c`${job} = (i32)porf_promise_run(0);`;
    if (job == 0) break;
    __Porffor_promise_runJob(job);
  }
};

export const __Porffor_promise_runJobs = (): void => {
  __Porffor_promise_runReactions();
  if (Porffor.comptime.flag`hasFunc.FinalizationRegistry`) {
    if (__Porffor_finalization_run()) __Porffor_promise_runReactions();
  }

  while (true) {
    let p: i32 = 0;
    Porffor.c`${p} = (i32)porf_promise_take_unhandled();`;
    if (p == 0) break;
    const reason: any = Porffor.IR.loadJv(p, 0);
    if (Porffor.type(rejectionHook) == Porffor.TYPES.function) {
      rejectionHook(reason, Porffor.as(p, Porffor.TYPES.promise));
      continue;
    }
    let ignored: i32 = 0;
    Porffor.c`
#ifdef PORF_IGNORE_UNHANDLED_REJECTIONS
${ignored} = 1;
#endif
`;
    if (ignored == 0) throw reason;
  }

  if (Porffor.comptime.flag`hasFunc.WeakRef`) {
    Porffor.c`porf_weak_job_end();`;
  }
};

export const __Porffor_promise_createResolvingFunctions = (promise: any): any[] => {
  let alreadyResolved: boolean = false;

  // anonymous: resolving functions have an empty name
  const out: any[] = Porffor.array.new(2);
  out[0] = (value: any): void => {
    if (alreadyResolved) return;
    alreadyResolved = true;
    __Porffor_promise_resolve(value, promise);
  };

  out[1] = (reason: any): void => {
    if (alreadyResolved) return;
    alreadyResolved = true;
    __Porffor_promise_reject(reason, promise);
  };

  return out;
};

// those of a new promise, which is where others have their environment and remembers whether they were used
export const __Porffor_promise_ownResolve = (_env: i32, value: any): void => {
  const promise: i32 = _env;
  if (Porffor.IR.loadU8(promise, 14) != 0) return;
  Porffor.IR.storeU8(promise, 14, 1);
  Porffor.c`porf_promise_resolve((u32)${promise}, ${value});`;
};

export const __Porffor_promise_ownReject = (_env: i32, reason: any): void => {
  if (Porffor.IR.loadU8(_env, 14) != 0) return;
  Porffor.IR.storeU8(_env, 14, 1);
  __ecma262_RejectPromise(Porffor.as(_env, Porffor.TYPES.promise), reason);
};

export const __Porffor_promise_settler = (code: any, promise: any): any => {
  let out: any;
  Porffor.c`${out} = porf_box_ptr(porf_fn_new(*(u32*)(MEM + porf_jv_ptr(${code})), porf_jv_ptr(${promise})), (u32)porf_jv_type(${code}));`;
  return out;
};

export const Promise = function (executor: any): Promise {
  if (!new.target) throw new TypeError("Constructor Promise requires 'new'");
  if (typeof executor != 'function') throw new TypeError('Promise executor is not a function');

  const obj: Promise = __Porffor_promise_create();
  try {
    let reject: any = undefined;
    // most only look at the first
    if (Porffor.fastOr(Porffor.type(executor) != Porffor.TYPES.function, __Porffor_funcLut_takes(executor) > 1)) reject = __Porffor_promise_settler(__Porffor_promise_ownReject, obj);
    executor(__Porffor_promise_settler(__Porffor_promise_ownResolve, obj), reject);
  } catch (e) {
    if (Porffor.IR.loadU8(obj, 14) == 0) {
      Porffor.IR.storeU8(obj, 14, 1);
      __ecma262_RejectPromise(obj, e);
    }
  }

  return obj;
};

export const __Porffor_promise_newCapability = (C: any): any[] => {
  const out: any[] = Porffor.array.new(3);
  if (C === Promise) {
    const obj: Promise = __Porffor_promise_create();
    out[0] = obj;
    out[1] = __Porffor_promise_settler(__Porffor_promise_ownResolve, obj);
    out[2] = __Porffor_promise_settler(__Porffor_promise_ownReject, obj);
    return out;
  }

  if (!__ecma262_IsConstructor(C)) throw new TypeError('Promise capability constructor is not a constructor');

  out[1] = undefined;
  out[2] = undefined;
  const executor: any = __Porffor_promise_capabilityExecutor(out);
  const args: any[] = Porffor.array.new(1);
  args[0] = executor;
  out[0] = Porffor.call(C, args, null, C);

  if (Porffor.type(out[1]) != Porffor.TYPES.function) throw new TypeError('Promise resolve function is not callable');
  if (Porffor.type(out[2]) != Porffor.TYPES.function) throw new TypeError('Promise reject function is not callable');
  return out;
};

export const __Porffor_promise_capabilityExecutor = (cap: any[]): any => {
  return (resolve: any, reject: any): void => {
    if (cap[1] !== undefined) throw new TypeError('Promise capability resolve already set');
    if (cap[2] !== undefined) throw new TypeError('Promise capability reject already set');
    cap[1] = resolve;
    cap[2] = reject;
  };
};

export const __Porffor_promise_isPlain = (O: any): i32 => {
  if (Porffor.type(O) != Porffor.TYPES.promise) return 0;
  return Porffor.fastAnd(__Porffor_object_speciesKnown(Porffor.TYPES.promise), __Porffor_object_underlyingPtr(O) == 0) ? 1 : 0;
};

export const __Porffor_promise_speciesConstructor = (O: any): any => {
  if (__Porffor_promise_isPlain(O)) return Promise;
  const C: any = O.constructor;
  if (C === undefined) return Promise;
  if (!Porffor.object.isObject(C)) throw new TypeError('Promise constructor is not an object');
  if (C === Promise) __Porffor_object_speciesLearn(Porffor.TYPES.promise, C, __Promise_Symbol_species$get);
  const S: any = C[Symbol.species];
  if (S == null) return Promise;
  if (__ecma262_IsConstructor(S)) return S;
  throw new TypeError('Promise species is not a constructor');
};

export const __Porffor_promise_resolveWith = (C: any, x: any): any => {
  if (__ecma262_IsPromise(x)) {
    if (C === Promise) if (__Porffor_promise_isPlain(x)) return x;
    if (x.constructor === C) return x;
  }

  if (C === Promise) {
    let out: any;
    Porffor.c`${out} = porf_promise_of(${x});`;
    return out;
  }

  const cap: any[] = __Porffor_promise_newCapability(C);
  const resolve: any = cap[1];
  resolve(x);
  return cap[0];
};

export const __Promise_withResolvers = function (this: any): object {
  if (this === Promise) {
    const promise: Promise = __Porffor_promise_create();
    return { promise, resolve: __Porffor_promise_settler(__Porffor_promise_ownResolve, promise), reject: __Porffor_promise_settler(__Porffor_promise_ownReject, promise) };
  }
  const cap: any[] = __Porffor_promise_newCapability(this);
  return { promise: cap[0], resolve: cap[1], reject: cap[2] };
};

export const __Promise_resolve = function (this: any, value: any): this extends typeof Promise ? Promise : object {
  if (!Porffor.object.isObject(this)) throw new TypeError('Promise.resolve called on non-object');
  return __Porffor_promise_resolveWith(this, value);
};

export const __Promise_reject = function (this: any, reason: any): this extends typeof Promise ? Promise : object {
  if (this === Promise) {
    let out: any;
    Porffor.c`${out} = porf_promise_of_error(${reason});`;
    return out;
  }

  const cap: any[] = __Porffor_promise_newCapability(this);
  const reject: any = cap[2];
  reject(reason);
  return cap[0];
};

export const __Promise_Symbol_species$get = function (this: any): any {
  return this;
};

export const __Promise_prototype_then = function (this: any, onFulfilled: any, onRejected: any): this extends Promise ? Promise : object {
  if (__Porffor_promise_isPlain(this)) return __Porffor_then(this, onFulfilled, onRejected);
  if (!__ecma262_IsPromise(this)) throw new TypeError('Promise.prototype.then called on non-Promise');

  const C: any = __Porffor_promise_speciesConstructor(this);
  if (C === Promise) return __Porffor_then(this, onFulfilled, onRejected);

  const cap: any[] = __Porffor_promise_newCapability(C), promise: any = this;
  const ok: any = __Porffor_promise_capabilityJob(cap, onFulfilled, true), error: any = __Porffor_promise_capabilityJob(cap, onRejected, false);
  Porffor.c`porf_promise_then(${promise}, ${ok}, ${error}, PORF_JOB_CALL);`;
  return cap[0];
};

// settles what another constructor made
export const __Porffor_promise_capabilityJob = (cap: any[], handler: any, fulfilled: boolean): any => {
  return (value: any): void => {
    let ok: boolean = fulfilled;
    if (typeof handler == 'function') {
      try {
        value = handler(value);
        ok = true;
      } catch (e) {
        value = e;
        ok = false;
      }
    }

    const settle: any = cap[ok ? 1 : 2];
    settle(value);
  };
};

// Invoke(promise, "then", ...): an observable lookup, so a replaced then is used
export const __Porffor_promise_invokeThen = (promise: any, onFulfilled: any, onRejected: any): any => {
  if (__Porffor_promise_isStandard(promise)) return __Porffor_then(promise, onFulfilled, onRejected);
  const then: any = Porffor.object.get(promise, 'then');
  if (typeof then != 'function') throw new TypeError('then is not a function');
  return Porffor.callThis(then, promise, onFulfilled, onRejected);
};

export const __Promise_prototype_catch = function (this: any, onRejected: any): this extends Promise ? Promise : any {
  return __Porffor_promise_invokeThen(this, undefined, onRejected);
};

export const __Porffor_promise_afterFinally = (C: any, onFinally: any, next: any): any => {
  const p: any = __Porffor_promise_resolveWith(C, onFinally());
  if (__Porffor_promise_isStandard(p)) return __Porffor_then(p, next, undefined);
  return Porffor.callThis(Porffor.object.get(p, 'then'), p, next);
};

export const __Porffor_promise_thenFinally = (C: any, onFinally: any): any => {
  return (value: any): any => __Porffor_promise_afterFinally(C, onFinally, (): any => value);
};

export const __Porffor_promise_catchFinally = (C: any, onFinally: any): any => {
  return (reason: any): any => __Porffor_promise_afterFinally(C, onFinally, (): any => {
    throw reason;
  });
};

export const __Promise_prototype_finally = function (this: any, onFinally: any): this extends Promise ? Promise : any {
  if (!Porffor.object.isObject(this)) throw new TypeError('Promise.prototype.finally called on non-object');

  const C: any = __Porffor_promise_speciesConstructor(this);
  if (typeof onFinally != 'function') return __Porffor_promise_invokeThen(this, onFinally, onFinally);

  return __Porffor_promise_invokeThen(this, __Porffor_promise_thenFinally(C, onFinally), __Porffor_promise_catchFinally(C, onFinally));
};

export const __Porffor_promise_getResolve = (C: any): any => {
  const resolve: any = C.resolve;
  if (typeof resolve != 'function') throw new TypeError('Promise resolve is not callable');
  return resolve;
};

let resolveEpoch: i32 = -1;
let resolveAt: i32 = 0;

// whether Promise and its prototype have all that Promise.all and the like look up, found without user code
export const __Porffor_promise_isKept = (): i32 => {
  if (!__Porffor_object_speciesKnown(Porffor.TYPES.promise)) {
    __Porffor_object_speciesLearn(Porffor.TYPES.promise, Promise, __Promise_Symbol_species$get);
    if (!__Porffor_object_speciesKnown(Porffor.TYPES.promise)) return 0;
  }
  if (!__Porffor_promise_isThenKept()) return 0;

  if (resolveEpoch != __Porffor_object_icEpoch()) {
    const own: any = __Porffor_object_underlying(Promise);
    const slot: i32 = __Porffor_object_methodSlot(own, 'resolve');
    resolveEpoch = __Porffor_object_icEpoch();
    resolveAt = 0;
    if (slot != 0) {
      const values: i32 = Porffor.IR.loadI32(own, 12);
      resolveAt = __Porffor_object_valueAt(values, slot - 1);
    }
  }
  if (resolveAt == 0) return 0;
  let kept: i32 = 0;
  Porffor.c`${kept} = *(const jsbits*)(MEM + (u32)${resolveAt}) == porf_pack(${__Promise_resolve});`;
  return kept;
};

export const __Porffor_promise_outcome = (value: any, state: i32): any => {
  if (state == 2) return { status: 'rejected', reason: value };
  return { status: 'fulfilled', value };
};

export const __Porffor_promise_allRejected = (errors: any): any => {
  const error: any = new AggregateError(Porffor.array.new(0), 'All promises were rejected');
  __Object_defineProperty(error, 'errors', { configurable: true, enumerable: false, writable: true, value: errors });
  return error;
};

// decides is 1 when a value of an element settles the promise, 2 when an error does, 3 for both and 0 for neither.
// st: [ remaining, values, resolve or reject, keys (keyed only) ]
export const __Porffor_promise_settleCombinator = (st: any[], decides: i32): void => {
  if ((st[0] = st[0] - 1) != 0) return;

  let values: any = st[1];
  if (decides == 1) values = __Porffor_promise_allRejected(values);
  else if (st[3] !== undefined) {
    const keys: any[] = st[3];
    const out: object = Porffor.object.new(4);
    __Porffor_object_setPrototype(out, null);
    for (let i: i32 = 0; i < keys.length; i++) out[keys[i]] = values[i];
    values = out;
  }

  const settle: any = st[2];
  settle(values);
};

export const __Porffor_promise_combinatorElement = (st: any[], index: any, decides: any, state: any, alreadyCalled: any[]): any => {
  return (x: any): void => {
    if (alreadyCalled[0]) return;
    alreadyCalled[0] = true;

    const values: any[] = st[1];
    values[index] = decides == 0 ? __Porffor_promise_outcome(x, state) : x;
    __Porffor_promise_settleCombinator(st, decides);
  };
};

export const __Porffor_promise_combinate = (C: any, cap: any[], promiseResolve: any, x: any, st: any[], index: i32, decides: i32): void => {
  const nextPromise: any = promiseResolve.call(C, x);
  let ok: any = cap[1], error: any = cap[2];
  if (decides != 3) {
    const values: any[] = st[1];
    values[index] = undefined;
    st[0] = st[0] + 1;

    // shared by an element's fulfil and reject functions
    const alreadyCalled: any[] = Porffor.array.new(1);
    alreadyCalled[0] = false;
    if ((decides & 1) == 0) ok = __Porffor_promise_combinatorElement(st, index, decides, 1, alreadyCalled);
    if ((decides & 2) == 0) error = __Porffor_promise_combinatorElement(st, index, decides, 2, alreadyCalled);
  }
  __Porffor_promise_invokeThen(nextPromise, ok, error);
};

export const __Porffor_promise_combinator = (C: any, promises: any, decides: i32, keyed: boolean): any => {
  if (Porffor.fastAnd(C === Promise, !keyed, Porffor.type(promises) == Porffor.TYPES.array)) if (__Porffor_iterator_inPlace(Porffor.TYPES.array)) if (__Porffor_promise_isKept()) {
    let out: any;
    Porffor.c`${out} = porf_promise_combine(porf_jv_ptr(${promises}), (u32)${decides});`;
    if (out !== undefined) return out;
  }

  const cap: any[] = __Porffor_promise_newCapability(C);

  const st: any[] = Porffor.array.new(4);
  st[0] = 1;
  st[1] = Porffor.array.new(4);
  st[2] = decides == 1 ? cap[2] : cap[1];
  st[3] = undefined;

  try {
    const promiseResolve: any = __Porffor_promise_getResolve(C);

    let index: i32 = 0;
    if (keyed) {
      if (!Porffor.object.isObject(promises)) throw new TypeError('Promise combinator argument is not an object');

      const keys: any[] = Porffor.array.new(4);
      st[3] = keys;
      const allKeys: any[] = __Reflect_ownKeys(promises);
      for (let i: i32 = 0; i < allKeys.length; i++) {
        const key: any = allKeys[i];
        const desc: any = __Reflect_getOwnPropertyDescriptor(promises, key);
        if (desc === undefined) continue;
        if (!desc.enumerable) continue;

        const value: any = promises[key];
        keys[index] = key;
        __Porffor_promise_combinate(C, cap, promiseResolve, value, st, index, decides);
        index++;
      }
    } else {
      for (const x of promises) {
        __Porffor_promise_combinate(C, cap, promiseResolve, x, st, index, decides);
        index++;
      }
    }

    if (decides != 3) __Porffor_promise_settleCombinator(st, decides);
  } catch (e) {
    const reject: any = cap[2];
    reject(e);
  }

  return cap[0];
};

export const __Promise_all = function (this: any, promises: any): this extends typeof Promise ? Promise : object {
  return __Porffor_promise_combinator(this, promises, 2, false);
};

export const __Promise_allSettled = function (this: any, promises: any): this extends typeof Promise ? Promise : object {
  return __Porffor_promise_combinator(this, promises, 0, false);
};

export const __Promise_any = function (this: any, promises: any): this extends typeof Promise ? Promise : object {
  return __Porffor_promise_combinator(this, promises, 1, false);
};

export const __Promise_race = function (this: any, promises: any): this extends typeof Promise ? Promise : object {
  return __Porffor_promise_combinator(this, promises, 3, false);
};

export const __Promise_allKeyed = function (this: any, promises: any): this extends typeof Promise ? Promise : object {
  return __Porffor_promise_combinator(this, promises, 2, true);
};

export const __Promise_allSettledKeyed = function (this: any, promises: any): this extends typeof Promise ? Promise : object {
  return __Porffor_promise_combinator(this, promises, 0, true);
};

export const __Promise_try = function (this: any, callback: any, ...args: any[]): this extends typeof Promise ? Promise : object {
  if (!Porffor.object.isObject(this)) throw new TypeError('Promise.try called on non-object');
  const cap: any[] = __Porffor_promise_newCapability(this);
  try {
    const resolve: any = cap[1];
    resolve(callback(...args));
  } catch (e) {
    const reject: any = cap[2];
    reject(e);
  }
  return cap[0];
};

export const __Porffor_promise_setIdleHook = (hook: any): void => {
  idleHook = hook;
};

export const __Porffor_promise_setRejectionHook = (hook: any): void => {
  rejectionHook = hook;
};

// host handler for uncaught throws, does not return
let fatalHook: any = undefined;
export const __Porffor_setFatalHook = (hook: any): void => {
  fatalHook = hook;
};

export const __Porffor_fatal = (e: any): any => {
  const hook: any = fatalHook;
  fatalHook = undefined;
  if (Porffor.type(hook) == Porffor.TYPES.function) hook(e);
  return undefined;
};

// a promise to wait for, or the value when there is nothing to ask it
export const __Porffor_promise_awaitValue = (value: any): any => {
  if (__ecma262_IsPromise(value)) {
    if (__Porffor_promise_isPlain(value)) return value;
    if (value.constructor === Promise) {
      __Porffor_object_speciesLearn(Porffor.TYPES.promise, Promise, __Promise_Symbol_species$get);
      return value;
    }
  } else if (__Porffor_promise_isThenless(value)) return value;

  const obj: Promise = __Porffor_promise_create();
  __Porffor_promise_resolve(value, obj);
  return obj;
};

export const __Porffor_promise_awaitSync = (value: any): any => {
  let promise: any = __Porffor_promise_awaitValue(value);
  const settled: boolean = !__ecma262_IsPromise(promise);

  // jobs queued before ours run first
  let queued: i32 = 0;
  Porffor.c`${queued} = porf_jobs.next != porf_jobs.end;`;
  if (queued == 0) {
    if (settled) return promise;
    __Porffor_promise_setHandled(promise);
  }
  if (queued != 0 || __Porffor_promise_state(promise) == 0) {
    Porffor.c`${promise} = porf_promise_then(${promise}, JV_UNDEFINED, JV_UNDEFINED, PORF_JOB_SETTLE);`;
    __Porffor_promise_setHandled(promise);
    while (__Porffor_promise_state(promise) == 0) {
      let job: i32 = 0;
      Porffor.c`${job} = (i32)porf_promise_run(porf_jv_ptr(${promise}));`;
      if (job != 0) {
        __Porffor_promise_runJob(job);
        continue;
      }
      if (__Porffor_promise_state(promise) != 0) break;
      if (Porffor.type(idleHook) == Porffor.TYPES.function && idleHook()) continue;
      throw new TypeError('Deadlock: awaited pending promise with no pending jobs');
    }
  }

  const result: any = __Porffor_promise_result(promise);
  if (__Porffor_promise_state(promise) == 1) return result;
  throw result;
};
