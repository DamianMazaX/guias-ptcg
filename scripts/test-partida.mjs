// El reparto de partidas contra fórmulas exactas: node scripts/test-partida.mjs
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { mulligan, algunaPremiada } from '../docs/prob.js';
import { papeles, baraja, arranque, juega, pesoDe } from '../docs/partida.js';
const J = f => JSON.parse(readFileSync(new URL(`../docs/data/${f}`, import.meta.url))), C = J('cartas.json'), T = J('textos.json');
const cerca = (a, b, d, t = '') => assert(Math.abs(a - b) < d, `${t} ${a} ${b}`);
const c = (k, n, basico) => ({ k, n, basico }), papel = { m: 'motor', b: 'busca' };
const L = (bas, m, b) => [c('p', bas, true), c('m', m), c('b', b), c('e', 60 - bas - m - b)];
const ninguna = (n, k, N = 60) => { let p = 1; for (let i = 0; i < k; i++) p *= (N - n - i) / (N - i); return p; };
// Rota exacta: sin útiles en 7 cartas con Básico y tampoco en el robo.
const rotaEx = (bas, u) => (ninguna(u, 7) * ninguna(u, 1, 53) - ninguna(u + bas, 7) * ninguna(u, 1, 53)) / (1 - mulligan(bas));
for (const [bas, m, b] of [[8, 6, 6], [12, 8, 10], [16, 2, 3]]) {
  const r = arranque(L(bas, m, b), papel, 200000); cerca(r.conMull / r.n, mulligan(bas), 0.005, 'mulligan'); cerca(r.dosMull / r.n, mulligan(bas) ** 2, 0.005, 'dos'); cerca(r.rota / r.n, rotaEx(bas, m + b), 0.005, 'rota'); assert.equal(r.rota + r.justa + r.buena, r.n);
}
const A = baraja(L(12, 8, 10), papel), M = baraja(L(12, 3, 3), papel), ra = rotaEx(12, 18), peso = pesoDe(25);
cerca(1 / (1 + Math.exp(peso)), 0.25, 1e-9);
let r = juega(A, A, { p: 0.6, refA: ra, refB: ra, peso }, 200000); cerca(r.a / r.n, 0.6, 0.01, 'lista típica'); assert(r.ga / r.ra < 0.45);
r = juega(M, A, { p: 0.6, refA: ra, refB: ra, peso }, 200000); assert(r.a / r.n < 0.57, 'una lista peor gana menos ' + r.a / r.n);
r = juega(M, A, { p: 0.6, refA: ra, refB: ra, peso: 0 }, 200000); cerca(r.a / r.n, 0.6, 0.006, 'sin peso');
// Premios y mano: sin cartas repetidas y con las 60 en juego.
let pre = 0; for (let i = 0; i < 40; i++) for (const x of juega(A, A, { p: 0.5, refA: 0, refB: 0, peso }, 12).muestra) { assert.equal(x.pa.length, 6); assert(x.a.length >= 8 && x.a.some(k => k === 'p')); pre += x.pa.includes('m'); }
cerca(pre / 480, algunaPremiada(8), 0.09, 'premios');
const v = Array.from({ length: 20 }, () => juega(A, A, { p: 0.5, refA: ra, refB: ra, peso }, 1000).a); assert(new Set(v).size > 8, 'las tiradas cambian');
const pp = papeles(['DRI-171', 'MEG-119', 'POR-62', 'MEG-131', 'TEF-144', 'MEG-114', 'SCR-133', 'TWM-165', 'MEG-104', 'ASC-142'].map(k => ({ k })), C, T);
assert.deepEqual(pp, { 'DRI-171': 'motor', 'MEG-119': 'motor', 'POR-62': 'motor', 'MEG-131': 'busca', 'TEF-144': 'busca', 'MEG-104': 'busca' });
console.log('Partidas: OK');
