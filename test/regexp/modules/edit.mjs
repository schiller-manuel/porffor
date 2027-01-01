export const other = { caret: /(^|[^\[])\^/g };

export default (regex, flags = '') => {
  let source = typeof regex === 'string' ? regex : regex.source;
  const out = {
    replace(name, value) {
      source = source.replace(name, (typeof value === 'string' ? value : value.source).replace(other.caret, '$1'));
      return out;
    },
    getRegex: () => new RegExp(source, flags)
  };
  return out;
};
