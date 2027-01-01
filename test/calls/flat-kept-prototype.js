// what the program gives all objects can change them
const failed = [];
const same = (name, got, want) => {
  const a = String(got), b = String(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};
const any = [ x => x, x => x ][Date.now() > 0 ? 0 : 1];

const Compared = { a: 1 };
Object.prototype.valueOf = function () { this.a = 2; return 7; };
same('==', [ Compared == any(7), Compared.a, 'a' in Compared ], [ true, 2, true ]);
delete Object.prototype.valueOf;
const Written = { a: 1 };
Object.prototype.toJSON = function () { this.a = 3; return 'json'; };
same('JSON.stringify()', [ JSON.stringify(Written), Written.a ], [ '"json"', 3 ]);
delete Object.prototype.toJSON;

// an enum's names are assigned, so a setter gets them
let got = '';
Object.defineProperty(Object.prototype, 'UP', { set(x) { got += `UP=${x} `; }, get() { return 'from all'; }, configurable: true });
var Direction;
(function (Direction) {
  Direction[Direction["UP"] = 1] = "UP";
  Direction[Direction["DOWN"] = 2] = "DOWN";
})(Direction || (Direction = {}));
same('an enum', [ Direction.UP, Direction.DOWN, Direction[1], got, Object.keys(Direction) ], [ 'from all', 2, 'UP', 'UP=1 ', '1,2,DOWN' ]);

if (failed.length > 0) throw new Error(failed.length + ' failed\n' + failed.join('\n'));
console.log('ok');
