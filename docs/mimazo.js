import { esc, datos, pc, fecha, suma, nombre, wr, iconos, rejilla, exportar, botones, opciones, mio, guardarMio, nuevoId, hoy, slugDe } from './comun.js';
import { leerLista, mulligan, ver, algunaPremiada, combo, EFECTOS, sirve, disrupcion, salidasPorDefecto, comoSalida } from './prob.js';
import { aMapa, identificar, analizar, canon } from './analisis.js';
import { papeles, arranque } from './partida.js';

const SUB = { '': 'Análisis', manos: 'Manos iniciales', prob: 'Probabilidad' };
const cadena = o => Object.entries(o).map(([k, n]) => `${n} ${k}`).join(',');
const comp = L => L.lista.map(x => `${x.n} ${x.k}`).join(',');

export async function mimazo(sub) {
  if (!Object.hasOwn(SUB, sub)) sub = '';
  const [C, z] = await Promise.all([datos('data/cartas.json'), datos('data/mazos.json')]);
  const h = `<h1>Mi mazo</h1><div class="seg">${Object.entries(SUB).map(([k, n]) => `<a href="#/mimazo${k ? `/${k}` : ''}" ${k === sub ? 'aria-current="true"' : ''}>${n}</a>`).join('')}<a href="#/duelo">Enfrentar</a></div>
    <details id="caja" ${sessionStorage.lista ? '' : 'open'}><summary><b>Lista</b><small id="queLista"></small></summary>
      ${mio.mazos.length ? `<label for="sel">Tus mazos guardados</label><select id="sel"><option value="">Elegir…</option>${opciones(Object.fromEntries(mio.mazos.map(m => [m.id, m.nombre])))}</select>` : ''}
      <label for="li">Pega la lista exportada de PTCG Live</label><textarea id="li" spellcheck="false" placeholder="4 Dreepy TWM 128&#10;4 Drakloak TWM 129&#10;…">${esc(sessionStorage.lista || '')}</textarea>
      <p><button class="pri" id="usar">Usar esta lista</button><button id="guardar">Guardar en mis mazos</button><button id="borrar" hidden>Borrar de mis mazos</button></p></details>
    <div id="res" aria-live="polite"></div>`;
  return { h, al: v => conectar(v, sub, C, z) };
}

function conectar(v, sub, C, z) {
  const $ = s => v.querySelector(s), res = $('#res');
  const pintar = async () => {
    sessionStorage.lista = $('#li').value;
    const L = leerLista($('#li').value, C);
    $('#queLista').textContent = L.total ? `${L.total} cartas, ${L.basicos} Pokémon Básicos` : 'Todavía sin lista';
    if (!$('#li').value.trim()) { res.innerHTML = '<p class="nota">Pega una lista o abre cualquiera desde Torneos con «Analizar en Mi mazo».</p>'; return; }
    if (!L.total) { res.innerHTML = '<p>No reconozco ninguna carta. Cada línea debe empezar por el número de copias.</p>'; return; }
    $('#caja').open = false;
    const av = [];
    if (L.total !== 60) av.push(`La lista suma ${L.total} cartas, no 60.`);
    if (L.dudas.length) av.push(`Sin identificar: ${L.dudas.join(', ')}. No se han visto en ningún torneo guardado, así que no cuentan en el análisis.`);
    res.innerHTML = av.map(a => `<p class="mal">${esc(a)}</p>`).join('') + '<div id="zona"><p class="nota">Calculando…</p></div>';
    const zona = $('#zona');
    try { await { '': analisis, manos, prob }[sub](zona, L, C, z); } catch (e) { zona.innerHTML = `<p class="mal">${esc(e.message)}</p>`; }
  };
  $('#usar').onclick = pintar;
  $('#sel')?.addEventListener('change', e => { const m = mio.mazos.find(x => x.id === e.target.value); $('#borrar').hidden = !m; if (m) { $('#li').value = m.lista; pintar().then(() => { $('#caja').open = false; }); } });
  $('#guardar').onclick = async () => {
    const L = leerLista($('#li').value, C); if (!L.total) return alert('Pega antes una lista.');
    const arq = identificar(aMapa(L.lista, C), await datos('data/nucleos.json'), C)[0];
    const n = prompt('Nombre de esta versión', arq?.s > 0.35 ? `${nombre(z, arq.id)} ${fecha(hoy())}` : 'Mi mazo'); if (!n) return;
    mio.mazos.push({ id: nuevoId(), nombre: n, arq: arq?.s > 0.35 ? arq.id : '', lista: $('#li').value, f: hoy() });
    if (guardarMio()) dispatchEvent(new Event('mesa:repintar'));
  };
  $('#borrar').onclick = () => { const m = mio.mazos.find(x => x.id === $('#sel').value); if (m && confirm(`¿Borrar «${m.nombre}»? Las partidas del diario se conservan.`)) { mio.mazos = mio.mazos.filter(x => x !== m); guardarMio(); dispatchEvent(new Event('mesa:repintar')); } };
  pintar();
}

async function analisis(zona, L, C, z, forzado) {
  const [N, T] = await Promise.all([datos('data/nucleos.json'), datos('data/textos.json')]);
  const mapa = aMapa(L.lista, C), cand = identificar(mapa, N, C).slice(0, 5), id = forzado || cand[0].id;
  const [D, M] = await Promise.all([datos(`data/l/${encodeURIComponent(id)}.json`), datos(`data/m/${encodeURIComponent(id)}.json`)]);
  const A = analizar(mapa, D, C), nom = k => esc(C[k]?.es || C[k]?.en || k);
  const g = (t, n, r) => `<tr><td>${t}</td><td class="num">${n}</td><td class="num">${suma(r) ? wr(r) : '<span class="poco">–</span>'}</td><td class="num">${suma(r).toLocaleString('es')}</td></tr>`;
  const w = r => pc(r[0] / suma(r));
  const prueba = x => x.z === null ? 'No hay partidas suficientes para comparar resultados.'
    : `Con ${x.corte} o más ganan el ${w(x.con)} (${suma(x.con).toLocaleString('es')} partidas); con menos, el ${w(x.sin)} (${suma(x.sin).toLocaleString('es')}). ${Math.abs(x.z) >= 1.96 ? 'La diferencia es clara.' : 'La diferencia puede ser azar: pesa más el consenso.'}`;
  const dec = n => n.toFixed(1).replace('.', ',');
  const motivo = (x, entra) => `<li><b>${entra ? 'Entra' : 'Sale'} ${nom(x.k)}</b> <small>(llevas ${x.yo}, la media es ${dec(x.media)})</small><br>${x.uso < 0.03 ? 'Casi ninguna lista la juega.' : `La juega el ${pc(x.uso, 0)} de las listas.`} ${prueba(x)}${T[x.k] ? `<br><small>Qué hace: ${esc(T[x.k])}</small>` : ''}</li>`;
  const usa = (k, lado) => A.cambios.some(c => c[lado] === k);
  const orig = {}; for (const x of L.lista) orig[canon(x.k, C)] ??= x.k;
  const nueva = cadena(Object.fromEntries(Object.entries(A.nueva).map(([k, n]) => [orig[k] || k, n])));
  const v = M.cruces.online30 ? 'online30' : Object.keys(M.cruces)[0];
  const cr = Object.entries(M.cruces[v] || {}).filter(([k, r]) => suma(r) >= 30 && k !== 'other' && k !== 'otros').sort((a, b) => b[1][0] / suma(b[1]) - a[1][0] / suma(a[1]));
  const cruce = l => l.map(([k, r]) => `<li>${esc(nombre(z, k))}: ${w(r)} <small>(${suma(r)} partidas)</small></li>`).join('');
  const agr = {}; for (const [s, e] of A.cambios) { agr[s] = (agr[s] || 0) - 1; agr[e] = (agr[e] || 0) + 1; }
  zona.innerHTML = `
    <label for="arq">Mazo reconocido (parecido con la lista media)</label><select id="arq">${cand.map(c => `<option value="${esc(c.id)}" ${c.id === id ? 'selected' : ''}>${esc(nombre(z, c.id))} (${pc(c.s, 0)})</option>`).join('')}</select>
    ${cand[0].s < 0.35 ? '<p class="mal">Ningún mazo de la base de datos se parece de verdad a esta lista. Toma lo que sigue como orientación.</p>' : ''}
    <div id="arr"></div>
    <h2>Resultados de listas como la tuya</h2><p class="nota">Partidas online jugadas de los últimos 30 días, mirrors incluidos. Las listas de presenciales cuentan para el núcleo, pero no traen resultados.</p>
    <div class="tabla"><table><tr><th>Coincidencia</th><th class="num">Listas</th><th class="num">Victorias</th><th class="num">Partidas</th></tr>
      ${g('Idéntica (60 de 60)', A.igual.n, A.igual.r)}${g('Casi igual (56 o más)', A.casi.n, A.casi.r)}${g('Mismo núcleo (51 o más)', A.parecida.n, A.parecida.r)}${g(`Todo ${esc(nombre(z, id))}`, A.listas, A.total)}</table></div>
    <h2>Cambios que probaría</h2>${A.cambios.length ? `
      <p>${Object.entries(agr).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<span class="cambio ${n > 0 ? 'bien' : 'mal'}">${n > 0 ? '+' : '−'}${Math.abs(n)} ${nom(k)}</span>`).join(' ')}</p>
      <ul class="motivos">${A.mete.filter(x => usa(x.k, 1)).map(x => motivo(x, 1)).join('')}${A.saca.filter(x => usa(x.k, 0)).map(x => motivo(x, 0)).join('')}</ul>
      <p class="nota">Sale de comparar con ${A.listas} listas. Que una carta aparezca en listas que ganan más no demuestra que gane por ella: influye también quién la juega.</p>
      <details><summary><b>Ver la lista con los cambios</b></summary>${rejilla(nueva, C)}${botones(nueva)}</details>` : '<p>Tu lista ya coincide con el consenso: no veo ningún cambio que los datos respalden.</p>'}
    ${cr.length > 3 ? `<h2>Enfrentamientos del mazo</h2><div class="dos"><div><h3>Mejores</h3><ul>${cruce(cr.slice(0, 4))}</ul></div><div><h3>Peores</h3><ul>${cruce(cr.slice(-4).reverse())}</ul></div></div>` : ''}
    <p><a href="#/mazo/${encodeURIComponent(id)}?v=online30">Ficha completa de ${esc(nombre(z, id))}</a></p>
    <h2>Listas más parecidas</h2>${A.cercanas.map(x => `<details><summary>${x.o} cartas en común${suma(x.r) ? ` · ${x.r.join('-')}` : ''}<small>${x.p}.º de ${x.t[2]} en ${esc(x.t[3])}, ${fecha(x.t[4])}</small></summary>${rejilla(cadena(x.m), C)}${botones(cadena(x.m))}</details>`).join('')}`;
  zona.querySelector('#arr').replaceWith(panelArranque(L, C, T));
  zona.querySelector('#arq').onchange = e => analisis(zona, L, C, z, e.target.value);
}

/** Reparte 10.000 manos de la lista cada vez que se pulsa. Devuelve un nodo. */
function panelArranque(L, C, T) {
  const d = document.createElement('section'), p = papeles(L.lista, C, T), tiradas = [], x1 = x => pc(x, 1);
  const cartas = v => L.lista.filter(x => p[x.k] === v).map(x => `${x.n} ${esc(x.es || x.nombre)}`).join(', ') || 'ninguna';
  const tira = () => {
    if (!L.basicos || L.total < 20) { d.innerHTML = '<h2>Cómo arranca tu lista</h2><p class="mal">Hacen falta al menos 20 cartas y un Pokémon Básico para repartir manos.</p>'; return; }
    const r = arranque(L.lista, p), n = r.n; tiradas.unshift(`${x1(r.conMull / n)} y ${x1(r.rota / n)}`); tiradas.length = Math.min(tiradas.length, 5);
    d.innerHTML = `<h2>Cómo arranca tu lista</h2><p class="nota">${n.toLocaleString('es')} manos barajadas ahora mismo con tus ${L.total} cartas: 7 iniciales, mulligan si no hay Básico, 6 premios y el robo del turno 1.</p>
      <div class="tabla"><table><tr><th></th><th class="num">Veces</th><th class="num">Parte</th></tr>${[['Al menos un mulligan', r.conMull], ['Dos o más mulligans', r.dosMull], ['Mano rota: nada que robe ni busque', r.rota], ['Mano justa: buscas, pero no rehaces la mano', r.justa], ['Mano buena: tienes robo o un Partidario clave', r.buena]].map(([t, q]) => `<tr><td>${t}</td><td class="num">${q.toLocaleString('es')}</td><td class="num">${x1(q / n)}</td></tr>`).join('')}</table></div>
      <p><button data-otra>Repartir otras ${n.toLocaleString('es')}</button> <small>Mulligan exacto por fórmula: ${L.total === 60 ? x1(mulligan(L.basicos)) : 'hacen falta 60 cartas'}</small></p>
      ${tiradas.length > 1 ? `<p class="nota">Últimas tiradas (mulligan y mano rota): ${tiradas.join(' · ')}</p>` : ''}
      <details><summary><b>Una mano rota de esta tirada y qué cuenta</b></summary>${r.ejemplo ? rejillaSuelta(r.ejemplo.map(k => ({ k })), C) : '<p>No ha salido ninguna.</p>'}<p class="nota">Robo: ${cartas('motor')}.<br>Búsqueda: ${cartas('busca')}.<br>No mira si las piezas encajan entre sí, solo si puedes seguir jugando.</p></details>`;
  };
  d.onclick = e => { if (e.target.closest('[data-otra]')) tira(); };
  tira(); return d;
}

export function barajar(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

async function manos(zona, L, C) {
  if (!L.basicos) throw new Error('La lista no tiene ningún Pokémon Básico reconocido.');
  if (L.total < 20) throw new Error('Hacen falta al menos 20 cartas para repartir.');
  const T = await datos('data/textos.json'), salidas = salidasPorDefecto(L.lista, C, T);
  let mazo, mano, premios, mull, verPremios, robadas, mesa, ef, dicho; const cuenta = { buenas: 0, malas: 0 };
  const cartas = L.lista.flatMap(x => Array(x.n).fill(x));
  const foto = l => rejillaSuelta(l, C);
  const nueva = () => {
    mull = 0; do { mazo = barajar([...cartas]); mano = mazo.splice(0, 7); if (mano.some(x => x.basico)) break; mull++; } while (true);
    premios = mazo.splice(0, 6); verPremios = false; robadas = 0; mesa = null; ef = {}; dicho = ''; pinta();
  };
  // El rival actúa: dejas un Básico en mesa, pierdes la mano y robas también la carta de tu turno.
  const golpe = e => {
    if (!mesa) { const b = mano.filter(x => x.basico).sort((x, y) => y.n - x.n)[0]; if (b) { mesa = b; mano.splice(mano.indexOf(b), 1); } }
    if (e.fondo) mazo.push(...barajar(mano)); else mazo = barajar([...mazo, ...mano]);
    mano = mazo.splice(0, e.mano + 1); robadas = 0; dicho = `${e.n}: ${e.mano} cartas y el robo de tu turno.`; pinta();
  };
  const veredicto = () => { const s = [...new Set(mano.filter(x => sirve(salidas[x.k], ef)).map(x => x.es || x.nombre))]; return s.length ? `<strong class="bien">Tienes salida:</strong> ${esc(s.join(', '))}.` : '<strong class="mal">Sin salida:</strong> ninguna carta para rehacer la mano.'; };
  const pinta = () => {
    const t = cuenta.buenas + cuenta.malas;
    zona.innerHTML = `<div class="acciones"><button class="pri" data-a="nueva">Nueva mano</button><button data-a="robar" ${mazo.length ? '' : 'disabled'}>Robar carta</button><button data-a="premios">${verPremios ? 'Ocultar' : 'Ver'} premios</button><button data-a="rebaraja">Mano al mazo y robar 6</button></div>
      <p class="nota">${mull ? `Has hecho ${mull} mulligan${mull > 1 ? 's' : ''} antes de esta mano. ` : ''}${mano.length} cartas en mano${robadas ? `, ${robadas} robadas` : ''}; quedan ${mazo.length} en el mazo.</p>
      ${foto(mano)}${verPremios ? `<h2>Premios</h2>${foto(premios)}` : ''}
      <h2>¿Y si el rival te frena?</h2>
      <div class="acciones">${['juez', 'sello', 'roja'].map(k => `<button data-g="${k}">${EFECTOS[k].n}</button>`).join('')}</div>
      <label class="chk"><input type="checkbox" data-e="polen" ${ef.polen ? 'checked' : ''}> Polen Picazón: sin Objetos</label><label class="chk"><input type="checkbox" data-e="torre" ${ef.torre ? 'checked' : ''}> Torre del Team Rocket: Incoloros sin habilidad</label>
      <p aria-live="polite">${dicho ? `${esc(dicho)} ` : ''}${mesa ? `En mesa: ${esc(mesa.es || mesa.nombre)}. ` : ''}${veredicto()}</p>
      <p><button data-a="buena">Me la quedo contento</button><button data-a="mala">Mano mala</button> ${t ? `<small>${cuenta.buenas} buenas de ${t} (${pc(cuenta.buenas / t, 0)})</small>` : ''}</p>
      <div id="dis"></div>
      <h2>Qué queda en el mazo</h2><p class="nota">Tras repartir 7 cartas y 6 premios. 40.000 repartos válidos, sin contar los mulligans.</p><div id="tb">${tablaResto}</div>`;
    const fig = zona.querySelectorAll('.cartas')[0].children; mano.forEach((x, i) => { if ((ef.polen && C[x.k]?.t === 'Item') || (ef.torre && C[x.k]?.y)) fig[i].classList.add('frenada'); });
    zona.querySelector('#dis').replaceWith(panel);
  };
  const tablaResto = resto(L), panel = panelDisrupcion(L, C, salidas, () => pinta());
  zona.onchange = e => { const k = e.target.dataset.e; if (k) { ef[k] = e.target.checked; pinta(); } };
  zona.onclick = e => {
    const g = e.target.closest('[data-g]'); if (g) return golpe(EFECTOS[g.dataset.g]);
    const a = e.target.closest('button')?.dataset.a; if (!a) return;
    if (a === 'nueva') nueva();
    else if (a === 'buena' || a === 'mala') { cuenta[`${a}s`]++; nueva(); }
    else if (a === 'premios') { verPremios = !verPremios; pinta(); }
    else if (a === 'robar') { mano.push(mazo.shift()); robadas++; pinta(); }
    else if (a === 'rebaraja') { mazo = barajar([...mazo, ...mano]); mano = mazo.splice(0, 6); robadas = 0; pinta(); }
  };
  nueva();
}
/** Tabla de probabilidades bajo cada efecto, con las salidas editables. Devuelve un nodo. */
export function panelDisrupcion(L, C, salidas, alCambiar) {
  const d = document.createElement('section');
  const pinta = () => {
    const r = disrupcion(L.lista, salidas), abierto = d.querySelector('details')?.open;
    d.innerHTML = `<h2>Aguante a la disrupción</h2><p class="nota">Probabilidad de tener al menos una salida en tu turno siguiente: una carta que te rehaga la mano. Son 20.000 repartos.</p>
      <div class="tabla"><table><tr><th>El rival usa</th><th class="num">Cartas nuevas</th><th class="num">Tienes salida</th></tr>${Object.entries(EFECTOS).map(([k, e]) => `<tr><td>${e.n}</td><td class="num">${e.mano ? `${e.mano} + 1` : '–'}</td><td class="num"><strong class="${r[k] < 0.5 ? 'mal' : r[k] >= 0.7 ? 'bien' : ''}">${pc(r[k], 0)}</strong></td></tr>`).join('')}</table></div>
      <details ${abierto ? 'open' : ''}><summary><b>Qué cuenta como salida</b><small>${esc(L.lista.filter(x => salidas[x.k]).map(x => x.es || x.nombre).join(', ') || 'Nada marcado')}</small></summary>${L.lista.filter(x => x.c !== 'E').map(x => `<label class="chk"><input type="checkbox" data-s="${esc(x.k)}" ${salidas[x.k] ? 'checked' : ''}> ${x.n} ${esc(x.es || x.nombre)}</label>`).join('')}</details>
      <p class="nota">Cálculo para el principio de la partida: has visto 8 cartas y tienes un Básico en mesa. Sello y Tarjeta Roja suelen llegar más tarde, con menos cartas en la baraja, y ahí el número cambia. No cuenta las habilidades de Pokémon que ya estén en juego.</p>`;
  };
  d.onchange = e => { const k = e.target.dataset.s; if (!k) return; e.stopPropagation(); if (e.target.checked) salidas[k] = comoSalida(C[k]); else delete salidas[k]; pinta(); alCambiar?.(); };
  pinta(); return d;
}
export const rejillaSuelta = (l, C) => rejilla(l.map(x => `1 ${x.k}`).join(','), C).replace(/<figcaption>1<\/figcaption>/g, '');

function resto(L, veces = 40000) {
  const a = L.lista.flatMap((x, i) => Array(x.n).fill(i)), bas = L.lista.map(x => x.basico), c = L.lista.map(x => ({ q: Array(x.n + 1).fill(0), mano: 0, pre: 0 }));
  for (let v = 0; v < veces; v++) {
    do { for (let i = 0; i < 7; i++) { const j = i + Math.floor(Math.random() * (a.length - i)); [a[i], a[j]] = [a[j], a[i]]; } } while (!(bas[a[0]] || bas[a[1]] || bas[a[2]] || bas[a[3]] || bas[a[4]] || bas[a[5]] || bas[a[6]]));
    for (let i = 7; i < 13; i++) { const j = i + Math.floor(Math.random() * (a.length - i)); [a[i], a[j]] = [a[j], a[i]]; }
    const m = {}, p = {}; for (let i = 0; i < 7; i++) m[a[i]] = (m[a[i]] || 0) + 1; for (let i = 7; i < 13; i++) p[a[i]] = (p[a[i]] || 0) + 1;
    for (let i = 0; i < c.length; i++) { const x = m[i] || 0, y = p[i] || 0; if (x) c[i].mano++; if (y) c[i].pre++; c[i].q[L.lista[i].n - x - y]++; }
  }
  return `<div class="tabla"><table><tr><th>Carta</th><th class="num">Mano</th><th class="num">Premio</th><th>Copias en el mazo</th></tr>${L.lista.map((x, i) => `<tr><td>${x.n} ${esc(x.es || x.nombre)}</td><td class="num">${pc(c[i].mano / veces, 0)}</td><td class="num">${pc(c[i].pre / veces, 0)}</td><td>${c[i].q.map((n, k) => [k, n / veces]).filter(y => y[1] >= 0.005).reverse().slice(0, 4).map(([k, p]) => `${k}: ${pc(p, 0)}`).join(' · ')}</td></tr>`).join('')}</table></div>`;
}

async function prob(zona, L, C) {
  const T = await datos('data/textos.json');
  const ops = L.lista.map(x => `<option value="${esc(x.k)}">${esc(x.es || x.nombre)}</option>`).join('');
  zona.innerHTML = `<div class="kpi"><div><strong>${pc(mulligan(L.basicos))}</strong>mulligan</div><div><strong>${L.basicos}</strong>Pokémon Básicos</div></div>
    <div id="arr"></div>
    <h2>Ver juntas varias cartas</h2>
    <label for="c1">Carta A</label><select id="c1">${ops}</select><label for="c2">y carta B</label><select id="c2"><option value="">(ninguna)</option>${ops}</select><label for="c3">y carta C</label><select id="c3"><option value="">(ninguna)</option>${ops}</select>
    <label for="ro">Robos después de la mano inicial</label><input id="ro" type="number" min="0" max="20" value="1" inputmode="numeric">
    <p><button id="co">Simular</button> <strong id="cr" aria-live="polite"></strong></p>
    <h2>Carta por carta</h2><p class="nota">Probabilidad de ver al menos una copia solo con la mano inicial y el robo de turno, sin contar búsquedas ni Partidarios. «Premio» es que haya al menos una copia en los premios.</p>
    <div class="tabla"><table><tr><th>Carta</th><th class="num">Mano</th><th class="num">Turno 1</th><th class="num">Turno 2</th><th class="num">Premio</th></tr>
    ${L.lista.map(x => `<tr><td>${x.n} ${esc(x.es || x.nombre)}</td>${[0, 1, 2].map(r => `<td class="num">${pc(ver(x.n, L.basicos, x.basico, r), 0)}</td>`).join('')}<td class="num">${pc(algunaPremiada(x.n), 0)}</td></tr>`).join('')}</table></div>`;
  const $ = s => zona.querySelector(s);
  $('#arr').replaceWith(panelArranque(L, C, T));
  $('#co').onclick = () => {
    const g = ['#c1', '#c2', '#c3'].map(i => $(i).value).filter(Boolean).map(k => [k]);
    $('#cr').textContent = L.total === 60 ? pc(combo(L.lista, g, Math.min(20, Math.max(0, Number($('#ro').value) || 0)))) : 'Necesito 60 cartas';
  };
}
