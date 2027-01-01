// enums and constants of another module
import { State, Level, LIMITS, Changed, change, hidden } from './modules/enums.mjs';
import * as all from './modules/enums.mjs';
export { State };

const same = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) throw new Error(`${name}: ${a} instead of ${b}`);
};
const step = x => {
  switch (x) {
    case State.DATA: return State.OPEN;
    case State.OPEN: return State.TEXT;
    case State.TEXT: return State.DATA;
  }
};
same('states', [ step(0), step(1), step('text'), step(7) === undefined, hidden() ], [ 1, 'text', 0, true, 7 ]);
same('names', [ Level[Level.HIGH], Level[Level[0]], Object.keys(Level) ], [ 'HIGH', 0, [ '0', '1', 'LOW', 'HIGH' ] ]);
same('through all exports', [ all.State.OPEN, all.Level.LOW, all.LIMITS.min, all.State === State ], [ 1, 0, 1, true ]);
same('frozen', [ LIMITS.min, LIMITS.max, Object.isFrozen(LIMITS) ], [ 1, 5, true ]);
const before = Changed.A;
change({ A: 2 });
same('exchanged by its module', [ before, Changed.A, all.Changed.A ], [ 1, 2, 2 ]);
