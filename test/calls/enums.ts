// TypeScript's enums as Porffor translates them itself
enum State { DATA, OPEN = 5, TEXT = 'text', LATER = OPEN + 1, NEGATIVE = -1 }
const enum Fast { A = 1, B = A << 2 }
export enum Listed { X, Y }
enum Twice { A }
enum Twice { B = 1 }
namespace Shapes {
  export enum Kind { ROUND = 3 }
  export const round = () => Kind.ROUND;
}

const same = (name: string, got: unknown, want: unknown) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) throw new Error(`${name}: ${a} instead of ${b}`);
};
const step = (state: State): State => {
  switch (state) {
    case State.DATA: return State.OPEN;
    case State.OPEN: return State.LATER;
    default: return State.NEGATIVE;
  }
};
same('states', [ step(0), step(5), step(6), State.TEXT, Fast.B ], [ 5, 6, -1, 'text', 4 ]);
same('names', [ Listed[1], Listed[Listed.X], Object.keys(Listed) ], [ 'Y', 'X', [ '0', '1', 'X', 'Y' ] ]);
same('declared twice', [ Twice.A, Twice.B, Twice[1] ], [ 0, 1, 'B' ]);
same('in a namespace', [ Shapes.Kind.ROUND, Shapes.round() ], [ 3, 3 ]);
