# Guías PTCG

Espacio para analizar mazos competitivos de **Pokémon TCG (físico / PTCG Live, formato Estándar)**, no de TCG Pocket. Responder siempre en español; nombrar las cartas en español con el nombre inglés al menos la primera vez.

## Piezas
- `scripts/sync.mjs`: baja torneos de Limitless (online de 100+ jugadores, 30 días; presenciales, 60 días) y cartas de TCGdex a `docs/data/`. Es incremental. Límite de Limitless: 50 peticiones cada 5 min (el script espera solo).
- `scripts/ptcg.mjs`: consultas `meta`, `mazo`, `carta`, `prob`, `comparar`. Ejecutarlo sin argumentos muestra el uso.
- `docs/`: web móvil (GitHub Pages). `docs/prob.js` es el único motor de probabilidad, compartido con la CLI; tras tocarlo, `node scripts/test-prob.mjs`.
  - `comun.js` utilidades y almacén local, `app.js` meta/torneos/rutas, `mimazo.js` importador, manos y probabilidad, `analisis.js` reconocimiento y propuestas (sin DOM), `diario.js` partidas y torneos, `live.js` lector de registros de TCG Live, `guias.js` guías, `fichas.js` fichas por rival para presenciales (`#/fichas/<mazo>`).
  - `estilo.css`: tema Pokédex propio (carcasa roja, lente, pantalla con marco), claro y oscuro. Inspirado en un diseño ajeno: no copiar sus gráficos.
  - Disrupción en `prob.js`: `EFECTOS`, `disrupcion`, `salidasPorDefecto`. `y: 1` en `cartas.json` = Pokémon Incoloro con habilidad (lo anula la Torre del Team Rocket).
  - `nube.js` cuentas y sincronización con Supabase (`config.js` vacío = solo navegador; esquema en `supabase/esquema.sql`). Una fila por partida, torneo, mazo o guía; la copia local permite apuntar sin cobertura. En `config.js` solo la clave publishable, nunca la secret.
  - `duelo.js` enfrenta dos mazos: a mano abre TCG Masters (ajeno; solo iframe y enlace, no copiar su código) y en automático usa `partida.js` (baraja las dos listas en cada partida: mulligans, premios, manos rotas; no juega los turnos) y sortea el ganador con los cruces reales de `azar.js`, corregidos por las manos rotas frente a las listas típicas del mazo. El peso de una mano rota es una suposición y así se dice en la vista. Debajo, «Líneas para ganar»: textos en `scripts/planes.mjs` (genera `data/planes.json`; relanzarlo al editarlos y revisarlos cuando cambien los núcleos), KO calculados en `lineas.js`. `sprites.js` selector; nombres válidos en `data/sprites.json`.
  - Diario, mazos y guías propias viven en `localStorage` (`mesa.v1`, o `mesa.u.<id>` con cuenta) e IndexedDB: no cambiar esas claves sin migrar, o los usuarios pierden sus datos. Todo texto externo pasa por `esc()`.
  - Al tocar JS/CSS, subir el número de `N` en `docs/sw.js`. Tests: `test-prob`, `test-live`, `test-analisis`, `test-azar`, `test-lineas`, `test-partida`.
  - El repositorio es público: nunca claves, correos ni datos personales.
- `transcripciones/`: textos de vídeos de YouTube. Material ajeno: no se publica ni se copia en las guías; se resume con palabras propias y se enlaza el vídeo.
- `listas/`: listas de prueba en formato PTCG Live.

## Cómo se hace una guía
1. Si `docs/data/meta.json` tiene más de un día, lanzar `sync`.
2. Leer enteras las transcripciones del mazo. Sacar de cada una: lista, decisiones de juego, motivos de cada carta, resultados. Las transcripciones automáticas deforman los nombres: confirmar cada carta con `carta`.
3. `mazo <id>`: separar núcleo (90 %+ de las listas), huecos flexibles y rarezas. Mirar también `presencial`.
4. Elegir lista: partir del núcleo y justificar cada hueco flexible con datos, con el meta actual y con lo que dicen los vídeos. Si una fuente y los datos se contradicen, decirlo.
5. Comprobar: 60 cartas, máximo 4 copias por nombre, 1 AS TÁCTICO, legalidad en Estándar (`carta`), `prob` y `comparar`.
6. Escribir `docs/guias/<slug>.md` y añadirla a `docs/guias/index.json`: `{slug, titulo, resumen, mazo, fecha, lista}` (`lista` en formato `"4 TWM-128,3 TWM-129"`, `mazo` = id de `mazos.json`).
   Secciones (orden pedido por el usuario): Cómo jugarlo · La lista óptima · Manos iniciales, mulligan y bricks · Mejores y peores enfrentamientos · Qué hacer en cada pairing · Errores frecuentes · Nota final (meta y dificultad) · Fuentes.
   Bloques propios, solos en su línea: `{{lista}}`, `{{inicios}}` (50 inicios con mulligan y brick; necesita `inicio` en index.json: papeles clave/doble/busca/ultra/motor/sigue, ver `valorar` en prob.js), `{{disrupcion}}` (aguante a Juez, Sello, Polen, Torre), `{{cruces}}` (datos vivos) y `{{cartas TWM-130 JTG-24}}`. En el texto, `[[TWM-130]]` pone el nombre en español y abre la imagen. Modelo: `docs/guias/dragapult-blaziken.md`.
   Fichas: `docs/guias/<slug>.fichas.json` (`{rival: {plan, sale, cartas, haz, evita}}`, frases cortas sacadas de la guía) y `fichas: true` en index.json.
   Verificar cada cuenta de daño con los textos de las cartas. Los enlaces de partidas de YouTube se leen abriendo la transcripción en el navegador.

## Rigor
- Leer el texto de una carta con `carta` antes de afirmar qué hace; no fiarse de la memoria.
- Dar siempre el número de partidas junto a un porcentaje de victorias. Con menos de 30 no se concluye nada; por debajo de ~200 el margen es de unos ±7 puntos o más.
- Los presenciales solo traen las listas mejor clasificadas: su cuota no es la del torneo entero y no hay datos de enfrentamientos.
- No publicar (push) sin que el usuario lo pida.
