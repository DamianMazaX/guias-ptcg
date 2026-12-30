// Consultas desde la terminal (las usa Claude para analizar).
//   node scripts/ptcg.mjs meta [online7|online14|online30|presencial]
//   node scripts/ptcg.mjs mazo <id> [ventana]       núcleo, cruces y mejores listas
//   node scripts/ptcg.mjs carta "<nombre>" [--todas] texto de la carta en español
//   node scripts/ptcg.mjs prob <lista.txt> ["Carta A|Carta B + Carta C"]
//   node scripts/ptcg.mjs comparar <lista.txt> <id> [ventana]
import fs from 'node:fs';
import { leerLista, mulligan, ver, algunaPremiada, combo } from '../docs/prob.js';
const D = new URL('../docs/data/', import.meta.url);
const j = f => { try { return JSON.parse(fs.readFileSync(new URL(f, D), 'utf8')); } catch { console.error(`No existe ${f}. ¿Has lanzado sync o escrito bien el id?`); process.exit(1); } };
const pc = x => `${(100 * x).toFixed(1)}%`;
const wr = r => { const n = r[0] + r[1] + r[2]; return n ? `${pc(r[0] / n)} (${n} partidas)` : 'sin datos'; };
const [, , cmd, a, b, c] = process.argv;
const cartas = j('cartas.json');
const nom = k => { const x = cartas[k]; return `${x?.en || k}${x?.es ? ` / ${x.es}` : ''} [${k}]`; };

if (cmd === 'meta') {
  const m = j('meta.json'), v = a || 'online14', w = m.ventanas[v], z = j('mazos.json');
  console.log(`${v}: ${w.torneos} torneos, ${w.jugadores} jugadores/listas. Actualizado ${m.actualizado}`);
  for (const d of w.mazos.slice(0, 30)) console.log(`${pc(d.n / w.jugadores).padStart(6)}  ${d.id.padEnd(30)} n=${d.n} WR ${wr(d.r)} top8=${d.top8} ganados=${d.g}`);
} else if (cmd === 'mazo') {
  const d = j(`m/${a}.json`), v = b || (d.nucleo.online14 ? 'online14' : Object.keys(d.nucleo)[0]), n = d.nucleo[v];
  console.log(`# ${a} · ${v} · ${n.n} listas\n\n## Núcleo (% de listas · copias:nº de listas)`);
  for (const x of n.cartas) console.log(`${pc(x.en / n.n).padStart(6)}  ${nom(x.k)}  ${Object.entries(x.d).map(([q, m]) => `${q}:${m}`).join(' ')}`);
  console.log('\n## Cruces'); for (const [r, q] of Object.entries(d.cruces[v] || {}).sort((x, y) => (y[1][0] + y[1][1]) - (x[1][0] + x[1][1])).slice(0, 25)) console.log(`${r.padEnd(30)} ${wr(q)}`);
  console.log('\n## Mejores listas'); for (const l of d.listas[v]) console.log(`${l.f} ${l.p}º/${l.jug} ${l.nt} ${l.r ? l.r.join('-') : ''}\n   ${l.l}`);
} else if (cmd === 'carta') {
  const T = 'https://api.tcgdex.net/v2'; const ids = new Set();
  for (const l of ['es', 'en']) for (const x of await (await fetch(`${T}/${l}/cards?name=${encodeURIComponent(a)}`)).json()) if (!/^([AB]\d|P-)/.test(x.id)) ids.add(x.id);
  const vistas = new Set();
  for (const id of [...ids].reverse().slice(0, 60)) {
    let r = await fetch(`${T}/es/cards/${id}`); if (!r.ok) r = await fetch(`${T}/en/cards/${id}`); if (!r.ok) continue;
    const x = await r.json(); if (!process.argv.includes('--todas') && !x.legal?.standard) continue;
    const f = JSON.stringify([x.name, x.hp, x.attacks, x.abilities, x.effect]); if (vistas.has(f)) continue; vistas.add(f);
    console.log(`\n${x.name} · ${x.set.name} ${x.localId} (${id}) · marca ${x.regulationMark || '-'} · ${x.hp ? `${x.hp} PS · ${x.types?.join('/')} · ${x.stage}${x.evolveFrom ? ` (de ${x.evolveFrom})` : ''}` : x.trainerType || x.energyType}`);
    for (const h of x.abilities || []) console.log(`  [${h.type}] ${h.name}: ${h.effect}`);
    for (const h of x.attacks || []) console.log(`  (${(h.cost || []).join(', ')}) ${h.name} ${h.damage || ''} ${h.effect || ''}`);
    if (x.effect) console.log(`  ${x.effect}`);
    if (x.hp) console.log(`  Debilidad ${x.weaknesses?.map(w => w.type + w.value).join() || '-'} · Retirada ${x.retreat ?? 0}`);
  }
  if (!vistas.size) console.log('Sin resultados legales en Estándar (prueba --todas).');
} else if (cmd === 'prob' || cmd === 'comparar') {
  const L = leerLista(fs.readFileSync(a, 'utf8'), cartas);
  if (L.total !== 60) console.log(`OJO: la lista suma ${L.total} cartas, no 60.`);
  if (L.dudas.length) console.log(`Sin identificar del todo: ${L.dudas.join(', ')}`);
  if (cmd === 'prob') {
    console.log(`Básicos ${L.basicos} · mulligan ${pc(mulligan(L.basicos))}\n${'mano'.padStart(6)} ${'T1'.padStart(6)} ${'T2'.padStart(6)} ${'premio'.padStart(6)}`);
    for (const x of L.lista) console.log([ver(x.n, L.basicos, x.basico), ver(x.n, L.basicos, x.basico, 1), ver(x.n, L.basicos, x.basico, 2), algunaPremiada(x.n)].map(q => pc(q).padStart(6)).join(' '), ` ${x.n} ${x.nombre}`);
    if (b) {
      const g = b.split('+').map(s => s.split('|').flatMap(n => L.lista.filter(x => [x.nombre, x.es, x.k].some(y => y?.toLowerCase() === n.trim().toLowerCase())).map(x => x.k)));
      if (g.some(x => !x.length)) { console.error('Alguna carta del combo no está en la lista'); process.exit(1); }
      for (const r of [0, 1, 2]) console.log(`${b} con ${r} robos: ${pc(combo(L.lista, g, r))}`);
    }
  } else {
    const d = j(`m/${b}.json`), v = c || (d.nucleo.online14 ? 'online14' : Object.keys(d.nucleo)[0]), n = d.nucleo[v];
    const f = k => cartas[k]?.f || k, mia = {}; for (const x of L.lista) mia[f(x.k)] = (mia[f(x.k)] || 0) + x.n;
    console.log(`Frente a ${n.n} listas de ${b} (${v}):`);
    for (const x of n.cartas) {
      const yo = mia[f(x.k)] || 0; delete mia[f(x.k)];
      const media = Object.entries(x.d).reduce((s, [q, m]) => s + q * m, 0) / n.n;
      if (Math.abs(yo - media) >= 0.75) console.log(`  ${yo > media ? '+' : '-'} ${nom(x.k)}: tú ${yo}, media ${media.toFixed(1)} (${pc(x.en / n.n)} la juegan)`);
    }
    for (const [k, q] of Object.entries(mia)) console.log(`  * ${k.split('|')[0]}: tú ${q}, casi nadie la juega`);
  }
} else console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(0, 6).join('\n'));
