// Enfrentar dos mazos: a mano (en TCG Masters, con las listas ya cargadas) o automático (estadística con los datos de Limitless).
import { esc, datos, pc, suma, nombre, iconos, exportar, opciones, mio } from './comun.js';
import { leerLista, disrupcion, salidasPorDefecto, EFECTOS } from './prob.js';
import { aMapa, identificar } from './analisis.js';
import { tasa, serie, torneo } from './azar.js';
import { golpes } from './lineas.js';
import { preparaMazo, juegaPartida } from './motor.js';
import { rejillaSuelta } from './mimazo.js';

/** Una partida del motor contada turno a turno. n: nombres de los dos mazos, ya escapados. */
function relato(x, n) {
  const g = new Map(); for (const l of x.log) { if (!g.has(l.t)) g.set(l.t, []); g.get(l.t).push(l); }
  return [...g].map(([t, l]) => {
    const j = t % 2 ? x.primero : 1 - x.primero;
    return `<section class="turno t${t ? j : 2}"><h4>${t ? `Turno ${t} · ${n[j]}` : 'Preparación'}</h4><ul>${l.map(y => `<li${/^KO a/.test(y.x) ? ' class="ko"' : /^ataca con/.test(y.x) ? ' class="at"' : ''}>${!t || y.i !== j ? `<b>${n[y.i]}</b> ` : ''}${esc(y.x)}</li>`).join('')}</ul></section>`;
  }).join('');
}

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
      const S = D.map(d => ({ d: disrupcion(d.L.lista, salidasPorDefecto(d.L.lista, C, T), { veces: 8000, efectos: { nada: EFECTOS.nada, juez: EFECTOS.juez } }) }));
      const nn = r ? suma(r) : 0, fila = (n, f) => `<tr><td>${n}</td>${S.map(x => `<td class="num">${f(x)}</td>`).join('')}</tr>`;
      const campo = M.ventanas.online14.mazos.filter(m => !['other', 'otros'].includes(m.id)).slice(0, 40).map(m => ({ n: m.n, t: m.id === a.id ? { fijo: 0.5 } : tasa(cr[m.id], gl(a.id), gl(m.id)) }));
      if (D.some(d => !d.L.basicos || d.L.total < 20)) { $('#sal').innerHTML = '<p class="mal">Para simular, cada lista necesita al menos 20 cartas y un Pokémon Básico.</p>'; return; }
      const [J, V] = await Promise.all([datos('data/juego.json'), datos('data/motor.json')]);
      const B = D.map(d => preparaMazo(d.L.lista, J, C, T));
      if (B.some(x => !x.defs.some(c => c.c === 'P' && !c.s))) { $('#sal').innerHTML = '<p class="mal">El simulador todavía no conoce los Pokémon Básicos de una de las listas.</p>'; return; }
      const p0 = s.media / 1000;
      const na = esc(nombre(z, a.id) || 'Mazo 1'), nb = esc(nombre(z, b.id) || 'Mazo 2');
      $('#sal').innerHTML = `<h2>Partidas simuladas</h2><div id="par"></div>
        <label for="np">Partidas por tirada</label><select id="np">${opciones({ 50: '50', 200: '200', 1000: '1.000', 5000: '5.000' }, 200)}</select>
        <p><button class="pri" id="otra">Simular otra vez</button></p>
        <h2>Qué dicen los torneos reales</h2>
        <div class="marcador"><div><strong>${pc(p0, 0)}</strong>${na}</div><div><strong>${pc(1 - p0, 0)}</strong>${nb}</div></div><div class="barra"><i style="width:${100 * p0}%"></i></div>
        <p>${espejo ? 'Es el mismo mazo: se cuenta como 50 %.' : nn >= 30 ? `Sale de ${nn} partidas reales entre estos dos mazos.` : nn ? `Solo hay ${nn} partidas reales entre ellos, así que pesa sobre todo cómo rinde cada mazo en general.` : 'No hay partidas reales entre ellos: es una estimación por cómo rinde cada mazo en general.'} ${espejo ? '' : `Con los datos que hay, el valor real del mazo 1 estaría entre ${pc(s.bajo, 0)} y ${pc(s.alto, 0)}.`}</p>
        <h2>Aguante de cada lista</h2><div class="tabla"><table><tr><th></th><th class="num">Mazo 1</th><th class="num">Mazo 2</th></tr>${fila('Tiene cómo rehacer la mano', x => pc(x.d.nada, 0))}${fila('Lo mismo tras un Juez', x => pc(x.d.juez, 0))}</table></div>
        <h2>Un torneo con el mazo 1</h2><label for="rd">Rondas</label><select id="rd">${opciones(Object.fromEntries([4, 5, 6, 7, 8, 9].map(x => [x, x])), 6)}</select><div id="to"></div>
        <h2>Líneas para ganar</h2><div class="seg" id="lado"><button data-l="0" aria-pressed="true">Con ${esc(nombre(z, a.id) || 'mazo 1')}</button><button data-l="1" aria-pressed="false">Con ${esc(nombre(z, b.id) || 'mazo 2')}</button></div><div id="lin"></div>
        <p class="nota">El plan está escrito leyendo las cartas y las listas más jugadas; no sale de las partidas jugadas arriba. Los KO se calculan con PS, daño y debilidad, sin contar curas, Herramientas ni Estadios.</p>
        <h2>Hasta dónde fiarse de la simulación</h2>
        <p>Cada partida se juega entera: mulligans, premios, robos, evoluciones, habilidades, Entrenadores, Energías, ataques, daño y KO, hasta que alguien gana. Los dos mazos los lleva un jugador automático que sigue reglas sencillas y mira solo su turno, así que juega peor que una persona, sobre todo con mazos de muchas decisiones.</p>
        <p>Lo he comparado con ${V.cruces} cruces reales de 100 o más partidas: se desvía ${String(V.error).replace('.', ',')} puntos de media, y en los cruces con un favorito claro acierta quién es el ${V.acierta} % de las veces. Para saber quién es favorito, fíate de los torneos; esto sirve para ver cómo se desarrollan las partidas y qué se atasca.</p>`;
      const n2 = [na, nb], pct = (x, y) => `<td class="num">${y ? pc(x / y, 0) : '–'}</td>`, FIN = { premios: 'por premios', 'sin Pokémon': 'dejando al rival sin Pokémon', 'sin cartas': 'porque el rival se quedó sin baraja', tiempo: 'por límite de turnos' };
      const sesgo = D.map((d, i) => { const x = V.mazos[d.id]; return Math.abs(x) >= 10 ? `<p class="nota">Ojo: el jugador automático lleva ${n2[i]} ${x < 0 ? 'peor' : 'mejor'} de lo normal. En la comparación le salen unos ${Math.round(Math.abs(x))} puntos ${x < 0 ? 'menos' : 'más'} que en los torneos.</p>` : ''; }).join('');
      const falta = [...new Set(B.flatMap(x => x.sin))].map(k => esc(C[k]?.es || C[k]?.en || k));
      const marca = (r, n) => `<div class="marcador"><div><strong>${r.g[0].toLocaleString('es')}</strong>${na}</div><div><strong>${r.g[1].toLocaleString('es')}</strong>${nb}</div></div><div class="barra"><i style="width:${100 * r.g[0] / r.n}%"></i></div>
          <p class="nota">${r.n.toLocaleString('es')} de ${n.toLocaleString('es')} partidas jugadas. Duran ${(r.turnos / r.n).toFixed(1).replace('.', ',')} turnos de media, contando los de los dos.</p>
          <div class="tabla"><table><tr><th></th><th class="num">Mazo 1</th><th class="num">Mazo 2</th></tr>
          <tr><td>Hizo mulligan</td>${[0, 1].map(i => pct(r.mu[i], r.n)).join('')}</tr><tr><td>Gana saliendo primero</td>${[0, 1].map(i => pct(r.gp[i], r.p[i])).join('')}</tr><tr><td>Gana saliendo segundo</td>${[0, 1].map(i => pct(r.g[i] - r.gp[i], r.n - r.p[i])).join('')}</tr>
          <tr><td>Premios por partida</td>${[0, 1].map(i => `<td class="num">${(r.pr[i] / r.n).toFixed(1).replace('.', ',')}</td>`).join('')}</tr></table></div>`;
      let turno = 0; const tiradas = [];
      const simula = async () => {
        const yo = ++turno, caja = $('#par'), n = Number($('#np').value), r = { n: 0, g: [0, 0], gp: [0, 0], p: [0, 0], mu: [0, 0], pr: [0, 0], turnos: 0, ver: [] }; let ultimo = 0;
        while (r.n < n) {
          const t0 = performance.now();
          while (r.n < n && performance.now() - t0 < 60) {
            const x = juegaPartida(B[0], B[1], { primero: r.n % 2, conLog: r.ver.length < 10 }); r.n++; r.turnos += x.turnos; r.p[x.primero]++; if (x.log) r.ver.push(x);
            if (x.gana >= 0) { r.g[x.gana]++; if (x.gana === x.primero) r.gp[x.gana]++; } [0, 1].forEach(i => { r.mu[i] += x.mu[i] > 0; r.pr[i] += x.premios[i]; });
          }
          if (yo !== turno || !caja.isConnected) return; if (performance.now() - ultimo > 200) { caja.innerHTML = marca(r, n); ultimo = performance.now(); } await new Promise(q => setTimeout(q));
        }
        if (yo !== turno || !caja.isConnected) return;
        tiradas.unshift(`${r.g[0].toLocaleString('es')} de ${n.toLocaleString('es')}`); tiradas.length = Math.min(tiradas.length, 6);
        caja.innerHTML = `${marca(r, n)}${sesgo}${falta.length ? `<p class="nota">Cartas que el simulador lleva pero cuyo efecto no aplica: ${falta.join(', ')}.</p>` : ''}${tiradas.length > 1 ? `<p class="nota">Victorias del mazo 1 en las últimas tiradas: ${tiradas.join(' · ')}.</p>` : ''}
          <h3>Ver partidas turno a turno</h3>${r.ver.map((x, i) => `<details><summary>${i + 1}. Gana ${x.gana < 0 ? 'nadie' : n2[x.gana]} ${x.premios[0]}–${x.premios[1]}<small>${x.gana < 0 ? 'Empate' : `Gana ${FIN[x.motivo]}`} en el turno ${x.turnos} · sale primero ${n2[x.primero]}</small></summary><template></template></details>`).join('')}`;
        // El relato y las imágenes se pintan solo al abrir la partida.
        caja.querySelectorAll('details').forEach((d, i) => { d.ontoggle = () => { const t = d.querySelector('template'); if (!d.open || !t) return; const x = r.ver[i]; t.outerHTML = `${[0, 1].map(j => `<h4>Mano inicial de ${n2[j]}${x.mu[j] ? `, tras ${x.mu[j]} mulligan${x.mu[j] > 1 ? 's' : ''}` : ''}</h4>${rejillaSuelta(x.ini[j].map(k => ({ k })), C)}`).join('')}${relato(x, n2)}`; }; });
      };
      $('#otra').onclick = $('#np').onchange = simula;
      const pinta = () => { const n = Number($('#rd').value), d = torneo(campo, n); $('#to').innerHTML = `<p class="nota">5.000 torneos simulados contra el metajuego online de 14 días.</p><div class="tabla"><table><tr><th>Resultado</th><th class="num">Veces</th></tr>${d.map((x, i) => [x, i]).reverse().filter(([x]) => x >= 0.005).map(([x, i]) => `<tr><td>${i}-${n - i}</td><td class="num">${pc(x, 0)}</td></tr>`).join('')}</table></div>`; };
      $('#rd').onchange = pinta; pinta(); simula();
      const P = await datos('data/planes.json'), I = await datos('guias/index.json');
      const lado = async i => { const x = D[i], y = D[1 - i], g = I.find(q => q.mazo === x.id && q.fichas), F = g ? (await datos(`guias/${encodeURIComponent(g.slug)}.fichas.json`))[y.id] : null; if (!$('#lin')) return; $('#lin').innerHTML = lineas(x, y, P, F, C, z); $('#lado').querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', Number(q.dataset.l) === i)); };
      $('#lado').onclick = e => { const l = e.target.closest('[data-l]')?.dataset.l; if (l) lado(Number(l)); }; await lado(0); $('#sal').scrollIntoView({ block: 'start' });
    };
  } };
}
