// X.prototype.f.call(x) of a builtin method that Porffor's own Intl code replaces
Number.prototype.toLocaleString = () => 'n';
const list = [ 1, 2 ];
for (const got of [ list.toLocaleString(), Array.prototype.toLocaleString.call(list), Array.prototype.toLocaleString.apply(list, []) ])
  if (got !== 'n,n') throw new Error(got);
