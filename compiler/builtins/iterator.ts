// https://tc39.es/ecma262/#sec-iterator-objects
// iterator records are generator.ts's [ iterator, next, done, kind ] arrays, always kind 1 here

export const Iterator = function (): object {
  if (Porffor.fastOr(new.target === undefined, new.target === Iterator)) throw new TypeError('Iterator is an abstract class');

  const obj: object = {};
  Porffor.object.setPrototype(obj, __Iterator_prototype);
  return obj;
};

export const __Porffor_iterator_direct = (obj: any): any[] => {
  if (!Porffor.object.isObject(obj)) throw new TypeError('Iterator is not an object');
  if (Porffor.type(obj) == Porffor.TYPES.__porffor_generator) if (__Porffor_generator_isPlain(obj)) return __Porffor_iterator_inPlaceRecord(obj, 0);
  return __Porffor_iterator_new(obj, obj.next, 1);
};

export const __Porffor_iterator_flattenable = (obj: any, allowStrings: boolean): any[] => {
  if (!Porffor.object.isObject(obj)) {
    const t: i32 = Porffor.type(obj);
    if (Porffor.fastOr(!allowStrings, Porffor.fastAnd(t != Porffor.TYPES.string, t != Porffor.TYPES.bytestring))) throw new TypeError('Value is not an iterable object');
  }

  let iter: any = obj;
  const method: any = obj[Symbol.iterator];
  if (Porffor.fastAnd(method !== undefined, method !== null)) {
    if (typeof method != 'function') throw new TypeError('Symbol.iterator is not a function');
    iter = method.call(obj);
  }

  return __Porffor_iterator_direct(iter);
};

export const __Porffor_iterator_closeThrow = (rec: any[]): void => {
  try {
    __Porffor_iterator_close(rec);
  } catch {}
};

export const __Porffor_iterator_callOrClose = (rec: any[], fn: any, value: any, counter: any): any => {
  try {
    return fn(value, counter);
  } catch (e) {
    __Porffor_iterator_closeThrow(rec);
    throw e;
  }
};

// an argument check failing before GetIteratorDirect still closes the underlying iterator
export const __Porffor_iterator_closeObject = (obj: any): void => {
  __Porffor_iterator_closeThrow(__Porffor_iterator_new(obj, undefined, 1));
};

export const __Porffor_iterator_result = (value: any, done: boolean): object => {
  return { value, done };
};

export const __Porffor_iterator_setIgnoringProto = (obj: any, home: any, key: any, value: any): void => {
  if (!Porffor.object.isObject(obj)) throw new TypeError('Setter called on non-object');
  if (obj === home) throw new TypeError('Cannot assign to read only property');

  if (!__Object_hasOwn(obj, key)) {
    const desc: object = {};
    desc.value = value;
    desc.writable = true;
    desc.enumerable = true;
    desc.configurable = true;
    __Object_defineProperty(obj, key, desc);
  } else {
    obj[key] = value;
  }
};

export const __Iterator_prototype_Symbol_iterator = function (this: any): any {
  return this;
};

export const __Iterator_prototype_Symbol_toStringTag$get = function (this: any): 'Iterator' {
  return 'Iterator';
};

export const __Iterator_prototype_Symbol_toStringTag$set = function (this: any, value: any): void {
  __Porffor_iterator_setIgnoringProto(this, __Iterator_prototype, Symbol.toStringTag, value);
};

export const __Iterator_prototype_constructor$get = function (this: any): Function {
  return Iterator;
};

export const __Iterator_prototype_constructor$set = function (this: any, value: any): void {
  __Porffor_iterator_setIgnoringProto(this, __Iterator_prototype, 'constructor', value);
};

export const __Iterator_prototype_Symbol_dispose = function (this: any): void {
  const ret: any = this.return;
  if (Porffor.fastAnd(ret !== undefined, ret !== null)) {
    if (typeof ret != 'function') throw new TypeError('Iterator return is not a function');
    ret.call(this);
  }
};


// %IteratorHelperPrototype%: [ state (0 start, 1 yield, 2 running, 3 done), step (one func per kind), iterated, fn, counter or remaining, inner, extra ]
export const __Porffor_IteratorHelper_new = (step: any, rec: any, fn: any, counter: any): __Porffor_IteratorHelper => {
  const h: any[] = Porffor.array.new(7);
  h[0] = 0;
  h[1] = step;
  h[2] = rec;
  h[3] = fn;
  h[4] = counter;
  h[5] = undefined;
  h[6] = undefined;
  return Porffor.as(h, Porffor.TYPES.__porffor_iteratorhelper);
};

export const __Porffor_iterator_closeAll = (iters: any[], hasError: boolean, error: any): void => {
  for (let i: i32 = iters.length - 1; i >= 0; i--) {
    try {
      __Porffor_iterator_close(iters[i]);
    } catch (e) {
      if (!hasError) {
        hasError = true;
        error = e;
      }
    }
  }

  if (hasError) throw error;
};

export const __Porffor_IteratorHelper_map = (h: any[]): any => {
  const rec: any[] = h[2];
  const value: any = __Porffor_iterator_step(rec);
  if (rec[2]) {
    h[0] = 3;
    return undefined;
  }

  const mapped: any = __Porffor_iterator_callOrClose(rec, h[3], value, h[4]);
  h[4] = h[4] + 1;
  return mapped;
};

export const __Porffor_IteratorHelper_filter = (h: any[]): any => {
  const rec: any[] = h[2];
  const fn: any = h[3];
  while (true) {
    const value: any = __Porffor_iterator_step(rec);
    if (rec[2]) {
      h[0] = 3;
      return undefined;
    }

    const selected: any = __Porffor_iterator_callOrClose(rec, fn, value, h[4]);
    h[4] = h[4] + 1;
    if (selected) return value;
  }
};

export const __Porffor_IteratorHelper_take = (h: any[]): any => {
  const rec: any[] = h[2];
  const remaining: number = h[4];
  if (remaining == 0) {
    h[0] = 3;
    __Porffor_iterator_close(rec);
    return undefined;
  }
  if (remaining != Infinity) h[4] = remaining - 1;

  const value: any = __Porffor_iterator_step(rec);
  if (rec[2]) h[0] = 3;
  return value;
};

export const __Porffor_IteratorHelper_drop = (h: any[]): any => {
  const rec: any[] = h[2];
  while (h[4] > 0) {
    if (h[4] != Infinity) h[4] = h[4] - 1;
    __Porffor_iterator_next(rec);
    if (rec[2]) {
      h[0] = 3;
      return undefined;
    }
  }

  const value: any = __Porffor_iterator_step(rec);
  if (rec[2]) h[0] = 3;
  return value;
};

export const __Porffor_IteratorHelper_flatMap = (h: any[]): any => {
  const rec: any[] = h[2];
  const fn: any = h[3];
  while (true) {
    const inner: any = h[5];
    if (inner !== undefined) {
      let value: any;
      try {
        value = __Porffor_iterator_step(inner);
      } catch (e) {
        __Porffor_iterator_closeThrow(rec);
        throw e;
      }
      if (!inner[2]) return value;
      h[5] = undefined;
    }

    const value: any = __Porffor_iterator_step(rec);
    if (rec[2]) {
      h[0] = 3;
      return undefined;
    }

    try {
      h[5] = __Porffor_iterator_flattenable(fn(value, h[4]), false);
    } catch (e) {
      __Porffor_iterator_closeThrow(rec);
      throw e;
    }
    h[4] = h[4] + 1;
  }
};

// fn: [ method, iterable, ... ], counter: next index
export const __Porffor_IteratorHelper_concat = (h: any[]): any => {
  const list: any[] = h[3];
  while (true) {
    const inner: any = h[5];
    if (inner !== undefined) {
      const value: any = __Porffor_iterator_step(inner);
      if (!inner[2]) return value;
      h[5] = undefined;
    }

    const i: i32 = h[4];
    if (i >= list.length) {
      h[0] = 3;
      return undefined;
    }
    h[4] = i + 2;

    const method: any = list[i];
    h[5] = __Porffor_iterator_direct(method.call(list[i + 1]));
  }
};

export const __Porffor_IteratorHelper_record = (helper: any): any[] => {
  if (Porffor.type(helper) != Porffor.TYPES.__porffor_iteratorhelper) throw new TypeError('Iterator helper method called on incompatible receiver');
  const h: any[] = Porffor.as(helper, Porffor.TYPES.array);
  if (h[0] == 2) throw new TypeError('Iterator helper is already running');
  return h;
};

export const __Porffor_IteratorHelper_prototype_next = function (this: any): object {
  const h: any[] = __Porffor_IteratorHelper_record(this);
  if (h[0] == 3) return __Porffor_iterator_result(undefined, true);

  h[0] = 2;
  const step: any = h[1];
  let value: any;
  try {
    value = step(h);
  } catch (e) {
    h[0] = 3;
    throw e;
  }

  if (h[0] == 3) return __Porffor_iterator_result(undefined, true);
  h[0] = 1;
  return __Porffor_iterator_result(value, false);
};

export const __Porffor_IteratorHelper_prototype_return = function (this: any): object {
  const h: any[] = __Porffor_IteratorHelper_record(this);
  const state: i32 = h[0];
  if (state != 3) {
    h[0] = state == 0 ? 3 : 2;
    const rec: any = h[2];
    const inner: any = h[5];
    try {
      if (h[6] !== undefined) {
        __Porffor_iterator_closeAll(inner, false, undefined);
      } else {
        if (inner !== undefined) {
          try {
            __Porffor_iterator_close(inner);
          } catch (e) {
            if (rec !== undefined) __Porffor_iterator_closeThrow(rec);
            throw e;
          }
        }
        if (rec !== undefined) __Porffor_iterator_close(rec);
      }
    } catch (e) {
      h[0] = 3;
      throw e;
    }
    h[0] = 3;
  }

  return __Porffor_iterator_result(undefined, true);
};


// argument checks close the receiver before GetIteratorDirect
export const __Porffor_iterator_checkCallable = (obj: any, fn: any): void => {
  if (!Porffor.object.isObject(obj)) throw new TypeError('Iterator helper called on non-object');
  if (typeof fn != 'function') {
    __Porffor_iterator_closeObject(obj);
    throw new TypeError('Iterator helper argument is not a function');
  }
};

export const __Porffor_iterator_limit = (obj: any, limit: any): number => {
  if (!Porffor.object.isObject(obj)) throw new TypeError('Iterator helper called on non-object');

  let num: number;
  try {
    num = ecma262.ToNumber(limit);
  } catch (e) {
    __Porffor_iterator_closeObject(obj);
    throw e;
  }

  const int: number = ecma262.ToIntegerOrInfinity(num);
  if (Porffor.fastOr(num != num, int < 0)) {
    __Porffor_iterator_closeObject(obj);
    throw new RangeError('Iterator limit must be a non-negative number');
  }

  return int;
};

export const __Iterator_prototype_map = function (this: any, mapper: any): __Porffor_IteratorHelper {
  __Porffor_iterator_checkCallable(this, mapper);
  return __Porffor_IteratorHelper_new(__Porffor_IteratorHelper_map, __Porffor_iterator_direct(this), mapper, 0);
};

export const __Iterator_prototype_filter = function (this: any, predicate: any): __Porffor_IteratorHelper {
  __Porffor_iterator_checkCallable(this, predicate);
  return __Porffor_IteratorHelper_new(__Porffor_IteratorHelper_filter, __Porffor_iterator_direct(this), predicate, 0);
};

export const __Iterator_prototype_take = function (this: any, limit: any): __Porffor_IteratorHelper {
  const remaining: number = __Porffor_iterator_limit(this, limit);
  return __Porffor_IteratorHelper_new(__Porffor_IteratorHelper_take, __Porffor_iterator_direct(this), undefined, remaining);
};

export const __Iterator_prototype_drop = function (this: any, limit: any): __Porffor_IteratorHelper {
  const remaining: number = __Porffor_iterator_limit(this, limit);
  return __Porffor_IteratorHelper_new(__Porffor_IteratorHelper_drop, __Porffor_iterator_direct(this), undefined, remaining);
};

export const __Iterator_prototype_flatMap = function (this: any, mapper: any): __Porffor_IteratorHelper {
  __Porffor_iterator_checkCallable(this, mapper);
  return __Porffor_IteratorHelper_new(__Porffor_IteratorHelper_flatMap, __Porffor_iterator_direct(this), mapper, 0);
};


export const __Iterator_prototype_reduce = function (this: any, reducer: any, ...initial: any[]): any {
  __Porffor_iterator_checkCallable(this, reducer);
  const rec: any[] = __Porffor_iterator_direct(this);

  let acc: any;
  let counter: number = 0;
  if (initial.length == 0) {
    acc = __Porffor_iterator_step(rec);
    if (rec[2]) throw new TypeError('Reduce of empty iterator with no initial value');
    counter = 1;
  } else {
    acc = initial[0];
  }

  while (true) {
    const value: any = __Porffor_iterator_step(rec);
    if (rec[2]) return acc;

    try {
      acc = reducer(acc, value, counter);
    } catch (e) {
      __Porffor_iterator_closeThrow(rec);
      throw e;
    }
    counter++;
  }
};

export const __Iterator_prototype_toArray = function (this: any): any[] {
  if (!Porffor.object.isObject(this)) throw new TypeError('Iterator helper called on non-object');
  const rec: any[] = __Porffor_iterator_direct(this);
  const out: any[] = Porffor.array.new(4);
  while (true) {
    const value: any = __Porffor_iterator_step(rec);
    if (rec[2]) return out;
    Porffor.array.fastPush(out, value);
  }
};

export const __Iterator_prototype_forEach = function (this: any, fn: any): void {
  __Porffor_iterator_checkCallable(this, fn);
  const rec: any[] = __Porffor_iterator_direct(this);

  let counter: number = 0;
  while (true) {
    const value: any = __Porffor_iterator_step(rec);
    if (rec[2]) return;

    __Porffor_iterator_callOrClose(rec, fn, value, counter);
    counter++;
  }
};

// mode: 0 some, 1 every, 2 find
export const __Porffor_iterator_search = (obj: any, predicate: any, mode: i32): any => {
  __Porffor_iterator_checkCallable(obj, predicate);
  const rec: any[] = __Porffor_iterator_direct(obj);

  let counter: number = 0;
  while (true) {
    const value: any = __Porffor_iterator_step(rec);
    if (rec[2]) return mode == 1 ? true : (mode == 0 ? false : undefined);

    const result: boolean = !!__Porffor_iterator_callOrClose(rec, predicate, value, counter);

    if (result != (mode == 1)) {
      __Porffor_iterator_close(rec);
      return mode == 2 ? value : result;
    }
    counter++;
  }
};

export const __Iterator_prototype_some = function (this: any, predicate: any): boolean {
  return __Porffor_iterator_search(this, predicate, 0);
};

export const __Iterator_prototype_every = function (this: any, predicate: any): boolean {
  return __Porffor_iterator_search(this, predicate, 1);
};

export const __Iterator_prototype_find = function (this: any, predicate: any): any {
  return __Porffor_iterator_search(this, predicate, 2);
};


// %WrapForValidIteratorPrototype%: [ iterator, next ]
export const __Iterator_from = (obj: any): object => {
  const rec: any[] = __Porffor_iterator_flattenable(obj, true);
  const iter: any = rec[0];

  let proto: any = Porffor.object.getPrototypeWithHidden(iter, Porffor.type(iter));
  while (proto != null) {
    if (proto === __Iterator_prototype) return iter;
    proto = Porffor.object.getPrototypeWithHidden(proto, Porffor.type(proto));
  }

  return __Porffor_WrapForValidIterator_new(iter, rec[1]);
};

export const __Porffor_WrapForValidIterator_new = (iter: any, next: any): __Porffor_WrapForValidIterator => {
  const wrapper: any[] = Porffor.array.new(2);
  wrapper[0] = iter;
  wrapper[1] = next;
  return Porffor.as(wrapper, Porffor.TYPES.__porffor_wrapforvaliditerator);
};

export const __Porffor_WrapForValidIterator_record = (wrapper: any): any[] => {
  if (Porffor.type(wrapper) != Porffor.TYPES.__porffor_wrapforvaliditerator) throw new TypeError('Iterator wrapper method called on incompatible receiver');
  return Porffor.as(wrapper, Porffor.TYPES.array);
};

export const __Porffor_WrapForValidIterator_prototype_next = function (this: any): any {
  const w: any[] = __Porffor_WrapForValidIterator_record(this);
  const next: any = w[1];
  return next.call(w[0]);
};

export const __Porffor_WrapForValidIterator_prototype_return = function (this: any): any {
  const w: any[] = __Porffor_WrapForValidIterator_record(this);
  const iter: any = w[0];
  const ret: any = iter.return;
  if (Porffor.fastOr(ret === undefined, ret === null)) return __Porffor_iterator_result(undefined, true);
  if (typeof ret != 'function') throw new TypeError('Iterator return is not a function');
  return ret.call(iter);
};


// builtin iterators step in place
export const __Porffor_iterator_inPlaceRecord = (iter: any, kind: i32): any[] => {
  let rec: i32 = 0;
  Porffor.c`${rec} = (i32)porf_iter_record(${iter}, ${kind});`;
  return Porffor.as(rec, Porffor.TYPES.array);
};

// how sets, maps and lists are gone over: 0 by Symbol.iterator, 1 keys, 2 values, 3 entries

// whether nothing of the program has a part in going over one
export const __Porffor_iterator_plain = (obj: any, how: i32): i32 => {
  let kind: i32 = Porffor.type(obj) == Porffor.TYPES.map ? 1 : 0;
  if (Porffor.comptime.flag`walksLists`) if (Porffor.type(obj) == Porffor.TYPES.array) kind = 2;
  const own: i32 = __Porffor_object_hasUnderlying(obj);
  if (own != 0) if (__Porffor_iterator_hasOwn(own, Porffor.type(obj), how) != 0) return 0;
  return __Porffor_iterator_walks(kind, how);
};

// whether that one or its class has a method of its own for it
export const __Porffor_iterator_hasOwn = (own: i32, type: i32, how: i32): i32 => {
  const epoch: i32 = __Porffor_object_icEpoch() + 1;
  let ways: i32 = 0;
  Porffor.c`${ways} = porf_own_ways((u32)${own}, (u32)${type}, (u32)${epoch});`;
  if (ways < 0) ways = __Porffor_iterator_learnOwn(own, type, how);
  return ways >> how & 1;
};

// a bit for each way
export const __Porffor_iterator_learnOwn = (own: i32, type: i32, how: i32): i32 => {
  // a dictionary can get others without another shape: nothing to remember
  const kept: boolean = Porffor.IR.loadU16(own, 6) != 0;
  const asked: i32 = kept ? 15 : 1 << how;
  const last: any = __Porffor_object_getHiddenPrototype(type);
  let ways: i32 = 0;
  let at: any = own as object;
  while (true) {
    if ((asked & 1) != 0) if (__Porffor_object_find(at, Symbol.iterator, __Porffor_object_hash(Symbol.iterator)) != 0) ways |= 1;
    if ((asked & 2) != 0) if (__Porffor_object_find(at, 'keys', __Porffor_object_hash('keys')) != 0) ways |= 2;
    if ((asked & 4) != 0) if (__Porffor_object_find(at, 'values', __Porffor_object_hash('values')) != 0) ways |= 4;
    if ((asked & 8) != 0) if (__Porffor_object_find(at, 'entries', __Porffor_object_hash('entries')) != 0) ways |= 8;

    const up: any = __Porffor_object_getPrototype(at);
    // none is noted for what isn't of a class
    if (Porffor.fastAnd(Porffor.IR.ptr(at) == own, Porffor.type(up) == Porffor.TYPES.undefined)) break;
    if (Porffor.fastOr(Porffor.type(up) != Porffor.TYPES.object, Porffor.IR.ptr(up) == 0)) {
      ways = 15;
      break;
    }
    __Porffor_object_icFlagProto(up);
    if (Porffor.IR.ptr(up) == Porffor.IR.ptr(last)) break;
    at = up;
  }

  if (kept) {
    const epoch: i32 = __Porffor_object_icEpoch() + 1;
    Porffor.c`porf_ways_learnt((u32)${own}, (u32)${type}, (u32)${epoch}, (u32)${ways});`;
  }
  return ways;
};

// the same for those without anything of their own: 0 a set, 1 a map, 2 a list
export const __Porffor_iterator_walks = (kind: i32, how: i32): i32 => {
  const epoch: i32 = __Porffor_object_icEpoch() + 1;
  let plain: i32 = 0;
  Porffor.c`${plain} = porf_walks(${kind}, (u32)${epoch}, ${how});`;
  return plain < 0 ? __Porffor_iterator_learn(kind, how) : plain;
};

export const __Porffor_iterator_learn = (kind: i32, how: i32): i32 => {
  let type: i32 = Porffor.TYPES.set;
  let iterated: i32 = Porffor.TYPES.__porffor_setiterator;
  // what the program can't get at isn't there
  let next: any = undefined;
  let keys: any = undefined;
  let values: any = undefined;
  let entries: any = undefined;
  if (Porffor.comptime.flag`hasFunc.__Porffor_SetIterator_prototype_next`) next = __Porffor_SetIterator_prototype_next;
  if (Porffor.comptime.flag`hasFunc.__Set_prototype_values`) keys = values = __Set_prototype_values;
  if (Porffor.comptime.flag`hasFunc.__Set_prototype_entries`) entries = __Set_prototype_entries;
  if (Porffor.comptime.flag`hasType.map`) {
    if (kind == 1) {
      type = Porffor.TYPES.map;
      iterated = Porffor.TYPES.__porffor_mapiterator;
      next = keys = values = entries = undefined;
      if (Porffor.comptime.flag`hasFunc.__Porffor_MapIterator_prototype_next`) next = __Porffor_MapIterator_prototype_next;
      if (Porffor.comptime.flag`hasFunc.__Map_prototype_keys`) keys = __Map_prototype_keys;
      if (Porffor.comptime.flag`hasFunc.__Map_prototype_values`) values = __Map_prototype_values;
      if (Porffor.comptime.flag`hasFunc.__Map_prototype_entries`) entries = __Map_prototype_entries;
    }
  }
  if (Porffor.comptime.flag`walksLists`) {
    if (kind == 2) {
      type = Porffor.TYPES.array;
      iterated = Porffor.TYPES.__porffor_arrayiterator;
      next = keys = values = entries = undefined;
      if (Porffor.comptime.flag`hasFunc.__Porffor_ArrayIterator_prototype_next`) next = __Porffor_ArrayIterator_prototype_next;
      if (Porffor.comptime.flag`hasFunc.__Array_prototype_keys`) keys = __Array_prototype_keys;
      if (Porffor.comptime.flag`hasFunc.__Array_prototype_values`) values = __Array_prototype_values;
      if (Porffor.comptime.flag`hasFunc.__Array_prototype_entries`) entries = __Array_prototype_entries;
    }
  }

  const row: i32 = kind + 2;
  const proto: any = __Porffor_object_getHiddenPrototype(type);
  const iterators: any = __Porffor_object_getHiddenPrototype(iterated);
  __Porffor_iterator_keep(row, 3, proto, Symbol.iterator, kind == 1 ? entries : values);
  __Porffor_iterator_keep(row, 5, proto, 'keys', keys);
  __Porffor_iterator_keep(row, 7, proto, 'values', values);
  __Porffor_iterator_keep(row, 9, proto, 'entries', entries);
  // one that is left early has its return called
  if (!__Porffor_object_icFlagChain(iterators) || 'return' in iterators) __Porffor_object_keep(row, 1, iterators, 0, next);
    else __Porffor_iterator_keep(row, 1, iterators, 'next', next);
  // what keys, values and entries give is asked for its iterator as well, which is itself
  if (Porffor.comptime.flag`walksLists`) {
    let itself: any = undefined;
    let holder: any = iterators;
    if (Porffor.comptime.flag`hasFunc.__Iterator_prototype_Symbol_iterator`) itself = __Iterator_prototype_Symbol_iterator;
    if (Porffor.comptime.flag`hasObject.__Iterator_prototype`) holder = __Iterator_prototype;
    if (holder !== iterators && (__Porffor_object_getPrototype(iterators) !== holder || __Porffor_object_find(iterators, Symbol.iterator, __Porffor_object_hash(Symbol.iterator)) != 0)) __Porffor_object_keep(row, 11, holder, 0, itself);
      else __Porffor_iterator_keep(row, 11, holder, Symbol.iterator, itself);
  }

  const epoch: i32 = __Porffor_object_icEpoch() + 1;
  let plain: i32 = 0;
  Porffor.c`porf_methods[${row}][0] = (u32)${epoch}; ${plain} = porf_walks(${kind}, (u32)${epoch}, ${how});`;
  return plain;
};

export const __Porffor_iterator_keep = (row: i32, k: i32, own: any, key: any, method: any): void => {
  let slot: i32 = __Porffor_object_methodSlot(own, key);
  if (method === undefined) slot = __Porffor_object_find(own, key, __Porffor_object_hash(key)) == 0 ? -1 : 0;
  __Porffor_object_keep(row, k, own, slot, method);
};

// CreateArrayIterator works on any object, array-likes are not copied
export const __Porffor_ArrayIterator_new = (iter: any, kind: i32): __Porffor_ArrayIterator => {
  if (iter == null) throw new TypeError('Array iterator called on null or undefined');
  return Porffor.as(__Porffor_iterator_inPlaceRecord(iter, kind), Porffor.TYPES.__porffor_arrayiterator);
};

export const __Porffor_MapIterator_new = (iter: any, kind: i32): __Porffor_MapIterator => Porffor.as(__Porffor_iterator_inPlaceRecord(iter, kind), Porffor.TYPES.__porffor_mapiterator);
export const __Porffor_SetIterator_new = (iter: any, kind: i32): __Porffor_SetIterator => Porffor.as(__Porffor_iterator_inPlaceRecord(iter, kind), Porffor.TYPES.__porffor_setiterator);
export const __Porffor_StringIterator_new = (iter: any): __Porffor_StringIterator => Porffor.as(__Porffor_iterator_inPlaceRecord(iter, 0), Porffor.TYPES.__porffor_stringiterator);

export const __Porffor_iterator_inPlaceValue = (rec: any[]): any => {
  const src: any = rec[0];
  const kind: i32 = rec[6];

  let value: any = undefined;
  const t: i32 = Porffor.type(src);
  // keys don't read the elements
  if (Porffor.fastAnd(kind == 1, t == Porffor.TYPES.array)) {
    const index: i32 = rec[1];
    if (rec[2] || index >= Porffor.as(src, Porffor.TYPES.array).length) {
      rec[2] = true;
      return undefined;
    }
    rec[1] = index + 1;
    return index;
  }

  if (Porffor.fastOr(t == Porffor.TYPES.array, t == Porffor.TYPES.set, t == Porffor.TYPES.map, t == Porffor.TYPES.string, t == Porffor.TYPES.bytestring, Porffor.fastAnd(t >= Porffor.TYPES.uint8clampedarray, t <= Porffor.TYPES.float64array))) {
    if (Porffor.fastAnd(t >= Porffor.TYPES.uint8clampedarray, t <= Porffor.TYPES.float64array, !rec[2]))
      if (__Porffor_typedArray_detached(src)) throw new TypeError('Typed array is detached');
    value = __Porffor_iterator_step(rec);
  } else if (!rec[2]) {
    // array-like: LengthOfArrayLike is read every step
    let len: number = ecma262.ToIntegerOrInfinity(__Porffor_object_get(src, 'length'));
    if (len > 9007199254740991) len = 9007199254740991;
    const index: number = rec[1];
    if (index >= len) {
      rec[2] = true;
    } else {
      rec[1] = index + 1;
      if (kind != 1) value = src[index];
    }
  }

  if (Porffor.fastAnd(kind != 0, t != Porffor.TYPES.map, !rec[2])) {
    const key: any = t == Porffor.TYPES.set ? value : rec[1] - 1;
    if (kind == 1) return key;

    const entry: any[] = Porffor.array.new(2);
    entry[0] = key;
    entry[1] = value;
    return entry;
  }

  return value;
};

export const __Porffor_iterator_inPlaceNext = (iter: any, type: i32): object => {
  if (Porffor.type(iter) != type) throw new TypeError('Iterator next called on incompatible receiver');
  const rec: any[] = Porffor.as(iter, Porffor.TYPES.array);
  let value: any = undefined;
  let done: i32 = 0;
  Porffor.c`{ jsbits got; ${done} = porf_iter_step(porf_jv_ptr(${rec}), &got); ${value} = porf_unpack(got); }`;
  if (done >= 0) return __Porffor_iterator_result(value, done != 0);
  value = __Porffor_iterator_inPlaceValue(rec);
  return __Porffor_iterator_result(value, rec[2]);
};

export const __Porffor_ArrayIterator_prototype_next = function (this: any): object {
  return __Porffor_iterator_inPlaceNext(this, Porffor.TYPES.__porffor_arrayiterator);
};

export const __Porffor_MapIterator_prototype_next = function (this: any): object {
  return __Porffor_iterator_inPlaceNext(this, Porffor.TYPES.__porffor_mapiterator);
};

export const __Porffor_SetIterator_prototype_next = function (this: any): object {
  return __Porffor_iterator_inPlaceNext(this, Porffor.TYPES.__porffor_setiterator);
};

export const __Porffor_StringIterator_prototype_next = function (this: any): object {
  return __Porffor_iterator_inPlaceNext(this, Porffor.TYPES.__porffor_stringiterator);
};

// an unpatched next, stepped without result objects
export const __Porffor_iterator_isBuiltinNext = (type: i32, next: any): boolean => {
  if (Porffor.comptime.flag`hasFunc.__Porffor_MapIterator_prototype_next`) {
    if (type == Porffor.TYPES.__porffor_mapiterator) return next === __Porffor_MapIterator_prototype_next;
  }
  if (Porffor.comptime.flag`hasFunc.__Porffor_SetIterator_prototype_next`) {
    if (type == Porffor.TYPES.__porffor_setiterator) return next === __Porffor_SetIterator_prototype_next;
  }
  if (Porffor.comptime.flag`hasFunc.__Porffor_ArrayIterator_prototype_next`) {
    if (type == Porffor.TYPES.__porffor_arrayiterator) return next === __Porffor_ArrayIterator_prototype_next;
  }
  return false;
};


// https://tc39.es/proposal-iterator-sequencing/
export const __Iterator_concat = (...items: any[]): __Porffor_IteratorHelper => {
  const list: any[] = Porffor.array.new(items.length * 2);
  for (let i: i32 = 0; i < items.length; i++) {
    const item: any = items[i];
    if (!Porffor.object.isObject(item)) throw new TypeError('Iterator.concat argument is not an object');
    const method: any = item[Symbol.iterator];
    if (typeof method != 'function') throw new TypeError('Iterator.concat argument is not iterable');
    Porffor.array.fastPush(list, method);
    Porffor.array.fastPush(list, item);
  }

  return __Porffor_IteratorHelper_new(__Porffor_IteratorHelper_concat, undefined, list, 0);
};


// https://tc39.es/proposal-joint-iteration/
export const __Porffor_iterator_getSync = (obj: any): any[] => {
  const method: any = obj[Symbol.iterator];
  if (typeof method != 'function') throw new TypeError('Object is not iterable');
  const iter: any = method.call(obj);
  return __Porffor_iterator_direct(iter);
};

// mode: 0 shortest, 1 longest, 2 strict
export const __Porffor_iterator_zipMode = (options: any): i32 => {
  if (options === undefined) return 0;
  if (!Porffor.object.isObject(options)) throw new TypeError('Iterator zip options is not an object');

  const mode: any = options.mode;
  if (Porffor.fastOr(mode === undefined, mode === 'shortest')) return 0;
  if (mode === 'longest') return 1;
  if (mode === 'strict') return 2;
  throw new TypeError('Iterator zip mode is invalid');
};

export const __Porffor_iterator_zipPadding = (options: any, mode: i32): any => {
  if (mode != 1) return undefined;
  const padding: any = options.padding;
  if (Porffor.fastAnd(padding !== undefined, !Porffor.object.isObject(padding))) throw new TypeError('Iterator zip padding is not an object');
  return padding;
};

export const __Porffor_IteratorHelper_zipNew = (iters: any[], mode: i32, padding: any[], keys: any): any => {
  const open: any[] = Porffor.array.new(iters.length);
  for (let i: i32 = 0; i < iters.length; i++) Porffor.array.fastPush(open, iters[i]);

  const extra: any[] = Porffor.array.new(2);
  extra[0] = padding;
  extra[1] = keys;

  const h: any = __Porffor_IteratorHelper_new(__Porffor_IteratorHelper_zip, undefined, iters, mode);
  const rec: any[] = Porffor.as(h, Porffor.TYPES.array);
  rec[5] = open;
  rec[6] = extra;
  return h;
};

export const __Iterator_zip = (iterables: any, options: any = undefined): __Porffor_IteratorHelper => {
  if (!Porffor.object.isObject(iterables)) throw new TypeError('Iterator.zip argument is not an object');
  const mode: i32 = __Porffor_iterator_zipMode(options);
  const paddingOption: any = __Porffor_iterator_zipPadding(options, mode);

  const iters: any[] = Porffor.array.new(4);
  const input: any[] = __Porffor_iterator_getSync(iterables);
  while (true) {
    let next: any;
    try {
      next = __Porffor_iterator_step(input);
    } catch (e) {
      __Porffor_iterator_closeAll(iters, true, e);
    }
    if (input[2]) break;

    try {
      Porffor.array.fastPush(iters, __Porffor_iterator_flattenable(next, false));
    } catch (e) {
      const all: any[] = Porffor.array.new(iters.length + 1);
      Porffor.array.fastPush(all, input);
      for (let i: i32 = 0; i < iters.length; i++) Porffor.array.fastPush(all, iters[i]);
      __Porffor_iterator_closeAll(all, true, e);
    }
  }

  const count: i32 = iters.length;
  const padding: any[] = Porffor.array.new(count);
  if (mode == 1) {
    if (paddingOption === undefined) {
      for (let i: i32 = 0; i < count; i++) Porffor.array.fastPush(padding, undefined);
    } else {
      let paddingIter: any[];
      try {
        paddingIter = __Porffor_iterator_getSync(paddingOption);
      } catch (e) {
        __Porffor_iterator_closeAll(iters, true, e);
      }

      for (let i: i32 = 0; i < count; i++) {
        let value: any = undefined;
        if (!paddingIter[2]) {
          try {
            value = __Porffor_iterator_step(paddingIter);
          } catch (e) {
            __Porffor_iterator_closeAll(iters, true, e);
          }
        }
        Porffor.array.fastPush(padding, value);
      }

      try {
        __Porffor_iterator_close(paddingIter);
      } catch (e) {
        __Porffor_iterator_closeAll(iters, true, e);
      }
    }
  }

  return __Porffor_IteratorHelper_zipNew(iters, mode, padding, undefined);
};

export const __Iterator_zipKeyed = (iterables: any, options: any = undefined): __Porffor_IteratorHelper => {
  if (!Porffor.object.isObject(iterables)) throw new TypeError('Iterator.zipKeyed argument is not an object');
  const mode: i32 = __Porffor_iterator_zipMode(options);
  const paddingOption: any = __Porffor_iterator_zipPadding(options, mode);

  const iters: any[] = Porffor.array.new(4);
  const keys: any[] = Porffor.array.new(4);
  const allKeys: any[] = __Reflect_ownKeys(iterables);
  for (let i: i32 = 0; i < allKeys.length; i++) {
    const key: any = allKeys[i];
    try {
      const desc: any = __Object_getOwnPropertyDescriptor(iterables, key);
      if (desc !== undefined) if (desc.enumerable) {
        const value: any = iterables[key];
        if (value !== undefined) {
          Porffor.array.fastPush(iters, __Porffor_iterator_flattenable(value, false));
          Porffor.array.fastPush(keys, key);
        }
      }
    } catch (e) {
      __Porffor_iterator_closeAll(iters, true, e);
    }
  }

  const count: i32 = iters.length;
  const padding: any[] = Porffor.array.new(count);
  if (mode == 1) {
    for (let i: i32 = 0; i < count; i++) {
      let value: any = undefined;
      if (paddingOption !== undefined) {
        try {
          value = paddingOption[keys[i]];
        } catch (e) {
          __Porffor_iterator_closeAll(iters, true, e);
        }
      }
      Porffor.array.fastPush(padding, value);
    }
  }

  return __Porffor_IteratorHelper_zipNew(iters, mode, padding, keys);
};

export const __Porffor_IteratorHelper_zip = (h: any[]): any => {
  const iters: any[] = h[3];
  const mode: i32 = h[4];
  const open: any[] = h[5];
  const extra: any[] = h[6];
  const padding: any[] = extra[0];
  const keys: any = extra[1];

  const count: i32 = iters.length;
  if (count == 0) {
    h[0] = 3;
    return undefined;
  }

  const results: any[] = Porffor.array.new(count);
  for (let i: i32 = 0; i < count; i++) {
    const rec: any = iters[i];
    let result: any;
    if (rec === null) {
      result = padding[i];
    } else {
      try {
        result = __Porffor_iterator_step(rec);
      } catch (e) {
        __Porffor_iterator_closeAll(open, true, e);
      }

      if (rec[2]) {
        if (mode == 0) {
          h[0] = 3;
          __Porffor_iterator_closeAll(open, false, undefined);
          return undefined;
        }

        if (mode == 2) {
          if (i != 0) __Porffor_iterator_closeAll(open, true, new TypeError('Iterators passed to Iterator.zip in strict mode have different lengths'));
          for (let k: i32 = 1; k < count; k++) {
            const other: any[] = iters[k];
            try {
              __Porffor_iterator_next(other);
            } catch (e) {
              __Porffor_iterator_closeAll(open, true, e);
            }
            if (!other[2]) __Porffor_iterator_closeAll(open, true, new TypeError('Iterators passed to Iterator.zip in strict mode have different lengths'));
          }

          h[0] = 3;
          return undefined;
        }

        let anyOpen: boolean = false;
        for (let k: i32 = 0; k < open.length; k++) {
          const other: any[] = open[k];
          if (!other[2]) anyOpen = true;
        }
        if (!anyOpen) {
          h[0] = 3;
          return undefined;
        }

        iters[i] = null;
        result = padding[i];
      }
    }

    Porffor.array.fastPush(results, result);
  }

  if (keys === undefined) return results;

  const obj: object = {};
  Porffor.object.setPrototype(obj, null);
  for (let i: i32 = 0; i < count; i++) Porffor.object.expr.init(obj, keys[i], results[i]);
  return obj;
};
