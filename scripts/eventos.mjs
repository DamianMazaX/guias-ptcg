// Agenda pública de OnyxTCG → docs/data/eventos.json. Solo lo que ve cualquiera sin cuenta: ni inscritos ni datos personales. Una pasada al día.
import fs from 'node:fs';
const F = new URL('../docs/data/eventos.json', import.meta.url), W = 'https://onyxtcg.com';
const TIPO = { LEAGUE_CUP: 'cup', LEAGUE_CHALLENGE: 'challenge', REGIONAL: 'regional', SPECIAL_EVENT: 'especial', INTERNATIONAL: 'internacional' };
const texto = (x, n = 120) => (typeof x === 'string' ? x.slice(0, n) : ''), num = x => (Number.isFinite(x) ? x : null);
try {
  const l = [];
  for (let p = 1; p <= 10; p++) {
    const r = await fetch(`${W}/api/events/search?sort=startAt%3Aasc&page=${p}&perPage=50`, { headers: { 'User-Agent': 'guias-ptcg/1.0', Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const d = await r.json(); if (!Array.isArray(d.events)) throw new Error('la respuesta ha cambiado');
    l.push(...d.events); if (!d.meta?.hasMore) break;
  }
  const eventos = l.filter(e => /^[\w-]+$/.test(e.uuid || '') && !Number.isNaN(Date.parse(e.startAt)) && /^\/[\w/-]+$/.test(e.publicPath || '')).map(e => {
    const t = e.tournamentDetails || {}; return {
      id: e.uuid, nombre: texto(e.name), tipo: TIPO[t.tournamentMode?.code] || 'local', modo: texto(t.tournamentMode?.name, 40), formato: texto(t.ruleset?.name, 40), bo: /^bo[13]$/.test(t.matchFormat || '') ? Number(t.matchFormat[2]) : null, corte: /top_cut/.test(t.tournamentStructure || ''),
      ini: e.startAt, tienda: texto(e.organization?.name), lugar: texto(e.location?.name), precio: num(e.price), plazas: num(e.playerCap), libres: num(e.availableSeats), estado: texto(e.status, 20), url: `${W}/es${e.publicPath}`,
    };
  });
  // Sin cambios no se reescribe la fecha: así no hay una subida diaria vacía.
  let viejo; try { viejo = JSON.parse(fs.readFileSync(F)); } catch { /* primera vez */ }
  if (JSON.stringify(viejo?.eventos) !== JSON.stringify(eventos) || Date.now() - Date.parse(viejo.actualizado) > 5 * 864e5) fs.writeFileSync(F, JSON.stringify({ actualizado: new Date().toISOString(), eventos }));
  console.log(`${eventos.length} eventos próximos en Onyx.`);
} catch (e) { // La agenda no es imprescindible: se queda la última buena.
  const m = `No se ha podido leer la agenda de Onyx: ${e.message}`; console.warn(process.env.GITHUB_ACTIONS ? `::warning::${m}` : m);
  if (!fs.existsSync(F)) fs.writeFileSync(F, JSON.stringify({ actualizado: null, eventos: [] }));
}
