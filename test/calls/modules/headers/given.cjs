(function (global, factory) {
  typeof exports === 'object' && typeof module !== 'undefined' ? factory(exports, require('./dep.cjs')) :
  typeof define === 'function' && define.amd ? define([ 'exports', 'dep' ], factory) :
  (global = global || self, factory(global.given = {}, global.dep));
})(this, function (exports, dep) {
  exports.next = x => dep.double(x) + 2;
  Object.defineProperty(exports, '__esModule', { value: true });
});
