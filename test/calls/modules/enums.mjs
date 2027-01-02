export var State;
(function (State) {
  State[State["DATA"] = 0] = "DATA";
  State[State["OPEN"] = 1] = "OPEN";
  State["TEXT"] = "text";
})(State || (State = {}));
export var Level;
(function (Level) { Level[Level["LOW"] = 0] = "LOW"; Level[Level["HIGH"] = 1] = "HIGH"; })(Level || (Level = {}));
var Hidden;
(function (Hidden) { Hidden[Hidden["DATA"] = 7] = "DATA"; })(Hidden || (Hidden = {}));
export const hidden = () => Hidden.DATA;
export const LIMITS = Object.freeze({ min: 1, max: 5 });
export var Changed;
(function (Changed) { Changed[Changed["A"] = 1] = "A"; })(Changed || (Changed = {}));
export const change = value => { Changed = value; };
