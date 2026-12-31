# Guías PTCG

Espacio para analizar mazos competitivos de **Pokémon TCG (físico / PTCG Live, formato Estándar)**, no de TCG Pocket. Responder siempre en español; nombrar las cartas en español con el nombre inglés al menos la primera vez.

## Piezas
- `scripts/sync.mjs`: baja torneos de Limitless (online de 100+ jugadores, 30 días; presenciales, 60 días) y cartas de TCGdex a `docs/data/`. Es incremental. Límite de Limitless: 50 peticiones cada 5 min (el script espera solo).
- `scripts/derivados.mjs` (tras `sync`): `data/cruces.json` y `data/tendencias.json`. `scripts/eventos.mjs`: agenda pública de OnyxTCG a `data/eventos.json`; su API no está documentada ni deja leerla desde el navegador, así que una pasada al día y, si falla, se queda la última. Nunca guardar sesiones de Onyx ni quién va inscrito.
- `scripts/ptcg.mjs`: consultas `meta`, `mazo`, `carta`, `prob`, `comparar`. Ejecutarlo sin argumentos muestra el uso.
- `docs/`: web móvil (GitHub Pages). `docs/prob.js` es el único motor de probabilidad, compartido con la CLI; tras tocarlo, `node scripts/test-prob.mjs`.
  - `comun.js` utilidades y almacén local, `app.js` meta/torneos/rutas, `mimazo.js` importador, manos y probabilidad, `analisis.js` reconocimiento y propuestas (sin DOM), `diario.js` partidas y torneos, `live.js` lector de registros de TCG Live, `guias.js` guías, `fichas.js` fichas por rival para presenciales (`#/fichas/<mazo>`).
  - `inicio.js` portada por persona (`#/inicio`), `herramientas.js` vistas `llevar`, `empate`, `tendencias` y `faltan`, `consejo.js` sus cuentas (sin DOM). La colección de cartas y el saludo van en `mio.ajustes` (`col`, `apodo`).
  - `estilo.css`: tema Pokédex propio (carcasa roja, lente, pantalla con marco), claro y oscuro. Inspirado en un diseño ajeno: no copiar sus gráficos.
  - Disrupción en `prob.js`: `EFECTOS`, `disrupcion`, `salidasPorDefecto`. `y: 1` en `cartas.json` = Pokémon Incoloro con habilidad (lo anula la Torre del Team Rocket).
  - `nube.js` cuentas y sincronización con Supabase (`config.js` vacío = solo navegador; esquema en `supabase/esquema.sql`). Una fila por partida, torneo, mazo o guía; la copia local permite apuntar sin cobertura. En `config.js` solo la clave publishable, nunca la secret.
  - `duelo.js` enfrenta dos mazos: a mano abre TCG Masters (ajeno; solo iframe y enlace, no copiar su código) y en automático juega partidas enteras con `motor.js` y las cuenta turno a turno; al lado, y separado, lo que dicen los cruces reales (`azar.js`). No mezclar los dos números ni vender el motor como predicción. Debajo, «Líneas para ganar»: textos en `scripts/planes.mjs` (genera `data/planes.json`; relanzarlo al editarlos y revisarlos cuando cambien los núcleos), KO calculados en `lineas.js`. `sprites.js` selector; nombres válidos en `data/sprites.json`.
  - `motor.js` reglas, daño y jugador automático; `motor-cartas.js` efectos por nombre inglés (Objetos, Partidarios, habilidades, Estadios, Herramientas, ataques especiales). El daño y los efectos simples se leen del texto inglés con expresiones regulares (`leeAtaque`). Al salir cartas nuevas, `node scripts/test-motor.mjs` lista las que no tienen efecto. `node scripts/valida-motor.mjs 20 400 --guarda` lo compara con los cruces reales y escribe `data/motor.json`, que es lo que la web enseña como error: relanzarlo al tocar el motor. Corregir jugadas malas, nunca ajustar números para que cuadren.
  - `scripts/juego.mjs` (tras `sync`) genera `data/juego.json` (PS, ataques, costes) y corrige en `cartas.json` las fases que TCGdex trae mal, comprobándolas en Limitless (`scripts/fases.json`).
  - `partida.js`: solo reparto de manos (mulligan y manos rotas) para «Mi mazo».
  - Diario, mazos y guías propias viven en `localStorage` (`mesa.v1`, o `mesa.u.<id>` con cuenta) e IndexedDB: no cambiar esas claves sin migrar, o los usuarios pierden sus datos. Todo texto externo pasa por `esc()`.
  - Al tocar JS/CSS, subir el número de `N` en `docs/sw.js`. Tests: `test-prob`, `test-live`, `test-analisis`, `test-azar`, `test-lineas`, `test-partida`, `test-consejo`, `test-motor`.
  - El repositorio es público: nunca claves, correos ni datos personales.
- `transcripciones/`: textos de vídeos de YouTube. Material ajeno: no se publica ni se copia en las guías; se resume con palabras propias y se enlaza el vídeo. Lo mismo con guías de pago (Metafy).
- `listas/`: listas de prueba en formato PTCG Live.

## Cómo se hace una guía
1. Si `docs/data/meta.json` tiene más de un día, lanzar `sync`.
2. Leer enteras las transcripciones del mazo. Sacar de cada una: lista, decisiones de juego, motivos de cada carta, resultados. Las transcripciones automáticas deforman los nombres: confirmar cada carta con `carta`.
3. `mazo <id>`: separar núcleo (90 %+ de las listas), huecos flexibles y rarezas. Mirar también `presencial`.
4. Elegir lista: partir del núcleo y justificar cada hueco flexible con datos, con el meta actual y con lo que dicen los vídeos. Si una fuente y los datos se contradicen, decirlo.
5. Comprobar: 60 cartas, máximo 4 copias por nombre, 1 AS TÁCTICO, legalidad en Estándar (`carta`), `prob` y `comparar`.
6. Escribir `docs/guias/<slug>.md` y añadirla a `docs/guias/index.json`: `{slug, titulo, resumen, mazo, fecha, lista, cartas}` (`cartas` = las dos claves de la miniatura; `lista` en formato `"4 TWM-128,3 TWM-129"`, `mazo` = id de `mazos.json`).
   Secciones (orden pedido por el usuario): Cómo jugarlo · La lista óptima · Manos iniciales, mulligan y bricks · Mejores y peores enfrentamientos · Qué hacer en cada pairing · Errores frecuentes · Nota final (meta y dificultad) · Fuentes.
   Bloques propios, solos en su línea: `{{lista}}`, `{{inicios}}` (50 inicios con mulligan y brick; necesita `inicio` en index.json: papeles clave/doble/busca/ultra/motor/sigue, ver `valorar` en prob.js), `{{disrupcion}}` (aguante a Juez, Sello, Polen, Torre), `{{cruces}}` (datos vivos) y `{{cartas TWM-130 JTG-24}}`. En el texto, `[[TWM-130]]` pone el nombre en español y abre la imagen. Modelo: `docs/guias/dragapult-blaziken.md`.
   Fichas: `docs/guias/<slug>.fichas.json` (`{rival: {plan, sale, cartas, haz, evita}}`, frases cortas sacadas de la guía) y `fichas: true` en index.json.
   Verificar cada cuenta de daño con los textos de las cartas. Los enlaces de partidas de YouTube se leen abriendo la transcripción en el navegador.

## Rigor
- Leer el texto de una carta con `carta` antes de afirmar qué hace; no fiarse de la memoria.
- Dar siempre el número de partidas junto a un porcentaje de victorias. Con menos de 30 no se concluye nada; por debajo de ~200 el margen es de unos ±7 puntos o más.
- Los presenciales solo traen las listas mejor clasificadas: su cuota no es la del torneo entero y no hay datos de enfrentamientos.
- No publicar (push) sin que el usuario lo pida.
