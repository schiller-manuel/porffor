// __memory layout__
// per object (16):
//  size (u16, 2) and capacity (u16, 2), or for dictionaries size (u32, 4)
//  root flags (u8, 1):
//   inextensible - 0b0001
//   raw JSON - 0b0100
//   key index - 0b1000
//   on a cached prototype chain - 0b10000
//   key index stale - 0b100000, or without one: all keys are indexes and entry i is the one of i (see __Porffor_object_arrange)
//   made an object as its prototype - 0b1000000
//   has deleted entries - 0b10000000
//  prototype type (u8, 1)
//  shape (u16, 2): id of the keys (0 = none: a dictionary of entries)
//  prototype (u32, 4)
//  values pointer (u32, 4): a word each, see __Porffor_object_valueAt, or for dictionaries the entries
// dictionaries have entries of 20:
//  key - hash (u32, 4)
//  key - value (u32, 4)
//  value (8, as porf_pack makes it) or accessor pair (u32, 4 each)
//  flags (u8, 1):
//   accessor - 0b0001
//   configurable - 0b0010
//   enumerable - 0b0100
//   writable - 0b1000
//   private - 0b10000, also on deleted entries (null symbols)
//  value - kind (u8, 1): the type of a text that still grows, else 0. of accessors it can be 255
//  key - type (u8, 1)
//  padding (u8, 1): 0xa0 | log2 of the capacity in the first entry, and 0x40 once the object is known to be frozen
// 20-byte stride means the value payload is only 8-aligned every other entry: it needs unaligned loads/stores
// objects with a capacity of 16+ (a power of 2) keep a key index after their entries:
//  capacity * 2 slots of entry index + 1 (0 empty), open addressed by key hash, u16 or u32 past 32768
//  packed in the first 16 of every 20 bytes so the gc, which scans whole entries blocks, reads zero flags/types
//  and no word of an object in place of the value, which would need more entries than there can be

// hash key for hashmap
export const __Porffor_object_hashAvalanche = (hash: i32): i32 => {
  hash = (hash ^ (hash >>> 15)) * 2246822519;
  hash = (hash ^ (hash >>> 13)) * 3266489917;
  return hash ^ (hash >>> 16);
};

export const __Porffor_object_hash = (key: any): i32 => {
  if (Porffor.comptime.flag`hasType.symbol`) {
    if (Porffor.type(key) == Porffor.TYPES.symbol) {
      // symbols are equal by pointer
      let id: i32 = Porffor.IR.ptr(key);
      id = id >>> 3;
      id ^= id >>> 16;
      id *= 0x7feb352d;
      return (id ^ (id >>> 15)) & 0x7fffffff;
    }
  }

  const p: i32 = Porffor.IR.ptr(key);
  const wide: i32 = Porffor.type(key) == Porffor.TYPES.string ? 1 : 0;
  let hash: i32 = 0;
  Porffor.c`${hash} = (i32)porf_key_hash((u32)${p}, ${wide});`;
  return hash;
};

// see porf_hash_step
export const __Porffor_object_hashStep = (hash: i32): i32 => {
  let step: i32 = 0;
  Porffor.c`${step} = (i32)porf_hash_step((u32)${hash});`;
  return step;
};

export const __Porffor_object_writeKey = (ptr: i32, key: any, hash: i32): void => {
  Porffor.IR.storeI32(ptr, 0, hash);

  Porffor.IR.storeI32(ptr, 4, key);
  Porffor.IR.storeU8(ptr, 18, Porffor.type(key));
};

export const __Porffor_object_size = (obj: any): i32 => {
  if (Porffor.IR.loadU16(obj, 6) == 0) return Porffor.IR.loadI32(obj, 0);
  return Porffor.IR.loadU16(obj, 0);
};

// shifts only use the low 5 bits
export const __Porffor_object_entriesCapacity = (entries: i32): i32 => 1 << Porffor.IR.loadU8(entries, 19);

export const __Porffor_object_new = (capacity: i32): object => {
  // an even number fills its block
  capacity = capacity < 2 ? 2 : (capacity + 1) & -2;
  if (capacity <= 8) {
    let small: i32 = 0;
    Porffor.c`${small} = (i32)porf_obj_small((u32)${capacity} << 16, ((u32)${capacity} + 2) << 3, 1u << 16);`;
    return Porffor.as(small, Porffor.TYPES.object);
  }
  const obj: object = Porffor.malloc(16 + capacity * 8);
  Porffor.IR.storeU16(obj, 0, 0);
  Porffor.IR.storeU16(obj, 2, capacity);
  Porffor.IR.storeU8(obj, 4, 0);
  Porffor.IR.storeU16(obj, 6, 1);
  Porffor.IR.storeU8(obj, 5, 0);
  Porffor.IR.storeI32(obj, 8, 0);
  Porffor.IR.storeI32(obj, 12, Porffor.IR.ptr(obj) + 16);
  return obj;
};

export const __Porffor_object_entriesPtr = (obj: any): i32 => {
  return Porffor.IR.loadI32(obj, 12);
};

export const __Porffor_object_valuesMoved = (obj: any, from: i32): void => {
  const owner: i32 = Porffor.IR.ptr(obj);
  Porffor.c`porf_gc_values_moved((u32)${owner}, (u32)${from});`;
};

export const __Porffor_object_ensureCapacity = (obj: any, needed: i32): i32 => {
  const entriesPtr: i32 = Porffor.IR.loadI32(obj, 12);
  if (Porffor.IR.loadU16(obj, 6) != 0) {
    if (needed <= Porffor.IR.loadU16(obj, 2)) return entriesPtr;
    const owner: i32 = Porffor.IR.ptr(obj);
    let values: i32 = 0;
    Porffor.c`${values} = (i32)porf_shape_grow((u32)${owner}, (u32)${needed});`;
    return values;
  }

  let capacity: i32 = __Porffor_object_entriesCapacity(entriesPtr);
  if (needed <= capacity) return entriesPtr;

  if (Porffor.IR.loadU8(obj, 4) & 0b10000000) {
    __Porffor_object_compactEntries(obj);
    if (Porffor.IR.loadI32(obj, 0) * 4 <= capacity * 3) return entriesPtr;
  }
  capacity *= 2;

  const newEntriesPtr: i32 = Porffor.malloc(capacity * 20 + __Porffor_object_indexBytes(capacity));
  Porffor.IR.copy(newEntriesPtr, entriesPtr, Porffor.IR.loadI32(obj, 0) * 20);
  Porffor.IR.storeU8(newEntriesPtr, 19, Porffor.IR.loadU8(entriesPtr, 19) + 1);
  Porffor.IR.storeI32(obj, 12, newEntriesPtr);
  if (capacity >= 16) {
    Porffor.IR.storeU8(obj, 4, Porffor.IR.loadU8(obj, 4) | 0b1000);
    __Porffor_object_rebuildIndex(obj);
  }
  Porffor.IR.gcBarrier(obj, Porffor.TYPES.object);
  __Porffor_object_valuesMoved(obj, entriesPtr);
  return newEntriesPtr;
};

// moves entries over deleted ones
export const __Porffor_object_compactEntries = (obj: any): void => {
  const entriesPtr: i32 = Porffor.IR.loadI32(obj, 12);
  const size: i32 = Porffor.IR.loadI32(obj, 0);
  const padding: i32 = Porffor.IR.loadU8(entriesPtr, 19);
  let live: i32 = 0;
  for (let i: i32 = 0; i < size; i++) {
    const entryPtr: i32 = entriesPtr + i * 20;
    if (__Porffor_object_entryDeleted(entryPtr)) continue;
    if (live != i) Porffor.IR.copy(entriesPtr + live * 20, entryPtr, 20);
    live++;
  }

  // slots past the size stay zero for the gc's whole-block scans
  Porffor.IR.fill(entriesPtr + live * 20, 0, (size - live) * 20);
  Porffor.IR.storeU8(entriesPtr, 19, padding);
  Porffor.IR.storeI32(obj, 0, live);
  const flags: i32 = Porffor.IR.loadU8(obj, 4) & 0b01010111;
  Porffor.IR.storeU8(obj, 4, __Porffor_object_entriesCapacity(entriesPtr) >= 16 ? flags | 0b101000 : flags);
};

// whether all keys of a dictionary are indexes and entry i is the one of i, then none has to be searched
export const __Porffor_object_arranged = (obj: any): boolean => (Porffor.IR.loadU8(obj, 4) & 0b101000) == 0b100000;

// makes it one, with room for index at. false when it has other keys or most entries would be empty
export const __Porffor_object_arrange = (obj: any, at: i32): boolean => {
  const from: i32 = Porffor.IR.loadI32(obj, 12);
  const size: i32 = Porffor.IR.loadI32(obj, 0);
  let end: i32 = 0;
  let live: i32 = 1;
  for (let i: i32 = 0; i < size; i++) {
    const entryPtr: i32 = from + i * 20;
    if (__Porffor_object_entryDeleted(entryPtr)) continue;
    const hash: i32 = Porffor.IR.loadI32(entryPtr, 0);
    if (hash >= 0) return false;
    const index: i32 = hash & 0x7fffffff;
    if (index >= end) end = index + 1;
    live++;
  }
  const last: i32 = at < end ? end - 1 : at;
  if (Porffor.fastAnd(last >= 64, last >= live * 4)) return false;

  const flags: i32 = Porffor.IR.loadU8(obj, 4) & 0b01010111;
  const padding: i32 = Porffor.IR.loadU8(from, 19);
  let logCapacity: i32 = padding & 31;
  if (Porffor.fastAnd(size == 0, last < (1 << logCapacity))) {
    Porffor.IR.storeU8(obj, 4, flags | 0b100000);
    return true;
  }
  while ((1 << logCapacity) <= last) logCapacity++;
  const capacity: i32 = 1 << logCapacity;
  const to: i32 = Porffor.malloc(capacity * 20 + __Porffor_object_indexBytes(capacity));
  Porffor.c`{
    u8* const entries = MEM + (u32)${to};
    const u8* e = MEM + (u32)${from};
    for (const u8* const last = e + (u32)${size} * 20ull; e < last; e += 20) {
      if (!porf_entry_dead(e)) memcpy(entries + (*(const u32*)e & 0x7fffffffu) * 20ull, e, 20);
    }
    for (u32 i = 0; i < (u32)${end}; i++) {
      u8* const d = entries + i * 20ull;
      d[19] = 0;
      if (d[18] == 0) porf_entry_kill(d);
    }
    if (porf_entry_dead(entries)) *(u32*)entries = 0x80000000u;
    entries[19] = (u8)(${padding} & 0xe0 | ${logCapacity});
  }`;
  Porffor.IR.storeU8(obj, 4, flags | (end == live - 1 ? 0b100000 : 0b10100000));
  Porffor.IR.storeI32(obj, 0, end);
  Porffor.IR.storeI32(obj, 12, to);
  Porffor.IR.gcBarrier(obj, Porffor.TYPES.object);
  __Porffor_object_valuesMoved(obj, from);
  return true;
};

// whether a new index gets the entry with its number. a dictionary is only arranged while it's empty or has to grow
export const __Porffor_object_takesPlace = (obj: any, at: i32): boolean => {
  const size: i32 = Porffor.IR.loadI32(obj, 0);
  const capacity: i32 = __Porffor_object_entriesCapacity(Porffor.IR.loadI32(obj, 12));
  if (__Porffor_object_arranged(obj)) {
    if (at >= capacity) if (!__Porffor_object_arrange(obj, at)) {
      __Porffor_object_compactEntries(obj);
      return false;
    }
  } else {
    if (Porffor.fastAnd(size != 0, size < capacity)) return false;
    if (!__Porffor_object_arrange(obj, at)) return false;
  }
  Porffor.c`porf_dict_reach(MEM + porf_jv_ptr(${obj}), (u32)${at});`;
  return true;
};

export const __Porffor_object_entryDeleted = (entryPtr: i32): boolean => Porffor.fastAnd(Porffor.IR.loadI32(entryPtr, 4) == 0, Porffor.IR.loadU8(entryPtr, 18) == Porffor.TYPES.symbol);

// Object.prototype or Array.prototype (flag 0b0010) may have index keys
export const __Porffor_object_indexKeysUsed = (): i32 => {
  let used: i32 = 0;
  Porffor.c`${used} = porf_index_keys;`;
  return used;
};

// shaped objects keep only values, their shape's descriptors hold the keys
// shape node (24):
//  key hash (i32, 4), parent (u16, 2), key count (u16, 2), descriptors (u32, 4), key index (u32, 4, 0 until built),
//  key (u32, 4), flags (u8, 1), key type (u8, 1), kind (u8, 1), room objects that went on from here got to (u8, 1)
//  roots have no key: in place of its type how many outgrow that room, 3 up for each that does, 1 down for each made
// kind: 1 index keys, 2 flags other than plain, 4 own prototype
// roots: 1 empty, 2 object prototypes (keyed by the prototype ptr), 3 other prototypes
// descriptors (shared down a chain, children append): used (u32, 4), capacity (u32, 4), then per key (12):
//  hash (i32, 4), key (u32, 4), flags (u8, 1), key type (u8, 1)
let shapeTable: i32 = 0;
let shapeCount: i32 = 0;
// minor collections skip the first of them, see porf_gc_mark_shapes
let shapeOld: i32 = 0;
// number of roots given to prototypes without a constructor
let plainProtoRoots: i32 = 0;
let shapeCap: i32 = 0;

// transitions in an open addressed table of child ids (u16), keyed by (parent, key hash, flags). 0 until the first is asked for
let shapeHash: i32 = 0;
let shapeHashCap: i32 = 0;

export const __Porffor_object_shapeHashSlot = (shape: i32, hash: i32, flags: i32): i32 => {
  return __Porffor_object_hashAvalanche(hash ^ (shape << 16) ^ (flags << 8)) & (shapeHashCap - 1);
};

// a new table of transitions for every shape but the roots, under half full
export const __Porffor_object_shapeRehash = (): void => {
  do {
    shapeHashCap *= 2;
  } while (shapeCount * 2 > shapeHashCap);
  shapeHash = Porffor.malloc(shapeHashCap * 2);
  for (let i: i32 = 4; i < shapeCount; i++) {
    const base: i32 = shapeTable + i * 24;
    let slot: i32 = __Porffor_object_shapeHashSlot(Porffor.IR.loadU16(base, 4), Porffor.IR.loadI32(base, 0), Porffor.IR.loadU8(base, 20));
    while (Porffor.IR.loadU16(shapeHash + slot * 2, 0) != 0) slot = (slot + 1) & (shapeHashCap - 1);
    Porffor.IR.storeU16(shapeHash + slot * 2, 0, i);
  }
};

// an object with a prototype, whose root shape this is
export const __Porffor_object_newRooted = (proto: any, shape: i32, capacity: i32): object => {
  const root: i32 = shapeTable + shape * 24;
  const outgrew: i32 = Porffor.IR.loadU8(root, 21);
  if (outgrew != 0) Porffor.IR.storeU8(root, 21, outgrew - 1);
  let room: i32 = Porffor.IR.loadU8(root, 23);
  if (room < capacity) {
    room = capacity;
    Porffor.IR.storeU8(root, 23, room);
  }
  const obj: object = __Porffor_object_new(room);
  Porffor.IR.storeU16(obj, 6, shape);
  Porffor.IR.storeI32(obj, 8, proto);
  Porffor.IR.storeU8(obj, 5, Porffor.TYPES.object);
  return obj;
};

// at: a site's cache, the last prototype and its root shape
export const __Porffor_object_newFrom = (proto: any, capacity: i32, at: i32): object => {
  if (Porffor.type(proto) == Porffor.TYPES.object) {
    const of: i32 = Porffor.IR.ptr(proto);
    let shape: i32 = Porffor.IR.loadI32(at, 4);
    if (Porffor.IR.loadI32(at, 0) != of) {
      shape = 0;
      // new doesn't take null for a prototype
      if (of != 0) {
        shape = __Porffor_object_shapeTransition(2, proto, of, 0);
        Porffor.IR.storeI32(at, 0, of);
        Porffor.IR.storeI32(at, 4, shape);
      }
    }
    if (shape != 0) return __Porffor_object_newRooted(proto, shape, capacity);
  }

  const obj: object = __Porffor_object_new(capacity);
  if (Porffor.object.isObject(proto)) __Porffor_object_setPrototype(obj, proto);
  return obj;
};

export const __Porffor_object_shapeDescriptors = (shape: i32): i32 => Porffor.IR.loadI32(shapeTable + shape * 24, 8);

export const __Porffor_object_shapeKey = (shape: i32): i32 => Porffor.IR.loadI32(shapeTable + shape * 24, 16);

export const __Porffor_object_shapeKind = (shape: i32): i32 => Porffor.IR.loadU8(shapeTable + shape * 24, 22);

// child of shape adding key with flags (the prototype for roots 2 and 3), 0 when out of shapes, symbols by pointer
export const __Porffor_object_shapeTransition = (shape: i32, key: any, hash: i32, flags: i32): i32 => {
  let id: i32 = hash;
  if (Porffor.type(key) == Porffor.TYPES.symbol) id = Porffor.IR.ptr(key);
  if (shapeHash == 0) {
    // those of the program's literals are there from the start, see shapeOf in linker.js
    if (shapeTable == 0) {
      shapeCap = 1024;
      shapeCount = 4;
      shapeTable = Porffor.malloc(shapeCap * 24);
      Porffor.c`porf_shapes = (u32)${shapeTable};`;
    }
    shapeHashCap = 2048;
    __Porffor_object_shapeRehash();
  }

  let slot: i32 = __Porffor_object_shapeHashSlot(shape, id, flags);
  while (true) {
    const child: i32 = Porffor.IR.loadU16(shapeHash + slot * 2, 0);
    if (child == 0) break;
    const node: i32 = shapeTable + child * 24;
    if (Porffor.fastAnd(Porffor.IR.loadU16(node, 4) == shape, Porffor.IR.loadI32(node, 0) == id, Porffor.IR.loadU8(node, 20) == flags)) {
      if (Porffor.fastOr(shape == 2, shape == 3, Porffor.IR.loadI32(node, 16) == Porffor.IR.ptr(key))) return child;
      const keyType: i32 = Porffor.IR.loadU8(node, 21);
      if (Porffor.fastAnd(Porffor.type(key) != Porffor.TYPES.symbol, keyType != Porffor.TYPES.symbol)) if (Porffor.strcmp(key, Porffor.as(Porffor.IR.loadI32(node, 16), keyType))) return child;
    }
    slot = (slot + 1) & (shapeHashCap - 1);
  }

  // a site's empty words would fit higher ones, see porf_ic_word
  if (shapeCount >= 65520) return 0;
  // a key whose hash the shape already has makes a dictionary, shapes can't tell them apart
  if (Porffor.fastAnd(shape != 2, shape != 3)) if (__Porffor_object_shapeFind(shape, hash) != 0) return 0;
  // capped so Object.create(obj) can't exhaust shapes
  if (shape == 2) if (Porffor.IR.ptr(key) != 0) if (__Porffor_object_find(key, 'constructor', __Porffor_object_hash('constructor')) == 0) {
    const protoFlags: i32 = Porffor.IR.loadU8(key, 4);
    if (Porffor.fastAnd(plainProtoRoots >= 512, (protoFlags & 0b1000000) == 0)) {
      Porffor.IR.storeU8(key, 4, protoFlags | 0b1000000);
      return 0;
    }
    if (plainProtoRoots >= 2048) return 0;
    plainProtoRoots++;
  }
  if (shapeCount >= shapeCap) {
    shapeCap = shapeCap < 512 ? 1024 : shapeCap * 2;
    const newTable: i32 = Porffor.malloc(shapeCap * 24);
    Porffor.IR.copy(newTable, shapeTable, shapeCount * 24);
    shapeTable = newTable;
    Porffor.c`porf_shapes = (u32)${newTable};`;
  }

  const parent: i32 = shapeTable + shape * 24;
  const child: i32 = shapeCount++;
  const node: i32 = shapeTable + child * 24;
  Porffor.IR.storeI32(node, 0, id);
  Porffor.IR.storeU16(node, 4, shape);
  Porffor.IR.storeU8(node, 20, flags);
  Porffor.IR.storeU16(shapeHash + slot * 2, 0, child);

  if (Porffor.fastAnd(shape != 2, shape != 3)) {
    const count: i32 = Porffor.IR.loadU16(parent, 6);
    Porffor.IR.storeI32(node, 16, Porffor.IR.ptr(key));
    Porffor.IR.storeU8(node, 21, Porffor.type(key));
    Porffor.IR.storeU16(node, 6, count + 1);
    let kind: i32 = Porffor.IR.loadU8(parent, 22);
    if (hash < 0) kind |= 1;
    if (flags != 0b1110) kind |= 2;
    if ((flags & 0b10000) == 0) if ((flags & ((flags & 0b0001) ? 0b0010 : 0b1010)) != 0) kind |= 8;
    Porffor.IR.storeU8(node, 22, kind);

    // append to the parent's descriptors while they end at it, else copy its prefix
    let desc: i32 = Porffor.IR.loadI32(parent, 8);
    if (Porffor.fastOr(desc == 0, Porffor.IR.loadI32(desc, 0) != count, Porffor.IR.loadI32(desc, 4) == count)) {
      let cap: i32 = count * 2;
      if (cap < 4) cap = 4;
      const newDesc: i32 = Porffor.malloc(8 + cap * 12);
      if (count > 0) Porffor.IR.copy(newDesc + 8, desc + 8, count * 12);
      Porffor.IR.storeI32(newDesc, 4, cap);
      desc = newDesc;
    }

    const d: i32 = desc + 8 + count * 12;
    Porffor.IR.storeI32(d, 0, hash);
    Porffor.IR.storeI32(d, 4, Porffor.IR.ptr(key));
    Porffor.IR.storeU8(d, 8, flags);
    Porffor.IR.storeU8(d, 9, Porffor.type(key));
    Porffor.IR.storeI32(desc, 0, count + 1);
    Porffor.IR.storeI32(node, 8, desc);
    // allocating the descriptors can collect
    if (child < shapeOld) shapeOld = child;
  } else Porffor.IR.storeU8(node, 22, 4);

  if (shapeCount * 2 > shapeHashCap) __Porffor_object_shapeRehash();
  return child;
};

// index + 1 of hash in a shape's keys, 0 if absent, 12+ keys via a lazily built index
export const __Porffor_object_shapeFind = (shape: i32, hash: i32): i32 => {
  // no keys, and no table before the first transition
  if (shape == 1) return 0;
  const node: i32 = shapeTable + shape * 24;
  const count: i32 = Porffor.IR.loadU16(node, 6);
  if (count >= 12) return __Porffor_object_shapeFindIndexed(node, count, hash);
  const desc: i32 = Porffor.IR.loadI32(node, 8) + 8;
  for (let i: i32 = 0; i < count; i++) {
    if (Porffor.IR.loadI32(desc + i * 12, 0) == hash) return i + 1;
  }
  return 0;
};

export const __Porffor_object_shapeFindIndexed = (node: i32, count: i32, hash: i32): i32 => {
  const desc: i32 = Porffor.IR.loadI32(node, 8);
  let index: i32 = Porffor.IR.loadI32(node, 12);
  let mask: i32 = 32;
  while (mask < count * 2) mask *= 2;
  mask -= 1;
  if (index == 0) {
    index = Porffor.malloc((mask + 1) * 2);
    const id: i32 = (node - shapeTable) / 24;
    if (id < shapeOld) shapeOld = id;
    for (let i: i32 = 0; i < count; i++) {
      const own: i32 = Porffor.IR.loadI32(desc + 8 + i * 12, 0);
      let s: i32 = own & mask;
      while (Porffor.IR.loadU16(index + s * 2, 0) != 0) s = (s + __Porffor_object_hashStep(own)) & mask;
      Porffor.IR.storeU16(index + s * 2, 0, i + 1);
    }
    Porffor.IR.storeI32(node, 12, index);
  }

  let s: i32 = hash & mask;
  while (true) {
    const i: i32 = Porffor.IR.loadU16(index + s * 2, 0);
    if (i == 0) return 0;
    if (Porffor.IR.loadI32(desc + 8 + (i - 1) * 12, 0) == hash) return i;
    s = (s + __Porffor_object_hashStep(hash)) & mask;
  }
};

// values: a word each as porf_pack makes it. of accessors it has type 255 and the address of their getter and setter (u32 each)
export const __Porffor_object_valueAt = (values: i32, i: i32): i32 => values + i * 8;
export const __Porffor_object_valueRead = (values: i32, i: i32): any => {
  let out: any;
  Porffor.c`${out} = (jsval){ ((const jsbits*)(MEM + (u32)${values}))[(u32)${i}] };`;
  return out;
};
export const __Porffor_object_valueWrite = (values: i32, i: i32, value: any): void => {
  Porffor.c`((jsbits*)(MEM + (u32)${values}))[(u32)${i}] = porf_pack(${value});`;
};

// to 20 byte entries (shape 0), for anything shapes do not describe
export const __Porffor_object_dictionary = (obj: any): void => {
  const shape: i32 = Porffor.IR.loadU16(obj, 6);
  if (shape == 0) return;
  __Porffor_object_icInvalidate(obj);

  const size: i32 = Porffor.IR.loadU16(obj, 0);
  const desc: i32 = __Porffor_object_shapeDescriptors(shape);
  const entries: i32 = __Porffor_object_valuesToEntries(obj);
  for (let i: i32 = 0; i < size; i++) {
    const entryPtr: i32 = entries + i * 20;
    const d: i32 = desc + 8 + i * 12;
    Porffor.IR.storeI32(entryPtr, 0, Porffor.IR.loadI32(d, 0));
    Porffor.IR.storeI32(entryPtr, 4, Porffor.IR.loadI32(d, 4));
    Porffor.IR.storeU8(entryPtr, 16, Porffor.IR.loadU8(d, 8));
    Porffor.IR.storeU8(entryPtr, 18, Porffor.IR.loadU8(d, 9));
  }
  Porffor.IR.gcBarrier(obj, Porffor.TYPES.object);
};

// shaped values to entries without keys or flags, which the caller writes before its gc barrier
export const __Porffor_object_valuesToEntries = (obj: any): i32 => {
  const size: i32 = Porffor.IR.loadU16(obj, 0);
  const values: i32 = Porffor.IR.loadI32(obj, 12);
  let logCapacity: i32 = 2;
  while ((1 << logCapacity) < size) logCapacity++;
  const capacity: i32 = 1 << logCapacity;

  const entries: i32 = Porffor.malloc(capacity * 20 + __Porffor_object_indexBytes(capacity));
  Porffor.IR.storeU8(entries, 19, 0xa0 | logCapacity);
  for (let i: i32 = 0; i < size; i++) {
    const entryPtr: i32 = entries + i * 20;
    Porffor.c`const jsbits b = ((const jsbits*)(MEM + (u32)${values}))[(u32)${i}];
    u8* const e = MEM + (u32)${entryPtr};
    if (PORF_IS(b, 255)) {
      // they have both themselves
      memcpy(e + 8, MEM + (u32)b, 8);
      e[17] = 255;
    } else {
      porf_store_un_u64(e + 8, b);
      e[17] = 0;
    }`;
  }

  Porffor.IR.storeI32(obj, 0, size);
  Porffor.IR.storeI32(obj, 12, entries);
  Porffor.IR.storeU16(obj, 6, 0);
  if (capacity >= 16) Porffor.IR.storeU8(obj, 4, Porffor.IR.loadU8(obj, 4) | 0b101000);
  __Porffor_object_valuesMoved(obj, values);
  return entries;
};

// slot index + 1 of a key in either layout, 0 if absent
export const __Porffor_object_find = (obj: any, key: any, hash: i32): i32 => {
  if (Porffor.IR.ptr(obj) == 0) return 0;
  const shape: i32 = Porffor.IR.loadU16(obj, 6);
  if (shape == 0) {
    const entryPtr: i32 = __Porffor_object_lookupEntry(obj, key, hash);
    if (entryPtr == 0) return 0;
    return (entryPtr - Porffor.IR.loadI32(obj, 12)) / 20 + 1;
  }

  if (Porffor.comptime.flag`hasType.symbol`) {
    if (Porffor.type(key) == Porffor.TYPES.symbol) {
      const i: i32 = __Porffor_object_shapeFind(shape, hash);
      if (i != 0) if (Porffor.IR.loadI32(__Porffor_object_shapeDescriptors(shape) + 8 + (i - 1) * 12, 4) != Porffor.IR.ptr(key)) return 0;
      return i;
    }
  }
  // shapes find keys by hash, which another key can share (no shape holds both)
  const i: i32 = __Porffor_object_shapeFind(shape, hash);
  if (i != 0) {
    const d: i32 = __Porffor_object_shapeDescriptors(shape) + 8 + (i - 1) * 12;
    if (Porffor.IR.loadI32(d, 4) != Porffor.IR.ptr(key)) {
      if (Porffor.IR.loadU8(d, 9) == Porffor.TYPES.symbol) return 0;
      if (!Porffor.strcmp(key, Porffor.as(Porffor.IR.loadI32(d, 4), Porffor.IR.loadU8(d, 9)))) return 0;
    }
  }
  return i;
};

export const __Porffor_object_slotFlags = (obj: any, i: i32): i32 => {
  const shape: i32 = Porffor.IR.loadU16(obj, 6);
  if (shape == 0) return Porffor.IR.loadU8(Porffor.IR.loadI32(obj, 12) + i * 20, 16);
  return Porffor.IR.loadU8(__Porffor_object_shapeDescriptors(shape) + 8 + i * 12, 8);
};

export const __Porffor_object_slotHash = (obj: any, i: i32): i32 => {
  const shape: i32 = Porffor.IR.loadU16(obj, 6);
  if (shape == 0) return Porffor.IR.loadI32(Porffor.IR.loadI32(obj, 12) + i * 20, 0);
  return Porffor.IR.loadI32(__Porffor_object_shapeDescriptors(shape) + 8 + i * 12, 0);
};

// the text of an index from porf_index_put, nobody needed it before
export const __Porffor_object_indexKey = (obj: any, entryPtr: i32): any => {
  const index: i32 = Porffor.IR.loadI32(entryPtr, 4);
  let key: any = undefined;
  Porffor.c`${key} = porf_num_to_str((f64)${index});`;
  Porffor.IR.storeI32(entryPtr, 4, key);
  Porffor.IR.storeU8(entryPtr, 18, Porffor.type(key));
  Porffor.IR.gcBarrierValue(obj, Porffor.TYPES.object, key);
  return key;
};

export const __Porffor_object_slotKey = (obj: any, i: i32): any => {
  const shape: i32 = Porffor.IR.loadU16(obj, 6);
  if (shape == 0) {
    const entryPtr: i32 = Porffor.IR.loadI32(obj, 12) + i * 20;
    if (Porffor.IR.loadU8(entryPtr, 18) == Porffor.TYPES.number) return __Porffor_object_indexKey(obj, entryPtr);
    return Porffor.as(Porffor.IR.loadI32(entryPtr, 4), Porffor.IR.loadU8(entryPtr, 18));
  }
  const d: i32 = __Porffor_object_shapeDescriptors(shape) + 8 + i * 12;
  return Porffor.as(Porffor.IR.loadI32(d, 4), Porffor.IR.loadU8(d, 9));
};

// where the getter and setter of an accessor are
export const __Porffor_object_slotPtr = (obj: any, i: i32): i32 => {
  if (Porffor.IR.loadU16(obj, 6) == 0) return Porffor.IR.loadI32(obj, 12) + i * 20 + 8;
  return Porffor.IR.loadI32(__Porffor_object_valueAt(Porffor.IR.loadI32(obj, 12), i), 0);
};

export const __Porffor_object_slotValue = (obj: any, i: i32): any => {
  if (Porffor.IR.loadU16(obj, 6) == 0) return __Porffor_object_readValue(Porffor.IR.loadI32(obj, 12) + i * 20);
  const values: i32 = Porffor.IR.loadI32(obj, 12);
  return __Porffor_object_valueRead(values, i);
};


export const __Porffor_rope_flat = (value: any): any => {
  if (Porffor.type(value) != Porffor.TYPES.__porffor_rope) return value;
  let out: any = value;
  Porffor.c`${out} = porf_rope_flat(${value});`;
  return out;
};

// string a + b, may extend a in place: strseal before it escapes
export const __Porffor_strappend = (a: any, b: any): any => {
  let out: any = a;
  Porffor.c`${out} = porf_str_append(${a}, ${b});`;
  return out;
};

export const __Porffor_strseal = (a: any): any => {
  Porffor.c`porf_str_seal(${a});`;
  return a;
};

// obj[key] += b: strings may become or extend ropes, which only own data properties keep
export const __Porffor_rope_add = (a: any, b: any): any => {
  if ((Porffor.type(b) | 0b10000000) == Porffor.TYPES.bytestring) {
    let out: any = a;
    Porffor.c`${out} = porf_rope_add(${a}, ${b});`;
    return out;
  }
  return __Porffor_add(__Porffor_rope_flat(a), b);
};

// what an entry holds, a rope as it is
export const __Porffor_object_entryValue = (entryPtr: i32): any => {
  let out: any;
  Porffor.c`${out} = porf_entry_value(MEM + (u32)${entryPtr});`;
  return out;
};

export const __Porffor_object_entryWrite = (entryPtr: i32, value: any): void => {
  Porffor.c`u8* const e = MEM + (u32)${entryPtr};
  porf_store_un_u64(e + 8, porf_pack(${value}));
  e[17] = porf_jv_is(${value}, 58) ? 58 : 0;`;
};

// a dictionary's rope as stored, shaped objects never hold one so they take the inline cache
export const __Porffor_object_getAppend = (obj: any, key: any, hash: i32, ic: i32): any => {
  if (Porffor.fastAnd(Porffor.type(obj) == Porffor.TYPES.object, Porffor.IR.ptr(obj) != 0) && Porffor.IR.loadU16(obj, 6) == 0) {
    const slot: i32 = __Porffor_object_find(obj, key, hash);
    const entryPtr: i32 = Porffor.IR.loadI32(obj, 12) + (slot - 1) * 20;
    if (slot != 0 && (Porffor.IR.loadU8(entryPtr, 16) & 0b0001) == 0) return __Porffor_object_entryValue(entryPtr);
  }
  if (ic != 0) return __Porffor_object_get_ic(obj, Porffor.IR.ptr(key), ic);
  return __Porffor_object_get_withHash(obj, key, hash);
};

export const __Porffor_object_setAppend = (obj: any, key: any, hash: i32, value: any, strict: i32): any => {
  if (Porffor.fastAnd(Porffor.type(obj) == Porffor.TYPES.object, Porffor.IR.ptr(obj) != 0)) {
    const slot: i32 = __Porffor_object_find(obj, key, hash);
    if (Porffor.fastAnd(slot != 0, (__Porffor_object_slotFlags(obj, slot - 1) & 0b1001) == 0b1000)) {
      // only dictionaries hold ropes, so shaped reads and inline caches never check
      __Porffor_object_dictionary(obj);
      __Porffor_object_slotWrite(obj, slot - 1, value);
      return value;
    }
  }
  value = __Porffor_rope_flat(value);
  if (Porffor.type(obj) != Porffor.TYPES.object) {
    // the key can be an index
    if (strict) return __Porffor_object_setStrict(obj, key, value);
    return __Porffor_object_set(obj, key, value);
  }
  if (strict) return __Porffor_object_setStrict_withHash(obj, key, value, hash);
  return __Porffor_object_set_withHash(obj, key, value, hash);
};

export const __Porffor_object_slotWrite = (obj: any, i: i32, value: any): void => {
  if (Porffor.IR.loadU16(obj, 6) == 0) {
    const entryPtr: i32 = Porffor.IR.loadI32(obj, 12) + i * 20;
    __Porffor_object_entryWrite(entryPtr, value);
  } else {
    const values: i32 = Porffor.IR.loadI32(obj, 12);
    __Porffor_object_valueWrite(values, i, value);
  }
  Porffor.IR.gcBarrierValue(obj, Porffor.TYPES.object, value);
};

export const __Porffor_object_slotGetter = (obj: any, i: i32): Function|undefined => {
  const out: Function = Porffor.IR.loadI32(__Porffor_object_slotPtr(obj, i), 0);
  if (Porffor.IR.ptr(out) == 0) return undefined;
  return out;
};

export const __Porffor_object_slotSetter = (obj: any, i: i32): Function|undefined => {
  const out: Function = Porffor.IR.loadI32(__Porffor_object_slotPtr(obj, i), 4);
  if (Porffor.IR.ptr(out) == 0) return undefined;
  return out;
};

export const __Porffor_object_slotRead = (obj: any, i: i32, receiver: any): any => {
  if (__Porffor_object_slotFlags(obj, i) & 0b0001) {
    const get: Function = __Porffor_object_slotGetter(obj, i);
    if (Porffor.IR.ptr(get) == 0) return undefined;
    return Porffor.callThis(get, receiver);
  }
  return __Porffor_object_slotValue(obj, i);
};

// bumped when a cached prototype changes
let icEpoch: i32 = 0;

// of the key asked for last (see porf_key_slots): whether it was known, also not to be up the prototype chain
let keyCacheHit: i32 = 0;
let keyCacheAbsent: i32 = 0;
// index + 1 with flags << 16, 0 when absent, -1 for dictionaries and other keys
export const __Porffor_object_keyIndex = (obj: any, key: any): i32 => {
  const shape: i32 = Porffor.IR.loadU16(obj, 6);
  if (shape == 0) return -1;
  if (Porffor.fastAnd((Porffor.type(key) | 0b10000000) != Porffor.TYPES.bytestring, Porffor.type(key) != Porffor.TYPES.symbol)) return -1;

  let known: i32 = -1;
  Porffor.c`{
    const porf_key_slot* const s = porf_key_known(porf_key_bits(${key}), (u32)${shape});
    if (s != NULL) ${known} = s->found == PORF_KEY_LACKING && s->epoch != (u32)${icEpoch} ? 0 : (i32)s->found;
  }`;
  if (known == -1) return __Porffor_object_keyIndexNew(obj, key, shape);
  keyCacheHit = 1;
  keyCacheAbsent = known & 0xc0000000;
  return keyCacheAbsent != 0 ? 0 : known;
};

export const __Porffor_object_keyIndexNew = (obj: any, key: any, shape: i32): i32 => {
  keyCacheHit = 0;
  const hash: i32 = __Porffor_object_hash(key);
  let found: i32 = __Porffor_object_find(obj, key, hash);
  let none: i32 = 0;
  if (found != 0) found |= __Porffor_object_slotFlags(obj, found - 1) << 16;
  else if (Porffor.IR.loadI32(obj, 8) == 0) {
    none = Porffor.IR.loadU8(obj, 5);
    Porffor.c`${none} = ${none} != 0 || porf_root_lacks((u32)${hash});`;
    // new, but known not to be there
    if (none) {
      keyCacheHit = 2;
      keyCacheAbsent = 1;
    }
  }
  Porffor.c`
    if (${none}) porf_keys_none = 1;
    porf_key_learn(porf_key_bits(${key}), (u32)${shape}, ${none} ? PORF_KEY_NONE : (u32)${found});`;
  return found;
};

export const __Porffor_object_knownEntry = (obj: any, key: any): i32 => {
  if (Porffor.IR.loadU16(obj, 6) != 0) return 0;
  let entryPtr: i32 = 0;
  Porffor.c`{
    const u8* const e = porf_key_entry(porf_jv_ptr(${obj}), porf_pack(${key}));
    if (e != NULL) ${entryPtr} = (i32)(e - MEM);
  }`;
  return entryPtr;
};
export const __Porffor_object_learnEntry = (obj: any, key: any, i: i32): void => {
  Porffor.c`porf_key_hinted(porf_jv_ptr(${obj}), porf_pack(${key}), (u32)${i});`;
};

export const __Porffor_object_keySeen = (): boolean => keyCacheHit == 1;

export const __Porffor_object_knownAbsent = (obj: any): boolean => {
  const proto: i32 = Porffor.IR.loadI32(obj, 8);
  if (keyCacheHit == 0) return false;
  return Porffor.fastAnd(keyCacheAbsent != 0, Porffor.fastOr(proto == 0, (Porffor.IR.loadU8(proto, 4) & 0b10000) != 0));
};

export const __Porffor_object_learnAbsent = (obj: any, key: any): void => {
  const shape: i32 = Porffor.IR.loadU16(obj, 6);
  if (shape == 0) return;
  if (!__Porffor_object_icFlagChain(obj)) return;
  Porffor.c`{
    porf_key_slot* const s = porf_key_absent(porf_key_bits(${key}), (u32)${shape}, (u32)${icEpoch});
    if (s->found != PORF_KEY_NONE) s->found = PORF_KEY_LACKING;
  }`;
};

export const __Porffor_object_appendKnown = (obj: any, key: any, value: any): boolean => {
  const shape: i32 = Porffor.IR.loadU16(obj, 6);
  let next: i32 = 0;
  Porffor.c`{
    const porf_key_slot* const s = porf_key_known(porf_key_bits(${key}), (u32)${shape});
    if (s != NULL && (s->found == PORF_KEY_NONE || s->epoch == (u32)${icEpoch})) ${next} = s->next;
  }`;
  if (Porffor.fastOr(next == 0, Porffor.IR.loadU8(obj, 4) != 0)) return false;
  const proto: i32 = Porffor.IR.loadI32(obj, 8);
  if (proto != 0) if ((Porffor.IR.loadU8(proto, 4) & 0b10000) == 0) return false;

  const size: i32 = Porffor.IR.loadU16(obj, 0);
  const values: i32 = __Porffor_object_ensureCapacity(obj, size + 1);
  __Porffor_object_valueWrite(values, size, value);
  Porffor.IR.storeU16(obj, 0, size + 1);
  Porffor.IR.storeU16(obj, 6, next);
  Porffor.IR.gcBarrierValue(obj, Porffor.TYPES.object, value);
  return true;
};
export const __Porffor_object_appendLearn = (obj: any, key: any, hash: i32, shape: i32, size: i32): void => {
  const next: i32 = Porffor.IR.loadU16(obj, 6);
  if (Porffor.fastOr(next == 0, Porffor.IR.loadU16(obj, 0) != size + 1)) return;
  if (__Porffor_object_find(obj, key, hash) != size + 1) return;
  if ((__Porffor_object_slotFlags(obj, size) & 0b1111) != 0b1110) return;
  if (!__Porffor_object_icFlagLacking(obj, key, hash)) return;

  Porffor.c`porf_key_absent(porf_key_bits(${key}), (u32)${shape}, (u32)${icEpoch})->next = (u16)${next};`;
};

// program names are few, they can't make too many shapes
let namedKey: boolean = false;
// adds an absent key with flags, returns its index (the caller writes the value or accessor pair)
export const __Porffor_object_add = (obj: any, key: any, hash: i32, flags: i32): i32 => {
  __Porffor_object_icInvalidate(obj);
  if (Porffor.IR.loadU8(obj, 4) & 0b0010) {
    if (Porffor.fastAnd(Porffor.IR.loadU8(obj, 5) != 0, Porffor.IR.loadI32(obj, 8) == 0)) Porffor.c`porf_root_add((u32)${hash});`; // Object.prototype
    const keyType: i32 = Porffor.type(key);
    if (Porffor.fastOr(keyType == Porffor.TYPES.string, keyType == Porffor.TYPES.bytestring)) {
      const keyPtr: i32 = Porffor.IR.ptr(key);
      if (Porffor.IR.loadI32(keyPtr, 0) > 0) {
        let c: i32 = Porffor.IR.loadU8(keyPtr, 4);
        if (keyType == Porffor.TYPES.string) c = Porffor.IR.loadU16(keyPtr, 4);
        if (Porffor.fastAnd(c >= 48, c <= 57)) Porffor.c`porf_index_keys = 1;`;
      }
    }
  }

  const size: i32 = __Porffor_object_size(obj);
  const shape: i32 = Porffor.IR.loadU16(obj, 6);
  if (shape != 0) {
    // large classes stay shaped, other big objects become dictionaries
    let limit: i32 = 64;
    if (Porffor.fastOr(namedKey, flags == 0b1010)) limit = 2048;
    namedKey = false;
    // so do those with nothing but indexes, their keys come from data
    if (Porffor.fastAnd(hash < 0, flags == 0b1110, limit == 64)) if (size == 0 || Porffor.IR.loadI32(__Porffor_object_shapeDescriptors(shape) + 8, 0) < 0) limit = 0;
    let next: i32 = 0;
    if (size < limit) next = __Porffor_object_shapeTransition(shape, key, hash, flags);
    if (next != 0) {
      const values: i32 = __Porffor_object_ensureCapacity(obj, size + 1);
      __Porffor_object_valueWrite(values, size, undefined);
      Porffor.IR.storeU16(obj, 0, size + 1);
      Porffor.IR.storeU16(obj, 6, next);
      return size;
    }
    __Porffor_object_dictionary(obj);
  }

  let i: i32 = -1;
  if (hash < 0) {
    if (__Porffor_object_takesPlace(obj, hash & 0x7fffffff)) i = hash & 0x7fffffff;
  } else if (__Porffor_object_arranged(obj)) __Porffor_object_compactEntries(obj);
  if (i < 0) {
    __Porffor_object_ensureCapacity(obj, Porffor.IR.loadI32(obj, 0) + 1);
    // may have compacted
    i = Porffor.IR.loadI32(obj, 0);
    Porffor.IR.storeI32(obj, 0, i + 1);
  }
  const entryPtr: i32 = Porffor.IR.loadI32(obj, 12) + i * 20;
  __Porffor_object_writeKey(entryPtr, key, hash);
  __Porffor_object_entryWrite(entryPtr, undefined);
  Porffor.IR.storeU8(entryPtr, 16, flags);
  __Porffor_object_indexAppend(obj, i, hash);
  Porffor.IR.gcBarrierValue(obj, Porffor.TYPES.object, key);
  return i;
};

// other flags for one key (at) or all but private ones, false when no shape has them
export const __Porffor_object_reshape = (obj: any, at: i32, or: i32, and: i32): boolean => {
  const old: i32 = Porffor.IR.loadU16(obj, 6);
  let shape: i32 = 1;
  if (Porffor.IR.loadU8(obj, 5) != Porffor.TYPES.undefined) {
    const proto: any = Porffor.as(Porffor.IR.loadI32(obj, 8), Porffor.IR.loadU8(obj, 5));
    shape = __Porffor_object_shapeTransition(Porffor.type(proto) == Porffor.TYPES.object ? 2 : 3, proto, Porffor.IR.ptr(proto), 0);
  }
  const size: i32 = Porffor.IR.loadU16(obj, 0);
  const desc: i32 = __Porffor_object_shapeDescriptors(old);
  for (let i: i32 = 0; i < size; i++) {
    if (shape == 0) return false;
    const d: i32 = desc + 8 + i * 12;
    let flags: i32 = Porffor.IR.loadU8(d, 8);
    if (at == -1) {
      if ((flags & 0b10000) == 0) flags = (flags | or) & and;
    } else if (i == at) flags = or;
    shape = __Porffor_object_shapeTransition(shape, Porffor.as(Porffor.IR.loadI32(d, 4), Porffor.IR.loadU8(d, 9)), Porffor.IR.loadI32(d, 0), flags);
  }
  if (shape == 0) return false;
  __Porffor_object_icInvalidate(obj);
  Porffor.IR.storeU16(obj, 6, shape);
  return true;
};

export const __Porffor_object_setSlotFlags = (obj: any, i: i32, flags: i32): void => {
  if (Porffor.IR.loadU16(obj, 6) != 0) {
    if (__Porffor_object_slotFlags(obj, i) == flags) return;
    if (__Porffor_object_reshape(obj, i, flags, 0)) return;
    __Porffor_object_dictionary(obj);
  }
  __Porffor_object_icInvalidate(obj);
  Porffor.IR.storeU8(Porffor.IR.loadI32(obj, 12) + i * 20, 16, flags);
};

// object literal sites: values were stored directly, the shape of their keys is cached per site
export const __Porffor_object_literalShape = (obj: any, slot: i32, keys: any[]): void => {
  let shape: i32 = 1;
  for (let i: i32 = 0; i < keys.length; i++) {
    const key: any = keys[i];
    shape = __Porffor_object_shapeTransition(shape, key, __Porffor_object_hash(key), 0b1110);
    if (shape == 0) break;
  }

  if (shape != 0) {
    Porffor.IR.storeI32(slot, 0, shape);
    Porffor.IR.storeU16(obj, 6, shape);
    return;
  }

  // out of shapes: entries from the stored values
  const size: i32 = Porffor.IR.loadU16(obj, 0);
  const entries: i32 = __Porffor_object_valuesToEntries(obj);
  for (let i: i32 = 0; i < size; i++) {
    const entryPtr: i32 = entries + i * 20;
    const key: any = keys[i];
    __Porffor_object_writeKey(entryPtr, key, __Porffor_object_hash(key));
    Porffor.IR.storeU8(entryPtr, 16, 0b1110);
  }
  Porffor.IR.gcBarrier(obj, Porffor.TYPES.object);
};

// bumped by key, accessor or prototype changes to objects flagged as on a cached chain

export const __Porffor_object_icEpoch = (): i32 => icEpoch;

export const __Porffor_object_icBump = (): void => {
  icEpoch += 1;
  Porffor.c`
    porf_gc_count++;
#ifdef PORF_IC_SITES
    porf_ic_forget(1);
#endif`;
};

export const __Porffor_object_icInvalidate = (obj: any): void => {
  if (Porffor.IR.loadU8(obj, 4) & 0b10000) __Porffor_object_icBump();
};

export const __Porffor_object_icFlagProto = (obj: any): void => {
  const flags: i32 = Porffor.IR.loadU8(obj, 4);
  if ((flags & 0b10000) == 0) {
    Porffor.IR.storeU8(obj, 4, flags | 0b10000);
    __Porffor_object_icBump();
  }
};

// slot of a method that only a write can change without moving the epoch, 0 for none
export const __Porffor_object_methodSlot = (own: any, key: any): i32 => {
  __Porffor_object_icFlagProto(own);
  const slot: i32 = __Porffor_object_find(own, key, __Porffor_object_hash(key));
  if (Porffor.fastOr(slot == 0, Porffor.IR.loadU16(own, 6) == 0)) return 0;
  return (__Porffor_object_slotFlags(own, slot - 1) & 0b0001) != 0 ? 0 : slot;
};

// remembers where a method of the language is for porf_method_is: in a slot of own, 0 for one that was replaced, -1 when it's fine that there is none
export const __Porffor_object_keep = (row: i32, k: i32, own: any, slot: i32, method: any): void => {
  const at: i32 = slot > 0 ? __Porffor_object_valueAt(Porffor.IR.loadI32(own, 12), slot - 1) : 0;
  const f: i32 = slot > 0 ? Porffor.IR.ptr(method) : slot < 0 ? 1 : 0;
  Porffor.c`{ u32* const e = porf_methods[${row}] + ${k}; e[0] = (u32)${at}; e[1] = (u32)${f}; }`;
};

// flags every prototype of a plain object, false if the chain has anything but objects
export const __Porffor_object_icFlagChain = (obj: any): boolean => {
  const protoType: i32 = Porffor.IR.loadU8(obj, 5);
  if (Porffor.fastAnd(protoType != Porffor.TYPES.object, protoType != Porffor.TYPES.undefined)) return false;
  let proto: any = protoType == Porffor.TYPES.undefined ? __Object_prototype : Porffor.as(Porffor.IR.loadI32(obj, 8), Porffor.TYPES.object);
  let last: any = proto;
  while (true) {
    if (Porffor.fastOr(Porffor.type(proto) != Porffor.TYPES.object, Porffor.IR.ptr(proto) == 0)) return Porffor.IR.ptr(proto) == 0;
    __Porffor_object_icFlagProto(proto);
    proto = __Porffor_object_getPrototype(proto);
    if (Porffor.type(proto) == Porffor.TYPES.undefined) proto = __Object_prototype;
    if (Porffor.IR.ptr(proto) == Porffor.IR.ptr(last)) return true;
    last = proto;
  }
};

export const __Porffor_object_indexBytes = (capacity: i32): i32 => {
  if (capacity < 16) return 0;
  return capacity > 32768 ? capacity * 10 : capacity * 5;
};

export const __Porffor_object_indexGet = (index: i32, capacity: i32, n: i32): i32 => {
  if (capacity > 32768) return Porffor.IR.loadI32(index + (n >> 2) * 20 + (n & 3) * 4, 0);
  return Porffor.IR.loadU16(index + (n >> 3) * 20 + (n & 7) * 2, 0);
};

export const __Porffor_object_indexInsert = (index: i32, capacity: i32, hash: i32, i: i32): void => {
  const mask: i32 = capacity * 2 - 1;
  let slot: i32 = hash & mask;
  while (true) {
    const other: i32 = __Porffor_object_indexGet(index, capacity, slot);
    // nothing looks for a deleted entry any more
    if (other == 0 || __Porffor_object_entryDeleted(index + (other - 1 - capacity) * 20)) break;
    slot = (slot + __Porffor_object_hashStep(hash)) & mask;
  }
  if (capacity > 32768) Porffor.IR.storeI32(index + (slot >> 2) * 20 + (slot & 3) * 4, 0, i + 1);
    else Porffor.IR.storeU16(index + (slot >> 3) * 20 + (slot & 7) * 2, 0, i + 1);
};

export const __Porffor_object_icFlagLacking = (obj: any, key: any, hash: i32): boolean => {
  if (!__Porffor_object_icFlagChain(obj)) return false;
  if (!__Porffor_object_mayHaveSetter(hash)) return true;
  let proto: any = Porffor.IR.loadU8(obj, 5) == Porffor.TYPES.undefined ? __Object_prototype : Porffor.as(Porffor.IR.loadI32(obj, 8), Porffor.TYPES.object);
  let last: any = proto;
  while (true) {
    if (Porffor.IR.ptr(proto) == 0) return true;
    const at: i32 = __Porffor_object_find(proto, key, hash);
    if (at != 0) return (__Porffor_object_slotFlags(proto, at - 1) & 0b1001) == 0b1000;
    proto = __Porffor_object_getPrototype(proto);
    if (Porffor.type(proto) == Porffor.TYPES.undefined) proto = __Object_prototype;
    if (Porffor.IR.ptr(proto) == Porffor.IR.ptr(last)) return true;
    last = proto;
  }
};


export const __Porffor_object_rebuildIndex = (obj: any): void => {
  const size: i32 = Porffor.IR.loadI32(obj, 0);
  const entriesPtr: i32 = Porffor.IR.loadI32(obj, 12);
  const capacity: i32 = __Porffor_object_entriesCapacity(entriesPtr);
  const index: i32 = entriesPtr + capacity * 20;
  Porffor.IR.fill(index, 0, __Porffor_object_indexBytes(capacity));
  for (let i: i32 = 0; i < size; i++) __Porffor_object_indexInsert(index, capacity, Porffor.IR.loadI32(entriesPtr + i * 20, 0), i);
  Porffor.IR.storeU8(obj, 4, Porffor.IR.loadU8(obj, 4) & 0b11011111);
};

// entry i was just added: index it if the index is current
export const __Porffor_object_indexAppend = (obj: any, i: i32, hash: i32): void => {
  if ((Porffor.IR.loadU8(obj, 4) & 0b101000) != 0b1000) return;
  const entriesPtr: i32 = Porffor.IR.loadI32(obj, 12);
  const capacity: i32 = __Porffor_object_entriesCapacity(entriesPtr);
  __Porffor_object_indexInsert(entriesPtr + capacity * 20, capacity, hash, i);
};

// internal adds (builtin objects, string index props) of an absent key and its value
export const __Porffor_object_fastAdd = (obj: any, key: any, value: any, flags: i32): void => {
  const i: i32 = __Porffor_object_add(obj, key, __Porffor_object_hash(key), flags);
  __Porffor_object_slotWrite(obj, i, value);
};
// one nothing below can be given
export const __Porffor_object_fixedAdd = (obj: any, key: any, value: any, flags: i32): void => {
  __Porffor_object_fastAdd(obj, key, value, flags);
  __Porffor_object_markSetKey(__Porffor_object_hash(key));
};

export const __Porffor_object_readValue = (entryPtr: i32): any => {
  const value: any = __Porffor_object_entryValue(entryPtr);
  if (Porffor.comptime.flag`hasFunc.__Porffor_rope_add`) {
    if (Porffor.type(value) == Porffor.TYPES.__porffor_rope) return __Porffor_rope_flat(value);
  }
  return value;
};

// store underlying (real) objects for hidden types
let underlyingStore: i32 = 0;
let underlyingBuckets: i32 = 0;
let underlyingBucketsCap: i32 = 0;

export const __Porffor_underlyingInsertEntry = (base: i32, index: i32): void => {
  let hash: i32 = Porffor.IR.ptr(Porffor.IR.loadJv(base, 0));
  hash ^= hash >>> 16;
  hash *= 0x7feb352d;
  hash ^= hash >>> 15;
  hash ^= Porffor.IR.loadU8(base, 12);

  let slot: i32 = hash & (underlyingBucketsCap - 1);
  while (true) {
    if (Porffor.IR.loadI32(underlyingBuckets + slot * 4, 0) == 0) {
      Porffor.IR.storeI32(underlyingBuckets + slot * 4, 0, index + 1);
      return;
    }

    slot = (slot + 1) & (underlyingBucketsCap - 1);
  }
};

export const __Porffor_underlyingRebuild = (): void => {
  let len: i32 = Porffor.IR.loadI32(underlyingStore, 0);
  // room to double before inserts rebuild again
  let cap: i32 = 16;
  while (cap * 3 < (len + 1) * 8) cap *= 2;

  underlyingBuckets = Porffor.malloc(cap * 4);
  Porffor.IR.fill(underlyingBuckets, 0, cap * 4);
  underlyingBucketsCap = cap;

  len = Porffor.IR.loadI32(underlyingStore, 0);

  Porffor.c`memset(porf_underlying_seen, 0, sizeof(porf_underlying_seen));`;
  for (let i: i32 = 0; i < len; i++) {
    const base: i32 = underlyingStore + 8 + i * 16;
    __Porffor_underlyingInsertEntry(base, i);
    const type: i32 = Porffor.IR.loadU8(base, 12);
    const ptr: i32 = Porffor.IR.ptr(Porffor.IR.loadJv(base, 0));
    Porffor.c`if (${type} != 6) porf_underlying_seen[((u32)${ptr} >> 4 ^ (u32)${ptr} >> 17) & 8191u] = 1;`;
  }
};

export const __Porffor_object_isTypedArray = (type: i32): boolean => Porffor.fastAnd(type >= Porffor.TYPES.uint8clampedarray, type <= Porffor.TYPES.float64array);

export const __Porffor_object_underlyingPtr = (_obj: any): i32 => {
  const objType: i32 = Porffor.type(_obj);
  // arrays, typed arrays and functions hold theirs
  if (objType == Porffor.TYPES.array) return Porffor.IR.loadI32(_obj, 12);
  if (Porffor.comptime.flag`hasType.typedarray`) {
    if (__Porffor_object_isTypedArray(objType)) return Porffor.IR.loadI32(_obj, 12);
  }
  if (objType == Porffor.TYPES.function) return Porffor.IR.loadI32(_obj, 8);
  if (underlyingStore == 0) return 0;
  let seen: i32 = 0;
  const ptr: i32 = Porffor.IR.ptr(_obj);
  Porffor.c`${seen} = porf_underlying_seen[((u32)${ptr} >> 4 ^ (u32)${ptr} >> 17) & 8191u];`;
  if (seen == 0) return 0;
  if (Porffor.IR.loadI32(underlyingStore, 0) == 0) return 0;
  if (underlyingBuckets == 0) __Porffor_underlyingRebuild();

  let lookupHash: i32 = Porffor.IR.ptr(_obj);
  lookupHash ^= lookupHash >>> 16;
  lookupHash *= 0x7feb352d;
  lookupHash ^= lookupHash >>> 15;
  lookupHash ^= objType;

  let slot: i32 = lookupHash & (underlyingBucketsCap - 1);
  while (true) {
    const entry: i32 = Porffor.IR.loadI32(underlyingBuckets + slot * 4, 0);
    if (entry == 0) return 0;

    const base: i32 = underlyingStore + 8 + (entry - 1) * 16;
    if (Porffor.fastAnd(
      Porffor.IR.ptr(Porffor.IR.loadJv(base, 0)) == Porffor.IR.ptr(_obj),
      Porffor.IR.loadU8(base, 12) == objType
    ))
      return Porffor.IR.loadI32(base, 8);

    slot = (slot + 1) & (underlyingBucketsCap - 1);
  }
};

// these types materialize own props into their underlying object, reads of other types need not create one
export const __Porffor_object_underlyingToRead = (_obj: any, t: i32): any => {
  if (Porffor.fastOr(
    t == Porffor.TYPES.function, t == Porffor.TYPES.regexp,
    Porffor.fastAnd(t >= Porffor.TYPES.error, t <= Porffor.TYPES.suppressederror),
    t == Porffor.TYPES.__porffor_generator, t == Porffor.TYPES.__porffor_asyncgenerator
  )) return __Porffor_object_underlying(_obj);
  return __Porffor_object_underlyingIfAny(_obj);
};

// enough to read all but lastIndex, which is looked at before
export const __Porffor_object_regexOwn = (_obj: any): any => Porffor.IR.loadU8(_obj, 20) == 0 ? null : __Porffor_object_underlying(_obj);

export const __Porffor_object_underlyingIfAny = (_obj: any): any => {
  const objType: i32 = Porffor.type(_obj);
  if (objType == Porffor.TYPES.object) return _obj;
  if (objType <= 0x05) return null;

  const ptr: i32 = __Porffor_object_underlyingPtr(_obj);
  if (ptr == 0) return null;
  return ptr as object;
};

export const __Porffor_object_isStringType = (t: i32): boolean => Porffor.fastOr(t == Porffor.TYPES.string, t == Porffor.TYPES.bytestring, t == Porffor.TYPES.stringobject);

// a string's own chars and length, undefined for other keys
export const __Porffor_string_ownGet = (str: any, key: any): any => {
  const len: i32 = Porffor.IR.loadI32(str, 0);
  const index: i32 = __Porffor_array_propertyKeyIndex(key);
  if (index != -1) {
    if (index >= len) return undefined;
    if (Porffor.type(str) == Porffor.TYPES.bytestring) return (str as bytestring)[index];
    return (str as string)[index];
  }
  if (__Porffor_array_isLengthKey(key)) return len;
  return undefined;
};

export const __Porffor_object_hasUnderlying = (_obj: any): i32 => {
  if (!Porffor.object.maybeUnderlying(_obj)) return 0;
  return __Porffor_object_underlyingPtr(_obj);
};

export const __Porffor_object_coroutinePrototype = (gen: any, underlying: object): void => {
  const callee: any = Porffor.coroutine.callee(gen);
  if (Porffor.type(callee) != Porffor.TYPES.function) return;

  const proto: any = callee.prototype;
  if (Porffor.object.isObject(proto)) Porffor.object.setPrototype(underlying, proto);
};

// regexp lastIndex lives in the header (i32 at 8) until an underlying object holds it as a real prop (header byte 20 set)
export const __Porffor_object_regexLiKey = (_obj: any, key: any): boolean => {
  if (Porffor.IR.loadU8(_obj, 20) != 0) return false;
  if ((Porffor.type(key) | 0b10000000) != Porffor.TYPES.bytestring) return false;
  return Porffor.strcmp(key, 'lastIndex');
};

export const __Porffor_object_regexLiStore = (_obj: any, value: any): boolean => {
  if (Porffor.type(value) != Porffor.TYPES.number) return false;
  const n: number = value;
  if (n != Math.trunc(n)) return false;
  if (Porffor.fastOr(n > 2147483647, n < -2147483648)) return false;
  if (n == 0) if (1 / n < 0) return false;
  const v: i32 = n;
  Porffor.IR.storeI32(_obj, 8, v);
  return true;
};

let arrayRoot: i32 = 0;
export const __Porffor_object_underlyingOfArray = (arr: any): any => {
  const underlying: object = __Porffor_object_new(4);
  const len: i32 = Porffor.IR.loadI32(arr, 0);
  if (arrayRoot != 0) {
    const values: i32 = Porffor.IR.loadI32(underlying, 12);
    const value: any = len;
    __Porffor_object_valueWrite(values, 0, value);
    Porffor.IR.storeU16(underlying, 0, 1);
    Porffor.IR.storeU16(underlying, 6, arrayRoot);
  } else {
    __Porffor_object_fastAdd(underlying, 'length', len, 0b1000);
    arrayRoot = Porffor.IR.loadU16(underlying, 6);
  }
  Porffor.IR.storeI32(arr, 12, Porffor.IR.ptr(underlying));
  Porffor.IR.gcBarrier(arr, Porffor.TYPES.array);
  const type: i32 = Porffor.TYPES.array;
  Porffor.c`porf_own_props[${type}] = 1;`;
  return underlying;
};

// published before anything else can allocate
export const __Porffor_object_underlyingOfFunction = (func: any, underlying: any): any => {
  Porffor.IR.storeI32(func, 8, Porffor.IR.ptr(underlying));
  Porffor.IR.gcBarrier(func, Porffor.TYPES.function);
  if (Porffor.comptime.flag`hasFunc.__Function_prototype_bind`) {
    if (__Porffor_function_targetOf(func) !== undefined) {
      __Porffor_function_boundNames(func, underlying);
      return underlying;
    }
  }
  __Porffor_object_fastAdd(underlying, 'length', __Porffor_funcLut_length(func), 0b0010);
  __Porffor_object_fastAdd(underlying, 'name', __Porffor_funcLut_name(func), 0b0010);
  // these have no prototype property
  if (Porffor.comptime.flag`hasFunc.__Porffor_function_isBound`) {
    if (__Porffor_function_isBound(func)) return underlying;
  }

  if (ecma262.IsConstructor(func)) { // constructor
    const proto: object = __Porffor_object_new(1);
    __Porffor_object_fastAdd(underlying, 'prototype', proto, (__Porffor_funcLut_flags(func) & 0b10000) != 0 ? 0 : 0b1000);
    __Porffor_object_fastAdd(proto, 'constructor', func, 0b1010);
  } else {
    if (Porffor.comptime.flag`hasObject.__Porffor_AsyncFunction_prototype`) {
      if (__Porffor_funcLut_coroKind(func) == 1) Porffor.object.setPrototype(underlying, __Porffor_AsyncFunction_prototype);
    }
    if (Porffor.comptime.flag`hasType.__porffor_generator`) {
      if (__Porffor_funcLut_coroKind(func) == 2) {
        Porffor.object.setPrototype(underlying, __Porffor_GeneratorFunction_prototype);
        const proto: object = __Porffor_object_new(0);
        Porffor.object.setPrototype(proto, __Porffor_Generator_prototype);
        __Porffor_object_fastAdd(underlying, 'prototype', proto, 0b1000);
      }
    }
    if (Porffor.comptime.flag`hasType.__porffor_asyncgenerator`) {
      if (__Porffor_funcLut_coroKind(func) == 4) {
        Porffor.object.setPrototype(underlying, __Porffor_AsyncGeneratorFunction_prototype);
        const proto: object = __Porffor_object_new(0);
        Porffor.object.setPrototype(proto, __Porffor_AsyncGenerator_prototype);
        __Porffor_object_fastAdd(underlying, 'prototype', proto, 0b1000);
      }
    }
  }
  return underlying;
};

export const __Porffor_object_underlying = (_obj: any): any => {
  const objType: i32 = Porffor.type(_obj);
  if (objType == Porffor.TYPES.object) return _obj;

  if (objType > 0x05) {
    if (Porffor.comptime.flag`hasType.typedarray`) {
      if (__Porffor_object_isTypedArray(objType)) {
        const own: i32 = Porffor.IR.loadI32(_obj, 12);
        if (own != 0) if (!__Porffor_object_isShared(own)) return own as object;
        const made: object = __Porffor_object_new(4);
        if (own != 0) {
          Porffor.IR.storeI32(made, 4, Porffor.IR.loadI32(own, 4));
          Porffor.IR.storeI32(made, 8, Porffor.IR.loadI32(own, 8));
        }
        __Porffor_object_holdOwn(_obj, objType, Porffor.IR.ptr(made));
        return made;
      }
    }

    if (Porffor.fastOr(objType == Porffor.TYPES.array, objType == Porffor.TYPES.function)) {
      const cached: i32 = __Porffor_object_underlyingPtr(_obj);
      if (cached != 0) return cached as object;

      // the collector reaches these through their array or function, only static ones need the store
      const objPtr: i32 = Porffor.IR.ptr(_obj);
      let onHeap: i32 = 0;
      Porffor.c`${onHeap} = (u32)${objPtr} >= porf_heap_base;`;
      if (onHeap != 0) return objType == Porffor.TYPES.array ? __Porffor_object_underlyingOfArray(_obj) : __Porffor_object_underlyingOfFunction(_obj, __Porffor_object_new(4));
    }

    if (underlyingStore == 0) {
      underlyingStore = Porffor.malloc();
      Porffor.IR.storeI32(underlyingStore, 0, 0);
      Porffor.IR.storeI32(underlyingStore, 4, 1023);
    }

    let underlyingLength: i32 = Porffor.IR.loadI32(underlyingStore, 0);
    if (Porffor.fastAnd(underlyingBuckets == 0, underlyingLength > 0)) __Porffor_underlyingRebuild();

    if (underlyingBuckets != 0) {
      let lookupHash: i32 = Porffor.IR.ptr(_obj);
      lookupHash ^= lookupHash >>> 16;
      lookupHash *= 0x7feb352d;
      lookupHash ^= lookupHash >>> 15;
      lookupHash ^= objType;

      let slot: i32 = lookupHash & (underlyingBucketsCap - 1);
      while (true) {
        const entry: i32 = Porffor.IR.loadI32(underlyingBuckets + slot * 4, 0);
        if (entry == 0) break;

        const base: i32 = underlyingStore + 8 + (entry - 1) * 16;
        if (Porffor.fastAnd(
          Porffor.IR.ptr(Porffor.IR.loadJv(base, 0)) == Porffor.IR.ptr(_obj),
          Porffor.IR.loadU8(base, 12) == objType
        ))
          return Porffor.IR.loadI32(base, 8) as object;

        slot = (slot + 1) & (underlyingBucketsCap - 1);
      }
    }

    const objPtr: i32 = Porffor.IR.ptr(_obj);
    if (Porffor.comptime.flag`hasType.dataview`) if (Porffor.comptime.flag`hidesViews`) {
      if (objType == Porffor.TYPES.dataview) Porffor.IR.storeI32(objPtr, 12, 0);
    }
    Porffor.c`porf_own_props[${objType}] = 1; if (${objType} != 6) porf_underlying_seen[((u32)${objPtr} >> 4 ^ (u32)${objPtr} >> 17) & 8191u] = 1;`;
    // grow the weak store before allocating the underlying object: this malloc
    // could otherwise collect the not-yet-registered object
    const capacity: i32 = Porffor.IR.loadI32(underlyingStore, 4);
    if (underlyingLength >= capacity) {
      const newCapacity: i32 = capacity * 2;
      const newStore: i32 = Porffor.malloc(8 + newCapacity * 16);

      underlyingLength = Porffor.IR.loadI32(underlyingStore, 0);
      const copyBytes: i32 = 8 + underlyingLength * 16;
      for (let i: i32 = 0; i < copyBytes; i += 4) {
        Porffor.IR.storeI32(newStore + i, 0, Porffor.IR.loadI32(underlyingStore + i, 0));
      }

      // a stale conservative root to the old store must not mark its dead keys
      Porffor.IR.storeI32(underlyingStore, 0, 0);
      underlyingStore = newStore;
      Porffor.IR.storeI32(underlyingStore, 4, newCapacity);
    }

    let obj: any = _obj;

    const underlying: object = __Porffor_object_new(4);

    // publish before initialization can allocate, so the GC's underlying-store scanner sees both
    underlyingLength = Porffor.IR.loadI32(underlyingStore, 0);
    Porffor.IR.storeI32(underlyingStore, 0, underlyingLength + 1);
    const base: i32 = underlyingStore + 8 + underlyingLength * 16;
    Porffor.IR.storeJv(base, 0, _obj);
    Porffor.IR.storeI32(base, 8, underlying);
    Porffor.IR.storeU8(base, 12, objType);

    if (objType == Porffor.TYPES.function) __Porffor_object_underlyingOfFunction(obj, underlying);

    if (Porffor.fastAnd(objType >= Porffor.TYPES.error, objType <= Porffor.TYPES.suppressederror)) {
      // the message slot is the own message property, if any
      const message: any = Porffor.IR.loadJv(obj, 0);
      if (message !== undefined) __Porffor_object_fastAdd(underlying, 'message', message, 0b1010);
    }

    if (Porffor.comptime.flag`hasType.__porffor_generator`) {
      if (objType == Porffor.TYPES.__porffor_generator) __Porffor_object_coroutinePrototype(obj, underlying);
    }
    if (Porffor.comptime.flag`hasType.__porffor_asyncgenerator`) {
      if (objType == Porffor.TYPES.__porffor_asyncgenerator) __Porffor_object_coroutinePrototype(obj, underlying);
    }

    if (objType == Porffor.TYPES.regexp) {
      __Porffor_object_fastAdd(underlying, 'lastIndex', Porffor.IR.loadI32(obj, 8), 0b1000);
      Porffor.IR.storeU8(obj, 20, 1);
    }

    if (objType == Porffor.TYPES.array) {
      // index props are not materialized (the live array is the source of truth), only expando props and length live here
      const len: i32 = Porffor.IR.loadI32(obj, 0);
      __Porffor_object_fastAdd(underlying, 'length', len, 0b1000);
    }

    if (__Porffor_object_isStringType(objType)) {
      const len: i32 = Porffor.IR.loadI32(obj, 0);
      __Porffor_object_fastAdd(underlying, 'length', len, 0b0000);
      if (objType != Porffor.TYPES.stringobject) Porffor.IR.storeU8(underlying, 4, Porffor.IR.loadU8(underlying, 4) | 0b0001);
    }

    if (objType == Porffor.TYPES.array) Porffor.IR.storeI32(obj, 12, Porffor.IR.ptr(underlying));
    if (Porffor.fastOr(underlyingBuckets == 0, (underlyingLength + 2) * 4 > underlyingBucketsCap * 3)) {
      __Porffor_underlyingRebuild();
    } else {
      __Porffor_underlyingInsertEntry(base, underlyingLength);
    }

    return underlying;
  }

  return _obj;
};

export const __Porffor_object_isObject = (arg: any): boolean => {
  const t: i32 = Porffor.type(arg);
  return Porffor.fastAnd(
    arg !== null,
    t > 0x05,
    t != Porffor.TYPES.string,
    t != Porffor.TYPES.bytestring
  );
};

// GetValue of an unresolvable reference
export const __Porffor_global_get = (key: any, hash: i32): any => {
  const entryPtr: i32 = __Porffor_object_lookup(globalThis, key, hash);
  if (Porffor.fastAnd(entryPtr != 0, (Porffor.IR.loadU16(entryPtr, 16) & 0b0001) == 0)) return __Porffor_object_readValue(entryPtr);

  if (!(key in globalThis)) throw new ReferenceError(key + ' is not defined');
  return globalThis[key];
};

export const __Porffor_object_isObjectOrNull = (arg: any): boolean => {
  const t: i32 = Porffor.type(arg);
  return Porffor.fastAnd(
    t > 0x05,
    t != Porffor.TYPES.string,
    t != Porffor.TYPES.bytestring
  );
};

export const __Porffor_object_isObjectOrSymbol = (arg: any): boolean => {
  const t: i32 = Porffor.type(arg);
  return Porffor.fastAnd(
    arg !== null,
    t > 0x04,
    t != Porffor.TYPES.string,
    t != Porffor.TYPES.bytestring
  );
};


export const __Porffor_object_preventExtensions = (obj: any): void => {
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(obj) == Porffor.TYPES.proxy) {
      if (!__Porffor_proxy_preventExtensions(obj)) throw new TypeError('Proxy preventExtensions trap returned false');
      return;
    }
  }
  let mark: i32 = 0b0001;
  if (Porffor.type(obj) == Porffor.TYPES.array) mark = 0b0101;
  if (Porffor.type(obj) != Porffor.TYPES.object) {
    // the elements of these can become more or fewer
    if (__Porffor_object_isTypedArray(Porffor.type(obj))) if (__Porffor_typedArray_resizes(obj)) throw new TypeError('Cannot prevent extensions');
    obj = __Porffor_object_underlying(obj);
    if (Porffor.type(obj) != Porffor.TYPES.object) return;
  }

  Porffor.IR.storeU8(obj, 4, Porffor.IR.loadU8(obj, 4) | mark);
};

export const __Porffor_object_setPrimitiveStrict = (obj: any, key: any, value: any): any => {
  if (obj == null) __Porffor_object_refuseNil(obj, key, 1);
  if (!__Porffor_object_setWithReceiver(__Porffor_object_getPrototypeWithHidden(obj, Porffor.type(obj)), key, value, obj)) __Porffor_object_refuseWrite(obj, key, obj);
  return value;
};

export const __Porffor_object_isInextensible = (obj: any): boolean => {
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(obj) == Porffor.TYPES.proxy) return !__Porffor_proxy_isExtensible(obj);
  }
  if (Porffor.type(obj) != Porffor.TYPES.object) {
    obj = __Porffor_object_underlyingToRead(obj, Porffor.type(obj));
    if (Porffor.fastOr(Porffor.type(obj) != Porffor.TYPES.object, Porffor.IR.ptr(obj) == 0)) return false;
  }

  return (Porffor.IR.loadU8(obj, 4) & 0b0001) != 0;
};

// what has elements and is above other objects decides about elements they get
export const __Porffor_object_hasElements = (t: i32): i32 => Porffor.fastOr(
  t == Porffor.TYPES.array, t == Porffor.TYPES.stringobject,
  Porffor.fastAnd(t >= Porffor.TYPES.uint8clampedarray, t <= Porffor.TYPES.float64array)
);

let arraysAbove: i32 = 0;
export const __Porffor_object_elementsAbove = (proto: any): void => {
  if (Porffor.type(proto) == Porffor.TYPES.array) if (__Porffor_array_fixed(proto as any[]) != 2) {
    arraysAbove = 1;
    return;
  }
  // it can refuse any key, so all writes ask
  Porffor.c`memset(porf_accessor_keys, 255, sizeof(porf_accessor_keys));`;
};

export const __Porffor_array_frozen = (arr: any): void => {
  __Porffor_array_mark(arr, 0b0110);
  if (arraysAbove != 0) __Porffor_object_elementsAbove(arr);
};

// assignments to objects inheriting from a string look for its chars as properties
export const __Porffor_string_toPrototype = (str: string): void => {
  const len: i32 = str.length;
  const props: any = __Porffor_object_underlying(str);
  if (Porffor.fastOr(len == 0, __Porffor_object_find(props, '0', __Porffor_object_hash('0')) != 0)) return;
  for (let i: i32 = 0; i < len; i++) __Porffor_object_fastAdd(props, Porffor.callThis(__Number_prototype_toString, i), str[i], 0b0100);
  __Porffor_object_markAllSetKeys(props);
};

// whether an object can have elements or keys that are indexes
export const __Porffor_object_mayHaveIndex = (obj: any): boolean => {
  if (Porffor.type(obj) != Porffor.TYPES.object) return true;
  const shape: i32 = Porffor.IR.loadU16(obj, 6);
  if (shape != 0) return (__Porffor_object_shapeKind(shape) & 1) != 0;
  const size: i32 = Porffor.IR.loadI32(obj, 0);
  const entries: i32 = Porffor.IR.loadI32(obj, 12);
  for (let i: i32 = 0; i < size; i++) if (Porffor.IR.loadI32(entries + i * 20, 0) < 0) return true;
  return false;
};

export const __Porffor_object_holdOwn = (obj: any, type: i32, own: i32): void => {
  Porffor.IR.storeI32(obj, 12, own);
  Porffor.IR.gcBarrier(obj, type);
  Porffor.c`porf_own_props[${type}] = 1;`;
};

// what has nothing of its own but another prototype shares the object that says so, which has no room for properties
export const __Porffor_object_isShared = (own: i32): boolean => Porffor.fastAnd(Porffor.IR.loadU16(own, 2) == 0, Porffor.IR.loadU16(own, 6) != 0);

// 64 times [prototype, its shared object], gone with every collection
let sharedOwn: i32 = 0;
export const __Porffor_object_sharedOf = (proto: any): i32 => {
  const ptr: i32 = Porffor.IR.ptr(proto);
  if (Porffor.fastOr(Porffor.type(proto) != Porffor.TYPES.object, ptr == 0)) return 0;
  const at: i32 = ((ptr >> 4) & 63) * 8;
  if (sharedOwn != 0) if (Porffor.IR.loadI32(sharedOwn + at, 0) == ptr) return Porffor.IR.loadI32(sharedOwn + at, 4);

  const made: object = __Porffor_object_new(0);
  Porffor.IR.storeU16(made, 2, 0);
  __Porffor_object_setPrototype(made, proto);
  if (Porffor.IR.loadU16(made, 6) == 0) return 0;
  if (sharedOwn == 0) sharedOwn = Porffor.malloc(512);
  Porffor.IR.storeI32(sharedOwn + at, 0, ptr);
  Porffor.IR.storeI32(sharedOwn + at, 4, Porffor.IR.ptr(made));
  return Porffor.IR.ptr(made);
};

export const __Porffor_object_setPrototype = (obj: any, proto: any): void => {
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(obj) == Porffor.TYPES.proxy) {
      if (!__Porffor_proxy_setPrototypeOf(obj, proto)) throw new TypeError('Proxy setPrototypeOf trap returned false');
      return;
    }
  }
  const callable: boolean = Porffor.type(obj) == Porffor.TYPES.function;
  if (Porffor.type(obj) != Porffor.TYPES.object) {
    // elements it doesn't have yet can be another matter then
    if (Porffor.type(obj) == Porffor.TYPES.array) if (__Porffor_object_isObject(proto)) if (__Porffor_object_mayHaveIndex(proto)) __Porffor_array_mark(obj, 0b0100);
    if (Porffor.comptime.flag`hasType.typedarray`) {
      if (__Porffor_object_isTypedArray(Porffor.type(obj))) {
        const own: i32 = Porffor.IR.loadI32(obj, 12);
        if (own == 0 || __Porffor_object_isShared(own)) {
          const shared: i32 = __Porffor_object_sharedOf(proto);
          if (shared != 0) {
            __Porffor_object_holdOwn(obj, Porffor.type(obj), shared);
            return;
          }
        }
      }
    }
    obj = __Porffor_object_underlying(obj);
    if (Porffor.type(obj) != Porffor.TYPES.object) return;
  }

  if (__Porffor_object_isObjectOrNull(proto)) {
    // a custom prototype for Array.prototype may have index props
    if (Porffor.IR.loadU8(obj, 4) & 0b0010) {
      if (Porffor.fastAnd(Porffor.IR.ptr(obj) != Porffor.IR.ptr(__Object_prototype), Porffor.IR.ptr(proto) != Porffor.IR.ptr(__Object_prototype))) Porffor.c`porf_index_keys = 1;`;
    }
    if (Porffor.type(proto) == Porffor.TYPES.stringobject) __Porffor_string_toPrototype(proto);
      else if (__Porffor_object_hasElements(Porffor.type(proto)) != 0) __Porffor_object_elementsAbove(proto);
      else if (!callable) {
        // functions have their own
        let above: i32 = Porffor.type(proto) == Porffor.TYPES.function ? 1 : 0;
        Porffor.c`if (porf_jv_ptr(${proto}) == porf_function_prototype) ${above} = 1;`;
        if (above != 0) {
          __Porffor_object_markSetKey(__Porffor_object_hash('name'));
          __Porffor_object_markSetKey(__Porffor_object_hash('length'));
        }
      }
    __Porffor_object_icInvalidate(obj);
    const old: i32 = Porffor.IR.loadU16(obj, 6);
    if (old != 0) {
      // the same keys from the new prototype's root
      let shape: i32 = __Porffor_object_shapeTransition(Porffor.type(proto) == Porffor.TYPES.object ? 2 : 3, proto, Porffor.IR.ptr(proto), 0);
      const size: i32 = Porffor.IR.loadU16(obj, 0);
      const desc: i32 = __Porffor_object_shapeDescriptors(old);
      for (let i: i32 = 0; i < size; i++) {
        if (shape == 0) break;
        const d: i32 = desc + 8 + i * 12;
        shape = __Porffor_object_shapeTransition(shape, Porffor.as(Porffor.IR.loadI32(d, 4), Porffor.IR.loadU8(d, 9)), Porffor.IR.loadI32(d, 0), Porffor.IR.loadU8(d, 8));
      }
      if (shape == 0) __Porffor_object_dictionary(obj);
        else Porffor.IR.storeU16(obj, 6, shape);
    }
    Porffor.IR.storeI32(obj, 8, proto);
    Porffor.IR.storeU8(obj, 5, Porffor.type(proto));
    Porffor.IR.gcBarrierValue(obj, Porffor.TYPES.object, proto);
  }
};

// GetPrototypeFromConstructor
export const __Porffor_object_setPrototypeFromConstructor = (obj: any, newTarget: any): void => {
  const proto: any = newTarget.prototype;
  if (Porffor.object.isObject(proto)) __Porffor_object_setPrototype(obj, proto);
};

export const __Porffor_object_getPrototype = (obj: any): any => {
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(obj) == Porffor.TYPES.proxy) return __Porffor_proxy_getPrototypeOf(obj);
  }
  if (Porffor.type(obj) != Porffor.TYPES.object) {
    obj = __Porffor_object_underlyingToRead(obj, Porffor.type(obj));
    if (Porffor.IR.ptr(obj) == 0) return undefined;
  }

  return Porffor.as(Porffor.IR.loadI32(obj, 8), Porffor.IR.loadU8(obj, 5));
};

// porf_instances: [epoch + 1, shape, the function's own prototype, slot]
export const __Porffor_object_instanceProto = (constr: any): i32 => {
  const obj: i32 = __Porffor_object_underlyingPtr(constr);
  if (obj == 0) return 0;
  const epoch: i32 = icEpoch + 1;
  let proto: i32 = 0;
  Porffor.c`{
    const u8* const m = MEM + (u32)${obj};
    const u32 shape = *(const u16*)(m + 6);
    const u32* const e = porf_instances[(shape ^ *(const u32*)(m + 8) >> 3) & 63u];
    if (e[0] == (u32)${epoch} && e[1] == ((u32)m[5] << 16 | shape) && e[2] == *(const u32*)(m + 8)) {
      const jsbits v = ((const jsbits*)(MEM + *(const u32*)(m + 12)))[e[3]];
      if (PORF_IS(v, 7)) ${proto} = (i32)(u32)v;
    }
  }`;
  return proto;
};

export const __Porffor_object_givePrototype = (fn: any, proto: any, readOnly: boolean): void => {
  const obj: any = __Porffor_object_underlying(fn);
  const i: i32 = __Porffor_object_find(obj, 'prototype', __Porffor_object_hash('prototype')) - 1;
  __Porffor_object_slotWrite(obj, i, proto);
  if (readOnly) __Porffor_object_setSlotFlags(obj, i, 0);
};

export const __Porffor_object_instanceProtoLearn = (constr: any): void => {
  const obj: any = __Porffor_object_underlying(constr);
  const shape: i32 = Porffor.IR.loadU16(obj, 6);
  if (shape == 0) return;
  const at: i32 = __Porffor_object_find(obj, 'prototype', __Porffor_object_hash('prototype'));
  if (at == 0) return;
  if ((__Porffor_object_slotFlags(obj, at - 1) & 0b0001) != 0) return;
  // these ask what they were bound from
  if (Porffor.comptime.flag`hasFunc.__Porffor_function_isBound`) {
    if (__Porffor_function_isBound(constr)) return;
  }

  if (Porffor.comptime.flag`hasFunc.__Porffor_object_hasInstanceUsed`) {
    const key: any = Symbol.hasInstance;
    const hash: i32 = __Porffor_object_hash(key);
    let holder: any = obj;
    let owner: any = constr;
    while (__Porffor_object_find(holder, key, hash) == 0) {
      const proto: any = __Porffor_object_getPrototypeWithHidden(owner, Porffor.type(owner));
      if (Porffor.fastOr(!Porffor.object.isObject(proto), Porffor.type(proto) == Porffor.TYPES.proxy, Porffor.IR.ptr(proto) == Porffor.IR.ptr(owner))) return;
      owner = proto;
      holder = __Porffor_object_underlying(proto);
      if (Porffor.type(holder) != Porffor.TYPES.object) return;
      __Porffor_object_icFlagProto(holder);
    }
    if (owner !== __Function_prototype) return;
  }

  const epoch: i32 = icEpoch + 1;
  const ptr: i32 = Porffor.IR.ptr(obj);
  Porffor.c`{
    const u8* const m = MEM + (u32)${ptr};
    const u32 own = *(const u32*)(m + 8);
    u32* const e = porf_instances[(${shape} ^ own >> 3) & 63u];
    e[0] = (u32)${epoch}; e[1] = (u32)m[5] << 16 | (u32)${shape}; e[2] = own; e[3] = (u32)${at} - 1;
  }`;
};

// porf_species: [epoch + 1, where the prototype's constructor is, the constructor]
// the epoch misses plain writes to constructor, so that is still read
export const __Porffor_object_speciesKnown = (t: i32): i32 => {
  const epoch: i32 = icEpoch + 1;
  let known: i32 = 0;
  Porffor.c`{
    const u32* const e = porf_species[${t}];
    ${known} = e[0] == (u32)${epoch} && *(const jsbits*)(MEM + e[1]) == (JV_PATTERN | 6ull << 43 | e[2]);
  }`;
  return known;
};

export const __Porffor_object_speciesLearn = (t: i32, C: any, getter: any): void => {
  const species: any = Symbol.species;
  const statics: any = __Porffor_object_underlying(C);
  const at: i32 = __Porffor_object_find(statics, species, __Porffor_object_hash(species));
  if (at == 0) return;
  if ((__Porffor_object_slotFlags(statics, at - 1) & 0b0001) == 0) return;
  if (Porffor.IR.ptr(__Porffor_object_slotGetter(statics, at - 1)) != Porffor.IR.ptr(getter)) return;

  __Porffor_object_icFlagProto(statics);
  __Porffor_object_speciesStore(t, C);
};

export const __Porffor_object_speciesStore = (t: i32, C: any): void => {
  const proto: any = __Porffor_object_underlying(__Porffor_object_getHiddenPrototype(t));
  const slot: i32 = __Porffor_object_find(proto, 'constructor', __Porffor_object_hash('constructor'));
  if (Porffor.fastOr(slot == 0, Porffor.IR.loadU16(proto, 6) == 0)) return;
  if ((__Porffor_object_slotFlags(proto, slot - 1) & 0b0001) != 0) return;

  __Porffor_object_icFlagProto(proto);
  const values: i32 = Porffor.IR.loadI32(proto, 12);
  const valueAt: i32 = __Porffor_object_valueAt(values, slot - 1);
  const epoch: i32 = icEpoch + 1;
  const ptr: i32 = Porffor.IR.ptr(C);
  Porffor.c`{
    u32* const e = porf_species[${t}];
    e[0] = (u32)${epoch}; e[1] = (u32)${valueAt}; e[2] = (u32)${ptr};
  }`;
};

export const __Porffor_object_getPrototypeWithHidden = (obj: any, trueType: i32): any => {
  const objectProto: any = __Porffor_object_getPrototype(obj);
  if (Porffor.type(objectProto) != Porffor.TYPES.undefined) return objectProto;

  if (trueType == Porffor.TYPES.object) return __Object_prototype;
  return __Porffor_object_getHiddenPrototype(trueType);
};


export const __Porffor_object_overrideAllFlags = (obj: any, overrideOr: i32, overrideAnd: i32): void => {
  if (Porffor.type(obj) != Porffor.TYPES.object) {
    obj = __Porffor_object_underlying(obj);
    if (Porffor.type(obj) != Porffor.TYPES.object) return;
  }

  if (Porffor.IR.loadU16(obj, 6) != 0) if (__Porffor_object_reshape(obj, -1, overrideOr, overrideAnd)) return;
  __Porffor_object_dictionary(obj);
  __Porffor_object_icInvalidate(obj);
  let ptr: i32 = __Porffor_object_entriesPtr(obj);
  const size: i32 = Porffor.IR.loadI32(obj, 0);
  const endPtr: i32 = ptr + size * 20;

  for (; ptr < endPtr; ptr += 20) {
    let flags: i32 = Porffor.IR.loadU8(ptr, 16);
    if ((flags & 0b10000) == 0) flags = (flags | overrideOr) & overrideAnd;
    Porffor.IR.storeU8(ptr, 16, flags);
  }
};

// shapes stay, so what one becomes is known the second time
export const __Porffor_object_freezeKnown = (obj: any): boolean => {
  const from: i32 = Porffor.IR.loadU16(obj, 6);
  let to: i32 = 0;
  Porffor.c`{
    const porf_merge* const e = &porf_merges[(${from} * 31) & 127];
    if (e->from == ${from} && e->source == 0 && e->state == 3) ${to} = e->to;
  }`;
  if (to == 0) return false;
  __Porffor_object_icInvalidate(obj);
  Porffor.IR.storeU8(obj, 4, Porffor.IR.loadU8(obj, 4) | 0b0001);
  Porffor.IR.storeU16(obj, 6, to);
  return true;
};

// nothing makes a frozen object anything else again
export const __Porffor_object_entriesFrozen = (obj: any): boolean => (Porffor.IR.loadU8(Porffor.IR.loadI32(obj, 12), 19) & 0x40) != 0;

export const __Porffor_object_freezeEntries = (obj: any): void => {
  if (__Porffor_object_entriesFrozen(obj)) return;
  __Porffor_object_icInvalidate(obj);
  Porffor.IR.storeU8(obj, 4, Porffor.IR.loadU8(obj, 4) | 0b0001);
  const entries: i32 = Porffor.IR.loadI32(obj, 12);
  const size: i32 = Porffor.IR.loadI32(obj, 0);
  Porffor.c`{
    u8* e = MEM + (u32)${entries};
    e[19] |= 0x40u;
    for (const u8* const end = e + (u32)${size} * 20ull; e < end; e += 20) {
      const u32 h = *(const u32*)e, f = e[16];
      e[16] = (u8)(f & 16u ? f : f & 21u);
      // a write would make the next entry wait for it, and most are marked
      u32* const marks = &porf_accessor_keys[h >> 5 & 63];
      if (!(*marks >> (h & 31) & 1u)) *marks |= 1u << (h & 31);
    }
  }`;
};

export const __Porffor_object_freezeLearn = (from: i32, to: i32): void => {
  if (Porffor.fastAnd(from != 0, to != 0)) Porffor.c`{
    porf_merge* const e = &porf_merges[(${from} * 31) & 127];
    e->from = (u16)${from}; e->source = 0; e->to = (u16)${to}; e->state = 3;
  }`;
};

export const __Porffor_object_checkAllFlags = (obj: any, dataAnd: i32, accessorAnd: i32, dataExpected: i32, accessorExpected: i32): boolean => {
  if (Porffor.type(obj) != Porffor.TYPES.object) {
    obj = __Porffor_object_underlying(obj);
    if (Porffor.type(obj) != Porffor.TYPES.object) return false;
  }

  const size: i32 = __Porffor_object_size(obj);
  for (let i: i32 = 0; i < size; i++) {
    const flags: i32 = __Porffor_object_slotFlags(obj, i);
    if (flags & 0b10000) {
    } else if (flags & 0b0001) {
      // accessor
      if ((flags & accessorAnd) != accessorExpected) return false;
    } else {
      // data
      if ((flags & dataAnd) != dataExpected) return false;
    }

  }

  return true;
};

// keys that can intercept or block assignments up a prototype chain: accessors and non-writable data
export const __Porffor_object_markSetKey = (hash: i32): void => {
  Porffor.c`porf_accessor_keys[((u32)${hash} >> 5) & 63] |= 1u << ((u32)${hash} & 31);`;
};

export const __Porffor_object_markAllSetKeys = (obj: any): void => {
  if (Porffor.type(obj) != Porffor.TYPES.object) obj = __Porffor_object_underlying(obj);
  if (Porffor.type(obj) != Porffor.TYPES.object) return;
  const size: i32 = __Porffor_object_size(obj);
  for (let i: i32 = 0; i < size; i++) __Porffor_object_markSetKey(__Porffor_object_slotHash(obj, i));
};

export const __Porffor_object_slotWriteAccessor = (obj: any, i: i32, get: i32, set: i32): void => {
  __Porffor_object_icInvalidate(obj);
  let pair: i32 = 0;
  if (Porffor.IR.loadU16(obj, 6) == 0) pair = __Porffor_object_slotPtr(obj, i);
    else {
      // never the one that is there, copies of the object have it too
      pair = Porffor.malloc(16);
      const at: i32 = __Porffor_object_valueAt(Porffor.IR.loadI32(obj, 12), i);
      Porffor.c`*(jsbits*)(MEM + (u32)${at}) = JV_PATTERN | 255ull << 43 | (u32)${pair};`;
    }
  Porffor.IR.storeI32(pair, 0, get);
  Porffor.IR.storeI32(pair, 4, set);
  Porffor.IR.gcBarrier(obj, Porffor.TYPES.object);
  __Porffor_object_markSetKey(__Porffor_object_slotHash(obj, i));
};

// a setter, read-only prop or proxy up a prototype chain is only possible for marked keys
export const __Porffor_object_mayHaveSetter = (hash: i32): boolean => {
  if (Porffor.comptime.flag`hasFunc.Proxy`) return true;
  let bit: i32 = 0;
  Porffor.c`${bit} = (porf_accessor_keys[((u32)${hash} >> 5) & 63] >> ((u32)${hash} & 31)) & 1;`;
  return bit != 0;
};

// the entry of a key, converting obj to a dictionary
export const __Porffor_object_lookup = (obj: any, target: any, targetHash: i32): i32 => {
  if (Porffor.IR.ptr(obj) == 0) return 0;
  __Porffor_object_dictionary(obj);
  return __Porffor_object_lookupEntry(obj, target, targetHash);
};

export const __Porffor_object_lookupEntry = (obj: any, target: any, targetHash: i32): i32 => {
  let ptr: i32 = __Porffor_object_entriesPtr(obj);
  const endPtr: i32 = ptr + Porffor.IR.loadI32(obj, 0) * 20;

  if (__Porffor_object_arranged(obj)) {
    if (targetHash >= 0) return 0;
    const at: i32 = targetHash & 0x7fffffff;
    if (at >= Porffor.IR.loadI32(obj, 0)) return 0;
    ptr += at * 20;
    return Porffor.IR.loadU8(ptr, 16) & 0b10000 ? 0 : ptr;
  }

  if (Porffor.IR.loadU8(obj, 4) & 0b1000) {
    if (Porffor.IR.loadU8(obj, 4) & 0b100000) __Porffor_object_rebuildIndex(obj);
    const capacity: i32 = __Porffor_object_entriesCapacity(ptr);
    const index: i32 = ptr + capacity * 20;
    const mask: i32 = capacity * 2 - 1;
    let slot: i32 = targetHash & mask;
    while (true) {
      const i: i32 = __Porffor_object_indexGet(index, capacity, slot);
      if (i == 0) return 0;
      const entryPtr: i32 = ptr + (i - 1) * 20;
      if (Porffor.IR.loadI32(entryPtr, 0) == targetHash) if (__Porffor_object_entryIs(entryPtr, target)) return entryPtr;
      slot = (slot + __Porffor_object_hashStep(targetHash)) & mask;
    }
  }

  for (; ptr < endPtr; ptr += 20) {
    if (Porffor.IR.loadI32(ptr, 0) == targetHash) if (__Porffor_object_entryIs(ptr, target)) return ptr;
  }

  return 0;
};

// another key can share the hash, but not that of an index. symbols are equal by address. deleted entries have one at 0 and
// the hash of the empty text, which can be there too
export const __Porffor_object_entryIs = (entryPtr: i32, target: any): boolean => {
  const own: i32 = Porffor.IR.loadI32(entryPtr, 4), type: i32 = Porffor.IR.loadU8(entryPtr, 18);
  if (Porffor.comptime.flag`hasType.symbol`) {
    if (Porffor.type(target) == Porffor.TYPES.symbol) return Porffor.fastAnd(type == Porffor.TYPES.symbol, own == Porffor.IR.ptr(target));
  }
  if (type == Porffor.TYPES.symbol) return false;
  if (Porffor.fastOr(own == Porffor.IR.ptr(target), Porffor.IR.loadI32(entryPtr, 0) < 0)) return true;
  return Porffor.strcmp(target, Porffor.as(own, type));
};

export const __Porffor_array_propertyKeyIndex = (key: any): i32 => {
  let out: i32 = -1;
  if (Porffor.type(key) == Porffor.TYPES.bytestring) Porffor.c`${out} = porf_text_index(porf_jv_ptr(${key}), 0);`;
    else if (Porffor.type(key) == Porffor.TYPES.string) Porffor.c`${out} = porf_text_index(porf_jv_ptr(${key}), 1);`;
  return out;
};

export const __Porffor_array_isLengthKey = (key: any): boolean => {
  if (Porffor.type(key) != Porffor.TYPES.bytestring) if (Porffor.type(key) != Porffor.TYPES.string) return false;
  if (Porffor.IR.loadI32(key, 0) != 6) return false;
  return Porffor.strcmp(key, 'length');
};

// for elements and lengths, which aren't among an object's other properties: 1 when key is one of them,
// -1 when the object doesn't have it and nothing above is asked
export const __Porffor_object_ownElement = (obj: any, key: any): i32 => {
  const t: i32 = Porffor.type(obj);
  if (t == Porffor.TYPES.stringobject) return __Porffor_string_ownGet(obj, key) === undefined ? 0 : 1;
  if (Porffor.fastAnd(t >= Porffor.TYPES.uint8clampedarray, t <= Porffor.TYPES.float64array)) {
    const n: any = __Porffor_typedArray_numericKey(key);
    if (Porffor.type(n) != Porffor.TYPES.number) return 0;
    return __Porffor_typedArray_validIndex(obj, n) ? 1 : -1;
  }
  if (t != Porffor.TYPES.array) return 0;
  const index: i32 = __Porffor_array_propertyKeyIndex(key);
  if (index != -1) return __Porffor_array_has(obj as any[], index) ? 1 : 0;
  return __Porffor_array_isLengthKey(key) ? 1 : 0;
};

// own is null or holds _obj's properties. dynamic: 1 can be __proto__, 2 known not own
export const __Porffor_object_getWith = (_obj: any, own: any, key: any, hash: i32, dynamic: i32): any => {
  const trueType: i32 = Porffor.type(_obj);
  let obj: any = own;
  let slot: i32 = 0;
  if (dynamic != 2) if (Porffor.type(obj) == Porffor.TYPES.object) if (Porffor.IR.ptr(obj) != 0) slot = __Porffor_object_find(obj, key, hash);
  if (slot == 0) {
    // check prototype chain
    if (trueType == Porffor.TYPES.object) {
      obj = __Porffor_object_getPrototype(obj);
      // if undefined, prototype is object.prototype
      if (Porffor.type(obj) == Porffor.TYPES.undefined) obj = __Object_prototype;
    } else if (obj == null) obj = __Porffor_object_getHiddenPrototype(trueType);
      else obj = __Porffor_object_getPrototypeWithHidden(obj, trueType);

    if (dynamic) {
      if (obj == null) return undefined;
      // todo/opt: put this behind comptime flag if only __proto__ is used
      if (hash == 1852231000) if (Porffor.strcmp(key, '__proto__')) return obj;
    }

    if (Porffor.comptime.flag`hasFunc.Proxy`) {
      if (Porffor.type(obj) == Porffor.TYPES.proxy) return __Porffor_proxy_get(obj, key, _obj);
    }
    let proto: any = obj;
    while (true) {
      if (Porffor.type(obj) != Porffor.TYPES.object) {
        const element: i32 = __Porffor_object_ownElement(obj, key);
        if (element == 1) return obj[key];
        if (element == -1) return undefined;
        obj = __Porffor_object_underlying(obj);
      }
      if (obj == null) break;
      if ((slot = __Porffor_object_find(obj, key, hash)) != 0) break;

      // inline get prototype
      obj = __Porffor_object_getPrototype(obj);
      if (Porffor.type(obj) == Porffor.TYPES.undefined) {
        obj = __Porffor_object_getHiddenPrototype(Porffor.type(proto));
        if (Porffor.IR.ptr(obj) == Porffor.IR.ptr(proto)) obj = __Object_prototype;
      }
      if (Porffor.comptime.flag`hasFunc.Proxy`) {
        if (Porffor.type(obj) == Porffor.TYPES.proxy) return __Porffor_proxy_get(obj, key, _obj);
      }
      if (Porffor.IR.ptr(obj) == Porffor.IR.ptr(proto)) break;
      proto = obj;
    }

    if (slot == 0) {
      if (dynamic == 2) __Porffor_object_learnAbsent(_obj, key);
      return undefined;
    }
  }

  return __Porffor_object_slotRead(obj, slot - 1, _obj);
};

export const __Porffor_object_get = (_obj: any, key: any): any => {
  const trueType: i32 = Porffor.type(_obj);
  let obj: any = _obj;
  let seen: boolean = false;
  if (trueType == Porffor.TYPES.object) if (Porffor.IR.ptr(obj) != 0) {
    const entryPtr: i32 = __Porffor_object_knownEntry(obj, key);
    if (entryPtr != 0) if ((Porffor.IR.loadU8(entryPtr, 16) & 0b0001) == 0) return __Porffor_object_readValue(entryPtr);
    const at: i32 = __Porffor_object_keyIndex(obj, key);
    if (at > 0) {
      const i: i32 = (at & 0xffff) - 1;
      if ((at & 0x10000) != 0) return __Porffor_object_slotRead(obj, i, _obj);
      const values: i32 = Porffor.IR.loadI32(obj, 12);
      return __Porffor_object_valueRead(values, i);
    }
    if (at == 0) {
      if (__Porffor_object_knownAbsent(obj)) return undefined;
      seen = true;
    }
  }
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (trueType == Porffor.TYPES.proxy) return __Porffor_proxy_get(_obj, ecma262.ToPropertyKey(key), _obj);
  }
  if (trueType == Porffor.TYPES.object) {
    if (Porffor.IR.ptr(obj) == 0) __Porffor_object_refuseNil(_obj, key, 0);
  } else {
    if (trueType == Porffor.TYPES.undefined) __Porffor_object_refuseNil(_obj, key, 0);
    if (Porffor.fastAnd(Porffor.type(key) == Porffor.TYPES.number, trueType >= Porffor.TYPES.uint8clampedarray, trueType <= Porffor.TYPES.float64array)) return __Porffor_typedArray_getIndex(_obj, key);
    if (trueType == Porffor.TYPES.regexp) {
      key = ecma262.ToPropertyKey(key);
      if (__Porffor_object_regexLiKey(_obj, key)) return Porffor.IR.loadI32(_obj, 8);
      obj = __Porffor_object_regexOwn(_obj);
    } else obj = (trueType | 0b10000000) == Porffor.TYPES.bytestring ? null : __Porffor_object_underlyingToRead(obj, trueType);
  }

  key = ecma262.ToPropertyKey(key);

  // integer-indexed exotic objects never look numeric keys up on the prototype chain
  if (Porffor.fastAnd(trueType >= Porffor.TYPES.uint8clampedarray, trueType <= Porffor.TYPES.float64array)) {
    const n: any = __Porffor_typedArray_numericKey(key);
    if (Porffor.type(n) == Porffor.TYPES.number) return __Porffor_typedArray_validIndex(_obj, n) ? _obj[n] : undefined;
  }
  if (trueType == Porffor.TYPES.array) {
    const index: i32 = __Porffor_array_propertyKeyIndex(key);
    if (index != -1) {
      if (__Porffor_array_has(_obj as any[], index)) return (_obj as any[])[index];
    } else if (__Porffor_array_isLengthKey(key)) return __Porffor_array_lengthOf(_obj);
  }
  if (__Porffor_object_isStringType(trueType)) {
    const own: any = __Porffor_string_ownGet(_obj, key);
    if (own !== undefined) return own;
  }

  const hash: i32 = __Porffor_object_hash(key);
  if (trueType == Porffor.TYPES.object) if (Porffor.IR.loadU16(obj, 6) == 0) {
    const entryPtr: i32 = __Porffor_object_lookupEntry(obj, key, hash);
    if (entryPtr == 0) seen = true;
      else if ((Porffor.IR.loadU8(entryPtr, 16) & 0b0001) == 0) {
        __Porffor_object_learnEntry(obj, key, (entryPtr - Porffor.IR.loadI32(obj, 12)) / 20);
        return __Porffor_object_readValue(entryPtr);
      }
  }
  return __Porffor_object_getWith(_obj, obj, key, hash, seen ? 2 : 1);
};

// [[Get]] with a receiver, only getters see it
export const __Porffor_object_getWithReceiver = (obj: any, key: any, receiver: any): any => {
  let seen: boolean = false;
  if (Porffor.type(obj) == Porffor.TYPES.object) {
    const entryPtr: i32 = __Porffor_object_knownEntry(obj, key);
    if (entryPtr != 0) if ((Porffor.IR.loadU8(entryPtr, 16) & 0b0001) == 0) return __Porffor_object_readValue(entryPtr);
    const at: i32 = __Porffor_object_keyIndex(obj, key);
    if (at > 0) return __Porffor_object_slotRead(obj, (at & 0xffff) - 1, receiver);
    seen = at == 0;
    if (seen) if (__Porffor_object_knownAbsent(obj)) return undefined;
  } else if (Porffor.type(obj) == Porffor.TYPES.array) {
    if (__Porffor_object_owns(obj, key) == 1) return obj[key];
  }

  key = ecma262.ToPropertyKey(key);
  const hash: i32 = __Porffor_object_hash(key);
  // null throws below
  let plain: boolean = obj != null && hash != 1852231000; // __proto__
  let proto: any = obj;
  while (proto != null) {
    if (Porffor.comptime.flag`hasFunc.Proxy`) {
      if (Porffor.type(proto) == Porffor.TYPES.proxy) return __Porffor_proxy_get(proto, key, receiver);
    }

    if (Porffor.type(proto) == Porffor.TYPES.object) {
      const slot: i32 = __Porffor_object_find(proto, key, hash);
      if (slot != 0) return __Porffor_object_slotRead(proto, slot - 1, receiver);
    } else {
      const element: i32 = __Porffor_object_ownElement(proto, key);
      if (element == 1) return proto[key];
      if (element == -1) return undefined;
      // values of its own can be elsewhere
      plain = false;
      const holder: any = __Porffor_object_underlyingToRead(proto, Porffor.type(proto));
      const slot: i32 = holder == null ? 0 : __Porffor_object_find(holder, key, hash);
      if (slot != 0) {
        if ((__Porffor_object_slotFlags(holder, slot - 1) & 0b0001) == 0) break;
        return __Porffor_object_slotRead(holder, slot - 1, receiver);
      }
    }

    const next: any = __Porffor_object_getPrototypeWithHidden(proto, Porffor.type(proto));
    if (Porffor.IR.ptr(next) == Porffor.IR.ptr(proto)) break;
    proto = next;
  }

  if (!plain) return obj[key];
  if (seen) __Porffor_object_learnAbsent(obj, key);
  return undefined;
};

// per-site get caches, empty words 0. dictionaries are searched for their own keys and have the address of their
// prototype as shape (>> 3 | 1 << 31) for others:
//  0-15: own data hits, direct mapped by shape & 15, and what else is known of shapes without them, see porf_ic_word
// and from icRest on:
//  0-3, 4-7: other hits [receiver shape, holder (0: absent), (holder shape << 16) | 0x8000 for accessors | holder slot index, epoch]
//   (0xffff << 16) | index for dictionaries, epoch -1 for the receiver's own prototype (-4: accessors there), -2 for its own accessors, else icEpoch
//  8: the key's hash, 9: where a dictionary had the key, 10: see icAbsentType, 11: see porf_ic_sites, 12-15: see porf_ic_more
// icMega: shared misses, the same 4 words (epoch -3: own data, its porf_ic_word and index) then the key pointer
let icMega: i32 = 0;

export const __Porffor_object_icRest = (slot: i32): i32 => {
  let rest: i32 = 0;
  Porffor.c`${rest} = (i32)((u32)${slot} + PORF_IC_REST);`;
  return rest;
};

export const __Porffor_object_icMegaAt = (shape: i32, key: i32): i32 => {
  let at: i32 = 0;
  Porffor.c`${at} = (i32)((((u32)${key} >> 2) * 0x9e3779b1u ^ (u32)${shape} * 0x85ebca6bu) >> 20);`;
  return icMega + at * 20;
};

export const __Porffor_object_icIndex = (at: i32): i32 => (at >> 16) == -1 ? at & 0xffff : at & 0x7fff;

export const __Porffor_object_icStoreOwn = (slot: i32, shape: i32, shapeKey: i32, key: any, i: i32): void => {
  let word: i32 = 0;
  Porffor.c`${word} = (i32)porf_ic_word((u32)${shape}, (u32)${i});
    porf_ic_put((u32)${slot}, (u32)${shape}, (u32)${word});`;
  __Porffor_object_icStoreMega(shapeKey, Porffor.IR.ptr(key), word, i, -3);
};

// what an object inherits from, 0 when it notes nothing. a class inherits from the function it extends,
// whose own object counts
export const __Porffor_object_icAbove = (obj: i32): i32 => {
  const proto: i32 = Porffor.IR.loadI32(obj, 8);
  if (Porffor.IR.loadU8(obj, 5) != Porffor.TYPES.function) return proto;
  const own: i32 = Porffor.IR.loadI32(proto, 8);
  // another function is there by now. nothing is at 1
  return own == 0 ? 1 : own;
};

// a cached read's slot index + 1 in its holder (p + 4, else obj for own), -1 when absent, 0 when stale
export const __Porffor_object_icEntry = (obj: i32, p: i32, hash: i32): i32 => {
  const holder: i32 = Porffor.IR.loadI32(p, 4);
  const i: i32 = __Porffor_object_icIndex(Porffor.IR.loadI32(p, 8));
  const epoch: i32 = Porffor.IR.loadI32(p, 12);
  const proto: i32 = __Porffor_object_icAbove(obj);
  if (epoch < 0) {
    let owner: i32 = holder;
    if (epoch == -2) owner = obj;
      // 0: Object.prototype, fixed by the shape
      else if (Porffor.fastAnd(holder != proto, proto != 0)) return 0;
    const own: object = Porffor.as(owner, Porffor.TYPES.object);
    if (i >= __Porffor_object_size(own)) return 0;
    if (__Porffor_object_slotHash(own, i) != hash) return 0;
    return i + 1;
  }

  if (epoch != icEpoch) return 0;
  // the shape fixes the prototype, which stays flagged unless its memory was reused (0: Object.prototype)
  if (Porffor.fastAnd(proto != 0, (Porffor.IR.loadU8(proto, 4) & 0b10000) == 0)) return 0;
  if (holder == 0) return -1;
  return i + 1;
};

// a bit for each type that lacks the key when it has nothing of its own, asked by porf_ic_miss. 7: some kind of function has it
export const __Porffor_object_icAbsentType = (slot: i32, t: i32, key: any, hash: i32): void => {
  let bit: i32 = t & 31;
  if (t == Porffor.TYPES.function) {
    if (Porffor.comptime.flag`hasObject.__Porffor_AsyncFunction_prototype`) if (!__Porffor_object_icLacks(__Porffor_AsyncFunction_prototype, key, hash)) bit = 7;
    if (Porffor.comptime.flag`hasType.__porffor_generator`) if (!__Porffor_object_icLacks(__Porffor_GeneratorFunction_prototype, key, hash)) bit = 7;
    if (Porffor.comptime.flag`hasType.__porffor_asyncgenerator`) if (!__Porffor_object_icLacks(__Porffor_AsyncGeneratorFunction_prototype, key, hash)) bit = 7;
  } else if (Porffor.fastAnd(t != Porffor.TYPES.number, t != Porffor.TYPES.boolean, (t | 0b10000000) != Porffor.TYPES.bytestring, t != Porffor.TYPES.symbol, t != Porffor.TYPES.array)) return;
  Porffor.c`*(u32*)(MEM + (u32)${slot} + PORF_IC_REST + 40u) |= 1u << ${bit};
  porf_ic_link((u32)${slot}, 0);`;
};

export const __Porffor_object_icLacks = (proto: any, key: any, hash: i32): boolean => {
  __Porffor_object_icFlagProto(proto);
  return __Porffor_object_find(proto, key, hash) == 0;
};

export const __Porffor_object_icAt = (holder: any, i: i32): i32 => {
  const shape: i32 = Porffor.IR.loadU16(holder, 6);
  // no shape has that number
  if (shape == 0) return 0xffff0000 | i;
  return (shape << 16) | ((__Porffor_object_slotFlags(holder, i) & 0b0001) << 15) | i;
};

// a site without own data for the receiver's shape keeps where its prototype has the key, 0 when nothing has it
export const __Porffor_object_get_icKeep = (_obj: any, found: i32, slot: i32): any => {
  const obj: i32 = Porffor.IR.ptr(_obj);
  const proto: i32 = Porffor.IR.loadI32(obj, 8);
  if (found != 0) if ((Porffor.IR.loadU8(proto, 4) & 0b10000) == 0) {
    __Porffor_object_icFlagProto(Porffor.as(proto, Porffor.TYPES.object));
    Porffor.c`if (porf_ic_wait < 0) porf_ic_wait = porf_ic_waited += 64;`;
  }
  Porffor.c`const u32 shape = *(const u16*)(MEM + (u32)${obj} + 6);
  porf_ic_link((u32)${slot}, (u32)${proto});
  if (${found} == 0) porf_ic_keep((u32)${slot}, shape, porf_ic_word(0, 0) ^ PORF_IC_ABSENT, 0xffff0000u | PORF_IC_MORE_ABSENT);
    else porf_ic_keep((u32)${slot}, shape, porf_ic_word(0, (u32)${found} - 1u) ^ PORF_IC_PROTO, 0xffff0000u | PORF_IC_MORE_PROTO | ((u32)${found} - 1u));`;
  if (found == 0) return undefined;
  return __Porffor_object_slotValue(Porffor.as(proto, Porffor.TYPES.object), found - 1);
};

// plain objects the site knows nothing of in its words, small enough to need no saved registers
export const __Porffor_object_get_ic = (_obj: any, key: i32, slot: i32): any => {
  // 1 + what get_icKeep takes
  let keep: i32 = 0;
  Porffor.c`const u8* const m = MEM + porf_jv_ptr(${_obj});
  const u32 shape = *(const u16*)(m + 6);
  if (shape != 0) {
    u32* const s = (u32*)(MEM + (u32)${slot});
    const u32* p = s + PORF_IC_REST / 4u;
    if (p[0] != shape) p += 4;
    const u8* from = 0;
    u32 i = 0, hit = 1;
    if (UNLIKELY(p[0] != shape)) {
      hit = 0;
      if (${icMega} != 0) {
        // placed as icMegaAt does. own data was looked for there before
        const u32* const e = (const u32*)(MEM + (u32)${icMega} + ((((u32)${key} >> 2) * 0x9e3779b1u ^ shape * 0x85ebca6bu) >> 20) * 20ull);
        if (e[0] == shape && e[4] == ((u32)${key} & ~1u) && e[3] != (u32)-3 && p[3] >= (u32)${icEpoch}) {
          p = e;
          hit = 1;
        }
      }
    }
    if (hit) {
      const u32 at = p[2], proto = *(const u32*)(m + 8);
      if (p[3] == ~0u) {
        if ((proto == p[1] || proto == 0) && *(const u16*)(MEM + p[1] + 6) == at >> 16) {
          from = MEM + p[1];
          i = at & 0xffffu;
          if (proto != 0 && porf_ic_room(s, shape) && (MEM[proto + 4] & 16u || proto < porf_heap_base || --porf_ic_wait < 0)) ${keep} = (i32)i + 2;
        }
      } else if (p[3] == (u32)${icEpoch} && (proto == 0 || MEM[proto + 4] & 16u)) {
        if (p[1] == 0) {
          if (!porf_ic_room(s, shape)) return JV_UNDEFINED;
          ${keep} = 1;
        } else
        if (*(const u16*)(MEM + p[1] + 6) == at >> 16 && !(at & 0x8000u)) {
          from = MEM + p[1];
          i = at & 0xffffu;
        }
      } else if (UNLIKELY(p[3] == (u32)-2) && !(at & 0x8000u)) {
        from = m;
        i = at & 0xffffu;
      }
    }
    if (from && ${keep} == 0) return (jsval){ ((const jsbits*)(MEM + *(const u32*)(from + 12)))[i] };
  }`;
  if (keep != 0) return __Porffor_object_get_icKeep(_obj, keep - 1, slot);

  if (Porffor.IR.loadU16(_obj, 6) == 0) {
    // null has no size
    const at: i32 = Porffor.IR.loadI32(__Porffor_object_icRest(slot), 36);
    const entryPtr: i32 = Porffor.IR.loadI32(_obj, 12) + at * 20;
    // text at the same address is the same key, but an index can be the same number. bytestring, no accessor
    if (at < Porffor.IR.loadI32(_obj, 0)) if (Porffor.IR.loadI32(entryPtr, 4) == key) if ((Porffor.IR.loadI32(entryPtr, 16) & 0xff0001) == 0xc30000)
      return __Porffor_object_readValue(entryPtr);
    return __Porffor_object_get_icDictionary(_obj, key, slot);
  }
  return __Porffor_object_get_icOther(_obj, key, slot);
};

// a dictionary with the key at another place, or without it
export const __Porffor_object_get_icDictionary = (_obj: any, key: i32, slot: i32): any => {
  let own: i32 = -1;
  Porffor.c`const u8* const m = MEM + porf_jv_ptr(${_obj});
  u32* const s = (u32*)(MEM + (u32)${slot} + PORF_IC_REST);
  const u32 h = s[8], k = (u32)${key};
  if (h != 0) {
    ${own} = porf_dict_search(m, k, h, 2).n;
    if (${own} > 0) {
      u8* const e = MEM + *(const u32*)(m + 12) + (u32)(${own} - 1) * 20ull;
      const u32 w = *(const u32*)(e + 16);
      s[9] = (u32)${own} - 1u;
      // no accessor, no rope
      if (PORF_ENTRY_PLAIN(w)) {
        // the site's text is as good as the one that was there
        if (!(k & 1u)) *(u32*)(e + 4) = k;
        return porf_entry_value(e);
      }
    } else if (${own} == 0 && m != MEM && porf_chain_lacks(m, h)) return JV_UNDEFINED;
  }`;
  if (own == 0) return __Porffor_object_get_icOther(_obj, key, slot);
  return __Porffor_object_get_icSlow(_obj, __Porffor_object_icKey(key), slot);
};

export const __Porffor_object_icKey = (key: i32): any => {
  if (Porffor.comptime.flag`hasType.symbol`) {
    if (key & 1) return Porffor.as(key - 1, Porffor.TYPES.symbol);
  }
  return Porffor.as(key, Porffor.TYPES.bytestring);
};

// a function without an object only has a length, a name and maybe a prototype. async ones and generators inherit from something else
export const __Porffor_object_icBareFunction = (f: any): boolean => {
  if (Porffor.IR.loadI32(f, 8) != 0) return false;
  if (Porffor.comptime.flag`hasObject.__Porffor_AsyncFunction_prototype`) if (__Porffor_funcLut_coroKind(f) == 1) return false;
  if (Porffor.comptime.flag`hasType.__porffor_generator`) if (__Porffor_funcLut_coroKind(f) == 2) return false;
  if (Porffor.comptime.flag`hasType.__porffor_asyncgenerator`) if (__Porffor_funcLut_coroKind(f) == 4) return false;
  return true;
};

// what holds the properties of anything but objects and functions, 0 for none
export const __Porffor_object_icOwn = (_obj: any, type: i32): i32 => {
  let own: i32 = 0;
  Porffor.c`${own} = porf_own_props[${type}];`;
  return own == 0 ? 0 : __Porffor_object_underlyingPtr(_obj);
};

// a site takes 0x20000 | type for the shape of what has none, else its shape with the type and bit 24
export const __Porffor_object_icTag = (own: i32, type: i32): i32 => own == 0 ? 0x20000 | type : 0x1000000 | type << 16;

// functions, other types, getters, and dictionaries that don't have the key
export const __Porffor_object_get_icOther = (_obj: any, key: i32, slot: i32): any => {
  const type: i32 = Porffor.type(_obj);
  // where a shape, prototype and values are, 0 has none
  let obj: i32 = 0;
  let tag: i32 = 0;
  if (type == Porffor.TYPES.object) obj = Porffor.IR.ptr(_obj);
    else {
      if (type == Porffor.TYPES.function) {
        obj = Porffor.IR.loadI32(_obj, 8);
        tag = __Porffor_object_icBareFunction(_obj) ? 0x20000 | type : 0x10000;
      } else {
        if (Porffor.comptime.flag`hasFunc.Proxy`) {
          if (type == Porffor.TYPES.proxy) {
            if (Porffor.IR.loadI32(_obj, 0) == 2) return __Porffor_proxy_get(_obj, __Porffor_object_icKey(key), _obj);
            return __Porffor_object_get_icSlow(_obj, __Porffor_object_icKey(key), slot);
          }
        }
        obj = __Porffor_object_icOwn(_obj, type);
        tag = __Porffor_object_icTag(obj, type);
      }

      if (obj != 0) Porffor.c`u32 at;
      if (porf_ic_has((u32)${obj}, (u32)${slot}, &at)) return porf_ic_own((u32)${obj}, at);
      const u32 more = porf_ic_more((const u32*)(MEM + (u32)${slot}), *(const u16*)(MEM + (u32)${obj} + 6));
      if (more < PORF_IC_MORE_ABSENT) return porf_ic_at(MEM + (u32)${obj}, more);`;
    }

  let get: i32 = 0;
  let lacks: i32 = 0;
  Porffor.c`const u8* const m = MEM + (u32)${obj};
    const u32 shape = *(const u16*)(m + 6);
    u32 proto = *(const u32*)(m + 8);
    // see icAbove
    if ((u32)${tag} == 0x10000u && m[5] == 6) {
      proto = *(const u32*)(MEM + proto + 8);
      if (proto == 0) proto = 1;
    }
    const u32 id = (shape | (u32)${tag}) == 0 && m != MEM && (proto == 0 || m[5] == 7) ? proto >> 3 | 0x80000000u : shape | (u32)${tag};
    if (id & 0x8000ffffu) {
      u32* const s = (u32*)(MEM + (u32)${slot});
      const u8* from = 0;
      u32 at = 0;
      u32* const rest = s + PORF_IC_REST / 4u;
      u32* p = rest[0] == id ? rest : rest + 4;
      if (${icMega} != 0 && p[0] != id) {
        // placed as icMegaAt does
        const u32* const e = (const u32*)(MEM + (u32)${icMega} + ((((u32)${key} >> 2) * 0x9e3779b1u ^ id * 0x85ebca6bu) >> 20) * 20ull);
        if (e[0] == id && e[4] == ((u32)${key} & ~1u)) {
          if (e[3] == (u32)-3) {
            porf_ic_put((u32)${slot}, shape, e[1]);
            return porf_ic_own((u32)${obj}, e[1]);
          }
          if (rest[0] == 0) p = rest;
          memcpy(p, e, 16);
        }
      }
      if (p[0] == id) {
        const u32 holder = p[1], epoch = p[3];
        at = p[2];
        if (epoch == (u32)-2) from = m;
          else if (epoch >= (u32)-4 ? proto == holder || proto == 0 : epoch == (u32)${icEpoch} && (proto == 0 || MEM[proto + 4] & 16u)) {
            if (holder == 0) {
              // another place may have looked: for the types of icAbsentType their bit is enough here too from now on
              const u32 t = (u32)${type} & 63u;
              if (${tag} >> 16 != 2 || t > 8u || !(0x16eu >> t & 1u) || rest[10] >> (t == 6u ? 7u : t) & 1u) return JV_UNDEFINED;
              ${lacks} = 1;
            } else from = MEM + holder;
          }
        if (from && *(const u16*)(from + 6) != at >> 16) {
          // a dictionary's entry says whose it is. no accessor, no rope
          if (at >> 16 == 0xffffu && *(const u16*)(from + 6) == 0 && (at & 0xffffu) < *(const u32*)from) {
            const u8* const e = MEM + *(const u32*)(from + 12) + (at & 0xffffu) * 20ull;
            const u32 w = *(const u32*)(e + 16);
            if (*(const u32*)(e + 4) == ((u32)${key} & ~1u) && (w >> 16 & 255u) == ((u32)${key} & 1u ? 5u : 195u) && PORF_ENTRY_PLAIN(w))
              return porf_entry_value(e);
          }
          from = 0;
        }
      }
      if (from) {
        const jsbits b = ((const jsbits*)(MEM + *(const u32*)(from + 12)))[at & 0x7fffu];
        if ((at & 0x8000u) == 0) return (jsval){ b };
        ${get} = *(const i32*)(MEM + (u32)b);
        if (${get} == 0) return JV_UNDEFINED;
      }
    }`;
  if (get != 0) return Porffor.callThis(Porffor.as(get, Porffor.TYPES.function), _obj);
  if (lacks != 0) {
    const k: any = __Porffor_object_icKey(key);
    __Porffor_object_icAbsentType(slot, type, k, __Porffor_object_icHash(k, slot));
    return undefined;
  }

  if (tag == 0x10000) {
    // a dictionary, those nothing asked yet have no size
    const at: i32 = Porffor.IR.loadI32(__Porffor_object_icRest(slot), 36);
    const entryPtr: i32 = Porffor.IR.loadI32(obj, 12) + at * 20;
    if (Porffor.fastAnd(Porffor.IR.loadU16(obj, 6) == 0, at < Porffor.IR.loadI32(obj, 0)))
      if (Porffor.IR.loadI32(entryPtr, 4) == key) if ((Porffor.IR.loadI32(entryPtr, 16) & 0xff0001) == 0xc30000)
        return __Porffor_object_readValue(entryPtr);
  }

  return __Porffor_object_get_icSlow(_obj, __Porffor_object_icKey(key), slot);
};

// primitives, and arrays and collections without properties of their own
export const __Porffor_object_icBare = (_obj: any, t: i32): boolean => {
  if (Porffor.fastOr(t == Porffor.TYPES.number, t == Porffor.TYPES.boolean, (t | 0b10000000) == Porffor.TYPES.bytestring)) return true;
  if (Porffor.fastOr(t == Porffor.TYPES.array, Porffor.fastAnd(t >= Porffor.TYPES.uint8clampedarray, t <= Porffor.TYPES.float64array))) return Porffor.IR.loadI32(_obj, 12) == 0;
  if (t == Porffor.TYPES.function) return __Porffor_object_icBareFunction(_obj);
  if (t == Porffor.TYPES.regexp) return Porffor.IR.loadU8(_obj, 20) == 0;
  // not types that materialize own props, see underlyingToRead
  if (Porffor.fastOr(
    Porffor.fastAnd(t >= Porffor.TYPES.date, t <= Porffor.TYPES.dataview),
    Porffor.fastAnd(t >= Porffor.TYPES.weakref, t <= Porffor.TYPES.promise),
    Porffor.fastAnd(t >= Porffor.TYPES.__porffor_iteratorhelper, t <= Porffor.TYPES.__porffor_regexpstringiterator),
    t == Porffor.TYPES.symbol
  )) return __Porffor_object_icOwn(_obj, t) == 0;
  return false;
};

// function props live in their underlying object, whose shape doesn't fix the prototype: their shape keys are tagged
export const __Porffor_object_get_icSlow = (_obj: any, key: any, slot: i32): any => {
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(_obj) == Porffor.TYPES.proxy) {
      const exports: any = __Porffor_proxy_exports(_obj, key);
      if (Porffor.type(exports) != Porffor.TYPES.object) return __Porffor_proxy_get(_obj, key, _obj);
      _obj = exports;
    }
  }
  if (Porffor.type(_obj) == Porffor.TYPES.regexp) if (__Porffor_object_regexLiKey(_obj, key)) return Porffor.IR.loadI32(_obj, 8);
  const rest: i32 = __Porffor_object_icRest(slot);
  let hash: i32 = Porffor.IR.loadI32(rest, 32);
  if (hash == 0) hash = __Porffor_object_icHash(key, slot);
  let obj: i32 = 0;
  let tag: i32 = 0;
  if (Porffor.type(_obj) == Porffor.TYPES.object) obj = Porffor.IR.ptr(_obj);
    else if (Porffor.type(_obj) == Porffor.TYPES.function) {
      if (__Porffor_object_icBareFunction(_obj)) tag = 0x20000 | Porffor.TYPES.function;
        else {
          obj = __Porffor_object_underlyingPtr(_obj);
          tag = 0x10000;
        }
    } else {
      obj = __Porffor_object_icOwn(_obj, Porffor.type(_obj));
      tag = __Porffor_object_icTag(obj, Porffor.type(_obj));
    }

  if (Porffor.fastAnd(obj == 0, (tag >> 16) == 2)) {
    if (__Porffor_object_icBare(_obj, Porffor.type(_obj))) {
      const shapeKey: i32 = tag;
      for (let p: i32 = rest; p < rest + 32; p += 16) {
        if (Porffor.fastOr(Porffor.IR.loadI32(p, 0) != shapeKey, Porffor.IR.loadI32(p, 12) != icEpoch)) continue;
        const holder: i32 = Porffor.IR.loadI32(p, 4);
        if (holder == 0) {
          __Porffor_object_icAbsentType(slot, Porffor.type(_obj), key, hash);
          return undefined;
        }
        return __Porffor_object_slotRead(Porffor.as(holder, Porffor.TYPES.object), __Porffor_object_icIndex(Porffor.IR.loadI32(p, 8)), _obj);
      }
      if (icMega != 0) {
        const p: i32 = __Porffor_object_icMegaAt(shapeKey, Porffor.IR.ptr(key));
        if (Porffor.fastAnd(Porffor.IR.loadI32(p, 0) == shapeKey, Porffor.IR.loadI32(p, 16) == Porffor.IR.ptr(key), Porffor.IR.loadI32(p, 12) == icEpoch)) {
          const holder: i32 = Porffor.IR.loadI32(p, 4);
          if (holder == 0) {
            __Porffor_object_icAbsentType(slot, Porffor.type(_obj), key, hash);
            return undefined;
          }
          return __Porffor_object_slotRead(Porffor.as(holder, Porffor.TYPES.object), __Porffor_object_icIndex(Porffor.IR.loadI32(p, 8)), _obj);
        }
      }
    }
  } else if (obj != 0) {
    const shape: i32 = Porffor.IR.loadU16(obj, 6);
    if (shape == 0) {
      const at: i32 = Porffor.IR.loadI32(rest, 36);
      if (at < Porffor.IR.loadI32(obj, 0)) {
        const entryPtr: i32 = Porffor.IR.loadI32(obj, 12) + at * 20;
        if (Porffor.fastAnd(Porffor.IR.loadI32(entryPtr, 0) == hash, Porffor.IR.loadU8(entryPtr, 18) == Porffor.type(key), (Porffor.IR.loadU8(entryPtr, 16) & 0b0001) == 0))
          if (Porffor.IR.loadI32(entryPtr, 4) == Porffor.IR.ptr(key) || Porffor.type(key) == Porffor.TYPES.bytestring && Porffor.strcmp(key, Porffor.as(Porffor.IR.loadI32(entryPtr, 4), Porffor.TYPES.bytestring))) {
            // the site's static key is as good, its address is enough next time
            Porffor.IR.storeI32(entryPtr, 4, Porffor.IR.ptr(key));
            return __Porffor_object_readValue(entryPtr);
          }
      }
    } else {
      const values: i32 = Porffor.IR.loadI32(obj, 12);
      const shapeKey: i32 = shape | tag;
      for (let p: i32 = rest; p < rest + 32; p += 16) {
        if (Porffor.IR.loadI32(p, 0) != shapeKey) continue;

        // the receiver's own prototype, still of the shape holding a data value there
        let holder: i32 = Porffor.IR.loadI32(p, 4);
        const at: i32 = Porffor.IR.loadI32(p, 8);
        if (Porffor.fastAnd(Porffor.IR.loadI32(p, 12) == -1, at > 0xffff, Porffor.fastOr(holder == Porffor.IR.loadI32(obj, 8), Porffor.IR.loadI32(obj, 8) == 0))) {
          if (Porffor.IR.loadU16(holder, 6) == ((at >> 16) & 0xffff)) {
            const i: i32 = at & 0xffff;
            const values: i32 = Porffor.IR.loadI32(holder, 12);
            return __Porffor_object_valueRead(values, i);
          }
        }

        const found: i32 = __Porffor_object_icEntry(obj, p, hash);
        if (found == -1) return undefined;
        if (Porffor.IR.loadI32(p, 12) == -2) holder = obj;
        if (found != 0) return __Porffor_object_slotRead(Porffor.as(holder, Porffor.TYPES.object), found - 1, _obj);
        break;
      }

      if (icMega != 0) {
        const p: i32 = __Porffor_object_icMegaAt(shapeKey, Porffor.IR.ptr(key));
        if (Porffor.fastAnd(Porffor.IR.loadI32(p, 0) == shapeKey, Porffor.IR.loadI32(p, 16) == Porffor.IR.ptr(key))) {
          const epoch: i32 = Porffor.IR.loadI32(p, 12);
          if (epoch == -3) {
            const idx: i32 = Porffor.IR.loadI32(p, 8);
            Porffor.c`porf_ic_put((u32)${slot}, (u32)${shape}, ((const u32*)(MEM + (u32)${p}))[1]);`;
            return __Porffor_object_valueRead(values, idx);
          }
          let holder: i32 = Porffor.IR.loadI32(p, 4);
          if (Porffor.fastAnd(holder == 0, epoch == icEpoch)) {
            const proto: i32 = __Porffor_object_icAbove(obj);
            if (Porffor.fastOr(proto == 0, (Porffor.IR.loadU8(proto, 4) & 0b10000) != 0)) {
              __Porffor_object_icStoreProto(slot, shapeKey, 0, 0, epoch);
              return undefined;
            }
          }
          const i: i32 = __Porffor_object_icEntry(obj, p, hash);
          if (i != 0) {
            // warm this site too
            __Porffor_object_icStoreProto(slot, shapeKey, holder, Porffor.IR.loadI32(p, 8), epoch);
            if (epoch == -2) holder = obj;
            if (i == -1) return undefined;
            return __Porffor_object_slotRead(Porffor.as(holder, Porffor.TYPES.object), i - 1, _obj);
          }
        }
      }

      // megamorphic sites: objects of other shapes often have the key where the cached ones do
      const size: i32 = Porffor.IR.loadU16(obj, 0);
      const desc: i32 = __Porffor_object_shapeDescriptors(shape);
      for (let n: i32 = 0; n < 16; n++) {
        const word: i32 = Porffor.IR.loadI32(slot + n * 4, 0);
        if (Porffor.fastOr(word == 0, ((word >> 18) & 3) != (n >> 2 ^ 3))) continue;
        let i: i32 = 0;
        Porffor.c`${i} = (i32)porf_ic_index((u32)${word});`;
        if (i >= size) continue;
        const d: i32 = desc + 8 + i * 12;
        if (Porffor.fastAnd(Porffor.IR.loadI32(d, 0) == hash, (Porffor.IR.loadU8(d, 8) & 0b0001) == 0)) {
          // the same key can be another string, or another key have its hash
          if (Porffor.IR.loadI32(d, 4) != Porffor.IR.ptr(key)) {
            if (Porffor.fastOr(Porffor.IR.loadU8(d, 9) == Porffor.TYPES.symbol, Porffor.type(key) == Porffor.TYPES.symbol)) break;
            if (!Porffor.strcmp(key, Porffor.as(Porffor.IR.loadI32(d, 4), Porffor.IR.loadU8(d, 9)))) break;
          }
          __Porffor_object_icStoreOwn(slot, shape, shapeKey, key, i);
          return __Porffor_object_valueRead(values, i);
        }
      }
    }
  }

  return __Porffor_object_get_icMiss(_obj, key, hash, slot);
};

export const __Porffor_object_get_icMiss = (_obj: any, key: any, hash: i32, slot: i32): any => {
  let o: any = _obj;
  let tag: i32 = 0;
  if (Porffor.type(_obj) == Porffor.TYPES.function) {
    tag = 0x20000 | Porffor.TYPES.function;
    if (Porffor.fastOr(!__Porffor_object_icBareFunction(_obj), key == 'length', key == 'name', key == 'prototype')) {
      o = __Porffor_object_underlying(_obj);
      tag = 0x10000;
    }
  } else if (Porffor.type(_obj) != Porffor.TYPES.object) {
    const props: i32 = __Porffor_object_icOwn(_obj, Porffor.type(_obj));
    if (Porffor.fastOr(__Porffor_array_isLengthKey(key), __Porffor_array_propertyKeyIndex(key) != -1)) return __Porffor_object_get_withHash(_obj, key, hash);
    if (props == 0) if (!__Porffor_object_icBare(_obj, Porffor.type(_obj))) return __Porffor_object_get_withHash(_obj, key, hash);
    if (Porffor.fastAnd(Porffor.type(_obj) >= Porffor.TYPES.uint8clampedarray, Porffor.type(_obj) <= Porffor.TYPES.float64array))
      if (Porffor.type(__Porffor_typedArray_numericKey(key)) == Porffor.TYPES.number) return __Porffor_object_get_withHash(_obj, key, hash);
    tag = __Porffor_object_icTag(props, Porffor.type(_obj));
    if (props != 0) o = Porffor.as(props, Porffor.TYPES.object);
  } else if (Porffor.IR.ptr(_obj) == 0) return __Porffor_object_get_withHash(_obj, key, hash);

  let shape: i32 = 0;
  const bare: boolean = (tag >> 16) == 2;
  if (!bare) shape = Porffor.IR.loadU16(o, 6);
  let shapeKey: i32 = shape | tag;
  let own: i32 = 0;
  if (!bare) own = __Porffor_object_find(o, key, hash);
  if (own != 0) {
    if (shape != 0) {
      if ((__Porffor_object_slotFlags(o, own - 1) & 0b0001) == 0) {
        __Porffor_object_icStoreOwn(slot, shape, shapeKey, key, own - 1);
      } else {
        const at: i32 = __Porffor_object_icAt(o, own - 1);
        __Porffor_object_icStoreMega(shapeKey, Porffor.IR.ptr(key), 0, at, -2);
        __Porffor_object_icStoreProto(slot, shapeKey, 0, at, -2);
      }
    } else Porffor.IR.storeI32(__Porffor_object_icRest(slot), 36, own - 1);
    return __Porffor_object_slotRead(o, own - 1, _obj);
  }

  // own miss: walk the chain, flagging it, and cache where the key was found
  if (Porffor.fastAnd(shape == 0, !bare)) {
    if (tag != 0) return __Porffor_object_get_withHash(_obj, key, hash);
    let lacks: i32 = 0;
    Porffor.c`const u8* const m = MEM + porf_jv_ptr(${o});
      ${lacks} = porf_chain_lacks(m, (u32)${hash});
      ${shapeKey} = (i32)(*(const u32*)(m + 8) >> 3 | 0x80000000u);`;
    if (lacks) return undefined;
  }
  let obj: any = undefined;
  if (tag == 0x10000) obj = __Porffor_object_getPrototypeWithHidden(_obj, Porffor.TYPES.function);
    else {
      let protoType: i32 = Porffor.TYPES.undefined;
      if (!bare) protoType = Porffor.IR.loadU8(o, 5);
      if (protoType == Porffor.TYPES.object) obj = Porffor.as(Porffor.IR.loadI32(o, 8), Porffor.TYPES.object);
        else if (protoType == Porffor.TYPES.undefined) {
          if (tag == 0) obj = __Object_prototype;
            else obj = __Porffor_object_underlying(__Porffor_object_getHiddenPrototype(Porffor.type(_obj)));
        }
    }

  const first: any = obj;
  let lastProto: any = undefined;
  while (true) {
    // the last one
    if (Porffor.type(lastProto) != Porffor.TYPES.undefined) if (Porffor.fastOr(Porffor.IR.ptr(obj) == 0, Porffor.IR.ptr(obj) == Porffor.IR.ptr(lastProto))) {
      if (Porffor.type(obj) != Porffor.TYPES.object) return __Porffor_object_get_withHash(_obj, key, hash);
      __Porffor_object_icFlagChainTo(first, lastProto);
      __Porffor_object_icStoreMega(shapeKey, Porffor.IR.ptr(key), 0, 0, icEpoch);
      __Porffor_object_icStoreProto(slot, shapeKey, 0, 0, icEpoch);
      if (bare) __Porffor_object_icAbsentType(slot, Porffor.type(_obj), key, hash);
      return undefined;
    }

    const next: any = obj;
    const ofFunction: boolean = Porffor.type(obj) == Porffor.TYPES.function;
    if (Porffor.fastOr(Porffor.type(obj) != Porffor.TYPES.object && !ofFunction, Porffor.IR.ptr(obj) == 0)) return __Porffor_object_get_withHash(_obj, key, hash);
    if (ofFunction) obj = __Porffor_object_underlying(obj);
    const found: i32 = __Porffor_object_find(obj, key, hash);
    if (found != 0) {
      // too far into a dictionary for a cached index
      if (found > 65535) return __Porffor_object_slotRead(obj, found - 1, _obj);
      let epoch: i32 = -1;
      if (Porffor.fastOr(bare, Porffor.IR.ptr(next) != Porffor.IR.ptr(first))) {
        __Porffor_object_icFlagChainTo(first, next);
        epoch = icEpoch;
      }
      const at: i32 = __Porffor_object_icAt(obj, found - 1);
      if ((at >> 16) == -1) {
        // the site's text is as good as the one there, its address is enough next time
        const entryPtr: i32 = __Porffor_object_entriesPtr(obj) + (found - 1) * 20;
        if (Porffor.fastAnd(Porffor.IR.loadU8(entryPtr, 18) == Porffor.TYPES.bytestring, Porffor.type(key) == Porffor.TYPES.bytestring)) Porffor.IR.storeI32(entryPtr, 4, Porffor.IR.ptr(key));
      } else if (Porffor.fastAnd(epoch == -1, (at & 0x8000) != 0)) epoch = -4;
      __Porffor_object_icStoreMega(shapeKey, Porffor.IR.ptr(key), Porffor.IR.ptr(obj), at, epoch);
      __Porffor_object_icStoreProto(slot, shapeKey, Porffor.IR.ptr(obj), at, epoch);
      return __Porffor_object_slotRead(obj, found - 1, _obj);
    }

    lastProto = next;
    obj = __Porffor_object_getPrototypeWithHidden(next, Porffor.type(next));
  }
};

// flags each prototype from the receiver's first up to the holder
export const __Porffor_object_icFlagChainTo = (obj: any, holder: any): void => {
  while (true) {
    __Porffor_object_icFlagProto(Porffor.type(obj) == Porffor.TYPES.function ? __Porffor_object_underlying(obj) : obj);
    if (Porffor.IR.ptr(obj) == Porffor.IR.ptr(holder)) return;
    const next: any = __Porffor_object_getPrototypeWithHidden(obj, Porffor.type(obj));
    if (Porffor.fastOr(Porffor.type(next) != Porffor.TYPES.object && Porffor.type(next) != Porffor.TYPES.function, Porffor.IR.ptr(next) == 0, Porffor.IR.ptr(next) == Porffor.IR.ptr(obj))) return;
    obj = next;
  }
};

export const __Porffor_object_in_ic = (_obj: any, key: i32, slot: i32): boolean => {
  const k: any = __Porffor_object_icKey(key);
  if (Porffor.type(_obj) == Porffor.TYPES.object) if (Porffor.IR.ptr(_obj) != 0) {
    const obj: i32 = Porffor.IR.ptr(_obj);
    const shape: i32 = Porffor.IR.loadU16(obj, 6);
    if (shape != 0) {
      const own: i32 = Porffor.IR.loadI32(slot + (shape & 15) * 4, 0);
      if (((own >> 16) & 0xffff) == shape) return true;

      const hash: i32 = __Porffor_object_icHash(k, slot);
      const rest: i32 = __Porffor_object_icRest(slot);
      for (let p: i32 = rest; p < rest + 32; p += 16) {
        if (Porffor.IR.loadI32(p, 0) == shape) if (__Porffor_object_icEntry(obj, p, hash) == -1) return false;
      }

      const found: i32 = __Porffor_object_find(_obj, k, hash);
      if (found != 0) {
        Porffor.IR.storeI32(slot + (shape & 15) * 4, 0, (shape << 16) | (found - 1));
        return true;
      }

      let proto: any = undefined;
      const protoType: i32 = Porffor.IR.loadU8(obj, 5);
      if (protoType == Porffor.TYPES.undefined) proto = __Object_prototype;
        else if (protoType == Porffor.TYPES.object) proto = Porffor.as(Porffor.IR.loadI32(obj, 8), Porffor.TYPES.object);
      const first: any = proto;
      while (true) {
        if (Porffor.fastOr(Porffor.type(proto) != Porffor.TYPES.object, Porffor.IR.ptr(proto) == 0)) break;
        if (__Porffor_object_find(proto, k, hash) != 0) return true;

        let next: any = __Porffor_object_getPrototype(proto);
        if (Porffor.type(next) == Porffor.TYPES.undefined) next = __Object_prototype;
        if (Porffor.type(next) == Porffor.TYPES.object) if (Porffor.fastOr(Porffor.IR.ptr(next) == 0, Porffor.IR.ptr(next) == Porffor.IR.ptr(proto))) {
          __Porffor_object_icFlagChainTo(first, proto);
          __Porffor_object_icStoreProto(slot, shape, 0, 0, icEpoch);
          return false;
        }
        proto = next;
      }
    } else {
      const hash: i32 = __Porffor_object_icHash(k, slot);
      let has: i32 = 0;
      Porffor.c`const u8* const m = MEM + (u32)${obj};
        const i32 n = porf_dict_search(m, (u32)${key}, (u32)${hash}, 0).n;
        ${has} = n > 0 ? 1 : n == 0 && porf_chain_lacks(m, (u32)${hash}) ? -1 : 0;`;
      if (has != 0) return has > 0;
    }
  }

  return __Porffor_object_in(_obj, k);
};

export const __Porffor_object_icMegaMake = (): void => {
  icMega = Porffor.malloc(4096 * 20);
  Porffor.IR.fill(icMega, 0, 4096 * 20);
  Porffor.c`
#ifdef PORF_IC_SITES
  porf_ic_mega = (u32)${icMega};
#endif
  `;
};

// to: the shape after adding the key, else it is at i
export const __Porffor_object_icStoreMegaSet = (shape: i32, hash: i32, keyPtr: i32, to: i32, i: i32): void => {
  if (icMega == 0) __Porffor_object_icMegaMake();
  const p: i32 = icMega + (__Porffor_object_hashAvalanche(hash ^ (shape << 15) ^ 0x5bd1e995) & 4095) * 20;
  Porffor.IR.storeI32(p, 0, shape | 0x40000);
  Porffor.IR.storeI32(p, 4, to);
  Porffor.IR.storeI32(p, 8, i);
  Porffor.IR.storeI32(p, 12, icEpoch);
  Porffor.IR.storeI32(p, 16, keyPtr);
};

export const __Porffor_object_icStoreMega = (shape: i32, keyPtr: i32, holder: i32, i: i32, epoch: i32): void => {
  if (icMega == 0) __Porffor_object_icMegaMake();
  const p: i32 = __Porffor_object_icMegaAt(shape, keyPtr);
  Porffor.IR.storeI32(p, 0, shape);
  Porffor.IR.storeI32(p, 4, holder);
  Porffor.IR.storeI32(p, 8, i);
  Porffor.IR.storeI32(p, 12, epoch);
  Porffor.IR.storeI32(p, 16, keyPtr);
};

// the first entry if it is the receiver shape's or empty, else the second
export const __Porffor_object_icStoreProto = (slot: i32, shape: i32, holder: i32, i: i32, epoch: i32): void => {
  let p: i32 = __Porffor_object_icRest(slot);
  if (Porffor.fastAnd(Porffor.IR.loadI32(p, 0) != shape, Porffor.IR.loadI32(p, 0) != 0)) p += 16;
  Porffor.IR.storeI32(p, 0, shape);
  Porffor.IR.storeI32(p, 4, holder);
  Porffor.IR.storeI32(p, 8, i);
  Porffor.IR.storeI32(p, 12, epoch);
};

export const __Porffor_object_get_withHash = (_obj: any, key: any, hash: i32): any => {
  let obj: any = _obj;
  const trueType: i32 = Porffor.type(obj);
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (trueType == Porffor.TYPES.proxy) return __Porffor_proxy_get(_obj, key, _obj);
  }
  if (trueType == Porffor.TYPES.object) {
    if (Porffor.IR.ptr(obj) == 0) __Porffor_object_refuseNil(_obj, key, 0);
  } else {
    if (trueType == Porffor.TYPES.undefined) __Porffor_object_refuseNil(_obj, key, 0);
    if (trueType == Porffor.TYPES.regexp) if (__Porffor_object_regexLiKey(_obj, key)) return Porffor.IR.loadI32(_obj, 8);
    // own elements are not in the underlying object
    if (Porffor.fastOr(trueType == Porffor.TYPES.array, __Porffor_object_isStringType(trueType), Porffor.fastAnd(trueType >= Porffor.TYPES.uint8clampedarray, trueType <= Porffor.TYPES.float64array))) return __Porffor_object_get(_obj, key);
    obj = trueType == Porffor.TYPES.regexp ? __Porffor_object_regexOwn(_obj) : __Porffor_object_underlyingToRead(obj, trueType);
  }

  return __Porffor_object_getWith(_obj, obj, key, hash, 0);
};

export const __Porffor_object_setIndexProto = (_obj: any, key: any, hash: i32, value: any, strict: boolean): boolean => {
  let proto: any = __Porffor_object_getPrototypeWithHidden(_obj, Porffor.type(_obj));
  for (let depth: i32 = 0; depth < 10000; depth++) {
    if (proto == null) break;
    let other: i32 = __Porffor_object_hasElements(Porffor.type(proto));
    if (Porffor.comptime.flag`hasFunc.Proxy`) {
      if (Porffor.type(proto) == Porffor.TYPES.proxy) other = 1;
    }
    if (other != 0) {
      if (__Porffor_object_setWithReceiver(proto, key, value, _obj)) return true;
      if (strict) throw new TypeError('Cannot assign to read only property');
      return true;
    }

    const o: any = Porffor.type(proto) == Porffor.TYPES.object ? proto : __Porffor_object_underlying(proto);
    if (Porffor.type(o) != Porffor.TYPES.object) break;
    const slot: i32 = __Porffor_object_find(o, key, hash);
    if (slot != 0) {
      const tail: i32 = __Porffor_object_slotFlags(o, slot - 1);
      if (tail & 0b0001) {
        const set: Function = __Porffor_object_slotSetter(o, slot - 1);
        if (Porffor.IR.ptr(set) != 0) {
          Porffor.callThis(set, _obj, value);
          return true;
        }
      } else if (tail & 0b1000) return false;

      if (strict) __Porffor_object_refuseWrite(_obj, key, _obj);
      return true;
    }

    let next: any = __Porffor_object_getPrototype(o);
    if (Porffor.type(next) == Porffor.TYPES.undefined) next = Porffor.IR.ptr(o) == Porffor.IR.ptr(__Object_prototype) ? null : __Object_prototype;
    if (next != null) if (Porffor.IR.ptr(next) == Porffor.IR.ptr(proto)) break;
    proto = next;
  }

  return false;
};

// what OrdinarySet asks its receiver: 0 no such property, 1 a writable value, 2 anything else
export const __Porffor_object_ownState = (obj: any, key: any, hash: i32): i32 => {
  const flags: i32 = __Porffor_object_ownFlags(obj, key, hash);
  if (flags == -1) return 0;
  return (flags & 0b1001) == 0b1000 ? 1 : 2;
};

// what obj's own property key is: 1 accessor, 2 configurable, 4 enumerable, 8 writable, -1 when there is none
export const __Porffor_object_ownFlags = (obj: any, key: any, hash: i32): i32 => {
  if (Porffor.type(obj) == Porffor.TYPES.object) {
    const slot: i32 = __Porffor_object_find(obj, key, hash);
    return slot == 0 ? -1 : __Porffor_object_slotFlags(obj, slot - 1);
  }
  if (Porffor.type(obj) == Porffor.TYPES.array) if (Porffor.IR.loadI32(obj, 12) == 0) {
    const index: i32 = __Porffor_array_propertyKeyIndex(key);
    if (index != -1) return __Porffor_array_has(obj as any[], index) ? 0b1110 : -1;
    return __Porffor_array_isLengthKey(key) ? 0b1000 : -1;
  }
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(obj) == Porffor.TYPES.proxy) return __Porffor_proxy_ownFlags(obj, key);
  }
  return __Porffor_object_descFlags(__Reflect_getOwnPropertyDescriptor(obj, key));
};

export const __Porffor_object_descFlags = (desc: any): i32 => {
  if (desc === undefined) return -1;
  let flags: i32 = 0;
  if ('get' in desc) flags = 1;
    else if (desc.writable) flags = 0b1000;
  if (desc.configurable) flags |= 0b0010;
  if (desc.enumerable) flags |= 0b0100;
  return flags;
};

// then its [[DefineOwnProperty]]: a new value (state 1), or a new property
export const __Porffor_object_defineValue = (obj: any, key: any, hash: i32, value: any, state: i32): boolean => {
  if (Porffor.type(obj) == Porffor.TYPES.object) {
    let slot: i32 = __Porffor_object_find(obj, key, hash);
    if (Porffor.fastAnd(slot == 0, state == 0)) if (!__Porffor_object_isInextensible(obj)) slot = __Porffor_object_add(obj, key, hash, 0b1110) + 1;
    if (slot != 0) if ((__Porffor_object_slotFlags(obj, slot - 1) & 0b1001) == 0b1000) {
      __Porffor_object_slotWrite(obj, slot - 1, value);
      return true;
    }
  }
  if (Porffor.type(obj) == Porffor.TYPES.array) if (Porffor.IR.loadI32(obj, 12) == 0) {
    const index: i32 = __Porffor_array_propertyKeyIndex(key);
    if (index != -1) {
      (obj as any[])[index] = value;
      return true;
    }
    if (__Porffor_array_isLengthKey(key)) {
      __Porffor_array_setLengthValue(obj as any[], value, false);
      return true;
    }
  }
  if (state == 1) return __Reflect_defineProperty(obj, key, { value });
  return __Reflect_defineProperty(obj, key, { value, writable: true, enumerable: true, configurable: true });
};

// OrdinarySet with a receiver
export const __Porffor_object_setWithReceiver = (obj: any, key: any, value: any, receiver: any): boolean => {
  key = ecma262.ToPropertyKey(key);
  const hash: i32 = __Porffor_object_hash(key);
  let proto: any = obj;
  while (proto != null) {
    if (Porffor.comptime.flag`hasFunc.Proxy`) {
      if (Porffor.type(proto) == Porffor.TYPES.proxy) return __Porffor_proxy_set(proto, key, value, receiver);
    }

    let holder: any = proto;
    if (Porffor.type(proto) != Porffor.TYPES.object) {
      if (Porffor.type(proto) == Porffor.TYPES.stringobject) if (__Porffor_string_ownGet(proto, key) !== undefined) return false;
      if (Porffor.fastAnd(Porffor.type(proto) >= Porffor.TYPES.uint8clampedarray, Porffor.type(proto) <= Porffor.TYPES.float64array)) {
        const element: i32 = __Porffor_object_ownElement(proto, key);
        if (element == -1) return true;
        if (element == 1) break;
      }
      if (Porffor.type(proto) == Porffor.TYPES.array) {
        const index: i32 = __Porffor_array_propertyKeyIndex(key);
        if (index != -1) {
          if (__Porffor_array_has(proto as any[], index)) {
            if (__Porffor_array_fixed(proto as any[]) == 2) return false;
            break;
          }
        } else if (Porffor.IR.loadI32(proto, 12) == 0) if (__Porffor_array_isLengthKey(key)) break;
      }
      holder = __Porffor_object_underlyingToRead(proto, Porffor.type(proto));
    }
    const slot: i32 = holder == null ? 0 : __Porffor_object_find(holder, key, hash);
    if (slot != 0) {
      const tail: i32 = __Porffor_object_slotFlags(holder, slot - 1);
      if ((tail & 0b0001) == 0) {
        if ((tail & 0b1000) == 0) return false;
        break;
      }

      const set: Function = __Porffor_object_slotSetter(holder, slot - 1);
      if (Porffor.IR.ptr(set) == 0) return false;
      Porffor.callThis(set, receiver, value);
      return true;
    }

    const next: any = __Porffor_object_getPrototypeWithHidden(proto, Porffor.type(proto));
    if (Porffor.IR.ptr(next) == Porffor.IR.ptr(proto)) break;
    proto = next;
  }

  if (!Porffor.object.isObject(receiver)) return false;
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(receiver) == Porffor.TYPES.proxy) return __Porffor_proxy_setOwn(receiver, key, hash, value);
  }
  const state: i32 = __Porffor_object_ownState(receiver, key, hash);
  return state != 2 && __Porffor_object_defineValue(receiver, key, hash, value, state);
};

// per-site set caches, empty words 0:
//  0-15: direct mapped by shape & 15, own data that can be written, or as what is absent the shape that comes from adding the key,
//   which nobody up the prototype chain minds. see porf_ic_word
// and from icRest on:
//  0-2, 3-5: dictionaries that get the key [what they have as shape, -, epoch], held while the prototype chain stays flagged
//  8, 9, 11: the same as for reads
// small enough to need no saved registers
export const __Porffor_object_set_ic = (_obj: any, key: i32, value: any, slot: i32, strict: i32): any => {
  if (Porffor.type(_obj) == Porffor.TYPES.object) {
    Porffor.c`const u32 o = porf_jv_ptr(${_obj});
    u8* const m = MEM + o;
    jsbits* const v = (jsbits*)(MEM + *(const u32*)(m + 12));
    u32 at;
    const u32 known = porf_ic_ask(o, (u32)${slot}, &at);
    if (PORF_IC_OWNS(known)) {
      v[porf_ic_index(at)] = porf_pack(${value});
      if (porf_gc_type_can_reference(porf_jv_type(${value}))) porf_gc_card_inline(o);
      return ${value};
    }
    if (PORF_IC_LACKS(known)) {
      const u32 n = *(const u16*)m;
      if (n < *(const u16*)(m + 2) && m[4] == 0) {
        v[n] = porf_pack(${value});
        *(u16*)m = (u16)(n + 1u);
        *(u16*)(m + 6) = (u16)at;
        if (porf_gc_type_can_reference(porf_jv_type(${value}))) porf_gc_card_inline(o);
        return ${value};
      }
    }`;
    if (Porffor.IR.loadU16(_obj, 6) == 0) return __Porffor_object_set_icDictionary(_obj, key, value, slot, strict);
  }
  return __Porffor_object_set_icRest(_obj, key, value, slot, strict);
};

// writes the key of a dictionary or adds it when there is room, the entries for new keys have the prototype's address as shape
export const __Porffor_object_set_icDictionary = (_obj: any, key: i32, value: any, slot: i32, strict: i32): any => {
  Porffor.c`const u32 o = porf_jv_ptr(${_obj}), k = (u32)${key};
    u8* const m = MEM + o;
    u32* const s = (u32*)(MEM + (u32)${slot} + PORF_IC_REST);
    const u32 h = s[8], n = *(const u32*)m;
    u8* const entries = MEM + *(const u32*)(m + 12);
    u8* e = entries + s[9] * 20ull;
    // as get_ic does, and it has to be writable
    i32 known = s[9] < n && *(const u32*)(e + 4) == k && (*(const u32*)(e + 16) & 0xffff09u) == 0xc30008u;
    if (!known && o != 0 && h != 0) {
      const porf_place x = porf_dict_search(m, k, h, 2);
      if (x.n > 0) {
        e = entries + (u32)(x.n - 1) * 20ull;
        known = (e[16] & 9u) == 8u;
        if (known) {
          e[17] = 0;
          if (!(k & 1u)) *(u32*)(e + 4) = k;
          s[9] = (u32)x.n - 1u;
        }
      } else if (x.n == 0) {
        const u32 capacity = 1u << (entries[19] & 31u), proto = *(const u32*)(m + 8), id = proto >> 3 | 0x80000000u;
        const u32* const p = s[0] == id ? s : s + 3;
        known = !(m[4] & 0x37u) && n < capacity && (i32)h >= 0 && h != PORF_HASH_PROTO
          && (porf_chain_lacks(m, h) || (p[0] == id && p[2] == (u32)${icEpoch} && (proto == 0 || (m[5] == 7 && MEM[proto + 4] & 16u))));
        if (known) {
          e = entries + n * 20ull;
          *(u32*)e = h;
          *(u32*)(e + 4) = k & ~1u;
          e[16] = 14;
          e[17] = 0;
          e[18] = k & 1u ? 5 : 195;
          porf_dict_added(m, entries, capacity, x.at, n);
          *(u32*)m = n + 1u;
          s[9] = n;
          if (k & 1u) porf_gc_card_inline(o);
        }
      }
    }
    if (known) {
      porf_store_un_u64(e + 8, porf_pack(${value}));
      if (porf_gc_type_can_reference((i32)porf_jv_type(${value}))) porf_gc_card_inline(o);
      return ${value};
    }`;
  return __Porffor_object_set_icRest(_obj, key, value, slot, strict);
};

// what a site keeps, see set_ic: where a shape has the key
export const __Porffor_object_set_icOver = (slot: i32, shape: i32, i: i32): void => {
  Porffor.c`((u32*)(MEM + (u32)${slot}))[${shape} & 15] = porf_ic_word((u32)${shape}, (u32)${i});`;
};
// or what it becomes with it
export const __Porffor_object_set_icNext = (slot: i32, shape: i32, next: i32, proto: i32): void => {
  Porffor.c`((u32*)(MEM + (u32)${slot}))[${shape} & 15] = porf_ic_word((u32)${shape}, (u32)${next}) ^ PORF_IC_ABSENT;
    porf_ic_link((u32)${slot}, (u32)${proto});`;
};

// own: what holds the properties of an array or something else
export const __Porffor_object_set_icOwn = (_obj: any, own: i32, key: any, value: any, slot: i32): boolean => {
  const props: any = Porffor.as(own, Porffor.TYPES.object);
  const shape: i32 = Porffor.IR.loadU16(props, 6);
  if (shape == 0) return false;
  let i: i32 = -1;
  Porffor.c`u32 at;
    if (porf_ic_has((u32)${own}, (u32)${slot}, &at)) ${i} = (i32)porf_ic_index(at);`;
  if (i == -1) {
    const at: i32 = __Porffor_object_find(props, key, __Porffor_object_icHash(key, slot));
    // the first of an array is its length
    if (at < (Porffor.type(_obj) == Porffor.TYPES.array ? 2 : 1)) return false;
    if ((__Porffor_object_slotFlags(props, at - 1) & 0b1001) != 0b1000) return false;
    i = at - 1;
    __Porffor_object_set_icOver(slot, shape, i);
  }

  const values: i32 = Porffor.IR.loadI32(props, 12);
  __Porffor_object_valueWrite(values, i, value);
  Porffor.IR.gcBarrierValue(props, Porffor.TYPES.object, value);
  return true;
};

export const __Porffor_object_set_icRest = (_obj: any, key: i32, value: any, slot: i32, strict: i32): any => {
  const k: any = __Porffor_object_icKey(key);
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(_obj) == Porffor.TYPES.proxy) {
      __Porffor_proxy_put(_obj, k, value, _obj, strict != 0);
      return value;
    }
  }
  const type: i32 = Porffor.type(_obj);
  if (Porffor.fastAnd(type != Porffor.TYPES.object, type != Porffor.TYPES.function)) {
    const own: i32 = __Porffor_object_icOwn(_obj, type);
    if (own != 0) if (__Porffor_object_set_icOwn(_obj, own, k, value, slot)) return value;
  }
  let hash: i32 = Porffor.IR.loadI32(__Porffor_object_icRest(slot), 32);
  if (hash == 0) hash = __Porffor_object_icHash(k, slot);
  return __Porffor_object_set_icMiss(_obj, k, value, hash, slot, strict);
};

// site's key hash (0: not yet)
export const __Porffor_object_icHash = (key: any, slot: i32): i32 => {
  const rest: i32 = __Porffor_object_icRest(slot);
  let hash: i32 = Porffor.IR.loadI32(rest, 32);
  if (hash == 0) {
    hash = __Porffor_object_hash(key);
    Porffor.IR.storeI32(rest, 32, hash);
  }
  return hash;
};

export const __Porffor_object_set_icMiss = (_obj: any, key: any, value: any, hash: i32, slot: i32, strict: i32): any => {
  let shape: i32 = 0;
  let size: i32 = -1;
  if (Porffor.type(_obj) == Porffor.TYPES.object) if (Porffor.IR.ptr(_obj) != 0) {
    shape = Porffor.IR.loadU16(_obj, 6);
    size = __Porffor_object_size(_obj);

    if (Porffor.fastAnd(shape != 0, icMega != 0)) {
      const p: i32 = icMega + (__Porffor_object_hashAvalanche(hash ^ (shape << 15) ^ 0x5bd1e995) & 4095) * 20;
      if (Porffor.fastAnd(Porffor.IR.loadI32(p, 0) == (shape | 0x40000), Porffor.IR.loadI32(p, 16) == Porffor.IR.ptr(key))) {
        const next: i32 = Porffor.IR.loadI32(p, 4);
        if (next == 0) {
          const i: i32 = Porffor.IR.loadI32(p, 8);
          const values: i32 = Porffor.IR.loadI32(_obj, 12);
          __Porffor_object_set_icOver(slot, shape, i);
          __Porffor_object_valueWrite(values, i, value);
          Porffor.IR.gcBarrierValue(_obj, Porffor.TYPES.object, value);
          return value;
        }

        const proto: i32 = Porffor.IR.loadI32(_obj, 8);
        if (Porffor.fastAnd(
          Porffor.IR.loadI32(p, 12) == icEpoch, Porffor.IR.loadU8(_obj, 4) == 0,
          Porffor.fastOr(proto == 0, (Porffor.IR.loadU8(proto, 4) & 0b10000) != 0)
        )) {
          __Porffor_object_set_icNext(slot, shape, next, proto);
          const values: i32 = __Porffor_object_ensureCapacity(_obj, size + 1);
          __Porffor_object_valueWrite(values, size, value);
          Porffor.IR.storeU16(_obj, 0, size + 1);
          Porffor.IR.storeU16(_obj, 6, next);
          Porffor.IR.gcBarrierValue(_obj, Porffor.TYPES.object, value);
          return value;
        }
      }
    }
  }

  let out: any;
  namedKey = true;
  if (strict) out = __Porffor_object_setStrict_withHash(_obj, key, value, hash);
    else out = __Porffor_object_set_withHash(_obj, key, value, hash);
  namedKey = false;

  if (shape != 0) {
    const after: i32 = Porffor.IR.loadU16(_obj, 6);
    if (after != 0) {
      const found: i32 = __Porffor_object_find(_obj, key, hash);
      if (found == size + 1) {
        // appended without a setter: cache the transition while the chain stays flagged
        if (__Porffor_object_icFlagLacking(_obj, key, hash)) {
          __Porffor_object_set_icNext(slot, shape, after, Porffor.IR.loadI32(_obj, 8));
          __Porffor_object_icStoreMegaSet(shape, hash, Porffor.IR.ptr(key), after, 0);
        }
      } else if (found != 0) {
        if ((__Porffor_object_slotFlags(_obj, found - 1) & 0b1001) == 0b1000) {
          __Porffor_object_set_icOver(slot, after, found - 1);
          __Porffor_object_icStoreMegaSet(after, hash, Porffor.IR.ptr(key), 0, found - 1);
        }
      }
    }
  } else if (size != -1) if (Porffor.IR.loadI32(_obj, 0) == size + 1) if (__Porffor_object_icFlagLacking(_obj, key, hash)) {
    let id: i32 = 0;
    Porffor.c`${id} = (i32)(*(const u32*)(MEM + porf_jv_ptr(${_obj}) + 8) >> 3 | 0x80000000u);`;
    let p: i32 = __Porffor_object_icRest(slot);
    if (Porffor.fastAnd(Porffor.IR.loadI32(p, 0) != id, Porffor.IR.loadI32(p, 0) != 0)) p += 12;
    Porffor.IR.storeI32(p, 0, id);
    Porffor.IR.storeI32(p, 8, icEpoch);
  }

  return out;
};

// what errors say. how they name a property
export const __Porffor_object_keyText = (key: any): any => Porffor.type(key) == Porffor.TYPES.symbol ? Porffor.callThis(__Symbol_prototype_toString, key) : key;
// for keys that aren't converted yet
export const __Porffor_object_nameOf = (key: any): any => {
  if (Porffor.object.isObject(key)) return undefined;
  return Porffor.type(key) == Porffor.TYPES.symbol ? __Porffor_object_keyText(key) : ecma262.ToString(key);
};
// null and undefined have no properties
export const __Porffor_object_refuseNil = (obj: any, key: any, sets: i32): void => {
  const name: any = __Porffor_object_nameOf(key);
  Porffor.c`porf_throw_nil(!porf_jv_eq(${obj}, JV_UNDEFINED), ${name}, ${sets});`;
};
export const __Porffor_object_joined = (before: any, text: any, after: any): any => __Porffor_strcat(__Porffor_strcat(before, text), after);

// the first of obj and what it inherits from that has key, null for none
export const __Porffor_object_holderOf = (obj: any, key: any): any => {
  const hash: i32 = __Porffor_object_hash(key);
  while (obj != null) {
    if (Porffor.comptime.flag`hasFunc.Proxy`) {
      if (Porffor.type(obj) == Porffor.TYPES.proxy) return null;
    }
    if (__Porffor_object_ownFlags(obj, key, hash) != -1) return obj;
    const next: any = __Porffor_object_getPrototypeWithHidden(obj, Porffor.type(obj));
    if (Porffor.IR.ptr(next) == Porffor.IR.ptr(obj)) return null;
    obj = next;
  }
  return null;
};

// how they show a value: #<Point>, [object Array]
export const __Porffor_object_shown = (obj: any): any => {
  const t: i32 = Porffor.type(obj);
  if (t == Porffor.TYPES.function) return Porffor.callThis(__Function_prototype_toString, obj);
  if (Porffor.fastAnd(t >= Porffor.TYPES.error, t <= Porffor.TYPES.suppressederror)) return Porffor.callThis(__Error_prototype_toString, obj);
  if (!Porffor.object.isObject(obj)) return t == Porffor.TYPES.symbol ? __Porffor_object_keyText(obj) : ecma262.ToString(obj);

  // the language's prototypes have these only when the program asks for them
  let name: any = t == Porffor.TYPES.object ? 'Object' : Porffor.typeName(t);
  if (Porffor.fastOr(t == Porffor.TYPES.array, t == Porffor.TYPES.date, t == Porffor.TYPES.regexp, Porffor.fastAnd(t >= Porffor.TYPES.uint8clampedarray, t <= Porffor.TYPES.float64array))) return __Porffor_object_joined('[object ', name, ']');
  if (t == Porffor.TYPES.stringobject) return '[object String]';
  if (t == Porffor.TYPES.numberobject) return '[object Number]';
  if (t == Porffor.TYPES.booleanobject) return '[object Boolean]';

  let holder: any = __Porffor_object_holderOf(obj, 'toString');
  if (Porffor.fastOr(holder == null, Porffor.IR.ptr(holder) == Porffor.IR.ptr(__Object_prototype))) {
    holder = __Porffor_object_holderOf(obj, 'constructor');
    if (holder == null) {
      if (__Porffor_object_getPrototypeWithHidden(obj, t) == null) name = '';
    } else {
      const constructor: any = (__Porffor_object_ownFlags(holder, 'constructor', __Porffor_object_hash('constructor')) & 0b0001) == 0 ? __Porffor_object_get(holder, 'constructor') : undefined;
      name = Porffor.type(constructor) == Porffor.TYPES.function ? __Porffor_funcLut_name(constructor) : '';
    }
    if (name != '') return __Porffor_object_joined('#<', name, '>');
  }
  return '[object Object]';
};

// why obj[key] = value isn't possible, from: where the search for a setter begins
export const __Porffor_object_refuseWrite = (obj: any, key: any, from: any): void => {
  key = ecma262.ToPropertyKey(key);
  let name: any = __Porffor_object_keyText(key);
  const hash: i32 = __Porffor_object_hash(key);
  const isObject: boolean = Porffor.object.isObject(obj);
  // there and not writable
  let fixed: boolean = false;
  if ((Porffor.type(obj) | 0b10000000) == Porffor.TYPES.bytestring) fixed = __Porffor_string_ownGet(obj, key) !== undefined;
  if (!fixed) {
    const holder: any = __Porffor_object_holderOf(Porffor.object.isObject(from) ? from : __Porffor_object_getPrototypeWithHidden(from, Porffor.type(from)), key);
    let flags: i32 = holder == null ? -1 : __Porffor_object_ownFlags(holder, key, hash);
    if (Porffor.fastAnd(flags != -1, (flags & 0b0001) != 0)) throw new TypeError(__Porffor_object_joined(__Porffor_object_joined('Cannot set property ', name, ' of '), __Porffor_object_shown(holder), ' which has only a getter'));
    fixed = (flags & 0b1000) == 0;
    if (Porffor.fastAnd(isObject, !fixed)) {
      flags = __Porffor_object_ownFlags(obj, key, hash);
      if (Porffor.fastAnd(flags != -1, (flags & 0b0001) != 0)) __Porffor_object_refuseKey(key, true);
      fixed = (flags & 0b1000) == 0;
    }
  }

  // arrays that can't grow
  if (Porffor.fastAnd(isObject, !fixed)) if (!__Porffor_object_isInextensible(obj)) {
    name = 'length';
    fixed = true;
  }
  if (Porffor.fastAnd(isObject, !fixed)) throw new TypeError(__Porffor_object_joined('Cannot add property ', name, ', object is not extensible'));
  const what: any = __Porffor_object_joined(fixed ? 'Cannot assign to read only property \'' : 'Cannot create property \'', name, fixed ? '\' of ' : '\' on ');
  throw new TypeError(__Porffor_object_joined(__Porffor_strcat(what, __Porffor_typeof(obj)), ' \'', __Porffor_strcat(__Porffor_object_shown(obj), '\'')));
};

export const __Porffor_object_refuseDelete = (obj: any, key: any): void => {
  key = ecma262.ToPropertyKey(key);
  throw new TypeError(__Porffor_strcat(__Porffor_object_joined('Cannot delete property \'', __Porffor_object_keyText(key), '\' of '), Porffor.object.isObject(obj) ? __Porffor_object_shown(obj) : '[object String]'));
};

// known: the object has it, and keeps it as it is
export const __Porffor_object_refuseKey = (key: any, known: boolean): void => {
  const name: any = __Porffor_object_keyText(key);
  if (known) throw new TypeError(__Porffor_strcat('Cannot redefine property: ', name));
  throw new TypeError(__Porffor_strcat(__Porffor_strcat('Cannot define property ', name), ', object is not extensible'));
};

export const __Porffor_object_define = (obj: any, key: any, value: any, flags: i32): void => {
  if (Porffor.type(obj) != Porffor.TYPES.object) {
    if (Porffor.type(obj) == Porffor.TYPES.stringobject) {
      const own: any = __Porffor_string_ownGet(obj, key);
      if (own !== undefined) {
        // chars are enumerable, length is not
        if (own !== value || flags != (Porffor.type(own) == Porffor.TYPES.number ? 0b0000 : 0b0100)) __Porffor_object_refuseKey(key, true);
        return;
      }
    }
    obj = __Porffor_object_underlying(obj);
    if (Porffor.type(obj) != Porffor.TYPES.object) return;
  }

  const hash: i32 = __Porffor_object_hash(key);
  let slot: i32 = __Porffor_object_find(obj, key, hash);
  if (slot == 0) {
    // add new entry
    // check if object is inextensible
    if (__Porffor_object_isInextensible(obj)) {
      __Porffor_object_refuseKey(key, false);
    }

    slot = __Porffor_object_add(obj, key, hash, flags) + 1;
  } else {
    // existing entry, check and maybe modify it
    const tail: i32 = __Porffor_object_slotFlags(obj, slot - 1);

    if ((tail & 0b0010) == 0) {
      // not already configurable, check to see if we can redefine
      let err: boolean = false;

      // descriptor type (accessor/data) and/or flags (other than writable) have changed
      if ((tail & 0b0111) != (flags & 0b0111)) {
        err = true;
      } else if ((tail & 0b1000) == 0) {
        // already non-writable only checks
        // trying to change writable false -> true
        if (flags & 0b1000) {
          err = true;
        } else {
          // if already non-writable, check value isn't being changed
          err = !__Object_is(__Porffor_object_slotValue(obj, slot - 1), value);
        }
      }

      if (err) __Porffor_object_refuseKey(key, true);
    }
    __Porffor_object_setSlotFlags(obj, slot - 1, flags);
  }

  __Porffor_object_slotWrite(obj, slot - 1, value);
  if ((flags & 0b1000) == 0) __Porffor_object_markSetKey(hash);
};

export const __Porffor_object_defineAccessor = (obj: any, key: any, get: any, set: any, flags: i32): void => {
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    get = __Porffor_proxy_function(get);
    set = __Porffor_proxy_function(set);
  }

  if (Porffor.type(obj) != Porffor.TYPES.object) {
    if (Porffor.type(obj) == Porffor.TYPES.stringobject) if (__Porffor_string_ownGet(obj, key) !== undefined) __Porffor_object_refuseKey(key, true);
    obj = __Porffor_object_underlying(obj);
    if (Porffor.type(obj) != Porffor.TYPES.object) return;
  }

  const hash: i32 = __Porffor_object_hash(key);
  let slot: i32 = __Porffor_object_find(obj, key, hash);
  const getRaw: i32 = Porffor.IR.ptr(get);
  const setRaw: i32 = Porffor.IR.ptr(set);

  if (slot == 0) {
    // add new entry
    // check if object is inextensible
    if (__Porffor_object_isInextensible(obj)) {
      __Porffor_object_refuseKey(key, false);
    }

    slot = __Porffor_object_add(obj, key, hash, flags) + 1;
  } else {
    // existing entry, check and maybe modify it
    const tail: i32 = __Porffor_object_slotFlags(obj, slot - 1);

    if ((tail & 0b0010) == 0) {
      // not already configurable, check to see if we can redefine
      let err: boolean = false;

      // descriptor type (accessor/data) and/or flags (other than writable) have changed
      if ((tail & 0b0111) != (flags & 0b0111)) {
        err = true;
      } else if ((tail & 0b1000) == 0) {
        // trying to change writable false -> true
        if (flags & 0b1000) err = true;
        if (Porffor.IR.loadI32(__Porffor_object_slotPtr(obj, slot - 1), 0) != getRaw) err = true;
        if (Porffor.IR.loadI32(__Porffor_object_slotPtr(obj, slot - 1), 4) != setRaw) err = true;
      }

      if (err) __Porffor_object_refuseKey(key, true);
    }
    __Porffor_object_setSlotFlags(obj, slot - 1, flags);
  }

  __Porffor_object_slotWriteAccessor(obj, slot - 1, getRaw, setRaw);
  Porffor.IR.gcBarrierValue(obj, Porffor.TYPES.object, get);
  Porffor.IR.gcBarrierValue(obj, Porffor.TYPES.object, set);
};

export const __Porffor_primitive_canDelete = (obj: any, key: any): boolean => {
  if (obj == null) throw new TypeError('Cannot convert undefined or null to object');
  if ((Porffor.type(obj) | 0b10000000) != Porffor.TYPES.bytestring) return true;
  key = ecma262.ToPropertyKey(key);
  return __Porffor_string_ownGet(obj, key) === undefined;
};

export const __Porffor_object_deleteWith = (obj: any, key: any, strict: i32): boolean => {
  let done: i32 = 0;
  Porffor.c`${done} = porf_key_delete(porf_pack(${obj}), porf_pack(${key}));`;
  if (done) return true;
  if (!Porffor.object.isObject(obj)) {
    if (__Porffor_primitive_canDelete(obj, key)) return true;
    if (strict) __Porffor_object_refuseDelete(obj, key);
    return false;
  }

  const trueType: i32 = Porffor.type(obj);
  if (trueType == Porffor.TYPES.function) __Porffor_object_markSetKey(__Porffor_object_hash(ecma262.ToPropertyKey(key)));
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (trueType == Porffor.TYPES.proxy) {
      if (__Porffor_proxy_delete(obj, ecma262.ToPropertyKey(key))) return true;
      if (strict) throw new TypeError('Cannot delete proxy property');
      return false;
    }
  }
  if (Porffor.fastAnd(trueType >= Porffor.TYPES.uint8clampedarray, trueType <= Porffor.TYPES.float64array)) {
    const n: any = __Porffor_typedArray_numericKey(ecma262.ToPropertyKey(key));
    if (Porffor.type(n) == Porffor.TYPES.number) {
      if (!__Porffor_typedArray_validIndex(obj, n)) return true;
      if (strict) __Porffor_object_refuseDelete(obj, key);
      return false;
    }
  }

  if (trueType == Porffor.TYPES.array) {
    key = ecma262.ToPropertyKey(key);
    const index: i32 = __Porffor_array_propertyKeyIndex(key);
    if (index != -1) {
      if (__Porffor_array_has(obj as any[], index)) {
        if (__Porffor_array_fixed(obj as any[]) != 0) {
          if (strict) __Porffor_object_refuseDelete(obj, key);
          return false;
        }
        __Porffor_array_delete(obj as any[], index);
        return true;
      }

      if (__Porffor_object_underlyingPtr(obj) == 0) return true;
    }
  }

  let own: any = obj;
  if (Porffor.type(own) != Porffor.TYPES.object) {
    if (trueType == Porffor.TYPES.stringobject) if (__Porffor_string_ownGet(obj, key = ecma262.ToPropertyKey(key)) !== undefined) {
      if (strict) __Porffor_object_refuseDelete(obj, key);
      return false;
    }
    own = __Porffor_object_underlying(obj);
    if (Porffor.type(own) != Porffor.TYPES.object) return true;
  }

  key = ecma262.ToPropertyKey(key);
  const entryPtr: i32 = __Porffor_object_lookup(own, key, __Porffor_object_hash(key));
  if (entryPtr == 0) {
    // not found, stop
    return true;
  }

  const tail: i32 = Porffor.IR.loadU16(entryPtr, 16);
  if (!(tail & 0b0010)) {
    // not configurable
    if (strict) __Porffor_object_refuseDelete(obj, key);
    return false;
  }

  __Porffor_object_removeEntry(own, entryPtr);
  return true;
};

export const __Porffor_object_delete = (obj: any, key: any): boolean => __Porffor_object_deleteWith(obj, key, 0);
export const __Porffor_object_deleteStrict = (obj: any, key: any): boolean => __Porffor_object_deleteWith(obj, key, 1);


export const __Porffor_object_removeEntry = (obj: any, entryPtr: i32): void => {
  __Porffor_object_icInvalidate(obj);
  const last: i32 = Porffor.IR.loadI32(obj, 0) - 1;
  if (Porffor.fastAnd((Porffor.IR.loadU8(obj, 4) & 0b1000) == 0, entryPtr == __Porffor_object_entriesPtr(obj) + last * 20)) {
    // keeps the capacity in the padding
    Porffor.c`porf_key_forget();`;
    Porffor.IR.fill(entryPtr, 0, 19);
    Porffor.IR.storeI32(obj, 0, last);
    return;
  }

  // a key index still leads here, but nothing matches the hash
  Porffor.c`porf_dict_remove(MEM + porf_jv_ptr(${obj}), MEM + (u32)${entryPtr});`;
};


// used for { foo: 5 }
export const __Porffor_object_expr_init = (obj: any, key: any, value: any): void => {
  let known: boolean = false;
  if (Porffor.comptime.flag`hasFunc.Proxy`) {
    if (Porffor.type(obj) == Porffor.TYPES.proxy) {
      if (!__Porffor_proxy_defineProperty(obj, key, { value, writable: true, enumerable: true, configurable: true })) throw new TypeError('Cannot define property of proxy');
      return;
    }
  }
  if (Porffor.type(obj) != Porffor.TYPES.object) obj = __Porffor_object_underlying(obj);
    else {
      const at: i32 = __Porffor_object_keyIndex(obj, key);
      if (Porffor.fastAnd(at > 0, (at & 0x1f0000) == 0xe0000)) {
        __Porffor_object_slotWrite(obj, (at & 0xffff) - 1, value);
        return;
      }
      known = Porffor.fastAnd(at == 0, keyCacheHit == 1);
      if (known) if (__Porffor_object_appendKnown(obj, key, value)) return;
    }

  __Porffor_object_initKey(obj, key, value, __Porffor_object_hash(key), known);
};

// a field of a class with a number as its name
export const __Porffor_object_initElement = (obj: any, key: any, value: any): void => {
  if (Porffor.fastOr(Porffor.type(obj) == Porffor.TYPES.array, __Porffor_array_isTyped(obj))) {
    const index: i32 = __Porffor_array_propertyKeyIndex(key);
    if (index != -1) {
      __Porffor_array_createDataProperty(obj, index, value);
      return;
    }
  }
  __Porffor_object_expr_init(obj, key, value);
};

// learn: the shape hasn't seen this key yet
export const __Porffor_object_initKey = (obj: any, key: any, value: any, hash: i32, learn: boolean): void => {
  let slot: i32 = __Porffor_object_find(obj, key, hash);
  if (slot == 0) {
    if (__Porffor_object_isInextensible(obj)) __Porffor_object_refuseKey(key, false);
    const shape: i32 = Porffor.IR.loadU16(obj, 6);
    const size: i32 = Porffor.IR.loadU16(obj, 0);
    slot = __Porffor_object_add(obj, key, hash, 0b1110) + 1;
    if (Porffor.fastAnd(learn, hash != 1852231000)) __Porffor_object_appendLearn(obj, key, hash, shape, size);
  } else {
    if ((__Porffor_object_slotFlags(obj, slot - 1) & 0b0010) == 0) __Porffor_object_refuseKey(key, true);
    __Porffor_object_setSlotFlags(obj, slot - 1, 0b1110);
  }

  __Porffor_object_slotWrite(obj, slot - 1, value);
};

// false when the shape can't be shared
export const __Porffor_object_clone = (dst: any, src: any): boolean => {
  if (Porffor.fastOr(Porffor.IR.loadU16(dst, 6) != 1, Porffor.IR.loadU8(dst, 4) != 0, Porffor.IR.loadU8(dst, 5) != 0)) return false;
  const shape: i32 = Porffor.IR.loadU16(src, 6);
  if (shape <= 3) return false;
  if ((__Porffor_object_shapeKind(shape) & 0b110) != 0) return false;

  const size: i32 = Porffor.IR.loadU16(src, 0);
  const values: i32 = __Porffor_object_ensureCapacity(dst, size);
  const from: i32 = Porffor.IR.loadI32(src, 12);
  Porffor.c`memcpy(MEM + (u32)${values}, MEM + (u32)${from}, (size_t)(u32)${size} * 8);`;
  Porffor.IR.storeU16(dst, 0, size);
  Porffor.IR.storeU16(dst, 6, shape);
  Porffor.IR.gcBarrier(dst, Porffor.TYPES.object);
  return true;
};

// all entries of a dictionary into an object without keys, false when they have to go one by one.
// plain: only defines them, setters and constants up the prototype chain don't matter
export const __Porffor_object_cloneEntries = (dst: any, src: any, plain: boolean): boolean => {
  if (Porffor.fastOr(Porffor.IR.loadU16(src, 6) != 0, Porffor.IR.loadU8(dst, 4) != 0, __Porffor_object_size(dst) != 0)) return false;
  const root: boolean = Porffor.IR.loadU8(dst, 5) == 0;
  if (Porffor.fastAnd(!plain, !root, Porffor.IR.loadI32(dst, 8) != 0)) return false;

  const size: i32 = Porffor.IR.loadI32(src, 0);
  const from: i32 = Porffor.IR.loadI32(src, 12);
  if (size <= 64) {
    // few names are better off with a shape, unless there are indexes among them
    let index: i32 = from;
    const end: i32 = from + size * 20;
    while (index < end) {
      if (Porffor.fastAnd(Porffor.IR.loadI32(index, 0) < 0, (Porffor.IR.loadU8(index, 16) & 0b0100) != 0)) break;
      index += 20;
    }
    if (index == end) return false;
  }

  // with room for one more
  let logCapacity: i32 = 2;
  while ((1 << logCapacity) <= size) logCapacity++;
  const capacity: i32 = 1 << logCapacity;
  const bytes: i32 = capacity * 20 + __Porffor_object_indexBytes(capacity);
  const check: i32 = Porffor.fastAnd(!plain, root) ? 1 : 0;
  const rope: i32 = Porffor.TYPES.__porffor_rope;
  const arranged: i32 = __Porffor_object_arranged(src) ? 1 : 0;
  let entries: i32 = 0;
  let live: i32 = 0;
  let gaps: i32 = 0;
  Porffor.c`{
    const u32 n = (u32)${size} * 20u, at = porf_alloc_after((u32)${bytes}, n);
    u8* const to = MEM + at;
    u8* const end = to + n;
    memcpy(to, MEM + (u32)${from}, n);
    u32 all = 4u, other = 0;
    if (${check}) for (const u8* e = to; e < end; e += 20) other |= (u32)porf_root_has(*(const u32*)e);
    for (u8* e = to + 16; e < end; e += 20) {
      const u32 w = *(const u32*)e;
      all &= w;
      other |= (w & 1u) | ((w >> 8 & 255u) == (u32)${rope});
      *(u32*)e = (w & 0xffff00u) | 14u;
    }
    ${entries} = (i32)at;
    ${live} = other ? -1 : ${size};
    if (!all) {
      // without what isn't enumerable
      ${gaps} = 0b10000000;
      const u8* e = MEM + (u32)${from};
      u8* d = to;
      other = 0;
      for (const u8* const last = e + n; e < last; e += 20) {
        const u32 w = *(const u32*)(e + 16);
        if (!(w & 4u)) {
          if (!${arranged}) continue;
          porf_entry_kill(d);
          d += 20;
          continue;
        }
        other |= (w & 1u) | ((w >> 8 & 255u) == (u32)${rope}) | (${check} && porf_root_has(*(const u32*)e));
        memcpy(d, e, 16);
        *(u32*)(d + 16) = (w & 0xffff00u) | 14u;
        d += 20;
      }
      memset(d, 0, (size_t)(end - d));
      if (porf_entry_dead(to)) *(u32*)to = 0x80000000u;
      ${live} = other ? -1 : (i32)((d - to) / 20);
    }
  }`;
  if (live <= 0) return live == 0;

  let flags: i32 = 0;
  if (arranged) flags = 0b100000 | gaps;
    else if (capacity >= 16) {
    flags = 0b101000;
    if (Porffor.fastAnd(live == size, capacity == __Porffor_object_entriesCapacity(from), (Porffor.IR.loadU8(src, 4) & 0b101000) == 0b1000)) {
      Porffor.IR.copy(entries + capacity * 20, from + capacity * 20, __Porffor_object_indexBytes(capacity));
      flags = 0b1000;
    }
  }
  Porffor.IR.storeU8(entries, 19, 0xa0 | logCapacity);
  const values: i32 = Porffor.IR.loadI32(dst, 12);
  Porffor.IR.storeI32(dst, 0, live);
  Porffor.IR.storeI32(dst, 12, entries);
  Porffor.IR.storeU16(dst, 6, 0);
  Porffor.IR.storeU8(dst, 4, flags);
  Porffor.IR.gcBarrier(dst, Porffor.TYPES.object);
  __Porffor_object_valuesMoved(dst, values);
  return true;
};

// repeats an earlier merge of the same two shapes, false when there was none
export const __Porffor_object_merge = (dst: any, src: any): boolean => {
  const from: i32 = Porffor.IR.loadU16(dst, 6);
  const source: i32 = Porffor.IR.loadU16(src, 6);
  const proto: i32 = Porffor.IR.loadI32(dst, 8);
  if (Porffor.fastOr(from == 0, source == 0, Porffor.IR.loadU8(dst, 4) != 0, Porffor.fastAnd(proto != 0, (Porffor.IR.loadU8(proto, 4) & 0b10000) == 0))) return false;

  let to: i32 = 0;
  let size: i32 = 0;
  Porffor.c`{
    const porf_merge* const e = &porf_merges[(${from} * 31 ^ ${source}) & 127];
    if (e->state == 3 && e->from == ${from} && e->source == ${source} && e->epoch == (u32)${icEpoch}) { ${to} = e->to; ${size} = e->size; }
  }`;
  if (to == 0) return false;

  const values: i32 = __Porffor_object_ensureCapacity(dst, size);
  const read: i32 = Porffor.IR.loadI32(src, 12);
  const count: i32 = Porffor.IR.loadU16(src, 0);
  Porffor.c`{
    const u8* const at = porf_merges[(${from} * 31 ^ ${source}) & 127].at;
    const jsbits* const s = (const jsbits*)(MEM + (u32)${read});
    jsbits* const d = (jsbits*)(MEM + (u32)${values});
    for (u32 i = 0; i < (u32)${count}; i++) if (at[i] != 255u) d[at[i]] = s[i];
  }`;
  Porffor.IR.storeU16(dst, 0, size);
  Porffor.IR.storeU16(dst, 6, to);
  Porffor.IR.gcBarrier(dst, Porffor.TYPES.object);
  return true;
};

export const __Porffor_object_mergeLearn = (dst: any, src: any, from: i32, had: i32): void => {
  const source: i32 = Porffor.IR.loadU16(src, 6);
  const to: i32 = Porffor.IR.loadU16(dst, 6);
  if (Porffor.fastOr(from == 0, source == 0, to == 0, Porffor.IR.loadU8(dst, 4) != 0)) return;

  // worth it the second time
  let state: i32 = 0;
  Porffor.c`{
    porf_merge* const e = &porf_merges[(${from} * 31 ^ ${source}) & 127];
    if (e->from == ${from} && e->source == ${source} && e->epoch == (u32)${icEpoch}) ${state} = e->state;
      else { e->from = (u16)${from}; e->source = (u16)${source}; e->epoch = (u32)${icEpoch}; e->state = 1; }
    if (${state} == 1) e->state = 2;
  }`;
  if (state != 1) return;

  const count: i32 = Porffor.IR.loadU16(src, 0);
  const size: i32 = Porffor.IR.loadU16(dst, 0);
  if (Porffor.fastOr(count > 52, size > 64)) return;

  let shape: i32 = from;
  let next: i32 = had;
  for (let i: i32 = 0; i < count; i++) {
    const flags: i32 = __Porffor_object_slotFlags(src, i);
    if ((flags & 0b0100) == 0) {
      Porffor.c`porf_merges[(${from} * 31 ^ ${source}) & 127].at[${i}] = 255;`;
      continue;
    }
    if (flags & 0b0001) return;
    const key: any = __Porffor_object_slotKey(src, i);
    const hash: i32 = __Porffor_object_slotHash(src, i);
    const at: i32 = __Porffor_object_find(dst, key, hash);
    if (at == 0) return;
    if ((__Porffor_object_slotFlags(dst, at - 1) & 0b1111) != 0b1110) return;
    if (at > had) {
      next += 1;
      if (at != next) return;
      if (hash == 1852231000) return; // __proto__
      if (!__Porffor_object_icFlagLacking(dst, key, hash)) return;
      shape = __Porffor_object_shapeTransition(shape, key, hash, 0b1110);
      if (shape == 0) return;
    }
    const slot: i32 = at - 1;
    Porffor.c`porf_merges[(${from} * 31 ^ ${source}) & 127].at[${i}] = (u8)${slot};`;
  }
  if (Porffor.fastOr(shape != to, next != size)) return;
  Porffor.c`{
    porf_merge* const e = &porf_merges[(${from} * 31 ^ ${source}) & 127];
    e->to = (u16)${to}; e->size = (u8)${size}; e->epoch = (u32)${icEpoch}; e->state = 3;
  }`;
};

// fixed: of a class, which can fail
export const __Porffor_object_defineHalf = (obj: any, key: any, func: any, setter: boolean, flags: i32, fixed: boolean): void => {
  if (Porffor.type(obj) != Porffor.TYPES.object) obj = __Porffor_object_underlying(obj);

  const hash: i32 = __Porffor_object_hash(key);
  let slot: i32 = __Porffor_object_find(obj, key, hash);
  let other: any = undefined;
  if (slot == 0) {
    if (fixed && __Porffor_object_isInextensible(obj)) __Porffor_object_refuseKey(key, false);
    slot = __Porffor_object_add(obj, key, hash, flags) + 1;
  } else {
    const tail: i32 = __Porffor_object_slotFlags(obj, slot - 1);
    if (fixed && (tail & 0b0010) == 0) __Porffor_object_refuseKey(key, true);
    if (tail & 0b0001) other = setter ? __Porffor_object_slotGetter(obj, slot - 1) : __Porffor_object_slotSetter(obj, slot - 1);
    __Porffor_object_setSlotFlags(obj, slot - 1, flags);
  }

  __Porffor_object_slotWriteAccessor(obj, slot - 1, setter ? other : func, setter ? func : other);
  Porffor.IR.gcBarrierValue(obj, Porffor.TYPES.object, func);
  Porffor.IR.gcBarrierValue(obj, Porffor.TYPES.object, other);
};
export const __Porffor_object_expr_get = (obj: any, key: any, get: any): void => { __Porffor_object_defineHalf(obj, key, get, false, 0b1111, false); };
export const __Porffor_object_expr_set = (obj: any, key: any, set: any): void => { __Porffor_object_defineHalf(obj, key, set, true, 0b1111, false); };
export const __Porffor_object_class_get = (obj: any, key: any, get: any): void => { __Porffor_object_defineHalf(obj, key, get, false, 0b1011, true); };
export const __Porffor_object_class_set = (obj: any, key: any, set: any): void => { __Porffor_object_defineHalf(obj, key, set, true, 0b1011, true); };

// used for { foo() {} }
export const __Porffor_object_class_method = (obj: any, key: any, value: any): void => {
  if (Porffor.type(obj) != Porffor.TYPES.object) obj = __Porffor_object_underlying(obj);

  const hash: i32 = __Porffor_object_hash(key);
  let slot: i32 = __Porffor_object_find(obj, key, hash);
  if (slot == 0) {
    if (__Porffor_object_isInextensible(obj)) {
      __Porffor_object_refuseKey(key, false);
    }
    slot = __Porffor_object_add(obj, key, hash, 0b1010) + 1;
  } else {
    if ((__Porffor_object_slotFlags(obj, slot - 1) & 0b0010) == 0) __Porffor_object_refuseKey(key, true);
    __Porffor_object_setSlotFlags(obj, slot - 1, 0b1010);
  }

  __Porffor_object_slotWrite(obj, slot - 1, value);
};

