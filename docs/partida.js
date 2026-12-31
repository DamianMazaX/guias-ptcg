// Reparto real de manos: baraja la lista, hace mulligans y mira si la mano arranca. Sin DOM. (Las partidas enteras, en motor.js.)
import { salidasPorDefecto } from './prob.js';

const CONDICION = /solo si (alguno|a tu rival|te quedan más|tienes algún|sea la última)|solo cuando sea la última/i;
/** Papel de cada carta en el primer turno: 'motor' (rehace la mano o busca Partidario) o 'busca' (encuentra Pokémon u otras piezas, o roba algo). */
export function papeles(lista, C, T) {
  const motor = salidasPorDefecto(lista, C, T), r = {};
  for (const { k } of lista) {
    const c = C[k], t = (T[k] || '').replace(/<[^>]+>/g, '');
    if (!c) continue;
    // Los buscadores de Pokémon que llegan a Meowth ex cuentan como búsqueda, no como motor.
    if (motor[k] && !/Busca en tu baraja 1 Pokémon, enséñalo/i.test(t)) { r[k] = 'motor'; continue; }
    if (CONDICION.test(t)) continue;
    if (c.c === 'T' && ['Item', 'Supporter'].includes(c.t)) {
      const mira = /\bbusca en tu baraja|mira las \d+ (primeras|últimas) cartas de tu baraja/i.test(t);
      const soloEnergia = /busca en tu baraja (hasta )?\d cartas? de Energía/i.test(t) && !/Pokémon \{?\w*\}? ?Básico|o 1 carta de Pokémon/i.test(t);
      if (mira && !soloEnergia && !/descártalas/.test(t) || motor[k]) r[k] = 'busca';
    } else if (c.c === 'P' && c.s === 'Basic') {
      const h = /Una vez durante tu (primer )?turno.*/i.exec(t)?.[0].split(' · ')[0];
      if (h && !/Fuera de Combate/i.test(h) && /roba \d|busca en tu baraja|una carta de Partidario|1 carta de Partidario/i.test(h)) r[k] = 'busca';
    }
  }
  return r;
}

/** Prepara una lista para repartir muchas veces. */
function baraja(lista, papel) {
  const k = [], bas = [], pap = [];
  for (const c of lista) for (let i = 0; i < c.n; i++) { k.push(c.k); bas.push(!!c.basico); pap.push(papel[c.k] || ''); }
  return { k, bas, pap, o: k.map((_, i) => i) };
}
const mezcla = (o, desde, hasta) => { for (let i = desde; i < hasta; i++) { const j = i + Math.floor(Math.random() * (o.length - i)); const x = o[i]; o[i] = o[j]; o[j] = x; } };
/** Baraja y repite mientras no haya un Básico entre las 7 primeras. Devuelve los mulligans. */
function abre(B) { let m = 0; for (;; m++) { mezcla(B.o, 0, 7); for (let i = 0; i < 7; i++) if (B.bas[B.o[i]]) return m; if (m > 200) throw new Error('La lista no tiene Pokémon Básicos.'); } }
/** Valora la mano con `n` cartas vistas: 'rota' (nada que robe ni busque), 'justa' (busca, pero no rehace la mano) o 'buena'. */
function valora(B, vistas) { let v = 'rota'; for (const i of vistas) { if (B.pap[i] === 'motor') return 'buena'; if (B.pap[i]) v = 'justa'; } return v; }
/** Mano de 7, 6 premios y robo del turno. */
function termina(B) {
  mezcla(B.o, 7, 14);
  const mano = [...B.o.slice(0, 7), B.o[13]];
  return { v: valora(B, mano), mano: () => mano.map(i => B.k[i]) };
}

/** Reparte `n` manos de una lista. */
export function arranque(lista, papel, n = 10000) {
  const B = baraja(lista, papel), r = { n, conMull: 0, dosMull: 0, rota: 0, justa: 0, buena: 0, ejemplo: null };
  if (B.k.length < 20) throw new Error('Hacen falta al menos 20 cartas para repartir.');
  for (let i = 0; i < n; i++) { const m = abre(B), x = termina(B); if (m) r.conMull++; if (m > 1) r.dosMull++; r[x.v]++; if (x.v === 'rota') r.ejemplo ??= x.mano(); }
  return r;
}
