/* Simula várias temporadas inteiras sem interface: node tests/career.js */
require('../js/elencos.js');
require('../js/meta.js');
require('../js/rotas.js');
require('../js/data.js');
require('../js/ajuste.js');
require('../js/engine.js');
require('../js/career.js');
const { Engine: E, Career: C, DATA } = globalThis;

let fail = 0;
const check = (label, ok) => { if (!ok) { console.log('FAIL ' + label); fail++; } };

function play(st, seasons, opens) {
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
        if (s.key === 'ewc') check('EWC com 8 nos playoffs', s.t.entrants.length === 8);
        if (s.key.startsWith('cup')) check('cup com 12', s.t.entrants.length === 12);
        if (/^open.b$/.test(s.key)) check('ciclo 2 com 16', s.t.entrants.length === 16);
        if (s.key.startsWith('league')) check(s.key + ' com 4+ times', s.t.entrants.length >= 4);
        if (s.key === 'champions') check('champions com 8 nos playoffs', s.t.entrants.length === 8);
      }
      JSON.parse(JSON.stringify(st));
      C.nextPhase(st);
    }
    Object.values(st.teams).forEach(t => check(`${t.name} com 5+ jogadores`, t.roster.length >= 5));
  }
  check('temporadas concluídas', st.year === end);
  C.PHASES.filter(p => opens || p.key !== 'openK').forEach(p => check('fase disputada: ' + p.key, seen[p.key]));
  Object.values(st.players).forEach(p => check('atributos válidos', Object.values(p.attrs).every(Number.isFinite) && Number.isFinite(p.morale) && Number.isFinite(p.age)));
  return { matches, seen };
}

/* sem argumento: roda as partes em paralelo, cada uma em seu processo */
const PARTS = ['LOUD', ...Object.keys(DATA.REGIONS), 'regras'];
const part = process.argv[2];
if (!part) {
  const { spawn } = require('child_process');
  let bad = 0, left = PARTS.length;
  PARTS.forEach(p => {
    let out = '';
    const c = spawn(process.execPath, [__filename, p]);
    c.stdout.on('data', d => (out += d)); c.stderr.on('data', d => (out += d));
    c.on('close', code => { console.log(`--- ${p}\n${out.trim()}`); if (code) bad++; if (!--left) { console.log(bad ? `${bad} partes com falha` : 'tudo ok'); process.exit(bad ? 1 : 0); } });
  });
  return;
}
E.setSeed(7);
const t0 = Date.now();
let st = C.newWorld(), r;
if (part === 'LOUD') {
C.takeTeam(st, 'loud', 'Teste', 'extremo');
r = play(st, 3);
console.log('LOUD:', r.matches, 'partidas,', Object.keys(r.seen).join(' '), '| $', st.money, '| conf', st.confidence);
console.log('tempo por temporada:', ((Date.now() - t0) / 3000).toFixed(1) + 's');
console.log(st.history.slice(0, 12).map(h => `${h.year} ${h.event}: ${h.champion}`).join('\n'));
}

for (const region of Object.keys(DATA.REGIONS).filter(x => x === part)) {
  st = C.newWorld();
  const ids = st.free.filter(i => C.ovr(st.players[i]) <= 76).slice(0, 5);
  C.createTeam(st, { name: 'Meu Time', tag: 'MT', color: '#fff', region }, ids, 'Teste');
  Object.keys(C.LEAGUES).forEach(lg => check('liga ' + lg + ' com 5+ times: ' + C.leagueTeams(st, lg).length, C.leagueTeams(st, lg).length >= 5));
  r = play(st, 2, true);
  console.log('novo', region, r.matches, 'partidas | força', C.strength(st, 'user').toFixed(1), '| $', st.money);
}
if (part === 'regras') {
for (const level of Object.keys(C.DIFFS)) {
  st = C.newWorld(); C.takeTeam(st, 'loud', 'T', level);
  check(level + ': valores positivos', Object.values(st.players).every(p => C.value(p) > 0));
  let won = 0;
  for (let i = 0; i < 120; i++) { const m = E.finishMatch(E.createMatch(C.engineTeam(st, 'loud'), C.engineTeam(st, 'nrg'), DATA.MAPS[i % 7].id)); if (m.winner === 0) won++; }
  console.log(level, 'LOUD x NRG por mapa:', (won / 120).toFixed(2), '| caixa', st.money);
}
st = C.newWorld(); C.takeTeam(st, 'loud', 'T', 'medio');
st.free.filter(i => !C.sign(st, i)).length;
check('contratou um reserva', st.teams.loud.roster.length > 5);
const cash = st.money, sold = st.teams.loud.roster[0];
check('venda funciona', C.sell(st, sold) === null && st.money > cash && !st.teams.loud.roster.includes(sold));
/* comissão técnica: contrata, muda a força e paga salário */
st = C.newWorld(); C.takeTeam(st, 'loud', 'T', 'medio'); st.money = 5e6;
const before = C.engineTeam(st, 'loud').edge;
Object.keys(C.STAFF).forEach(role => { const x = st.staffPool.filter(y => y.role === role).sort((a, b) => b.lvl - a.lvl)[0]; check('contrata ' + role, C.hireStaff(st, x.id) === null && C.staffLvl(st, role) === x.lvl); });
check('analista dá vantagem', C.engineTeam(st, 'loud').edge > before);
check('folha da comissão', C.staffPayroll(st) > 0);
check('dispensa', C.fireStaff(st, 'scout') === null && C.staffLvl(st, 'scout') === 0);
}
console.log(fail ? `${fail} falhas` : 'ok');
process.exit(fail ? 1 : 0);
