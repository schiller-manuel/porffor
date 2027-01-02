// \x01-delimited numbers after a letter are filled in at the end:
// F a function, I its index, R its record, S the start of a coroutine, G a variable, D static data
export const C = { __proto__: null, none: 'void', f64: 'f64', i32: 'i32', u32: 'u32', i64: 'i64', u64: 'u64', jsval: 'jsval', ptr: 'ptr', argv: 'const jsbits*' };
// ptr: where something collected is, argv: all arguments of a call, where its caller has them
export const written = type => type === C.ptr ? 'u32' : type;
export const piece = (type, text) => ({ type, text });
export const num32 = n => piece(C.i32, String(n | 0));
export const undef = piece(C.jsval, 'JV_UNDEFINED');

const INTEGERS = new Set([ C.i32, C.u32, C.i64, C.u64, C.ptr ]);
export const convert = (to, { type, text }) => {
  if (type === to) return text;
  if (to === C.jsval) return `porf_box_num(${type === C.f64 ? text : `(f64)(${text})`})`;
  const number = type === C.jsval ? `porf_jv_val((${text}))` : text;
  if (to === C.ptr) return type === C.jsval ? `porf_jv_ptr(${text})` : `(u32)(${text})`;
  if (to === C.f64) return type === C.jsval ? number : `(f64)(${text})`;
  if (!INTEGERS.has(type) && (to === C.i32 || to === C.u32)) return `porf_f64_to_${to}(${number})`;
  return `(${to})${type === C.jsval ? number : `(${text})`}`;
};

export const packedList = args => `(jsbits[]){ ${args.map(x => { const a = convert(C.jsval, x), m = /^(?:porf_unpack|up_obj|up_num)\((\w+)\)$/.exec(a); return m ? m[1] : `porf_pack(${a})`; }).join(', ') || 'JV_UNDEFINED_BITS'} }`;
// calls with up to this many arguments pass them in registers
export const REGISTERS = 4;
// target: called with new, list: an array with all arguments, row: how many there are and where, when they stay like that during the call, lead: those before them
export const callValue = (f, self, args, { target = null, list = null, row = null } = {}) => {
  const [ fn, on, newt ] = [ f, self, target ?? undef ].map(x => convert(C.jsval, x));
  if (row?.lead?.length) return piece(C.jsval, `porf_call_lead(${fn}, ${on}, ${newt}, ${row.lead.length}, ${packedList(row.lead)}, ${row.n}, ${row.at})`);
  if (row) return piece(C.jsval, target ? `porf_call_dynamic(${fn}, ${on}, ${newt}, ${row.n}, (jsbits*)${row.at})` : `porf_call_args(${fn}, ${on}, ${row.n}, ${row.at})`);
  return piece(C.jsval, list ? `porf_call_dynamic_arr(${fn}, ${on}, ${newt}, ${convert(C.jsval, list)})` :
    !target && args.length <= REGISTERS ? `porf_call${args.length}(${[ fn, on, ...args.map(x => convert(C.jsval, x)) ].join(', ')})` : `porf_call_dynamic(${fn}, ${on}, ${newt}, ${args.length}, ${packedList(args)})`);
};
