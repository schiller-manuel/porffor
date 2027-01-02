import process from './process.js';
import { resolve as resolvePath } from './path.js';
import querystring, { unescapeBuffer } from './querystring.js';
import { encodeUtf8 } from './internal/bytes.js';
import { errInvalidArgType, errInvalidArgValue, errInvalidFileUrlPath, errInvalidTuple, errInvalidUrl, errInvalidUrlScheme, errMissingArgs } from './internal/errors.js';
import { validateObject, validateString } from './internal/validators.js';
import { isURL, fileURLObjectPathname, fileURLObjectToPath } from './internal/file-url.js';
import './c-helpers.js';

// whatwg urls are ada's: a url keeps ada's normalised href and where its components start in it
Porffor.link`ada`;
Porffor.c`
#include <ada_c.h>

// a js string's utf-8 for ada: an ascii bytestring's own bytes, else a malloc'd copy in *owned
static const char *porf_ada_in(jsval v, size_t *len, char **owned) {
  *owned = NULL;
  if (porf_jv_type(v) == PORF_NODE_BYTESTRING) {
    const u8 *s = (const u8*)(MEM + porf_jv_ptr(v) + 4);
    *len = *(u32*)(MEM + porf_jv_ptr(v));
    u64 high = 0;
    size_t i = 0;
    for (; i + 8 <= *len; i += 8) {
      u64 w;
      memcpy(&w, s + i, 8);
      high |= w;
    }
    for (; i < *len; i++) high |= s[i];
    if (!(high & 0x8080808080808080ull)) return (const char*)s;
  }
  return *owned = porf_node_bytes(v, len);
}

// ada's href (input itself when unchanged) with components into comps, freeing the url; undefined when invalid
static jsval porf_ada_take(ada_url u, jsval comps, jsval input) {
  jsval href = JV_UNDEFINED;
  if (ada_is_valid(u)) {
    const ada_string s = ada_get_href(u);
    const ada_url_components *c = ada_get_components(u);
    u32 *out = (u32*)porf_node_u8(comps);
    href = porf_jv_type(input) == PORF_NODE_BYTESTRING && *(u32*)(MEM + porf_jv_ptr(input)) == s.length && memcmp(MEM + porf_jv_ptr(input) + 4, s.data, s.length) == 0 ? input : porf_bstr_of(s.data, (u32)s.length);
    out[0] = c->protocol_end; out[1] = c->username_end; out[2] = c->host_start; out[3] = c->host_end;
    out[4] = c->port; out[5] = c->pathname_start; out[6] = c->search_start; out[7] = c->hash_start;
    out[8] = ada_get_scheme_type(u);
  }
  ada_free(u);
  return href;
}

// most urls are in their normal form already: http(s), a lower-case host, nothing to encode. those are only looked through,
// ada gets all others. chars of a host's labels have bit 0, those that stay as they are in a path bit 1, in a query bit 2, in a hash
// bit 3 and in a form bit 4. bit 5 marks & = % and +
static const u8 porf_url_chars[256] = {
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 14, 0, 8, 14, 46, 46, 10, 14, 14, 30, 46, 14, 30, 30, 12, 31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 14, 14, 0, 46, 0, 12,
  14, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 12, 12, 12, 12, 31,
  4, 31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 12, 12, 12, 14, 0
};
#define PORF_URL_OMITTED 0xffffffffu

// is it four numbers up to 255 without zeros in front
static u32 porf_url_ipv4(const u8 *s, u32 n) {
  u32 i = 0, parts = 0;
  for (; parts < 4u; parts++) {
    if (parts != 0u && (i == n || s[i++] != '.')) return 0u;
    const u32 start = i;
    u32 v = 0;
    while (i < n && i - start < 3u && (u8)(s[i] - '0') < 10u) v = v * 10u + (u32)(s[i++] - '0');
    if (i == start || v > 255u || (s[start] == '0' && i - start > 1u)) return 0u;
  }
  return i == n;
}

// the length of its scheme, host and port, with components into c. 0 if ada has to look
static u32 porf_url_origin(const u8 *s, u32 n, u32 *c) {
  if (n < 8u || memcmp(s, "http", 4) != 0) return 0u;
  const u32 tls = s[4] == 's', from = 7u + tls;
  if (s[4u + tls] != ':' || s[5u + tls] != '/' || s[6u + tls] != '/') return 0u;
  u32 i = from, label = from;
  for (;;) {
    while (i < n && (porf_url_chars[s[i]] & 1u)) i++;
    if (i == n) break;
    if (s[i] == '.') label = ++i;
      else if (s[i] != '-' || (i - label == 2u && s[label] == 'x' && s[label + 1u] == 'n')) break;
      else i++;
  }
  if (i == label || i - from > 253u || s[from] == '.' || ((u8)(s[label] - '0') < 10u && !porf_url_ipv4(s + from, i - from))) return 0u;
  c[0] = from - 2u;
  c[1] = c[2] = from;
  c[3] = i;
  c[4] = PORF_URL_OMITTED;
  if (i < n && s[i] == ':') {
    const u32 start = ++i;
    u32 port = 0;
    while (i < n && i - start < 5u && (u8)(s[i] - '0') < 10u) port = port * 10u + (u32)(s[i++] - '0');
    if (i == start || s[start] == '0' || port > 65535u || port == (tls ? 443u : 80u)) return 0u;
    c[4] = port;
  }
  c[5] = i;
  c[8] = tls ? 2u : 0u;
  return i == n || s[i] == '/' || s[i] == '?' || s[i] == '#' ? i : 0u;
}

// the end of the path that starts behind a slash at i, n + 1 if it may have a . or ..
static u32 porf_url_path(const u8 *s, u32 n, u32 i) {
  for (;; i++) {
    if (i < n && (s[i] == '%' || (s[i] == '.' && (i + 1u == n || !(porf_url_chars[s[i + 1u]] & 1u))))) return n + 1u;
    while (i < n && (porf_url_chars[s[i]] & 2u)) i++;
    if (i == n || s[i] != '/') return i;
  }
}

// looks through path, query and hash from i on, which go by chars further back in the url
static u32 porf_url_rest(const u8 *s, u32 n, u32 i, u32 by, u32 *c) {
  c[6] = c[7] = PORF_URL_OMITTED;
  if (i < n && s[i] == '/') i = porf_url_path(s, n, i + 1u);
  if (i < n && s[i] == '?') {
    c[6] = i++ + by;
    while (i < n && (porf_url_chars[s[i]] & 4u)) i++;
  }
  if (i < n && s[i] == '#') {
    c[7] = i++ + by;
    while (i < n && (porf_url_chars[s[i]] & 8u)) i++;
  }
  return i == n;
}

// the url's href with components into c, or only something else than undefined without make
static jsval porf_url_plain(jsval input, jsval base, u32 has_base, u32 *c, u32 make) {
  if (porf_jv_type(input) != PORF_NODE_BYTESTRING || (has_base && porf_jv_type(base) != PORF_NODE_BYTESTRING)) return JV_UNDEFINED;
  const volatile u32 keep = porf_jv_ptr(input), keep_base = porf_jv_ptr(base);
  const u8 *const s = MEM + keep + 4, *const b = MEM + keep_base + 4;
  const u32 n = *(const u32*)(s - 4);
  u32 head = 0, from = 0;
  if (has_base) head = porf_url_origin(b, *(const u32*)(b - 4), c);
  if (!has_base || (head != 0u && n > 0u && s[0] == 'h')) head = from = porf_url_origin(s, n, c);
    else if (n == 0u || s[0] != '/' || (n > 1u && (s[1] == '/' || s[1] == '\\'))) return JV_UNDEFINED;
  const u32 slash = from == n || s[from] != '/';
  if (head == 0u || !porf_url_rest(s, n, from, head - from + slash, c)) return JV_UNDEFINED;
  if (!make || (from != 0u && !slash)) return input;
  const u32 out = porf_bstr_new(head + slash + n - from);
  u8 *const to = MEM + out + 4;
  porf_copy(to, from != 0u ? s : b, head);
  if (slash) to[head] = '/';
  porf_copy(to + head + slash, s + from, n - from);
  return porf_box(out, PORF_NODE_BYTESTRING);
}

// href with value as its path (set 2), query (4) or hash (8) instead of from to end
static jsval porf_url_put(jsval href, u32 from, u32 end, jsval value, u32 set) {
  if (porf_jv_type(href) != PORF_NODE_BYTESTRING || porf_jv_type(value) != PORF_NODE_BYTESTRING) return JV_UNDEFINED;
  const volatile u32 keep = porf_jv_ptr(href), keep_value = porf_jv_ptr(value);
  const u8 *const h = MEM + keep + 4, *v = MEM + keep_value + 4;
  const u32 n = *(const u32*)(h - 4);
  u32 len = *(const u32*)(v - 4), i = 0;
  const u8 lead = set == 2u ? '/' : set == 4u ? '?' : '#';
  if (len != 0u && v[0] == lead) v++, len--;
  if (set == 2u) i = porf_url_path(v, len, 0);
    else while (i < len && (porf_url_chars[v[i]] & set)) i++;
  if (i != len || (len == 0u && set != 2u)) return JV_UNDEFINED;
  const u32 out = porf_bstr_new(from + 1u + len + n - end);
  u8 *const to = MEM + out + 4;
  porf_copy(to, h, from);
  to[from] = lead;
  porf_copy(to + from + 1u, v, len);
  porf_copy(to + from + 1u + len, h + end, n - end);
  return porf_box(out, PORF_NODE_BYTESTRING);
}

// a name or value of a form from *at to the next & or stop
static jsval porf_form_part(const u8 *s, u32 n, u32 *at, u8 stop, u32 ascii) {
  const u32 from = *at;
  u32 i = from, coded = 0, len = 0;
  for (;; i++) {
    while (i < n && !(porf_url_chars[s[i]] & 32u)) i++;
    if (i == n || s[i] == '&' || s[i] == stop) break;
    coded |= s[i] != '=';
  }
  *at = i;
  if (!coded) return ascii ? porf_bstr_of((const char*)s + from, i - from) : porf_node_str((const char*)s + from, i - from);
  char few[256], *const to = i - from <= sizeof(few) ? few : malloc(i - from);
  for (u32 k = from; k < i; k++) {
    if (s[k] == '%' && i - k > 2u && (porf_node_hex(s[k + 1u]) | porf_node_hex(s[k + 2u])) < 16u) {
      to[len++] = (char)(porf_node_hex(s[k + 1u]) << 4 | porf_node_hex(s[k + 2u]));
      k += 2u;
    } else to[len++] = s[k] == '+' ? ' ' : (char)s[k];
  }
  const jsval out = porf_node_str(to, len);
  if (to != few) free(to);
  return out;
}

// the next pair that isn't empty
static u32 porf_form_next(const u8 *s, u32 n, u32 i) {
  while (i < n && s[i] == '&') i++;
  return i;
}

static jsval porf_form_write(u32 list) {
  const volatile u32 keep = list;
  const u32 n = *(const u32*)(MEM + list);
  const jsbits *const v = (const jsbits*)(MEM + *(const u32*)(MEM + keep + 4));
  size_t room = n;
  for (u32 i = 0; i < n; i++) room += (size_t)*(const u32*)(MEM + porf_jv_ptr(porf_unpack(v[i]))) * (porf_jv_type(porf_unpack(v[i])) == PORF_NODE_BYTESTRING ? 6u : 9u);
  char few[1024], *const start = room <= sizeof(few) ? few : malloc(room), *to = start;
  for (u32 i = 0; i < n; i++) {
    size_t len;
    char *owned;
    const u8 *const s = (const u8*)porf_ada_in(porf_unpack(v[i]), &len, &owned);
    if (i != 0u) *to++ = i & 1u ? '=' : '&';
    for (size_t k = 0; k < len; k++) {
      if (porf_url_chars[s[k]] & 16u) *to++ = (char)s[k];
        else if (s[k] == ' ') *to++ = '+';
        else {
          *to++ = '%';
          *to++ = "0123456789ABCDEF"[s[k] >> 4];
          *to++ = "0123456789ABCDEF"[s[k] & 15u];
        }
    }
    free(owned);
  }
  const jsval out = porf_bstr_of(start, (u32)(to - start));
  if (start != few) free(start);
  return out;
}
`;

const OMITTED = 0xffffffff, NOT_SPECIAL = 1, HTTP = 0, HTTPS = 2, FILE = 6;
const comps = new Uint32Array(9);

const adaParse = (input, base, hasBase) => {
  const out = comps;
  let href;
  Porffor.c`${href} = porf_url_plain(${input}, ${base}, porf_jv_val(${hasBase}) != 0, (u32*)porf_node_u8(${out}), 1);`;
  if (href !== undefined) return href;
  Porffor.c`{
  size_t il, bl;
  char *io, *bo;
  const char *i = porf_ada_in(${input}, &il, &io), *b = porf_ada_in(${base}, &bl, &bo);
  ${href} = porf_ada_take(porf_jv_val(${hasBase}) ? ada_parse_with_base(i, il, b, bl) : ada_parse(i, il), ${out}, ${input});
  free(io);
  free(bo);
}`;
  return href;
};

const adaCanParse = (input, base, hasBase) => {
  let ok = 0;
  Porffor.c`{
  u32 c[9];
  ${ok} = porf_jv_type(porf_url_plain(${input}, ${base}, porf_jv_val(${hasBase}) != 0, c, 0)) == PORF_NODE_BYTESTRING;
}`;
  if (ok === 1) return true;
  Porffor.c`{
  size_t il, bl;
  char *io, *bo;
  const char *i = porf_ada_in(${input}, &il, &io), *b = porf_ada_in(${base}, &bl, &bo);
  ${ok} = porf_jv_val(${hasBase}) ? ada_can_parse_with_base(i, il, b, bl) : ada_can_parse(i, il);
  free(io);
  free(bo);
}`;
  return ok === 1;
};

// href with one component set like its URL setter, undefined for a rejected href
const adaSet = (href, which, value) => {
  const c = comps;
  let out;
  Porffor.c`{
  size_t hl, vl;
  char *ho, *vo;
  const char *h = porf_ada_in(${href}, &hl, &ho), *v = porf_ada_in(${value}, &vl, &vo);
  ada_url u = ada_parse(h, hl);
  int ok = 1;
  switch ((int)porf_jv_val(${which})) {
    case 0: ok = ada_set_href(u, v, vl); break;
    case 1: ada_set_protocol(u, v, vl); break;
    case 2: ada_set_username(u, v, vl); break;
    case 3: ada_set_password(u, v, vl); break;
    case 4: ada_set_host(u, v, vl); break;
    case 5: ada_set_hostname(u, v, vl); break;
    case 6: if (vl) ada_set_port(u, v, vl); else ada_clear_port(u); break;
    case 7: ada_set_pathname(u, v, vl); break;
    case 8: if (vl) ada_set_search(u, v, vl); else ada_clear_search(u); break;
    case 9: if (vl) ada_set_hash(u, v, vl); else ada_clear_hash(u); break;
  }
  if (ok) ${out} = porf_ada_take(u, ${c}, ${value});
    else ada_free(u);
  free(ho);
  free(vo);
}`;
  return out;
};

const adaIdna = (domain, which) => {
  let out;
  Porffor.c`{
  size_t dl;
  char *dd;
  const char *d = porf_ada_in(${domain}, &dl, &dd);
  ada_owned_string s = porf_jv_val(${which}) ? ada_idna_to_unicode(d, dl) : ada_idna_to_ascii(d, dl);
  ${out} = porf_node_str(s.data, s.length);
  ada_free_owned_string(s);
  free(dd);
}`;
  return out;
};

// application/x-www-form-urlencoded as a [ name, value, ... ] list and back
const parseParams = query => {
  const list = [];
  let bytes = 0, owned = 0, end = 0, at = 0, more = 0, key = '', value = '';
  Porffor.c`{
  size_t n;
  char *own;
  const char *s = porf_ada_in(${query}, &n, &own);
  const u32 i = porf_form_next((const u8*)s, (u32)n, n != 0u && s[0] == '?');
  ${bytes} = (f64)(u64)s;
  ${owned} = (f64)(u64)own;
  ${end} = (f64)(u32)n;
  ${at} = (f64)i;
  ${more} = i < (u32)n;
}`;
  while (more) {
    // query is named so that it stays alive
    Porffor.c`{
  const u32 n = (u32)${end}, ascii = ${owned} == 0;
  const u8 *const s = ascii ? MEM + porf_jv_ptr(${query}) + 4 : (const u8*)(u64)${bytes};
  u32 i = (u32)${at};
  ${key} = porf_form_part(s, n, &i, '=', ascii);
  if (i < n && s[i] == '=') i++;
  ${value} = porf_form_part(s, n, &i, '&', ascii);
  i = porf_form_next(s, n, i);
  ${at} = (f64)i;
  ${more} = i < n;
}`;
    list.push(key, value);
  }
  Porffor.c`free((void*)(u64)${owned});`;
  return list;
};

const serializeParams = list => {
  let out;
  Porffor.c`${out} = porf_form_write(porf_jv_ptr(${list}));`;
  return out;
};

const toUSVString = value => `${value}`.toWellFormed();

const inspectCustom = Symbol.for('nodejs.util.inspect.custom');

let setSearchParamsList, setSearchParamsUrl;

export class URLSearchParams {
  #list = [];
  #url = null;

  static {
    setSearchParamsList = (obj, query) => {
      obj.#list = parseParams(query);
    };
    setSearchParamsUrl = (obj, url) => {
      obj.#url = url;
    };
  }

  constructor(init = undefined) {
    if (init === undefined) return;
    if (init === null || (typeof init !== 'object' && typeof init !== 'function')) {
      this.#list = parseParams(toUSVString(init));
    } else if (#list in init && init[Symbol.iterator] === this[Symbol.iterator]) {
      this.#list = init.#list.slice();
    } else if (init[Symbol.iterator] != null) {
      for (const pair of init) {
        const entry = [ ...pair ];
        if (entry.length !== 2) throw errInvalidTuple('Each query pair', '[name, value]');
        this.#list.push(toUSVString(entry[0]), toUSVString(entry[1]));
      }
    } else {
      for (const key of Object.keys(init)) this.#list.push(toUSVString(key), toUSVString(init[key]));
    }
  }

  #update() {
    if (this.#url !== null) searchParamsUpdated(this.#url, serializeParams(this.#list));
  }

  get size() {
    return this.#list.length / 2;
  }

  append(name, value) {
    this.#list.push(toUSVString(name), toUSVString(value));
    this.#update();
  }

  delete(name, value = undefined) {
    const list = this.#list;
    name = toUSVString(name);
    if (value !== undefined) value = toUSVString(value);
    for (let i = list.length - 2; i >= 0; i -= 2) {
      if (list[i] === name && (value === undefined || list[i + 1] === value)) list.splice(i, 2);
    }
    this.#update();
  }

  get(name) {
    const list = this.#list;
    name = toUSVString(name);
    for (let i = 0; i < list.length; i += 2) {
      if (list[i] === name) return list[i + 1];
    }
    return null;
  }

  getAll(name) {
    const list = this.#list, values = [];
    name = toUSVString(name);
    for (let i = 0; i < list.length; i += 2) {
      if (list[i] === name) values.push(list[i + 1]);
    }
    return values;
  }

  has(name, value = undefined) {
    const list = this.#list;
    name = toUSVString(name);
    if (value !== undefined) value = toUSVString(value);
    for (let i = 0; i < list.length; i += 2) {
      if (list[i] === name && (value === undefined || list[i + 1] === value)) return true;
    }
    return false;
  }

  // the first pair of name gets the value, the others go
  set(name, value) {
    const list = this.#list;
    name = toUSVString(name);
    value = toUSVString(value);
    let found = false;
    for (let i = 0; i < list.length; i += 2) {
      if (list[i] !== name) continue;
      if (found) {
        list.splice(i, 2);
        i -= 2;
      } else {
        list[i + 1] = value;
        found = true;
      }
    }
    if (!found) list.push(name, value);
    this.#update();
  }

  // stable, by utf-16 code units
  sort() {
    const list = this.#list, pairs = [];
    for (let i = 0; i < list.length; i += 2) pairs.push([ list[i], list[i + 1] ]);
    pairs.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
    this.#list = pairs.flat();
    this.#update();
  }

  *entries() {
    for (let i = 0; i < this.#list.length; i += 2) yield [ this.#list[i], this.#list[i + 1] ];
  }

  *keys() {
    for (let i = 0; i < this.#list.length; i += 2) yield this.#list[i];
  }

  *values() {
    for (let i = 0; i < this.#list.length; i += 2) yield this.#list[i + 1];
  }

  forEach(callback, thisArg = undefined) {
    for (let i = 0; i < this.#list.length; i += 2) callback.call(thisArg, this.#list[i + 1], this.#list[i], this);
  }

  toString() {
    return serializeParams(this.#list);
  }

  get [Symbol.toStringTag]() {
    return 'URLSearchParams';
  }

  [inspectCustom](depth, options, inspect) {
    const list = this.#list, output = [];
    for (let i = 0; i < list.length; i += 2) output.push(`${inspect(list[i], options)} => ${inspect(list[i + 1], options)}`);
    const name = this.constructor.name;
    if (output.length === 0) return `${name} {}`;
    return output.join(', ').length > options.breakLength ? `${name} {\n  ${output.join(',\n  ')} }` : `${name} { ${output.join(', ')} }`;
  }
}

URLSearchParams.prototype[Symbol.iterator] = URLSearchParams.prototype.entries;

// a url's state, from ada's last parse of it: its href and where the components start
const context = href => ({
  href, protocolEnd: comps[0], usernameEnd: comps[1], hostStart: comps[2], hostEnd: comps[3], port: comps[4],
  pathnameStart: comps[5], searchStart: comps[6], hashStart: comps[7], schemeType: comps[8], origin: null
});
// the start of the host, past the @ that ends any credentials
const hostStart = c => c.href.charCodeAt(c.hostStart) === 0x40 ? c.hostStart + 1 : c.hostStart;

const putPart = (href, from, end, value, part) => {
  let out;
  Porffor.c`${out} = porf_url_put(${href}, (u32)porf_jv_val(${from}), (u32)porf_jv_val(${end}), ${value}, (u32)porf_jv_val(${part}));`;
  return out;
};
// c, which had old as its href, with value as its path (2), query (4) or hash (8). ada has to look at everything that isn't plain
const contextWith = (c, old, part, value) => {
  const end = part < 8 && c.hashStart !== OMITTED ? c.hashStart : old.length;
  const from = part === 2 ? c.pathnameStart : part === 4 ? c.searchStart : c.hashStart;
  const start = from === OMITTED ? end : from, stop = part === 2 && c.searchStart !== OMITTED ? c.searchStart : end;
  const href = (c.schemeType === HTTP || c.schemeType === HTTPS) && c.href === old ? putPart(old, start, stop, value, part) : undefined;
  if (href === undefined) return context(adaSet(old, part === 2 ? 7 : part === 4 ? 8 : 9, value));
  const more = href.length - old.length;
  if (part === 8) c.hashStart = start;
    else if (c.hashStart !== OMITTED) c.hashStart += more;
  if (part === 4) c.searchStart = start;
    else if (part === 2 && c.searchStart !== OMITTED) c.searchStart += more;
  c.href = href;
  return c;
};

let isURLInstance, searchParamsUpdated;

export class URL {
  #context;
  #searchParams = null;

  static {
    isURLInstance = value => typeof value === 'object' && value !== null && #context in value;
    searchParamsUpdated = (obj, query) => obj.#context = contextWith(obj.#context, obj.#context.href, 4, query);
  }

  constructor(input, base = undefined) {
    if (arguments.length === 0) throw errMissingArgs('url');
    input = `${input}`;
    if (base !== undefined) base = `${base}`;
    const href = adaParse(input, base ?? '', base !== undefined);
    if (href === undefined) throw errInvalidUrl(input, base);
    this.#context = context(href);
  }

  static canParse(input, base = undefined) {
    if (arguments.length === 0) throw errMissingArgs('url');
    return adaCanParse(`${input}`, base === undefined ? '' : `${base}`, base !== undefined);
  }

  static parse(input, base = undefined) {
    if (arguments.length === 0) throw errMissingArgs('url');
    input = `${input}`;
    if (base !== undefined) base = `${base}`;
    return adaCanParse(input, base ?? '', base !== undefined) ? new URL(input, base) : null;
  }

  [inspectCustom](depth, options, inspect) {
    const obj = { __proto__: { constructor: URL } };
    for (const key of [ 'href', 'origin', 'protocol', 'username', 'password', 'host', 'hostname', 'port', 'pathname', 'search', 'searchParams', 'hash' ]) obj[key] = this[key];
    return `${this.constructor.name} ${inspect(obj, options)}`;
  }

  get [Symbol.toStringTag]() {
    return 'URL';
  }

  toString() {
    return this.#context.href;
  }

  get href() {
    return this.#context.href;
  }

  set href(value) {
    const old = this.#context.href;
    value = `${value}`;
    const href = adaSet(old, 0, value);
    if (href === undefined) throw errInvalidUrl(value);
    this.#context = context(href);
    if (this.#searchParams !== null) setSearchParamsList(this.#searchParams, this.search);
  }

  // special (not file) schemes: scheme and host, blob: its http(s) path's origin, else opaque
  get origin() {
    const c = this.#context;
    if (c.origin !== null) return c.origin;
    if (c.schemeType === FILE) return c.origin = 'null';
    if (c.schemeType !== NOT_SPECIAL) return c.origin = `${this.protocol}//${this.host}`;
    if (this.protocol === 'blob:') {
      const href = adaParse(this.pathname, '', false);
      if (href !== undefined && (comps[8] === HTTP || comps[8] === HTTPS)) return c.origin = new URL(href).origin;
    }
    return c.origin = 'null';
  }

  get protocol() {
    const c = this.#context;
    return c.href.slice(0, c.protocolEnd);
  }

  set protocol(value) {
    this.#context = context(adaSet(this.#context.href, 1, `${value}`));
  }

  get username() {
    const c = this.#context;
    return c.protocolEnd + 2 < c.usernameEnd ? c.href.slice(c.protocolEnd + 2, c.usernameEnd) : '';
  }

  set username(value) {
    this.#context = context(adaSet(this.#context.href, 2, `${value}`));
  }

  get password() {
    const c = this.#context;
    return c.hostStart - c.usernameEnd > 0 ? c.href.slice(c.usernameEnd + 1, c.hostStart) : '';
  }

  set password(value) {
    this.#context = context(adaSet(this.#context.href, 3, `${value}`));
  }

  get host() {
    const c = this.#context, start = hostStart(c);
    return start === c.hostEnd ? '' : c.href.slice(start, c.pathnameStart);
  }

  set host(value) {
    this.#context = context(adaSet(this.#context.href, 4, `${value}`));
  }

  get hostname() {
    const c = this.#context;
    return c.href.slice(hostStart(c), c.hostEnd);
  }

  set hostname(value) {
    this.#context = context(adaSet(this.#context.href, 5, `${value}`));
  }

  get port() {
    const port = this.#context.port;
    return port === OMITTED ? '' : `${port}`;
  }

  set port(value) {
    this.#context = context(adaSet(this.#context.href, 6, `${value}`));
  }

  get pathname() {
    const c = this.#context;
    return c.href.slice(c.pathnameStart, c.searchStart !== OMITTED ? c.searchStart : c.hashStart !== OMITTED ? c.hashStart : c.href.length);
  }

  set pathname(value) {
    this.#context = contextWith(this.#context, this.#context.href, 2, `${value}`);
  }

  get search() {
    const c = this.#context;
    if (c.searchStart === OMITTED) return '';
    const end = c.hashStart === OMITTED ? c.href.length : c.hashStart;
    return end - c.searchStart <= 1 ? '' : c.href.slice(c.searchStart, end);
  }

  set search(value) {
    this.#context = contextWith(this.#context, this.#context.href, 4, toUSVString(value));
    if (this.#searchParams !== null) setSearchParamsList(this.#searchParams, this.search);
  }

  get searchParams() {
    if (this.#searchParams === null) {
      this.#searchParams = new URLSearchParams(this.search);
      setSearchParamsUrl(this.#searchParams, this);
    }
    return this.#searchParams;
  }

  get hash() {
    const c = this.#context;
    return c.hashStart === OMITTED || c.href.length - c.hashStart <= 1 ? '' : c.href.slice(c.hashStart);
  }

  set hash(value) {
    this.#context = contextWith(this.#context, this.#context.href, 8, `${value}`);
  }

  toJSON() {
    return this.#context.href;
  }
}

const enumerable = { enumerable: true };
Object.defineProperties(URL.prototype, {
  toString: enumerable, href: enumerable, origin: enumerable, protocol: enumerable, username: enumerable, password: enumerable, host: enumerable,
  hostname: enumerable, port: enumerable, pathname: enumerable, search: enumerable, searchParams: enumerable, hash: enumerable, toJSON: enumerable
});

export const domainToASCII = domain => adaIdna(`${domain}`, 0);
export const domainToUnicode = domain => adaIdna(`${domain}`, 1);

const toFileURL = path => {
  if (typeof path === 'string') return new URL(path);
  if (!isURL(path)) throw errInvalidArgType('path', [ 'string', 'URL' ], path);
  return path;
};

// a drive or unc path, still percent-encoded
const windowsPathname = url => {
  if (url.protocol !== 'file:') throw errInvalidUrlScheme('file');
  if (/%2f|%5c/i.test(url.pathname)) throw errInvalidFileUrlPath('must not include encoded \\ or / characters', url);
  const pathname = url.pathname.replaceAll('/', '\\');
  if (url.hostname !== '') return `\\\\${domainToUnicode(url.hostname)}${pathname}`;
  if (!/^\\[a-z](:|%3a)/i.test(pathname)) throw errInvalidFileUrlPath('must be absolute', url);
  return pathname.slice(1);
};

export const fileURLToPath = (path, options) => {
  const url = toFileURL(path);
  return options?.windows ? decodeURIComponent(windowsPathname(url)) : fileURLObjectToPath(url);
};

// percent-decoded bytes, not utf-8
export const fileURLToPathBuffer = (path, options) => {
  const url = toFileURL(path);
  return unescapeBuffer(options?.windows ? windowsPathname(url) : fileURLObjectPathname(url));
};

// file paths percent-encode everything but these
const filePathSafe = new Int8Array(128);
for (const c of "!$&'()*+,-./0123456789:;=@ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz") filePathSafe[c.charCodeAt(0)] = 1;

export const pathToFileURL = (filepath, options) => {
  validateString(filepath, 'path');
  if (options?.windows) throw new Error('porffor: the pathToFileURL windows option is not supported');
  let resolved = resolvePath(filepath);
  if (filepath.endsWith('/') && !resolved.endsWith('/')) resolved += '/';
  let path = '';
  for (const byte of encodeUtf8(resolved.toWellFormed())) path += filePathSafe[byte] === 1 ? String.fromCharCode(byte) : `%${byte < 16 ? '0' : ''}${byte.toString(16).toUpperCase()}`;
  return new URL(`file://${path}`);
};

export const urlToHttpOptions = url => {
  validateObject(url, 'url');
  const options = {
    __proto__: null,
    ...url,
    protocol: url.protocol,
    hostname: url.hostname.startsWith('[') ? url.hostname.slice(1, -1) : url.hostname,
    hash: url.hash,
    search: url.search,
    pathname: url.pathname,
    path: `${url.pathname || ''}${url.search || ''}`,
    href: url.href
  };
  if (url.port !== '') options.port = Number(url.port);
  if (url.username || url.password) options.auth = `${decodeURIComponent(url.username)}:${decodeURIComponent(url.password)}`;
  return options;
};

const hostlessProtocol = new Set([ 'javascript', 'javascript:' ]);
const slashedProtocol = new Set([ 'http', 'http:', 'https', 'https:', 'ftp', 'ftp:', 'gopher', 'gopher:', 'file', 'file:', 'ws', 'ws:', 'wss', 'wss:' ]);

export function Url() {
  this.protocol = null;
  this.slashes = null;
  this.auth = null;
  this.host = null;
  this.port = null;
  this.hostname = null;
  this.hash = null;
  this.search = null;
  this.query = null;
  this.pathname = null;
  this.path = null;
  this.href = null;
}

const protocolPattern = /^[a-z0-9.+-]+:/i;
const portPattern = /:[0-9]*$/;
const hostPattern = /^\/\/[^@/]+@[^@/]+/;
const simplePathPattern = /^(\/\/?(?!\/)[^?\s]*)(\?[^\s]*)?$/;
const hostnameMaxLen = 255;
const forbiddenHostChars = /[\0\t\n\r #%/:<>?@[\\\]^|]/;
const forbiddenHostCharsIpv6 = /[\0\t\n\r #%/<>?@\\^|]/;

let urlParseWarned = false;

export function parse(url, parseQueryString, slashesDenoteHost) {
  if (!urlParseWarned) {
    urlParseWarned = true;
    process.emitWarning('`url.parse()` behavior is not standardized and prone to errors that have security implications. Use the WHATWG URL API instead. CVEs are not issued for `url.parse()` vulnerabilities.', 'DeprecationWarning', 'DEP0169');
  }
  if (url instanceof Url) return url;
  const urlObject = new Url();
  urlObject.parse(url, parseQueryString, slashesDenoteHost);
  return urlObject;
}

const isIpv6Hostname = hostname => hostname.charCodeAt(0) === 91 && hostname.charCodeAt(hostname.length - 1) === 93;

Url.prototype.parse = function parse(url, parseQueryString, slashesDenoteHost) {
  validateString(url, 'url');

  // trim whitespace, turn \ into / before the query or hash
  let rest = url.replace(/^[\x00-\x20\xa0\ufeff]+|[\x00-\x20\xa0\ufeff]+$/g, '');
  const split = rest.search(/[?#]/);
  const head = split === -1 ? rest : rest.slice(0, split);
  rest = head.replaceAll('\\', '/') + (split === -1 ? '' : rest.slice(split));
  const hasHash = rest.includes('#'), hasAt = head.includes('@');

  if (!slashesDenoteHost && !hasHash && !hasAt) {
    const simplePath = simplePathPattern.exec(rest);
    if (simplePath) {
      this.path = rest;
      this.href = rest;
      this.pathname = simplePath[1];
      if (simplePath[2]) {
        this.search = simplePath[2];
        this.query = parseQueryString ? querystring.parse(this.search.slice(1)) : this.search.slice(1);
      } else if (parseQueryString) {
        this.search = null;
        this.query = { __proto__: null };
      }
      return this;
    }
  }

  let proto = protocolPattern.exec(rest);
  let lowerProto;
  if (proto) {
    proto = proto[0];
    lowerProto = proto.toLowerCase();
    this.protocol = lowerProto;
    rest = rest.slice(proto.length);
  }

  let slashes;
  if (slashesDenoteHost || proto || hostPattern.test(rest)) {
    slashes = rest.charCodeAt(0) === 47 && rest.charCodeAt(1) === 47;
    if (slashes && !(proto && hostlessProtocol.has(lowerProto))) {
      rest = rest.slice(2);
      this.slashes = true;
    }
  }

  if (!hostlessProtocol.has(lowerProto) && (slashes || (proto && !slashedProtocol.has(proto)))) {
    // the host ends at the first non-host char, the auth at the last @ before it
    let hostEnd = -1;
    let atSign = -1;
    let nonHost = -1;
    for (let i = 0; i < rest.length; ++i) {
      switch (rest.charCodeAt(i)) {
        case 9: case 10: case 13:
          rest = rest.slice(0, i) + rest.slice(i + 1);
          i -= 1;
          break;
        case 32: case 34: case 37: case 39: case 59: case 60: case 62: case 92: case 94: case 96: case 123: case 124: case 125:
          if (nonHost === -1) nonHost = i;
          break;
        case 35: case 47: case 63:
          if (nonHost === -1) nonHost = i;
          hostEnd = i;
          break;
        case 64:
          atSign = i;
          nonHost = -1;
          break;
      }
      if (hostEnd !== -1) break;
    }
    let start = 0;
    if (atSign !== -1) {
      this.auth = decodeURIComponent(rest.slice(0, atSign));
      start = atSign + 1;
    }
    if (nonHost === -1) {
      this.host = rest.slice(start);
      rest = '';
    } else {
      this.host = rest.slice(start, nonHost);
      rest = rest.slice(nonHost);
    }

    this.parseHost();
    if (typeof this.hostname !== 'string') this.hostname = '';
    const hostname = this.hostname;
    const ipv6Hostname = isIpv6Hostname(hostname);
    if (!ipv6Hostname) rest = getHostname(this, rest, hostname, url);

    if (this.hostname.length > hostnameMaxLen) this.hostname = '';
      else this.hostname = this.hostname.toLowerCase();

    if (this.hostname !== '') {
      if (ipv6Hostname) {
        if (forbiddenHostCharsIpv6.test(this.hostname)) throw errInvalidUrl(url);
      } else {
        this.hostname = adaIdna(this.hostname, 0);
        if (this.hostname === '' || forbiddenHostChars.test(this.hostname)) throw errInvalidUrl(url);
      }
    }

    this.host = (this.hostname || '') + (this.port ? ':' + this.port : '');
    if (ipv6Hostname) {
      this.hostname = this.hostname.slice(1, -1);
      if (rest[0] !== '/') rest = '/' + rest;
    }
  }

  if (!hostlessProtocol.has(lowerProto)) rest = autoEscapeStr(rest);

  let questionIdx = -1;
  let hashIdx = -1;
  for (let i = 0; i < rest.length; ++i) {
    const code = rest.charCodeAt(i);
    if (code === 35) {
      this.hash = rest.slice(i);
      hashIdx = i;
      break;
    } else if (code === 63 && questionIdx === -1) {
      questionIdx = i;
    }
  }

  if (questionIdx !== -1) {
    if (hashIdx === -1) {
      this.search = rest.slice(questionIdx);
      this.query = rest.slice(questionIdx + 1);
    } else {
      this.search = rest.slice(questionIdx, hashIdx);
      this.query = rest.slice(questionIdx + 1, hashIdx);
    }
    if (parseQueryString) this.query = querystring.parse(this.query);
  } else if (parseQueryString) {
    this.search = null;
    this.query = { __proto__: null };
  }

  const useQuestionIdx = questionIdx !== -1 && (hashIdx === -1 || questionIdx < hashIdx);
  const firstIdx = useQuestionIdx ? questionIdx : hashIdx;
  if (firstIdx === -1) {
    if (rest.length > 0) this.pathname = rest;
  } else if (firstIdx > 0) {
    this.pathname = rest.slice(0, firstIdx);
  }
  if (slashedProtocol.has(lowerProto) && this.hostname && !this.pathname) this.pathname = '/';

  if (this.pathname || this.search) this.path = (this.pathname || '') + (this.search || '');

  this.href = this.format();
  return this;
};

const getHostname = (self, rest, hostname, url) => {
  for (let i = 0; i < hostname.length; ++i) {
    const code = hostname.charCodeAt(i);
    if (code !== 47 && code !== 92 && code !== 35 && code !== 63 && code !== 58) continue;
    if (code === 58) throw errInvalidArgValue('url', url, 'Invalid port in url');
    self.hostname = hostname.slice(0, i);
    return `/${hostname.slice(i)}${rest}`;
  }
  return rest;
};

const escapedCodes = { 9: '%09', 10: '%0A', 13: '%0D', 32: '%20', 34: '%22', 39: '%27', 60: '%3C', 62: '%3E', 92: '%5C', 94: '%5E', 96: '%60', 123: '%7B', 124: '%7C', 125: '%7D' };

const autoEscapeStr = rest => {
  let escaped = '';
  let lastEscapedPos = 0;
  for (let i = 0; i < rest.length; ++i) {
    const escapedChar = escapedCodes[rest.charCodeAt(i)];
    if (!escapedChar) continue;
    if (i > lastEscapedPos) escaped += rest.slice(lastEscapedPos, i);
    escaped += escapedChar;
    lastEscapedPos = i + 1;
  }
  if (lastEscapedPos === 0) return rest;
  if (lastEscapedPos < rest.length) escaped += rest.slice(lastEscapedPos);
  return escaped;
};

export function format(urlObject, options) {
  if (typeof urlObject === 'string') return parse(urlObject).format();
  if (typeof urlObject !== 'object' || urlObject === null) throw errInvalidArgType('urlObject', [ 'Object', 'string' ], urlObject);
  if (!isURLInstance(urlObject)) return Url.prototype.format.call(urlObject);

  // a whatwg url, leaving out the parts the options turn off
  let href = urlObject.href;
  if (options?.fragment === false) href = adaSet(href, 9, '');
  if (options?.search === false) href = adaSet(href, 8, '');
  if (options?.auth === false) href = adaSet(adaSet(href, 2, ''), 3, '');
  if (options?.unicode && urlObject.hostname !== '') {
    let host = href.indexOf('//') + 2;
    if (options.auth !== false && (urlObject.username || urlObject.password)) host = href.indexOf('@', host) + 1;
    href = href.slice(0, host) + domainToUnicode(urlObject.hostname) + href.slice(host + urlObject.hostname.length);
  }
  return href;
}

Url.prototype.format = function format() {
  let auth = this.auth || '';
  if (auth) auth = `${encodeURIComponent(auth).replaceAll('%3A', ':')}@`;

  let protocol = this.protocol || '';
  if (protocol && protocol.charCodeAt(protocol.length - 1) !== 58) protocol += ':';

  let pathname = this.pathname || '';
  let hash = this.hash || '';
  let host = '';
  let query = '';

  if (this.host) {
    host = auth + this.host;
  } else if (this.hostname) {
    host = auth + (this.hostname.includes(':') && !isIpv6Hostname(this.hostname) ? '[' + this.hostname + ']' : this.hostname);
    if (this.port) host += ':' + this.port;
  }

  if (this.query !== null && typeof this.query === 'object') query = querystring.stringify(this.query);
  let search = this.search || (query && ('?' + query)) || '';

  if (pathname.includes('#') || pathname.includes('?')) pathname = pathname.replace(/[#?]/g, c => c === '#' ? '%23' : '%3F');

  if (this.slashes || slashedProtocol.has(protocol)) {
    if (this.slashes || host) {
      if (pathname && pathname.charCodeAt(0) !== 47) pathname = '/' + pathname;
      host = '//' + host;
    } else if (protocol.startsWith('file')) {
      host = '//';
    }
  }

  search = search.replaceAll('#', '%23');
  if (hash && hash.charCodeAt(0) !== 35) hash = '#' + hash;
  if (search && search.charCodeAt(0) !== 63) search = '?' + search;

  return protocol + host + pathname + search + hash;
};

export function resolve(source, relative) {
  return parse(source, false, true).resolve(relative);
}

export const resolveObject = (source, relative) => source ? parse(source, false, true).resolveObject(relative) : relative;

Url.prototype.resolve = function resolve(relative) {
  return this.resolveObject(parse(relative, false, true)).format();
};

Url.prototype.resolveObject = function resolveObject(relative) {
  if (typeof relative === 'string') {
    const rel = new Url();
    rel.parse(relative, false, true);
    relative = rel;
  }

  const result = new Url();
  Object.assign(result, this);
  result.hash = relative.hash;

  if (relative.href === '') {
    result.href = result.format();
    return result;
  }

  // protocol-relative: everything but the protocol comes from relative
  if (relative.slashes && !relative.protocol) {
    for (const key of Object.keys(relative)) if (key !== 'protocol') result[key] = relative[key];
    if (slashedProtocol.has(result.protocol) && result.hostname && !result.pathname) result.path = result.pathname = '/';
    result.href = result.format();
    return result;
  }

  if (relative.protocol && relative.protocol !== result.protocol) {
    if (!slashedProtocol.has(relative.protocol)) {
      Object.assign(result, relative);
      result.href = result.format();
      return result;
    }

    result.protocol = relative.protocol;
    if (!relative.host && !/^file:?$/.test(relative.protocol) && !hostlessProtocol.has(relative.protocol)) {
      const relPath = (relative.pathname || '').split('/');
      while (relPath.length && !(relative.host = relPath.shift()));
      relative.host ||= '';
      relative.hostname ||= '';
      if (relPath[0] !== '') relPath.unshift('');
      if (relPath.length < 2) relPath.unshift('');
      result.pathname = relPath.join('/');
    } else {
      result.pathname = relative.pathname;
    }
    result.search = relative.search;
    result.query = relative.query;
    result.host = relative.host || '';
    result.auth = relative.auth;
    result.hostname = relative.hostname || relative.host;
    result.port = relative.port;
    if (result.pathname || result.search) result.path = (result.pathname || '') + (result.search || '');
    result.slashes ||= relative.slashes;
    result.href = result.format();
    return result;
  }

  const isSourceAbs = result.pathname && result.pathname.charAt(0) === '/';
  const isRelAbs = relative.host || (relative.pathname && relative.pathname.charAt(0) === '/');
  let mustEndAbs = isRelAbs || isSourceAbs || (result.host && relative.pathname);
  const removeAllDots = mustEndAbs;
  let srcPath = (result.pathname && result.pathname.split('/')) || [];
  const relPath = (relative.pathname && relative.pathname.split('/')) || [];
  const noLeadingSlashes = result.protocol && !slashedProtocol.has(result.protocol);

  // urls without slashes keep their host as the first path segment
  if (noLeadingSlashes) {
    result.hostname = '';
    result.port = null;
    if (result.host) {
      if (srcPath[0] === '') srcPath[0] = result.host;
        else srcPath.unshift(result.host);
    }
    result.host = '';
    if (relative.protocol) {
      relative.hostname = null;
      relative.port = null;
      result.auth = null;
      if (relative.host) {
        if (relPath[0] === '') relPath[0] = relative.host;
          else relPath.unshift(relative.host);
      }
      relative.host = null;
    }
    mustEndAbs &&= relPath[0] === '' || srcPath[0] === '';
  }

  if (isRelAbs) {
    if (relative.host || relative.host === '') {
      if (result.host !== relative.host) result.auth = null;
      result.host = relative.host;
      result.port = relative.port;
    }
    if (relative.hostname || relative.hostname === '') {
      if (result.hostname !== relative.hostname) result.auth = null;
      result.hostname = relative.hostname;
    }
    result.search = relative.search;
    result.query = relative.query;
    srcPath = relPath;
  } else if (relPath.length) {
    srcPath.pop();
    srcPath = srcPath.concat(relPath);
    result.search = relative.search;
    result.query = relative.query;
  } else if (relative.search !== null && relative.search !== undefined) {
    if (noLeadingSlashes) {
      result.hostname = result.host = srcPath.shift();
      const authInHost = result.host && result.host.indexOf('@') > 0 && result.host.split('@');
      if (authInHost) {
        result.auth = authInHost.shift();
        result.host = result.hostname = authInHost.shift();
      }
    }
    result.search = relative.search;
    result.query = relative.query;
    if (result.pathname !== null || result.search !== null) result.path = (result.pathname ? result.pathname : '') + (result.search ? result.search : '');
    result.href = result.format();
    return result;
  }

  if (!srcPath.length) {
    result.pathname = null;
    result.path = result.search ? '/' + result.search : null;
    result.href = result.format();
    return result;
  }

  // resolve . and .., keeping a trailing slash
  let last = srcPath[srcPath.length - 1];
  const hasTrailingSlash = ((result.host || relative.host || srcPath.length > 1) && (last === '.' || last === '..')) || last === '';

  let up = 0;
  for (let i = srcPath.length - 1; i >= 0; i--) {
    last = srcPath[i];
    if (last === '.') {
      srcPath.splice(i, 1);
    } else if (last === '..') {
      srcPath.splice(i, 1);
      up++;
    } else if (up) {
      srcPath.splice(i, 1);
      up--;
    }
  }

  if (!mustEndAbs && !removeAllDots) {
    while (up--) srcPath.unshift('..');
  }

  if (mustEndAbs && srcPath[0] !== '' && (!srcPath[0] || srcPath[0].charAt(0) !== '/')) srcPath.unshift('');
  if (hasTrailingSlash && srcPath.join('/').at(-1) !== '/') srcPath.push('');

  const isAbsolute = srcPath[0] === '' || (srcPath[0] && srcPath[0].charAt(0) === '/');

  if (noLeadingSlashes) {
    result.hostname = result.host = isAbsolute ? '' : srcPath.length ? srcPath.shift() : '';
    const authInHost = result.host && result.host.indexOf('@') > 0 ? result.host.split('@') : false;
    if (authInHost) {
      result.auth = authInHost.shift();
      result.host = result.hostname = authInHost.shift();
    }
  }

  mustEndAbs ||= result.host && srcPath.length;
  if (mustEndAbs && !isAbsolute) srcPath.unshift('');

  if (!srcPath.length) {
    result.pathname = null;
    result.path = null;
  } else {
    result.pathname = srcPath.join('/');
  }

  if (result.pathname !== null || result.search !== null) result.path = (result.pathname ? result.pathname : '') + (result.search ? result.search : '');
  result.auth = relative.auth || result.auth;
  result.slashes ||= relative.slashes;
  result.href = result.format();
  return result;
};

Url.prototype.parseHost = function parseHost() {
  let host = this.host;
  let port = portPattern.exec(host);
  if (port) {
    port = port[0];
    if (port !== ':') this.port = port.slice(1);
    host = host.slice(0, host.length - port.length);
  }
  if (host) this.hostname = host;
};

export default {
  Url, parse, resolve, resolveObject, format, URL, URLSearchParams, domainToASCII, domainToUnicode, pathToFileURL, fileURLToPath, fileURLToPathBuffer,
  urlToHttpOptions
};
