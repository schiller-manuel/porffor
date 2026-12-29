// shared ordered hash table core (Map/Set/WeakMap/WeakSet)
// container: { keys array @0, vals array or 0 @4, buckets @8, bucket capacity @12, tombstones @16, first live entry @20 }
// buckets: i32 slots, lazily allocated, 0 = empty, -1 = deleted, else key index + 1 in the bits below the capacity
// and the key's hash in those above, so that a lookup rarely compares two keys that differ
// deleted dense entries: key type byte 0xff (value 0)
// the last entry of a replaced keys array is the new array, for live iterators

export const __Porffor_hashIdentity = (key: any): i32 => {
  let hash: i32 = Porffor.IR.ptr(key);
  hash = hash >>> 3;
  hash ^= hash >>> 16;
  hash *= 0x7feb352d;
  hash ^= hash >>> 15;
  return hash;
};

// a wide string of narrow chars has the hash of the equal byte string
export const __Porffor_hashWideStr = (key: any): i32 => {
  let hash: i32 = 0;
  Porffor.c`
  const u16* w = (const u16*)(MEM + (u32)${key}.val + 4);
  const u32 n = *(u32*)(MEM + (u32)${key}.val);
  u32 any = 0;
  for (u32 i = 0; i < n; i++) any |= w[i];
  const u32 bits = any > 255u ? 16u : 8u;
  u64 h = any > 255u ? ~(u64)n : n, x = 0;
  for (u32 i = 0, at = 0; i < n; i++, at += bits) {
    if (at == 64u) {
      h = (h ^ x) * 0x9e3779b97f4a7c15ull;
      h ^= h >> 32;
      x = at = 0;
    }
    x |= (u64)w[i] << at;
  }
  h = (h ^ x) * 0x9e3779b97f4a7c15ull;
  h = (h ^ h >> 32) * 0x9e3779b97f4a7c15ull;
  ${hash} = (i32)(h ^ h >> 32);`;
  return hash;
};

export const __Porffor_hashSvz = (key: any): i32 => {
  const t: i32 = Porffor.type(key);
  if (t == Porffor.TYPES.bytestring) {
    let hash: i32 = 0;
    // 8 chars a step, the last ones with what is in front of them. the empty string can be at 0
    Porffor.c`
    const u8* b = MEM + (u32)${key}.val + 4;
    u32 n = *(u32*)(b - 4);
    u64 h = n, x = 0;
    for (; n > 8; b += 8, n -= 8) {
      memcpy(&x, b, 8);
      h = (h ^ x) * 0x9e3779b97f4a7c15ull;
      h ^= h >> 32;
    }
    x = 0;
    if (n != 0) {
      memcpy(&x, b + (i32)n - 8, 8);
      x >>= 64u - n * 8u;
    }
    h = (h ^ x) * 0x9e3779b97f4a7c15ull;
    h = (h ^ h >> 32) * 0x9e3779b97f4a7c15ull;
    ${hash} = (i32)(h ^ h >> 32);`;
    return hash;
  }

  if (t == Porffor.TYPES.string) return __Porffor_hashWideStr(key);

  if (t == Porffor.TYPES.number) {
    const n: f64 = key;
    if (n != n) return 0x7ff8;
    if (n == 0) return 0;

    // fold first: the identity path truncates f64 -> i32 saturating, sending every |key| >= 2^31 to one bucket
    let hash: i32 = n % 2147483648;
    hash ^= hash >>> 16;
    hash *= 0x7feb352d;
    hash ^= hash >>> 15;
    return hash;
  }

  // equal bigints can be a double or limbs at any address
  if (t == Porffor.TYPES.bigint) {
    let hash: i32 = 0;
    Porffor.c`
    u64 h = 0;
    if (porf_bigint_is_heap(${key})) {
      const u32* limbs = (const u32*)(MEM + porf_bigint_ptr(${key}));
      for (u32 i = limbs[1] + 1; i > 1; i--) h = h * 0x9e3779b97f4a7c15ull + limbs[i];
    } else {
      const u64 n = (u64)fabs(${key}.val);
      h = (n >> 32) * 0x9e3779b97f4a7c15ull + (u32)n;
    }
    h = (h ^ h >> 32) * 0x9e3779b97f4a7c15ull;
    ${hash} = (i32)(h ^ h >> 32);`;
    return hash;
  }

  return __Porffor_hashIdentity(key);
};

// goes on at a slot whose key has the hash
export const __Porffor_hashtableFindEqual = (container: any, key: any, hash: i32, slot: i32): i32 => {
  const keysEntries: i32 = Porffor.IR.loadI32(Porffor.IR.loadI32(container, 0), 4);
  const buckets: i32 = Porffor.IR.loadI32(container, 8);
  const mask: i32 = Porffor.IR.loadI32(container, 12) - 1;

  while (true) {
    const entry: i32 = Porffor.IR.loadI32(buckets + slot * 4, 0);
    if (entry == 0) return -1;

    const differs: i32 = (entry ^ hash) & ~mask;
    if (Porffor.fastAnd(differs == 0, entry != -1)) {
      const index: i32 = (entry & mask) - 1;
      const existing: any = Porffor.IR.loadJv(keysEntries + index * 8, 0);
      if (__ecma262_SameValueZero(existing, key)) return index;
    }

    slot = (slot + 1) & mask;
  }
};

// the same, where the key is mostly an equal string at another address
export const __Porffor_hashtableFindString = (container: any, key: any, hash: i32, slot: i32): i32 => {
  const t: i32 = Porffor.type(key);
  if ((t | 128) == Porffor.TYPES.bytestring) {
    const keysEntries: i32 = Porffor.IR.loadI32(Porffor.IR.loadI32(container, 0), 4);
    const mask: i32 = Porffor.IR.loadI32(container, 12) - 1;
    const index: i32 = (Porffor.IR.loadI32(Porffor.IR.loadI32(container, 8) + slot * 4, 0) & mask) - 1;
    const wide: i32 = t == Porffor.TYPES.string;
    let same: i32 = 0;
    // from the end, so that the length in front of the chars fills up the last step
    Porffor.c`
    const jsbits bits = *(jsbits*)(MEM + ${keysEntries} + (u32)${index} * 8u);
    const u8* a = MEM + (u32)bits;
    const u8* b = MEM + (u32)${key}.val;
    if (bits >> 43 == (JV_PATTERN >> 43 | (u32)${t}) && *(u32*)a == *(u32*)b) {
      u64 x = 0, y = 0;
      i64 i = ((i64)*(u32*)a << ${wide}) - 4;
      for (; i >= 0 && x == y; i -= 8) {
        memcpy(&x, a + i, 8);
        memcpy(&y, b + i, 8);
      }
      if (i > -4 && x == y) {
        memcpy(&x, a + i, 8);
        memcpy(&y, b + i, 8);
        x = (x ^ y) >> (-i * 8);
        y = 0;
      }
      ${same} = x == y;
    }`;
    if (same) return index;
  }

  return __Porffor_hashtableFindEqual(container, key, hash, slot);
};

// index of a key or -1
export const __Porffor_hashtableFind = (container: any, key: any, hash: i32): i32 => {
  const keysEntries: i32 = Porffor.IR.loadI32(Porffor.IR.loadI32(container, 0), 4);
  const buckets: i32 = Porffor.IR.loadI32(container, 8);
  const mask: i32 = Porffor.IR.loadI32(container, 12) - 1;

  // packing a bigint can allocate. 0 matches no key, packed values are never 0
  let bits: i64 = 0;
  if (Porffor.type(key) != Porffor.TYPES.bigint) Porffor.c`${bits} = (i64)porf_arr_pack(${key});`;

  let slot: i32 = hash & mask;
  while (true) {
    const entry: i32 = Porffor.IR.loadI32(buckets + slot * 4, 0);
    if (entry == 0) return -1;

    const differs: i32 = (entry ^ hash) & ~mask;
    if (Porffor.fastAnd(differs == 0, entry != -1)) {
      const index: i32 = (entry & mask) - 1;
      if (Porffor.IR.loadU64(keysEntries + index * 8, 0) == bits) return index;
      return __Porffor_hashtableFindString(container, key, hash, slot);
    }

    slot = (slot + 1) & mask;
  }
};

export const __Porffor_hashtableInsert = (container: any, hash: i32, index: i32): void => {
  const buckets: i32 = Porffor.IR.loadI32(container, 8);
  const mask: i32 = Porffor.IR.loadI32(container, 12) - 1;

  let slot: i32 = hash & mask;
  while (true) {
    const entry: i32 = Porffor.IR.loadI32(buckets + slot * 4, 0);
    if (Porffor.fastOr(entry == 0, entry == -1)) {
      Porffor.IR.storeI32(buckets + slot * 4, 0, (hash & ~mask) | (index + 1));
      return;
    }

    slot = (slot + 1) & mask;
  }
};

export const __Porffor_hashtableRebuild = (container: any, capacity: i32): void => {
  const buckets: i32 = Porffor.malloc(capacity * 4);
  Porffor.IR.fill(buckets, 0, capacity * 4);
  Porffor.IR.storeI32(container, 8, buckets);
  Porffor.IR.storeI32(container, 12, capacity);
  Porffor.IR.gcBarrier(container, Porffor.type(container));

  const keys: any[] = Porffor.IR.loadI32(container, 0);
  const keysEntries: i32 = Porffor.IR.loadI32(keys, 4);
  const len: i32 = keys.length;
  for (let i: i32 = 0; i < len; i++) {
    const keyPtr: i32 = keysEntries + i * 8;
    if (Porffor.IR.loadU64(keyPtr, 0) == -1) continue;

    let key: any = Porffor.IR.loadJv(keyPtr, 0);

    __Porffor_hashtableInsert(container, __Porffor_hashSvz(key), i);
  }
};

// drops tombstones, callers rebuild the buckets
export const __Porffor_hashtableCompact = (container: any): void => {
  const keys: any[] = Porffor.IR.loadI32(container, 0);
  const keysEntries: i32 = Porffor.IR.loadI32(keys, 4);
  const len: i32 = keys.length;
  const outKeys: any[] = Porffor.array.new((len - Porffor.IR.loadI32(container, 16)) * 2);
  const outEntries: i32 = Porffor.IR.loadI32(outKeys, 4);
  const vals: i32 = Porffor.IR.loadI32(container, 4);
  let valsEntries: i32 = 0;
  if (vals != 0) valsEntries = Porffor.IR.loadI32(vals, 4);

  let out: i32 = 0;
  for (let i: i32 = 0; i < len; i++) {
    const keyPtr: i32 = keysEntries + i * 8;
    if (Porffor.IR.loadU64(keyPtr, 0) == -1) continue;

    Porffor.IR.copy(outEntries + out * 8, keyPtr, 8);
    if (vals != 0) Porffor.IR.copy(valsEntries + out * 8, valsEntries + i * 8, 8);
    out += 1;
  }

  outKeys.length = out;
  // no iterator is past the entry just added
  keys[len - 1] = outKeys;
  Porffor.IR.storeI32(container, 0, outKeys);
  Porffor.IR.gcBarrier(container, Porffor.type(container));
  if (vals != 0) {
    const valsArr: any[] = vals;
    valsArr.length = out;
    // moved entries can land on other cards
    Porffor.IR.gcBarrier(vals, Porffor.TYPES.array);
  }
  Porffor.IR.storeI32(container, 16, 0);
  Porffor.IR.storeI32(container, 20, 0);
};

export const __Porffor_hashtableClear = (container: any): void => {
  const keys: any[] = Porffor.IR.loadI32(container, 0);
  if (keys.length == 0) return;

  const outKeys: any[] = Porffor.array.new(4);
  keys[0] = outKeys;
  keys.length = 1;
  Porffor.IR.storeI32(container, 0, outKeys);

  const vals: i32 = Porffor.IR.loadI32(container, 4);
  if (vals != 0) {
    const valsArr: any[] = vals;
    valsArr.length = 0;
  }

  Porffor.IR.storeI32(container, 8, 0);
  Porffor.IR.storeI32(container, 12, 0);
  Porffor.IR.storeI32(container, 16, 0);
  Porffor.IR.storeI32(container, 20, 0);
  Porffor.IR.gcBarrier(container, Porffor.type(container));
};

// an index into replaced keys as one into the current ones
export const __Porffor_hashtableForward = (container: any, keys: any[], index: i32): i32 => {
  const current: i32 = Porffor.IR.loadI32(container, 0);
  while (Porffor.IR.ptr(keys) != current) {
    const entries: i32 = Porffor.IR.loadI32(keys, 4);
    const last: i32 = keys.length - 1;
    if (index > last) index = last;

    let live: i32 = 0;
    for (let i: i32 = 0; i < index; i++) {
      if (Porffor.IR.loadU64(entries + i * 8, 0) != -1) live++;
    }
    index = live;
    keys = keys[last];
  }
  return index;
};

export const __Porffor_hashtableLookup = (container: any, key: any): i32 => {
  if (Porffor.IR.loadI32(container, 8) == 0) return -1;
  return __Porffor_hashtableFind(container, key, __Porffor_hashSvz(key));
};

export const __Porffor_hashtableAppend = (container: any, key: any, hash: i32): i32 => {
  const keys: any[] = Porffor.IR.loadI32(container, 0);
  const index: i32 = keys.length;
  Porffor.array.fastPush(keys, key);

  let buckets: i32 = Porffor.IR.loadI32(container, 8);
  if (buckets == 0) {
    __Porffor_hashtableRebuild(container, 8);
    return index;
  }

  const capacity: i32 = Porffor.IR.loadI32(container, 12);
  // grow at 0.75 load (tombstones occupy slots)
  if ((index + 1) * 4 > capacity * 3) {
    if (Porffor.IR.loadI32(container, 16) != 0) __Porffor_hashtableCompact(container);
    const live: i32 = (Porffor.IR.loadI32(container, 0) as any[]).length;
    // else a table held near full compacts on every insert
    __Porffor_hashtableRebuild(container, live * 8 > capacity * 3 ? capacity * 2 : capacity);
    return live - 1;
  }

  __Porffor_hashtableInsert(container, hash, index);
  return index;
};

// called directly by weakmaps so the gc never sees them as maps
export const __Porffor_hashtableSet = (container: any, key: any, value: any): void => {
  const vals: i32 = Porffor.IR.loadI32(container, 4);
  const valsArr: any[] = vals;
  const hash: i32 = __Porffor_hashSvz(key);

  if (Porffor.IR.loadI32(container, 8) != 0) {
    const index: i32 = __Porffor_hashtableFind(container, key, hash);
    if (index != -1) {
      if (vals != 0) valsArr[index] = value;
      return;
    }
  }

  // push the value first so vals stays in sync if append compacts both arrays
  if (vals != 0) Porffor.array.fastPush(valsArr, value);
  __Porffor_hashtableAppend(container, key, hash);
};

export const __Porffor_hashtableTombstone = (container: any, key: any, index: i32): void => {
  const keys: any[] = Porffor.IR.loadI32(container, 0);
  const keysEntries: i32 = Porffor.IR.loadI32(keys, 4);
  const buckets: i32 = Porffor.IR.loadI32(container, 8);
  const mask: i32 = Porffor.IR.loadI32(container, 12) - 1;

  let slot: i32 = __Porffor_hashSvz(key) & mask;
  while ((Porffor.IR.loadI32(buckets + slot * 4, 0) & mask) != index + 1) slot = (slot + 1) & mask;
  Porffor.IR.storeI32(buckets + slot * 4, 0, -1);

  const keyPtr: i32 = keysEntries + index * 8;
  Porffor.IR.storeU64(keyPtr, 0, -1);

  const vals: i32 = Porffor.IR.loadI32(container, 4);
  if (vals != 0) {
    const valPtr: i32 = Porffor.IR.loadI32(vals, 4) + index * 8;
    Porffor.IR.storeJv(valPtr, 0, undefined);
  }

  Porffor.IR.storeI32(container, 16, Porffor.IR.loadI32(container, 16) + 1);

  // else taking the oldest entry walks every one deleted before it
  let first: i32 = Porffor.IR.loadI32(container, 20);
  if (index == first) {
    const len: i32 = keys.length;
    while (first < len) {
      if (Porffor.IR.loadU64(keysEntries + first * 8, 0) != -1) break;
      first++;
    }
    Porffor.IR.storeI32(container, 20, first);
  }
};

export const __Porffor_hashtableNew = (withVals: boolean): any => {
  // container last: the gc does not trace it until the caller's barrier
  const keys: any[] = Porffor.array.new(4);
  let vals: any = 0;
  if (withVals) vals = Porffor.array.new(4);

  // 20 is the first entry that may be young in weakmaps
  const out: any = Porffor.malloc(24);
  Porffor.IR.storeI32(out, 0, keys);
  Porffor.IR.storeI32(out, 4, vals);
  Porffor.IR.storeI32(out, 8, 0);
  Porffor.IR.storeI32(out, 12, 0);
  Porffor.IR.storeI32(out, 16, 0);
  Porffor.IR.storeI32(out, 20, 0);

  return out;
};
