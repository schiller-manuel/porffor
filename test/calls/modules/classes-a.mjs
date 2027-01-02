// classes for class-modules.mjs
export class Shape {
  constructor(name) { this.name = name; }
  init(size) { this.size = size; return this; }
  area() { return this.size * this.size; }
  text() { return `${this.name} ${this.area()}`; }
}

export function Animal() { this.init.apply(this, arguments); }
Animal.prototype.init = function (name, legs) { this.name = name; this.legs = legs; };
Animal.prototype.text = function () { return `${this.name} on ${this.legs}`; };
