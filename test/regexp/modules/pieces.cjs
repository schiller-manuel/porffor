const src = [], re = {};
let count = 0;
const create = (name, value, isGlobal) => {
  const index = count++;
  create[name] = index;
  src[index] = value;
  re[name] = new RegExp(value, isGlobal ? 'g' : undefined);
};
create('NUMBER', '0|[1-9]\\d*');
create('MAIN', `(${src[create.NUMBER]})\\.(${src[create.NUMBER]})`);
create('FULL', `^v?${src[create.MAIN]}(?:-([a-z.]+))?$`);
create('LOOSE', src[create.MAIN], true);

exports.re = re;
exports.create = create;
