// Supabase gratis se pausa si pasa una semana sin uso: una consulta al día lo evita. No lee datos de nadie.
import { NUBE } from '../docs/config.js';
if (NUBE.url) { const r = await fetch(`${NUBE.url}/rest/v1/datos?select=id&limit=1`, { headers: { apikey: NUBE.clave } }).catch(e => ({ status: e.message })); console.log('Base de datos:', r.status); }
