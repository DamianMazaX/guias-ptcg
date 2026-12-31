import { esc, datos, pc, fecha, suma, nombre, iconos, opciones, listaMazos, slugDe, mio, guardarMio, textos, hoy, nuevoId, copiar, descargar } from './comun.js';
import { leerLive } from './live.js';
import { identificarVistas } from './analisis.js';
import { elegidos, selectorSprites } from './sprites.js';
import { hayNube } from './nube.js';

const SUB = { '': 'Resumen', live: 'TCG Live', torneos: 'Torneos', partidas: 'Partidas', copia: 'Copia' };
const CANAL = { live: 'TCG Live', presencial: 'Presencial', otro: 'Otro online' };
const TIPO = { local: 'Liga local', challenge: 'League Challenge', cup: 'League Cup', regional: 'Regional', especial: 'Evento especial', internacional: 'Internacional', mundial: 'Mundial', online: 'Torneo online' };
const ESP = { '': 'Partida normal', bye: 'Bye', id: 'Empate pactado', nop: 'El rival no se presentó' };
const CAUSA = { mano: 'Mano muerta', premios: 'Cartas clave en premios', error: 'Error mío', cruce: 'Mal enfrentamiento', suerte: 'Monedas o suerte', tiempo: 'Falta de tiempo', lista: 'Me faltó una carta en la lista' };

// ---------- Cálculos ----------
export function resultado(p) {
  if (p.esp) return p.esp === 'id' ? 'E' : 'V';
  const v = p.juegos.filter(j => j.r === 'V').length, d = p.juegos.filter(j => j.r === 'D').length;
  return v > d ? 'V' : d > v ? 'D' : 'E';
}
const cont = () => [0, 0, 0], mete = (r, x) => { r['VDE'.indexOf(x)]++; return r; };
const wr = r => (r[0] + r[1] ? r[0] / (r[0] + r[1]) : null);
const pw = r => (wr(r) === null ? '<span class="poco">–</span>' : `<strong class="${suma(r) < 5 ? 'poco' : wr(r) >= 0.53 ? 'bien' : wr(r) <= 0.47 ? 'mal' : ''}">${pc(wr(r), 0)}</strong>`);
const record = l => l.reduce((r, p) => mete(r, resultado(p)), cont());
const orden = (a, b) => (b.fecha + (b.ts || '')).localeCompare(a.fecha + (a.ts || ''));
const agrupa = (l, f) => { const g = {}; for (const x of l) (g[f(x)] ??= []).push(x); return Object.entries(g).sort((a, b) => b[1].length - a[1].length); };
const T = id => mio.torneos.find(t => t.id === id);
const version = id => mio.mazos.find(m => m.id === id)?.nombre;
const tabla = (cab, filas) => `<div class="tabla"><table><tr>${cab.map((c, i) => `<th class="${i ? 'num' : ''}">${c}</th>`).join('')}</tr>${filas.map(f => `<tr>${f.map((c, i) => `<td class="${i ? 'num' : ''}">${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
const marca = r => `<span class="res r${r}">${{ V: 'Victoria', D: 'Derrota', E: 'Empate' }[r]}</span>`;

const filaP = (p, z) => `<a class="fila" href="#/diario/partida/${esc(p.id)}">${elegidos(p.ri, z[p.rival])}<div><b>${p.esp && !p.rival ? ESP[p.esp] : `contra ${esc(nombre(z, p.rival) || 'rival sin apuntar')}`}</b><small>${esc(nombre(z, p.mazo))} · ${fecha(p.fecha)}${T(p.torneo) ? ` · ${esc(T(p.torneo).nombre)}` : ''}${p.ronda ? `, ronda ${esc(p.ronda)}` : ''}</small></div><div class="num">${marca(resultado(p))}<small>${p.esp ? '' : p.juegos.map(j => j.r).join('')}</small></div></a>`;

// ---------- Rutas ----------
export async function diario(resto, q) {
  const [s, id] = resto.split('/'), z = await datos('data/mazos.json');
  const f = { partida, torneo, editar, nueva: editar }[s];
  if (f) return f(id, q, z);
  const sub = Object.hasOwn(SUB, s) ? s : '';
  const r = await { '': resumen, live, torneos, partidas, copia }[sub](z, q);
  const cab = `<h1>Diario</h1><div class="seg">${Object.entries(SUB).map(([k, n]) => `<a href="#/diario${k ? `/${k}` : ''}" ${k === sub ? 'aria-current="true"' : ''}>${n}</a>`).join('')}</div>`;
  return { h: cab + r.h, al: r.al };
}

// ---------- Resumen ----------
async function resumen(z, q) {
  if (!mio.partidas.length) return { h: `<p>Aquí verás tus estadísticas en cuanto apuntes partidas.</p><p><a class="bot" href="#/diario/live">Pegar un registro de TCG Live</a></p><p><a class="bot" href="#/diario/nueva">Apuntar una partida a mano</a></p><p class="nota">Todo se guarda en este navegador. Nadie más lo ve, y para llevarlo a otro dispositivo se usa la pestaña Copia.</p>` };
  const f = { c: q.get('c') || '', m: q.get('m') || '', d: q.get('d') || '', v: q.get('v') || '' };
  const desde = f.d ? new Date(Date.now() - f.d * 864e5).toISOString().slice(0, 10) : '';
  const base = [...mio.partidas].sort(orden).filter(p => (!f.c || p.canal === f.c) && (!f.m || p.mazo === f.m) && (!f.v || p.version === f.v) && p.fecha >= desde);
  const l = base.filter(p => !p.esp), todos = Object.fromEntries(agrupa(mio.partidas.filter(p => p.mazo), p => p.mazo).map(([m]) => [m, nombre(z, m)]));
  const vers = Object.fromEntries(mio.mazos.filter(m => mio.partidas.some(p => p.version === m.id)).map(m => [m.id, m.nombre]));
  const filtros = `<form class="filtros"><select name="m" aria-label="Mazo"><option value="">Todos mis mazos</option>${opciones(todos, f.m)}</select><select name="c" aria-label="Dónde"><option value="">En cualquier sitio</option>${opciones(CANAL, f.c)}</select><select name="d" aria-label="Periodo"><option value="">Desde siempre</option>${opciones({ 7: 'Últimos 7 días', 30: 'Últimos 30 días', 90: 'Últimos 90 días' }, f.d)}</select>${Object.keys(vers).length ? `<select name="v" aria-label="Versión"><option value="">Todas las versiones</option>${opciones(vers, f.v)}</select>` : ''}</form>`;
  const al = v => { v.querySelector('.filtros').onchange = e => { const s = new URLSearchParams([...new FormData(e.currentTarget)].filter(x => x[1])); location.hash = `#/diario?${s}`; }; };
  const nuevo = '<p><a class="bot" href="#/diario/nueva">Apuntar partida</a><a class="bot" href="#/diario/live">Pegar registro de Live</a></p>';
  if (!l.length) return { h: `${filtros}${nuevo}<p>No hay partidas con estos filtros.</p>`, al };

  const juegos = l.flatMap(p => p.juegos.map(j => ({ ...j, p })));
  const rec = record(l), jr = juegos.reduce((r, j) => mete(r, j.r), cont());
  const sal = q2 => juegos.filter(j => j.sale === q2).reduce((r, j) => mete(r, j.r), cont());
  const res = l.map(resultado); let racha = 1; while (racha < res.length && res[racha] === res[0]) racha++;
  let mejor = 0, act = 0; for (const x of [...res].reverse()) { act = x === 'V' ? act + 1 : 0; mejor = Math.max(mejor, act); }
  const kpi = (n, t) => `<div><strong>${n}</strong>${t}</div>`, pk = r => (wr(r) === null ? '–' : pc(wr(r), 0));

  // Enfrentamientos frente a la media online de los mismos mazos
  const mios = [...new Set(l.map(p => p.mazo))].filter(m => z[m]);
  const fichas = Object.fromEntries(await Promise.all(mios.map(async m => [m, await datos(`data/m/${encodeURIComponent(m)}.json`).catch(() => null)])));
  const media = ps => { let a = 0, n = 0; for (const p of ps) { const r = fichas[p.mazo]?.cruces?.online30?.[p.rival]; if (r && suma(r) >= 30 && r[0] + r[1]) { a += r[0] / (r[0] + r[1]); n++; } } return n ? a / n : null; };
  const cruces = agrupa(l.filter(p => p.rival), p => p.rival);
  const M = (await datos('data/meta.json')).ventanas.online14;
  const practicar = M.mazos.filter(d => d.id !== 'other' && d.id !== 'otros').slice(0, 12).map(d => ({ d, r: record(l.filter(p => p.rival === d.id)) })).filter(x => suma(x.r) < 5 || wr(x.r) < 0.45).slice(0, 5);
  const causas = agrupa(l.filter(p => resultado(p) === 'D').flatMap(p => (p.causas || []).map(c => ({ c }))), x => x.c), perd = l.filter(p => resultado(p) === 'D').length;
  const lv = l.filter(p => p.live), med = g => lv.length ? (lv.reduce((s, p) => s + g(p.live), 0) / lv.length).toFixed(1).replace('.', ',') : '–';
  const conMull = lv.filter(p => p.live.mull[0] > 0), sinMull = lv.filter(p => !p.live.mull[0]);
  const corte = (t, g, nom) => { const x = agrupa(l, g).filter(([k]) => k && k !== 'undefined'); return x.length > 1 || t === 'Mis mazos' ? `<h2>${t}</h2>${tabla(['', 'V-D-E', 'Victorias'], x.map(([k, ps]) => [nom(k), record(ps).join('-'), pw(record(ps))]))}` : ''; };
  const versiones = agrupa(l.filter(p => version(p.version)), p => p.version);
  return { al, h: `${filtros}${nuevo}
    <div class="kpi">${kpi(l.length, 'partidas')}${kpi(pk(rec), `victorias (${rec.join('-')})`)}${kpi(pk(jr), `juegos ganados (${jr.join('-')})`)}${kpi(pk(sal('yo')), `empezando yo (${suma(sal('yo'))})`)}${kpi(pk(sal('rival')), `empezando el rival (${suma(sal('rival'))})`)}${kpi(`${racha}`, `${{ V: 'victorias', D: 'derrotas', E: 'empates' }[res[0]]} seguidas ahora`)}${kpi(mejor, 'mejor racha')}</div>
    <p class="nota">Los empates no cuentan en los porcentajes. Byes, empates pactados y rivales ausentes quedan fuera.</p>
    ${grafica([...l].reverse())}
    <h2>Enfrentamientos</h2><p class="nota">«Media» es lo que gana tu mazo en ese cruce en los torneos online de 30 días, si hay 30 partidas o más. En gris, menos de 5 partidas tuyas.</p>
    ${tabla(['Rival', 'V-D-E', 'Tú', 'Media', '1.º / 2.º'], cruces.map(([k, ps]) => { const m = media(ps), s = x => ps.flatMap(p => p.juegos).filter(j => j.sale === x).reduce((r, j) => mete(r, j.r), cont()); return [esc(nombre(z, k)), record(ps).join('-'), pw(record(ps)), m === null ? '–' : pc(m, 0), `${pk(s('yo'))} / ${pk(s('rival'))}`]; }))}
    ${practicar.length ? `<h2>Qué practicar</h2><p class="nota">Mazos frecuentes en el meta online que apenas has jugado o que se te resisten.</p><ul>${practicar.map(({ d, r }) => `<li><b>${esc(nombre(z, d.id))}</b>, ${pc(d.n / M.jugadores)} del meta: ${suma(r) ? `llevas ${r.join('-')}` : 'aún no lo has jugado'}.</li>`).join('')}</ul>` : ''}
    ${perd ? `<h2>Por qué pierdo</h2>${causas.length ? tabla(['Motivo', 'Derrotas', 'Del total'], causas.map(([c, x]) => [CAUSA[c] || esc(c), x.length, pc(x.length / perd, 0)])) : '<p class="nota">Marca el motivo al apuntar cada derrota y aquí verás qué se repite.</p>'}` : ''}
    ${lv.length ? `<h2>Datos de TCG Live</h2><div class="kpi">${kpi(lv.length, 'registros')}${kpi(med(x => x.turnos), 'turnos por partida, entre los dos')}${kpi(med(x => x.mull[0]), 'mulligans tuyos por partida')}${kpi(med(x => x.mull[1]), 'mulligans del rival')}${kpi(med(x => x.premios[0]), 'premios que coges')}${kpi(med(x => x.premios[1]), 'premios que te cogen')}${kpi(pk(record(conMull)), `victorias con mulligan (${conMull.length})`)}${kpi(pk(record(sinMull)), `victorias sin mulligan (${sinMull.length})`)}${kpi(pc(lv.filter(p => p.live.motivo === 'rendición').length / lv.length, 0), 'acaban en rendición')}</div>` : ''}
    ${corte('Mis mazos', p => p.mazo, k => esc(nombre(z, k)))}
    ${versiones.length ? `<h2>Versiones de lista</h2>${tabla(['', 'V-D-E', 'Victorias'], versiones.map(([k, ps]) => [esc(version(k)), record(ps).join('-'), pw(record(ps))]))}` : ''}
    ${corte('Dónde juego', p => p.canal, k => CANAL[k] || esc(k))}${corte('Tipo de torneo', p => T(p.torneo)?.tipo || '', k => TIPO[k] || esc(k))}
    ${corte('Día de la semana', p => (new Date(`${p.fecha}T12:00`).getDay() + 6) % 7, k => ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'][k])}
    <h2>Últimas partidas</h2>${base.slice(0, 8).map(p => filaP(p, z)).join('')}<p><a href="#/diario/partidas">Ver todas</a></p>` };
}

function grafica(l) { // media móvil de 10 partidas
  const n = 10, x = l.filter(p => resultado(p) !== 'E').map(p => (resultado(p) === 'V' ? 1 : 0)); if (x.length < n + 2) return '';
  const s = x.slice(n - 1).map((_, i) => x.slice(i, i + n).reduce((a, b) => a + b, 0) / n), W = 320, H = 90, px = i => 30 + i * (W - 60) / (s.length - 1), py = v => 8 + (1 - v) * (H - 16), u = s.at(-1);
  return `<h2>Forma reciente</h2><p class="nota">Victorias en cada tramo de ${n} partidas. La línea discontinua es el 50 %.</p><svg class="graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="Últimas ${n} partidas: ${pc(u, 0)} de victorias"><line x1="30" x2="${W - 30}" y1="${py(0.5)}" y2="${py(0.5)}" stroke="var(--t2)" stroke-dasharray="3 4" stroke-width="1"/><text x="0" y="${py(0.5) + 4}">50 %</text><polyline fill="none" stroke="var(--a)" stroke-width="2" stroke-linejoin="round" points="${s.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(' ')}"/><circle cx="${px(s.length - 1)}" cy="${py(u)}" r="4" fill="var(--a)"/><text x="${W - 24}" y="${py(u) + 4}">${pc(u, 0).replace(' ', '')}</text></svg>`;
}

// ---------- TCG Live ----------
async function live(z) {
  const l = mio.partidas.filter(p => p.live).sort(orden);
  const h = `<p class="nota">Al terminar una partida en Pokémon TCG Live, copia el registro de combate y pégalo aquí. Funciona en inglés y en español; puedes corregir cualquier dato antes de guardar.</p>
    <label for="log">Registro de combate</label><textarea id="log" spellcheck="false" placeholder="Preparación…"></textarea><p><button class="pri" id="leer">Leer registro</button><a class="bot" href="#/diario/nueva?canal=live">Apuntar sin registro</a></p><div id="prev" aria-live="polite"></div>
    <h2>Partidas de Live</h2>${agrupa(l, p => p.fecha).sort((a, b) => b[0].localeCompare(a[0])).map(([d, ps]) => `<h3>${fecha(d)} <small>${record(ps).join('-')}</small></h3>${ps.map(p => filaP(p, z)).join('')}`).join('') || '<p>Todavía no hay ninguna.</p>'}`;
  return { h, al: v => {
    const $ = s => v.querySelector(s);
    $('#leer').onclick = async () => {
      const txt = $('#log').value, R = leerLive(txt), prev = $('#prev');
      if (!R) { prev.innerHTML = '<p class="mal">No parece un registro completo de TCG Live en inglés o español. Copia también la parte de «Preparación».</p>'; return; }
      const huella = String([...txt.trim()].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7));
      const [N, C] = await Promise.all([datos('data/nucleos.json'), datos('data/cartas.json')]);
      const conocido = R.jugadores.findIndex(j => (mio.ajustes.nombres || []).includes(j));
      const pinta = yo => {
        const el = 1 - yo, arq = i => identificarVistas(Object.keys(R.vistos[i]), N, C)[0]?.id || '';
        const gana = R.ganador === null ? '' : R.ganador === yo ? 'V' : 'D';
        prev.innerHTML = `${mio.partidas.some(p => p.live?.huella === huella) ? '<p class="mal">Este registro ya lo guardaste.</p>' : ''}
          <h2>Comprueba los datos</h2>
          <label for="yo">Tú eres</label><select id="yo">${R.jugadores.map((j, i) => `<option value="${i}" ${i === yo ? 'selected' : ''}>${esc(j)}</option>`).join('')}</select>
          <div class="kpi"><div><strong>${gana ? { V: 'Victoria', D: 'Derrota' }[gana] : 'Sin final'}</strong>${esc(R.motivo ? `por ${R.motivo}` : 'resultado')}</div><div><strong>${R.primero === yo ? 'Tú' : 'El rival'}</strong>empezó</div><div><strong>${R.turnos.length}</strong>turnos</div><div><strong>${R.premios[yo]}-${R.premios[el]}</strong>premios</div><div><strong>${R.mulligans[yo]}-${R.mulligans[el]}</strong>mulligans</div></div>
          ${formulario({ canal: 'live', fecha: hoy(), mazo: arq(yo), rival: arq(el), bo: 1, juegos: [{ r: gana, sale: R.primero === yo ? 'yo' : 'rival' }], version: mio.mazos.find(m => m.arq === arq(yo))?.id }, z)}`;
        $('#yo').onchange = e => pinta(Number(e.target.value));
        conectarForm(v, z, {}, async p => {
          p.live = { huella, turnos: R.turnos.length, mull: [R.mulligans[yo], R.mulligans[el]], premios: [R.premios[yo], R.premios[el]], dano: [R.dano[yo], R.dano[el]], motivo: R.motivo, yo };
          await textos.poner(`log-${p.id}`, txt);
          mio.ajustes.nombres = [...new Set([...(mio.ajustes.nombres || []).filter(n => n !== R.jugadores[el]), R.jugadores[yo]])];
        });
        prev.scrollIntoView({ block: 'start' });
      };
      pinta(conocido >= 0 ? conocido : R.yo ?? 0);
    };
  } };
}

// ---------- Formulario de partida ----------
function formulario(p, z) {
  const j = i => p.juegos?.[i] || {};
  return `${listaMazos(z)}<form id="fp" class="form">
    <div class="dos"><div><label>Fecha<input type="date" name="fecha" value="${esc(p.fecha || hoy())}" required></label></div><div><label>Dónde<select name="canal">${opciones(CANAL, p.canal || 'presencial')}</select></label></div></div>
    <div class="dos"><div><label>Torneo<select name="torneo"><option value="">Partida suelta</option>${opciones(Object.fromEntries(mio.torneos.map(t => [t.id, t.nombre])), p.torneo)}</select></label></div><div><label>Ronda<input name="ronda" value="${esc(p.ronda)}" maxlength="12" placeholder="1, Top 8…"></label></div></div>
    <label>Mi mazo<input name="mazo" list="dl-mazos" value="${esc(p.mazo ? nombre(z, p.mazo) : '')}" required autocomplete="off"></label>
    ${mio.mazos.length ? `<label>Versión de mi lista<select name="version"><option value="">Sin indicar</option>${opciones(Object.fromEntries(mio.mazos.map(m => [m.id, m.nombre])), p.version)}</select></label>` : ''}
    <label>Mazo rival<input name="rival" list="dl-mazos" value="${esc(p.rival ? nombre(z, p.rival) : '')}" autocomplete="off"></label><div id="spr"></div>
    <label>Tipo<select name="esp">${opciones(ESP, p.esp)}</select></label>
    <fieldset><legend>Resultado <select name="bo" aria-label="Formato">${opciones({ 1: 'Al mejor de 1', 3: 'Al mejor de 3' }, p.bo || 3)}</select></legend>
      ${[0, 1, 2].map(i => `<div class="juego" data-i="${i}"><b>J${i + 1}</b><select name="r${i}" aria-label="Resultado del juego ${i + 1}">${opciones({ '': 'Sin jugar', V: 'Victoria', D: 'Derrota', E: 'Empate' }, j(i).r)}</select><select name="s${i}" aria-label="Quién empieza el juego ${i + 1}">${opciones({ '': '¿Quién empieza?', yo: 'Empiezo yo', rival: 'Empieza el rival' }, j(i).sale)}</select></div>`).join('')}</fieldset>
    <fieldset><legend>Si perdiste, ¿por qué?</legend>${Object.entries(CAUSA).map(([k, n]) => `<label class="chk"><input type="checkbox" name="causas" value="${k}" ${(p.causas || []).includes(k) ? 'checked' : ''}> ${n}</label>`).join('')}</fieldset>
    <label>Notas<textarea name="notas" class="corta">${esc(p.notas)}</textarea></label>
    <p class="mal" id="ferr"></p><p><button class="pri">Guardar partida</button></p></form>`;
}
function conectarForm(v, z, p, antes) {
  const f = v.querySelector('#fp'), ver = () => { f.querySelectorAll('.juego').forEach(d => { d.hidden = !!f.esp.value || Number(d.dataset.i) >= Number(f.bo.value); }); };
  f.bo.onchange = f.esp.onchange = ver; ver();
  const S = selectorSprites(f.querySelector('#spr'), p.ri), sug = () => S.sugiere(z[slugDe(z, f.rival.value)]?.i); f.rival.oninput = sug; sug();
  f.onsubmit = async e => {
    e.preventDefault();
    const d = new FormData(f), bo = Number(d.get('bo')), err = f.querySelector('#ferr'), esp = d.get('esp');
    const juegos = esp ? [] : [0, 1, 2].slice(0, bo).map(i => ({ r: d.get(`r${i}`), sale: d.get(`s${i}`) })).filter(j => j.r);
    if (!esp && !juegos.length) { err.textContent = 'Falta el resultado del primer juego.'; return; }
    if (!esp && !d.get('rival').trim()) { err.textContent = 'Falta el mazo rival.'; return; }
    const n = { ...p, id: p.id || nuevoId(), ts: p.ts || new Date().toISOString(), fecha: d.get('fecha'), canal: d.get('canal'), torneo: d.get('torneo'), ronda: d.get('ronda').trim(), mazo: slugDe(z, d.get('mazo')), version: d.get('version') || '', rival: slugDe(z, d.get('rival')), ri: S.valor(), esp, bo, juegos, causas: d.getAll('causas'), notas: d.get('notas').trim() };
    try { await antes?.(n); } catch { err.textContent = 'El navegador no ha dejado guardar el registro (¿modo privado?).'; return; }
    mio.partidas = [...mio.partidas.filter(x => x.id !== n.id), n];
    if (guardarMio()) { const a = n.torneo ? `#/diario/torneo/${n.torneo}` : `#/diario/partida/${n.id}`; location.hash = a; }
  };
}
async function editar(id, q, z) {
  const viejo = mio.partidas.find(p => p.id === id), t = T(q.get('t')), ult = [...mio.partidas].sort(orden)[0];
  const rondas = t ? mio.partidas.filter(p => p.torneo === t.id).length : 0;
  const p = viejo || { fecha: t?.fecha || hoy(), canal: t ? (t.tipo === 'online' ? 'otro' : 'presencial') : q.get('canal') || ult?.canal, torneo: t?.id, ronda: t ? String(rondas + 1) : '', mazo: t?.mazo || ult?.mazo, version: t?.version || (t ? '' : ult?.version), bo: q.get('canal') === 'live' ? 1 : 3 };
  return { h: `<h1>${viejo ? 'Editar partida' : 'Apuntar partida'}</h1>${formulario(p, z)}`, al: v => conectarForm(v, z, viejo || {}) };
}

// ---------- Detalle de partida ----------
async function partida(id, _, z) {
  const p = mio.partidas.find(x => x.id === id); if (!p) throw new Error('Esa partida no está en este navegador.');
  const log = p.live && await textos.leer(`log-${id}`).catch(() => null), R = log && leerLive(log), t = T(p.torneo), yo = p.live?.yo ?? 0;
  return { h: `<h1>${esc(nombre(z, p.mazo))} contra ${esc(nombre(z, p.rival) || ESP[p.esp] || 'rival sin apuntar')}</h1><p>${marca(resultado(p))} <span class="nota">${fecha(p.fecha)} · ${CANAL[p.canal] || ''}${t ? ` · <a href="#/diario/torneo/${esc(t.id)}">${esc(t.nombre)}</a>` : ''}${p.ronda ? `, ronda ${esc(p.ronda)}` : ''}</span></p>
    ${p.juegos.length ? tabla(['Juego', 'Resultado', 'Empezó'], p.juegos.map((j, i) => [i + 1, { V: 'Victoria', D: 'Derrota', E: 'Empate' }[j.r], { yo: 'Yo', rival: 'El rival' }[j.sale] || '–'])) : ''}
    ${version(p.version) ? `<p>Lista: ${esc(version(p.version))}</p>` : ''}${p.causas?.length ? `<p>Motivo: ${p.causas.map(c => CAUSA[c] || esc(c)).join(', ')}.</p>` : ''}${p.notas ? `<h2>Notas</h2><p class="notas">${esc(p.notas)}</p>` : ''}
    ${R ? `<h2>Turno a turno</h2><p class="nota">Los números son los premios que os quedan a ti y al rival al acabar cada turno.</p>${R.turnos.map((x, i) => `<details class="${x.p === yo ? 'mio' : ''}"><summary>Turno ${i + 1}, ${x.p === yo ? 'tú' : 'rival'} <span class="num">${x.premios[yo]}-${x.premios[1 - yo]}</span><small>${esc(x.acciones.filter(a => a.tipo === 'ataque' || a.tipo === 'premio' || a.tipo === 'ko').map(a => (a.p === x.p ? a.txt : `${a.p === yo ? 'Tú' : 'Rival'}: ${a.txt.toLowerCase().slice(0, 1)}${a.txt.slice(1)}`)).join(' · ') || 'Sin ataque')}</small></summary><ul>${x.acciones.map(a => `<li>${a.p === x.p ? '' : `<small>${a.p === yo ? 'Tú' : 'Rival'}:</small> `}${esc(a.txt)}</li>`).join('')}</ul></details>`).join('')}
      <h2>Cartas vistas del rival</h2><p>${esc(Object.keys(R.vistos[1 - yo]).join(', '))}.</p>` : ''}
    <p><a class="bot" href="#/diario/editar/${esc(id)}">Editar</a><button id="del">Borrar partida</button></p>`,
  al: v => { v.querySelector('#del').onclick = async () => { if (!confirm('¿Borrar esta partida? No se puede deshacer.')) return; mio.partidas = mio.partidas.filter(x => x.id !== id); guardarMio(); await textos.quitar(`log-${id}`).catch(() => {}); location.hash = '#/diario/partidas'; }; } };
}

// ---------- Torneos ----------
async function torneos(z, q) {
  const e = T(q.get('e')), f = q.get('f') || '', l = [...mio.torneos].sort((a, b) => b.fecha.localeCompare(a.fecha)).filter(t => !f || t.tipo === f);
  const usados = Object.fromEntries(Object.entries(TIPO).filter(([k]) => mio.torneos.some(t => t.tipo === k)));
  return { h: `<details ${e || !mio.torneos.length ? 'open' : ''}><summary><b>${e ? 'Editar torneo' : 'Nuevo torneo'}</b></summary>${listaMazos(z)}<form id="ft" class="form">
      <label>Nombre<input name="nombre" value="${esc(e?.nombre)}" required maxlength="80" placeholder="Regional de Sevilla"></label><div id="spr"></div>
      <div class="dos"><div><label>Fecha<input type="date" name="fecha" value="${esc(e?.fecha || hoy())}" required></label></div><div><label>Tipo<select name="tipo">${opciones(TIPO, e?.tipo || 'cup')}</select></label></div></div>
      <label>Mazo<input name="mazo" list="dl-mazos" value="${esc(e?.mazo ? nombre(z, e.mazo) : '')}" autocomplete="off"></label>
      ${mio.mazos.length ? `<label>Versión de mi lista<select name="version"><option value="">Sin indicar</option>${opciones(Object.fromEntries(mio.mazos.map(m => [m.id, m.nombre])), e?.version)}</select></label>` : ''}
      <div class="dos"><div><label>Puesto final<input name="puesto" type="number" min="1" inputmode="numeric" value="${esc(e?.puesto)}"></label></div><div><label>Jugadores<input name="jug" type="number" min="2" inputmode="numeric" value="${esc(e?.jug)}"></label></div></div>
      <label>Notas<textarea name="notas" class="corta">${esc(e?.notas)}</textarea></label><p><button class="pri">Guardar torneo</button></p></form></details>
    ${Object.keys(usados).length > 1 ? `<div class="seg"><a href="#/diario/torneos" ${f ? '' : 'aria-current="true"'}>Todos</a>${Object.entries(usados).map(([k, n]) => `<a href="#/diario/torneos?f=${k}" ${k === f ? 'aria-current="true"' : ''}>${n}</a>`).join('')}</div>` : ''}
    ${l.map(t => { const ps = mio.partidas.filter(p => p.torneo === t.id); return `<a class="fila" href="#/diario/torneo/${esc(t.id)}">${elegidos(t.i, z[t.mazo])}<div><b>${esc(t.nombre)}</b><small>${fecha(t.fecha)} · ${TIPO[t.tipo] || ''}${t.puesto ? ` · ${esc(t.puesto)}.º${t.jug ? ` de ${esc(t.jug)}` : ''}` : ''}</small></div><div class="num"><strong>${record(ps).join('-')}</strong>${t.curso ? `<small>R${esc(t.curso.ronda)} en juego</small>` : ''}</div></a>`; }).join('')}`,
  al: v => { const ft = v.querySelector('#ft'), S = selectorSprites(v.querySelector('#spr'), e?.i), sug = () => S.sugiere(z[slugDe(z, ft.mazo.value)]?.i); ft.mazo.oninput = sug; sug(); ft.onsubmit = ev => {
    ev.preventDefault(); const d = Object.fromEntries(new FormData(ev.target)), n = { ...e, ...d, id: e?.id || nuevoId(), nombre: d.nombre.trim(), mazo: slugDe(z, d.mazo), i: S.valor() };
    mio.torneos = [...mio.torneos.filter(t => t.id !== n.id), n]; if (guardarMio()) location.hash = `#/diario/torneo/${n.id}`;
  }; } };
}
async function torneo(id, _, z) {
  const t = T(id); if (!t) throw new Error('Ese torneo no está en este navegador.');
  const ps = mio.partidas.filter(p => p.torneo === id).sort((a, b) => (a.ts || '').localeCompare(b.ts || '')), r = record(ps);
  const texto = `${t.nombre} (${fecha(t.fecha)})\n${t.mazo ? `${nombre(z, t.mazo)} · ` : ''}${r.join('-')}${t.puesto ? ` · ${t.puesto}.º${t.jug ? ` de ${t.jug}` : ''}` : ''}\n\n${ps.map(p => `R${p.ronda || '?'} ${p.esp ? ESP[p.esp] : `${p.juegos.map(j => j.r).join('')} ${nombre(z, p.rival)}`}`).join('\n')}`;
  return { h: `<div class="cabt">${elegidos(t.i, z[t.mazo])}<h1>${esc(t.nombre)}</h1></div><p class="nota">${fecha(t.fecha)} · ${TIPO[t.tipo] || ''}${t.puesto ? ` · ${esc(t.puesto)}.º${t.jug ? ` de ${esc(t.jug)}` : ''}` : ''}</p>
    <div class="kpi"><div><strong>${r.join('-')}</strong>${esc(t.mazo ? nombre(z, t.mazo) : 'mazo sin decidir')}</div><div><strong>${r[0] * 3 + r[2]}</strong>puntos</div></div>
    <p>${t.tipo !== 'online' && t.mazo ? `<a class="bot" href="#/fichas/${encodeURIComponent(t.mazo)}?t=${encodeURIComponent(id)}">Fichas por rival</a>` : ''}<a class="bot" href="#/empate?t=${encodeURIComponent(id)}">¿Puedo empatar?</a><button id="comp">Compartir</button></p>
    <div id="ronda"></div>${ps.length ? '<h2>Rondas</h2>' : ''}
    ${ps.map(p => `<a class="ronda r${resultado(p)}" href="#/diario/partida/${esc(p.id)}"><b>${esc(p.ronda || '–')}</b>${elegidos(p.ri, z[p.rival])}<span>${esc(p.esp ? ESP[p.esp] : nombre(z, p.rival) || 'Rival sin apuntar')}${p.notas ? `<small>${esc(p.notas)}</small>` : ''}</span><strong>${p.esp ? '' : p.juegos.map(j => j.r).join('')}</strong></a>`).join('')}
    ${t.notas ? `<h2>Notas</h2><p class="notas">${esc(t.notas)}</p>` : ''}
    <p style="margin-top:24px"><a class="bot" href="#/diario/torneos?e=${esc(id)}">Editar torneo</a><button id="del">Borrar torneo</button></p>`,
  al: v => {
    rondaEnJuego(v.querySelector('#ronda'), t, ps, z);
    v.querySelector('#comp').onclick = async e => { const b = e.target; if (navigator.share) { try { await navigator.share({ title: t.nombre, text: texto }); } catch { /* cancelado */ } } else copiar(texto, b); };
    v.querySelector('#del').onclick = () => { if (!confirm('¿Borrar el torneo? Sus partidas se conservan como sueltas.')) return; mio.torneos = mio.torneos.filter(x => x.id !== id); mio.partidas.forEach(p => { if (p.torneo === id) p.torneo = ''; }); guardarMio(); location.hash = '#/diario/torneos'; };
  } };
}
async function partidas(z, q) {
  const b = (q.get('b') || '').toLowerCase(), l = [...mio.partidas].sort(orden).filter(p => !b || [nombre(z, p.mazo), nombre(z, p.rival), T(p.torneo)?.nombre, p.notas].some(x => (x || '').toLowerCase().includes(b)));
  return { h: `<p><a class="bot" href="#/diario/nueva">Apuntar partida</a></p><form id="fb"><label>Buscar por mazo, torneo o nota<input name="b" type="search" value="${esc(q.get('b'))}"></label></form><p class="nota">${l.length} partidas</p>${l.slice(0, 300).map(p => filaP(p, z)).join('')}`,
    al: v => { v.querySelector('#fb').onsubmit = e => { e.preventDefault(); location.hash = `#/diario/partidas?b=${encodeURIComponent(e.target.b.value)}`; }; } };
}

// ---------- Ronda en juego ----------
// Se guarda a cada toque en t.curso; al cerrarla pasa a ser una partida normal.
async function rondaEnJuego(d, t, ps, z) {
  const M = await datos('data/meta.json').catch(() => null); if (!d.isConnected) return;
  const top = (M?.ventanas[t.tipo === 'online' ? 'online14' : 'presencial'].mazos || []).filter(m => !['other', 'otros'].includes(m.id)).slice(0, 12).map(m => m.id);
  const sig = () => { const n = Math.max(0, ...ps.map(p => parseInt(p.ronda, 10) || 0)); return String(Math.max(n, ps.length) + 1); };
  const guarda = () => { mio.torneos = mio.torneos.map(x => (x.id === t.id ? t : x)); return guardarMio(); };
  if (!t.curso) {
    d.innerHTML = `<p><button class="pri" id="emp">Empezar ronda ${sig()}</button><a class="bot" href="#/diario/nueva?t=${esc(t.id)}">Añadir a posteriori</a></p>`;
    d.querySelector('#emp').onclick = () => { t.curso = { ronda: sig(), rival: '', ri: [], bo: Number(t.bo) || 3, juegos: [{}, {}, {}], notas: '', ts: new Date().toISOString() }; if (guarda()) rondaEnJuego(d, t, ps, z); };
    return;
  }
  const c = t.curso;
  d.innerHTML = `<form class="enjuego form">${listaMazos(z)}<h2>Ronda <input name="ronda" value="${esc(c.ronda)}" maxlength="12" aria-label="Número de ronda"> en juego</h2><div class="cara" id="cara"></div>
    <div class="rapidos">${top.map(k => `<button type="button" data-m="${esc(k)}" title="${esc(nombre(z, k))}" aria-label="${esc(nombre(z, k))}">${iconos(z[k])}</button>`).join('')}</div>
    <label>Mazo rival<input name="rival" list="dl-mazos" autocomplete="off" value="${esc(c.rival ? nombre(z, c.rival) : '')}" placeholder="Toca un sprite o escribe"></label><div id="spr"></div>
    <label>Formato<select name="bo">${opciones({ 1: 'Al mejor de 1', 3: 'Al mejor de 3' }, c.bo)}</select></label><div id="js"></div>
    <label>Qué va pasando<textarea name="notas" class="corta" placeholder="Salgo segundo, mulligan del rival, Blaziken premiado…">${esc(c.notas)}</textarea></label>
    <p class="mal" id="er" role="alert"></p><p><button class="pri">Cerrar ronda</button><button type="button" id="empate">Empate pactado</button><button type="button" id="bye">Bye</button><button type="button" id="quita">Descartar</button></p></form>`;
  const f = d.querySelector('form'), $ = s => d.querySelector(s);
  const S = selectorSprites($('#spr'), c.ri, i => { c.ri = i; guarda(); cara(); });
  const cara = () => { S.sugiere(z[c.rival]?.i); const g = x => c.juegos.slice(0, c.bo).filter(j => j.r === x).length; $('#cara').innerHTML = `<div>${elegidos(t.i, z[t.mazo])}<small>Tú</small></div><strong>${g('V')}-${g('D')}${g('E') ? `-${g('E')}` : ''}</strong><div>${elegidos(c.ri, z[c.rival])}<small>${esc(nombre(z, c.rival) || 'Rival')}</small></div>`; d.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === c.rival)); };
  const juegos = () => {
    const sobra = i => c.bo === 3 && i === 2 && c.juegos[0].r && c.juegos[0].r === c.juegos[1].r && c.juegos[0].r !== 'E' && !c.juegos[2].r;
    $('#js').innerHTML = [0, 1, 2].slice(0, c.bo).filter(i => !sobra(i)).map(i => `<div class="jg"><b>Juego ${i + 1}</b><div>${Object.entries({ V: 'Gano', D: 'Pierdo', E: 'Empate' }).map(([k, n]) => `<button type="button" class="b${k}" data-j="${i}" data-r="${k}" aria-pressed="${c.juegos[i].r === k}">${n}</button>`).join('')}</div><div>${Object.entries({ yo: 'Salgo primero', rival: 'Sale el rival' }).map(([k, n]) => `<button type="button" data-j="${i}" data-s="${k}" aria-pressed="${c.juegos[i].sale === k}">${n}</button>`).join('')}</div></div>`).join('');
  };
  $('#js').onclick = e => { const b = e.target.closest('[data-j]'); if (!b) return; const j = c.juegos[b.dataset.j]; if (b.dataset.r) j.r = j.r === b.dataset.r ? '' : b.dataset.r; else j.sale = j.sale === b.dataset.s ? '' : b.dataset.s; guarda(); juegos(); cara(); };
  $('.rapidos').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; c.rival = b.dataset.m; f.rival.value = nombre(z, c.rival); guarda(); cara(); };
  f.oninput = e => { const n = e.target.name; if (!n) return; if (n === 'rival') c.rival = slugDe(z, f.rival.value); else if (n === 'bo') { c.bo = Number(f.bo.value); juegos(); } else c[n] = e.target.value; clearTimeout(f.t); f.t = setTimeout(guarda, 400); cara(); };
  const cierra = esp => {
    clearTimeout(f.t); const js = esp ? [] : c.juegos.slice(0, c.bo).filter(j => j.r).map(j => ({ r: j.r, sale: j.sale || '' }));
    if (!esp && !js.length) { $('#er').textContent = 'Marca antes cómo ha acabado algún juego.'; return; }
    if (!esp && !c.rival) { $('#er').textContent = 'Falta el mazo rival.'; return; }
    mio.partidas = [...mio.partidas, { id: nuevoId(), ts: c.ts, fecha: t.fecha, canal: t.tipo === 'online' ? 'otro' : 'presencial', torneo: t.id, ronda: c.ronda.trim(), mazo: t.mazo, version: t.version || '', rival: esp === 'bye' ? '' : c.rival, ri: esp === 'bye' ? [] : c.ri, esp: esp || '', bo: c.bo, juegos: js, causas: [], notas: c.notas.trim() }];
    delete t.curso; if (guarda()) dispatchEvent(new Event('mesa:repintar'));
  };
  f.onsubmit = e => { e.preventDefault(); cierra(''); };
  $('#empate').onclick = () => cierra('id'); $('#bye').onclick = () => cierra('bye');
  $('#quita').onclick = () => { if (!confirm('¿Descartar lo apuntado de esta ronda?')) return; clearTimeout(f.t); delete t.curso; guarda(); rondaEnJuego(d, t, ps, z); };
  juegos(); cara();
}

// ---------- Copia ----------
async function copia(z) {
  return { h: `<p>${hayNube ? 'Tus datos están en tu cuenta. La copia sirve por si quieres guardarlos aparte.' : 'El diario, tus mazos y tus guías viven solo en este navegador. Descarga una copia de vez en cuando y para pasarlos a otro móvil u ordenador: allí, elige «Cargar copia» y se juntan sin duplicar.'}</p>
    <p><button class="pri" id="baja">Descargar copia</button><button id="csv">Exportar partidas a CSV</button></p><label for="sube">Cargar copia</label><input type="file" id="sube" accept=".json,application/json"><p id="msg" aria-live="polite"></p>
    ${hayNube ? '' : '<p class="nota">En iPhone, añade la web a la pantalla de inicio: Safari puede borrar los datos de las webs que no se abren en varios días.</p>'}
    <h2>Guardado aquí</h2><p>${mio.partidas.length} partidas, ${mio.torneos.length} torneos, ${mio.mazos.length} mazos y ${mio.guias.length} guías.</p><p><button id="todo">Borrar todo</button></p>`,
  al: v => {
    const $ = s => v.querySelector(s), msg = t => { $('#msg').textContent = t; };
    $('#baja').onclick = async () => descargar(`mesa-meta-${hoy()}.json`, JSON.stringify({ app: 'mesa', v: 1, ...mio, textos: await textos.todos().catch(() => ({})) }));
    $('#csv').onclick = () => {
      const c = x => { const s = String(x ?? ''); return `"${(/^[=+\-@\t]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
      descargar(`partidas-${hoy()}.csv`, '\ufeff' + [['Fecha', 'Dónde', 'Torneo', 'Ronda', 'Mi mazo', 'Versión', 'Rival', 'Resultado', 'Juegos', 'Empieza', 'Motivos', 'Notas'], ...[...mio.partidas].sort(orden).map(p => [p.fecha, CANAL[p.canal], T(p.torneo)?.nombre, p.ronda, nombre(z, p.mazo), version(p.version), nombre(z, p.rival), resultado(p), p.juegos.map(j => j.r).join(''), p.juegos.map(j => j.sale || '?').join(' '), (p.causas || []).map(k => CAUSA[k]).join(', '), p.notas])].map(f => f.map(c).join(';')).join('\r\n'), 'text/csv');
    };
    $('#sube').onchange = async e => {
      try {
        const d = JSON.parse(await e.target.files[0].text()); if (d.app !== 'mesa') throw 0;
        let n = 0;
        for (const k of ['mazos', 'torneos', 'partidas', 'guias']) for (const x of Array.isArray(d[k]) ? d[k] : []) {
          if (!x || typeof x.id !== 'string' || mio[k].some(y => y.id === x.id)) continue;
          if (k === 'partidas' && (!Array.isArray(x.juegos) || typeof x.fecha !== 'string')) continue;
          if (k === 'torneos' && typeof x.fecha !== 'string') continue;
          mio[k].push(x); n++;
        }
        mio.ajustes.nombres = [...new Set([...(mio.ajustes.nombres || []), ...(d.ajustes?.nombres || [])])];
        for (const [k, c] of Object.entries(d.ajustes?.col || {})) if (Number.isInteger(c) && c > 0 && c < 100) (mio.ajustes.col ??= {})[k] = Math.max(mio.ajustes.col[k] || 0, c);
        if (typeof d.ajustes?.apodo === 'string') mio.ajustes.apodo ||= d.ajustes.apodo.slice(0, 30);
        for (const [k, t] of Object.entries(d.textos || {})) if (typeof t === 'string') await textos.poner(k, t);
        if (guardarMio()) msg(`Copia cargada: ${n} elementos nuevos.`);
      } catch { msg('Ese archivo no es una copia de esta web.'); }
    };
    $('#todo').onclick = async () => { if (!confirm(`¿Borrar todas tus partidas, torneos, mazos y guías${hayNube ? ' de tu cuenta, en todos tus dispositivos' : ' de este navegador'}? No se puede deshacer.`)) return; for (const k of ['mazos', 'torneos', 'partidas', 'guias']) mio[k] = []; mio.ajustes = {}; guardarMio(); for (const k of Object.keys(await textos.todos())) await textos.quitar(k); dispatchEvent(new Event('mesa:repintar')); };
  } };
}
