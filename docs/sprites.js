// Selector de sprites: hasta dos Pokémon por mazo, como en los emparejamientos de Limitless.
import { esc, datos, iconos } from './comun.js';
export const elegidos = (i, m) => iconos(i?.length ? { i } : m);
const legible = s => s.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());
/** Pinta el selector en `d`. Devuelve { valor(), sugiere(i) }: la sugerencia es el sprite del mazo elegido, mientras no se toque a mano. */
export function selectorSprites(d, inicial, alCambiar) {
  let mano = [...(inicial || [])], auto = [], T = null;
  const ve = () => (mano.length ? mano : auto);
  d.className = 'sprites';
  d.innerHTML = `<button type="button" class="elige" aria-expanded="false"><span></span>Elegir sprites</button><div hidden><p class="nota">Toca uno o dos Pokémon. Vuelve a tocar para quitarlo.</p><input type="search" placeholder="Buscar en inglés: Dragapult…" aria-label="Buscar Pokémon" autocomplete="off"><div class="rej"></div></div>`;
  const [b, caja] = d.children, busca = caja.querySelector('input'), rej = caja.querySelector('.rej');
  const cab = () => { b.firstChild.innerHTML = iconos({ i: ve() }); };
  const lista = () => { const q = busca.value.trim().toLowerCase().replace(/\s+/g, '-'), l = [...new Set([...mano, ...T.filter(x => x.includes(q))])].slice(0, 60); rej.innerHTML = l.map(x => `<button type="button" data-x="${esc(x)}" aria-pressed="${mano.includes(x)}" aria-label="${esc(legible(x))}">${iconos({ i: [x] })}<small>${esc(legible(x))}</small></button>`).join('') || '<p class="nota">Ninguno con ese nombre.</p>'; };
  b.onclick = async () => { caja.hidden = !caja.hidden; b.setAttribute('aria-expanded', !caja.hidden); if (!caja.hidden) { T ??= await datos('data/sprites.json').then(x => x.ok); lista(); } };
  busca.oninput = lista; busca.onkeydown = e => { if (e.key === 'Enter') e.preventDefault(); };
  rej.onclick = e => { const x = e.target.closest('[data-x]')?.dataset.x; if (!x) return; mano = mano.includes(x) ? mano.filter(y => y !== x) : [...mano, x].slice(-2); cab(); lista(); alCambiar?.(mano); };
  cab();
  return { valor: () => mano, sugiere: i => { auto = i || []; cab(); }, vacia: () => { mano = []; auto = []; caja.hidden = true; cab(); } };
}
