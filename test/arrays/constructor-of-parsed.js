// a program that never names Array still gets it from the arrays it reads
const kind = text => { const { constructor } = JSON.parse(text); return constructor === Object ? 'object' : constructor.name; };
for (const [ text, want ] of Object.entries({ '[1,2]': 'Array', '{"a":1}': 'object', '[]': 'Array', '"a"': 'String', '5': 'Number', 'true': 'Boolean' }))
  if (kind(text) !== want) throw new Error(`${text}: ${kind(text)}`);
