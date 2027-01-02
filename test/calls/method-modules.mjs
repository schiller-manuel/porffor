// methods defined, called and replaced in different modules
import { Late, Shape, Square, inner } from './modules/shapes.mjs';
import { early, late, local, other } from './modules/callers.mjs';
import { area, removeLate, replaceArea, replaceLate } from './modules/replace.mjs';

const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const shape = new Shape(1), square = new Square(2), last = new Late(3);
const calls = () => [ shape, square, last, local, other ].map(o => early(o, 0) + ' ' + late(o) + ' ' + inner(o)).join();

const [ s, q, l, n, o ] = [ 'shape10 shape11shape11shape11 shape11', 'square20 square22square22square22 square22', 'shape30 shape33shape33shape33 shape33',
  'shape90 shape99shape99shape99 shape99', 'other0 other0twice0 other0' ];
const newArea = function (k) { return 'new' + this.id + k; };
const arrow = k => 'arrow' + k;
for (let i = 0; i < 4; i++) {
  check(calls(), [ s, q, l, n, o ].join(), 'first');
  replaceArea(newArea);
  check(calls(), [ s.replaceAll('shape', 'new'), q, l.replaceAll('shape', 'new'), n.replaceAll('shape', 'new'), o ].join(), 'Shape replaced');
  replaceLate(arrow);
  check(calls(), [ s.replaceAll('shape', 'new'), q, 'arrow0 arrow3arrow3arrow3 arrow3', n.replaceAll('shape', 'new'), o ].join(), 'Late has its own');
  replaceArea(area);
  check(calls(), [ s, q, 'arrow0 arrow3arrow3arrow3 arrow3', n, o ].join(), 'Shape restored');
  removeLate();
}
