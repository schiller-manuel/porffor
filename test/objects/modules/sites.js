export const sites = {
  first: o => o.k0,
  fifth: o => o.k4,
  write: (o, v) => { o.k0 = v; },
  add: (o, v) => { o.added = v; },
  added: o => o.added,
  call: o => o.fn()
};
