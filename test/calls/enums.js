// enums as TypeScript, esbuild and babel write them (compiler/flatten.js), and what must keep them objects
const failed = [];
const same = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};
const any = [ x => x, x => x ][Date.now() > 0 ? 0 : 1];

// only used by name
var State;
(function (State) {
  State[State["DATA"] = 0] = "DATA";
  State[State["TAG_OPEN"] = 1] = "TAG_OPEN";
  State[State["BEFORE"] = -1] = "BEFORE";
  State[State["HALF"] = 0.5] = "HALF";
  State[State["SHIFTED"] = 1 << 4] = "SHIFTED";
  State["TEXT"] = "text";
})(State || (State = {}));
const step = state => {
  switch (state) {
    case State.DATA: return State.TAG_OPEN;
    case State.TAG_OPEN: return State.BEFORE;
    case State.BEFORE: return State.HALF;
    case State.HALF: return State.SHIFTED;
    case State.SHIFTED: return State.TEXT;
    case State.TEXT: return null;
    default: return State.DATA;
  }
};
const walk = [];
for (let s = any('start'); s !== null; s = step(s)) walk.push(s);
same('states', walk, [ 'start', 0, 1, -1, 0.5, 16, 'text' ]);
same('as values', [ State.DATA + 1, `${State.TEXT}!`, [ State.TAG_OPEN, State.BEFORE ], { [State.TEXT]: State.HALF }, typeof State.TEXT, State.MISSING === undefined ], [ 1, 'text!', [ 1, -1 ], { text: 0.5 }, 'string', true ]);

// esbuild, its minified form and babel
var Color = /* @__PURE__ */ ((Color2) => {
  Color2[Color2["RED"] = 0] = "RED";
  Color2["BLUE"] = "blue";
  return Color2;
})(Color || {});
var Size = (e => (e[e.S = 1] = "S", e[e.L = 3] = "L", e))(Size || {});
let Shape = function (Shape) {
  Shape[Shape["ROUND"] = 7] = "ROUND";
  return Shape;
}({});
same('other compilers', [ Color.RED, Color.BLUE, Size.S, Size.L, Shape.ROUND ], [ 0, 'blue', 1, 3, 7 ]);

// minified
var A, B, C;
!function (e) { e[e.X = 1] = "X", e[e.Y = 2] = "Y"; }(A || (A = {})), function (e) { e.Z = "z"; }(B || (B = {}));
void function (e) { e[e.Q = 9] = "Q"; }(C || (C = {}));
same('minified', [ A.X, A.Y, B.Z, C.Q ], [ 1, 2, 'z', 9 ]);

// read by a name that is computed
var Level;
(function (Level) {
  Level[Level["INFO"] = 0] = "INFO";
  Level[Level["WARN"] = 1] = "WARN";
  Level[Level["ALSO_WARN"] = 1] = "ALSO_WARN";
  Level["OTHER"] = "INFO";
})(Level || (Level = {}));
same('names', [ Level[Level.WARN], Level[any(0)], Level[Level.OTHER], Level[any('WARN')], Level.INFO, Level['ALSO_WARN'], Level[1] ], [ 'ALSO_WARN', 'INFO', 0, 1, 0, 1, 'ALSO_WARN' ]);
same('listed', [ Object.keys(Level), Object.entries(Level).length, 'WARN' in Level, any('x') in Level ], [ [ '0', '1', 'INFO', 'WARN', 'ALSO_WARN', 'OTHER' ], 6, true, false ]);
const names = [];
for (const x in Level) names.push(x);
same('for in', names.join(), '0,1,INFO,WARN,ALSO_WARN,OTHER');

// a member that is a number with a point, and names of another kind
var Odd;
(function (Odd) {
  Odd[Odd["HALF"] = 1.5] = "HALF";
  Odd[Odd["a.b"] = 2] = "a.b";
  Odd[Odd[""] = 3] = "";
  Odd["#x"] = "sharp";
})(Odd || (Odd = {}));
same('odd names', [ Odd.HALF, Odd[1.5], Odd['a.b'], Odd[2], Odd[''], Odd['#x'], Object.keys(Odd) ], [ 1.5, 'HALF', 2, 'a.b', 3, 'sharp', [ '2', '3', 'HALF', '1.5', 'a.b', '', '#x' ] ]);

// other names for one
var Tag;
(function (Tag) { Tag[Tag["DIV"] = 0] = "DIV"; Tag[Tag["SPAN"] = 1] = "SPAN"; })(Tag || (Tag = {}));
var $ = Tag;
const again = $;
const tagOf = x => { switch (x) { case $.DIV: return 'div'; case again.SPAN: return 'span'; } };
same('aliases', [ tagOf(0), tagOf(1), tagOf(2) === undefined, $.SPAN, Tag.SPAN ], [ 'div', 'span', true, 1, 1 ]);

// too early
const early = () => { try { return Late.ONE; } catch (e) { return e instanceof TypeError; } };
const before = early();
var Late;
(function (Late) { Late[Late["ONE"] = 1] = "ONE"; })(Late || (Late = {}));
same('early', [ before, early() ], [ true, 1 ]);
const earlyAlias = () => { try { return L.ONE; } catch (e) { return e instanceof TypeError; } };
const beforeAlias = earlyAlias();
var L = Late;
same('early other name', [ beforeAlias, earlyAlias() ], [ true, 1 ]);

// two of the same name are one
var Merged;
(function (Merged) { Merged[Merged["A"] = 0] = "A"; })(Merged || (Merged = {}));
(function (Merged) { Merged[Merged["B"] = 1] = "B"; })(Merged || (Merged = {}));
same('merged', [ Merged.A, Merged.B, Object.keys(Merged) ], [ 0, 1, [ '0', '1', 'A', 'B' ] ]);

// changed
var Changed;
(function (Changed) { Changed[Changed["A"] = 0] = "A"; Changed[Changed["B"] = 1] = "B"; })(Changed || (Changed = {}));
const readChanged = () => [ Changed.A, Changed.B, Changed[any(0)] ];
const first = readChanged();
Changed.A = 5;
same('changed by name', [ first, readChanged() ], [ [ 0, 1, 'A' ], [ 5, 1, 'A' ] ]);
Changed[any('B')] = 6;
same('changed', readChanged(), [ 5, 6, 'A' ]);

// handed on
var Given;
(function (Given) { Given[Given["A"] = 0] = "A"; })(Given || (Given = {}));
const change = x => { x.A = 'changed'; };
const readGiven = () => Given.A;
const given = readGiven();
any(change)(Given);
same('handed on', [ given, readGiven() ], [ 0, 'changed' ]);
var Replaced;
(function (Replaced) { Replaced[Replaced["A"] = 0] = "A"; })(Replaced || (Replaced = {}));
const readReplaced = () => Replaced.A;
const replacedBefore = readReplaced();
Replaced = { A: 1 };
same('replaced', [ replacedBefore, readReplaced() ], [ 0, 1 ]);
var Removed;
(function (Removed) { Removed[Removed["A"] = 0] = "A"; })(Removed || (Removed = {}));
const readRemoved = () => Removed.A === undefined;
const removedBefore = readRemoved();
delete Removed.A;
same('removed', [ removedBefore, readRemoved() ], [ false, true ]);

const Swapped = {}, box = { Swapped };
(function (E) { E[E["A"] = 0] = "A"; })(box.Swapped || (box.Swapped = {}));
box.Swapped = { A: 5 };
same('in another object', [ box.Swapped.A, Swapped.A ], [ 5, 0 ]);

// what gives it is not what was filled
var Other = ((E) => { E[E["A"] = 0] = "A"; return { A: 6 }; })(Other || {});
var Nothing;
const nothing = (function (E) { E[E["A"] = 0] = "A"; })(Nothing || (Nothing = {}));
const last = (E => (E[E.A = 0] = "A", E.B = "b"))(any({}));
same('what the function gives', [ Other.A, nothing === undefined, Nothing.A, last ], [ 6, true, 0, 'b' ]);

// a function around it that does more
var Counted, count = 0;
(function (Counted) { Counted[Counted["A"] = count++] = "A"; Counted[Counted["B"] = count++] = "B"; })(Counted || (Counted = {}));
same('computed members', [ Counted.A, Counted.B, count ], [ 0, 1, 2 ]);
var Existing = { A: 'old' };
(function (Existing) { Existing[Existing["B"] = 1] = "B"; })(Existing || (Existing = {}));
same('added to an object', [ Existing.A, Existing.B ], [ 'old', 1 ]);

// in functions and blocks
const local = () => {
  let Inner;
  (function (Inner) { Inner[Inner["A"] = 4] = "A"; })(Inner || (Inner = {}));
  return [ Inner.A, Inner[4] ];
};
same('in a function', local(), [ 4, 'A' ]);
{
  let State;
  (function (State) { State[State["DATA"] = 100] = "DATA"; })(State || (State = {}));
  same('in a block', [ State.DATA ], [ 100 ]);
}
same('the outer one', State.DATA, 0);

if (failed.length > 0) throw new Error(failed.length + ' failed\n' + failed.join('\n'));
console.log('ok');
