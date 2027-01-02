// what a function gives has to stay as it is, so a text it adds to and gives as well would be copied each time, as in x => s += x.
// calls that do nothing with it, and those of forEach, get a version that gives nothing
const calls = i => i.op === 'call' || i.op === 'callm', splits = c => !c.generic && !c.fn.async && !c.fn.generator;

// whether nothing is done with a value of c, or nothing but giving it when nobody reads that
export const dropped = (c, uses, mute = c.mute, seen = new Set()) => uses.every(u => !c.reach[u.b.id] || (u.op === 'ret' ? mute : u.op === 'phi' && (seen.has(u) || dropped(c, u.uses, mute, seen.add(u)))));

// the versions with calls like that
export const unreadBy = a => {
  const all = new Set(), waits = new Map(), work = [];
  for (const c of new Set(a.clones.values())) if (splits(c)) for (const { c: by, i } of c.callers) {
    if (by.dropped || !calls(i) || !by.reach[i.b.id]) continue;
    if (dropped(by, i.uses, false)) work.push(c);
      else if (splits(by) && dropped(by, i.uses, true)) { if (waits.has(by)) waits.get(by).push(c); else waits.set(by, [ c ]); }
  }
  for (const c of work) if (!all.has(c)) { all.add(c); work.push(...waits.get(c) ?? []); }
  return all;
};
// what only hands on what one of them gives
export const handOn = (some, all) => {
  for (const c of some) for (const { c: by, i } of c.callers) {
    if (some.has(by) || !all.has(by) || !calls(i) || !by.reach[i.b.id] || dropped(by, i.uses, false) || !dropped(by, i.uses, true)) continue;
    by.unread = { appends: [], c: null };
    some.add(by);
  }
};

export default (B, E) => {
  E.mute = function (c) {
    const { unread } = c;
    return !unread ? c : unread.c ??= Object.assign(Object.create(Object.getPrototypeOf(c)), c, { mute: true, unread: undefined, appends: new Map([ ...c.appends ?? [], ...unread.appends ]), suffix: `${c.suffix ?? ''}_q`,
      sig: undefined, slowFunc: undefined, given: undefined, adds: undefined, locals: undefined, lents: undefined, narrowed: false });
  };
  B.ignores = function (i) { return calls(i) && dropped(this.c, i.uses) && !this.checked(i); };
};
