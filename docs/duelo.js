// Enfrentar dos mazos: a mano (en TCG Masters, con las listas ya cargadas) o automático (estadística con los datos de Limitless).
import { esc, datos, pc, suma, nombre, iconos, exportar, opciones, mio } from './comun.js';
import { leerLista, mulligan, disrupcion, salidasPorDefecto, EFECTOS } from './prob.js';
import { aMapa, identificar } from './analisis.js';
import { tasa, serie, torneo } from './azar.js';
import { golpes } from './lineas.js';

/** Líneas para ganar con el mazo a al mazo b. Texto escrito a mano (scripts/planes.mjs); los KO se calculan. */
function lineas(a, b, P, F, C, z) {
  const A = P.planes[a.id], B = P.planes[b.id], nom = k => esc(C[k]?.es || C[k]?.en || k);
  const t = x => esc(x).replace(/\[\[([A-Z0-9]+-\d+)\]\]/g, (_, k) => `<button class="carta" data-carta="${k}">${nom(k)}</button>`);
  const na = esc(nombre(z, a.id) || 'tu mazo'), nb = esc(nombre(z, b.id) || 'ese mazo'), ul = l => (l.length ? `<ul>${l.map(x => `<li>${x}</li>`).join('')}</ul>` : '');
  if (!A && !B) return '<p>Todavía no hay plan escrito para ninguno de estos dos mazos.</p>';
  const lleva = d => { const s = new Set(d.L.lista.map(x => C[x.k]?.en)); return k => s.has(C[k]?.en); }, mia = lleva(a), suya = lleva(b);
  const tuyos = B && (B.vs.frena ? Object.entries(B.vs.frena).filter(([k]) => mia(k)) : []);
  const ko = A && B ? golpes(A.ataca.filter(x => mia(x[0])), B.blancos.filter(suya), P.f, C, mia('JTG-56')) : [], mal = A && B ? golpes(B.ataca.filter(x => suya(x[0])), A.blancos.filter(mia), P.f, C, suya('JTG-56')) : [];
  const cuenta = l => l.map(g => `<b>${nom(g.k)}</b>, ${g.d} de daño${g.con ? ` (${esc(g.con)})` : ''}: ${g.ko.length ? `tumba de un golpe a ${g.ko.map(nom).join(', ')}` : 'no tumba de un golpe a ninguno de los principales'}${g.nada.length ? `. No hace daño a ${g.nada.map(nom).join(', ')}` : ''}.`);
  const caja = (n, c, h) => (h ? `<section class="ficha ${c}"><h3>${n}</h3>${h}</section>` : '');
  return `${F ? `<p class="plan">${esc(F.plan)}</p>` : ''}
    ${A ? '' : `<p class="nota">${na} no tiene plan propio escrito: solo verás cómo frenar a ${nb}.</p>`}${B ? '' : `<p class="nota">${nb} no tiene plan escrito: solo verás el tuyo.</p>`}
    ${caja('1. Cómo empezar', '', A && `<p>Mejor salir <b>${esc((F?.sale || A.sale).toLowerCase())}</b>.</p>${ul(A.ini.map(t))}`)}
    ${caja('2. Cómo montarte', '', ul([...(A?.monta || []), ...(B?.vs.monta || [])].map(t)))}
    ${caja('3. Qué evitar', 'no', ul([...(F?.evita || []), ...(A?.no || [])].map(t)))}
    ${caja('4. La línea para ganar', '', ul([...(F?.haz || []), ...(B?.vs.gana || []), ...(ko.length && ko.every(g => g.nada.length) ? [] : A?.gana || [])].map(t)))}
    ${caja('Cartas de tu lista que más le frenan', '', tuyos?.length ? ul(tuyos.map(([k, x]) => `${t(`[[${k}]]`)}: ${esc(x)}.`)) : '')}
    ${caja('Tus KO', '', ul(cuenta(ko)))}${caja('Sus KO', 'no', ul(cuenta(mal)))}`;
}

export async function duelo() {
  const [C, z, M] = await Promise.all([datos('data/cartas.json'), datos('data/mazos.json'), datos('data/meta.json')]);
  const top = M.ventanas.online14.mazos.filter(m => !['other', 'otros'].includes(m.id)).slice(0, 40), pega = sessionStorage.lista || '';
  const grupo = act => `${pega ? `<option value="pega" ${act === 0 ? 'selected' : ''}>Lista abierta en Mi mazo</option>` : ''}${mio.mazos.length ? `<optgroup label="Tus mazos">${opciones(Object.fromEntries(mio.mazos.map(m => [`m:${m.id}`, m.nombre])))}</optgroup>` : ''}<optgroup label="Mejor lista reciente de torneo">${top.map((m, i) => `<option value="t:${esc(m.id)}" ${(act === 0 && !pega && i === 0) || (act === 1 && i === 1) ? 'selected' : ''}>${esc(nombre(z, m.id))}</option>`).join('')}</optgroup>`;
  const h = `<h1>Enfrentar mazos</h1><div class="seg"><a href="#/mimazo">Análisis</a><a href="#/mimazo/manos">Manos iniciales</a><a href="#/mimazo/prob">Probabilidad</a><a href="#/duelo" aria-current="true">Enfrentar</a></div>
    <div class="versus"><div><span id="i0"></span><label for="d0">Mazo 1</label><select id="d0">${grupo(0)}</select><p class="nota" id="q0"></p></div><b aria-hidden="true">VS</b><div><span id="i1"></span><label for="d1">Mazo 2</label><select id="d1">${grupo(1)}</select><p class="nota" id="q1"></p></div></div>
    <p><button class="pri" id="mano">Jugar a mano</button><button class="pri" id="auto">Simular automático</button></p><div id="sal" aria-live="polite"></div>`;
  return { h, al: v => {
    const $ = s => v.querySelector(s), D = [null, null]; let vez = 0;
    const carga = async i => {
      const x = $(`#d${i}`).value; let texto, id, de = '';
      if (x.startsWith('t:')) { id = x.slice(2); const m = await datos(`data/m/${encodeURIComponent(id)}.json`), k = ['online7', 'online14', 'online30', 'presencial'].find(y => m.listas[y]?.[0]?.l), l = m.listas[k]?.[0]; if (!l) throw new Error('Ese mazo no tiene listas publicadas.'); texto = exportar(l.l, C); de = `${l.n || 'Jugador'}, ${l.p}.º de ${l.jug}`; }
      else { const m = x.startsWith('m:') && mio.mazos.find(y => y.id === x.slice(2)); texto = m ? m.lista : pega; de = m ? m.nombre : 'Lista pegada'; }
      const L = leerLista(texto, C); if (!id) { const c = identificar(aMapa(L.lista, C), await datos('data/nucleos.json'), C)[0]; id = c?.s > 0.35 ? c.id : ''; }
      D[i] = { L, id, de, limpia: exportar(L.lista.map(y => `${y.n} ${y.k}`).join(','), C) };
      $(`#i${i}`).innerHTML = iconos(z[id]); $(`#q${i}`).textContent = `${id ? nombre(z, id) : 'Mazo no reconocido'} · ${de}${L.total !== 60 ? ` · ${L.total} cartas, no 60` : ''}`;
    };
    const pon = async i => { $('#sal').innerHTML = ''; D[i] = null; const n = ++vez; try { await carga(i); } catch (e) { if (n === vez) $(`#q${i}`).textContent = e.message; } };
    [0, 1].forEach(i => { $(`#d${i}`).onchange = () => pon(i); pon(i); });
    const listos = () => { if (D[0] && D[1]) return true; $('#sal').innerHTML = '<p class="mal">Falta cargar uno de los mazos.</p>'; return false; };
    $('#mano').onclick = () => {
      if (!listos()) return;
      const mal = D.find(d => d.L.total !== 60); if (mal) { $('#sal').innerHTML = `<p class="mal">${esc(mal.de)} suma ${mal.L.total} cartas reconocidas. Para jugar hacen falta 60.</p>`; return; }
      // TCG Masters lee los mazos de la dirección (base64, solo latin-1).
      const n = d => (nombre(z, d.id) || d.de).replace(/[^\x20-\xff]/g, ''), datosJ = JSON.stringify({ list1: D[0].limpia, list2: D[1].limpia, list1Name: n(D[0]), list2Name: n(D[1]) }).replace(/’/g, "'").replace(/[^\x00-\xff]/g, '?');
      const url = `https://tcgmasters.net/play#${btoa(datosJ)}`;
      $('#sal').innerHTML = `<p><a class="bot" target="_blank" rel="noopener noreferrer" href="${esc(url)}">Abrir a pantalla completa</a><button id="cierra">Cerrar mesa</button></p><iframe class="mesa" title="Mesa de TCG Masters" src="${esc(url)}" sandbox="allow-scripts allow-same-origin allow-popups allow-modals allow-downloads" allow="fullscreen; clipboard-write" referrerpolicy="no-referrer"></iframe>
        <p class="nota">Juegas con los dos mazos. La mesa es de <a href="https://tcgmasters.net" target="_blank" rel="noopener noreferrer">TCG Masters</a>, un proyecto ajeno a esta web: está en inglés y, si no tiene programada alguna carta, te dirá cuál. En el móvil va mejor a pantalla completa.</p>`;
      $('#cierra').onclick = () => { $('#sal').innerHTML = ''; }; $('#sal').scrollIntoView({ block: 'start' });
    };
    $('#auto').onclick = async () => {
      if (!listos()) return;
      const [a, b] = D, T = await datos('data/textos.json'), cr = a.id ? (await datos(`data/m/${encodeURIComponent(a.id)}.json`)).cruces.online30 || {} : {};
      const gl = id => M.ventanas.online30.mazos.find(m => m.id === id)?.r;
      const espejo = a.id && a.id === b.id, r = !espejo && cr[b.id], t = espejo ? { a: 1, b: 1, fijo: 0.5 } : tasa(r, gl(a.id), gl(b.id)), s = serie(t);
      const S = D.map(d => ({ m: mulligan(d.L.basicos), d: disrupcion(d.L.lista, salidasPorDefecto(d.L.lista, C, T), { veces: 8000, efectos: { nada: EFECTOS.nada, juez: EFECTOS.juez } }) }));
      const nn = r ? suma(r) : 0, fila = (n, f) => `<tr><td>${n}</td>${S.map(x => `<td class="num">${f(x)}</td>`).join('')}</tr>`;
      const campo = M.ventanas.online14.mazos.filter(m => !['other', 'otros'].includes(m.id)).slice(0, 40).map(m => ({ n: m.n, t: m.id === a.id ? { fijo: 0.5 } : tasa(cr[m.id], gl(a.id), gl(m.id)) }));
      $('#sal').innerHTML = `<h2>1.000 rondas simuladas</h2><div class="marcador"><div><strong>${s.media}</strong>${esc(nombre(z, a.id) || 'Mazo 1')}</div><div><strong>${1000 - s.media}</strong>${esc(nombre(z, b.id) || 'Mazo 2')}</div></div><div class="barra"><i style="width:${s.media / 10}%"></i></div>
        <p>${espejo ? 'Es el mismo mazo: se cuenta como 50 %.' : nn >= 30 ? `Sale de ${nn} partidas reales entre estos dos mazos.` : nn ? `Solo hay ${nn} partidas reales entre ellos, así que pesa sobre todo cómo rinde cada mazo en general.` : 'No hay partidas reales entre ellos: es una estimación por cómo rinde cada mazo en general.'} ${espejo ? '' : `El resultado verdadero estaría entre ${pc(s.bajo, 0)} y ${pc(s.alto, 0)}.`}</p>
        <h2>Arranque de cada lista</h2><div class="tabla"><table><tr><th></th><th class="num">Mazo 1</th><th class="num">Mazo 2</th></tr>${fila('Mulligan', x => pc(x.m, 0))}${fila('Tiene cómo rehacer la mano', x => pc(x.d.nada, 0))}${fila('Lo mismo tras un Juez', x => pc(x.d.juez, 0))}</table></div>
        <h2>Un torneo con el mazo 1</h2><label for="rd">Rondas</label><select id="rd">${opciones(Object.fromEntries([4, 5, 6, 7, 8, 9].map(x => [x, x])), 6)}</select><div id="to"></div>
        <h2>Líneas para ganar</h2><div class="seg" id="lado"><button data-l="0" aria-pressed="true">Con ${esc(nombre(z, a.id) || 'mazo 1')}</button><button data-l="1" aria-pressed="false">Con ${esc(nombre(z, b.id) || 'mazo 2')}</button></div><div id="lin"></div>
        <p class="nota">El plan está escrito leyendo las cartas y las listas más jugadas; no sale de las rondas simuladas. Los KO se calculan con PS, daño y debilidad, sin contar curas, Herramientas ni Estadios.</p>
        <p class="nota">Es estadística: la app no juega las cartas una a una ni nota si cambias dos cartas de la lista. Los empates cuentan como media victoria. Para probar jugadas, usa «Jugar a mano».</p>`;
      const pinta = () => { const n = Number($('#rd').value), d = torneo(campo, n); $('#to').innerHTML = `<p class="nota">5.000 torneos simulados contra el metajuego online de 14 días.</p><div class="tabla"><table><tr><th>Resultado</th><th class="num">Veces</th></tr>${d.map((x, i) => [x, i]).reverse().filter(([x]) => x >= 0.005).map(([x, i]) => `<tr><td>${i}-${n - i}</td><td class="num">${pc(x, 0)}</td></tr>`).join('')}</table></div>`; };
      $('#rd').onchange = pinta; pinta();
      const P = await datos('data/planes.json'), I = await datos('guias/index.json');
      const lado = async i => { const x = D[i], y = D[1 - i], g = I.find(q => q.mazo === x.id && q.fichas), F = g ? (await datos(`guias/${encodeURIComponent(g.slug)}.fichas.json`))[y.id] : null; if (!$('#lin')) return; $('#lin').innerHTML = lineas(x, y, P, F, C, z); $('#lado').querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', Number(q.dataset.l) === i)); };
      $('#lado').onclick = e => { const l = e.target.closest('[data-l]')?.dataset.l; if (l) lado(Number(l)); }; await lado(0); $('#sal').scrollIntoView({ block: 'start' });
    };
  } };
}
