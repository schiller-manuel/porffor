export const shared = { start: 's' };
export function fill(o, v) {
  o.a = v;
  o.b = v;
  o.c = v;
  shared.d = v;
  shared.e = v;
}

export function counter() { return counter.count += counter.step; }
counter.count = 0;
counter.step = 2;
counter.unit = 'none';
