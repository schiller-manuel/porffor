// a weakmap without values

export const __WeakSet_prototype_has = function (this: WeakSet, value: any): boolean {
  return Porffor.callThis(__Set_prototype_has, this as Set, value);
};

export const __WeakSet_prototype_add = function (this: WeakSet, value: any): this {
  if (!Porffor.object.isObjectOrSymbol(value)) throw new TypeError('Value in WeakSet needs to be an object or symbol');

  __Porffor_hashtableSetWeak(this, value, undefined);
  return this;
};

export const __WeakSet_prototype_delete = function (this: WeakSet, value: any): boolean {
  return Porffor.callThis(__Set_prototype_delete, this as Set, value);
};

export const WeakSet = function (iterable: any): WeakSet {
  if (!new.target) throw new TypeError("Constructor WeakSet requires 'new'");

  const out: WeakSet = __Porffor_hashtableNew(Porffor.TYPES.weakset);
  if (iterable != null) {
    // a subclass's adder is looked up on its prototype
    if (new.target !== WeakSet) __Porffor_object_setPrototypeFromConstructor(out, new.target);
    const adder: any = __Porffor_object_get(out, 'add');
    if (typeof adder != 'function') throw new TypeError('WeakSet.prototype.add is not a function');

    for (const x of iterable) {
      if (adder === __WeakSet_prototype_add) Porffor.callThis(__WeakSet_prototype_add, out, x);
        else adder.call(out, x);
    }
  }

  return out;
};

