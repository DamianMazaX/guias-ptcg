// Resúmenes pequeños para «Qué llevo», «Tendencias» e Inicio, a partir de lo que ya bajó sync.mjs. Uso: node scripts/derivados.mjs
import fs from 'node:fs';
const D = new URL('../docs/data/', import.meta.url), leer = f => JSON.parse(fs.readFileSync(new URL(f, D))), guardar = (f, o) => fs.writeFileSync(new URL(f, D), JSON.stringify(o));
const DIA = 864e5, fuera = new Set(['other', 'otros', 'decklist']);
const meta = leer('meta.json'), C = leer('cartas.json'), suma = r => r[0] + r[1] + r[2], canon = k => C[k]?.k || k;

// ---------- Cruces de los mazos con datos suficientes, todos en un fichero ----------
const generales = Object.fromEntries(meta.ventanas.online30.mazos.filter(m => suma(m.r) >= 100 && !fuera.has(m.id)).map(m => [m.id, m.r])), cruces = {};
for (const id of Object.keys(generales)) cruces[id] = Object.fromEntries(Object.entries(leer(`m/${id}.json`).cruces.online30 || {}).filter(([k]) => generales[k]));
guardar('cruces.json', { g: generales, c: cruces });

// ---------- Tendencias: cuatro semanas de torneos online, contadas hacia atrás desde el último ----------
const ts = leer('torneos.json').filter(t => t.src === 'online').map(t => leer(`t/${t.id}.json`));
const fin = Math.max(...ts.map(t => Date.parse(t.fecha))), semana = t => Math.floor((fin - Date.parse(t.fecha)) / (7 * DIA));
const sem = Array.from({ length: 4 }, () => ({ jug: 0, torneos: 0, n: {}, r: {} })), usos = {}, listas = {};
for (const t of ts) {
  const s = semana(t); if (s > 3) continue; const w = sem[s], mitad = s < 2 ? 0 : 1; w.torneos++;
  for (const j of t.jugadores) {
    w.jug++; w.n[j.m] = (w.n[j.m] || 0) + 1;
    if (!j.l || fuera.has(j.m)) continue;
    const buena = j.p <= t.jug / 4, l = (listas[j.m] ??= [[0, 0], [0, 0]]); l[mitad][0]++; if (buena) l[mitad][1]++;
    for (const k of new Set(j.l.split(',').map(x => canon(x.trim().split(' ')[1])))) { const u = ((usos[j.m] ??= {})[k] ??= [[0, 0], [0, 0]]); u[mitad][0]++; if (buena) u[mitad][1]++; }
  }
  for (const [a, o] of Object.entries(t.cruces || {})) for (const r of Object.values(o)) r.forEach((q, i) => { (w.r[a] ??= [0, 0, 0])[i] += q; });
}
const z = (a, na, b, nb) => { const p = (a + b) / (na + nb), e = Math.sqrt(p * (1 - p) * (1 / na + 1 / nb)); return e ? (a / na - b / nb) / e : 0; };
const mazos = Object.keys(sem[0].n).concat(Object.keys(sem[1].n)).filter((x, i, a) => a.indexOf(x) === i && !fuera.has(x)).map(id => {
  const n = sem.map(w => w.n[id] || 0); return { id, n, r: sem.map(w => w.r[id] || [0, 0, 0]), z: +z(n[0], sem[0].jug, n[1], sem[1].jug).toFixed(2) };
}).filter(m => m.n[0] + m.n[1] >= 20).sort((a, b) => b.n[0] - a.n[0]);
// Uso de cada carta dentro de cada mazo: últimas dos semanas frente a las dos anteriores. Umbral alto (z ≥ 3) porque se miran miles de cartas a la vez.
const cartas = [];
for (const [m, u] of Object.entries(usos)) {
  const [[na, ba], [np, bp]] = listas[m]; if (na < 40 || np < 40) continue;
  for (const [k, [[a, ab], [p, pb]]] of Object.entries(u)) { const d = a / na - p / np, q = z(a, na, p, np); if (Math.abs(d) >= 0.1 && Math.abs(q) >= 3) cartas.push({ m, k, ah: [a, na], an: [p, np], ba: [ab, ba], bp: [pb, bp], z: +q.toFixed(1) }); }
}
cartas.sort((x, y) => Math.abs(y.ah[0] / y.ah[1] - y.an[0] / y.an[1]) - Math.abs(x.ah[0] / x.ah[1] - x.an[0] / x.an[1]));
guardar('tendencias.json', { hasta: new Date(fin).toISOString().slice(0, 10), jug: sem.map(w => w.jug), torneos: sem.map(w => w.torneos), mazos, cartas });
console.log(`Cruces de ${Object.keys(cruces).length} mazos; ${mazos.length} mazos con tendencia; ${cartas.length} cartas que cambian.`);
