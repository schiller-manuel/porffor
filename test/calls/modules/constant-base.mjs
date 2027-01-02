export class Base {
  constructor(id) { this.id = id; }
  show(x) { return 'base' + this.id + x; }
  both(x) { return 'both' + x; }
  static make(id) { return new this(id); }
  static text(x) { return 'text' + this.tag + x; }
  static tag = 'B';
}
export function Old(id) { this.id = id; }
Old.prototype.show = function (x) { return 'old' + this.id + x; };
Old.text = x => 'oldtext' + x;
export const replace = f => { Base.prototype.show = f; Old.prototype.show = f; Base.text = f; Old.text = f; };
export default class extends Base {
  show(x) { return 'default' + super.show(x); }
  static text(x) { return 'default' + super.text(x); }
}
