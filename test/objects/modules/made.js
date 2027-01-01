export class Shape {
  constructor(a, b) { this.init(a, b); }
  init(a, b) { this.a = a; this.b = b; }
}
export const klass = () => function () { this.initialize.apply(this, arguments); };
export const Color = klass();
Color.prototype = { initialize(r, g) { if (!r) r = 0; this.r = r; this.g = g; } };
export function Filled(a) { this.fill(a); }
export const shape = (a, b) => new Shape(a, b);
export const make = (C, ...args) => new C(...args);
export const replace = (C, key, f) => { C.prototype[key] = f; };
