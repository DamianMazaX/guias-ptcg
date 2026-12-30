// Contrasta las fórmulas exactas con simulación: node scripts/test-prob.mjs
import assert from 'node:assert';
import { mulligan, ver, algunaPremiada, combo } from '../docs/prob.js';
assert(Math.abs(mulligan(10) - 0.2586) < 0.001); // C(50,7)/C(60,7)
const lista = [{ k: 'a', n: 4, basico: true }, { k: 'b', n: 6, basico: true }, { k: 'x', n: 3 }, { k: 'y', n: 1 }, { k: 'z', n: 46 }];
for (const [k, n, bas] of [['a', 4, true], ['x', 3, false], ['y', 1, false]]) for (const r of [0, 1, 4]) {
  const e = ver(n, 10, bas, r), s = combo(lista, [[k]], r, 200000);
  console.log(k, r, e.toFixed(4), s.toFixed(4)); assert(Math.abs(e - s) < 0.006);
}
assert(Math.abs(algunaPremiada(1) - 0.1) < 1e-9);
console.log('OK');
