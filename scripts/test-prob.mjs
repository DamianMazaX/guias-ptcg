// Contrasta las fórmulas exactas con simulación: node scripts/test-prob.mjs
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { mulligan, ver, algunaPremiada, combo, valorar, inicios, disrupcion, salidasPorDefecto, sirve, EFECTOS } from '../docs/prob.js';
assert(Math.abs(mulligan(10) - 0.2586) < 0.001); // C(50,7)/C(60,7)
const lista = [{ k: 'a', n: 4, basico: true }, { k: 'b', n: 6, basico: true }, { k: 'x', n: 3 }, { k: 'y', n: 1 }, { k: 'z', n: 46 }];
for (const [k, n, bas] of [['a', 4, true], ['x', 3, false], ['y', 1, false]]) for (const r of [0, 1, 4]) {
  const e = ver(n, 10, bas, r), s = combo(lista, [[k]], r, 200000);
  console.log(k, r, e.toFixed(4), s.toFixed(4)); assert(Math.abs(e - s) < 0.006);
}
assert(Math.abs(algunaPremiada(1) - 0.1) < 1e-9);
const rol = { clave: ['D'], doble: ['P'], busca: ['T'], ultra: ['U'], motor: ['L'], sigue: ['E'] };
for (const [m, v] of [['', 'mala'], ['L', 'mala'], ['D', 'mala'], ['U', 'mala'], ['P', 'mala'], ['DE', 'justa'], ['DT', 'justa'], ['UU', 'justa'], ['DL', 'justa'], ['DDL', 'buena'], ['PL', 'buena'], ['PU', 'buena'], ['DU', 'justa'], ['UL', 'justa'], ['UUL', 'buena']]) assert.equal(valorar([...m], rol), v, m);
const I = inicios(lista, { clave: ['a'] }, 100000), mu = I.reduce((s, x) => s + x.mull, 0);
assert(Math.abs(mu / (I.length + mu) - mulligan(10)) < 0.005);
// Disrupción: con salidas que no son Básicos, tras Juez ves 5 cartas al azar de las 59 que no están en mesa.
const nada = (n, k) => { let p = 1; for (let i = 0; i < k; i++) p *= (59 - n - i) / (59 - i); return 1 - p; };
const D = disrupcion(lista, { x: { objeto: true }, y: {} }, { veces: 200000 });
assert(Math.abs(D.juez - nada(4, 5)) < 0.01, D.juez + ' ' + nada(4, 5)); assert(Math.abs(D.sello - nada(4, 3)) < 0.01); assert(Math.abs(D.juezPolen - nada(1, 5)) < 0.01); assert(Math.abs(D.roja - nada(4, 4)) < 0.02);
assert.equal(D.torre, D.nada);
assert(!sirve({ objeto: true }, EFECTOS.polen) && !sirve({ incolora: true }, EFECTOS.torre) && sirve({}, EFECTOS.selloPolen));
const leerJ = f => JSON.parse(readFileSync(new URL(f, import.meta.url)));
const CC = leerJ('../docs/data/cartas.json'), G = leerJ('../docs/guias/index.json').find(g => g.slug === 'dragapult-blaziken');
const LG = G.lista.split(',').map(s => { const [n, k] = s.split(' '); return { n: +n, k, basico: CC[k].c === 'P' && CC[k].s === 'Basic' }; });
const S = salidasPorDefecto(LG, CC, leerJ('../docs/data/textos.json'));
assert.deepEqual(Object.keys(S).sort(), ['MEG-119', 'MEG-131', 'PFL-87', 'POR-62', 'POR-76']); assert(S['MEG-131'].incolora && S['MEG-131'].objeto && !S['POR-76'].incolora);
console.log(Object.entries(disrupcion(LG, S, { veces: 200000 })).map(([k, v]) => `${k} ${(100 * v).toFixed(1)}`).join(', '));
console.log('OK');
