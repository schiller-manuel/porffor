export const list = [ 1, 2, 3 ];
let sum = 0;
list.forEach(x => { const y = x; sum += y; });
export const squares = list.map(x => x * x);
export const getters = list.map(x => { const y = x * 10; return () => y; });
export const later = x => { list.push(x); };
export { sum };
