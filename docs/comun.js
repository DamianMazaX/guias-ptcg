// Utilidades compartidas por todas las vistas.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cache = {};
export const datos = f => cache[f] ??= fetch(f).then(r => { if (!r.ok) throw new Error(r.status === 404 ? 'No hay datos para esto todavía.' : `Error ${r.status}`); return f.endsWith('.md') ? r.text() : r.json(); }).catch(e => { delete cache[f]; throw e; });
export const pc = (x, d = 1) => `${(100 * x).toFixed(d).replace('.', ',')} %`;
export const fecha = f => new Date(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const suma = r => r[0] + r[1] + r[2];
export const VENT = { online7: 'Online 7 días', online14: 'Online 14 días', online30: 'Online 30 días', presencial: 'Presenciales' };
export const iconos = m => `<span class="ic" aria-hidden="true">${(m?.i || []).slice(0, 2).map(i => `<img src="https://r2.limitlesstcg.net/pokemon/gen9/${encodeURIComponent(i)}.png" alt="" loading="lazy">`).join('')}</span>`;
export const nombre = (z, id) => z[id]?.n || id;
export const wr = r => { const n = suma(r); if (!n) return '<span class="poco">–</span>'; const w = r[0] / n; return `<strong class="${n < 30 ? 'poco' : w >= .53 ? 'bien' : w <= .47 ? 'mal' : ''}">${pc(w)}</strong>`; };
/** Mejores y peores cruces de un mazo (M = m/<mazo>.json), solo con 30 partidas o más. Si el periodo pedido no llega, usa los 30 días. */
export function mejoresPeores(M, z, id, v = 'online30', n = 'h2') {
  const saca = k => Object.entries(M?.cruces?.[k] || {}).filter(([r, x]) => r !== 'other' && r !== 'otros' && suma(x) >= 30).sort((a, b) => b[1][0] / suma(b[1]) - a[1][0] / suma(a[1]));
  let l = saca(v); if (l.length < 4) { v = 'online30'; l = saca(v); }
  const s = n === 'h2' ? 'h3' : 'h4', t = `<${n}>Mejores y peores enfrentamientos</${n}>`, k = Math.min(4, Math.floor(l.length / 2));
  if (!k) return `${t}<p class="nota">Todavía no hay partidas suficientes: hacen falta al menos dos rivales con 30 partidas en los últimos 30 días.</p>`;
  const ul = a => `<ul>${a.map(([r, x]) => `<li><a href="#/mazo/${encodeURIComponent(r)}?v=${v}">${esc(nombre(z, r))}</a>: ${wr(x)} <small>(${suma(x)} partidas)</small></li>`).join('')}</ul>`;
  return `${t}<div class="dos cruz"><div><${s}>Mejores</${s}>${ul(l.slice(0, k))}</div><div><${s}>Peores</${s}>${ul(l.slice(-k).reverse())}</div></div><p class="nota">Datos de ${esc(nombre(z, id))} en general, no de una lista concreta: ${VENT[v].toLowerCase()}, rivales con 30 partidas o más. Con menos de 100, el margen pasa de 10 puntos.</p>`;
}
export const seg = (act, url, claves = Object.keys(VENT)) => `<div class="seg">${claves.map(k => `<a href="${url(k)}" ${k === act ? 'aria-current="true"' : ''}>${VENT[k]}</a>`).join('')}</div>`;
export const partes = l => (l || '').split(',').filter(Boolean).map(x => { const i = x.indexOf(' '); return [Number(x.slice(0, i)), x.slice(i + 1)]; });

export function imagen(k, t = 'SM') { // en español; si no existe, app.js pide la inglesa
  const i = k.lastIndexOf('-'), s = k.slice(0, i), n = k.slice(i + 1);
  return `https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/${encodeURIComponent(s)}/${encodeURIComponent(s)}_${encodeURIComponent(n.padStart(3, '0'))}_R_ES_${t}.png`;
}
export const rejilla = (l, C) => `<div class="cartas">${partes(l).map(([n, k]) => `<figure data-carta="${esc(k)}" tabindex="0" role="button" title="${esc(C[k]?.es || C[k]?.en || k)}"><span>${esc(C[k]?.es || C[k]?.en || k)}</span><img src="${imagen(k)}" alt="${esc(C[k]?.es || C[k]?.en || k)}" loading="lazy"><figcaption>${n}</figcaption></figure>`).join('')}</div>`;
export function exportar(l, C) {
  const g = { P: [], T: [], E: [] };
  for (const [n, k] of partes(l)) { const i = k.lastIndexOf('-'); (g[C[k]?.c] || g.T).push([n, `${n} ${C[k]?.en || ''} ${k.slice(0, i)} ${k.slice(i + 1)}`]); }
  return [['Pokémon', g.P], ['Trainer', g.T], ['Energy', g.E]].map(([t, a]) => `${t}: ${a.reduce((s, x) => s + x[0], 0)}\n${a.map(x => x[1]).join('\n')}`).join('\n\n');
}
export const botones = l => `<button data-copiar="${esc(l)}">Copiar para PTCG Live</button><button data-prob="${esc(l)}">Analizar en Mi mazo</button>`;
// Markdown mínimo para las guías; todo se escapa antes de dar formato.
export function md(t) {
  const en = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/\[([^\]]+)\]\(((?:https:\/\/|#\/)[^)\s]+)\)/g, '<a href="$2" rel="noopener">$1</a>');
  return t.replace(/\r/g, '').split(/\n{2,}/).map(b => {
    const l = b.trim().split('\n'); if (!l[0]) return '';
    const h = /^(#{1,3}) (.+)$/.exec(l[0]); if (h) return `<h${Math.max(2, h[1].length)}>${en(h[2])}</h${Math.max(2, h[1].length)}>${l.length > 1 ? md(l.slice(1).join('\n')) : ''}`;
    if (l[0].startsWith('|')) { const f = l.filter(x => !/^\|[\s:|-]+\|$/.test(x)).map(x => x.replace(/^\||\|$/g, '').split('|').map(c => en(c.trim()))); return `<div class="tabla"><table>${f.map((r, i) => `<tr>${r.map(c => i ? `<td>${c}</td>` : `<th>${c}</th>`).join('')}</tr>`).join('')}</table></div>`; }
    if (l.every(x => /^[-*] /.test(x))) return `<ul>${l.map(x => `<li>${en(x.slice(2))}</li>`).join('')}</ul>`;
    if (l.every(x => /^\d+\. /.test(x))) return `<ol>${l.map(x => `<li>${en(x.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`;
    if (l.every(x => x.startsWith('>'))) return `<blockquote>${en(l.map(x => x.replace(/^> ?/, '')).join(' '))}</blockquote>`;
    return `<p>${en(l.join(' '))}</p>`;
  }).join('');
}


export const slugDe = (z, t) => { const n = (t || '').trim().toLowerCase(); return Object.keys(z).find(k => z[k].n.toLowerCase() === n) || (t || '').trim(); };
export const opciones = (o, act) => Object.entries(o).map(([k, n]) => `<option value="${esc(k)}" ${k === String(act ?? '') ? 'selected' : ''}>${esc(n)}</option>`).join('');
export const listaMazos = z => `<datalist id="dl-mazos">${Object.values(z).map(m => m.n).filter(n => !['Otros', 'Other', 'Decklist'].includes(n)).sort().map(n => `<option value="${esc(n)}">`).join('')}</datalist>`;
export const hoy = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export async function copiar(t, b) { const a = b.textContent; try { await navigator.clipboard.writeText(t); b.textContent = 'Copiado'; } catch { b.textContent = 'No se pudo copiar'; } setTimeout(() => { b.textContent = a; }, 1600); }
export function descargar(nombre, texto, tipo = 'application/json') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: tipo })); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

// ---------- Datos personales: copia de trabajo del navegador; nube.js la sincroniza con la cuenta ----------
export const CLAVE = 'mesa.v1', mio = {};
let clave;
/** Cambia de almacén: 'mesa.v1' sin cuentas, 'mesa.u.<id>' con sesión, null sin sesión. */
export function usarAlmacen(k) {
  clave = k; let d = {}; try { d = (k && JSON.parse(localStorage.getItem(k))) || {}; } catch { /* copia ilegible */ }
  Object.assign(mio, { mazos: [], torneos: [], partidas: [], guias: [], ajustes: {} }, d);
}
usarAlmacen(CLAVE);
export function guardarMio() {
  if (!clave) { alert('Entra con tu cuenta para guardar.'); location.hash = '#/cuenta'; return false; }
  try { localStorage.setItem(clave, JSON.stringify(mio)); navigator.storage?.persist?.(); dispatchEvent(new Event('mesa:guardado')); return true; }
  catch { alert('No se ha podido guardar: el navegador no deja espacio. Descarga una copia desde Diario → Copia.'); return false; }
}
// Los registros de Live y las transcripciones ocupan mucho: van a IndexedDB.
const bd = () => new Promise((ok, no) => { const r = indexedDB.open('mesa', 1); r.onupgradeneeded = () => r.result.createObjectStore('textos'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (modo, f) => { const d = await bd(); return new Promise((ok, no) => { const t = d.transaction('textos', modo), r = f(t.objectStore('textos')); t.oncomplete = () => { d.close(); ok(r?.result); }; t.onerror = () => { d.close(); no(t.error); }; }); };
export const textos = {
  poner: (k, v) => tx('readwrite', s => s.put(v, k)), leer: k => tx('readonly', s => s.get(k)), quitar: k => tx('readwrite', s => s.delete(k)),
  todos: async () => { const k = await tx('readonly', s => s.getAllKeys()), v = await tx('readonly', s => s.getAll()); return Object.fromEntries(k.map((x, i) => [x, v[i]])); },
};
