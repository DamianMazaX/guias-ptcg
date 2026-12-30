// Mide el reconocimiento de mazos y valida las propuestas con listas reales: node scripts/test-analisis.mjs
import fs from 'node:fs'; import assert from 'node:assert';
import { BASICA, identificar, identificarVistas, analizar, aMapa } from '../docs/analisis.js';
import { leerLista } from '../docs/prob.js';
const j = f => JSON.parse(fs.readFileSync(new URL(`../docs/data/${f}`, import.meta.url), 'utf8'));
const C = j('cartas.json'), N = j('nucleos.json'); let n = 0, ok = 0, vis = 0, nv = 0, cam = 0;
const s = (a, k) => { const r = []; for (let i = 0; i < a.length; i += Math.max(1, Math.floor(a.length / k))) r.push(a[i]); return r; };
for (const id of Object.keys(N)) {
  const D = j(`l/${id}.json`);
  for (const f of s(D.l, 8)) {
    const m = {}; for (let i = 0; i < f[5].length; i += 2) m[D.c[f[5][i]]] = f[5][i + 1];
    n++; if (identificar(m, N, C)[0].id === id) ok++;
    // Partida corta: el rival solo enseña unas 4 líneas de Pokémon y 5 Entrenadores
    const pk = Object.keys(m).filter(k => C[k]?.c === 'P').sort((a, b) => m[b] - m[a]).slice(0, 5), tr = Object.keys(m).filter(k => C[k]?.c === 'T').slice(0, 5);
    nv++; if (identificarVistas([...pk, ...tr].map(k => C[k].en), N, C)[0]?.id === id) vis++;
    const A = analizar(m, D, C), t = Object.values(A.nueva).reduce((a, b) => a + b, 0); cam += A.cambios.length;
    assert.equal(t, 60); assert(Object.values(A.nueva).every(x => x > 0));
    const nom = {}; for (const [k, q] of Object.entries(A.nueva)) if (!BASICA.test(C[k]?.en)) nom[C[k]?.en] = (nom[C[k]?.en] || 0) + q;
    const antes = {}; for (const [k, q] of Object.entries(m)) antes[C[k]?.en] = (antes[C[k]?.en] || 0) + q;
    for (const [k, q] of Object.entries(nom)) assert(q <= 4 || q <= antes[k], `${id}: ${q} ${k}`);
    const as = o => Object.entries(o).reduce((a, [k, q]) => a + (C[k]?.a ? q : 0), 0); assert(as(A.nueva) <= Math.max(1, as(m)), `${id}: AS TÁCTICO`);
  }
}
console.log(`Mazo reconocido por la lista: ${ok}/${n}; por 10 cartas vistas: ${vis}/${nv}; cambios medios: ${(cam / n).toFixed(1)}`);
assert(ok / n > 0.8); assert(vis / nv > 0.5);
const L = leerLista('Pokémon: 4\n4 Dreepy TWM 128\nEnergy: 1\n1 Basic Psychic Energy MEE 13', C); assert.equal(L.total, 5); assert.equal(aMapa(L.lista, C)['TWM-128'], 4);
console.log('Análisis: OK');
