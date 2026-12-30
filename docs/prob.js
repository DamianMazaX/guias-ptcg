// Probabilidades exactas (hipergeométrica). Lo usan la web y scripts/ptcg.mjs.
const LF = [0]; for (let i = 1; i <= 60; i++) LF[i] = LF[i - 1] + Math.log(i);
const C = (n, k) => (k < 0 || k > n || n < 0 ? 0 : Math.exp(LF[n] - LF[k] - LF[n - k]));
const ninguna = (N, malas, k) => C(N - malas, k) / C(N, k); // P(no ver ninguna de `malas` en k cartas)

/** Lee una lista en formato PTCG Live ("4 Dreepy TWM 128"). */
export function leerLista(texto, cartas) {
  const porNombre = {};
  for (const [k, c] of Object.entries(cartas)) { porNombre[c.en.toLowerCase()] ??= k; if (c.es) porNombre[c.es.toLowerCase()] ??= k; }
  const mapa = new Map(), dudas = [];
  for (const cruda of texto.split(/\r?\n/)) {
    const l = cruda.trim();
    const m = /^(\d+)\s*x?\s+(.+)$/i.exec(l);
    if (!m) continue;
    const s = /^(.*?)\s+([A-Z0-9-]{2,7})\s+([A-Z]{0,4}\d+[a-z]?)(?:\s+PH)?$/.exec(m[2]);
    const nombre = (s ? s[1] : m[2]).trim();
    let k = s ? `${s[2]}-${s[3].replace(/^0+(?=\d)/, '')}` : null;
    if (!k || !cartas[k]) k = porNombre[nombre.toLowerCase()] || k || nombre;
    const c = cartas[k];
    if (!c || c.x && c.c === 'P') dudas.push(nombre);
    const v = mapa.get(k) || { k, nombre: c?.en || nombre, es: c?.es, c: c?.c, n: 0, basico: c?.c === 'P' && c.s === 'Basic' };
    v.n += Number(m[1]); mapa.set(k, v);
  }
  const lista = [...mapa.values()];
  return { lista, total: lista.reduce((a, c) => a + c.n, 0), basicos: lista.reduce((a, c) => a + (c.basico ? c.n : 0), 0), dudas };
}

/** P(repetir mano inicial por no tener Básicos). */
export const mulligan = basicos => ninguna(60, basicos, 7);

/**
 * P(ver al menos 1 de `n` copias entre la mano inicial y `robos` cartas robadas),
 * sabiendo que la mano inicial tiene algún Básico. No cuenta búsquedas ni robo extra.
 */
export function ver(n, basicos, esBasico, robos = 0) {
  if (!basicos) return 0;
  const sinBas = mulligan(basicos);
  const nada = ninguna(60, n, 7 + robos);
  // manos sin Básicos que tampoco ven la carta: hay que descontarlas
  const nadaYsinBas = (esBasico ? sinBas : ninguna(60, basicos + n, 7)) * ninguna(53, n, robos);
  return 1 - (nada - nadaYsinBas) / (1 - sinBas);
}

/** P(exactamente j de n copias en las 6 premios), sin condicionar por la mano. */
export const premios = (n, j) => C(n, j) * C(60 - n, 6 - j) / C(60, 6);
export const algunaPremiada = n => 1 - premios(n, 0);

/**
 * Simula manos iniciales válidas y devuelve P(tener a la vez ≥1 carta de cada grupo).
 * grupos: [[k1, k2], [k3]] → (k1 o k2) Y k3.
 */
export function combo(lista, grupos, robos = 1, manos = 40000) {
  const mazo = []; for (const c of lista) for (let i = 0; i < c.n; i++) mazo.push(c);
  if (!mazo.some(c => c.basico) || mazo.length < 13 + robos) return 0;
  const g = grupos.map(x => new Set(x));
  let ok = 0;
  for (let h = 0; h < manos; h++) {
    do {
      for (let i = 0; i < 7; i++) { const j = i + Math.floor(Math.random() * (mazo.length - i)); [mazo[i], mazo[j]] = [mazo[j], mazo[i]]; }
    } while (!mazo.slice(0, 7).some(c => c.basico));
    for (let i = 7; i < 7 + robos; i++) { const j = i + Math.floor(Math.random() * (mazo.length - i)); [mazo[i], mazo[j]] = [mazo[j], mazo[i]]; }
    // Asignación sin reutilizar la misma carta para dos grupos
    const libres = mazo.slice(0, 7 + robos);
    const cubre = i => i === g.length || libres.some((c, x) => { if (!c || !g[i].has(c.k)) return false; libres[x] = null; const r = cubre(i + 1); libres[x] = c; return r; });
    if (cubre(0)) ok++;
  }
  return ok / manos;
}

/**
 * Clasifica las 8 primeras cartas (mano y robo del turno 1) según los papeles de rol:
 * clave (Básico que hay que bajar), doble (busca 2 claves), busca (1 carta), ultra (1 clave o el motor), motor (robo) y sigue (robo menor).
 * 'mala' (brick): sin clave en el turno 1, o con ella pero sin nada para seguir.
 * 'buena': dos claves y motor. 'justa': lo demás.
 */
export function valorar(claves, rol) {
  const q = r => claves.reduce((s, k) => s + (rol[r]?.includes(k) ? 1 : 0), 0);
  const c = q('clave'), d = q('doble'), b = q('busca'), u = q('ultra'), m = q('motor');
  if (c + d + b + u === 0) return 'mala';
  const sobran = b + u - (c + d ? 0 : 1);
  if (!m && !q('sigue') && sobran < 1) return 'mala';
  return m ? (c + 2 * d + b + u >= 2 ? 'buena' : 'justa') : u && c + 2 * d + b + u - 1 >= 2 ? 'buena' : 'justa';
}

/** Reparte `veces` inicios. Devuelve cada uno con su mano, robo, mulligans y valoración. */
export function inicios(lista, rol, veces = 50) {
  const a = lista.flatMap(c => Array(c.n).fill(c)), r = [];
  if (!a.some(c => c.basico) || a.length < 8) return r;
  for (let v = 0; v < veces; v++) {
    let mull = 0;
    for (;; mull++) {
      for (let i = 0; i < 8; i++) { const j = i + Math.floor(Math.random() * (a.length - i)); [a[i], a[j]] = [a[j], a[i]]; }
      if (a.slice(0, 7).some(c => c.basico)) break;
    }
    const mano = a.slice(0, 8).map(c => c.k); r.push({ mano, mull, v: valorar(mano, rol) });
  }
  return r;
}
