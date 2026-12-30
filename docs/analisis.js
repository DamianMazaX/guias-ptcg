// Reconoce mazos y propone cambios comparando con todas las listas guardadas. Sin DOM: también lo usan los tests.
export const BASICA = /^(Basic )?(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal) Energy$/; // TCGdex marca mal algunas especiales como normales
export const suma = r => r[0] + r[1] + r[2];
export const canon = (k, C) => C[k]?.k || k;
/** [{k,n}] → {carta canónica: copias} */
export function aMapa(lista, C) { const m = {}; for (const x of lista) { const k = canon(x.k, C); m[k] = (m[k] || 0) + x.n; } return m; }

function idf(N) {
  if (idf.de === N) return idf.v;
  const d = {}, t = Object.keys(N).length; for (const x of Object.values(N)) for (const [k, f] of x.c) d[k] = (d[k] || 0) + f;
  idf.de = N; idf.v = k => Math.log(1 + t / (1 + (d[k] || 0))); return idf.v;
}
const peso = (k, C) => ({ P: 3, T: 1, E: 0.3 }[C[k]?.c] || 1);

/** Mazos más parecidos a una lista: [{id, s}] con s entre 0 y 1. */
export function identificar(mapa, N, C) {
  const w = idf(N);
  return Object.entries(N).map(([id, x]) => {
    let a = 0, b = 0; const visto = new Set();
    for (const [k, , media] of x.c) { const q = peso(k, C) * w(k), yo = mapa[k] || 0; a += q * Math.min(yo, media); b += q * Math.max(yo, media); visto.add(k); }
    for (const [k, n] of Object.entries(mapa)) if (!visto.has(k)) b += peso(k, C) * w(k) * n;
    return { id, s: b ? a / b : 0 };
  }).sort((x, y) => y.s - x.s);
}

/** Lo mismo con solo unas pocas cartas vistas (nombres en inglés o español). */
export function identificarVistas(nombres, N, C) {
  const w = idf(N), porN = {};
  for (const [k, c] of Object.entries(C)) for (const n of [c.en, c.es]) if (n) (porN[n.toLowerCase()] ??= new Set()).add(canon(k, C));
  const v = nombres.map(n => porN[n.toLowerCase()]).filter(Boolean);
  const pok = v.filter(s => C[[...s][0]]?.c === 'P'); if (!pok.length) return [];
  return Object.entries(N).map(([id, x]) => {
    const f = Object.fromEntries(x.c.map(([k, q]) => [k, q])); let s = 0;
    for (const g of v) {
      const ks = [...g], q = Math.max(...ks.map(k => f[k] || 0)), p = C[ks[0]].c === 'P' ? 1 : 0.35;
      s += p * Math.max(...ks.map(w)) * (q >= 0.1 ? Math.log(q / 0.05) / 3 : -0.7);
    }
    return { id, s: s + 0.12 * Math.log(x.n) };
  }).sort((a, b) => b.s - a.s);
}

const wr = r => (suma(r) ? r[0] / suma(r) : null);
function contraste(A, B) {
  const a = suma(A), b = suma(B); if (a < 60 || b < 60) return null;
  const p = (A[0] + B[0]) / (a + b); return (wr(A) - wr(B)) / Math.sqrt(p * (1 - p) * (1 / a + 1 / b));
}

/** Compara una lista con D = l/<mazo>.json. */
export function analizar(mapa, D, C) {
  const T = Object.values(mapa).reduce((a, b) => a + b, 0) || 60;
  const L = D.l.map(([t, p, w, l, e, f]) => { const m = {}; for (let i = 0; i < f.length; i += 2) m[D.c[f[i]]] = f[i + 1]; let o = 0; for (const k in mapa) o += Math.min(mapa[k], m[k] || 0); return { t: D.t[t], p, r: [w, l, e], m, o }; });
  const junta = ls => ls.reduce((s, x) => [s[0] + x.r[0], s[1] + x.r[1], s[2] + x.r[2]], [0, 0, 0]);
  const grupo = min => { const g = L.filter(x => x.o >= min * T / 60); return { n: g.length, r: junta(g) }; };
  const cartas = [...new Set([...Object.keys(mapa), ...D.c])].map(k => {
    const yo = mapa[k] || 0, media = L.reduce((s, x) => s + (x.m[k] || 0), 0) / L.length, uso = L.filter(x => x.m[k]).length / L.length;
    return { k, yo, media, uso, dif: media - yo };
  });
  const detalle = (x, corte) => { const A = junta(L.filter(l => (l.m[x.k] || 0) >= corte)), B = junta(L.filter(l => (l.m[x.k] || 0) < corte)); return { ...x, corte, con: A, sin: B, z: contraste(A, B) }; };
  // Señal clara en contra de la mayoría: no se propone el cambio.
  let mete = cartas.filter(x => x.dif >= 0.5 && x.uso >= 0.3).map(x => detalle(x, x.yo + 1)).filter(x => !(x.z < -1.96));
  let saca = cartas.filter(x => x.dif <= -0.5).map(x => detalle(x, x.yo)).filter(x => !(x.z > 1.96));
  const nota = (x, s) => Math.abs(x.dif) + s * Math.max(-2, Math.min(2, x.z || 0)) * 0.3;
  mete.sort((a, b) => nota(b, 1) - nota(a, 1)); saca.sort((a, b) => nota(b, -1) - nota(a, -1));
  // Propuesta: cambios 1 a 1, sin pasar de 60 cartas, de 4 por nombre ni de un AS TÁCTICO.
  const nueva = { ...mapa }, cambios = [];
  const cupo = xs => xs.flatMap(x => Array(Math.max(1, Math.round(Math.abs(x.dif)))).fill(x));
  const as = k => C[k]?.a, cm = cupo(mete), cs = cupo(saca);
  while (cm.length && cs.length && cambios.length < 10) {
    const a = cm.shift(); let i = 0;
    const miAs = Object.keys(nueva).find(k => as(k) && nueva[k] > 0);
    if (as(a.k) && miAs) { i = cs.findIndex(x => x.k === miAs); if (i < 0) continue; }
    // Máximo 4 por nombre: si ya está el tope, solo vale cambiar una versión por otra de la misma carta.
    const n = C[a.k]?.en, basica = BASICA.test(n);
    if (!basica && Object.entries(nueva).reduce((q, [k, c]) => q + (C[k]?.en === n ? c : 0), 0) >= 4) { i = cs.findIndex(x => C[x.k]?.en === n); if (i < 0) continue; }
    const [b] = cs.splice(i, 1);
    nueva[a.k] = (nueva[a.k] || 0) + 1; nueva[b.k]--; if (!nueva[b.k]) delete nueva[b.k];
    cambios.push([b.k, a.k]);
  }
  return {
    listas: L.length, total: junta(L), igual: grupo(60), casi: grupo(56), parecida: grupo(51), mete, saca, cambios, nueva,
    cercanas: [...L].sort((a, b) => b.o - a.o || a.p / a.t[2] - b.p / b.t[2]).slice(0, 8),
  };
}
