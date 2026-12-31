/* Simula várias temporadas inteiras sem interface: node tests/career.js */
require('../js/data.js');
require('../js/engine.js');
require('../js/career.js');
const { Engine: E, Career: C, DATA } = globalThis;

let fail = 0;
const check = (label, ok) => { if (!ok) { console.log('FAIL ' + label); fail++; } };

function play(st, seasons) {
  const end = st.year + seasons;
  let matches = 0, guard = 0;
  const seen = {};
  while (st.year < end && guard++ < 500) {
    const r = C.advance(st);
    if (r.type === 'match') {
      const win = E.rnd() < 0.5;
      const m = r.match;
      const other = m.a === st.userTeam ? m.b : m.a;
      const winner = win ? st.userTeam : other;
      C.reportUserMatch(st, winner, winner === m.a ? [2, 0] : [0, 2]);
      matches++;
    } else {
      const s = st.stage;
      seen[s.key] = true;
      if (s.t) {
        check(`${s.key}: sem times repetidos`, new Set(s.table).size === s.table.length);
        if (s.key === 'kickoff') check('kickoff com 12 (CN 10+)', s.t.entrants.length >= 10);
        if (s.key.startsWith('masters')) check('masters com 8 nos playoffs', s.t.entrants.length === 8);
        if (s.key === 'champions') check('champions com 8 nos playoffs', s.t.entrants.length === 8);
      }
      JSON.parse(JSON.stringify(st));
      C.nextPhase(st);
    }
    Object.values(st.teams).forEach(t => check(`${t.name} com 5+ jogadores`, t.roster.length >= 5));
  }
  check('temporadas concluídas', st.year === end);
  return { matches, seen };
}

E.setSeed(7);
let st = C.newWorld();
C.takeTeam(st, 'loud', 'Teste');
let r = play(st, 3);
console.log('LOUD:', r.matches, 'partidas,', Object.keys(r.seen).join(' '), '| $', st.money, '| conf', st.confidence);
console.log(st.history.slice(0, 6).map(h => `${h.year} ${h.event}: ${h.champion}`).join('\n'));

for (const region of Object.keys(DATA.REGIONS)) {
  st = C.newWorld();
  const ids = ['D', 'C', 'I', 'S', 'F'].map(role => st.free.map(i => st.players[i]).filter(p => p.role === role && !p.real && C.ovr(p) <= 76)[0].id);
  C.createTeam(st, { name: 'Meu Time', tag: 'MT', color: '#fff', region }, ids, 'Teste');
  r = play(st, 2);
  console.log('novo', region, r.matches, 'partidas | força', C.strength(st, 'user').toFixed(1), '| $', st.money);
}
console.log(fail ? `${fail} falhas` : 'tudo ok');
process.exit(fail ? 1 : 0);
