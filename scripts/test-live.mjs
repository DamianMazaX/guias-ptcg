// node scripts/test-live.mjs [archivo.txt ...]
import fs from 'node:fs'; import assert from 'node:assert';
import { leerLive } from '../docs/live.js';
for (const f of process.argv.slice(2)) { const r = leerLive(fs.readFileSync(f, 'utf8')); console.log(f.split(/[\\/]/).pop(), r && { yo: r.jugadores[r.yo], primero: r.jugadores[r.primero], gana: r.jugadores[r.ganador], motivo: r.motivo, turnos: r.turnos.length, mull: r.mulligans, premios: r.premios, dano: r.dano, vistos: r.vistos.map(v => Object.keys(v).slice(0, 14).join(', ')) }); }
const en = `Setup\nAna Uno chose tails for the opening coin flip.\nBeto won the coin toss.\nAna Uno drew 7 cards for the opening hand.\n- 7 drawn cards.\n   • Dreepy, Budew\nBeto drew 7 cards for the opening hand.\n- 7 drawn cards.\nBeto took 2 mulligans.\nAna Uno played Dreepy to the Active Spot.\nBeto played (sv6_1) Budew to the Active Spot.\n\nTurn # 1 - Beto's Turn\nBeto's Budew used Itchy Pollen on Ana Uno’s Dreepy for 10 damage.\n\nTurn # 1 - Ana Uno's Turn\nAna Uno evolved Dreepy to Drakloak in the Active Spot.\nAna Uno's Drakloak used Dragon Headbutt on Beto's Budew for 70 damage.\nBeto's Budew was Knocked Out!\nAna Uno took a Prize card.\nOpponent conceded. Ana Uno wins.`;
let r = leerLive(en);
assert.deepEqual([r.yo, r.primero, r.ganador, r.motivo, r.mulligans, r.premios, r.dano], [0, 1, 0, 'rendición', [0, 2], [1, 0], [70, 10]]);
assert(r.vistos[1].Budew && r.vistos[0].Drakloak); assert.deepEqual(r.turnos[1].premios, [5, 6]);
const es = `Preparación\nAna ha robado 7 cartas de la mano inicial.\n- 7 cartas robadas.\nBeto ha robado 7 cartas de la mano inicial.\n- 7 cartas robadas.\n   • Dreepy\nAna ha declarado un mulligan.\nAna ha puesto en juego a Articuno del Team Rocket en el Puesto Activo.\nTurno de Ana\nAna ha jugado Ultra Ball.\nTurno de Beto\nBeto ha hecho que el Dreepy en Banca evolucione a Drakloak.\nEl Drakloak de Beto ha infligido 70 puntos de daño usando Cabezazo Dragón contra el Articuno del Team Rocket de Ana.\n¡El Articuno del Team Rocket de Ana ha quedado Fuera de Combate!\nBeto ha cogido 2 cartas de Premio.\nTodas las cartas de Premio tomadas. Beto ha ganado.`;
r = leerLive(es);
assert.deepEqual([r.yo, r.primero, r.ganador, r.motivo, r.mulligans, r.premios, r.dano], [1, 0, 1, 'premios', [1, 0], [0, 2], [0, 70]]);
assert(r.vistos[0]['Articuno del Team Rocket'] && r.vistos[0]['Ultra Ball']); assert.equal(leerLive('hola'), null);
console.log('Registros de Live: OK');
