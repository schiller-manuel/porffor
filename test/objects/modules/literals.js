export const make = x => ({ x, y: [ x ] });
export const empty = () => ({});
export const more = x => ({ x, y: x + 1, a: x + 2, more: x + 3 });
