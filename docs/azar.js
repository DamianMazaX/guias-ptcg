// Simulación de rondas y torneos a partir de resultados reales. Sin DOM.
const normal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
const gamma = k => { const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d); for (;;) { const x = normal(), v = (1 + c * x) ** 3; if (v > 0 && Math.log(1 - Math.random()) < x * x / 2 + d - d * v + d * Math.log(v)) return d * v; } };
const beta = (a, b) => { const x = gamma(a); return x / (x + gamma(b)); };
const parte = r => (r && r[0] + r[1] + r[2] ? (r[0] + r[2] / 2) / (r[0] + r[1] + r[2]) : 0.5);
const PREVIA = 30; // la estimación general pesa como 30 partidas
/** Victorias esperadas: resultados directos r = [v, d, e] mezclados con el rendimiento general de cada mazo. */
export function tasa(r, ga, gb) {
  const x = parte(ga), y = parte(gb), p = x * (1 - y) / (x * (1 - y) + y * (1 - x)), [v, d, e] = r || [0, 0, 0];
  return { a: v + e / 2 + PREVIA * p, b: d + e / 2 + PREVIA * (1 - p) };
}
const saca = t => t.fijo ?? beta(t.a, t.b);
/** Media sobre 1000 rondas y franja del 90 % de la tasa verdadera. */
export function serie(t, veces = 4000) {
  const l = Array.from({ length: veces }, () => saca(t)).sort((a, b) => a - b);
  return { media: Math.round(1000 * (t.fijo ?? t.a / (t.a + t.b))), bajo: l[Math.floor(veces * 0.05)], alto: l[Math.floor(veces * 0.95)] };
}
/** Reparto de victorias en un torneo de n rondas contra campo = [{ n: peso, t: tasa }]. */
export function torneo(campo, n, veces = 5000) {
  const total = campo.reduce((s, c) => s + c.n, 0), r = Array(n + 1).fill(0);
  for (let i = 0; i < veces; i++) { let g = 0; const visto = new Map(); for (let k = 0; k < n; k++) { let u = Math.random() * total, c = campo[0]; for (c of campo) if ((u -= c.n) < 0) break; if (!visto.has(c)) visto.set(c, saca(c.t)); if (Math.random() < visto.get(c)) g++; } r[g]++; }
  return r.map(x => x / veces);
}
