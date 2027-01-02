import Default, { Base, Old } from './constant-base.mjs';
import * as all from './constant-base.mjs';
export class Sub extends Base {
  show(x) { return 'sub' + super.show(x); }
  called(x) { return Base.prototype.show.call(this, x) + all.Old.prototype.show.call(this, x) + Default.prototype.show.call(this, x); }
  static text(x) { return 'sub' + super.text(x); }
}
export const statics = x => Base.text(x) + all.Old.text(x) + Default.text(x) + Sub.make(x).id;
export const receivers = x => Base.prototype.both(x) + all.Base.prototype.both(x);
