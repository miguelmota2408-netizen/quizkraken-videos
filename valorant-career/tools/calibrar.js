/* Ajusta o peso do ataque em cada mapa para o motor repetir o % real de rounds do ataque (js/meta.js).
 * Uso: node tools/calibrar.js  → grava js/ajuste.js */
const fs = require('fs'), path = require('path');
const js = f => require(path.join(__dirname, '../js', f));
global.BIAS = {};
['elencos.js', 'meta.js', 'rotas.js', 'data.js', 'engine.js'].forEach(js);
const E = globalThis.Engine, out = {};
const team = n => ({ name: n, teamwork: 60, players: ['D', 'C', 'I', 'S', 'F'].map((role, i) => ({ id: n + i, nick: n + i, role, igl: i === 1, attrs: { aim: 80, util: 80, sense: 80, clutch: 80, igl: 80 } })) });
E.setSeed(777);
for (const map of globalThis.DATA.MAPS) {
  let b = 1, sum = 0;
  const share = n => { let w = 0, r = 0; for (let g = 0; g < n; g++) { const m = E.createMatch(team('A'), team('B'), map.id); while (!m.over) { const x = E.playRound(m); r++; w += x.winner === x.atk; } } return w / r; };
  for (let k = 0; k < 9; k++) { BIAS[map.id] = b; const s = share(45); if (k > 3) sum += b; b *= Math.exp((map.atk / 100 - s) * 2.4 / Math.max(1, k - 1)); }
  BIAS[map.id] = out[map.id] = Math.round(sum / 5 * 1000) / 1000;
  console.log(map.id, 'real', map.atk, 'motor', (share(120) * 100).toFixed(1), 'peso', out[map.id]);
}
fs.writeFileSync(path.join(__dirname, '../js/ajuste.js'), '/* GERADO por tools/calibrar.js */\nglobalThis.BIAS=' + JSON.stringify(out) + ';\n');
