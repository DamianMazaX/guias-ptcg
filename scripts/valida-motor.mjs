// Contrasta el motor de partidas con los cruces reales de Limitless. Uso: node scripts/valida-motor.mjs [mazos] [partidas] [--guarda]
import fs from 'node:fs';
import { preparaMazo, juegaPartida } from '../docs/motor.js';
const J = f => JSON.parse(fs.readFileSync(new URL(`../docs/data/${f}`, import.meta.url))), C = J('cartas.json'), G = J('juego.json'), T = J('textos.json');
const N = Number(process.argv[2]) || 20, K = Number(process.argv[3]) || 200, ids = [];
const mazos = J('mazos.json'), arr = Array.isArray(mazos) ? mazos : Object.entries(mazos).map(([id, m]) => ({ id, ...m }));
const M = {}; for (const f of fs.readdirSync(new URL('../docs/data/m/', import.meta.url))) { const id = f.replace('.json', ''); try { M[id] = J(`m/${f}`); } catch {} }
const cr = id => M[id]?.cruces?.online30 || {}, part = x => (x ? x.v + x.d + (x.e || 0) : 0);
if (process.env.VER) { console.log(JSON.stringify(cr('dragapult')).slice(0, 300)); process.exit(); }
const tot = id => Object.values(norm(cr(id))).reduce((s, x) => s + x.n, 0);
function norm(o) { const r = {}; for (const [k, v] of Array.isArray(o) ? o.map(x => [x.r ?? x.id ?? x[0], x]) : Object.entries(o)) { const a = Array.isArray(v) ? v.filter(x => typeof x === 'number') : [v.v ?? v.g, v.d ?? v.p, v.e ?? 0]; r[k] = { g: a[0], n: a[0] + a[1] }; } return r; }
ids.push(...Object.keys(M).filter(id => id !== 'other' && M[id].listas).sort((a, b) => tot(b) - tot(a)).slice(0, N));
const L = Object.fromEntries(ids.map(id => { const l = M[id].listas, v = l.online14?.length ? l.online14 : l.online30; return [id, v.slice(0, 6).map(x => preparaMazo(x.l.split(',').map(y => { const [n, k] = y.split(' '); return { n: +n, k }; }), G, C, T))]; }));
let e = 0, w = 0, ok = 0, tt = 0, ac = 0, base = 0; const xs = [], fila = {}, t0 = performance.now(); let pj = 0;
for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
  const r = norm(cr(ids[i]))[ids[j]]; if (!r || r.n < 100) continue; let g = 0;
  for (let k = 0; k < K; k++) { const A = L[ids[i]], B = L[ids[j]], x = juegaPartida(A[k % A.length], B[(k * 7 + 3) % B.length], { primero: k % 2 }); g += x.gana === 0 ? 1 : x.gana < 0 ? 0.5 : 0; pj++; }
  const s = g / K, q = r.g / r.n, p = r.n; e += Math.abs(s - q) * p; base += Math.abs(0.5 - q) * p; w += p; xs.push([s, q, p]); if (Math.abs(q - 0.5) > 0.05) { tt += p; if ((s > 0.5) === (q > 0.5)) ok += p; }
  for (const [a, b, c, d] of [[ids[i], s, q, p], [ids[j], 1 - s, 1 - q, p]]) { const f = fila[a] ??= [0, 0, 0]; f[0] += b * d; f[1] += c * d; f[2] += d; }
  if (process.env.DET) console.log(ids[i], ids[j], (s * 100).toFixed(0), (q * 100).toFixed(0), p);
}
const m = k => xs.reduce((s, x) => s + x[k] * x[2], 0) / w, ma = m(0), mb = m(1); let ab = 0, aa = 0, bb = 0; for (const [a, b, p] of xs) { ab += (a - ma) * (b - mb) * p; aa += (a - ma) ** 2 * p; bb += (b - mb) ** 2 * p; }
for (const id of ids) { const f = fila[id]; if (f) console.log(id.padEnd(30), 'motor', (f[0] / f[2] * 100).toFixed(1).padStart(5), ' real', (f[1] / f[2] * 100).toFixed(1).padStart(5), ' dif', ((f[0] - f[1]) / f[2] * 100).toFixed(1)); }
const res = { error: +(e / w * 100).toFixed(1), moneda: +(base / w * 100).toFixed(1), acierta: +(ok / tt * 100).toFixed(0), correlacion: +(ab / Math.sqrt(aa * bb)).toFixed(2), cruces: xs.length, partidas: K };
console.log(res, `${((performance.now() - t0) / pj).toFixed(2)} ms/partida`);
if (process.argv.includes('--guarda')) fs.writeFileSync(new URL('../docs/data/motor.json', import.meta.url), JSON.stringify({ ...res, mazos: Object.fromEntries(ids.filter(i => fila[i]).map(i => [i, +((fila[i][0] - fila[i][1]) / fila[i][2] * 100).toFixed(1)])) }));
