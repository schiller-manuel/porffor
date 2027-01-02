export const all = s => [ s.replace(/\d/g, '-'), s.split(/\d+/g).join(), s.match(/\d+/g).join(), s.search(/\d+/g), 'a1b22c'.replace(/\d+/g, x => x.length) ].join(' ');
export const want = 'a-b--c a,b,c 1,22 1 a1b2c';
