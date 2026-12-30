// shared ordered hash table core (Map/Set/WeakMap/WeakSet), the work is done by porf_table_* in render.js
// container: { keys array @0, vals array or 0 @4, slots @8, slot count - 8 @12, tombstones @16, first live entry @20,
//   entries of keys @24, entries of vals @28, room for the slots of 6 entries @32 }. 20 is the first entry that may be young in weakmaps
// slots: a byte each, 0 = free, else the upper bits of the hash. then the key index of each, then the hash of each entry
// those in use of a group of eight come first. an entry goes to the next group only when its own is full
// deleted dense entries: all bits set, their slot is free again unless its group was full
// the last entry of a replaced keys array is the new array, for live iterators. bit 32 of it: the entry before was live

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

export const __Porffor_hashtableNew = (type: i32): i32 => {
  let table: i32 = 0;
  Porffor.c`${table} = porf_table_new(${type});`;
  return table;
};
