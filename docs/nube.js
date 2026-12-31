// Cuentas y base de datos (Supabase por REST, sin librerías). La base de datos manda; en el navegador queda una copia de trabajo para poder apuntar sin cobertura.
import { esc, mio, usarAlmacen, textos, CLAVE } from './comun.js';
import { NUBE } from './config.js';
export const hayNube = !!(NUBE.url && NUBE.clave);
const SES = 'mesa.sesion', TIPOS = ['mazos', 'torneos', 'partidas', 'guias'];
const lee = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
let ses = hayNube ? lee(SES) : null, estado = '', reloj, enCurso = null, otra = false;
const kCopia = () => `mesa.u.${ses.id}`, kBase = () => `mesa.base.${ses.id}`;
export const sesion = () => ses;
export const correoDe = u => (u.includes('@') ? u.trim() : `${u.normalize('NFD').replace(/[^\w.-]/g, '').toLowerCase()}@${NUBE.dominio}`);
const avisa = t => { estado = t; dispatchEvent(new Event('mesa:nube')); };
export const estadoNube = () => estado;

async function auth(ruta, cuerpo, metodo = 'POST', token) {
  const r = await fetch(`${NUBE.url}/auth/v1/${ruta}`, { method: metodo, headers: { apikey: NUBE.clave, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: cuerpo && JSON.stringify(cuerpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.msg || d.error_description || d.message || `Error ${r.status}`), { estado: r.status, codigo: d.error_code });
  return d;
}
const guardaSes = (d, nombre) => { ses = { id: d.user.id, nombre: nombre || ses?.nombre || d.user.email, a: d.access_token, r: d.refresh_token, cad: Date.now() + d.expires_in * 1000 }; localStorage.setItem(SES, JSON.stringify(ses)); };
async function token() {
  if (ses.cad - Date.now() > 60000) return ses.a;
  // Otra pestaña puede haber renovado ya: el testigo de renovación es de un solo uso.
  const pasa = async () => { const g = lee(SES); if (g?.id === ses.id && g.cad > ses.cad) ses = g; if (ses.cad - Date.now() > 60000) return ses.a; guardaSes(await auth('token?grant_type=refresh_token', { refresh_token: ses.r })); return ses.a; };
  return navigator.locks ? navigator.locks.request('mesa-sesion', pasa) : pasa();
}
async function filas(q, op = {}) {
  const r = await fetch(`${NUBE.url}/rest/v1/datos${q}`, { ...op, headers: { apikey: NUBE.clave, Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json', ...op.headers } });
  if (!r.ok) throw Object.assign(new Error(`La base de datos ha respondido ${r.status}`), { estado: r.status });
  return op.method ? null : r.json();
}

// Huella estable: Postgres reordena las claves de los objetos.
const canon = x => (Array.isArray(x) ? `[${x.map(y => canon(y ?? null))}]` : x && typeof x === 'object' ? `{${Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${canon(x[k])}`)}}` : JSON.stringify(x) ?? 'null');
const huella = x => { let a = 0xdeadbeef, b = 0x41c6ce57; const s = canon(x); for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return `${s.length}.${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`; };
async function locales() {
  const m = new Map();
  for (const t of TIPOS) for (const x of mio[t]) m.set(`${t}/${x.id}`, x);
  if (Object.keys(mio.ajustes).length) m.set('ajustes/1', mio.ajustes);
  // Solo los textos de mis partidas y guías: puede haber otros de antes de tener cuenta.
  const mias = new Set([...mio.partidas.map(p => `log-${p.id}`), ...mio.guias.map(g => `trans-${g.id}`)]);
  for (const [k, x] of Object.entries(await textos.todos())) if (mias.has(k)) m.set(`texto/${k}`, x);
  return m;
}
async function aplica(k, f) {
  const i = k.indexOf('/'), t = k.slice(0, i), id = k.slice(i + 1);
  if (t === 'texto') return f.borrado ? textos.quitar(id) : textos.poner(id, String(f.v));
  if (t === 'ajustes') { mio.ajustes = f.borrado ? {} : f.v; return; }
  if (!TIPOS.includes(t)) return;
  const p = mio[t].findIndex(x => x.id === id);
  if (f.borrado) { if (p >= 0) mio[t].splice(p, 1); } else if (p >= 0) mio[t][p] = f.v; else mio[t].push(f.v);
}
async function pasada() {
  const base = lee(kBase()) || { h: {}, hasta: '' }, quien = ses.id; let cambia = false;
  // 1. Traer lo nuevo. Lo que está editado aquí y sin enviar no se pisa.
  const desde = base.hasta ? `&modificado=gte.${encodeURIComponent(new Date(Date.parse(base.hasta) - 60000).toISOString())}` : '';
  for (let o = 0; ; o += 500) {
    const l = await filas(`?select=tipo,id,v,borrado,modificado&order=modificado,tipo,id&limit=500&offset=${o}${desde}`);
    if (ses?.id !== quien) return;
    const aqui = await locales();
    for (const f of l) {
      const k = `${f.tipo}/${f.id}`, h = aqui.has(k) ? huella(aqui.get(k)) : undefined, r = f.borrado ? undefined : huella(f.v);
      if (h !== base.h[k] && h !== r) continue;
      if (h !== r) { await aplica(k, f); cambia = true; }
      if (r) base.h[k] = r; else delete base.h[k];
      if (f.modificado > base.hasta) base.hasta = f.modificado;
    }
    if (l.length < 500) break;
  }
  // 2. Enviar lo cambiado aquí.
  const aqui = await locales(), sube = [];
  for (const [k, v] of aqui) { const h = huella(v); if (h !== base.h[k]) sube.push([k, v, h]); }
  for (const k of Object.keys(base.h)) if (!aqui.has(k)) sube.push([k, null, undefined]);
  for (let i = 0; i < sube.length; i += 100) {
    const t = sube.slice(i, i + 100);
    await filas('?on_conflict=usuario,tipo,id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(t.map(([k, v, h]) => ({ tipo: k.slice(0, k.indexOf('/')), id: k.slice(k.indexOf('/') + 1), v, borrado: h === undefined }))) });
    if (ses?.id !== quien) return;
    for (const [k, , h] of t) if (h) base.h[k] = h; else delete base.h[k];
  }
  localStorage.setItem(kCopia(), JSON.stringify(mio)); localStorage.setItem(kBase(), JSON.stringify(base));
  // No repintar mientras se escribe en un formulario.
  if (cambia && !document.querySelector('main form')) dispatchEvent(new Event('mesa:repintar'));
}
export function sincronizar() {
  if (!ses) return Promise.resolve(false);
  if (enCurso) { otra = true; return enCurso; }
  avisa('Guardando…');
  enCurso = (async () => {
    try { do { otra = false; await pasada(); } while (otra && ses); avisa(ses ? 'Guardado en tu cuenta' : ''); return true; }
    catch (e) {
      if (/^refresh_token|session_not_found|session_expired/.test(e.codigo || '')) avisa('La sesión ha caducado: sal y vuelve a entrar. Lo pendiente sigue en este dispositivo.');
      else avisa(e.estado ? `No se ha podido guardar en tu cuenta (${e.message}). Se reintentará.` : 'Sin conexión: se enviará a tu cuenta al recuperarla.');
      return false;
    } finally { enCurso = null; }
  })();
  return enCurso;
}
const tieneAlgo = d => !!d && TIPOS.some(t => d[t]?.length);
export async function entrar(usuario, clave) {
  guardaSes(await auth('token?grant_type=password', { email: correoDe(usuario), password: clave }), usuario.trim());
  usarAlmacen(kCopia()); await sincronizar();
}
async function salir() {
  const bien = await sincronizar();
  if (!bien && !confirm('Hay cambios que quizá no se han enviado a tu cuenta. Si sales ahora, se pierden. ¿Salir?')) return;
  await auth('logout?scope=local', null, 'POST', ses.a).catch(() => {});
  const suyos = [...(await locales().catch(() => new Map())).keys()].filter(k => k.startsWith('texto/')).map(k => k.slice(6));
  localStorage.removeItem(kCopia()); localStorage.removeItem(kBase()); localStorage.removeItem(SES); ses = null;
  for (const k of suyos) await textos.quitar(k);
  usarAlmacen(null); avisa(''); location.hash = '#/cuenta'; dispatchEvent(new Event('mesa:repintar'));
}
/** Pasa a la cuenta lo que se guardó antes de tener cuentas. */
async function traerViejo() {
  const d = lee(CLAVE); let n = 0;
  for (const t of TIPOS) for (const x of d[t] || []) if (!mio[t].some(y => y.id === x.id)) { mio[t].push(x); n++; }
  mio.ajustes = { ...d.ajustes, ...mio.ajustes }; localStorage.setItem(kCopia(), JSON.stringify(mio));
  if (await sincronizar()) { localStorage.removeItem(CLAVE); return n; } throw new Error('No se han podido enviar. Se quedan en este dispositivo.');
}

export async function cuenta() {
  if (!hayNube) return '<h1>Tu cuenta</h1><p>Las cuentas todavía no están conectadas. Por ahora todo se guarda solo en este navegador.</p>';
  if (!ses) return { h: `<h1>Entrar</h1><p>Entra para ver tu diario, tus mazos y tus guías. El metajuego y las guías publicadas se ven sin cuenta.</p><form id="fe" class="form"><label>Usuario<input name="u" required autocomplete="username" autocapitalize="none" spellcheck="false"></label><label>Contraseña<input name="c" type="password" required autocomplete="current-password"></label><p class="mal" role="alert"></p><p><button class="pri">Entrar</button></p></form>`,
    al: v => { v.querySelector('#fe').onsubmit = async e => {
      e.preventDefault(); const f = e.target, b = f.querySelector('button'), er = f.querySelector('.mal'); b.disabled = true; er.textContent = '';
      try { await entrar(f.u.value, f.c.value); const viejo = tieneAlgo(lee(CLAVE)); if (viejo || location.hash.startsWith('#/cuenta')) location.hash = viejo ? '#/cuenta' : '#/inicio'; dispatchEvent(new Event('mesa:repintar')); }
      catch (x) { er.textContent = x.codigo === 'invalid_credentials' || x.estado === 400 ? 'Usuario o contraseña incorrectos.' : x.estado ? `No se ha podido entrar: ${x.message}` : 'No hay conexión con el servidor.'; b.disabled = false; }
    }; } };
  const viejo = tieneAlgo(lee(CLAVE));
  return { h: `<h1>${esc(ses.nombre)}</h1><p id="est" class="nota" aria-live="polite">${esc(estado)}</p><div class="kpi">${[['partidas', 'partidas'], ['torneos', 'torneos'], ['mazos', 'mazos'], ['guias', 'guías']].map(([t, n]) => `<div><strong>${mio[t].length}</strong>${n}</div>`).join('')}</div>
    ${viejo ? '<h2>Datos de antes de tener cuenta</h2><p>En este navegador hay partidas o mazos guardados sin cuenta. Si son tuyos, pásalos a la tuya.</p><p><button class="pri" id="viejo">Pasarlos a mi cuenta</button></p>' : ''}
    <p><button id="ya">Sincronizar ahora</button><button id="salir">Salir</button></p>
    <details><summary><b>Cambiar contraseña</b></summary><form id="fc" class="form"><label>Contraseña nueva<input name="c" type="password" minlength="8" required autocomplete="new-password"></label><p id="mc" aria-live="polite"></p><p><button>Cambiar</button></p></form></details>
    <p class="nota">Tus datos se guardan en tu cuenta y solo los ves tú. Este dispositivo conserva una copia mientras no salgas, para que puedas apuntar rondas sin cobertura.</p>`,
  al: v => {
    const $ = s => v.querySelector(s); $('#ya').onclick = sincronizar; $('#salir').onclick = salir;
    if (viejo) $('#viejo').onclick = async e => { e.target.disabled = true; try { const n = await traerViejo(); alert(`${n} elementos pasados a tu cuenta.`); } catch (x) { alert(x.message); } dispatchEvent(new Event('mesa:repintar')); };
    $('#fc').onsubmit = async e => { e.preventDefault(); const c = e.target.c.value; try { await auth('user', { password: c }, 'PUT', await token()); $('#mc').textContent = 'Contraseña cambiada.'; e.target.reset(); } catch (x) { $('#mc').textContent = `No se ha cambiado: ${x.message}`; } };
  } };
}
if (hayNube) {
  usarAlmacen(ses ? kCopia() : null);
  addEventListener('mesa:guardado', () => { clearTimeout(reloj); if (ses) { avisa('Guardando…'); reloj = setTimeout(sincronizar, 1200); } });
  addEventListener('online', sincronizar);
  document.addEventListener('visibilitychange', sincronizar);
  setTimeout(sincronizar, 300);
}
