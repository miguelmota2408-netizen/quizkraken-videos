/* Testes de equilíbrio do motor: node tests/balance.js */
require('../js/elencos.js');
require('../js/meta.js');
require('../js/rotas.js');
require('../js/data.js');
require('../js/ajuste.js');
require('../js/engine.js');
const E = globalThis.Engine, { MAPS } = globalThis.DATA;
E.setSeed(12345);

const mk = (name, ovr) => ({
  name, teamwork: 60,
  players: ['D', 'C', 'I', 'S', 'F'].map((role, i) => ({
    id: name + i, nick: name + i, role, igl: i === 1,
    attrs: { aim: ovr, util: ovr, sense: ovr, clutch: ovr, igl: ovr }
  }))
});

let fail = 0;
const check = (label, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + label); if (!ok) fail++; };

function series(a, b, n) {
  let winA = 0, atkW = 0, rounds = 0, secs = 0;
  const hows = {}, byMap = {};
  for (let i = 0; i < n; i++) {
    const map = MAPS[i % MAPS.length];
    const m = E.createMatch(mk('A', a), mk('B', b), map.id);
    while (!m.over) {
      const r = E.playRound(m);
      rounds++; secs += r.seconds; hows[r.how] = (hows[r.how] || 0) + 1;
      byMap[map.id] = byMap[map.id] || [0, 0];
      byMap[map.id][1]++;
      if (r.winner === r.atk) { atkW++; byMap[map.id][0]++; }
    }
    if (m.winner === 0) winA++;
  }
  return { win: winA / n, atk: atkW / rounds, rpm: rounds / n, secs: secs / rounds, hows, byMap };
}

/* visão: nenhum abate atravessa parede e ninguém pisa fora do mapa */
{
  let walls = 0, off = 0, jumps = 0, kills = 0, steps = 0;
  for (const map of MAPS) for (let g = 0; g < 2; g++) {
    const m = E.createMatch(mk('A', 80), mk('B', 80), map.id);
    while (!m.over) {
      const r = E.playRound(m, null, true);
      r.events.filter(e => e.type === 'kill').forEach(e => { kills++; if (!E.sees(map.id, e.from, e.to)) walls++; });
      r.frames.forEach((f, i) => f.u.forEach((u, k) => {
        steps++; if (!E.isFloor(map.id, ...u.xy)) off++;
        const p = i && r.frames[i - 1].u[k];
        if (p && Math.hypot(u.xy[0] - p.xy[0], u.xy[1] - p.xy[1]) > 130 && !map.tp.length) jumps++;
      }));
    }
  }
  console.log('abates', kills, 'por parede', walls, '| posições', steps, 'fora do piso', off, 'saltos', jumps);
  check('nenhum abate atravessa parede (arredondamento: até 0,5%)', walls / kills < 0.005);
  check('ninguém fora do piso (até 0,5%)', off / steps < 0.005);
  check('ninguém salta pelo mapa', jumps === 0);
}

/* flex: faz a segunda função do mapa */
{
  const T = globalThis.ELENCOS.teams, seen = {};
  let dup = 0, n = 0;
  for (const t of T) for (const map of MAPS) {
    const ps = t.roster.slice(0, 5).map((p, i) => ({ id: t.id + i, role: p.r, pool: p.p })), L = E.lineup(ps), c = E.autoComp(ps, map);
    const r = E.agentRole(c[L.flex]), two = ps.filter(p => E.agentRole(c[p.id]) === r).length > 1;
    n++; if (two) { dup++; (seen[map.id] = seen[map.id] || {})[r] = (seen[map.id][r] || 0) + 1; }
  }
  const top = id => Object.entries(seen[id]).sort((a, b) => b[1] - a[1])[0][0];
  check('flex faz a segunda função em mais de 75% dos casos', dup / n > 0.75);
  check('segunda função muda com o mapa', top('ascent') === 'D' && top('haven') === 'D' && top('icebox') === 'C' && top('summit') === 'S');
}

const even = series(80, 80, 1400);
console.log('iguais', even.win.toFixed(3), 'ataque', even.atk.toFixed(3), 'rounds', even.rpm.toFixed(1), 'seg', even.secs.toFixed(0), even.hows);
console.log(Object.entries(even.byMap).map(([k, v]) => `${k} ${(v[0] / v[1]).toFixed(2)}`).join(' | '));
check('times iguais perto de 50%', Math.abs(even.win - 0.5) < 0.05);
check('lado atacante entre 42% e 55%', even.atk > 0.42 && even.atk < 0.55);
/* o modo rápido (jogos que ninguém assiste) precisa dar o mesmo resultado que o completo */
{
  let atk = 0, r = 0, w5 = 0, w0 = 0;
  for (let g = 0; g < 1300; g++) {
    const id = MAPS[g % MAPS.length].id, m = E.finishMatch(E.createMatch(mk('A', 80), mk('B', 80), id), true);
    w0 += m.winner === 0; m.log.forEach(l => { r++; atk += l.winner === l.atk; });
    w5 += E.finishMatch(E.createMatch(mk('A', 85), mk('B', 80), id), true).winner === 0;
  }
  console.log('rápido: iguais', (w0 / 1300).toFixed(3), 'ataque', (atk / r).toFixed(3), '+5:', (w5 / 1300).toFixed(3));
  check('modo rápido equilibrado', Math.abs(w0 / 1300 - 0.5) < 0.05 && Math.abs(atk / r - 0.515) < 0.03 && w5 / 1300 > 0.65 && w5 / 1300 < 0.82);
}
const up5 = series(85, 80, 700), up12 = series(88, 76, 700);
console.log('+5:', up5.win.toFixed(3), '+12:', up12.win.toFixed(3));
check('+5 de nota vence entre 60% e 85%', up5.win > 0.6 && up5.win < 0.85);
check('+12 de nota vence mais de 85%', up12.win > 0.85);

const m = E.createMatch(mk('A', 80), mk('B', 80), 'bind');
const r = E.playRound(m, null, true);
check('frames gerados', r.frames.length === r.seconds + 1);
E.finishMatch(m);
const s = E.playerStats(m, 0).concat(E.playerStats(m, 1));
check('abates = mortes', s.reduce((t, x) => t + x.k - x.d, 0) === 0);
check('partida termina com 13+', Math.max(m.sides[0].score, m.sides[1].score) >= 13);
const v = E.autoVeto(3, [{}, {}]);
check('veto MD3 gera 3 mapas distintos', new Set(v.maps).size === 3);
process.exit(fail ? 1 : 0);
