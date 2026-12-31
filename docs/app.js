import { esc, datos, pc, fecha, suma, imagen, VENT, iconos, nombre, wr, seg, mejoresPeores, rejilla, exportar, botones, copiar, mio } from './comun.js';
import { mimazo } from './mimazo.js';
import { diario } from './diario.js';
import { guias, guia } from './guias.js';
import { fichas } from './fichas.js';
import { duelo } from './duelo.js';
import { inicio } from './inicio.js';
import { llevar, empate, tendencias, faltan } from './herramientas.js';
import { cuenta, hayNube, sesion, estadoNube } from './nube.js';
const $v = document.getElementById('v');
document.addEventListener('error', e => {
  const i = e.target; if (i.tagName !== 'IMG') return;
  if (i.src.includes('_R_ES_')) i.src = i.src.replace('_R_ES_', '_R_EN_'); else i.remove();
}, true);
// Tocar una carta la abre en grande.
const $g = document.createElement('dialog'); $g.className = 'grande'; document.body.append($g);
$g.onclick = () => $g.close();
async function ampliar(k) {
  const c = (await datos('data/cartas.json'))[k], n = c?.es || c?.en || k;
  $g.innerHTML = `<img src="${imagen(k, 'LG')}" alt="${esc(n)}"><p>${esc(n)}${c?.es && c.es !== c.en ? ` <small>${esc(c.en)}</small>` : ''}</p><button>Cerrar</button>`;
  if (!$g.open) $g.showModal();
}
document.addEventListener('click', e => { const c = e.target.closest('[data-carta]'); if (c) ampliar(c.dataset.carta); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('figure[data-carta]')) { e.preventDefault(); ampliar(e.target.dataset.carta); } });
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.copiar) copiar(exportar(b.dataset.copiar, await datos('data/cartas.json')), b);
  if (b.dataset.prob) { sessionStorage.lista = exportar(b.dataset.prob, await datos('data/cartas.json')); location.hash = '#/mimazo'; }
});

function propio(id) {
  const r = [0, 0, 0]; for (const p of mio.partidas) if (p.mazo === id && !p.esp) { const g = p.juegos.filter(j => j.r === 'V').length, d = p.juegos.filter(j => j.r === 'D').length; r[g > d ? 0 : d > g ? 1 : 2]++; }
  return suma(r) ? `<p class="nota">Tú con este mazo: ${r.join('-')}. <a href="#/diario?m=${encodeURIComponent(id)}">Ver en el diario</a></p>` : '';
}

const vistas = {
  async meta(_, q) {
    const [M, z] = await Promise.all([datos('data/meta.json'), datos('data/mazos.json')]);
    const v = VENT[q.get('v')] ? q.get('v') : 'online14', w = M.ventanas[v], pres = v === 'presencial';
    const filas = w.mazos.filter(d => d.id !== 'otros' && d.id !== 'other').slice(0, 40), max = filas[0]?.n || 1;
    return `<h1>Metajuego</h1><p class="nota">${pres
      ? `${w.torneos} torneos presenciales de los últimos 60 días. Cuentan las ${w.jugadores.toLocaleString('es')} listas publicadas (las mejores clasificadas), así que es la cuota entre los que rindieron, no entre todos los inscritos.`
      : `${w.torneos} torneos online de ${M.min}+ jugadores, ${w.jugadores.toLocaleString('es')} participaciones. Las victorias cuentan solo partidas jugadas, sin mirrors.`} Actualizado el ${fecha(M.actualizado)}.</p>
      <p><a href="#/tendencias">Qué sube y qué baja</a> · <a href="#/llevar">¿Qué mazo llevo?</a></p>
      ${seg(v, k => `#/meta?v=${k}`)}
      ${filas.map(d => `<a class="fila" href="#/mazo/${encodeURIComponent(d.id)}?v=${v}">${iconos(z[d.id])}<div><b>${esc(nombre(z, d.id))}</b><div class="barra"><i style="width:${100 * d.n / max}%"></i></div></div><div class="num"><strong>${pc(d.n / w.jugadores)}</strong><small>${pres ? `${d.top8} top 8` : `${suma(d.r) ? pc(d.r[0] / suma(d.r), 0) : '–'} vict.`}</small></div></a>`).join('') || '<p>No hay torneos en este periodo.</p>'}`;
  },
  async mazo(id, q) {
    const [d, z, C, M] = await Promise.all([datos(`data/m/${encodeURIComponent(id)}.json`), datos('data/mazos.json'), datos('data/cartas.json'), datos('data/meta.json')]);
    const hay = Object.keys(VENT).filter(k => d.nucleo[k]), v = hay.includes(q.get('v')) ? q.get('v') : hay[0], n = d.nucleo[v], w = M.ventanas[v];
    const x = w.mazos.find(y => y.id === id);
    const cr = Object.entries(d.cruces[v] || {}).filter(([k]) => k !== 'otros' && k !== 'other').sort((a, b) => suma(b[1]) - suma(a[1])).slice(0, 20);
    const gs = (await datos('guias/index.json')).filter(g => g.mazo === id);
    const copias = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, m]) => `${k}× <small>${pc(m / Object.values(o).reduce((a, b) => a + b, 0), 0)}</small>`).join(' · ');
    return `<h1>${esc(nombre(z, id))}</h1>${seg(v, k => `#/mazo/${encodeURIComponent(id)}?v=${k}`, hay)}
      ${gs.map(g => `<p><a href="#/guia/${esc(g.slug)}">Leer la guía: ${esc(g.titulo)}</a></p>`).join('')}
      <div class="kpi"><div><strong>${pc(x.n / w.jugadores)}</strong>cuota</div>${suma(x.r) ? `<div><strong>${pc(x.r[0] / suma(x.r))}</strong>victorias (${suma(x.r)} partidas)</div>` : ''}<div><strong>${x.top8}</strong>top 8</div><div><strong>${x.g}</strong>torneos ganados</div></div>
      ${propio(id)}<p><a href="#/faltan/${encodeURIComponent(id)}">¿Qué cartas me faltan para montarlo?</a></p>
      ${mejoresPeores(d, z, id, v)}
      ${cr.length ? `<h2>Todos los enfrentamientos</h2><p class="nota">Porcentaje de partidas ganadas; los empates cuentan como no ganadas. En gris, menos de 30 partidas.</p><div class="tabla"><table><tr><th>Rival</th><th class="num">Victorias</th><th class="num">Partidas</th></tr>${cr.map(([k, r]) => `<tr><td><a href="#/mazo/${encodeURIComponent(k)}?v=${v}">${esc(nombre(z, k))}</a></td><td class="num">${wr(r)}</td><td class="num">${suma(r)}</td></tr>`).join('')}</table></div>` : v === 'presencial' ? '<p class="nota">Limitless no publica los emparejamientos de los presenciales; los enfrentamientos salen en las pestañas online.</p>' : ''}
      <h2>Núcleo del mazo</h2><p class="nota">Qué juegan ${n.n} listas y con cuántas copias. Las ediciones distintas de una misma carta se suman.</p>
      <div class="tabla"><table><tr><th>Carta</th><th>Copias más habituales</th><th class="num">La juegan</th></tr>${n.cartas.slice(0, 60).map(c => `<tr class="${c.en / n.n < .15 ? 'poco' : ''}"><td>${esc(C[c.k]?.es || C[c.k]?.en || c.k)}${C[c.k]?.es ? `<br><small>${esc(C[c.k].en)}</small>` : ''}</td><td>${copias(c.d)}</td><td class="num">${pc(c.en / n.n, 0)}</td></tr>`).join('')}</table></div>
      <h2>Mejores listas</h2>${d.listas[v].map(l => `<details><summary>${l.p}.º de ${l.jug} · ${esc(l.n || 'Jugador')} ${l.r ? `(${l.r.join('-')})` : ''}<small>${esc(l.nt)}, ${fecha(l.f)}</small></summary>${rejilla(l.l, C)}${botones(l.l)}</details>`).join('')}`;
  },
  async torneos(_, q) {
    const [T, z] = await Promise.all([datos('data/torneos.json'), datos('data/mazos.json')]);
    const f = q.get('f') || 'todos', L = { todos: 'Todos', presencial: 'Presenciales', online: 'Online', japon: 'Japón' };
    const l = T.filter(t => f === 'todos' || t.src === f);
    return `<h1>Torneos</h1><p class="nota">Formato Estándar, 100 jugadores o más.</p><div class="seg">${Object.entries(L).map(([k, n]) => `<a href="#/torneos?f=${k}" ${k === f ? 'aria-current="true"' : ''}>${n}</a>`).join('')}</div>
      ${l.map(t => `<a class="fila" href="#/torneo/${esc(t.id)}">${iconos(z[t.mazo])}<div><b>${esc(t.nombre)}</b><small>${fecha(t.fecha)} · ganó ${esc(nombre(z, t.mazo))}</small></div><div class="num"><strong>${t.jug.toLocaleString('es')}</strong><small>jug.</small></div></a>`).join('') || '<p>No hay torneos de este tipo.</p>'}`;
  },
  async torneo(id) {
    const [t, z, C] = await Promise.all([datos(`data/t/${encodeURIComponent(id)}.json`), datos('data/mazos.json'), datos('data/cartas.json')]);
    const n = {}; for (const j of t.jugadores) n[j.m] = (n[j.m] || 0) + 1;
    const url = t.src === 'online' ? `https://play.limitlesstcg.com/tournament/${t.id}/standings` : `https://limitlesstcg.com/tournaments/${t.id.slice(1)}`;
    const h = `<h1>${esc(t.nombre)}</h1><p class="nota">${fecha(t.fecha)} · ${t.jug.toLocaleString('es')} jugadores · <a href="${esc(url)}" rel="noopener">Ver en Limitless</a></p>
      <h2>Mazos más presentes</h2><p>${Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([m, k]) => `${esc(nombre(z, m))} ${pc(k / t.jugadores.length, 0)}`).join(', ')}.</p>
      <h2>Clasificación</h2>${t.jugadores.slice(0, 32).map(j => `<details data-m="${esc(j.m)}"><summary>${j.p}.º ${esc(j.n)} ${j.r ? `(${j.r.join('-')})` : ''}<small>${esc(nombre(z, j.m))}</small></summary><div class="mp"></div>${j.l ? rejilla(j.l, C) + botones(j.l) : '<p class="nota">Lista no publicada.</p>'}</details>`).join('')}`;
    // Los cruces de cada mazo se piden al abrirlo, para no bajar 32 ficheros de golpe.
    return { h, al: v => v.querySelectorAll('details[data-m]').forEach(d => d.addEventListener('toggle', async () => {
      const c = d.querySelector('.mp'), m = d.dataset.m; if (!d.open || c.dataset.ok) return;
      c.innerHTML = '<p class="nota">Cargando enfrentamientos…</p>';
      try { c.dataset.ok = 1; const M = await datos(`data/m/${encodeURIComponent(m)}.json`); c.innerHTML = mejoresPeores(M, z, m, 'online30', 'h3') + `<p><a href="#/mazo/${encodeURIComponent(m)}?v=online30">Ficha completa de ${esc(nombre(z, m))}</a></p>`; }
      catch { delete c.dataset.ok; c.innerHTML = '<p class="nota">No se han podido cargar los enfrentamientos. Cierra y vuelve a abrir.</p>'; }
    })) };
  },
};
Object.assign(vistas, { mimazo, diario, guias, guia, fichas, duelo, cuenta, inicio, llevar, empate, tendencias, faltan });
const PRIVADAS = ['diario'];
const $cta = document.getElementById('cta'), pintaCuenta = () => { $cta.hidden = !hayNube; $cta.textContent = sesion()?.nombre || 'Entrar'; $cta.title = estadoNube(); $cta.classList.toggle('ojo', /^(No se|Sin|La sesi)/.test(estadoNube())); const e = document.getElementById('est'); if (e) e.textContent = estadoNube(); };
addEventListener('mesa:nube', pintaCuenta); pintaCuenta();

let turno = 0;
async function ruta() {
  const yo = ++turno, [camino, q] = (location.hash.slice(2) || 'inicio').split('?'), [s, ...r] = camino.split('/');
  pintaCuenta();
  const act = { mazo: 'meta', torneo: 'torneos', guia: 'guias', fichas: 'diario', prob: 'mimazo', duelo: 'mimazo', tendencias: 'meta', llevar: 'inicio', empate: 'inicio', faltan: 'inicio', cuenta: '' }[s] ?? s;
  document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === `#/${act}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  let h;
  try { h = await (hayNube && !sesion() && (PRIVADAS.includes(s) || camino.startsWith('guia/mia')) ? vistas.cuenta : Object.hasOwn(vistas, s) ? vistas[s] : vistas.inicio)(decodeURIComponent(r.join('/')), new URLSearchParams(q)); }
  catch (e) { h = `<h1>No se pudo abrir</h1><p>${esc(e.message)}</p><p><a href="#/meta">Volver al metajuego</a></p>`; }
  if (yo !== turno) return;
  // Una vista devuelve HTML, o { h, al } con lo que hay que conectar una vez pintada.
  $v.innerHTML = h.h ?? h; scrollTo(0, 0); h.al?.($v);
}
addEventListener('hashchange', ruta); addEventListener('mesa:repintar', ruta); ruta();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
