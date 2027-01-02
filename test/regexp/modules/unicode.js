export const words = text => text.match(/\p{L}+/gu);
export const inWords = text => /^\p{L}+$/u.test(text);
