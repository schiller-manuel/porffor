;(function (root) {
  var freeExports = typeof exports == 'object' && exports && !exports.nodeType && exports;
  var freeModule = freeExports && typeof module == 'object' && module && !module.nodeType && module;
  var freeGlobal = typeof global == 'object' && global;
  if (freeGlobal.global === freeGlobal || freeGlobal.window === freeGlobal) root = freeGlobal;
  var kept = { same: freeModule.exports === freeExports, next: x => x + 4 };
  if (typeof define == 'function' && typeof define.amd == 'object' && define.amd) define(() => kept);
    else if (freeExports) {
      if (freeModule) (freeModule.exports = kept)._ = kept;
        else for (var key in kept) freeExports[key] = kept[key];
    } else root.kept = kept;
}(this));
