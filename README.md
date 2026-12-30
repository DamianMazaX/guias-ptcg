# Mesa Meta · Guías PTCG

Web para móvil sobre Pokémon TCG competitivo (formato Estándar).

- **Meta y torneos:** datos de [Limitless TCG](https://limitlesstcg.com): online de 100 o más jugadores y presenciales. Se actualizan cada día.
- **Mi mazo:** importa una lista de PTCG Live, la compara con las listas guardadas y propone cambios con sus motivos. Incluye simulador de manos iniciales y probabilidades.
- **Diario:** partidas, torneos ronda a ronda y registros de combate de TCG Live, con estadísticas.
- **Guías:** guías publicadas y un editor para preparar las tuyas desde transcripciones.

## Privacidad

No hay servidor, cuentas ni analítica. El diario, los mazos y las guías propias se guardan solo en el navegador de cada persona. Las imágenes de cartas se cargan desde Limitless.

## Uso en local

```
node scripts/sync.mjs          # descarga torneos nuevos
python scripts/servidor.py     # http://localhost:8123
node scripts/ptcg.mjs          # consultas desde la terminal
```

Tests: `node scripts/test-prob.mjs`, `node scripts/test-live.mjs`, `node scripts/test-analisis.mjs`.

## Créditos

Datos de Limitless TCG y [TCGdex](https://tcgdex.dev). Pokémon y sus cartas son propiedad de The Pokémon Company, Nintendo, Game Freak y Creatures. Proyecto de aficionados sin relación con ellos.
