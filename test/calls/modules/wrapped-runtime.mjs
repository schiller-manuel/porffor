// what bundlers put into a file of its own if several files need it
var getOwnPropNames = Object.getOwnPropertyNames;
var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod), cb = null), mod.exports);
var __toESM = (mod) => {
  const to = Object.create(Object.getPrototypeOf(mod));
  for (const key of getOwnPropNames(mod)) Object.defineProperty(to, key, { get: () => mod[key], enumerable: true });
  return to;
};
export const log = [];
export { __toESM as n, __commonJSMin as t };
