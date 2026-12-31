const root = typeof globalThis === 'object' ? globalThis : self;
export default root;
export const find = () => root;
