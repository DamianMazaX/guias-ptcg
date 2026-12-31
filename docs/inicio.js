// Panel de inicio: saludo, próximos eventos (agenda pública de Onyx), recomendación y resumen de cada persona.
import { esc, datos, pc, suma, nombre, iconos, opciones, mio, guardarMio, hoy, nuevoId } from './comun.js';
import { resultado } from './diario.js';
import { propios, queLlevo } from './consejo.js';
import { campoDe, mueve } from './herramientas.js';
import { hayNube, sesion } from './nube.js';

const dia = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const mayus = s => s.replace(/^./, c => c.toUpperCase()), larga = f => new Date(`${f}T12:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
const dentroDe = f => { const n = Math.round((Date.parse(f) - Date.parse(hoy())) / 864e5); return n <= 0 ? 'hoy' : n === 1 ? 'mañana' : `en ${n} días`; };
/** Eventos por venir: los míos y los de la agenda, sin repetir. */
export function proximos(agenda, torneos, ahora = hoy()) {
  const mios = torneos.filter(t => t.fecha >= ahora && !t.puesto).map(t => ({ t, e: agenda.find(e => e.id === t.onyx), f: t.fecha })), ya = new Set(torneos.map(t => t.onyx).filter(Boolean));
  return [...mios, ...agenda.filter(e => !ya.has(e.id)).map(e => ({ e, f: dia(new Date(e.ini)) })).filter(x => x.f >= ahora)].sort((a, b) => a.f.localeCompare(b.f));
}

export async function inicio() {
  const [z, M, X, T, A, G] = await Promise.all([datos('data/mazos.json'), campoDe('online14'), datos('data/cruces.json'), datos('data/tendencias.json'), datos('data/eventos.json').catch(() => ({ eventos: [] })), datos('guias/index.json')]);
  const S = sesion(), puede = !hayNube || !!S, h = new Date().getHours(), quien = mio.ajustes.apodo || (S ? mayus(S.nombre.split('@')[0]) : '');
  const ps = [...mio.partidas].filter(p => !p.esp).sort((a, b) => (b.fecha + (b.ts || '')).localeCompare(a.fecha + (a.ts || ''))), yo = propios(mio.partidas, resultado), P = proximos(A.eventos, mio.torneos);
  const curso = mio.torneos.find(t => t.curso), mio1 = P.find(x => x.t);
  const res = ps.map(resultado); let racha = res.length ? 1 : 0; while (racha && racha < res.length && res[racha] === res[0]) racha++;
  const frase = curso ? `Tienes la ronda ${esc(curso.curso.ronda)} en juego.` : mio1 ? `${mayus(dentroDe(mio1.f))} juegas ${esc(mio1.t.nombre)}.` : racha >= 3 && res[0] === 'V' ? `Llevas ${racha} victorias seguidas.` : ps.length ? `Tienes ${ps.length} ${ps.length === 1 ? 'partida apuntada' : 'partidas apuntadas'}.` : puede ? 'Apunta tu primera partida y esto se irá llenando.' : 'Entra con tu cuenta para ver aquí tus resultados y tus torneos.';

  // Eventos
  const evento = ({ t, e, f }) => {
    const d = new Date(`${f}T12:00`), hora = e && new Date(e.ini).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }), m = t && mio.mazos.find(x => x.id === t.version);
    const datosE = e ? [e.modo, e.tienda, e.lugar, hora, e.precio !== null ? (e.precio ? `${String(e.precio).replace('.', ',')} €` : 'gratis') : '', e.plazas ? `${e.plazas} plazas${e.libres === 0 ? ', completo' : ''}` : ''].filter(Boolean).join(' · ') : 'Apuntado por ti';
    return `<section class="evento ${t ? 'voy' : ''}"><div class="fecha"><strong>${d.getDate()}</strong>${esc(d.toLocaleDateString('es-ES', { month: 'short' }).replace('.', ''))}</div><div><h3>${t ? `<a href="#/diario/torneo/${esc(t.id)}">${esc(t.nombre)}</a>` : esc(e.nombre)}</h3><p class="nota">${mayus(larga(f))}, ${dentroDe(f)}. ${esc(datosE)}</p>
      ${t ? `<label>Mazo que llevo<select data-mazo="${esc(t.id)}"><option value="">Sin decidir</option>${opciones(Object.fromEntries(mio.mazos.map(x => [x.id, x.nombre])), t.version)}</select></label>
        ${mio.mazos.length ? '' : '<p class="nota">Guarda antes una lista en <a href="#/mimazo">Mi mazo</a> y podrás elegirla aquí.</p>'}
        <p>${m && e ? `<button class="pri" data-lleva="${esc(m.id)}" data-url="${esc(e.url)}">Copiar lista y abrir Onyx</button>` : e ? `<a class="bot" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">Ver en Onyx</a>` : ''}<a class="bot" href="#/empate?t=${esc(t.id)}">¿Puedo empatar?</a></p>
        ${m && e ? '<p class="nota">En Onyx, crea un mazo, toca «Importar» y pega la lista. Luego elígelo en la página del evento.</p>' : ''}`
        : `<p><button data-voy="${esc(e.id)}">Voy: añadir a mi diario</button><a class="bot" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">Ver en Onyx</a></p>`}</div></section>`;
  };

  // Recomendación
  const l = queLlevo(M, X, yo), mios = l.filter(x => x.yo && suma(x.yo) >= 3), top = l[0];
  const reco = (x, por) => `<a class="fila" href="#/llevar">${iconos(z[x.id])}<div><b>${esc(nombre(z, x.id))}</b><small>${por}</small></div><div class="num"><strong>${pc(x.total, 0)}</strong></div></a>`;

  // Tus números
  const desde = dia(new Date(Date.now() - 30 * 864e5)), mes = ps.filter(p => p.fecha >= desde), r = [0, 0, 0]; for (const p of mes) r['VDE'.indexOf(resultado(p))]++;
  const riv = {}; for (const p of ps) if (p.rival) (riv[p.rival] ??= [0, 0, 0])['VDE'.indexOf(resultado(p))]++;
  const tasa = x => (x[0] + x[2] / 2) / suma(x), peor = Object.entries(riv).filter(([, x]) => suma(x) >= 3 && tasa(x) < 0.5).sort((a, b) => tasa(a[1]) - tasa(b[1]))[0];
  const mejor = Object.entries(yo).filter(([, x]) => suma(x.t) >= 3).sort((a, b) => tasa(b[1].t) - tasa(a[1].t))[0], kpi = (n, t) => `<div><strong>${n}</strong>${t}</div>`;
  const m1 = (d, n) => mueve(T, d).slice(0, n).map(m => `<a class="chip ${d > 0 ? 'bien' : 'mal'}" href="#/mazo/${encodeURIComponent(m.id)}?v=online7">${d > 0 ? '▲' : '▼'} ${esc(nombre(z, m.id))} ${pc(m.n[0] / T.jug[0])}</a>`).join('');
  const util = [['llevar', '¿Qué mazo llevo?', 'Según el campo y tus resultados'], ['empate', '¿Puedo empatar?', 'Puntos para entrar en el corte'], ['tendencias', 'Qué sube y qué baja', 'Mazos y cartas de la semana'], ['faltan', '¿Qué cartas me faltan?', 'Para montar cualquier mazo'], ['duelo', 'Enfrentar dos mazos', 'Partidas simuladas y datos reales'], ['diario/live', 'Pegar registro de Live', 'Apunta una partida en segundos']];

  return { h: `<h1>${h >= 6 && h < 14 ? 'Buenos días' : h >= 14 && h < 21 ? 'Buenas tardes' : 'Buenas noches'}${quien ? `, ${esc(quien)}` : ''}</h1><p>${frase}</p>
    ${!puede ? '<p><a class="bot" href="#/cuenta">Entrar en mi cuenta</a></p>' : ''}${curso ? `<p><a class="bot" href="#/diario/torneo/${esc(curso.id)}">Seguir con la ronda ${esc(curso.curso.ronda)}</a></p>` : ''}
    <h2>Próximos torneos</h2>${P.slice(0, 5).map(evento).join('') || '<p>No hay ninguno publicado ahora mismo.</p>'}
    <h2>Qué llevaría yo</h2>${mios[0] ? reco(mios[0], `tu mejor opción: ${mios[0].yo.join('-')} con él`) : ''}${top.id !== mios[0]?.id ? reco(top, 'el mejor según los torneos') : ''}
    <p class="nota">Victorias esperadas contra lo que se juega online. <a href="#/llevar">Ajústalo a tu torneo</a>.</p>
    ${ps.length ? `<h2>Tus últimos 30 días</h2>${mes.length ? `<div class="kpi">${kpi(r.join('-'), 'resultado')}${kpi(pc(tasa(r), 0), `victorias en ${mes.length} ${mes.length === 1 ? 'partida' : 'partidas'}`)}${kpi(racha, `${{ V: racha === 1 ? 'victoria' : 'victorias', D: racha === 1 ? 'derrota' : 'derrotas', E: racha === 1 ? 'empate' : 'empates' }[res[0]]} ${racha === 1 ? 'en la última' : 'seguidas'}`)}</div>` : '<p>Sin partidas este mes.</p>'}
      <ul>${mejor ? `<li>Tu mejor mazo: <b>${esc(nombre(z, mejor[0]))}</b>, ${mejor[1].t.join('-')}.</li>` : ''}${peor ? `<li>Se te resiste <b>${esc(nombre(z, peor[0]))}</b>: ${peor[1].join('-')}.${G.some(g => g.fichas && g.mazo === ps[0].mazo) ? ` <a href="#/fichas/${encodeURIComponent(ps[0].mazo)}?r=${encodeURIComponent(peor[0])}">Repasar cómo jugarle</a>.` : ''}</li>` : ''}</ul><p><a href="#/diario">Ver todo en el diario</a></p>` : ''}
    <h2>El meta esta semana</h2><p>${m1(1, 3)}${m1(-1, 2) || ''}</p><p><a href="#/tendencias">Ver todos los cambios y las cartas en alza</a></p>
    <h2>Herramientas</h2><div class="util">${util.map(([k, n, d]) => `<a href="#/${k}"><b>${n}</b><small>${d}</small></a>`).join('')}</div>
    ${puede ? '<p style="margin-top:24px"><button id="apodo">Cambiar cómo me saludas</button></p>' : ''}<p class="nota">La agenda sale de la parte pública de <a href="https://onyxtcg.com/es/events" target="_blank" rel="noopener noreferrer">OnyxTCG</a>, una web ajena a esta${A.actualizado ? `, leída el ${new Date(A.actualizado).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}` : ''}. Las horas y las plazas pueden cambiar: confírmalas allí.</p>`,
  al: v => {
    const repinta = () => dispatchEvent(new Event('mesa:repintar'));
    v.querySelectorAll('[data-mazo]').forEach(s => { s.onchange = () => { const t = mio.torneos.find(x => x.id === s.dataset.mazo), m = mio.mazos.find(x => x.id === s.value); t.version = s.value; if (m?.arq) t.mazo = m.arq; if (guardarMio()) repinta(); }; });
    v.querySelectorAll('[data-voy]').forEach(b => { b.onclick = () => {
      if (!puede) { location.hash = '#/cuenta'; return; }
      const e = A.eventos.find(x => x.id === b.dataset.voy); mio.torneos.push({ id: nuevoId(), onyx: e.id, nombre: e.nombre, fecha: dia(new Date(e.ini)), tipo: e.tipo, mazo: '', version: '', i: [], puesto: '', jug: '', bo: e.bo || 3, notas: '' });
      if (guardarMio()) repinta();
    }; });
    v.querySelectorAll('[data-lleva]').forEach(b => { b.onclick = async () => { const m = mio.mazos.find(x => x.id === b.dataset.lleva); try { await navigator.clipboard.writeText(m.lista); b.textContent = 'Copiada'; window.open(b.dataset.url, '_blank', 'noopener,noreferrer'); } catch { b.textContent = 'No se pudo copiar'; } }; });
    const a = v.querySelector('#apodo'); if (a) a.onclick = () => { const n = prompt('¿Cómo quieres que te llame?', quien); if (n === null) return; mio.ajustes.apodo = n.trim().slice(0, 30); if (guardarMio()) repinta(); };
  } };
}
