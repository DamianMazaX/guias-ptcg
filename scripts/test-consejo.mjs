import assert from 'node:assert/strict';
import fs from 'node:fs';
import { propios, queLlevo, corteSuizo, finales, falta, coleccion, casiMontados, rondasPara } from '../docs/consejo.js';
const j = f => JSON.parse(fs.readFileSync(new URL(`../docs/data/${f}`, import.meta.url)));
const X = { g: { a: [600, 400, 0], b: [400, 600, 0], c: [500, 500, 0] }, c: { a: { b: [300, 100, 0] }, b: { a: [100, 300, 0] } } };
const campo = [{ id: 'b', n: 3 }, { id: 'c', n: 1 }];
let r = queLlevo(campo, X); assert.equal(r[0].id, 'a'); assert.ok(r[0].base > 0.65 && r[0].base < 0.8); assert.ok(r.every(x => !x.ajuste));
assert.equal(queLlevo([{ id: 'a', n: 1 }], X).find(x => x.id === 'a').base, 0.5); assert.deepEqual(queLlevo([], X), []);
// Rendir justo lo esperado no mueve nada; ganar siempre sube, pero poco con pocas partidas.
const uno = n => propios(Array.from({ length: n }, () => ({ mazo: 'c', rival: 'b', juegos: [] })), () => 'V');
const s = n => queLlevo(campo, X, uno(n)).find(x => x.id === 'c').ajuste; assert.ok(s(1) > 0 && s(1) < 0.03); assert.ok(s(40) > s(5) && s(40) < 0.35);
const suelto = queLlevo(campo, X, propios([{ mazo: 'c', juegos: [] }], () => 'D')).find(x => x.id === 'c'); assert.ok(suelto.ajuste < 0); assert.deepEqual(propios([{ mazo: 'c', esp: 'bye' }], () => 'V'), {});
// Suizo de 8 jugadores, 3 rondas, corte a 4: con 9 puntos se entra siempre y con 0 nunca; nunca baja al sumar puntos.
const c = corteSuizo(8, 3, 4); assert.equal(c.P[9], 1); assert.equal(c.P[0], 0); assert.ok(c.P[6] > 0.75);
for (const [n, k] of [[25, 8], [33, 8], [200, 8], [2800, 32]]) { const t = Date.now(), { P } = corteSuizo(n, rondasPara(n), k); assert.ok(P.every((p, i) => p >= 0 && p <= 1 && (!i || p >= P[i - 1]))); console.log(n, 'jugadores, top', k, P.map((p, i) => `${i}:${Math.round(p * 100)}`).slice(-11).join(' '), `${Date.now() - t} ms`); }
const f = finales([4, 0, 0], 2, c.P, 14); assert.equal(f.length, 6); assert.equal(f[0].puntos, 18); assert.equal(f.find(x => x.e === 2).p, 1); assert.equal(f.find(x => x.d === 2).p, 0);
const C = j('cartas.json'), N = j('nucleos.json'), Y = j('cruces.json');
assert.equal(falta({ 'MEE-11': 6, 'CRI-22': 3 }, { 'CRI-22': 1 }, C).faltan, 2); assert.equal(falta({ 'CRI-22': 3 }, { 'CRI-22': 9 }, C).faltan, 0);
const rep = Object.entries(C).find(([, c]) => c.k); assert.equal(coleccion({ [rep[0]]: 1, [rep[1].k]: 2 }, C)[rep[1].k], 3);
const todo = Object.fromEntries(N.dragapult.c.map(([k]) => [k, 4])); assert.equal(casiMontados(todo, N, C)[0].faltan, 0); assert.deepEqual(casiMontados({}, N, C), []);
const M = j('meta.json').ventanas.online14.mazos.filter(m => Y.g[m.id]).map(m => ({ id: m.id, n: m.n })); const q = queLlevo(M, Y);
assert.ok(q.every(x => x.base > 0.2 && x.base < 0.8)); console.log(q.slice(0, 8).map(x => `${x.id} ${(100 * x.base).toFixed(1)}±${(100 * x.margen).toFixed(1)}`).join(', '));
const ev = j('eventos.json'); assert.ok(Array.isArray(ev.eventos) && ev.eventos.every(e => e.url.startsWith('https://onyxtcg.com/es/') && !Number.isNaN(Date.parse(e.ini))));
console.log('Consejo: OK');
