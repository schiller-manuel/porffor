// a variable that can hold many kinds of arrays gets one kind for all of them. putting them together can find more to
// put together in what they hold, and kinds that were just replaced can be among those: `x` and the arrays in `y`
'use strict';

// enough code that the analysis waits with putting them together until it has seen all
function steps() {
  let s = this.n, k = 0;
  while (k++ < 3) {
    s = s * 3 + k | 0; s ^= s >> 3; s = s * 5 - k | 0; s ^= s << 2; s = s * 7 + k | 0; s ^= s >> 5; s = s * 9 - k | 0; s ^= s << 1;
    s = s * 11 + k | 0; s ^= s >> 7; s = s * 13 - k | 0; s ^= s << 3; s = s * 15 + k | 0; s ^= s >> 9; s = s * 17 - k | 0; s ^= s << 4;
  }
  return s;
}

function run(n) {
  let first, x, y, sum = 0
    + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n })
    + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n })
    + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n })
    + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n })
    + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n })
    + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n })
    + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n })
    + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n })
    + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n })
    + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n })
    + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n })
    + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n }) + steps.call({ n })
    + steps.call({ n });
  for (let r = 0; r < n; r++) {
    switch (r) {
      case 0: first = [ 0 ]; break; case 1: first = [ 1 ]; break; case 2: first = [ 2 ]; break;
      case 3: first = [ 3 ]; break; case 4: first = [ 4 ]; break; case 5: first = [ 5 ]; break;
      case 6: first = [ 6 ]; break; case 7: first = [ 7 ]; break; case 8: first = [ 8 ]; break;
      case 9: first = [ 9 ]; break; case 10: first = [ 10 ]; break; case 11: first = [ 11 ]; break;
      case 12: first = [ 12 ]; break; case 13: first = [ 13 ]; break; case 14: first = [ 14 ]; break;
      case 15: first = [ 15 ]; break; case 16: first = [ 16 ]; break; case 17: first = [ 17 ]; break;
      case 18: first = [ 18 ]; break; case 19: first = [ 19 ]; break; case 20: first = [ 20 ]; break;
      case 21: first = [ 21 ]; break; case 22: first = [ 22 ]; break; case 23: first = [ 23 ]; break;
      case 24: first = [ 24 ]; break; case 25: first = [ 25 ]; break; case 26: first = [ 26 ]; break;
      case 27: first = [ 27 ]; break; case 28: first = [ 28 ]; break; case 29: first = [ 29 ]; break;
      case 30: first = [ 30 ]; break;
    }
    const
      i0 = [ 0, r ], i1 = [ 1, r ], i2 = [ 2, r ], i3 = [ 3, r ], i4 = [ 4, r ], i5 = [ 5, r ], i6 = [ 6, r ],
      i7 = [ 7, r ], i8 = [ 8, r ], i9 = [ 9, r ], i10 = [ 10, r ], i11 = [ 11, r ], i12 = [ 12, r ], i13 = [ 13, r ],
      i14 = [ 14, r ], i15 = [ 15, r ], i16 = [ 16, r ], i17 = [ 17, r ], i18 = [ 18, r ], i19 = [ 19, r ],
      i20 = [ 20, r ], i21 = [ 21, r ], i22 = [ 22, r ], i23 = [ 23, r ], i24 = [ 24, r ], i25 = [ 25, r ],
      i26 = [ 26, r ], i27 = [ 27, r ], i28 = [ 28, r ], i29 = [ 29, r ], i30 = [ 30, r ], i31 = [ 31, r ],
      i32 = [ 32, r ], i33 = [ 33, r ], i34 = [ 34, r ], i35 = [ 35, r ], i36 = [ 36, r ], i37 = [ 37, r ];
    switch (r) {
      case 0: y = [ i1, i15 ]; break; case 1: y = [ i2, i16 ]; break; case 2: y = [ i3, i17 ]; break;
      case 3: y = [ i4, i18 ]; break; case 4: y = [ i5, i19 ]; break; case 5: y = [ i6, i20 ]; break;
      case 6: y = [ i7, i21 ]; break; case 7: y = [ i8, i22 ]; break; case 8: y = [ i9, i23 ]; break;
      case 9: y = [ i10, i24 ]; break; case 10: y = [ i11, i25 ]; break; case 11: y = [ i12, i26 ]; break;
      case 12: y = [ i13, i27 ]; break; case 13: y = [ i14, i28 ]; break; case 14: y = [ i15, i29 ]; break;
      case 15: y = [ i16, i30 ]; break; case 16: y = [ i17, i31 ]; break; case 17: y = [ i18, i32 ]; break;
      case 18: y = [ i19, i33 ]; break; case 19: y = [ i20, i34 ]; break; case 20: y = [ i21, i35 ]; break;
      case 21: y = [ i22, i36 ]; break; case 22: y = [ i23, i37 ]; break; case 23: y = [ i24, i1 ]; break;
      case 24: y = [ i25, i2 ]; break; case 25: y = [ i26, i3 ]; break;
    }
    switch (r) {
      case 0: x = i0; break; case 1: x = i1; break; case 2: x = i2; break; case 3: x = i3; break;
      case 4: x = i4; break; case 5: x = i5; break; case 7: x = i7; break; case 8: x = i8; break;
      case 9: x = i9; break; case 10: x = i10; break; case 11: x = i11; break; case 13: x = i13; break;
      case 14: x = i14; break; case 15: x = i15; break; case 16: x = i16; break; case 17: x = i17; break;
      case 19: x = i19; break; case 20: x = i20; break; case 21: x = i21; break; case 22: x = i22; break;
      case 23: x = i23; break; case 25: x = i25; break; case 26: x = i26; break; case 27: x = i27; break;
      case 28: x = i28; break; case 29: x = i29; break; case 31: x = i31; break; case 32: x = i32; break;
      case 33: x = i33; break; case 34: x = i34; break; case 35: x = i35; break; case 37: x = i37; break;
    }
    if (x && y) sum += x[0] * x[1] + y[0][0] + y[0][1];
  }
  return sum + first[0];
}
const sum = run(process.argv.length + 20);
if (sum !== 82639727639) throw new Error(`${sum} instead of 82639727639`);
