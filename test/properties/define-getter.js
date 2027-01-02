// __defineGetter__ and __defineSetter__ on objects of the language
const said = [], say = x => said.push(x);
const often = process.argv.length < 99;
const last = list => list.last, text = x => x.loud;

String.prototype.__defineGetter__('loud', function () { return this + '!'; });
Array.prototype.__defineGetter__('last', function () { return this[this.length - 1]; });
say(last([ 1, 2, 3 ]) + ' ' + last([ 'a', 'b' ]) + ' ' + text('abc') + ' ' + 'a'.loud + ' ' + [ 4, 5 ].last);

Object.prototype.__defineSetter__('put', function (v) { said.push('put ' + v + ' ' + Object.keys(this)); });
const plain = { a: 1 };
plain.put = 5;
class Point { constructor(x) { this.x = x; } }
const point = new Point(said.length);
point.put = 6;
say(Object.keys(plain) + ' ' + Object.keys(point) + ' ' + point.put + ' ' + ('put' in point));

Point.prototype.__defineGetter__('double', function () { return this.x * 2; });
Point.prototype.__defineSetter__('double', function (v) { this.x = v / 2; });
point.double += 6;
say(point.x + ' ' + point.double);

if (often) for (const name of [ 'one', 'two' ]) Number.prototype.__defineGetter__(name, function () { return name + this; });
say((5).one + ' ' + (said.length).two + ' ' + 'x'.one);

const own = { x: 1 };
own.__defineGetter__('y', () => 'y' + own.x);
own.__defineGetter__('x', () => 'own');
say(own.x + ' ' + own.y + ' ' + Object.keys(own) + ' ' + JSON.stringify(own));

const want = [
  '3 b abc! a! 5',
  'put 5 a',
  'put 6 x',
  'a x undefined true',
  '5 10',
  'one5 two5 undefined',
  'own yown x,y {"x":"own","y":"yown"}'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
