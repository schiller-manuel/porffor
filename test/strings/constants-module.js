// what constants.js compares with another module
export const kind = x => {
  if (x === 'a') return 1;
  if (x === 'abc') return 3;
  if (x === 'abcd') return 4;
  if (x === 'abcde') return 5;
  if (x === 'abcdefgh') return 8;
  if (x === 'abcdefghijkl') return 12;
  if (x === 'abcdefghijklm') return 13;
  if (x === 'abcdefghijklmnopqrstu') return 21;
  if (x === '') return 0;
  return -1;
};
function both() {}
function there() {}
export const names = [ both.name, there.name ];
export const text = 'one text in both modules', isText = x => x === 'one text in both modules';
