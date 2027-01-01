(function (global, module, define) {
  const make = x => ({ next: () => x = x * 3 % 1000 });
  if (module && module.exports) module.exports = make;
    else if (define && define.amd) define(() => make);
    else this.make = make;
})(this, typeof module === 'object' && module, typeof define === 'function' && define);
