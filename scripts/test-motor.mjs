// El motor no pierde ni duplica cartas, respeta las reglas básicas y termina todas las partidas.
import fs from 'node:fs'; import assert from 'node:assert/strict';
import { preparaMazo, juegaPartida, todos, leeAtaque } from '../docs/motor.js';
const J = f => JSON.parse(fs.readFileSync(new URL(`../docs/data/${f}`, import.meta.url))), C = J('cartas.json'), G = J('juego.json'), T = J('textos.json');
const L = []; for (const f of fs.readdirSync(new URL('../docs/data/m/', import.meta.url))) for (const x of (J(`m/${f}`).listas?.online30 || []).slice(0, 3)) { const l = x.l.split(',').map(y => { const [n, k] = y.split(' '); return { n: +n, k }; }), d = preparaMazo(l, G, C, T); if (d.defs.some(c => c.c === 'P' && c.s === 0)) L.push([f, d]); }
let n = 0, sin = 0; const motivos = {}, faltan = {};
for (let k = 0; k < 3000; k++) {
  const [fa, A] = L[k % L.length], [fb, B] = L[(k * 31 + 17) % L.length]; let r;
  try { r = juegaPartida(A, B, { mesa: true }); } catch (e) { console.error(fa, fb); throw e; }
  r.mesa.J.forEach((p, i) => { const c = [...p.mz, ...p.mano, ...p.pre, ...p.des, ...todos(p).flatMap(m => [...m.pila, ...m.en, ...(m.tool ? [m.tool] : [])]), ...(r.mesa.est?.i === i ? [r.mesa.est.d] : [])]; const q = l => l.map(x => x.k).sort().join(); assert.equal(q(c), q(p.inf.defs), `${fa} ${fb}: cartas descuadradas (${c.length} de ${p.inf.n})`); assert.ok(p.ban.length <= 8); });
  motivos[r.motivo] = (motivos[r.motivo] || 0) + 1; if (r.gana < 0) sin++; n++;
}
for (const [, d] of L) for (const k of d.sin) faltan[C[k].en] = (faltan[C[k].en] || 0) + 1;
console.log(`${L.length} listas, ${n} partidas sin cartas perdidas ni duplicadas.`, motivos, `sin ganador ${sin}`); console.log('Cartas sin efecto programado:', Object.entries(faltan).sort((a, b) => b[1] - a[1]).map(x => x.join(' ')).join(', '));
assert.ok(sin / n < 0.03 && (motivos.tiempo || 0) / n < 0.05);
