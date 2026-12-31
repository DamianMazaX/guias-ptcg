// Herramientas de torneo: «Qué llevo», «¿Puedo empatar?», «Tendencias» y «Qué me falta». Las cuentas están en consejo.js.
import { esc, datos, pc, suma, nombre, iconos, opciones, listaMazos, slugDe, mio, guardarMio, copiar, partes } from './comun.js';
import { leerLista } from './prob.js';
import { aMapa } from './analisis.js';
import { resultado } from './diario.js';
import { propios, queLlevo, rondasPara, corteSuizo, finales, coleccion, falta, casiMontados, esBasicaE } from './consejo.js';

const fuera = ['other', 'otros', 'decklist'], pct = x => pc(x, 0), pts = x => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(100 * x).toFixed(1).replace('.', ',')}`;
/** Campo esperado [{ id, n }] según de dónde se saque. */
export async function campoDe(de) {
  if (de === 'mio') { const o = {}; for (const p of mio.partidas) if (p.canal === 'presencial' && p.rival && !p.esp && !fuera.includes(p.rival)) o[p.rival] = (o[p.rival] || 0) + 1; return Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([id, n]) => ({ id, n })); }
  return (await datos('data/meta.json')).ventanas[de === 'presencial' ? 'presencial' : 'online14'].mazos.filter(m => !fuera.includes(m.id)).slice(0, 14).map(m => ({ id: m.id, n: m.n }));
}

// ---------- Qué llevo ----------
export async function llevar() {
  const [X, z] = await Promise.all([datos('data/cruces.json'), datos('data/mazos.json')]), yo = propios(mio.partidas, resultado);
  const hayMio = mio.partidas.filter(p => p.canal === 'presencial' && p.rival && !p.esp).length;
  const DE = { online14: 'Lo que se juega online (14 días)', presencial: 'Lo que queda arriba en presenciales', ...(hayMio >= 5 ? { mio: `Mis rivales en presencial (${hayMio} partidas)` } : {}) };
  return { h: `<h1>¿Qué mazo llevo?</h1><p>Dime qué esperas encontrarte y te ordeno los mazos por lo que ganarían en ese torneo.</p>
    <label for="de">Punto de partida</label><select id="de">${opciones(DE, 'online14')}</select>
    <details><summary><b>Ajustar los rivales que espero</b><small>Cuántos crees que habrá de cada uno</small></summary>${listaMazos(z)}<div id="campo"></div><div class="mas"><input id="nuevo" list="dl-mazos" placeholder="Añadir otro mazo" aria-label="Añadir otro mazo" autocomplete="off"><button id="mas">Añadir</button></div></details>
    <div id="sal" aria-live="polite"></div>`,
  al: v => {
    const $ = s => v.querySelector(s); let campo = [];
    const pinta = () => {
      const l = queLlevo(campo.filter(c => c.n > 0), X, yo); if (!l.length) { $('#sal').innerHTML = '<p>Pon al menos un rival.</p>'; return; }
      const mios = l.filter(x => x.yo), fila = x => `<details class="reco"><summary><span class="fila">${iconos(z[x.id])}<span><b>${esc(nombre(z, x.id))}</b><small>${x.yo ? `tú, ${x.yo.join('-')} con él (${pts(x.ajuste)} puntos)` : `${x.partidas.toLocaleString('es')} partidas en torneos`}</small></span><span class="num"><strong>${pc(x.total)}</strong></span></span></summary>
        <p class="nota">Según los torneos ganaría el ${pc(x.base)}, con un margen de ±${(100 * x.margen).toFixed(1).replace('.', ',')} puntos.${x.yo ? ` Tus resultados lo ${x.ajuste >= 0 ? 'suben' : 'bajan'} ${Math.abs(100 * x.ajuste).toFixed(1).replace('.', ',')} puntos.` : ''}</p>
        <div class="tabla"><table><tr><th>Rival esperado</th><th class="num">Del campo</th><th class="num">Ganarías</th><th class="num">Partidas</th></tr>${x.det.slice(0, 10).map(d => `<tr><td>${esc(nombre(z, d.id))}</td><td class="num">${pct(d.w)}</td><td class="num"><span class="${d.p >= 0.53 ? 'bien' : d.p <= 0.47 ? 'mal' : ''}">${pct(d.p)}</span></td><td class="num">${d.espejo ? 'espejo' : d.n || 'sin cruce'}</td></tr>`).join('')}</table></div><p><a href="#/mazo/${encodeURIComponent(x.id)}?v=online30">Ficha y listas de ${esc(nombre(z, x.id))}</a></p></details>`;
      $('#sal').innerHTML = `${mios.length ? `<h2>Entre los que ya juegas</h2>${mios.slice(0, 5).map(fila).join('')}` : '<p class="nota">Cuando apuntes partidas en el diario, tus resultados con cada mazo también contarán aquí.</p>'}
        <h2>Los mejores para este campo</h2>${l.slice(0, 10).map(fila).join('')}
        <p class="nota">Cruces de torneos online de los últimos 30 días, corregidos con tus partidas. Pocas partidas tuyas mueven poco el número: con 25, tu experiencia pesa la mitad. Si dos mazos se llevan menos puntos que su margen, están igualados: lleva el que mejor conozcas.</p>`;
    };
    const filas = () => { $('#campo').innerHTML = campo.map((c, i) => `<div class="paso">${iconos(z[c.id])}<b>${esc(nombre(z, c.id))}</b><input type="number" inputmode="numeric" min="0" max="9999" value="${c.n}" data-i="${i}" aria-label="Cuántos ${esc(nombre(z, c.id))}"></div>`).join(''); };
    const carga = async () => { campo = (await campoDe($('#de').value)).map(c => ({ ...c })); filas(); pinta(); };
    $('#de').onchange = carga; $('#campo').oninput = e => { campo[e.target.dataset.i].n = Math.max(0, Number(e.target.value) || 0); clearTimeout($('#sal').t); $('#sal').t = setTimeout(pinta, 250); };
    $('#mas').onclick = () => { const id = slugDe(z, $('#nuevo').value); if (!z[id]) { $('#nuevo').setCustomValidity('Elige un mazo de la lista.'); $('#nuevo').reportValidity(); return; } if (!campo.some(c => c.id === id)) campo.push({ id, n: Math.max(1, Math.round(campo.reduce((s, c) => s + c.n, 0) / (campo.length || 1))) }); $('#nuevo').value = ''; filas(); pinta(); };
    $('#nuevo').oninput = e => e.target.setCustomValidity('');
    carga();
  } };
}

// ---------- ¿Puedo empatar? ----------
export async function empate(_, q) {
  const t = mio.torneos.find(x => x.id === q.get('t')), ps = t ? mio.partidas.filter(p => p.torneo === t.id) : [], r = [0, 0, 0]; for (const p of ps) r['VDE'.indexOf(resultado(p))]++;
  const jug = Number(t?.jug) || 32, n = (id, et, val, max) => `<label>${et}<input id="${id}" type="number" inputmode="numeric" min="0" max="${max}" value="${val}"></label>`;
  return { h: `<h1>¿Puedo empatar?</h1><p>${t ? `${esc(t.nombre)}. ` : ''}Calcula si un empate pactado te mete en el corte.</p>
    <div id="emp"><div class="tres">${n('jug', 'Jugadores', jug, 5000)}${n('ron', 'Rondas suizas', rondasPara(jug), 15)}<label>Pasan<select id="cor">${opciones({ 4: 'Top 4', 8: 'Top 8', 16: 'Top 16', 32: 'Top 32', p: 'Por puntos' }, 8)}</select></label></div>
    <div class="tres">${n('vic', 'Victorias', r[0], 15)}${n('der', 'Derrotas', r[1], 15)}${n('emt', 'Empates', r[2], 15)}</div><div id="fijo" hidden>${n('pun', 'Puntos necesarios', 19, 45)}</div></div><div id="sal" aria-live="polite"></div>
    <p class="nota">Las rondas y el corte los decide el organizador: compruébalos. Un pacto se ofrece y se acepta sin nada a cambio.</p>${t ? `<p><a class="bot" href="#/diario/torneo/${encodeURIComponent(t.id)}">Volver al torneo</a></p>` : ''}`,
  al: v => {
    const $ = s => v.querySelector(s), val = s => Math.min(Number($(s).max), Math.max(0, Math.floor(Number($(s).value) || 0))); let reloj, visto = {};
    const pinta = () => {
      const jug = val('#jug'), ron = val('#ron'), fijo = $('#cor').value === 'p', yo = [val('#vic'), val('#der'), val('#emt')], quedan = ron - suma(yo), s = $('#sal'); $('#fijo').hidden = !fijo;
      if (jug < 4 || !ron) { s.innerHTML = '<p>Pon los jugadores y las rondas.</p>'; return; }
      if (quedan < 0) { s.innerHTML = '<p class="mal">Has puesto más resultados que rondas.</p>'; return; }
      if (!fijo && Number($('#cor').value) >= jug) { s.innerHTML = '<p>Con esos jugadores pasan todos.</p>'; return; }
      const clave = `${jug}/${ron}/${$('#cor').value}`, S = fijo ? null : (visto[clave] ??= corteSuizo(jug, ron, Number($('#cor').value))), l = finales(yo, quedan, S?.P, fijo ? val('#pun') : 0);
      const ya = l.at(-1), todo = l.find(x => x.e === quedan), uno = l.find(x => x.e === 1 && x.v === quedan - 1), nota = p => (fijo ? (p ? 'Entras' : 'No llegas') : p >= 0.995 ? 'Casi 100 %' : p <= 0.005 ? 'Casi 0 %' : pct(p));
      const dice = !quedan ? [l[0].p >= 0.9 ? 'Estás dentro, o casi' : l[0].p >= 0.3 ? 'Depende de los desempates' : 'No parece que llegue', `Has acabado con ${l[0].puntos} puntos.`]
        : ya.p >= 0.95 ? ['Ya estás dentro', 'Entras aunque pierdas lo que queda.'] : todo.p >= 0.9 ? [`Sí: empata ${quedan === 1 ? 'la última' : `las ${quedan} que quedan`}`, `Acabas con ${todo.puntos} puntos.`]
          : quedan > 1 && uno.p >= 0.9 ? ['Puedes empatar una', `Necesitas ganar ${quedan === 2 ? 'la otra' : `las otras ${quedan - 1}`}.`] : todo.p >= 0.3 ? ['Arriesgado', 'Con empates dependes de los desempates. Mira la tabla.'] : quedan > 1 && uno.p >= 0.3 ? ['Una, y con riesgo', `Si ganas ${quedan === 2 ? 'la otra' : `las otras ${quedan - 1}`}, dependes de los desempates.`] : l[0].p < 0.05 ? ['No llegas', 'Ni ganando lo que queda parece bastar.'] : ['No: hay que ganar', 'Con empates te quedas fuera casi siempre.'];
      s.innerHTML = `<section class="ficha ${/^(No|Arr|Una,)/.test(dice[0]) ? 'no' : ''}"><h2>${dice[0]}</h2><p>${dice[1]}</p></section>
        <div class="tabla"><table><tr><th>${quedan ? 'En lo que queda' : 'Resultado'}</th><th class="num">Puntos</th><th class="num">${fijo ? 'Corte' : 'Entras'}</th></tr>${l.map(x => `<tr><td>${quedan ? [x.v && `ganas ${x.v}`, x.e && `empatas ${x.e}`, x.d && `pierdes ${x.d}`].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase()) : 'Final'}</td><td class="num">${x.puntos}</td><td class="num"><strong class="${x.p >= 0.9 ? 'bien' : x.p < 0.3 ? 'mal' : ''}">${nota(x.p)}</strong></td></tr>`).join('')}</table></div>
        ${fijo ? '' : `<p class="nota">Sale de jugar ${S.veces.toLocaleString('es')} torneos con jugadores igual de buenos, emparejados por puntos y desempatados por resistencia. En la última ronda empatan quienes ya entran así. Es una estimación: antes de pactar, mira la clasificación real y cuenta cuántos pueden alcanzarte.</p>`}`;
    };
    const va = () => { clearTimeout(reloj); reloj = setTimeout(pinta, 200); };
    $('#emp').oninput = e => { if (e.target.id === 'jug') $('#ron').value = rondasPara(val('#jug')); va(); }; pinta();
  } };
}

// ---------- Tendencias ----------
const linea = n => { const m = Math.max(...n, 1e-9), W = 74, H = 28, p = n.map((x, i) => `${(4 + i * (W - 8) / (n.length - 1)).toFixed(1)},${(H - 4 - x / m * (H - 8)).toFixed(1)}`); return `<svg class="mini" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline fill="none" stroke="var(--a)" stroke-width="2" stroke-linejoin="round" points="${p.join(' ')}"/><circle cx="${p.at(-1).split(',')[0]}" cy="${p.at(-1).split(',')[1]}" r="3" fill="var(--a)"/></svg>`; };
/** Mazos que suben o bajan de verdad entre la semana pasada y esta. */
export const mueve = (T, d) => T.mazos.filter(m => m.z * d >= 1.96).sort((a, b) => (b.n[0] / T.jug[0] - b.n[1] / T.jug[1] - a.n[0] / T.jug[0] + a.n[1] / T.jug[1]) * d);
export async function tendencias() {
  const [T, z, C] = await Promise.all([datos('data/tendencias.json'), datos('data/mazos.json'), datos('data/cartas.json')]), cuota = (m, i) => m.n[i] / (T.jug[i] || 1);
  const f = m => { const g = i => (suma(m.r[i]) >= 30 ? pct(m.r[i][0] / suma(m.r[i])) : '–'); return `<a class="fila cua" href="#/mazo/${encodeURIComponent(m.id)}?v=online7">${iconos(z[m.id])}<div><b>${esc(nombre(z, m.id))}</b><small>gana el ${g(0)}; antes, el ${g(1)}</small></div>${linea([3, 2, 1, 0].map(i => cuota(m, i)))}<div class="num"><strong class="${m.z >= 1.96 ? 'bien' : m.z <= -1.96 ? 'mal' : ''}">${pc(cuota(m, 0))}</strong><small>antes ${pc(cuota(m, 1))}</small></div></a>`; };
  const nom = k => esc(C[k]?.es || C[k]?.en || k), u = ([a, n]) => pct(a / n);
  const carta = c => `<li><button class="carta" data-carta="${esc(c.k)}">${nom(c.k)}</button> en <a href="#/mazo/${encodeURIComponent(c.m)}?v=online14">${esc(nombre(z, c.m))}</a><br><span class="num2">${u(c.an)} → <strong>${u(c.ah)}</strong></span> de las listas${c.ba[1] >= 20 ? `; ${u(c.ba)} entre las que mejor quedan` : ''} <small>(${c.ah[1]} listas)</small></li>`;
  const sube = c => c.ah[0] / c.ah[1] > c.an[0] / c.an[1], A = T.cartas.filter(sube), B = T.cartas.filter(c => !sube(c)), nada = '<p>Nada claro esta semana.</p>';
  const lista = (l, n) => (l.length ? `<ul class="motivos">${l.slice(0, n).map(carta).join('')}</ul>${l.length > n ? `<details><summary><b>Ver las otras ${l.length - n}</b></summary><ul class="motivos">${l.slice(n).map(carta).join('')}</ul></details>` : ''}` : nada);
  return `<h1>Qué sube y qué baja</h1><p class="nota">Torneos online hasta el ${new Date(T.hasta).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', timeZone: 'UTC' })}. Últimos 7 días (${T.jug[0].toLocaleString('es')} jugadores) frente a los 7 anteriores (${T.jug[1].toLocaleString('es')}). La línea son cuatro semanas.</p>
    <h2>Suben</h2>${mueve(T, 1).map(f).join('') || nada}<h2>Bajan</h2>${mueve(T, -1).map(f).join('') || nada}
    <p class="nota">Solo salen cambios grandes para ser casualidad, aunque alguno puede colarse. Que un mazo suba no quiere decir que gane más.</p>
    <h2>Cartas en alza</h2><p class="nota">Dentro de cada mazo, últimas dos semanas frente a las dos anteriores. «Las que mejor quedan» son las listas del primer cuarto de la clasificación.</p>${lista(A, 10)}<h2>Cartas que se caen</h2>${lista(B, 6)}`;
}

// ---------- Qué me falta ----------
export async function faltan(id, q) {
  const [z, C, N, G] = await Promise.all([datos('data/mazos.json'), datos('data/cartas.json'), datos('data/nucleos.json'), datos('guias/index.json')]);
  const nom = k => C[k]?.es || C[k]?.en || k, aM = l => aMapa(partes(l).map(([n, k]) => ({ n, k })), C);
  const ops = `<option value="">Elige un mazo…</option>${sessionStorage.lista ? '<option value="s">Lista abierta en Mi mazo</option>' : ''}${mio.mazos.length ? `<optgroup label="Mis mazos">${opciones(Object.fromEntries(mio.mazos.map(m => [`m:${m.id}`, m.nombre])))}</optgroup>` : ''}<optgroup label="Guías">${opciones(Object.fromEntries(G.filter(g => g.lista).map(g => [`g:${g.slug}`, g.titulo])))}</optgroup><optgroup label="Mejor lista reciente de torneo">${opciones(Object.fromEntries(Object.entries(N).sort((a, b) => b[1].n - a[1].n).map(([k]) => [`t:${k}`, nombre(z, k)])))}</optgroup>`;
  return { h: `<h1>¿Qué cartas me faltan?</h1><p>Marca lo que tienes una vez y sabrás qué te falta para cualquier mazo.</p><label for="que">Mazo que quiero montar</label><select id="que">${ops}</select><div id="sal" aria-live="polite"></div><div id="casi"></div>`,
  al: v => {
    const $ = s => v.querySelector(s); let mapa = null, orden = [], titulo = '';
    const col = () => (mio.ajustes.col ??= {}), tengo = () => coleccion(mio.ajustes.col, C);
    // Se guarda con la carta canónica de hoy; coleccion() la vuelve a traducir si cambia.
    const pon = (k, n) => { const c = col(); for (const x of Object.keys(c)) if ((C[x]?.k || x) === k) delete c[x]; if (n > 0) c[k] = n; };
    const casi = () => { const l = casiMontados(tengo(), N, C).slice(0, 8); $('#casi').innerHTML = l.length ? `<h2>Lo que tienes más cerca</h2><p class="nota">Con lo marcado hasta ahora, sobre las cartas más habituales de cada mazo.</p>${l.map(x => `<button class="fila lib" data-t="t:${esc(x.id)}">${iconos(z[x.id])}<span><b>${esc(nombre(z, x.id))}</b><span class="barra"><i style="width:${100 * x.hay / x.n}%"></i></span></span><span class="num"><strong>${pct(x.hay / x.n)}</strong><small>${x.hay} de ${x.n}</small></span></button>`).join('')}` : ''; };
    const resumen = f => { $('#cab').innerHTML = f.faltan ? `Te falta${f.faltan === 1 ? '' : 'n'} <strong>${f.faltan}</strong> de ${f.n} cartas` : 'Lo tienes entero'; $('#bf').style.width = `${100 * f.hay / f.n}%`; $('#cop').hidden = !f.faltan; };
    const pinta = () => {
      const f = falta(mapa, tengo(), C); orden = f.cartas.sort((a, b) => (b.n - b.hay > 0) - (a.n - a.hay > 0)).map(x => x.k);
      $('#sal').innerHTML = `<h2 id="cab"></h2><div class="barra"><i id="bf"></i></div><p class="nota">${esc(titulo)}. Las reimpresiones de la misma carta cuentan igual. Las Energías Básicas no se cuentan.</p><p><button class="pri" id="todas">Tengo este mazo entero</button><button id="cop">Copiar lo que falta</button></p>
        ${orden.map((k, i) => { const x = f.cartas.find(y => y.k === k); return `<div class="paso tengo ${x.hay < x.n ? 'no' : ''}" data-i="${i}"><button class="carta" data-carta="${esc(k)}">${esc(nom(k))}</button><span><button data-s="-1" aria-label="Una menos de ${esc(nom(k))}">−</button><b>${x.hay}/${x.n}</b><button data-s="1" aria-label="Una más de ${esc(nom(k))}">+</button></span></div>`; }).join('')}`;
      resumen(f);
      $('#todas').onclick = () => { const t = tengo(); for (const [k, n] of Object.entries(mapa)) if (!esBasicaE(C[k]) && (t[k] || 0) < n) pon(k, n); if (guardarMio()) { pinta(); casi(); } };
      $('#cop').onclick = e => copiar(falta(mapa, tengo(), C).cartas.filter(x => x.hay < x.n).map(x => { const i = x.k.lastIndexOf('-'); return `${x.n - x.hay} ${nom(x.k)}${C[x.k]?.es && C[x.k].es !== C[x.k].en ? ` (${C[x.k].en})` : ''} ${x.k.slice(0, i)} ${x.k.slice(i + 1)}`; }).join('\n'), e.target);
    };
    $('#sal').addEventListener('click', e => {
      const b = e.target.closest('[data-s]'); if (!b) return; const d = b.closest('[data-i]'), k = orden[d.dataset.i], n = Math.min(4, Math.max(0, (tengo()[k] || 0) + Number(b.dataset.s)));
      pon(k, n); if (!guardarMio()) return; const f = falta(mapa, tengo(), C), x = f.cartas.find(y => y.k === k); d.querySelector('b').textContent = `${x.hay}/${x.n}`; d.classList.toggle('no', x.hay < x.n); resumen(f); casi();
    });
    const abre = async x => {
      if (!x) { mapa = null; $('#sal').innerHTML = ''; return; }
      const i = x.slice(2); let l;
      try {
        if (x === 's' || x[0] === 'm') { const m = mio.mazos.find(y => y.id === i), L = leerLista(x === 's' ? sessionStorage.lista : m.lista, C); l = aMapa(L.lista, C); titulo = x === 's' ? 'Tu lista abierta' : m.nombre; }
        else if (x[0] === 'g') { const g = G.find(y => y.slug === i); l = aM(g.lista); titulo = `Lista de la guía de ${g.titulo}`; }
        else { const M = await datos(`data/m/${encodeURIComponent(i)}.json`), t = (M.listas.online30 || M.listas.presencial)[0]; l = aM(t.l); titulo = `${t.p}.º de ${t.jug} en ${t.nt}`; }
      } catch { l = null; }
      if (!l || !Object.keys(l).length) { $('#sal').innerHTML = '<p class="mal">No he podido leer esa lista.</p>'; return; }
      mapa = l; pinta();
    };
    $('#que').onchange = e => abre(e.target.value);
    $('#casi').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { $('#que').value = b.dataset.t; abre(b.dataset.t); $('#que').scrollIntoView({ block: 'center' }); } };
    casi(); const de = id ? `t:${id}` : q.get('m') ? `m:${q.get('m')}` : ''; if (de) { $('#que').value = de; abre($('#que').value); }
  } };
}
