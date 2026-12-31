// Partida completa carta a carta entre dos listas, con un jugador automático en cada lado. Sin DOM.
// Las reglas y los efectos están programados; las decisiones son heurísticas: juega correcto, no como un experto.
import { OBJETOS, PARTIDARIOS, HABILIDADES, PASIVAS, ESTADIOS, ESPECIALES, HERRAMIENTAS, reyListo } from './motor-cartas.js';

const TIPOS = { Grass: 'G', Fire: 'R', Water: 'W', Lightning: 'L', Psychic: 'P', Fighting: 'F', Darkness: 'D', Metal: 'M' };
const TERA = new Set(['Dragapult ex', 'Teal Mask Ogerpon ex', 'Wellspring Mask Ogerpon ex', 'Cornerstone Mask Ogerpon ex', 'Hydrapple ex', 'Greninja ex', 'Terapagos ex', 'Galvantula ex', 'Pikachu ex', 'Ceruledge ex']);
export const azar = n => Math.floor(Math.random() * n);
export const cara = () => Math.random() < 0.5;
export const baraja = l => { for (let i = l.length - 1; i > 0; i--) { const j = azar(i + 1), x = l[i]; l[i] = l[j]; l[j] = x; } };
const NUM = { a: 1, an: 1, two: 2 }, num = t => NUM[t] || Number(t) || 1;

// ---------- Lectura de los ataques ----------
const cuentaEn = (l, f) => l.reduce((s, x) => s + (f(x) ? 1 : 0), 0);
export const todos = p => (p.act ? [p.act, ...p.ban] : p.ban);
export const top = m => m.pila[m.pila.length - 1];
const energias = (p, t) => todos(p).reduce((s, m) => s + m.en.reduce((q, e) => q + (e.be === t ? 1 : 0), 0), 0);
// Cada entrada: texto del «for each…» → cuántas veces se cumple. x = {G, p, q, m, o}
const POR = [
  [/Energy attached to both Active/, x => unidades(x.G, x.p, x.m).length + unidades(x.G, x.q, x.o).length],
  [/Benched Pokémon \(both/, x => x.p.ban.length + x.q.ban.length],
  [/of your Benched Pokémon that has any/, x => cuentaEn(x.p.ban, m => m.en.some(e => e.be === 'R'))],
  [/of your Benched Pokémon/, x => x.p.ban.length],
  [/of your opponent's Benched Pokémon/, x => x.q.ban.length],
  [/card in your opponent's hand/, x => x.q.mano.length],
  [/Fire<\/span> Energy and each|Fire Energy and each/, x => energias(x.p, 'R') + energias(x.p, 'L')],
  [/\{G\} Energy attached to all of your Pokémon/, x => todos(x.p).reduce((s, m) => s + cuentaEn(unidades(x.G, x.p, m), u => u === 'G' || u === '*'), 0)],
  [/\{G\} Energy attached to this/, x => cuentaEn(unidades(x.G, x.p, x.m), u => u === 'G' || u === '*')],
  [/\{D\} Energy attached to this/, x => cuentaEn(unidades(x.G, x.p, x.m), u => u.includes('D') || u === '*')],
  [/Energy attached to your opponent's Active/, x => unidades(x.G, x.q, x.o).length],
  [/Energy attached to this/, x => unidades(x.G, x.p, x.m).length],
  [/damage counter on this/, x => x.m.d / 10],
  [/damage counter on your opponent's Active|damage counter on that/, x => x.o.d / 10],
  [/damage counter on all of your Benched Cynthia/, x => x.p.ban.reduce((s, m) => s + (/^Cynthia/.test(top(m).n) ? m.d / 10 : 0), 0)],
  [/Prize card your opponent has taken/, x => 6 - x.q.pre.length],
  [/of your opponent's Pokémon ex in play/, x => cuentaEn(todos(x.q), m => top(m).ex)],
  [/of your opponent's Pokémon in play that has an Ability/, x => cuentaEn(todos(x.q), m => top(m).b.length)],
  [/Basic Energy card in your opponent's discard/, x => cuentaEn(x.q.des, c => c.be)],
  [/Energy card in your discard/, x => cuentaEn(x.p.des, c => c.c === 'E')],
  [/Supporter card that has "Team Rocket"/, x => cuentaEn(x.p.des, c => c.c === 'S' && /Team Rocket/.test(c.n))],
  [/Ethan's Adventure card/, x => cuentaEn(x.p.des, c => c.n === "Ethan's Adventure")],
  [/of your Team Rocket's Pokémon in play/, x => cuentaEn(todos(x.p), m => /^Team Rocket/.test(top(m).n))],
  [/of your Beedrill/, x => cuentaEn(todos(x.p), m => /^Beedrill/.test(top(m).n))],
  [/of your Basic Pokémon in play/, x => cuentaEn(todos(x.p), m => top(m).s === 0)],
  [/in your opponent's Active Pokémon's Retreat Cost/, x => top(x.o).r + 1],
];
const SI = [
  [/opponent's Active Pokémon is a Pokémon ex/, x => top(x.o).ex],
  [/Active Pokémon is a Tera/, x => top(x.o).tera],
  [/Active Pokémon is a Stage 1/, x => top(x.o).s === 1],
  [/Active Pokémon is Burned/, x => x.o.que],
  [/Active Pokémon already has any damage/, x => x.o.d > 0],
  [/this Pokémon has any damage counters/, x => x.m.d > 0],
  [/this Pokémon has 2 or more damage/, x => x.m.d >= 20],
  [/at least 2 extra Energy/, (x, a) => unidades(x.G, x.p, x.m).length >= a.c.length + 2],
  [/4 or more Pokémon that have the Hide/, x => cuentaEn(x.p.des, c => c.b?.includes("Hide 'n' Sneak")) >= 4],
  [/any Team Rocket's Energy attached/, x => x.m.en.some(e => e.n === "Team Rocket's Energy")],
  [/moved from your Bench to the Active/, x => x.m.subio === x.G.turno],
  [/were Knocked Out by damage from an attack during your opponent's last turn/, x => x.p.koT === x.G.turno - 1],
  [/If a Stadium is in play/, x => !!x.G.est],
  [/Stadium that has "Legendary"/, x => /Legendary/.test(x.G.est?.n || '')],
  [/any Tera Pokémon on your Bench/, x => x.p.ban.some(m => top(m).tera)],
  [/any \{L\} Energy attached/, x => x.m.en.some(e => e.be === 'L')],
  [/at least 4 \{R\} Energy/, x => energias(x.p, 'R') >= 4],
  [/at least 3 \{D\} Energy/, x => energias(x.p, 'D') >= 3],
  [/you played a Supporter card that has "Team Rocket"/, x => x.p.t.rocket],
  [/same type as any/, x => todos(x.p).some(m => todos(x.q).some(o => top(o).t === top(m).t))],
  [/opponent's Active Pokémon is a \{P\}/, x => top(x.o).t === 'P'],
];
export function leeAtaque(a, es) {
  const x = a.x || '', f = {}, m = (r, g) => { const y = r.exec(x); if (y) g(y); };
  const per = /does (\d+) (?:more )?damage (?:to 1 of your opponent's (?:Benched )?Pokémon )?for each (.+?)(?:\.|$)/.exec(x) || /and (?:this attack|have this attack) does (\d+) (?:more )?damage for each (.+?)\./.exec(x);
  if (per && !/heads/.test(per[2])) { const c = POR.find(([r]) => r.test(`${per[2]} ${x}`)); if (c) f.por = [Number(per[1]), c[1]]; }
  m(/If (.+?), this attack does (\d+) more damage/, y => { const c = SI.find(([r]) => r.test(y[0])); if (c && !/heads/.test(y[1])) f.si = [Number(y[2]), c[1]]; });
  m(/[Ff]lip (\d+|a) coins?(?! until).*?(\d+) (?:more )?damage/, y => { f.monedas = [num(y[1]), Number(y[2])]; });
  m(/Flip a coin until you get tails.*?(\d+) more/, y => { f.racha = Number(y[1]); });
  m(/If tails, this attack does nothing/, () => { f.media = true; });
  m(/also does (\d+) damage to 1 of your opponent's Benched/, y => { f.banca = Number(y[1]); });
  m(/also does (\d+) damage to each of your opponent's Benched/, y => { f.bancaTodos = Number(y[1]); });
  m(/^(?:Discard .+?\. )?(?:.*and )?[Tt]his attack does (\d+) damage to (\d) of your opponent's Pokémon\b/, y => { f.blancos = [Number(y[1]), Number(y[2])]; });
  m(/this attack does (\d+) damage to (\d) of your opponent's Benched Pokémon/, y => { f.blancos = [Number(y[1]), Number(y[2])]; f.soloBanca = true; f.soloEx = /Benched Pokémon ex/.test(x); });
  m(/(\d+) damage counters on your opponent's Benched Pokémon in any way/, y => { f.reparte = Number(y[1]); });
  m(/lace (\d+) damage counters? on 1 of your opponent's (Benched )?Pokémon/, y => { f.uno = Number(y[1]) * 10; f.unoBanca = !!y[2]; });
  m(/ut (\d+) damage counters? on 1 of your opponent's Pokémon/, y => { f.uno = Number(y[1]) * 10; });
  m(/lace (\d+) damage counters? on your opponent's Active Pokémon\./, y => { f.marca = Number(y[1]) * 10; });
  m(/lace 2 damage counters on your opponent's Active Pokémon for each card in your hand/, () => { f.mano = 20; });
  m(/place (\d+) damage counters on each of your opponent's Pokémon/, y => { f.todos = Number(y[1]) * 10; f.todosSi = 6; });
  m(/also does (\d+) damage to itself/, y => { f.auto = Number(y[1]); });
  m(/Heal (\d+) damage from this/, y => { f.cura = Number(y[1]); });
  m(/Heal (\d+) damage from each of your/, y => { f.curaTodos = Number(y[1]); });
  m(/(?:Discard|Shuffle) all (?:\{.\} )?Energy (?:attached to|from) this/, () => { f.tira = 99; }); m(/^Discard (\d|a|an) (?:\{.\} )?Energy from this/, y => { f.tira = num(y[1]); });
  m(/During your next turn, this Pokémon can't (?:attack|use attacks)/, () => { f.para = true; });
  m(/During your next turn, this Pokémon can't use (?!attacks)/, () => { f.paraEse = true; }); m(/can't use .+? again until/, () => { f.paraEse = true; });
  m(/Defending Pokémon can't retreat|that Pokémon can't retreat/, () => { f.preso = true; });
  m(/can't play any Item/, () => { f.sinObj = true; });
  m(/Active Pokémon is now (Confused|Poisoned|Asleep|Burned|Paralyzed)/, y => { f.estado = { Confused: 'con', Poisoned: 'ven', Asleep: 'dor', Burned: 'que', Paralyzed: 'par' }[y[1]]; f.estadoMoneda = /If heads, your opponent's Active/.test(x); });
  m(/^This Pokémon is now Confused/, () => { f.yoConf = true; });
  m(/(?:^|\. |also )Draw (\d|a) cards?|Each player draws (\d)/, y => { f.roba = num(y[1] || y[2]); }); m(/draw cards until you have (\d) cards/, y => { f.hasta = Number(y[1]); });
  m(/^Discard your hand and draw (\d)/, y => { f.renueva = Number(y[1]); });
  m(/search your deck for (?:up to (\d) cards|a card) and put (?:them|it) into your hand/, y => { f.busca = Number(y[1] || 1); });
  m(/^Search your deck for (?:up to (\d)|a|an) (.*?)(?:Pokémon|Supporter card|Item card).*into your hand/, y => { f.busca = Number(y[1] || 1); f.filtro = /Supporter/.test(x) ? 'S' : /Item card/.test(x) ? 'I' : /Pokémon and Stadium/.test(x) ? 'GD' : 'P'; });
  m(/Search your deck for up to (\d) Basic (?:\{.\} )?Pokémon and put them onto your Bench/, y => { f.llama = Number(y[1]); }); m(/up to (\d) Lampent/, y => { f.llama = Number(y[1]); });
  m(/card that evolves from this Pokémon and put it onto this/, () => { f.asciende = true; });
  m(/Attach up to 3 Basic \{F\} Energy cards from your discard pile to your Bench/, () => { f.acelera = 3; });
  m(/Discard the top (\d )?cards? of your opponent's deck/, y => { f.muele = num((y[1] || 'a').trim()); });
  m(/this Pokémon takes (\d+) less damage/, y => { f.menos = Number(y[1]); });
  m(/prevent all damage (?:from and effects of attacks )?done to this Pokémon|prevent all damage from attacks done to this/, () => { f.inmune = /flip a coin|If heads|If tails/i.test(x) ? 0.5 : 1; });
  m(/Switch this Pokémon with 1 of your Benched/i, () => { f.vuelve = true; });
  m(/Switch out your opponent's Active/, () => { f.saca = true; });
  m(/Move an Energy from this Pokémon to 1 of your Benched/, () => { f.pasa = true; });
  m(/ut an Energy attached to this Pokémon into your hand/, () => { f.recoge = 1; }); m(/ut this Pokémon and all attached cards into your hand/, () => { f.recogeTodo = true; });
  m(/isn't affected by (?:Resistance|Weakness)/, () => { f.sinDeb = true; }); m(/isn't affected by .*any effects on/, () => { f.sinEf = true; });
  m(/discard that Stadium/, () => { f.estadio = true; }); m(/your opponent discards a card from their hand|Discard a random card from your opponent's hand|you discard a card you find there/, () => { f.descarta = 1; });
  m(/don't have Lunatone/, () => { f.pide = 'Lunatone'; }); m(/no Stadium in play, this attack does nothing/, () => { f.pideEstadio = true; });
  return { n: a.n, es: es || a.n, c: a.c, d: a.d, m: a.m, x, f, e: ESPECIALES[a.n] };
}

// ---------- Preparar una lista ----------
/** lista: [{n,k}]; J: juego.json; C: cartas.json; T: textos.json. */
export function preparaMazo(lista, J, C, T = {}) {
  const defs = [], sin = [], porN = {};
  for (const { n, k } of lista) {
    const c = C[k] || {}, j = J[k] || J[c.k] || { n: c.en || k, y: { E: 'Energy' }[c.c] || 'Item' };
    const nom = (c.en || j.n).replace(/^Basic (?=\w+ Energy$)/, ''), be = TIPOS[/^(\w+) Energy$/.exec(nom)?.[1]];
    const d = { k, n: nom, es: c.es || c.en || nom, c: j.h ? 'P' : { Item: 'I', Supporter: 'S', Tool: 'T', Stadium: 'D' }[j.y] || 'E', be };
    if (d.c === 'P') {
      const t = (T[k] || '').replace(/<[^>]+>/g, '').split(' · ').slice(-j.a.length).map(x => /^([^:(]+?)\s*(?:\(|:|$)/.exec(x)?.[1]);
      Object.assign(d, { h: j.h, t: j.t, s: j.s, e: j.e, w: j.w, z: j.z, r: j.r, b: j.b || [], a: j.a.map((a, i) => leeAtaque(a, t[i])), ex: / ex$/.test(nom), mega: /^Mega .* ex$/.test(nom), tera: TERA.has(nom) });
      d.rb = d.ex; for (const b of d.b) if (!HABILIDADES[b] && !PASIVAS.has(b)) sin.push(k);
    } else if (!be && !{ I: OBJETOS, S: PARTIDARIOS, T: HERRAMIENTAS, D: ESTADIOS, E: ENERGIAS }[d.c][nom]) sin.push(k);
    porN[nom] = (porN[nom] || 0) + n;
    for (let i = 0; i < n; i++) defs.push(d);
  }
  const P = [...new Set(defs.filter(d => d.c === 'P'))], hijos = n => P.filter(d => d.e === n);
  const copia = !!porN.Slowking && P.some(d => d.a?.some(a => a.n === 'Seek Inspiration')), ola = P.some(d => d.a.some(a => a.n === 'Do the Wave')), fantasmas = P.some(d => d.a.some(a => a.n === 'Vengeful Anchor'));
  // Cuántos quiere en mesa de cada Básico, según su línea evolutiva.
  const linea = {}, cuota = {};
  for (const b of P.filter(d => d.s === 0)) {
    const f1 = hijos(b.n), f2 = [...f1.flatMap(d => hijos(d.n))];
    const fin = [...f2, ...f1]; linea[b.n] = fin;
    const poder = Math.max(0, ...[b, ...fin].map(fuerza)), n1 = [...new Set(f1.map(d => d.n))].reduce((s, x) => s + porN[x], 0);
    b.poder = poder; b.final = fin; cuota[b.n] = fin.length ? Math.min(3, porN[b.n], Math.max(1, f2.length ? Math.max(n1, 2) : n1)) : Math.min(porN[b.n], poder >= 150 ? 2 : 1);
    if (CUOTA[b.n] != null) cuota[b.n] = Math.min(porN[b.n], CUOTA[b.n]);
    if (ola) cuota[b.n] = Math.min(4, porN[b.n]);
    if (copia && !['Slowpoke', 'Latias ex', 'Mega Kangaskhan ex', 'Fezandipiti ex', 'Meowth ex', "Lillie's Clefairy ex", 'Mew ex', 'Smoochum', 'Budew'].includes(b.n)) cuota[b.n] = 0;
    if (fantasmas && b.b.includes("Hide 'n' Sneak")) cuota[b.n] = b.n === 'Shuppet' ? 1 : 0;
  }
  // Línea evolutiva principal: se le guarda sitio en la Banca.
  const eje = P.filter(d => d.s === 0 && d.final.length && d.poder >= 150 && porN[d.n] >= 3).sort((a, b) => b.poder * porN[b.n] - a.poder * porN[a.n])[0]?.n;
  for (const d of P) { d.poder ??= fuerza(d); d.final ??= hijos(d.n); d.copiable = copia && !d.rb && d.n !== 'Slowking' && !['Slowpoke'].includes(d.n) && fuerza(d) >= 100; d.usaBasica = ''; }
  // Tipos de energía básica que lleva, para no buscar lo que no existe.
  return { defs, cuota, ola, eje, sin: [...new Set(sin)], copia, fantasmas, basicas: [...new Set(defs.filter(d => d.be).map(d => d.be))], n: defs.length };
}
const FUERZA = { 'Night Joker': 220, 'Seek Inspiration': 160, 'Rocket Feathers': 240, 'Bellowing Thunder': 280, 'Powerful Hand': 200, Trifrost: 200, 'Storm Emerald': 300, 'Syrup Storm': 260, 'Do the Wave': 180, 'Destined Fight': 150, 'Thunder Raid': 180, 'Myriad Leaf Shower': 170, 'Full Moon Rondo': 180, 'Mirage Barrage': 180, 'Mortal Shuriken': 60, 'Itchy Pollen': 60, 'Sonic Ripper': 200, "Come and Get You": 20 };
const fuerza = d => Math.max(0, ...d.a.map(a => FUERZA[a.n] ?? (a.m === '×' ? a.d * 3 : a.d + (a.f.si?.[0] || a.f.por?.[0] * 2 || 0) * 0.7) + (a.f.reparte || 0) * 8 + (a.f.blancos ? a.f.blancos[0] * a.f.blancos[1] : 0)));
const CUOTA = { 'Meowth ex': 1, 'Fezandipiti ex': 1, Munkidori: 2, Budew: 1, 'Latias ex': 1, "Lillie's Clefairy ex": 1, 'Mega Kangaskhan ex': 2, 'Teal Mask Ogerpon ex': 3, 'Genesect ex': 1, Genesect: 1, Shaymin: 1, Dhelmise: 3, Solrock: 2, Lunatone: 1, "N's Zekrom": 1, "N's Reshiram": 1, 'Pecharunt ex': 1, Pecharunt: 1, 'Raging Bolt ex': 1, 'Koraidon ex': 1, 'Iron Leaves ex': 1, 'Chien-Pao': 0, 'Mega Rayquaza ex': 2, "Ethan's Ho-Oh ex": 1, Tatsugiri: 1, Patrat: 0, Celebi: 1, Dunsparce: 1, "Cynthia's Spiritomb": 1, "Team Rocket's Articuno": 1, 'Bloodmoon Ursaluna ex': 1, 'Mew ex': 1, 'Chi-Yu': 1, Moltres: 1, Azurill: 1, Yveltal: 1, Regigigas: 1, 'Tapu Bulu': 1, Psyduck: 1 };
const ENERGIAS = { 'Telepathic Psychic Energy': 'P', 'Ignition Energy': 'C', 'Bubbly Water Energy': 'W', 'Growing Grass Energy': 'G', 'Rocky Fighting Energy': 'F', 'Prism Energy': 'C', 'Voltaic Lightning Energy': 'L', 'Shadowy Darkness Energy': 'D', 'Nitro Fire Energy': 'R', 'Mist Energy': 'C', 'Spiky Energy': 'C', 'Enriching Energy': 'C', 'Neo Upper Energy': 'C', "Team Rocket's Energy": 'PD', 'Boomerang Energy': 'C', 'Legacy Energy': '*' };

// ---------- Consultas de la mesa ----------
export const otro = (G, p) => G.J[1 - p.i];
export function activa(G, m, h) { // ¿tiene esa habilidad y funciona?
  const d = top(m); if (!d.b.includes(h)) return false;
  const e = G.est?.n; if (e === "Team Rocket's Watchtower" && d.t === 'C') return false; if (e === 'Legendary Pyroduct' && d.s > 0) return false;
  if (d.rb && h !== 'Initialization' && G.J.some(p => p.act && top(p.act).n === 'Iron Thorns ex')) return false;
  return true;
}
export const hay = (G, p, h) => todos(p).some(m => activa(G, m, h));
export function unidades(G, p, m) {
  const r = [], d = top(m), doble = G.meg[p.i];
  for (const e of m.en) {
    if (e.be) { r.push(e.be); if (e.be === 'G' && doble) r.push('G'); } else if (e.n === 'Ignition Energy') { r.push('C'); if (d.s) r.push('C', 'C'); } else if (e.n === 'Neo Upper Energy') { if (d.s === 2) r.push('*', '*'); else r.push('C'); } else if (e.n === "Team Rocket's Energy") r.push('PD', 'PD'); else if (e.n === 'Prism Energy') r.push(d.s ? 'C' : '*'); else r.push(ENERGIAS[e.n] || 'C');
  } return r;
}
export function falta(c, un) { // qué tipos faltan para pagar el coste
  const u = un.slice(), no = []; let inc = 0;
  for (const t of c) { if (t === 'C') { inc++; continue; } let i = u.indexOf(t); if (i < 0) i = u.findIndex(x => x.length > 1 && x.includes(t)); if (i < 0) i = u.indexOf('*'); if (i < 0) no.push(t); else u.splice(i, 1); }
  for (let i = u.length; i < inc; i++) no.push('C'); return no;
}
export function coste(G, p, m, a) {
  let c = a.c; const d = top(m), e = G.est?.n, quita = n => { while (n-- > 0 && c.length) c = c.includes('C') ? c.replace('C', '') : c.slice(1); };
  if (a.n === 'Trifrost' && otro(G, p).des.some(x => /Colress/.test(x.n)) && d.b.includes('Plasma Bane')) c = 'C';
  if (a.n === 'Blood Moon') quita(6 - otro(G, p).pre.length);
  if (e === 'Nighttime Mine' && d.tera) c += 'C';
  if (tool(G, m) === 'Sparkling Crystal' && d.tera) quita(1); if (tool(G, m) === 'Counter Gain' && p.pre.length > otro(G, p).pre.length) quita(1);
  return c;
}
export const tool = (G, m) => (G.est?.n === 'Jamming Tower' ? '' : m.tool?.n);
export function ps(G, m) {
  const d = top(m), e = G.est?.n, h = tool(G, m); let v = d.h;
  if (h === "Hero's Cape") v += 100; if (h === "Cynthia's Power Weight") v += 70; if (e === 'Gravity Mountain' && d.s === 2) v -= 30; if (e === 'Lively Stadium' && !d.s) v += 30;
  if (d.t === 'G') for (const x of m.en) if (x.n === 'Growing Grass Energy') v += 20;
  return v;
}
export const queda = (G, m) => ps(G, m) - m.d;
export function premios(G, q, m, porAtaque) {
  const d = top(m); let n = d.mega ? 3 : d.ex ? 2 : 1;
  if (porAtaque) { if (tool(G, m) === "Lillie's Pearl" && /^Lillie/.test(d.n)) n--; if (!q.legado && m.en.some(e => e.n === 'Legacy Energy')) n--; if (d.t === 'D' && hay(G, q, 'Shadowy Concealment')) n--; }
  return Math.max(0, n);
}
export const limite = (G, p) => (G.est?.n === 'Area Zero Underdepths' && todos(p).some(m => top(m).tera) ? 8 : 5);
export const cabe = (G, p) => p.ban.length < limite(G, p);
const ataques = (G, p, m) => (activa(G, m, 'Memory Helix') ? [...top(m).a, ...p.ban.filter(x => x !== m).flatMap(x => top(x).a)] : top(m).a);
const jaula = (G, enBanca) => enBanca && G.est?.n === 'Battle Cage';
/** ¿Se evitan los contadores y efectos de un ataque o habilidad rival sobre m? */
export function blindado(G, q, m, deAtaque) {
  const d = top(m), b = m !== q.act; if (jaula(G, b)) return true; if (activa(G, m, "Hide 'n' Sneak")) return true; if (!deAtaque) return false;
  return m.en.some(e => e.n === 'Mist Energy' || (e.n === 'Rocky Fighting Energy' && d.t === 'F')) || (b && hay(G, q, 'Spherical Shield')) || (!d.s && /^Team Rocket/.test(d.n) && hay(G, q, 'Repelling Veil')) || activa(G, m, "Emperor's Stance") || m.inm === G.turno;
}

// ---------- Daño ----------
/** Daño base del ataque. real=false devuelve lo esperado sin tirar monedas de verdad. */
export function base(x, a, real) {
  const f = a.f; let d = a.d; const cruz = n => { if (!real) return n / 2; let c = 0; for (let i = 0; i < n; i++) if (cara()) c++; return c; };
  if (f.pide && !x.p.ban.some(m => top(m).n === f.pide)) return 0; if (f.pideEstadio && !x.G.est) return 0;
  if (f.por) d = a.m === '×' ? f.por[0] * f.por[1](x) : d + f.por[0] * f.por[1](x);
  if (f.si && f.si[1](x, a)) d += f.si[0];
  if (f.monedas) d = a.m === '×' ? f.monedas[1] * cruz(f.monedas[0]) : d + f.monedas[1] * cruz(f.monedas[0]);
  if (f.racha) { if (real) while (cara()) d += f.racha; else d += f.racha * 0.5; }
  if (f.media && (real ? !cara() : false)) return 0;
  return d;
}
/** Aplica bonos, Debilidad, Resistencia y protecciones. */
export function neto(G, p, q, m, o, a, d) {
  if (d <= 0) return 0; const A = top(m), O = top(o), enB = o !== q.act && !G.simGust, f = a.f, b = p.t.bono, h = tool(G, m);
  if (!f.sinEf) {
    if (activa(G, o, 'Mysterious Rock Inn') && A.ex) return 0; if (activa(G, o, 'Cornerstone Stance') && A.b.length) return 0; if (activa(G, o, 'Armor Tail') && A.ex && !A.s) return 0;
    if (o.inm === G.turno) return 0; if (o.inmEx === G.turno && A.ex) return 0;
  }
  if (enB) { if (O.tera) return 0; if (hay(G, q, 'Spherical Shield')) return 0; if (!O.rb && hay(G, q, 'Flower Curtain')) return 0; if (O.t === 'D' && o.en.some(e => e.n === 'Shadowy Darkness Energy')) return 0; return d; }
  d += b.todos + (O.ex ? b.ex : 0) + (A.t === 'F' ? b.F : 0) + (A.rb ? 0 : b.sinRB);
  if (h === 'Brave Bangle' && !A.rb && O.ex) d += 30; if (h === 'Maximum Belt' && O.ex) d += 50; if (h === 'Binding Mochi' && m.ven) d += 40;
  if (/^Cynthia/.test(A.n)) for (const y of todos(p)) if (activa(G, y, 'Cheer On to Glory')) d += 30;
  if (A.t === 'R' && A.s) for (const y of todos(p)) if (activa(G, y, 'Victory Cheer')) d += 10;
  if (activa(G, m, 'Compound Eyes') && O.b.length) d += 50; if (activa(G, m, 'Adrena-Power') && m.en.some(e => e.be === 'D')) d += 100; if (A.t === 'L') for (const e of m.en) if (e.n === 'Voltaic Lightning Energy') d += 20;
  if (!f.sinDeb) { const w = O.t === 'N' && hay(G, p, 'Fairy Zone') ? 'P' : O.w; if (w && w === A.t) d *= 2; if (O.z && O.z === A.t) d -= 30; }
  if (!f.sinEf) { if (o.menos?.t === G.turno) d -= o.menos.n; if (activa(G, o, 'Exoskeleton')) d -= 20; if (tool(G, o) === 'Sacred Charm' && A.b.length) d -= 30; if (tool(G, o) === 'Custom Vest' && !O.mega && A.mega) d -= 60; if (activa(G, o, 'Curly Wall')) d -= 60; if (q.defM === G.turno && O.t === 'M') d -= 30; if (q.def === G.turno) d -= 30; }
  return Math.max(0, d);
}

// ---------- Acciones básicas ----------
export const di = (G, p, t) => { if (G.log) G.log.push({ t: G.turno, i: p.i, x: t }); };
export function roba(G, p, n) { let r = 0; while (r < n && p.mz.length) { p.mano.push(p.mz.pop()); if (p.sabe) p.sabe--; r++; } return r; }
export const mezcla = p => { baraja(p.mz); p.sabe = 0; };
export function saca(l, c) { const i = l.indexOf(c); if (i >= 0) l.splice(i, 1); return i >= 0; }
export function entra(G, p, d) { // Básico a la Banca
  const m = { pila: [d], d: 0, en: [], tool: null, pt: G.turno, hu: 0 }; p.ban.push(m);
  if (G.est?.n === 'Risky Ruins' && d.t !== 'D' && G.turno && G.J[G.de] === p) { m.d += 20; }
  return m;
}
export function alActivo(G, p, m, motivo) { // cambia el Activo por m
  const i = p.ban.indexOf(m); if (i < 0) return; const a = p.act; p.ban.splice(i, 1); if (a) { limpia(a); p.ban.push(a); } p.act = m; m.subio = G.turno; if (motivo) di(G, p, `${motivo}: ${top(m).es} pasa al Puesto Activo.`);
}
export const limpia = m => { m.ven = m.que = m.dor = m.par = m.con = false; m.preso = 0; m.noUso = null; };
export function evoluciona(G, p, m, d, por) {
  di(G, p, `${por ? `${por}: ` : ''}evoluciona ${top(m).es} a ${d.es}.`); m.pila.push(d); m.pt = G.turno; limpia(m); G.meg[p.i] = hay(G, p, 'Wild Growth');
  if (!por || por === 'Caramelo Raro') HABILIDADES[d.b[0]]?.alEvolucionar?.(G, p, m);
}
export function pega(G, p, q, o, n, tipo, deAtaque = true) { // tipo: 'daño' o 'contadores'
  if (n <= 0) return; if (tipo === 'contadores' && blindado(G, q, o, deAtaque)) return; o.d += n; o.golpeado = tipo === 'daño' ? G.turno : o.golpeado;
}
/** Retira a los que no tienen PS, da premios y pide nuevo Activo. Devuelve true si acaba la partida. */
export function revisa(G, porAtaque) {
  if (G.fin) return true;
  let hubo = false;
  for (const q of [G.J[1 - G.de], G.J[G.de]]) {
    const p = otro(G, q);
    for (const m of todos(q).filter(x => queda(G, x) <= 0)) {
      hubo = true; let n = premios(G, q, m, porAtaque && m.golpeado === G.turno); if (m.en.some(e => e.n === 'Legacy Energy') && porAtaque) q.legado = true;
      if (p.t.briar && porAtaque && q === otro(G, G.J[G.de]) && m === q.act) n++;
      q.des.push(...m.pila, ...m.en); if (m.tool) q.des.push(m.tool);
      if (m === q.act) q.act = null; else saca(q.ban, m);
      if (q !== G.J[G.de]) { q.koT = G.turno; }
      n = Math.min(n, p.pre.length); for (let i = 0; i < n; i++) p.mano.push(p.pre.pop()); q.caidos.push(top(m).k); if (/^Team Rocket/.test(top(m).n)) q.koRocket = G.turno;
      di(G, p, `KO a ${top(m).es}: coge ${n} premio${n === 1 ? '' : 's'}, le quedan ${p.pre.length}.`);
    }
  }
  if (hubo) { G.meg = G.J.map(p => hay(G, p, 'Wild Growth')); recorta(G); }
  const g = G.J.map(p => !p.pre.length || (!otro(G, p).act && !otro(G, p).ban.length));
  if (g[0] || g[1]) { G.fin = true; G.gana = g[0] && g[1] ? (G.J[0].pre.length === G.J[1].pre.length ? 1 - G.de : G.J[0].pre.length < G.J[1].pre.length ? 0 : 1) : g[0] ? 0 : 1; const w = G.J[G.gana]; G.motivo = !w.pre.length ? 'premios' : 'sin Pokémon'; return true; }
  for (const q of G.J) if (!q.act) { const m = eligeSubir(G, q); q.ban.splice(q.ban.indexOf(m), 1); q.act = m; if (G.J[G.de] === q) m.subio = G.turno; di(G, q, `sube ${top(m).es}.`); }
  return false;
}
export function recorta(G) { for (const p of [G.J[G.de], G.J[1 - G.de]]) while (p.ban.length > limite(G, p)) { const m = p.ban.reduce((a, b) => (valorMesa(G, p, a) <= valorMesa(G, p, b) ? a : b)); saca(p.ban, m); p.des.push(...m.pila, ...m.en); if (m.tool) p.des.push(m.tool); } }
const valorMesa = (G, p, m) => top(m).poder + m.en.length * 60 - m.d / 2 + top(m).s * 60 + (HABILIDADES[top(m).b[0]]?.f ? 40 : 0);
function eligeSubir(G, q) {
  let v = -1e9, r = q.ban[0]; const riv = otro(G, q);
  for (const m of q.ban) {
    const d = top(m); let s = 0;
    for (const a of ataques(G, q, m)) { const no = falta(coste(G, q, m, a), unidades(G, q, m)).length; if (no <= 1 && riv.act) s = Math.max(s, Math.max(valora(G, q, riv, m, a, riv.act), a.e ? d.poder * 0.3 : 0) - no * 25); }
    const lista = x => top(x).a.some(a => (a.d || a.e) && !falta(coste(G, q, x, a), unidades(G, q, x)).length);
    s -= d.rb ? 12 : 0; s -= retirada(G, q, m) * (!lista(m) && q.ban.some(x => x !== m && lista(x)) ? 22 : 6); if (d.b.includes('Festival Lead') && hay(G, q, 'Boom Boom Groove')) s += 30; if (d.b.includes('Run Errand') && !q.act) s += 25; if (d.poder < 60 && d.final.length) s -= 15; if (s > v) { v = s; r = m; }
  } return r;
}
export function retirada(G, p, m) {
  const d = top(m); if (d.s === 0 && hay(G, p, 'Skyliner')) return 0; if (/^N's /.test(d.n) && G.est?.n === "N's Castle") return 0;
  let r = d.r; if (tool(G, m) === 'Air Balloon') r -= 2; if (otro(G, p).act && hay(G, otro(G, p), 'Binding Flame')) r++; return Math.max(0, r);
}
/** Cómo puede llegar m al Puesto Activo este turno: null si no puede. */
function via(G, p, m) {
  const a = p.act, d = top(m); if (!a) return null;
  if (d.t === 'D' && d.n !== 'Pecharunt ex' && !p.t.hab.has('Subjugating Chains') && p.ban.some(x => activa(G, x, 'Subjugating Chains'))) return { c: 0, v: 'cadenas' };
  if (G.est?.n === 'Surfing Beach' && !p.t.estadio && d.t === 'W' && top(a).t === 'W') return { c: 1, v: 'playa' };
  if (activa(G, m, 'Sky Transport') || p.ban.some(x => activa(G, x, 'Sky Transport') && x.hu !== G.turno)) return { c: 1, v: 'cielo' };
  const r = retirada(G, p, a), libre = !p.t.ret && !a.dor && !a.par && a.preso !== G.turno; if (libre && !r) return { c: 0, v: 'retira', r };
  const s = p.mano.find(c => c.n === 'Switch'); if (s && p.sinObj !== G.turno) return { c: 6, v: 'cambio', k: s };
  if (libre && unidades(G, p, a).length >= r) return { c: 6 + r * 14, v: 'retira', r };
  return null;
}
function sube(G, p, m) {
  const w = via(G, p, m); if (!w) return false; const a = p.act;
  if (w.v === 'cadenas') { p.t.hab.add('Subjugating Chains'); alActivo(G, p, m, 'Cadenas de Pecharunt'); m.ven = true; return true; }
  if (w.v === 'playa') { p.t.estadio = true; alActivo(G, p, m, 'Playa Surfera'); return true; }
  if (w.v === 'cielo') { const x = p.ban.concat(m).find(y => activa(G, y, 'Sky Transport')); x.hu = G.turno; alActivo(G, p, m, 'Mega-Dragonite'); return true; }
  if (w.v === 'cambio') { saca(p.mano, w.k); p.des.push(w.k); alActivo(G, p, m, w.k.es); return true; }
  p.t.ret = true; let r = w.r; const es = a.en.slice().sort((x, y) => (x.be ? 1 : 0) - (y.be ? 1 : 0)); while (r > 0 && es.length) { const e = es.shift(), n = a.en.length; saca(a.en, e); p.des.push(e); r -= n ? Math.max(1, e.n === "Team Rocket's Energy" ? 2 : 1) : 1; }
  alActivo(G, p, m, w.r ? `Retira pagando ${w.r}` : 'Retira gratis'); return true;
}

// ---------- Valorar y ejecutar ataques ----------
/** Reparto de contadores en la Banca: [[pokémon, daño]] buscando KO. */
export function reparto(G, q, n, bloquea) {
  const l = q.ban.filter(m => !(bloquea && blindado(G, q, m, true))), r = []; let k = n;
  for (const m of l.slice().sort((a, b) => queda(G, a) / premios(G, q, a) - queda(G, b) / premios(G, q, b))) { const x = queda(G, m); if (x <= k) { r.push([m, x]); k -= x; } }
  if (k > 0) { const m = l.filter(x => !r.some(y => y[0] === x)).sort((a, b) => prefiere(G, q, b) - prefiere(G, q, a))[0]; if (m) r.push([m, k]); else if (r.length) r[0][1] += k; }
  return r;
}
const prefiere = (G, q, m) => premios(G, q, m) * 40 + top(m).poder / 6 + m.en.length * 12 - (queda(G, m) > 260 ? 40 : 0) + (m.d ? 15 : 0);
export function valora(G, p, q, m, a, o) {
  if (a.e?.v) { const v = a.e.v(G, p, q, m, a, o); if (v != null) return v; }
  const x = { G, p, q, m, o }, f = a.f, veces = doble(G, m) ? 2 : 1; let d = neto(G, p, q, m, o, a, base(x, a, false)) * veces, v = 0; const r = queda(G, o), pr = premios(G, q, o, true);
  if (f.mano && !blindado(G, q, o, true)) d += f.mano * p.mano.length; if (f.marca) d += f.marca;
  if (f.media) d *= 0.5;
  if (d >= r) { v = pr * 100 + 25; if (pr >= p.pre.length || !q.ban.length) v += 5000; if (veces > 1 && d / 2 >= r) v += 40; } else v = Math.min(1, d / r) * pr * (pr >= p.pre.length ? 60 : 42);
  const gana = n => { if (n + (d >= r ? pr : 0) >= p.pre.length) v += 5000; };
  if (f.reparte) { let n = 0; for (const [y, k] of reparto(G, q, f.reparte * 10, true)) { if (k >= queda(G, y)) { n += premios(G, q, y); v += premios(G, q, y) * 95; } else v += k / 4; } gana(n); }
  if (f.banca && q.ban.length) { const y = q.ban.filter(z => neto2(G, q, z, f.banca)).sort((b, c) => queda(G, b) - queda(G, c))[0]; if (y) { if (queda(G, y) <= f.banca) { v += 90 * premios(G, q, y); gana(premios(G, q, y)); } else v += 12; } }
  if (f.blancos) { let n = 0; for (const y of blancos(G, p, q, m, a)) { const k = y === q.act ? neto(G, p, q, m, y, a, f.blancos[0]) : f.blancos[0]; if (k >= queda(G, y)) { n += premios(G, q, y, true); v += 100 * premios(G, q, y, true); } else v += k / queda(G, y) * 30 * premios(G, q, y); } if (n >= p.pre.length) v += 5000; }
  if (f.uno) { const l = (f.unoBanca ? q.ban : todos(q)).filter(y => !blindado(G, q, y, true)), y = l.filter(z => queda(G, z) <= f.uno).sort((b, c) => premios(G, q, c) - premios(G, q, b))[0]; v += y ? 100 * premios(G, q, y) : l.length ? f.uno / 4 : 0; }
  if (f.todos && cuentaEn(p.des, c => c.b?.includes("Hide 'n' Sneak")) >= f.todosSi) v += todos(q).reduce((s, y) => s + (queda(G, y) <= f.todos ? 100 * premios(G, q, y) : 15), 0);
  if (f.sinObj) v += G.turno < 8 ? 38 : 18; if (f.estado && !blindado(G, q, o, true) && d < r) v += 8;
  if (f.busca) v += Math.min(3, f.busca) * (G.turno < 7 ? 22 : 10); if (f.llama && cabe(G, p)) v += Math.max(0, 3 - p.ban.length) * 25; if (f.asciende) v += 55; if (f.roba) v += f.roba * 5; if (f.hasta) v += Math.max(0, f.hasta - p.mano.length) * 5; if (f.renueva) v += Math.max(0, f.renueva - p.mano.length) * 9;
  if (f.acelera) v += Math.min(f.acelera, cuentaEn(p.des, c => c.be === 'F')) * 14; if (f.cura) v += Math.min(f.cura, m.d) / 6; if (f.muele) v += q.mz.length <= f.muele ? 400 : 5; if (f.descarta) v += 6;
  if (f.para) v -= d >= r ? 14 : 30; if (f.tira) v -= Math.min(f.tira, m.en.length) * 6; if (f.auto) v -= m.d + f.auto >= ps(G, m) ? 80 : f.auto / 6; if (f.inmune) v += 20 * f.inmune; if (f.menos) v += 5; if (f.recogeTodo) v -= 20;
  if (m.con) v *= 0.5; return v;
}
const neto2 = (G, q, y, d) => !(top(y).tera || hay(G, q, 'Spherical Shield') || (!top(y).rb && hay(G, q, 'Flower Curtain'))) && d;
function blancos(G, p, q, m, a) {
  const [d, n] = a.f.blancos, l = (a.f.soloBanca ? q.ban : todos(q)).filter(y => (!a.f.soloEx || top(y).ex) && (y === q.act || neto2(G, q, y, d)));
  const v = y => { const k = y === q.act ? neto(G, p, q, m, y, a, d) : d; return k >= queda(G, y) ? 1000 * premios(G, q, y) + ps(G, y) : k / queda(G, y) * 100 * premios(G, q, y); }; return l.sort((x, y) => v(y) - v(x)).slice(0, n);
}
const doble = (G, m) => G.est?.n === 'Festival Grounds' && activa(G, m, 'Festival Lead');
/** Mejor ataque disponible ahora. gust: también con los Pokémon de la Banca rival. */
export function plan(G, p, gust = false) {
  const q = otro(G, p); let best = { v: 0 }; if (G.turno === 1 || !q.act || !p.act) return best;
  for (const m of todos(p)) {
    if (m.para === G.turno) continue; const w = m === p.act ? { c: 0 } : via(G, p, m); if (!w) continue; if (m === p.act && (m.dor || m.par)) continue;
    if (activa(G, m, 'Power Saver') && cuentaEn(todos(p), x => /^Team Rocket/.test(top(x).n)) < 4) continue;
    const un = unidades(G, p, m), as = ataques(G, p, m), antes = p.act, subio = m.subio;
    const hueco = m === antes ? -1 : p.ban.indexOf(m); if (hueco >= 0) { p.ban[hueco] = antes; p.act = m; } // lo prueba ya cambiado
    for (const a of as) {
      if (m.noUso === a.n && m.noUsoT >= G.turno) continue; if (falta(coste(G, p, m, a), un).length) continue;
      if (m !== antes) m.subio = G.turno;
      for (const o of gust ? q.ban : [q.act]) { G.simGust = true; const v = valora(G, p, q, m, a, o) - w.c; G.simGust = false; if (v > best.v) best = { v, m, a, o, w }; }
      m.subio = subio;
    }
    if (hueco >= 0) { p.ban[hueco] = m; p.act = antes; }
  } return best;
}
export function ejecuta(G, p, m, a, segunda = false) {
  const q = otro(G, p), o = q.act, f = a.f, x = { G, p, q, m, o };
  if (!segunda) { if (m.con && !cara()) { m.d += 30; di(G, p, `${top(m).es} está Confundido y falla: 30 de daño a sí mismo.`); revisa(G); return; } }
  if (a.e?.f) { const r = a.e.f(G, p, q, m, a, o); if (r !== false) return; }
  let d = neto(G, p, q, m, o, a, base(x, a, true)), txt = `ataca con ${top(m).es}: ${a.es}`;
  if (f.mano) { const n = f.mano * p.mano.length; txt += `, ${blindado(G, q, o, true) ? 0 : n} en contadores a ${top(o).es}`; pega(G, p, q, o, n, 'contadores'); } else if (a.d || d) txt += `, ${d} de daño a ${top(o).es}`;
  di(G, p, `${txt}.`);
  if (d) { o.d += d; o.golpeado = G.turno; alGolpear(G, p, q, m, o); }
  if (f.marca) pega(G, p, q, o, f.marca, 'contadores');
  if (f.reparte) for (const [y, k] of reparto(G, q, f.reparte * 10, true)) { pega(G, p, q, y, k, 'contadores'); di(G, p, `pone ${k / 10} contador${k === 10 ? '' : 'es'} en ${top(y).es}.`); }
  if (f.banca) { const y = q.ban.filter(z => neto2(G, q, z, f.banca)).sort((b, c) => (queda(G, b) <= f.banca ? 0 : 1) - (queda(G, c) <= f.banca ? 0 : 1) || prefiere(G, q, c) - prefiere(G, q, b))[0]; if (y) { y.d += f.banca; y.golpeado = G.turno; di(G, p, `${f.banca} de daño en Banca a ${top(y).es}.`); } }
  if (f.bancaTodos) for (const y of q.ban) if (neto2(G, q, y, f.bancaTodos)) { y.d += f.bancaTodos; y.golpeado = G.turno; }
  if (f.blancos) for (const y of blancos(G, p, q, m, a)) { const k = y === o ? neto(G, p, q, m, y, a, f.blancos[0]) : f.blancos[0]; y.d += k; y.golpeado = G.turno; di(G, p, `${k} de daño a ${top(y).es}.`); }
  if (f.uno) { const l = (f.unoBanca ? q.ban : todos(q)).filter(y => !blindado(G, q, y, true)).sort((b, c) => (queda(G, c) <= f.uno ? 100 * premios(G, q, c) : 0) + prefiere(G, q, c) - (queda(G, b) <= f.uno ? 100 * premios(G, q, b) : 0) - prefiere(G, q, b)); if (l[0]) { l[0].d += f.uno; di(G, p, `${f.uno / 10} contadores a ${top(l[0]).es}.`); } }
  if (f.todos && cuentaEn(p.des, c => c.b?.includes("Hide 'n' Sneak")) >= f.todosSi) for (const y of todos(q)) pega(G, p, q, y, f.todos, 'contadores');
  if (f.auto) m.d += f.auto; if (f.cura) m.d = Math.max(0, m.d - f.cura); if (f.curaTodos) for (const y of todos(p)) y.d = Math.max(0, y.d - f.curaTodos);
  if (f.tira) { let n = Math.min(f.tira, m.en.length); const es = m.en.slice(); while (n-- > 0) { const e = es.shift(); if (e.n === 'Boomerang Energy') continue; saca(m.en, e); (/Shuffle all/.test(a.x) ? p.mz : p.des).push(e); } if (/Shuffle all/.test(a.x)) mezcla(p); }
  if (f.recoge && m.en.length) p.mano.push(m.en.pop());
  if (f.para) m.para = G.turno + 2; if (f.paraEse) { m.noUso = a.n; m.noUsoT = G.turno + 2; } if (f.yoConf) m.con = true;
  const ef = !blindado(G, q, o, true); if (f.preso && ef) o.preso = G.turno + 1; if (f.sinObj) { q.sinObj = G.turno + 1; di(G, p, 'el rival no podrá jugar Objetos en su próximo turno.'); }
  if (f.estado && ef && (!f.estadoMoneda || cara()) && !(G.est?.n === 'Festival Grounds' && o.en.length)) o[f.estado] = true;
  if (f.roba) roba(G, p, f.roba); if (f.hasta) roba(G, p, Math.max(0, f.hasta - p.mano.length)); if (f.renueva) { p.des.push(...p.mano); p.mano = []; roba(G, p, f.renueva); }
  if (f.busca) { const t = f.filtro; coge(G, p, f.busca, t ? c => (t === 'S' ? c.c === 'S' : t === 'I' ? c.c === 'I' : t === 'GD' ? c.c === 'D' || (c.c === 'P' && c.t === 'G') : c.c === 'P') : () => true, a.es); }
  if (f.llama) alBanco(G, p, f.llama, c => (/Lampent/.test(a.x) ? c.n === 'Lampent' : c.s === 0), a.es);
  if (f.asciende) { const c = p.mz.find(y => y.e === top(m).n); if (c) { saca(p.mz, c); evoluciona(G, p, m, c, a.es); mezcla(p); } }
  if (f.acelera) { let n = f.acelera; while (n-- > 0) { const e = p.des.find(c => c.be === 'F'), y = e && p.ban.length && mejorPara(G, p, e, p.ban); if (!y) break; saca(p.des, e); y.en.push(e); di(G, p, `une ${e.es} del descarte a ${top(y).es}.`); } }
  if (f.muele) for (let i = 0; i < f.muele && q.mz.length; i++) q.des.push(q.mz.pop());
  if (f.menos) m.menos = { t: G.turno + 1, n: f.menos }; if (f.inmune && (f.inmune === 1 || cara())) m.inm = G.turno + 1;
  if (f.descarta && q.mano.length) q.des.push(q.mano.splice(azar(q.mano.length), 1)[0]); if (f.estadio && G.est) quitaEstadio(G);
  if (f.pasa && m.en.length && p.ban.length) { const e = m.en.pop(); mejorPara(G, p, e, p.ban, true).en.push(e); }
  if (f.recogeTodo && p.ban.length) { p.mano.push(...m.pila, ...m.en); if (m.tool) p.mano.push(m.tool); p.act = null; }
  if (f.vuelve && p.ban.length && !/may/i.test(a.x)) { const y = eligeSubir(G, p); alActivo(G, p, y, a.es); }
  if (f.saca && q.ban.length && q.act === o && queda(G, o) > 0 && ef) alActivo(G, q, eligeSubir(G, q), a.es);
  if (revisa(G, true)) return;
  if (!segunda && doble(G, m) && p.act === m) ejecuta(G, p, m, a, true);
}
function alGolpear(G, p, q, m, o) { // represalias por dañar al Activo
  const h = tool(G, o);
  for (const e of o.en) if (e.n === 'Spiky Energy') m.d += 20;
  if (h === 'Lucky Helmet') roba(G, q, 2); if (h === 'Punk Helmet' && top(o).t === 'D') m.d += 40; if (h === 'Deluxe Bomb') { m.d += 120; q.des.push(o.tool); o.tool = null; }
  if (h === 'Handheld Fan' && m.en.length && p.ban.length) p.ban[azar(p.ban.length)].en.push(m.en.pop());
  if (activa(G, o, 'Counterattacking Crest')) m.d += 50; if (activa(G, o, 'Exploding Needles') && queda(G, o) <= 0) m.d += 60; if (activa(G, o, 'Incandescent Body')) m.que = true;
}
export function quitaEstadio(G) { if (!G.est) return; G.J[G.est.i].des.push(G.est.d); G.est = null; recorta(G); }

// ---------- Interés de cada carta ----------
const enMesa = (p, n) => cuentaEn(todos(p), m => m.pila[0].n === n);
const SALIDA = { Switch: 66, 'Pecharunt ex': 72, 'Latias ex': 72, 'Air Balloon': 60, "N's Castle": 58 };
export function interes(G, p, c, yaEnMano = false) {
  if (p.atasco && SALIDA[c.n] && !(c.c === 'P' && (enMesa(p, c.n) || !cabe(G, p)))) return SALIDA[c.n]; // hay un atacante listo encerrado en la Banca
  const h = cuentaEn(p.mano, x => x.n === c.n) - (yaEnMano ? 1 : 0);
  if (c.c === 'P') {
    if (c.copiable && p.inf.cuota[c.n] === 0) { const s = todos(p).some(m => /^Slow/.test(top(m).n)); return h || cuentaEn(p.mano, x => x.copiable) - (yaEnMano ? 1 : 0) > 0 ? 6 : s ? 52 + c.poder / 20 : 18; }
    if (p.inf.fantasmas && c.b.includes("Hide 'n' Sneak")) return cuentaEn(p.des, x => x.b?.includes("Hide 'n' Sneak")) < 4 && !yaEnMano ? 48 : 4;
    if (c.b.includes('Excited Dive')) return !h && cabe(G, p) && todos(p).some(m => top(m).mega && top(m).t === 'C') && enMesa(p, c.n) < 2 ? 80 : 14;
    if (c.s === 0) {
      if (c.n === 'Meowth ex') return !p.t.sup && !enMesa(p, c.n) && !h && !p.mano.some(x => x.c === 'S' && !/^(Boss|Black Belt|Gladion|Kieran|Briar|Judge)/.test(x.n)) && cabe(G, p) && G.turno > 1 ? 62 : 5;
      if (c.n === 'Budew') return G.turno <= 4 && !enMesa(p, c.n) && !h && G.turno > 1 ? 44 : 5;
      const n = enMesa(p, c.n) + h, q = p.inf.cuota[c.n] || 0; if (n >= q || p.ban.length + h >= limite(G, p)) return 4;
      const eje = p.inf.eje; if (eje && c.n !== eje && todos(p).length > 1 && limite(G, p) - p.ban.length <= Math.min(2, p.inf.cuota[eje]) - enMesa(p, eje)) return 4;
      if (c.n === 'Fezandipiti ex') return p.koT === G.turno - 1 ? 58 : G.turno > 4 ? 24 : 8;
      return 34 + Math.min(260, c.poder) / 8 - n * 16 + (n ? 0 : 14) + (c.b[0] === 'Skyliner' && todos(p).some(m => !top(m).s && top(m).r > 1) ? 26 : 0) + (todos(p).length < 2 ? 25 : 0) + (c.b[0] === 'Lunar Cycle' || c.b[0] === 'Metallic Signal' ? 12 : 0);
    }
    const listos = cuentaEn(todos(p), m => top(m).n === c.e), dulce = c.s === 2 && p.mano.some(x => x.n === 'Rare Candy') ? cuentaEn(todos(p), m => m.pila.length === 1 && m.pila[0].final.includes(c)) : 0;
    if (listos > h) return 58 + Math.min(260, c.poder) / 7 + (HABILIDADES[c.b[0]] ? 14 : 0) - cuentaEn(todos(p), m => top(m).n === c.n) * 9; if (dulce > h) return 60 + Math.min(260, c.poder) / 9;
    return h ? 4 : cuentaEn(todos(p), m => m.pila[0].final?.includes(c)) ? 30 : 9;
  }
  if (c.c === 'S') { const s = cuentaEn(p.mano, x => x.c === 'S') - (yaEnMano ? 1 : 0); return (s ? 16 : 46) + (h ? -8 : 0) + (/Lillie's D|Ariana|Dawn|Cyrano|Proton/.test(c.n) ? 8 : 0) - (p.t.sup ? 12 : 0); }
  if (c.n === 'Ignition Energy' && !h) return 75;
  if (c.c === 'E') { const n = cuentaEn(p.mano, x => x.c === 'E') - (yaEnMano ? 1 : 0), quiere = c.be ? necesita(G, p).includes(c.be) : true; return (n ? 14 : 42) + (quiere ? 10 : -12) - (h ? 5 : 0) - (p.t.ene && !n ? 8 : 0) + (!n && !p.t.ene && quiere && !(p.v0 > 0) ? 28 : 0); }
  if (c.c === 'D') return G.est?.n === c.n || h ? 5 : (ESTADIOS[c.n]?.v(G, p) || 0) >= 34 ? 50 : 22; if (c.c === 'T') return h ? 5 : 15;
  if (c.n === 'Rare Candy') return p.mano.some(x => x.s === 2) || todos(p).some(m => m.pila.length === 1 && m.pila[0].final.some(d => d.s === 2)) ? (h ? 10 : 40) : 12;
  if (/^(N's PP Up|Wondrous Patch|Glass Trumpet|Energy Switch|Energy Retrieval)$/.test(c.n)) return p.des.some(x => x.be) || G.turno < 4 ? (h > 1 ? 20 : 36) : 14;
  return { 'Ultra Ball': 34, 'Buddy-Buddy Poffin': p.ban.length < 3 ? 48 : 6, 'Poké Pad': 34, 'Night Stretcher': !(p.v0 > 0) && p.des.some(x => x.be) && !p.mano.some(x => x.c === 'E') ? 44 : 22, 'Unfair Stamp': p.koT === G.turno - 1 ? 50 : 18, 'Secret Box': 26, "Team Rocket's Transceiver": 34, 'Fighting Gong': 34, 'Bug Catching Set': 34 }[c.n] ?? 18;
}
/** Tipos de energía que faltan a los atacantes en mesa. */
export function necesita(G, p) {
  const r = []; for (const m of todos(p)) { const a = meta(G, p, m); if (a) r.push(...falta(coste(G, p, m, a), unidades(G, p, m))); } return r;
}
/** Ataque al que aspira ese Pokémon (el suyo o el de su evolución). */
function meta(G, p, m) {
  const d = top(m); let b = null, v = -1, fz = 0, propio = false; const l = [d, ...(d.final || []).filter(x => p.inf.defs.includes(x))];
  for (const x of l) for (const a of x.a) { const s = (FUERZA[a.n] ?? (a.m === '×' ? a.d * 3 : a.d + (a.f.si?.[0] || a.f.por?.[0] * 2 || 0) * 0.7 + (a.f.reparte || 0) * 8 + (a.f.blancos ? a.f.blancos[0] * a.f.blancos[1] : 0))) - a.c.length * 12 + (x === d ? 5 : 0); if ([...a.c].every(t => t === 'C' || p.inf.basicas.includes(t) || p.inf.defs.some(e => e.c === 'E' && !e.be && (ENERGIAS[e.n] || '').match(/\*/)) || (ENERGIAS[`${t}`])) && s > v) { v = s; b = a; propio = x === d; fz = s + a.c.length * 12; } }
  if (b) { m.fz = fz; m.propio = propio; } return b;
}
/** A quién unir una energía concreta. */
export function mejorPara(G, p, e, l = todos(p), siempre = false) { let b = null, v = siempre ? -1e9 : 0; for (const m of l) { const s = ganancia(G, p, m, e); if (s > v) { v = s; b = m; } } return b; }
function ganancia(G, p, m, e) {
  const d = top(m); if (e.n === "Team Rocket's Energy" && !/^Team Rocket/.test(d.n)) return -50; if (e.n === 'Ignition Energy' && !d.s) return -20;
  if (p.atasco && m === p.act && !m.dor && !m.par && m.preso !== G.turno && retirada(G, p, m) > unidades(G, p, m).length) return 70; // pagar la retirada para que salga el atacante
  const a = meta(G, p, m); let s = 0; const un = unidades(G, p, m); if (d.b.includes('Adrena-Brain') && e.be === 'D' && !m.en.some(x => x.be === 'D')) return 46;
  if (a) {
    const c = coste(G, p, m, a), n0 = falta(c, un).length; m.en.push(e); const n1 = falta(c, unidades(G, p, m)).length; m.en.pop();
    if (n1 < n0) s = 22 + Math.min(300, m.fz) / 6 + (m.propio && m.fz >= 100 ? 14 : 0) + (n1 === 0 ? 22 : 0) - n1 * 5 + d.s * 6 + (m === p.act ? 6 : 0) - (m.d > ps(G, m) * 0.6 ? 22 : 0);
    else if (n0 === 0 && (/for each.*Energy attached|extra Energy|discard any amount of Basic Energy/.test(a.x) || a.n === 'Storm Emerald' || a.n === 'Bellowing Thunder')) s = 16 + (m === p.act ? 6 : 0); else s = n0 ? 1 : 2;
  } if (CUOTA[d.n] != null && d.poder < 90 && !d.final.length) s *= 0.4; if (['Meowth ex', 'Latias ex', 'Genesect ex'].includes(d.n)) s *= 0.55; if (p.inf.copia) s = /^Slow/.test(d.n) ? s + 40 : s * 0.3; return s;
}
/** Busca en la baraja y pone en la mano las mejores cartas que cumplan el filtro. */
export function coge(G, p, n, filtro, por, min = 0) {
  const r = []; for (let i = 0; i < n; i++) { let b = null, v = min; const vis = new Set(); for (const c of p.mz) { if (vis.has(c) || !filtro(c, r)) continue; vis.add(c); const s = interes(G, p, c); if (s > v) { v = s; b = c; } } if (!b) break; saca(p.mz, b); p.mano.push(b); r.push(b); }
  if (r.length) di(G, p, `${por}: busca ${r.map(c => c.es).join(', ')}.`); mezcla(p); return r.length;
}
export const hayEn = (G, p, filtro, min) => p.mz.some(c => filtro(c, []) && interes(G, p, c) > min);
export function alBanco(G, p, n, filtro, por) {
  const r = []; while (n-- > 0 && cabe(G, p)) { let b = null, v = 8; const vis = new Set(); for (const c of p.mz) { if (vis.has(c) || c.c !== 'P' || !filtro(c)) continue; vis.add(c); const s = interes(G, p, c); if (s > v) { v = s; b = c; } } if (!b) break; saca(p.mz, b); entra(G, p, b); r.push(b); }
  if (r.length) di(G, p, `${por}: baja ${r.map(c => c.es).join(', ')} de la baraja.`); mezcla(p); return r.length;
}
/** Descarta de la mano las n cartas menos útiles. */
export function suelta(G, p, n) {
  for (let i = 0; i < n && p.mano.length; i++) { let b, v = 1e9; for (const c of p.mano) { const s = interes(G, p, c, true) + (c.be && todos(p).some(m => /Seething Spirit|Charging Up/.test(top(m).b[0])) ? -10 : 0); if (s < v) { v = s; b = c; } } saca(p.mano, b); p.des.push(b); di(G, p, `descarta ${b.es}.`); }
}
export const une = (G, p, m, e, por) => { m.en.push(e); di(G, p, `${por ? `${por}: ` : ''}une ${e.es} a ${top(m).es}.`); };

// ---------- El turno ----------
function mejorEnergia(G, p) {
  if (p.t.ene) return false; const p0 = plan(G, p).v; let b = null, v = 6; const vis = new Set();
  for (const e of p.mano) {
    if (e.c !== 'E' || vis.has(e)) continue; vis.add(e);
    for (const m of todos(p)) { let s = ganancia(G, p, m, e); if (s <= -20) continue; m.en.push(e); const g = plan(G, p).v - p0; m.en.pop(); if (g > 5) s += Math.min(g, 400) * 0.7; else if (e.n === 'Ignition Energy') continue; if (e.n === 'Enriching Energy') s += 18; if (e.n === 'Telepathic Psychic Energy' && top(m).t === 'P' && cabe(G, p)) s += 12; if (s > v) { v = s; b = [m, e]; } }
  }
  if (!b) return false; const [m, e] = b; p.t.ene = true; saca(p.mano, e); une(G, p, m, e);
  if (e.n === 'Enriching Energy') roba(G, p, 4); if (e.n === 'Telepathic Psychic Energy' && top(m).t === 'P' && !p.sabe) alBanco(G, p, 2, c => c.s === 0 && c.t === 'P', e.es); return true;
}
function puedeEvolucionar(G, m, d) {
  if (G.turno <= 2) return false; if (m.pt < G.turno) return true; return G.est?.n === 'Forest of Vitality' && d.t === 'G' && top(m).t === 'G';
}
function bajaYEvoluciona(G, p) {
  for (const c of p.mano) if (c.c === 'P' && c.s > 0) { const l = todos(p).filter(m => top(m).n === c.e && puedeEvolucionar(G, m, c)); if (!l.length) continue; const m = l.sort((a, b) => b.en.length - a.en.length || (b === p.act) - (a === p.act))[0]; if (top(m).b.includes('Recon Directive') && m.hu !== G.turno && HABILIDADES['Recon Directive'].f(G, p, m)) { m.hu = G.turno; } saca(p.mano, c); evoluciona(G, p, m, c); return true; }
  for (const c of p.mano) if (c.c === 'P' && c.b.includes('Excited Dive') && interes(G, p, c, true) > 60) { saca(p.mano, c); entra(G, p, c); di(G, p, `baja ${c.es} a la Banca.`); return true; }
  for (const c of [...new Set(p.mano)]) if (c.c === 'P' && c.s === 0 && cabe(G, p)) {
    if (c.n === 'Chien-Pao' && G.est && G.est.i !== p.i && plan(G, p).v > 60 && limite(G, otro(G, p)) > 5) { saca(p.mano, c); entra(G, p, c); di(G, p, `baja ${c.es} y descarta ${G.est.d.es}.`); quitaEstadio(G); return true; }
    if (interes(G, p, c, true) < 20 || (!p.inf.cuota[c.n] && todos(p).length > 1)) continue;
    { saca(p.mano, c); const m = entra(G, p, c); di(G, p, `baja ${c.es} a la Banca.`); if (activa(G, m, c.b[0])) HABILIDADES[c.b[0]]?.alBajar?.(G, p, m); if (revisa(G)) return true; return true; }
  } return false;
}
function habilidades(G, p) {
  for (const m of todos(p)) { const n = top(m).b[0], h = HABILIDADES[n]; if (!h?.f || !activa(G, m, n) || m.hu === G.turno && !h.libre || (h.una && p.t.hab.has(n)) || (h.activo && m !== p.act)) continue; if (h.f(G, p, m)) { m.hu = G.turno; p.t.hab.add(n); return true; } } return false;
}
function objetos(G, p, tarde) {
  if (p.sinObj === G.turno) return false; const nulo = otro(G, p).ban.concat(otro(G, p).act || []).some(m => activa(G, m, 'ACE Nullifier') && m.tool), vis = new Set();
  for (const c of p.mano.slice().sort((a, b) => (OBJETOS[a.n]?.o ?? 5) - (OBJETOS[b.n]?.o ?? 5))) {
    if (c.c !== 'I' || vis.has(c)) continue; vis.add(c); const o = OBJETOS[c.n]; if (!o || (!!o.tarde && !tarde) || (o.as && nulo)) continue;
    saca(p.mano, c); const lg = G.log?.length; if (G.log) di(G, p, `juega ${c.es}.`); if (o.f(G, p)) { p.des.push(c); return true; } p.mano.push(c); if (G.log) G.log.length = lg;
  } return false;
}
function partidario(G, p) {
  if (p.t.sup) return false; let b = null, v = 12; const vis = new Set(), ctx = { base: plan(G, p).v, gust: null, G, p }; ctx.con = () => (ctx.gust ??= plan(G, p, true).v);
  for (const c of p.mano) { if (c.c !== 'S' || vis.has(c)) continue; vis.add(c); const s = PARTIDARIOS[c.n]; if (!s || (G.turno === 1 && !s.t1)) continue; const x = s.v(G, p, ctx); if (x > v) { v = x; b = c; } }
  if (!b) return false; saca(p.mano, b); di(G, p, `juega ${b.es}.`); p.t.sup = true; if (/Team Rocket/.test(b.n)) p.t.rocket = true; p.des.push(b); PARTIDARIOS[b.n].f(G, p); return true;
}
function estadio(G, p) {
  if (!p.t.jugoEstadio) for (const c of p.mano) if (c.c === 'D' && ESTADIOS[c.n] && G.est?.n !== c.n && ESTADIOS[c.n].v(G, p) > (G.est ? (G.est.i === p.i ? 26 : 8) : 5)) { p.t.jugoEstadio = true; saca(p.mano, c); quitaEstadio(G); G.est = { n: c.n, d: c, i: p.i }; di(G, p, `pone ${c.es}.`); if (revisa(G)) return true; return true; }
  const e = G.est && ESTADIOS[G.est.n]; if (e?.f && !p.t.estadio && e.f(G, p)) { p.t.estadio = true; return true; } return false;
}
function herramientas(G, p) {
  for (const c of p.mano) if (c.c === 'T' && HERRAMIENTAS[c.n]) { let b = null, v = 0; for (const m of todos(p)) if (!m.tool) { const s = HERRAMIENTAS[c.n](G, p, m); if (s > v) { v = s; b = m; } } if (b) { saca(p.mano, c); b.tool = c; di(G, p, `pone ${c.es} a ${top(b).es}.`); return true; } } return false;
}
export function mueveEnergia(G, p) { // Cambio de Energía: solo si hace posible un ataque mejor
  const p0 = plan(G, p).v; let b = null, v = p0 + 25;
  for (const de of todos(p)) for (const e of new Set(de.en.filter(x => x.be))) for (const a of todos(p)) if (a !== de) { saca(de.en, e); a.en.push(e); const s = plan(G, p).v; a.en.pop(); de.en.push(e); if (s > v) { v = s; b = [de, a, e]; } }
  if (!b) return false; saca(b[0].en, b[2]); une(G, p, b[1], b[2]); return true;
}
function turno(G, p) {
  p.t = { hab: new Set(), bono: { todos: 0, ex: 0, F: 0, sinRB: 0 } };
  if (!p.mz.length) { G.fin = true; G.gana = 1 - p.i; G.motivo = 'sin cartas'; return; }
  roba(G, p, 1); let n = 0; const sigo = () => !G.fin && ++n < 90;
  const pasos = [bajaYEvoluciona, habilidades, (g, q) => objetos(g, q, false), estadio, herramientas, partidario, mejorEnergia];
  while (sigo()) { let hizo = false; p.v0 = plan(G, p).v; p.atasco = p.v0 <= 0 && G.turno > 1 && p.ban.some(m => top(m).poder >= 100 && m.para !== G.turno && !via(G, p, m) && top(m).a.some(a => (a.d || a.e) && !falta(coste(G, p, m, a), unidades(G, p, m)).length)); const guarda = p.inf.copia && p.sabe && p.mz[p.mz.length - 1]?.copiable && reyListo(G, p); for (const f of guarda ? [mejorEnergia, herramientas] : pasos) if (f(G, p)) { hizo = true; break; } if (G.fin) return; if (!hizo) { if (!guarda && objetos(G, p, true)) { if (revisa(G)) return; continue; } break; } }
  if (G.fin) return;
  if (p.inf.copia) ESTADIOS['Academy at Night'].antes(G, p);
  const b = plan(G, p); let ataco = false;
  if (b.v > 0) { if (b.m === p.act || sube(G, p, b.m)) { ataco = true; ejecuta(G, p, b.m, b.a); if (G.fin) return; } }
  if (!ataco && G.turno > 1) { di(G, p, 'no puede atacar.'); globalThis.DEP?.(G, p); }
  if (!ataco) { // no deja delante a un Pokémon caro si puede poner otro gratis
    const c = p.act, w = p.ban.filter(m => { const y = via(G, p, m); return y && y.c <= 1; }).sort((x, y) => escudo(G, p, y) - escudo(G, p, x))[0]; if (w && escudo(G, p, w) > escudo(G, p, c) + 15) sube(G, p, w);
  }
  for (const m of todos(p)) { const i = m.en.filter(e => e.n === 'Ignition Energy'); for (const e of i) { saca(m.en, e); p.des.push(e); } }
  if (p.act?.par) p.act.par = false; if (tool(G, p.act || { tool: null }) === 'Powerglass') { const e = p.des.find(c => c.be); if (e) { saca(p.des, e); p.act.en.push(e); } }
  chequeo(G);
}
const escudo = (G, p, m) => (top(m).b.includes('Run Errand') ? 60 : 0) + (top(m).n === 'Budew' ? 35 : 0) - (top(m).ex ? 20 : 0) - m.en.length * 15 - top(m).poder / 12 + queda(G, m) / 20 - (top(m).final?.length ? 40 : 0) - (/^Slow/.test(top(m).n) ? 30 : 0);
function chequeo(G) {
  for (const p of G.J) { const m = p.act; if (!m) continue; if (m.ven) m.d += 10 + (otro(G, p).act && activa(G, otro(G, p).act, 'Toxic Subjugation') ? 50 : 0); if (m.que) { m.d += 20; if (cara()) m.que = false; } if (m.dor && cara()) m.dor = false; }
  if (G.J.some(p => hay(G, p, 'Freezing Shroud'))) for (const p of G.J) for (const m of todos(p)) if (top(m).b.length && top(m).n !== 'Froslass' && activa(G, m, top(m).b[0])) m.d += 10;
  revisa(G);
}

// ---------- La partida ----------
const INICIO = { Goldeen: 45, Applin: 38, Grookey: 5, Slowpoke: 5, Budew: 70, 'Mega Kangaskhan ex': 80, Tatsugiri: 45, Celebi: 60, 'Drilbur': 55, "Team Rocket's Murkrow": 45, Dwebble: 55, Solrock: 50, Duskull: 12, 'Meowth ex': -60, 'Fezandipiti ex': -50, 'Latias ex': -30, Munkidori: 10, 'Genesect ex': -20, Toxel: 50, Smoochum: 45, Joltik: 60, 'Mega Audino ex': 60, Piplup: 40 };
function prepara(G, p, primero) {
  let mu = 0; for (;;) { p.mz = p.inf.defs.slice(); baraja(p.mz); p.mano = p.mz.splice(-7); if (p.mano.some(c => c.c === 'P' && c.s === 0)) break; mu++; if (mu > 200) throw new Error('La lista no tiene Pokémon Básicos.'); }
  p.mu = mu; const l = p.mano.filter(c => c.c === 'P' && c.s === 0), v = c => (INICIO[c.n] ?? 20 - (c.rb ? 25 : 0) - c.r * 3) + (c.n === 'Budew' && primero ? -45 : 0); const a = l.reduce((x, y) => (v(y) > v(x) ? y : x)); saca(p.mano, a); entra(G, p, a); p.act = p.ban.pop();
  p.ini = [a.k, ...p.mano.map(c => c.k)];
}
/** Juega una partida entera. conLog: guarda lo que pasa turno a turno. */
export function juegaPartida(A, B, { primero = azar(2), conLog = false, tope = 80, mesa = false } = {}) {
  const nuevo = (inf, i) => ({ inf, i, mz: [], mano: [], pre: [], des: [], act: null, ban: [], sabe: 0, koT: -9, sinObj: 0, caidos: [], t: { hab: new Set(), bono: { todos: 0, ex: 0, F: 0, sinRB: 0 } } });
  const G = { J: [nuevo(A, 0), nuevo(B, 1)], turno: 0, de: primero, est: null, meg: [false, false], fin: false, log: conLog ? [] : null };
  for (const p of G.J) prepara(G, p, p.i === primero);
  G.J.forEach(p => { p.pre = p.mz.splice(-6); }); G.J.forEach(p => { roba(G, p, Math.max(0, otro(G, p).mu - p.mu)); for (const c of p.mano.slice()) if (c.c === 'P' && c.s === 0 && p.ban.length < 4 && !['Meowth ex', 'Mega Rayquaza ex', 'Fezandipiti ex', 'Chien-Pao', 'Iron Leaves ex'].includes(c.n) && interes(G, p, c, true) > 25) { saca(p.mano, c); entra(G, p, c); } });
  if (G.log) for (const p of G.J) di(G, p, `empieza con ${top(p.act).es}${p.ban.length ? ` y en Banca ${p.ban.map(m => top(m).es).join(', ')}` : ''}${p.mu ? `, tras ${p.mu} mulligan${p.mu > 1 ? 's' : ''}` : ''}.`);
  while (!G.fin && G.turno < tope) { G.turno++; turno(G, G.J[G.de]); G.de = 1 - G.de; }
  if (!G.fin) { G.motivo = 'tiempo'; const [a, b] = G.J.map(p => p.pre.length); G.gana = a === b ? -1 : a < b ? 0 : 1; }
  return { gana: G.gana, motivo: G.motivo, turnos: G.turno, primero, premios: G.J.map(p => 6 - p.pre.length), mu: G.J.map(p => p.mu), ini: G.J.map(p => p.ini), log: G.log, ...(mesa && { mesa: G }) };
}
