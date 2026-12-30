// Lee el registro de combate que copia Pokémon TCG Live (inglés, español de España y de Latinoamérica).
const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const num = s => (/^\d+$/.test(s) ? Number(s) : 1);
const limpiar = t => t.replace(/\r/g, '').replace(/[’`]/g, "'").replace(/\((?:[a-z]+\d*(?:-\d+)?)_[^)\s]+\) /gi, '');

/** Devuelve null si el texto no parece un registro. yo: índice 0/1 (o null si no se puede saber). */
export function leerLive(texto) {
  const L = limpiar(texto).split('\n').map(l => l.trim()).filter(Boolean);
  const jug = []; let yo = null;
  L.forEach((l, i) => {
    const m = /^(.+?) (?:drew|ha robado|robó) \d+ (?:cards for the opening hand|cartas de la mano inicial)\.?$/.exec(l);
    if (!m || jug.includes(m[1]) || jug.length === 2) return;
    jug.push(m[1]);
    // Solo se ven las cartas de quien exporta el registro.
    if (/^- 7 /.test(L[i + 1] || '') && /^•/.test(L[i + 2] || '')) yo = yo === null ? jug.length - 1 : -1;
  });
  if (jug.length < 2) return null;
  if (yo === -1) yo = null;
  const P = jug.map(rx), J = `(${P.join('|')})`, de = n => jug.indexOf(n);
  const re = {
    turno: new RegExp(`^(?:Turn # ?\\d+ - )?(?:${J}'s Turn|Turno de ${J})$`),
    premio: new RegExp(`^${J} (?:took|ha cogido|cogió|ha tomado|tomó) (a|an|una|\\d+) (?:Prize cards?|cartas? de Premio)`),
    ko: new RegExp(`^(?:${J}'s (.+) was Knocked Out!|¡(?:El|La) (.+) de ${J} (?:ha quedado|quedó) Fuera de Combate!)`),
    mull: new RegExp(`^${J} (?:took|ha declarado|declaró) (a|un|\\d+) mulligans?`),
    pone: new RegExp(`^${J} (?:played (.+) to the (?:Active Spot|Bench)|(?:ha puesto|puso) en juego a (.+) en (?:el Puesto Activo|la Banca))\\.`),
    evol: new RegExp(`^${J} (?:evolved .+ to (.+?)(?: on the Bench| in the Active Spot)?|(?:ha hecho|hizo) que .+ evolucione a (.+))\\.$`),
    ataque: new RegExp(`^(?:${J}'s (.+?) used (.+?) on ${J}'s (.+) for (\\d+) damage|(?:El|La) (.+) de ${J} (?:ha infligido|infligió) (\\d+) puntos de daño usando (.+) contra (?:el|la) (.+) de ${J}\\.)`),
    usa: new RegExp(`^(?:${J}'s (.+?) used (.+)\\.|(?:El|La) (.+) de ${J} (?:ha usado|usó) (.+)\\.)$`),
    juega: new RegExp(`^${J} (?:played|ha jugado|jugó) (.+?)(?: to the Stadium spot)?\\.$`),
    estadio: new RegExp(`^${J} (?:ha puesto|puso) en juego la carta de Estadio (.+)\\.$`),
    banca: new RegExp(`^- ${J} (?:drew .*played (?:them|it) to the Bench|.*(?:Banca))`),
    une: new RegExp(`^${J} (?:attached (.+) to .+|(?:ha unido|unió) (.+) al? .+)$`),
    fin: new RegExp(`(?:^|[.!] ?)${J} (?:wins|ha ganado|ganó)\\.?$`),
  };
  const R = { jugadores: jug, yo, primero: null, ganador: null, motivo: '', turnos: [], mulligans: [0, 0], vistos: [{}, {}], premios: [0, 0], dano: [0, 0] };
  const ver = (p, n) => { n = n.trim(); if (n) R.vistos[p][n] = (R.vistos[p][n] || 0) + 1; };
  let T = null, banca = null, m;
  const anota = (tipo, p, txt) => T?.acciones.push({ tipo, p, txt });
  for (const l of L) {
    if (l.startsWith('•')) { if (banca !== null) l.slice(1).split(', ').forEach(n => ver(banca, n)); banca = null; continue; }
    banca = null;
    if ((m = re.turno.exec(l))) { const p = de(m[1] ?? m[2]); R.primero ??= p; T = { p, acciones: [], premios: R.premios.map(x => Math.max(0, 6 - x)) }; R.turnos.push(T); continue; }
    if ((m = re.fin.exec(l))) {
      R.ganador = de(m[1]);
      R.motivo = /conced|rendid|rindi/i.test(l) ? 'rendición' : /Prize|Premio/i.test(l) ? 'premios' : /Bench|Banca/i.test(l) ? 'sin Pokémon en Banca' : /deck|draw|baraja|robar/i.test(l) ? 'sin cartas en el mazo' : '';
      continue;
    }
    if ((m = re.premio.exec(l))) { const p = de(m[1]), n = num(m[2]); R.premios[p] += n; anota('premio', p, `Coge ${n} premio${n > 1 ? 's' : ''}`); }
    else if ((m = re.ko.exec(l))) { const p = de(m[1] ?? m[4]); ver(p, m[2] ?? m[3]); anota('ko', p, `Pierde ${m[2] ?? m[3]}`); }
    else if ((m = re.mull.exec(l))) { const p = de(m[1]); R.mulligans[p] = Math.max(R.mulligans[p], num(m[2])); }
    else if ((m = re.pone.exec(l))) { const p = de(m[1]), n = m[2] ?? m[3]; ver(p, n); anota('pone', p, `Baja ${n}`); }
    else if ((m = re.evol.exec(l))) { const p = de(m[1]), n = m[2] ?? m[3]; ver(p, n); anota('evol', p, `Evoluciona a ${n}`); }
    else if ((m = re.ataque.exec(l))) {
      const en = m[1] !== undefined, p = de(en ? m[1] : m[8]), quien = en ? m[2] : m[7], d = Number(en ? m[6] : m[9]);
      ver(p, quien); R.dano[p] += d; anota('ataque', p, `${quien} ataca con ${en ? m[3] : m[10]}: ${d} a ${en ? m[5] : m[11]}`);
    } else if ((m = re.usa.exec(l))) { const p = de(m[1] ?? m[5]), n = m[2] ?? m[4]; ver(p, n); anota('usa', p, `${n}: ${m[3] ?? m[6]}`); }
    else if ((m = re.estadio.exec(l)) || (m = re.juega.exec(l))) { const p = de(m[1]); ver(p, m[2]); anota('juega', p, `Juega ${m[2]}`); }
    else if ((m = re.une.exec(l))) { const p = de(m[1]); anota('une', p, `Une ${m[2] ?? m[3]}`); }
    else if ((m = re.banca.exec(l))) banca = de(m[1]);
    if (T) T.premios = R.premios.map(x => Math.max(0, 6 - x));
  }
  return R;
}
