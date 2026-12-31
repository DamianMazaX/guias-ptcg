// Cuentas de Inicio, «Qué llevo», «¿Puedo empatar?» y «Qué me falta». Sin DOM.
import { tasa } from './azar.js';
import { canon } from './analisis.js';
const suma = r => r[0] + r[1] + r[2];
export const esBasicaE = c => c?.c === 'E' && /^(Basic )?(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal) Energy$/.test(c.en);

/** Mis resultados por mazo y rival: { mazo: { t: [v,d,e], c: { rival: [v,d,e] } } }. `res(p)` devuelve V, D o E. */
export function propios(partidas, res) {
  const o = {};
  for (const p of partidas) { if (p.esp || !p.mazo) continue; const m = (o[p.mazo] ??= { t: [0, 0, 0], c: {} }), i = 'VDE'.indexOf(res(p)); m.t[i]++; if (p.rival) (m.c[p.rival] ??= [0, 0, 0])[i]++; }
  return o;
}
const freno = r => [r[0] + 25, r[1] + 25, r[2]]; // un mazo poco jugado no se cree del todo su porcentaje
const PESO = 25; // lo que dicen los torneos pesa como 25 partidas tuyas
/**
 * Ordena los mazos para un campo [{ id, n }]. X = cruces.json, yo = propios().
 * base: victorias esperadas según los torneos. total: lo mismo corregido con lo que tú rindes de más o de menos con ese mazo.
 */
export function queLlevo(campo, X, yo = {}) {
  const T = campo.reduce((s, c) => s + c.n, 0); if (!T) return [];
  const cruce = (a, b) => (a === b ? null : tasa(X.c[a]?.[b], freno(X.g[a]), freno(X.g[b] || [0, 0, 0])));
  return Object.keys(X.g).map(id => {
    let base = 0, va = 0; const det = [];
    for (const { id: b, n } of campo) { const t = cruce(id, b), p = t ? t.a / (t.a + t.b) : 0.5, w = n / T; base += w * p; if (t) va += w * w * p * (1 - p) / (t.a + t.b + 1); det.push({ id: b, p, w, n: X.c[id]?.[b] ? suma(X.c[id][b]) : 0, espejo: !t }); }
    const m = yo[id]; let n = 0, dif = 0;
    if (m) { // partidas ganadas de más sobre lo que se esperaría del mazo contra esos mismos rivales
      let con = 0; for (const [b, r] of Object.entries(m.c)) { const t = X.g[b] && cruce(id, b), k = suma(r); dif += r[0] + r[2] / 2 - k * (t ? t.a / (t.a + t.b) : b === id ? 0.5 : base); con += k; }
      const s = suma(m.t) - con, r = m.t.map((x, i) => x - Object.values(m.c).reduce((q, y) => q + y[i], 0)); dif += r[0] + r[2] / 2 - s * base; n = suma(m.t);
    }
    const ajuste = n ? dif / (n + PESO) : 0;
    return { id, base, ajuste, total: Math.min(0.95, Math.max(0.05, base + ajuste)), margen: 1.645 * Math.sqrt(va + 0.25 / suma(X.g[id])), yo: m?.t, partidas: suma(X.g[id]), det: det.sort((a, b) => b.w - a.w) };
  }).sort((a, b) => b.total - a.total);
}

/** Rondas suizas habituales según los jugadores; el organizador puede poner otras. */
export const rondasPara = n => (n <= 8 ? 3 : n <= 16 ? 4 : n <= 32 ? 5 : n <= 64 ? 6 : n <= 128 ? 7 : n <= 226 ? 8 : 9);
/**
 * Juega torneos suizos entre iguales y cuenta, para cada total de puntos, cuántas veces se entra en el corte. Desempata por resistencia.
 * En la última ronda, dos jugadores a los que les basta el empate lo pactan.
 */
export function corteSuizo(jug, rondas, corte, { veces, tablas = 0.04, azar = Math.random } = {}) {
  veces ??= Math.max(40, Math.min(1500, Math.round(6e5 / (jug * rondas))));
  const corre = (cuantas, basta) => {
    const dentro = {}, total = {};
    for (let v = 0; v < cuantas; v++) {
      const J = Array.from({ length: jug }, () => ({ p: 0, g: 0, n: 0, r: [], a: 0 }));
      for (let ronda = 1; ronda <= rondas; ronda++) {
        for (const j of J) j.a = azar();
        const cola = [...J].sort((x, y) => y.p - x.p || x.a - y.a);
        while (cola.length) {
          const x = cola.shift(); if (!cola.length) { x.p += 3; break; }
          let i = cola.findIndex(y => !x.r.includes(y)); if (i < 0) i = 0;
          const [y] = cola.splice(i, 1); x.r.push(y); y.r.push(x); x.n++; y.n++;
          const q = ronda === rondas && basta !== null && x.p + 1 >= basta && y.p + 1 >= basta ? 0 : azar();
          if (q < tablas) { x.p++; y.p++; x.g += 0.5; y.g += 0.5; } else { const w = azar() < 0.5 ? x : y; w.p += 3; w.g++; }
        }
      }
      for (const j of J) j.o = j.r.reduce((s, y) => s + Math.max(0.25, y.n ? y.g / y.n : 0), 0) / (j.r.length || 1);
      J.sort((x, y) => y.p - x.p || y.o - x.o).forEach((j, i) => { total[j.p] = (total[j.p] || 0) + 1; if (i < corte) dentro[j.p] = (dentro[j.p] || 0) + 1; });
    }
    return { dentro, total };
  };
  const primera = corre(Math.max(40, veces >> 2), null), seguro = Object.keys(primera.total).map(Number).sort((a, b) => a - b).find(p => (primera.dentro[p] || 0) / primera.total[p] >= 0.9) ?? null;
  const f = corre(veces, seguro), max = rondas * 3;
  // Totales que apenas salen: se toma el vecino, porque con más puntos nunca se entra menos.
  const P = Array.from({ length: max + 1 }, (_, p) => (f.total[p] >= 15 ? (f.dentro[p] || 0) / f.total[p] : null));
  let u = 0; for (let p = 0; p <= max; p++) { if (P[p] === null) P[p] = u; u = P[p] = Math.max(u, P[p]); }
  for (let p = max; p >= 0 && !(f.total[p] >= 15); p--) P[p] = 1;
  return { P, veces };
}
/** Todas las formas de acabar: [{ v, e, d, puntos, p }], de más a menos puntos. meta = puntos fijos en vez de corte. */
export function finales([v, d, e], quedan, P, meta) {
  const l = []; for (let g = quedan; g >= 0; g--) for (let t = quedan - g; t >= 0; t--) { const puntos = 3 * (v + g) + e + t; l.push({ v: g, e: t, d: quedan - g - t, puntos, p: meta ? Number(puntos >= meta) : P[Math.min(puntos, P.length - 1)] ?? 0 }); }
  return l.sort((a, b) => b.puntos - a.puntos || a.d - b.d);
}

/** Colección { carta: copias } pasada a cartas canónicas (las reimpresiones suman). */
export function coleccion(col, C) { const o = {}; for (const [k, n] of Object.entries(col || {})) { const q = canon(k, C); o[q] = (o[q] || 0) + n; } return o; }
/** Qué falta para una lista { carta: copias }. Las Energías Básicas no se cuentan. */
export function falta(mapa, tengo, C) {
  const cartas = Object.entries(mapa).filter(([k]) => !esBasicaE(C[k])).map(([k, n]) => ({ k, n, hay: Math.min(n, tengo[k] || 0) }));
  const n = cartas.reduce((s, x) => s + x.n, 0), hay = cartas.reduce((s, x) => s + x.hay, 0); return { cartas, n, hay, faltan: n - hay };
}
/** Mazos más fáciles de montar con lo que tienes, según su lista media. */
export function casiMontados(tengo, N, C) {
  return Object.entries(N).filter(([, x]) => x.n >= 10).map(([id, x]) => ({ id, ...falta(Object.fromEntries(x.c.filter(c => c[1] >= 0.5).map(([k, u, m]) => [k, Math.max(1, Math.round(m / u))])), tengo, C) })).filter(x => x.hay).sort((a, b) => b.hay / b.n - a.hay / a.n);
}
