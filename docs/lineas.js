// Qué tumba de un golpe cada atacante. Sin DOM.
const esEx = (C, k) => / ex$/.test(C[k]?.en || '');
/** ataca: [carta, daño, condición, contadores?]; blancos: cartas; f: { carta: { ps, t, d } }; hada: Clefairy de Lylia hace débiles a Psíquica a los Dragón. */
export function golpes(ataca, blancos, f, C, hada) {
  return ataca.map(([k, d, con, contadores]) => {
    const g = { k, d, con, ko: [], nada: [] };
    for (const b of blancos) {
      if (!contadores && C[b].en === 'Crustle' && esEx(C, k)) { g.nada.push(b); continue; }
      const debil = !contadores && (f[b].d === f[k].t || (hada && f[b].t === 'Dragon' && f[k].t === 'Psychic'));
      if (d * (debil ? 2 : 1) >= f[b].ps) g.ko.push(b);
    }
    return g;
  });
}
