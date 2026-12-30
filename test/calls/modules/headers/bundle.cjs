module.exports = (function (modules) {
  var installed = {};
  function load(id) {
    if (installed[id]) return installed[id].exports;
    var module = installed[id] = { i: id, l: false, exports: {} };
    modules[id].call(module.exports, module, module.exports, load);
    module.l = true;
    return module.exports;
  }
  return load(0);
})([
  function (module, exports, load) { module.exports = { next: x => load(1).add(x), id: module.i, self: this === exports }; },
  function (module, exports) { exports.add = x => x + 5; }
]);
if (module.hot) module.hot.accept();
module['exports'].hot = typeof module.hot;
