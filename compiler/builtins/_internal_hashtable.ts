// shared ordered hash table core (Map/Set/WeakMap/WeakSet), the work is done by porf_table_* in render.js
// container: { keys array @0, vals array or 0 @4, slots @8, slot count - 8 @12, tombstones @16, first live entry @20,
//   entries of keys @24, entries of vals @28, room for the slots of 6 entries @32 }. 20 is the first entry that may be young in weakmaps
// slots: a byte each, 0 = free, else the upper bits of the hash. then the key index of each, then the hash of each entry
// those in use of a group of eight come first. an entry goes to the next group only when its own is full
// deleted dense entries: all bits set, their slot is free again unless its group was full
// a replaced keys array is for live iterators: its deleted entries, and the new array as its capacity

// an index into replaced keys as one into the current ones
export const __Porffor_hashtableForward = (container: any, keys: any[], index: i32): i32 => {
  const table: i32 = Porffor.IR.ptr(container);
  const from: i32 = Porffor.IR.ptr(keys);
  Porffor.c`${index} = porf_table_forward(${table}, ${from}, ${index});`;
  return index;
};

// -1 when it is not there
export const __Porffor_hashtableLookup = (container: any, key: any): i32 => {
  const table: i32 = Porffor.IR.ptr(container);
  let found: i32 = -1;
  Porffor.c`${found} = porf_table_find_any(${table}, porf_pack(${key}));`;
  return found;
};

export const __Porffor_hashtableSet = (container: any, key: any, value: any): void => {
  const table: i32 = Porffor.IR.ptr(container);
  Porffor.c`porf_table_set_any(${table}, porf_pack(${key}), porf_arr_pack(${value}));`;
};

export const __Porffor_hashtableSetWeak = (container: any, key: any, value: any): void => {
  const table: i32 = Porffor.IR.ptr(container);
  Porffor.c`porf_table_set_weak(${table}, porf_pack(${key}), porf_arr_pack(${value}));`;
};

export const __Porffor_hashtableDelete = (container: any, key: any): boolean => {
  const index: i32 = __Porffor_hashtableLookup(container, key);
  if (index == -1) return false;

  const table: i32 = Porffor.IR.ptr(container);
  Porffor.c`porf_table_drop(${table}, ${index});`;
  return true;
};

export const __Porffor_hashtableClear = (container: any): void => {
  const table: i32 = Porffor.IR.ptr(container);
  Porffor.c`porf_table_clear(${table});`;
};

// from: what it is made from, for its room
export const __Porffor_hashtableNew = (type: i32, from: any = undefined): i32 => {
  let table: i32 = 0;
  Porffor.c`${table} = porf_table_new_from(${type}, porf_pack(${from}));`;
  return table;
};

// all entries of another one of the same type
export const __Porffor_hashtableCopy = (container: any, from: any): void => {
  const table: i32 = Porffor.IR.ptr(container);
  const other: i32 = Porffor.IR.ptr(from);
  Porffor.c`porf_table_copy(${table}, ${other});`;
};

// a new set of what two sets or maps hold: 0 all of it, 1 what both have, 2 what only the first has, 3 what only one of them has
export const __Porffor_hashtableJoin = (container: any, other: any, how: i32): Set => {
  const a: i32 = Porffor.IR.ptr(container);
  const b: i32 = Porffor.IR.ptr(other);
  let table: i32 = 0;
  Porffor.c`${table} = ${how} == 0 ? porf_set_union(${a}, ${b}) : ${how} == 1 ? porf_set_intersection(${a}, ${b}) : ${how} == 2 ? porf_set_difference(${a}, ${b}) : porf_set_symmetric(${a}, ${b});`;
  return table;
};

// whether another one has all it holds, or for has = 0 nothing of it
export const __Porffor_hashtableCovers = (container: any, other: any, has: i32): boolean => {
  const a: i32 = Porffor.IR.ptr(container);
  const b: i32 = Porffor.IR.ptr(other);
  let all: i32 = 0;
  Porffor.c`${all} = ${has} ? porf_set_subset(${a}, ${b}) : porf_set_disjoint(${a}, ${b});`;
  return all;
};

// whether new maps or sets have the language's own set or add, that is looked up only once at every epoch
export const __Porffor_hashtableAdds = (type: i32, key: any, own: any): boolean => {
  const set: i32 = type == Porffor.TYPES.set ? 1 : 0;
  const f: i32 = Porffor.IR.ptr(own);
  let epoch: i32 = __Porffor_object_icEpoch() + 1;
  let is: i32 = 0;
  Porffor.c`${is} = porf_adds(${set}, (u32)${epoch}, ${f});`;
  if (is >= 0) return is;

  const proto: any = __Porffor_object_getHiddenPrototype(type);
  const slot: i32 = __Porffor_object_methodSlot(proto, key);
  const at: i32 = slot == 0 ? 0 : __Porffor_object_valueAt(Porffor.IR.loadI32(proto, 12), slot - 1);
  epoch = __Porffor_object_icEpoch() + 1;
  Porffor.c`{ u32* const e = porf_adders[${set}]; e[0] = (u32)${at}; e[1] = (u32)${epoch}; } ${is} = porf_adds(${set}, (u32)${epoch}, ${f});`;
  return is;
};

// adds what an array holds from an index on, gives where it stopped: the end or an element that isn't simply there
export const __Porffor_hashtableFill = (container: any, from: any[], index: i32): i32 => {
  const table: i32 = Porffor.IR.ptr(container);
  const array: i32 = Porffor.IR.ptr(from);
  Porffor.c`${index} = porf_table_fill(${table}, ${array}, ${index});`;
  return index;
};
