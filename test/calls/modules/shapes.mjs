export class Shape {
  constructor(id) { this.id = id; }
  area(k) { return 'shape' + this.id + k; }
  twice(k) { return this.area(k) + this.area(k); }
}
export class Square extends Shape {
  constructor(id) { super(id); this.side = 2; }
  area(k) { return 'square' + this.side + k; }
}
export class Late extends Shape { }
export const inner = o => o.area(o.id);
