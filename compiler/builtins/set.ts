// shares the ordered hash table container from map.ts (vals slot @4 = 0)

export const __Set_prototype_size$get = function (this: Set): u31 {
  const keys: any[] = Porffor.IR.loadI32(this, 0);
  return keys.length - Porffor.IR.loadI32(this, 16);
};

export const __Set_prototype_values = function (this: Set): __Porffor_SetIterator {
  return __Porffor_SetIterator_new(this, 0);
};

export const __Set_prototype_has = function (this: Set, value: any): boolean {
  return __Porffor_hashtableLookup(this, value) != -1;
};

export const __Set_prototype_add = function (this: Set, value: any): this {
  __Porffor_hashtableSet(this, value, undefined);
  return this;
};

export const __Set_prototype_delete = function (this: Set, value: any): boolean {
  return __Porffor_hashtableDelete(this, value);
};

export const __Set_prototype_clear = function (this: Set): void {
  __Porffor_hashtableClear(this);
};

export const __Set_prototype_forEach = function (this: Set, callbackFn: any, thisArg: any = undefined): void {
  if (typeof callbackFn != 'function') throw new TypeError('callbackFn is not a function');

  for (const x of this) {
    callbackFn.call(thisArg, x, x, this);
  }
};

export const Set = function (iterable: any): Set {
  if (!new.target) throw new TypeError("Constructor Set requires 'new'");

  const out: Set = __Porffor_hashtableNew(Porffor.TYPES.set, iterable);
  if (new.target !== Set) __Porffor_object_setPrototypeFromConstructor(out, new.target);

  if (iterable != null) {
    let adder: any = __Set_prototype_add;
    // a subclass has its own
    let known: boolean = new.target === Set;
    if (known) known = __Porffor_hashtableAdds(Porffor.TYPES.set, 'add', adder);
    if (!known) {
      adder = __Porffor_object_get(out, 'add');
      if (typeof adder != 'function') throw new TypeError('Set.prototype.add is not a function');
    }

    if (adder === __Set_prototype_add) if (__Porffor_iterator_inPlace(Porffor.type(iterable))) {
      if (Porffor.type(iterable) == Porffor.TYPES.set) {
        __Porffor_hashtableCopy(out, iterable);
        return out;
      }

      if (Porffor.type(iterable) == Porffor.TYPES.array) {
        for (let i: i32 = 0; (i = __Porffor_hashtableFill(out, iterable, i)) < (iterable as any[]).length; i++) {
          __Porffor_hashtableSet(out, iterable[i], undefined);
        }
        return out;
      }
    }

    for (const x of iterable) {
      if (adder === __Set_prototype_add) Porffor.callThis(__Set_prototype_add, out, x);
        else adder.call(out, x);
    }
  }

  return out;
};

export const __Set_prototype_entries = function (this: Set): __Porffor_SetIterator {
  return __Porffor_SetIterator_new(this, 3);
};

// finds has, keys and size of sets or maps and next of their iterators, tells like porf_set_how
export const __Porffor_set_learn = (map: i32, own: i32): i32 => {
  let type: i32 = Porffor.TYPES.set;
  let iterated: i32 = Porffor.TYPES.__porffor_setiterator;
  let has: any = __Set_prototype_has;
  let keys: any = __Set_prototype_values;
  let size: any = __Set_prototype_size$get;
  let next: any = __Porffor_SetIterator_prototype_next;
  if (Porffor.comptime.flag`hasType.map`) {
    if (map != 0) {
      type = Porffor.TYPES.map;
      iterated = Porffor.TYPES.__porffor_mapiterator;
      has = __Map_prototype_has;
      keys = __Map_prototype_keys;
      size = __Map_prototype_size$get;
      next = __Porffor_MapIterator_prototype_next;
    }
  }

  const proto: any = __Porffor_object_getHiddenPrototype(type);
  const iterators: any = __Porffor_object_getHiddenPrototype(iterated);
  let hasSlot: i32 = __Porffor_object_methodSlot(proto, 'has');
  const keysSlot: i32 = __Porffor_object_methodSlot(proto, 'keys');
  let nextSlot: i32 = __Porffor_object_methodSlot(iterators, 'next');
  // one that is left early has its return called
  if (!__Porffor_object_icFlagChain(iterators) || 'return' in iterators) nextSlot = 0;
  const sizeSlot: i32 = __Porffor_object_find(proto, 'size', __Porffor_object_hash('size'));
  if (sizeSlot == 0) hasSlot = 0;
    else if ((__Porffor_object_slotFlags(proto, sizeSlot - 1) & 0b0001) == 0) hasSlot = 0;
    else if (Porffor.IR.ptr(__Porffor_object_slotGetter(proto, sizeSlot - 1)) != Porffor.IR.ptr(size)) hasSlot = 0;

  __Porffor_set_keep(map, 1, proto, hasSlot, has);
  __Porffor_set_keep(map, 3, proto, keysSlot, keys);
  __Porffor_set_keep(map, 5, iterators, nextSlot, next);
  const epoch: i32 = __Porffor_object_icEpoch() + 1;
  let how: i32 = 0;
  Porffor.c`porf_set_methods[${map}][0] = (u32)${epoch}; ${how} = porf_set_how(${map}, (u32)${epoch}, ${own});`;
  return how;
};

export const __Porffor_set_keep = (map: i32, k: i32, own: any, slot: i32, method: any): void => {
  const at: i32 = slot == 0 ? 0 : __Porffor_object_valueAt(Porffor.IR.loadI32(own, 12), slot - 1);
  const f: i32 = Porffor.IR.ptr(method);
  Porffor.c`{ u32* const e = porf_set_methods[${map}] + ${k}; e[0] = (u32)${at}; e[1] = (u32)${f}; }`;
};

// GetSetRecord(obj) as [ set, size, has, keys ], 0 for a set or map when nobody notices that it is looked into directly
export const __Porffor_set_record = (obj: any): any[] => {
  if (!Porffor.object.isObject(obj)) throw new TypeError('Set method argument is not an object');

  const direct: any[] = 0 as i32;
  const type: i32 = Porffor.type(obj);
  const map: i32 = type == Porffor.TYPES.map ? 1 : 0;
  let how: i32 = 0;
  if (Porffor.fastOr(map != 0, type == Porffor.TYPES.set)) {
    const own: i32 = __Porffor_object_hasUnderlying(obj);
    const epoch: i32 = __Porffor_object_icEpoch() + 1;
    Porffor.c`${how} = porf_set_how(${map}, (u32)${epoch}, ${own});`;
    if (how < 0) how = __Porffor_set_learn(map, own);
    if (how == 2) return direct;
  }

  const numSize: number = ecma262.ToNumber(obj.size);
  if (Number.isNaN(numSize)) throw new TypeError('Set-like size is NaN');
  const intSize: number = ecma262.ToIntegerOrInfinity(numSize);
  if (intSize < 0) throw new RangeError('Set-like size is negative');

  const has: any = obj.has;
  if (typeof has != 'function') throw new TypeError('Set-like has is not a function');
  const keys: any = obj.keys;
  if (typeof keys != 'function') throw new TypeError('Set-like keys is not a function');
  if (how == 1) {
    // reading these can have changed the iterators
    const epoch: i32 = __Porffor_object_icEpoch() + 1;
    const hasPtr: i32 = Porffor.IR.ptr(has);
    const keysPtr: i32 = Porffor.IR.ptr(keys);
    const table: i32 = Porffor.IR.ptr(obj);
    Porffor.c`${how} = porf_set_how(${map}, (u32)${epoch}, 1) == 1 && porf_set_methods[${map}][2] == (u32)${hasPtr} && porf_set_methods[${map}][4] == (u32)${keysPtr} && ${intSize} == (f64)porf_table_live((u32)${table});`;
    if (how != 0) return direct;
  }

  const out: any[] = Porffor.array.new(4);
  out[0] = obj;
  out[1] = intSize;
  out[2] = has;
  out[3] = keys;
  return out;
};

// GetIteratorFromMethod(set, keys) as [ iterator, next ]
export const __Porffor_set_keysIterator = (rec: any[]): any[] => {
  const iter: any = Porffor.call(rec[3], Porffor.array.new(0), rec[0], undefined);
  if (!Porffor.object.isObject(iter)) throw new TypeError('Set-like keys() result is not an object');

  const out: any[] = Porffor.array.new(2);
  out[0] = iter;
  out[1] = iter.next;
  return out;
};

// IteratorStepValue: [ done, value ] in out, -0 canonicalized to +0
export const __Porffor_set_step = (iter: any[], out: any[]): boolean => {
  const result: any = Porffor.call(iter[1], Porffor.array.new(0), iter[0], undefined);
  if (!Porffor.object.isObject(result)) throw new TypeError('Iterator result is not an object');
  if (result.done) return false;

  let value: any = result.value;
  if (Porffor.fastAnd(Porffor.type(value) == Porffor.TYPES.number, value == 0)) value = 0;
  out[0] = value;
  return true;
};

export const __Porffor_set_has = (rec: any[], x: any): boolean => {
  const args: any[] = Porffor.array.new(1);
  args[0] = x;
  return !!Porffor.call(rec[2], args, rec[0], undefined);
};

export const __Porffor_set_close = (iter: any[]): void => {
  const ret: any = iter[0].return;
  if (ret != null) Porffor.call(ret, Porffor.array.new(0), iter[0], undefined);
};

export const __Porffor_set_copy = (set: Set): Set => {
  const out: Set = __Porffor_hashtableNew(Porffor.TYPES.set, set);
  __Porffor_hashtableCopy(out, set);
  return out;
};

export const __Set_prototype_union = function (this: Set, other: any): Set {
  const rec: any[] = __Porffor_set_record(other);
  if (Porffor.IR.ptr(rec) == 0) return __Porffor_hashtableJoin(this, other, 0);
  const iter: any[] = __Porffor_set_keysIterator(rec);

  const out: Set = __Porffor_set_copy(this);
  const step: any[] = Porffor.array.new(1);
  while (__Porffor_set_step(iter, step)) Porffor.callThis(__Set_prototype_add, out, step[0]);

  return out;
};

export const __Set_prototype_intersection = function (this: Set, other: any): Set {
  const rec: any[] = __Porffor_set_record(other);
  if (Porffor.IR.ptr(rec) == 0) return __Porffor_hashtableJoin(this, other, 1);

  const out: Set = __Porffor_hashtableNew(Porffor.TYPES.set);
  if (Porffor.callThis(__Set_prototype_size$get, this) <= rec[1]) {
    for (const x of this) {
      if (__Porffor_set_has(rec, x)) Porffor.callThis(__Set_prototype_add, out, x);
    }
  } else {
    const iter: any[] = __Porffor_set_keysIterator(rec);
    const step: any[] = Porffor.array.new(1);
    while (__Porffor_set_step(iter, step)) {
      if (Porffor.callThis(__Set_prototype_has, this, step[0])) Porffor.callThis(__Set_prototype_add, out, step[0]);
    }
  }

  return out;
};

export const __Set_prototype_difference = function (this: Set, other: any): Set {
  const rec: any[] = __Porffor_set_record(other);
  if (Porffor.IR.ptr(rec) == 0) return __Porffor_hashtableJoin(this, other, 2);

  const out: Set = __Porffor_set_copy(this);
  if (Porffor.callThis(__Set_prototype_size$get, this) <= rec[1]) {
    for (const x of this) {
      if (__Porffor_set_has(rec, x)) Porffor.callThis(__Set_prototype_delete, out, x);
    }
  } else {
    const iter: any[] = __Porffor_set_keysIterator(rec);
    const step: any[] = Porffor.array.new(1);
    while (__Porffor_set_step(iter, step)) Porffor.callThis(__Set_prototype_delete, out, step[0]);
  }

  return out;
};

export const __Set_prototype_symmetricDifference = function (this: Set, other: any): Set {
  const rec: any[] = __Porffor_set_record(other);
  if (Porffor.IR.ptr(rec) == 0) return __Porffor_hashtableJoin(this, other, 3);
  const iter: any[] = __Porffor_set_keysIterator(rec);

  const out: Set = __Porffor_set_copy(this);
  const step: any[] = Porffor.array.new(1);
  while (__Porffor_set_step(iter, step)) {
    const x: any = step[0];
    if (Porffor.callThis(__Set_prototype_has, this, x)) Porffor.callThis(__Set_prototype_delete, out, x);
      else Porffor.callThis(__Set_prototype_add, out, x);
  }

  return out;
};

export const __Set_prototype_isSubsetOf = function (this: Set, other: any): boolean {
  const rec: any[] = __Porffor_set_record(other);
  if (Porffor.IR.ptr(rec) == 0) return __Porffor_hashtableCovers(this, other, 1);
  if (Porffor.callThis(__Set_prototype_size$get, this) > rec[1]) return false;

  for (const x of this) {
    if (!__Porffor_set_has(rec, x)) return false;
  }

  return true;
};

export const __Set_prototype_isSupersetOf = function (this: Set, other: any): boolean {
  const rec: any[] = __Porffor_set_record(other);
  if (Porffor.IR.ptr(rec) == 0) return __Porffor_hashtableCovers(other, this, 1);
  if (Porffor.callThis(__Set_prototype_size$get, this) < rec[1]) return false;

  const iter: any[] = __Porffor_set_keysIterator(rec);
  const step: any[] = Porffor.array.new(1);
  while (__Porffor_set_step(iter, step)) {
    if (!Porffor.callThis(__Set_prototype_has, this, step[0])) {
      __Porffor_set_close(iter);
      return false;
    }
  }

  return true;
};

export const __Set_prototype_isDisjointFrom = function (this: Set, other: any): boolean {
  const rec: any[] = __Porffor_set_record(other);
  if (Porffor.IR.ptr(rec) == 0) return __Porffor_hashtableCovers(this, other, 0);

  if (Porffor.callThis(__Set_prototype_size$get, this) <= rec[1]) {
    for (const x of this) {
      if (__Porffor_set_has(rec, x)) return false;
    }
  } else {
    const iter: any[] = __Porffor_set_keysIterator(rec);
    const step: any[] = Porffor.array.new(1);
    while (__Porffor_set_step(iter, step)) {
      if (Porffor.callThis(__Set_prototype_has, this, step[0])) {
        __Porffor_set_close(iter);
        return false;
      }
    }
  }

  return true;
};

export const __Set_Symbol_species$get = function (this: any): any {
  return this;
};
