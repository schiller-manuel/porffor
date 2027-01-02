// calls that keep the function they found, for classes of other modules
import { Base, replace } from './modules/constant-base.mjs';
import { Sub, statics, receivers } from './modules/constant-sub.mjs';

const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const all = (text, own, what) => {
  const s = new Sub('S');
  for (let i = 0; i < 12; i++) {
    check(s.show(1), text[0], what + ', super');
    check(s.called(2), text[1], what + ', call');
    check(Sub.text(3), text[2], what + ', static super');
    check(statics(4), text[3], what + ', statics');
    check(receivers(5), own, what + ', of the prototype');
  }
};
all([ 'subbaseS1', 'baseS2oldS2defaultbaseS2', 'subtextB3', 'textB4oldtext4defaulttextB44' ], 'both5both5', 'first');
replace(function (x) { return 'new' + (typeof this === 'function' ? this.tag : this.id) + x; });
all([ 'subnewS1', 'newS2newS2defaultnewS2', 'subnewB3', 'newB4newundefined4defaultnewB44' ], 'both5both5', 'replaced');
Base.prototype.both = made => 'made' + made;
Base.tag = 'T';
all([ 'subnewS1', 'newS2newS2defaultnewS2', 'subnewT3', 'newT4newundefined4defaultnewT44' ], 'made5made5', 'one more');
