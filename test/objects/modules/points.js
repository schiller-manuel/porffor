export class Point {
  constructor(x, y) { this.x = x; this.y = y; }
  get length() { return Math.hypot(this.x, this.y); }
  set length(v) { const f = v / this.length; this.x *= f; this.y *= f; }
}
export const plain = (x, y) => ({ x, y });
export const origin = Object.freeze({ x: 0, y: 0, get name() { return 'origin'; } });
export const readX = o => o.x;
export const writeX = (o, v) => { o.x = v; };
export const extend = (o, v) => { o.x = v; o.z = v; o.w = v; return o; };
export function Pair(a, b) { this.a = a; this.b = b; }
export function Named(name) { this.name = name; Pair.call(this, name, 1); }
export const pair = (a, b) => new Pair(a, b);
export const isPair = o => o instanceof Pair;
export const setLate = (o, v) => { o.late = v; return o; };
