// the same in a program that has BigInts, and with some among the values
import { check, later, rows, values } from './unknown-operands.js';

const bigs = [ 1n, 0n, -3n, 2n ** 70n ].map(later);
check(rows([ ...values, ...bigs ]), [
  'minus ie49 i3tw k4i4 2848 20g9 lfg 2848 5emh i3tw fgqs i3tw 2848 ie49 i3tw ah5m 2848 i3tw bghu 2848 63ot hn0a 1nig fu10 2s1g i4uf hb31 e5v1 ee11 bjmh',
  'times 3i5f 5o38 9xiy 2848 gb43 dd9l 2848 y86 5o38 8g5v 5o38 2848 3i5f 5o38 ah5m 2848 5o38 att0 2848 67lj g42h 9vow hwcu k77e h30t hqhn 7kty gb81 92w2',
  'by 5vml echj cnq2 2848 cqct k3em 2848 cxsv echj 9ih2 echj 2848 5vml echj ah5m 2848 echj mfdd 2848 e1td q0b dnhz 9y10 fqmz 25xt haki 5ose iwcq cldy',
  'rest 8p2u 20kt aqwp 2848 2848 9tgp 2848 a9e3 20kt g8l3 20kt 2848 8p2u 20kt ah5m 2848 20kt 2plp 2848 hpr7 2qka efx3 814x ck8d 4y6d et3k 5ose j0uc et3k',
  'power ct4j knwk d7r2 axe5 8xzq ifz3 axe5 cys0 knwk lj0s knwk axe5 ct4j knwk ah5m axe5 knwk q1b axe5 jhv6 ae2j 3za7 3pt 8g6c hfcc max bhlw g2ar 7zhx',
  'plus kh77 bs86 4lz0 75ud 9nlx euk2 ac0p 6myz 5c35 3zif lrjx fea1 8iad 5o6w ah5m 32qz 5c35 13zv bjos fe24 9l1v av7u 5lkp e5ya j76v baxd ju0t eqo4 it98',
  'and dfqt 6kgm 6kgm 6kgm 6kgm aspg 6kgm 51cb 6kgm g0f2 6kgm 6kgm dfqt 6kgm ah5m 6kgm 6kgm t3i 6kgm hnzm gewf 6kgm 8k93 6kgm 5ad1 617o 7kty hqhn c601',
  'or 9g6p m5tk m5tk m5tk m5tk dmzh m5tk epxy m5tk 7p3a m5tk m5tk 9g6p m5tk ah5m m5tk m5tk rox m5tk xcm dhbs m5tk 7ec6 m5tk 51z4 jgm1 hqhn a4bp 98ov',
  'xor jybk m5tk m5tk m5tk m5tk 6lil m5tk cgui m5tk 7tlc m5tk m5tk jybk m5tk ah5m m5tk m5tk k4oi m5tk 4e0l 9nif m5tk 7t24 m5tk 7nye 5z4g hqhn ee11 4pwr',
  'left 4lyg 6kgm 6kgm 6kgm 6kgm 8dz2 6kgm 54b1 6kgm 4co4 6kgm 6kgm 4lyg 6kgm ah5m 6kgm 6kgm efcl 6kgm bwev 6el6 6kgm c3nx 6kgm fi7t 1wuz 7kty fmor 9z8a',
  'right lzhc 6kgm 6kgm 6kgm 6kgm faoq 6kgm m46b 6kgm 6enc 6kgm 6kgm lzhc 6kgm ah5m 6kgm 6kgm ddy7 6kgm 88mb kg0m 6kgm 9v1d 6kgm iqww l01v 7kty kjnp cobu',
  'far lzhc 6kgm 6kgm 6kgm 6kgm faoq 6kgm m46b 6kgm 6enc 6kgm 6kgm lzhc 6kgm ah5m 6kgm 6kgm ddy7 6kgm 88mb kg0m 6kgm dhcg 6kgm h24 ah5m ah5m ah5m ah5m',
  'less iubq 5v3 5v3 eadk eadk c0mx eadk 4g9u cm0h a3kd 5v3 eadk iubq 5v3 ah5m agbc cm0h abnr 1ayo 8qvz m1jl evjd 9mpe 7x5e yja iubq 5v3 kwad kq8t',
  'most 5v3 kwad kwad eadk evjd iubq agbc abnr luuj czxf kwad eadk 5v3 kwad ah5m gwpq luuj m1jl fbw4 c0mx bihu kq8t yja dke7 56po 5v3 kwad 9mpe 7x5e',
  'same c61c iqjy iqjy 8fxw c8eh 5dav jgok b7ew iqjy 3sl1 i50n i50n c61c iqjy bpbq 8va9 iqjy 4ql lszh g9qs 2m7f ich4 l1tg etrr jdnc c61c iqjy eoso 6ss5',
  'mixed cr9t 7h35 degg 2848 20g9 lhhz 2848 3w5o 7h35 2848 7h35 2848 cr9t 7h35 ah5m 2848 7h35 42sc 2848 6zc5 i1sl 9p3i 4u5d 3t20 8mmi ah5m ah5m ah5m ah5m',
  'negative dtk3 byzv 8f58 1fob 3dvm m0o2 1fob dtk3 byzv 1fo3 byzv 1fob dtk3 byzv 5vof 1fob byzv dtk3 1fob dtk3 dtk3 b2co 8f58 8wsa kv6f 5434 iafd iafd d2go',
  'number 8f58 8f58 byzv 1fob 5m8z 1fo4 1fob 8f58 8f58 dtk3 8f58 1fob 8f58 8f58 5vof 1fob 8f58 8f58 1fob 8f58 8f58 c2mz dtk3 ja70 ahrp 5vof 5vof 5vof 5vof',
  'not dtk3 dtk3 dtk3 dtk3 dtk3 dtk3 dtk3 dtk3 dtk3 1fo3 dtk3 dtk3 dtk3 dtk3 5vof dtk3 dtk3 dtk3 dtk3 dtk3 dtk3 dtk3 8f58 dtk3 kv6f 5434 5434 iafd d2go',
  'after f5dp f5dp f5dp 4fc i1y4 i5hi 4fc f5dp f5dp hk46 f5dp 4fc f5dp f5dp 5vof 4fc f5dp f5dp 4fc f5dp f5dp 9az4 hk3e 25pm k4oe 6fwq 6fwq a63b 2145',
  'before 8f58 dtk3 dtk3 1fob 5m8z 1fo4 1fob 8f58 dtk3 dtk3 dtk3 1fob 8f58 dtk3 5vof 1fob dtk3 8f58 1fob 8f58 8f58 c2mz dtk3 ja70 ahrp iafd 5434 5434 ibp4',
  'kept 8f58 8f58 8f58 1fob 5m8z 8f58 1fob 1fo4 8f58 1fob 8f58 1fob 8f58 8f58 5vof 1fob 8f58 1fo4 1fob 8f58 dtk3 c815 1fo3 vqr 8wsa 5vof 5vof 5vof 5vof',
  'kind 6y8o 6y8o 6y8o 6y8o 6y8o 6y8o 1umt 1umt 1umt 1umt 6y8o 6y8o 6y8o 6y8o 5vof 1umt 1umt 1umt 1umt 6y8o 1umt 6y8o 6y8o 6y8o 6y8o 5vof 5vof 5vof 5vof'
]);
