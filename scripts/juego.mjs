// Datos de cartas para el motor de partidas: node scripts/juego.mjs → docs/data/juego.json (incremental).
import fs from 'node:fs';
const F = 'docs/data/juego.json', C = JSON.parse(fs.readFileSync('docs/data/cartas.json')), J = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F)) : {};
const TIPO = { Grass: 'G', Fire: 'R', Water: 'W', Lightning: 'L', Psychic: 'P', Fighting: 'F', Darkness: 'D', Metal: 'M', Colorless: 'C', Dragon: 'N' };
const limpia = t => (t || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(), cola = Object.keys(C).filter(k => !J[k]);
let mal = 0; const total = cola.length;
await Promise.all(Array.from({ length: 12 }, async () => {
  while (cola.length) {
    const k = cola.pop();
    try {
      const r = await fetch(`https://api.tcgdex.net/v2/en/cards/${C[k].i}`); if (!r.ok) throw new Error(r.status);
      const c = await r.json();
      J[k] = c.hp ? { n: c.name, h: c.hp, t: TIPO[c.types?.[0]] || 'C', s: { Basic: 0, Stage1: 1, Stage2: 2 }[c.stage] ?? 0, e: c.evolveFrom || '', w: TIPO[c.weaknesses?.[0]?.type] || '', z: TIPO[c.resistances?.[0]?.type] || '', r: c.retreat || 0,
        a: (c.attacks || []).map(a => ({ n: a.name, c: (a.cost || []).map(x => TIPO[x]).join(''), d: parseInt(a.damage) || 0, m: /[×+x]$/.exec(String(a.damage || ''))?.[0] || '', x: limpia(a.effect) })), b: (c.abilities || []).map(a => a.name) }
        : { n: c.name, y: c.trainerType || 'Energy' };
    } catch { mal++; }
  }
}));
// TCGdex no trae de quién evolucionan algunas cartas nuevas: se toma de otra impresión o de esta tabla.
const DE = { 'Hakamo-o': 'Jangmo-o', 'Kommo-o': 'Hakamo-o', 'Alolan Exeggutor': 'Exeggcute', Espeon: 'Eevee', Jolteon: 'Eevee', Cosmoem: 'Cosmog', Lunala: 'Cosmoem', Lucario: 'Riolu', Seismitoad: 'Palpitoad', Nidorina: 'Nidoran♀', Arboliva: 'Dolliv', Jellicent: 'Frillish', Masquerain: 'Surskit', Hypno: 'Drowzee', Cacturne: 'Cacnea', Liepard: 'Purrloin' };
for (const c of Object.values(J)) if (c.h && c.s && !c.e) c.e = Object.values(J).find(x => x.n === c.n && x.e)?.e || DE[c.n] || '';
// TCGdex marca como Básicos algunos ex que son evoluciones (Talonflame ex, Greninja ex…): la fase se comprueba en Limitless, una vez por carta.
const FA = 'scripts/fases.json', FASE = fs.existsSync(FA) ? JSON.parse(fs.readFileSync(FA)) : {}, NOM = ['Basic', 'Stage1', 'Stage2'];
const dudosas = Object.keys(J).filter(k => J[k].h && !J[k].s && / ex$/.test(J[k].n) && !FASE[k]);
await Promise.all(Array.from({ length: 5 }, async () => {
  while (dudosas.length) {
    const k = dudosas.pop(), [set, num] = k.split('-');
    try {
      const t = (await (await fetch(`https://limitlesstcg.com/cards/${set}/${num}`, { headers: { 'User-Agent': 'Mozilla/5.0' } })).text()).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), m = /Pokémon - (Basic|Stage 1|Stage 2)(?: - Evolves from (.+?) (?:Ability|Technique|[A-Z0]{1,5} [A-Z]))?/.exec(t);
      if (m) FASE[k] = [NOM.indexOf(m[1].replace(' ', '')), m[2] || ''];
    } catch { /* se reintenta en la siguiente pasada */ }
  }
}));
fs.writeFileSync(FA, JSON.stringify(Object.fromEntries(Object.keys(FASE).sort().map(k => [k, FASE[k]]))) + '\n');
let arregladas = 0;
for (const [k, [s, de]] of Object.entries(FASE)) if (J[k] && s) {
  // Para algunas Fases 2, Limitless enlaza el Básico: se busca la Fase 1 intermedia.
  J[k].s = s; J[k].e = s === 2 ? Object.values(J).find(x => x.s === 1 && (x.n === de || x.e === de) && !/ ex$/.test(x.n))?.n || de : de;
  if (C[k] && C[k].s !== NOM[s]) { C[k].s = NOM[s]; arregladas++; }
}
if (arregladas) fs.writeFileSync('docs/data/cartas.json', JSON.stringify(C) + (fs.readFileSync('docs/data/cartas.json', 'utf8').endsWith('\n') ? '\n' : ''));
fs.writeFileSync(F, JSON.stringify(Object.fromEntries(Object.keys(J).sort().map(k => [k, J[k]]))) + '\n');
console.log(`Motor: ${total - mal} cartas nuevas, ${mal} fallos, ${Object.keys(J).length} en total, ${arregladas} fases corregidas`);
