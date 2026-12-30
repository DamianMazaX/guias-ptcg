// Fichas rápidas por rival para torneos presenciales. Se abren desde un torneo del diario o desde la guía.
import { esc, datos, pc, suma, nombre, iconos, mio } from './comun.js';
import { rejillaSuelta } from './mimazo.js';
import { resultado } from './diario.js';

export async function fichas(mazo, q) {
  const [z, C, I] = await Promise.all([datos('data/mazos.json'), datos('data/cartas.json'), datos('guias/index.json')]);
  const g = I.find(x => x.mazo === mazo && x.fichas), M = await datos(`data/m/${encodeURIComponent(mazo)}.json`).catch(() => null);
  const F = g ? await datos(`guias/${encodeURIComponent(g.slug)}.fichas.json`) : {}, X = M?.cruces.online30 || {};
  const ids = [...new Set([...Object.keys(F), ...Object.keys(X).filter(k => suma(X[k]) >= 30 && !['other', 'otros', mazo].includes(k))])].sort((a, b) => suma(X[b] || [0, 0, 0]) - suma(X[a] || [0, 0, 0]));
  const t = mio.torneos.find(x => x.id === q.get('t')), r = q.get('r'), dir = k => `#/fichas/${encodeURIComponent(mazo)}?${t ? `t=${encodeURIComponent(t.id)}&` : ''}${k ? `r=${encodeURIComponent(k)}` : ''}`;
  const tuyo = k => { const s = { V: 0, D: 0, E: 0 }; for (const p of mio.partidas) if (p.mazo === mazo && p.rival === k && p.canal === 'presencial' && !p.esp) s[resultado(p)]++; return s.V + s.D + s.E ? `${s.V}-${s.D}-${s.E}` : ''; };
  const cifra = k => (X[k] && suma(X[k]) >= 30 ? pc(X[k][0] / suma(X[k]), 0) : '–');
  if (!r || !ids.includes(r)) return { h: `<h1>Fichas por rival</h1><p class="nota">${esc(nombre(z, mazo))}${t ? ` · ${esc(t.nombre)}` : ''}. Para repasar entre rondas en torneos presenciales. Guarda el móvil antes de sentarte a jugar: durante la partida no se pueden consultar notas.</p>
    ${ids.length ? `<label for="bf">Buscar rival</label><input id="bf" type="search" autocomplete="off">${ids.map(k => `<a class="fila" data-n="${esc(nombre(z, k).toLowerCase())}" href="${dir(k)}">${iconos(z[k])}<div><b>${esc(nombre(z, k))}</b><small>${F[k] ? esc(F[k].plan) : 'Solo datos'}${tuyo(k) ? ` · tú ${tuyo(k)}` : ''}</small></div><div class="num"><strong>${cifra(k)}</strong></div></a>`).join('')}` : '<p>Todavía no hay fichas ni datos suficientes de este mazo.</p>'}
    ${t ? `<p style="margin-top:20px"><a class="bot" href="#/diario/torneo/${encodeURIComponent(t.id)}">Volver al torneo</a></p>` : ''}`,
    al: v => { const b = v.querySelector('#bf'); if (b) b.oninput = () => v.querySelectorAll('.fila').forEach(f => { f.hidden = !f.dataset.n.includes(b.value.trim().toLowerCase()); }); } };
  const f = F[r], x = X[r], lista = (n, c, l) => `<section class="ficha ${c}"><h2>${n}</h2><ul>${l.map(y => `<li>${esc(y)}</li>`).join('')}</ul></section>`;
  const claves = f ? f.cartas : (await datos(`data/m/${encodeURIComponent(r)}.json`).then(m => (m.nucleo.online30 || m.nucleo.presencial).cartas.filter(c => C[c.k]?.c === 'P').slice(0, 4).map(c => c.k)).catch(() => []));
  return { h: `<p><a href="${dir('')}">Todas las fichas</a></p><h1>${esc(nombre(z, r))}</h1>
    <div class="kpi"><div><strong>${cifra(r)}</strong>online, ${x ? suma(x) : 0} partidas</div><div><strong>${tuyo(r) || '–'}</strong>tú en presencial</div>${f ? `<div><strong>${esc(f.sale)}</strong>prefieres salir</div>` : ''}</div>
    ${f ? `<p class="plan">${esc(f.plan)}</p>${lista('Haz', 'si', f.haz)}${lista('Evita', 'no', f.evita)}` : '<p>De este rival solo hay datos: la guía no trae un plan escrito.</p>'}
    ${claves.length ? `<h2>Cartas a vigilar</h2>${rejillaSuelta(claves.map(k => ({ k })), C)}` : ''}
    ${g ? `<p><a class="bot" href="#/guia/${encodeURIComponent(g.slug)}">Guía completa</a></p>` : ''}` };
}
