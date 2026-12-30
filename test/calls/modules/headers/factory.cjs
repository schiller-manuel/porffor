(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([ 'dep' ], factory);
    else if (typeof module === 'object' && module.exports) module.exports = factory(require('./dep.cjs'));
    else root.factory = factory(root.dep);
})(typeof self !== 'undefined' ? self : this, dep => ({ next: x => dep.double(x) + 1 }));
