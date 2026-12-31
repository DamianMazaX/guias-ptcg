// Descarga torneos de Limitless y genera los datos que usan la web y Claude.
// Uso: node scripts/sync.mjs [--dias 30] [--solo-agregar]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'data');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? Number(process.argv[i + 1]) : d; };
const MIN_JUGADORES = 100;
const DIAS_ONLINE = arg('--dias', 30);
const DIAS_PRESENCIAL = 60;
const DIA = 864e5;
const API = 'https://play.limitlesstcg.com/api';
const WEB = 'https://limitlesstcg.com';
const TCGDEX = 'https://api.tcgdex.net/v2';

const espera = ms => new Promise(r => setTimeout(r, ms));
const leer = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(RAIZ, f), 'utf8')); } catch { return d; } };
const guardar = (f, o) => {
  const p = path.join(RAIZ, f);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(o));
};
const avisos = [];
const aviso = m => { avisos.push(m); console.warn(process.env.GITHUB_ACTIONS ? `::warning::${m}` : `AVISO: ${m}`); };
const edad = f => (Date.now() - new Date(f)) / DIA;
const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const html = s => s.replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

async function pedir(url, tipo = 'json') {
  for (let i = 0; ; i++) {
    let r;
    try {
      r = await fetch(url, { headers: { 'User-Agent': 'guias-ptcg/1.0' }, signal: AbortSignal.timeout(120000) });
    } catch (e) {
      if (i >= 3) throw e;
      await espera(3000 * (i + 1)); continue;
    }
    // Limitless permite 50 peticiones cada 5 min y lo cuenta en esta cabecera.
    const m = /r=(\d+);\s*t=(\d+)/.exec(r.headers.get('RateLimit') || '');
    if (r.ok) {
      const datos = await r[tipo]();
      if (m && Number(m[1]) <= 1) { console.log(`  límite de peticiones: espero ${m[2]} s`); await espera((Number(m[2]) + 1) * 1000); }
      return datos;
    }
    if (r.status === 404 || i >= 3) throw new Error(`HTTP ${r.status} en ${url}`);
    await espera(r.status === 429 ? ((m ? Number(m[2]) : 60) + 1) * 1000 : 3000 * (i + 1));
  }
}

const mazos = leer('mazos.json', {});
const torneos = new Map(leer('torneos.json', []).map(t => [t.id, t]));

function registrar(t, jugadores, extra = {}) {
  guardar(`t/${t.id}.json`, { ...t, ...extra, jugadores });
  const g = jugadores[0];
  torneos.set(t.id, { ...t, listas: jugadores.filter(j => j.l).length, ganador: g?.n || '', mazo: g?.m || '' });
  guardar('torneos.json', [...torneos.values()].sort((a, b) => b.fecha.localeCompare(a.fecha)));
  guardar('mazos.json', mazos);
}

// Récord de partidas realmente jugadas (sin byes ni derrotas por no presentarse), por jugador.
function jugadas(pr) {
  const q = {};
  for (const x of pr) {
    if (!x.player1 || !x.player2 || x.winner == null || String(x.winner) === '-1') continue;
    const w = String(x.winner), a = q[x.player1] ??= [0, 0, 0], b = q[x.player2] ??= [0, 0, 0];
    if (w === '0') { a[2]++; b[2]++; } else if (w === x.player1) { a[0]++; b[1]++; } else if (w === x.player2) { b[0]++; a[1]++; }
  }
  return q;
}

async function online() {
  const nuevos = [];
  for (let page = 1; page <= 40; page++) {
    const l = await pedir(`${API}/tournaments?game=PTCG&format=STANDARD&limit=200&page=${page}`);
    nuevos.push(...l.filter(t => t.players >= MIN_JUGADORES && edad(t.date) <= DIAS_ONLINE && edad(t.date) > 0.4 && !torneos.has(t.id)));
    if (!l.length || edad(l.at(-1).date) > DIAS_ONLINE) break;
  }
  console.log(`Online: ${nuevos.length} torneos nuevos de ${MIN_JUGADORES}+ jugadores`);
  for (const t of nuevos) {
    try {
      const det = await pedir(`${API}/tournaments/${t.id}/details`);
      if (det.isOnline === false) continue;
      const st = await pedir(`${API}/tournaments/${t.id}/standings`);
      const pr = await pedir(`${API}/tournaments/${t.id}/pairings`);
      st.sort((a, b) => (a.placing ?? 9999) - (b.placing ?? 9999));
      if (!st.length || st[0].placing == null) { console.log(`  sin resultados finales: ${t.name}`); continue; }
      const de = {};
      const jugadores = st.map((s, i) => {
        const m = s.deck?.id || 'other';
        de[s.player] = m;
        if (!mazos[m]?.i.length) mazos[m] = { n: s.deck?.name || 'Otros', i: s.deck?.icons || [] };
        const l = s.decklist && ['pokemon', 'trainer', 'energy'].flatMap(k => (s.decklist[k] || []).map(c => `${c.count} ${c.set}-${c.number}`)).join(',');
        for (const k of ['pokemon', 'trainer', 'energy']) for (const c of s.decklist?.[k] || []) vistas.set(`${c.set}-${c.number}`, [c.name, k]);
        const j = { p: s.placing ?? 9999, m, r: [s.record?.wins || 0, s.record?.losses || 0, s.record?.ties || 0], l: l || undefined };
        if (i < 32) j.n = s.name; // solo guardamos el nombre público del top 32
        return j;
      });
      const q = jugadas(pr);
      jugadores.forEach((j, i) => { j.q = q[st[i].player] || [0, 0, 0]; });
      const cruces = {};
      for (const x of pr) {
        const a = de[x.player1], b = de[x.player2];
        if (!a || !b || a === b || x.winner == null || String(x.winner) === '-1') continue;
        const suma = (yo, riv, k) => { ((cruces[yo] ??= {})[riv] ??= [0, 0, 0])[k]++; };
        const w = String(x.winner);
        if (w === '0') { suma(a, b, 2); suma(b, a, 2); }
        else if (w === x.player1) { suma(a, b, 0); suma(b, a, 1); }
        else if (w === x.player2) { suma(b, a, 0); suma(a, b, 1); }
      }
      registrar({ id: t.id, src: 'online', nombre: t.name, fecha: t.date, jug: t.players }, jugadores, { org: det.organizer?.name, cruces });
      console.log(`  + ${t.date.slice(0, 10)} ${t.players} ${t.name}`);
    } catch (e) { aviso(`torneo online ${t.id}: ${e.message}`); }
  }
}

async function presencial() {
  const h = await pedir(`${WEB}/tournaments?show=50`, 'text');
  const filas = [...h.matchAll(/<tr data-date="([^"]+)" data-country="([^"]*)"\s+data-name="([^"]*)" data-format="([^"]*)"\s+data-players="(\d+)"[\s\S]*?href="\/tournaments\/(\d+)"/g)];
  if (!filas.length) throw new Error('la tabla de torneos presenciales ha cambiado de formato');
  for (const [, fecha, pais, nombre, formato, jug, num] of filas) {
    const id = `p${num}`;
    if (!formato.startsWith('standard') || Number(jug) < MIN_JUGADORES || edad(fecha) > DIAS_PRESENCIAL || torneos.has(id)) continue;
    try {
      const d = await pedir(`${WEB}/tournaments/${num}/decklists`, 'text');
      const jugadores = d.split('<div class="tournament-decklist">').slice(1).map(b => {
        const cab = /data-target="[^"]*">\s*(\d+)\w*\s+([^<]*)</.exec(b);
        const tit = /class="decklist" [^>]*data-title="([^"]*)"/.exec(b);
        if (!cab || !tit) return null;
        const nombreMazo = html(tit[1]) || 'Otros', m = slug(nombreMazo);
        mazos[m] ??= { n: nombreMazo, i: [] };
        const usadas = new Map(); // el mismo bloque puede repetir cartas (vista texto e imagen)
        for (const c of b.matchAll(/class="decklist-card"[^>]*?data-set="([^"]+)" data-number="([^"]+)"[^>]*?data-type="([^"]*)" data-name="([^"]*)"[\s\S]*?card-count">(\d+)</g)) {
          const k = `${c[1]}-${c[2]}`;
          if (!usadas.has(k)) usadas.set(k, c[5]);
          vistas.set(k, [html(c[4]), c[3]]);
        }
        const p = Number(cab[1]);
        return { p, m, l: [...usadas].map(([k, n]) => `${n} ${k}`).join(','), ...(p <= 32 ? { n: html(cab[2].trim()) } : {}) };
      }).filter(Boolean);
      if (!jugadores.length) { console.log(`  aún sin listas: ${nombre}`); continue; }
      const malas = jugadores.filter(j => total(j.l) !== 60).length;
      if (malas) aviso(`${html(nombre)}: ${malas} de ${jugadores.length} listas no suman 60 cartas`);
      registrar({ id, src: formato === 'standard' ? 'presencial' : 'japon', nombre: html(nombre), fecha: `${fecha}T00:00:00.000Z`, jug: Number(jug), pais }, jugadores);
      console.log(`  + ${fecha} ${jug} ${html(nombre)} (${jugadores.length} listas)`);
      await espera(1500);
    } catch (e) { aviso(`torneo presencial ${num}: ${e.message}`); }
  }
}

const total = l => l.split(',').reduce((s, x) => s + parseInt(x), 0);
const parse = l => l.split(',').map(x => { const i = x.indexOf(' '); return [Number(x.slice(0, i)), x.slice(i + 1)]; });

// ---------- Cartas (TCGdex, español con respaldo en inglés) ----------
const cartas = leer('cartas.json', {});
const vistas = new Map();
const textos = leer('textos.json', {});
async function completarCartas() {
  const claves = new Set(vistas.keys());
  for (const t of torneos.values()) for (const j of leer(`t/${t.id}.json`, { jugadores: [] }).jugadores) if (j.l) for (const [, k] of parse(j.l)) claves.add(k);
  const faltan = [...claves].filter(k => !cartas[k] || cartas[k].x || !cartas[k].i);
  if (!faltan.length) return;
  console.log(`Cartas: ${faltan.length} por completar`);
  const porSet = {};
  try {
    const sets = (await pedir(`${TCGDEX}/en/sets`)).filter(s => !/^([AB]\d|P-|30th-c)/.test(s.id));
    const quiero = new Set(faltan.map(k => k.slice(0, k.lastIndexOf('-'))));
    for (const s of sets.reverse()) {
      if (!quiero.size) break;
      const d = await pedir(`${TCGDEX}/en/sets/${s.id}`).catch(() => null);
      const ab = d?.abbreviation?.official || { '30th': '30C' }[s.id];
      if (ab && quiero.has(ab)) { porSet[ab] = Object.fromEntries(d.cards.map(c => [c.localId.replace(/^0+/, ''), c.id])); quiero.delete(ab); }
    }
    if (quiero.size) console.log(`  sets sin datos en TCGdex: ${[...quiero].join(', ')}`);
  } catch (e) { aviso(`TCGdex: ${e.message}`); }
  const una = async k => {
    const i = k.lastIndexOf('-'), id = porSet[k.slice(0, i)]?.[k.slice(i + 1).replace(/^0+/, '')];
    const [nombre, tipo] = vistas.get(k) || [cartas[k]?.en || k, cartas[k]?.c || ''];
    const c = { en: nombre, c: { pokemon: 'P', trainer: 'T', energy: 'E' }[tipo] || tipo || '' };
    let en = id && await pedir(`${TCGDEX}/en/cards/${id}`).catch(() => null);
    if (en && vistas.has(k) && slug(en.name) !== slug(nombre)) { console.log(`  ${k}: Limitless dice "${nombre}" y TCGdex "${en.name}"`); en = null; }
    if (en) {
      const es = await pedir(`${TCGDEX}/es/cards/${id}`).catch(() => null);
      c.i = id;
      if (/ACE/i.test(en.rarity || '')) c.a = 1; // AS TÁCTICO: solo 1 por mazo
      const f = es || en, tx = [...(f.abilities || []).map(a => `${a.name}: ${a.effect || ''}`), ...(f.attacks || []).map(a => `${a.name}${a.damage ? ` (${a.damage})` : ''}${a.effect ? `: ${a.effect}` : ''}`), f.effect].filter(Boolean).join(' · ');
      if (tx) textos[k] = tx;
      c.c = { Pokemon: 'P', Trainer: 'T', Energy: 'E' }[en.category] || c.c;
      if (es?.name && es.name !== en.name) c.es = es.name;
      if (en.regulationMark) c.r = en.regulationMark;
      if (en.stage) c.s = en.stage;
      if (en.abilities?.length && en.types?.includes('Colorless')) c.y = 1; // la Torre de Defensa del Team Rocket le quita la habilidad
      const sub = en.trainerType || en.energyType; if (sub) c.t = sub;
      c.f = c.c === 'P' ? `${en.name}|${en.hp}|${(en.abilities || []).map(a => a.name)}|${(en.attacks || []).map(a => a.name + (a.damage || ''))}` : en.name;
    } else { c.x = 1; c.f = c.c === 'P' ? `${nombre}|${k}` : nombre; }
    cartas[k] = c;
  };
  const cola = [...faltan];
  await Promise.all(Array.from({ length: 6 }, async () => { while (cola.length) await una(cola.pop()); }));
  guardar('cartas.json', cartas);
  guardar('textos.json', textos);
  const sin = faltan.filter(k => cartas[k].x);
  if (sin.length) console.log(`  sin ficha en TCGdex: ${sin.length} (${sin.slice(0, 12).join(', ')})`);
}

// ---------- Agregados ----------
// Las dos webs usan ids distintos para el mismo mazo pero el mismo nombre visible: el id final sale del nombre.
const ALIAS_PRESENCIAL = { hydrapple: 'ogerpon-meganium-hydrapple' };
function unificar(completos) {
  const fin = (m, src) => { const s = slug(mazos[m]?.n || m); return (src !== 'online' && ALIAS_PRESENCIAL[s]) || s; };
  for (const t of completos) {
    let cambia = false;
    for (const j of t.jugadores) { const f = fin(j.m, t.src); if (f !== j.m) { j.m = f; cambia = true; } }
    if (cambia) {
      const c = {};
      for (const [a, o] of Object.entries(t.cruces || {})) for (const [b, r] of Object.entries(o)) {
        const x = fin(a, t.src), y = fin(b, t.src); if (x === y) continue;
        r.forEach((q, i) => { ((c[x] ??= {})[y] ??= [0, 0, 0])[i] += q; });
      }
      if (t.cruces) t.cruces = c;
      guardar(`t/${t.id}.json`, t);
    }
    torneos.get(t.id).mazo = t.jugadores[0].m;
  }
  for (const m of Object.keys(mazos)) {
    const s = slug(mazos[m].n);
    if (s === m) continue;
    if (!mazos[s]) mazos[s] = mazos[m]; else if (!mazos[s].i.length) mazos[s].i = mazos[m].i;
    delete mazos[m];
  }
  guardar('mazos.json', mazos);
}
function agregar() {
  for (const t of [...torneos.values()]) {
    if (edad(t.fecha) > 65) { torneos.delete(t.id); fs.rmSync(path.join(RAIZ, `t/${t.id}.json`), { force: true }); }
  }
  const completos = [...torneos.values()].map(t => leer(`t/${t.id}.json`, null)).filter(Boolean);
  unificar(completos);
  const canon = {}; // versiones distintas de la misma carta cuentan como una
  const usos = {};
  for (const t of completos) for (const j of t.jugadores) if (j.l) for (const [, k] of parse(j.l)) usos[k] = (usos[k] || 0) + 1;
  for (const k of Object.keys(usos).sort((a, b) => usos[b] - usos[a])) canon[cartas[k]?.f || k] ??= k;
  const can = k => canon[cartas[k]?.f || k] || k;
  for (const [k, c] of Object.entries(cartas)) { const q = can(k); if (q !== k) c.k = q; else delete c.k; }
  guardar('cartas.json', cartas);

  const ventanas = { online7: ['online', 7], online14: ['online', 14], online30: ['online', 30], presencial: ['presencial', DIAS_PRESENCIAL] };
  const meta = { actualizado: new Date().toISOString(), min: MIN_JUGADORES, ventanas: {} };
  const fichas = {};
  for (const [v, [src, dias]] of Object.entries(ventanas)) {
    const ts = completos.filter(t => t.src === src && edad(t.fecha) <= dias);
    const d = {}, cruces = {};
    let jugadores = 0;
    for (const t of ts) {
      for (const j of t.jugadores) {
        jugadores++;
        const x = d[j.m] ??= { id: j.m, n: 0, r: [0, 0, 0], top8: 0, g: 0 };
        x.n++; if (j.p <= 8) x.top8++; if (j.p === 1) x.g++;
        if (j.l && total(j.l) === 60) ((fichas[j.m] ??= {})[v] ??= []).push({ t, j });
      }
      for (const [a, o] of Object.entries(t.cruces || {})) for (const [b, r] of Object.entries(o)) r.forEach((q, i) => { ((cruces[a] ??= {})[b] ??= [0, 0, 0])[i] += q; });
    }
    // Victorias solo de partidas jugadas y sin mirrors: el récord oficial suma derrotas por no presentarse.
    for (const x of Object.values(d)) for (const r of Object.values(cruces[x.id] || {})) r.forEach((q, i) => { x.r[i] += q; });
    meta.ventanas[v] = { torneos: ts.length, jugadores, desde: ts.map(t => t.fecha).sort()[0] || null, mazos: Object.values(d).sort((a, b) => b.n - a.n) };
    for (const m of Object.keys(d)) if (cruces[m]) ((fichas[m] ??= {}).cruces ??= {})[v] = Object.fromEntries(Object.entries(cruces[m]).filter(([, r]) => r[0] + r[1] + r[2] >= 5));
  }
  guardar('meta.json', meta);
  fs.rmSync(path.join(RAIZ, 'm'), { recursive: true, force: true });
  for (const [m, f] of Object.entries(fichas)) {
    const sale = { id: m, cruces: f.cruces || {}, nucleo: {}, listas: {} };
    for (const v of Object.keys(ventanas)) {
      const l = f[v]; if (!l) continue;
      const c = {};
      for (const { j } of l) {
        const s = {};
        for (const [n, k] of parse(j.l)) s[can(k)] = (s[can(k)] || 0) + n;
        for (const [k, n] of Object.entries(s)) { const x = c[k] ??= { k, en: 0, d: {} }; x.en++; x.d[n] = (x.d[n] || 0) + 1; }
      }
      sale.nucleo[v] = { n: l.length, cartas: Object.values(c).filter(x => x.en / l.length >= 0.03).sort((a, b) => b.en - a.en) };
      sale.listas[v] = l.sort((a, b) => a.j.p / a.t.jug - b.j.p / b.t.jug).slice(0, 12).map(({ t, j }) => ({ t: t.id, nt: t.nombre, f: t.fecha.slice(0, 10), jug: t.jug, p: j.p, n: j.n, r: j.r, l: j.l }));
    }
    guardar(`m/${m}.json`, sale);
  }
  // Para el importador: núcleo de cada mazo y todas sus listas con su resultado.
  const nucleos = {};
  fs.rmSync(path.join(RAIZ, 'l'), { recursive: true, force: true });
  for (const [m, f] of Object.entries(fichas)) {
    const todas = [...(f.online30 || []), ...(f.presencial || [])], ix = new Map(), ts = new Map(), ag = {};
    const filas = todas.map(({ t, j }) => {
      const s = {}; for (const [n, k] of parse(j.l)) s[can(k)] = (s[can(k)] || 0) + n;
      const plana = [];
      for (const [k, n] of Object.entries(s)) { if (!ix.has(k)) ix.set(k, ix.size); plana.push(ix.get(k), n); const a = ag[k] ??= [0, 0]; a[0]++; a[1] += n; }
      if (!ts.has(t.id)) ts.set(t.id, ts.size);
      return [ts.get(t.id), j.p, ...(j.q || [0, 0, 0]), plana];
    });
    guardar(`l/${m}.json`, { c: [...ix.keys()], t: [...ts.keys()].map(id => { const t = torneos.get(id); return [id, t.src === 'online' ? 0 : 1, t.jug, t.nombre, t.fecha.slice(0, 10)]; }), l: filas });
    if (m !== 'other' && m !== 'otros' && m !== 'decklist' && todas.length >= 3) nucleos[m] = { n: todas.length, c: Object.entries(ag).filter(([, a]) => a[0] / todas.length >= 0.1).map(([k, a]) => [k, +(a[0] / todas.length).toFixed(2), +(a[1] / todas.length).toFixed(2)]) };
  }
  guardar('nucleos.json', nucleos);
  guardar('torneos.json', [...torneos.values()].sort((a, b) => b.fecha.localeCompare(a.fecha)));
  console.log(`Listo: ${completos.length} torneos, ${Object.keys(fichas).length} mazos`);
}

// Nombres de sprite que existen en Limitless, para el selector de la web.
async function sprites() {
  const S = leer('sprites.json', { ok: [], no: [] }), quiero = new Set(Object.values(leer('mazos.json', {})).flatMap(m => m.i || []));
  const REG = { Alolan: 'alola', Galarian: 'galar', Hisuian: 'hisui', Paldean: 'paldea' };
  for (const c of Object.values(cartas)) {
    if (c.c !== 'P') continue;
    let n = c.en.replace(/’/g, "'").replace(/^(Team Rocket|[A-Z][\w.]*( [A-Z]\w*)?)'s? /, '').replace(/ ex$/i, ''), fin = '';
    if (n.startsWith('Mega ')) { n = n.slice(5); const xy = / ([XY])$/.exec(n); fin = '-mega' + (xy ? `-${xy[1].toLowerCase()}` : ''); if (xy) n = n.slice(0, -2); }
    for (const [k, v] of Object.entries(REG)) if (n.startsWith(`${k} `)) { n = n.slice(k.length + 1); fin = `-${v}`; }
    n = n.replace(/^(Teal|Wellspring|Hearthflame|Cornerstone) Mask Ogerpon/, (_, m) => (m === 'Teal' ? 'ogerpon' : `ogerpon-${m}`)).replace(/^Bloodmoon Ursaluna/, 'ursaluna-bloodmoon');
    quiero.add(n.normalize('NFD').replace(/[\u0300-\u036f.':]/g, '').trim().toLowerCase().replace(/\s+/g, '-') + fin);
  }
  const cola = [...quiero].filter(x => x && !S.ok.includes(x) && !S.no.includes(x));
  await Promise.all(Array.from({ length: 8 }, async () => { while (cola.length) { const x = cola.pop(), r = await fetch(`https://r2.limitlesstcg.net/pokemon/gen9/${encodeURIComponent(x)}.png`, { method: 'HEAD' }).catch(() => null); if (r?.ok) S.ok.push(x); else if (r?.status === 404) S.no.push(x); } }));
  S.ok.sort(); S.no.sort(); guardar('sprites.json', S);
  console.log(`Sprites: ${S.ok.length}, sin imagen: ${S.no.length}`);
}

if (!process.argv.includes('--solo-agregar')) {
  for (const f of [presencial, online]) await f().catch(e => aviso(`${f.name}: ${e.message}`));
}
await completarCartas();
await sprites().catch(e => aviso(`sprites: ${e.message}`));
agregar();
if (avisos.length) console.log(`${avisos.length} avisos`);
if (!torneos.size) process.exit(1);
