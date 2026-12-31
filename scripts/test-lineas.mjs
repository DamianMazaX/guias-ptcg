import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { golpes } from '../docs/lineas.js';
const J = f => JSON.parse(readFileSync(new URL(`../docs/data/${f}`, import.meta.url))), C = J('cartas.json'), { planes: P, f } = J('planes.json');
const ko = (a, b, h) => golpes(P[a].ataca, P[b].blancos, f, C, h);
assert(ko('dragapult-blaziken', 'mega-excadrill')[0].ko.includes('PBL-65')); // 200 × 2 ≥ 340
assert(!ko('dragapult-blaziken', 'mega-excadrill')[1].ko.includes('PBL-65'));
assert.deepEqual(ko('dragapult-blaziken', 'crustle').map(g => g.nada), [['DRI-12'], ['DRI-12']]);
assert(ko('alakazam-dudunsparce', 'crustle')[0].ko.includes('DRI-12') && !ko('alakazam-dudunsparce', 'lucario-hariyama')[0].ko.includes('MEG-77')); // contadores: sin debilidad
assert(ko('basic-box', 'dragapult', true)[2].ko.includes('TWM-130') && !ko('basic-box', 'dragapult', false)[2].ko.includes('TWM-130'));
for (const [k, p] of Object.entries(P)) for (const x of ['ini', 'monta', 'no', 'gana']) assert(p[x].length, `${k} ${x}`);
console.log('Líneas: OK');
