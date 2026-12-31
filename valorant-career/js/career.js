/* Modo carreira: temporada, torneios, elenco, finanças. Estado 100% serializável em JSON. */
(function (G) {
  'use strict';
  const { TEAMS, FREE_AGENTS, AGENTS, MAPS, REGIONS } = G.DATA;
  const E = G.Engine;
  const { rnd, ri, pick, clamp } = E;

  /* ---------- dificuldades ---------- */
  const DIFFS = {
    facil: { name: 'Fácil', bonus: 4, money: 1.8, sponsor: 1.5, buyout: 0.8, sell: 1.1, rep: 14, loss: 0.5, fail: 8, limit: 88,
      desc: 'Seu time joga acima da nota, dinheiro sobra e a diretoria tem paciência.' },
    medio: { name: 'Médio', bonus: 2, money: 1.3, sponsor: 1.2, buyout: 1, sell: 1, rep: 9, loss: 0.8, fail: 18, limit: 85,
      desc: 'Uma pequena vantagem em jogo e orçamento folgado.' },
    dificil: { name: 'Difícil', bonus: 0, money: 1, sponsor: 1, buyout: 1.25, sell: 0.85, rep: 5, loss: 1, fail: 22, limit: 82,
      desc: 'Sem vantagem nenhuma. Multas caras e diretoria exigente.' },
    extremo: { name: 'Extremo', bonus: 0, money: 0.8, sponsor: 0.85, buyout: 1.5, sell: 0.75, rep: 2, loss: 1.5, fail: 35, limit: 80, real: true,
      desc: 'Simulação realista: o coach só fala no início do mapa, no intervalo e no timeout, a compra é do time, há cansaço, barreira de idioma, notas dos rivais aproximadas e clubes que não vendem.' }
  };
  const diff = st => DIFFS[st.diff] || DIFFS.medio;

  /* idioma principal por nacionalidade (usado no Extremo) */
  const LANG = {};
  Object.entries({ pt: 'br pt', es: 'ar cl mx co pe es uy do', en: 'us ca gb au bm sg', ru: 'ru ua kz kg md', kr: 'kr', zh: 'cn hk tw', jp: 'jp', tr: 'tr', fr: 'fr be', id: 'id my' })
    .forEach(([l, fs]) => fs.split(' ').forEach(f => (LANG[f] = l)));
  function outsiders(players) {
    const count = {};
    players.forEach(p => { if (p.flag) { const l = LANG[p.flag] || 'outro'; count[l] = (count[l] || 0) + 1; } });
    const total = Object.values(count).reduce((a, b) => a + b, 0);
    return total ? total - Math.max(...Object.values(count)) : 0;
  }

  /* ---------- jogadores ---------- */
  const NICK_A = ['kai', 'zy', 'nox', 'vex', 'lu', 'pix', 'ren', 'sky', 'dex', 'mor', 'fz', 'tk', 'ryu', 'ax', 'bolt', 'iv', 'neo', 'qz', 'sam', 'jin'];
  const NICK_B = ['ro', 'n', 'ix', 'er', 'o', 'us', 'ky', 'za', 'th', 'on', 'i', 'a', 'ss', 'ko', 'ry', 'um', 'el', 'ash', 'ito', 'en'];
  const salaryFor = ovr => Math.round(60000 * Math.pow(1.115, ovr - 70) / 1000) * 1000;

  function makePlayer(st, nick, role, ovr, age, igl, real) {
    const id = 'p' + (st.nextId++);
    const spread = () => clamp(ovr + ri(-5, 5), 40, 99);
    const attrs = { aim: spread(), util: spread(), sense: spread(), clutch: spread(), igl: igl ? clamp(ovr + ri(-4, 8), 60, 99) : ri(30, 60) };
    if (role === 'D') attrs.aim = clamp(attrs.aim + 3, 40, 99);
    if (role === 'I' || role === 'C') attrs.util = clamp(attrs.util + 3, 40, 99);
    if (role === 'S') attrs.sense = clamp(attrs.sense + 3, 40, 99);
    const roles = role === 'F' ? ['D', 'I', 'S'] : [role];
    const pool = [];
    while (pool.length < 3) { const a = pick(AGENTS[pick(roles)]); if (!pool.includes(a)) pool.push(a); }
    const p = {
      id, nick, role, age, igl: !!igl, real: !!real, attrs, pool,
      potential: clamp(ovr + (age <= 19 ? ri(5, 12) : age <= 22 ? ri(2, 8) : ri(0, 2)), ovr, 99),
      consistency: ri(55, 92), morale: 75, form: 0, salary: salaryFor(ovr), contract: ri(1, 2),
      career: { maps: 0, k: 0, d: 0, ratingSum: 0 }
    };
    st.players[id] = p;
    return p;
  }
  const ovr = p => {
    const a = p.attrs;
    return Math.round(a.aim * 0.38 + a.util * 0.22 + a.sense * 0.22 + a.clutch * 0.18);
  };
  const value = p => {
    const age = p.age <= 20 ? 1.35 : p.age <= 23 ? 1.15 : p.age <= 26 ? 1 : 0.65;
    const pot = 1 + Math.max(0, p.potential - ovr(p)) * 0.04;
    return Math.round(50000 * Math.pow(1.19, ovr(p) - 70) * age * pot * (0.7 + 0.15 * p.contract) / 1000) * 1000;
  };
  function addReal(st, x) {
    const p = makePlayer(st, x.n, x.r, x.o, x.a, x.i, true);
    ['aim', 'util', 'sense', 'clutch'].forEach((k, i) => (p.attrs[k] = x.s[i]));
    p.flag = x.f; p.stats = x.st; if (x.e) p.ageEst = 1;
    if (x.p.length) p.pool = x.p;
    return p;
  }
  function genNick(st) {
    let n, tries = 0;
    const used = new Set(Object.values(st.players).map(p => p.nick.toLowerCase()));
    do { n = pick(NICK_A) + pick(NICK_B) + (tries++ > 30 ? ri(1, 99) : ''); } while (used.has(n.toLowerCase()));
    return rnd() < 0.35 ? n[0].toUpperCase() + n.slice(1) : n;
  }
  function genPlayer(st, role, lo, hi, young) {
    const p = makePlayer(st, genNick(st), role || pick(['D', 'C', 'I', 'S', 'F']), ri(lo, hi), young ? ri(16, 19) : ri(19, 25), false, false);
    if (young) p.potential = clamp(ovr(p) + ri(7, 18), 60, 96);
    return p;
  }
  /* ---------- mundo ---------- */
  function newWorld() {
    const st = { v: 2, nextId: 1, players: {}, teams: {}, free: [], year: 2027, news: [], history: [], log: [] };
    TEAMS.forEach(t => {
      const team = { id: t.id, name: t.name, tag: t.tag, region: t.region, color: t.color, tier: t.tier, partner: t.partner, lg: t.lg, roster: [], points: 0, teamwork: ri(55, 70), mapProf: {}, coach: t.partner ? ri(65, 85) : ri(50, 70), staffLvl: t.partner ? ri(2, 4) : t.tier === 1 ? ri(1, 3) : ri(0, 2), comps: {} };
      MAPS.forEach(m => (team.mapProf[m.id] = ri(48, 74)));
      t.roster.forEach(x => team.roster.push(addReal(st, x).id));
      st.teams[t.id] = team;
    });
    FREE_AGENTS.forEach(x => st.free.push(addReal(st, x).id));
    ['D', 'C', 'I', 'S', 'F'].forEach(r => {
      for (let i = 0; i < 6; i++) st.free.push(genPlayer(st, r, 64, 77).id);
      for (let i = 0; i < 3; i++) st.free.push(genPlayer(st, r, 58, 69, true).id);
    });
    return st;
  }

  const user = st => st.teams[st.userTeam];
  const roster = (st, id) => st.teams[id].roster.map(p => st.players[p]);
  const starters = (st, id) => roster(st, id).slice(0, 5);
  const strength = (st, id) => starters(st, id).reduce((s, p) => s + ovr(p), 0) / Math.max(1, starters(st, id).length);
  const payroll = (st, id) => roster(st, id).reduce((s, p) => s + p.salary, 0);
  const news = (st, text) => { st.news.unshift({ year: st.year, text }); st.news.length = Math.min(st.news.length, 60); };

  /* ---------- início da carreira ---------- */
  function takeTeam(st, teamId, coachName, level) {
    st.diff = level || 'medio';
    st.userTeam = teamId; st.coach = coachName || 'Coach';
    const t = user(st);
    st.money = Math.round((payroll(st, teamId) * (t.partner ? 0.6 : 0.5) + (t.partner ? 600000 : 250000)) * diff(st).money);
    startSeason(st);
    news(st, `${st.coach} assume o comando de ${t.name}.`);
  }
  const CREATE_BUDGET = 1300000;
  const createBudget = level => Math.round(CREATE_BUDGET * (DIFFS[level] || DIFFS.medio).money);
  function createTeam(st, info, playerIds, coachName, level) {
    st.diff = level || 'medio';
    const id = 'user';
    const team = { id, name: info.name, tag: info.tag, region: info.region, color: info.color, tier: 2, partner: false, src: 'user', roster: playerIds.slice(), points: 0, teamwork: 45, mapProf: {}, coach: 60, lg: info.lg || HOME_LEAGUE[info.region], comps: {} };
    MAPS.forEach(m => (team.mapProf[m.id] = 50));
    st.teams[id] = team;
    st.free = st.free.filter(p => !playerIds.includes(p));
    const ps = playerIds.map(p => st.players[p]);
    if (!ps.some(p => p.igl)) { const c = [...ps].sort((a, b) => b.attrs.sense - a.attrs.sense)[0]; c.igl = true; c.attrs.igl = clamp(c.attrs.sense - 4, 50, 90); }
    ps.forEach(p => (p.contract = 2));
    st.userTeam = id; st.coach = coachName || 'Coach';
    st.money = createBudget(st.diff) - Math.round(payroll(st, id) * 0.25);
    startSeason(st);
    news(st, `${info.name} é fundado e vai disputar as classificatórias abertas de ${REGIONS[info.region]}.`);
  }

  /* ---------- temporada ---------- */
  /* Calendário 2027. Oficiais: cinco ciclos de classificatória, Kickoff, Cups, Masters, Champions e a Esports World Cup.
   * Tier 2: as ligas Challengers, com os nomes e times de 2026 (no calendário real de 2027 elas deram lugar às classificatórias abertas). */
  const PHASES = [
    { key: 'openK', name: 'Classificatória do Kickoff', when: 'nov–dez', window: true },
    { key: 'kickoff', name: 'Kickoff', when: '14 jan – 7 fev', window: true, pay: true },
    { key: 'league1', name: 'Challengers 1', when: 'jan–fev', window: true, tier2: true },
    { key: 'open1a', name: 'Classificatória · Etapa 1, ciclo 1', when: 'jan–fev', window: false },
    { key: 'masters1', name: 'Masters Seoul', when: '20 fev – 7 mar', window: false },
    { key: 'open1b', name: 'Classificatória · Etapa 1, ciclo 2', when: 'março', window: true, pay: true },
    { key: 'cup1', name: 'Cup 1', when: '29 abr – 23 mai', window: false },
    { key: 'league2', name: 'Challengers 2', when: 'abr–mai', window: true, tier2: true },
    { key: 'open2a', name: 'Classificatória · Etapa 2, ciclo 1', when: 'maio', window: true },
    { key: 'masters2', name: 'Masters València', when: '5 – 20 jun', window: false },
    { key: 'open2b', name: 'Classificatória · Etapa 2, ciclo 2', when: 'jun–jul', window: true, pay: true },
    { key: 'ewc', name: 'Esports World Cup', when: 'meados do ano', window: false },
    { key: 'cup2', name: 'Cup 2', when: 'ago', window: false },
    { key: 'champions', name: 'Champions Austin', when: '16 set – 10 out', window: false, pay: true },
    { key: 'offseason', name: 'Offseason', when: 'out–nov', window: true }
  ];
  const LEAGUES = { NA: 'América do Norte', BR: 'Brasil', LATAM: 'América Latina', TR: 'Turquia', FR: 'França', ES: 'Espanha', DACH: 'DACH', NE: 'Norte e Leste Europeu', KR: 'Coreia', JP: 'Japão', SEA: 'Sudeste Asiático', SA: 'Sul da Ásia', CN: 'China' };
  const LEAGUE_NAMES = { NA: 'North America ACE', BR: 'Brazil Gamers Club', LATAM: 'LATAM ACE', TR: 'Türkiye Birlik', FR: 'France Revolution', ES: 'Spain Rising', DACH: 'DACH Evolution', NE: 'North//East', KR: 'Korea WDG', JP: 'Japan', SEA: 'Southeast Asia', SA: 'South Asia', CN: 'China Evolution Series' };
  const REGION_LEAGUES = { AM: ['NA', 'BR', 'LATAM'], EMEA: ['TR', 'FR', 'ES', 'DACH', 'NE'], PAC: ['KR', 'JP', 'SEA', 'SA'], CN: ['CN'] };
  const HOME_LEAGUE = { AM: 'BR', EMEA: 'ES', PAC: 'SEA', CN: 'CN' };
  const CITY = {
    kickoff: { AM: 'São Paulo', EMEA: 'Berlim', PAC: 'Bangkok', CN: 'Hangzhou' },
    cup1: { AM: 'Cidade do México', EMEA: 'Varsóvia', PAC: 'Manila', CN: 'Wuhan' },
    cup2: { AM: 'Rio de Janeiro', EMEA: 'Istambul', PAC: 'Tóquio', CN: 'Xangai' }
  };
  const isOpen = key => key.startsWith('open');
  const isIntl = key => key.startsWith('masters') || key === 'champions' || key === 'ewc';

  function startSeason(st) {
    st.phase = 0; st.stage = null;
    Object.values(st.teams).forEach(t => (t.points = 0));
    st.season = [];
    st.qual = { kickoff: {}, masters: {}, cup: {}, invite: {} };
    refreshStaff(st);
    const s = strength(st, st.userTeam);
    const better = Object.values(st.teams).filter(t => t.region === user(st).region && t.id !== st.userTeam && strength(st, t.id) > s).length;
    const goal = !user(st).partner && better > 6 ? 'kickoff' : better <= 1 ? 'champions' : better <= 4 ? 'masters' : 'cup';
    st.goal = { key: goal, text: { kickoff: 'Classificar-se para o Kickoff', cup: 'Chegar a uma Cup', masters: 'Disputar um Masters', champions: 'Disputar o Champions' }[goal], done: false };
    if (st.confidence === undefined) st.confidence = 60;
    if (user(st).partner) { // parceiros entram direto no Kickoff
      st.qual.openK = {};
      Object.keys(REGIONS).forEach(r => (st.qual.openK[r] = standings(runAll(st, regionalTourney(st, 'openK', r))).slice(0, openSlots(st, r))));
      st.phase = 1;
    }
  }

  const phaseInfo = st => {
    const p = PHASES[st.phase];
    const me = user(st), city = CITY[p.key];
    const extra = city ? city[me.region] : p.tier2 ? LEAGUE_NAMES[homeLeague(st)] : '';
    return Object.assign({}, p, { title: extra ? `${p.name} · ${extra}` : p.name });
  };

  /* liga regional que o usuário acompanha: a do time dele ou, se for parceiro, a primeira da região */
  const homeLeague = st => { const t = user(st); return t.lg && !t.partner ? t.lg : ({ loud: 'BR', mibr: 'BR', lev: 'LATAM', kru: 'LATAM', kc: 'FR', vit: 'FR', m8: 'FR', th: 'ES', geng: 'KR', t1: 'KR', zeta: 'JP' })[t.id] || ({ AM: 'NA', EMEA: 'TR', PAC: 'SEA', CN: 'CN' })[t.region]; };

  /* ---------- torneio genérico por "vidas" ---------- */
  function tourney(label, entrants, o) {
    return Object.assign({ label, entrants: entrants.slice(), lives: 2, target: 1, wins: 0, bo: 3, losses: {}, won: {}, out: [], through: [], queue: [], results: [], round: 0, done: false, titleFinal: false }, o);
  }
  const aliveIn = tn => tn.entrants.filter(id => (tn.losses[id] || 0) < tn.lives && !tn.through.includes(id));

  function makeRound(tn) {
    const alive = aliveIn(tn);
    const finished = tn.wins ? alive.length === 0 : alive.length <= tn.target;
    if (finished) {
      if (tn.titleFinal && !tn.titlePlayed && alive.length >= 2) {
        tn.titlePlayed = true;
        const top = [...alive].sort((a, b) => (tn.losses[a] || 0) - (tn.losses[b] || 0));
        tn.queue = [{ a: top[0], b: top[1], bo: 5, title: true }];
        return;
      }
      tn.done = true; return;
    }
    tn.round++;
    const groups = {};
    alive.forEach(id => { const l = tn.losses[id] || 0; (groups[l] = groups[l] || []).push(id); });
    let carry = [];
    const pairs = [];
    Object.keys(groups).sort().forEach(k => {
      const g = carry.concat(groups[k].map(id => [rnd(), id]).sort((a, b) => a[0] - b[0]).map(x => x[1]));
      carry = [];
      while (g.length >= 2) pairs.push([g.shift(), g.pop()]);
      carry = g;
    });
    if (!pairs.length && alive.length >= 2) pairs.push([alive[0], alive[1]]);
    /* não eliminar além da meta */
    let canOut = tn.wins ? 99 : alive.length - tn.target;
    tn.queue = [];
    pairs.forEach(([a, b]) => {
      const lethal = (tn.losses[a] || 0) === tn.lives - 1 || (tn.losses[b] || 0) === tn.lives - 1;
      if (lethal) { if (canOut <= 0) return; canOut--; }
      const isFinal = !tn.wins && tn.target === 1 && alive.length === 2;
      tn.queue.push({ a, b, bo: isFinal ? 5 : tn.bo });
    });
  }

  function applyResult(st, tn, m, winner, score) {
    const loser = winner === m.a ? m.b : m.a;
    tn.results.push({ a: m.a, b: m.b, winner, score, round: tn.round, title: !!m.title });
    if (m.title) tn.champion = winner;
    else {
      tn.losses[loser] = (tn.losses[loser] || 0) + 1;
      tn.won[winner] = (tn.won[winner] || 0) + 1;
      if (tn.losses[loser] >= tn.lives) tn.out.push(loser);
      if (tn.wins && tn.won[winner] >= tn.wins) tn.through.push(winner);
    }
  }
  function standings(tn) {
    const alive = aliveIn(tn).sort((a, b) => (tn.losses[a] || 0) - (tn.losses[b] || 0) || (tn.won[b] || 0) - (tn.won[a] || 0));
    const top = tn.through.concat(alive);
    if (tn.champion) { top.splice(top.indexOf(tn.champion), 1); top.unshift(tn.champion); }
    return top.concat(tn.out.slice().reverse());
  }

  /* ---------- montagem de partidas ---------- */
  function engineTeam(st, id) {
    const t = st.teams[id];
    const players = starters(st, id);
    const edge = (id === st.userTeam ? diff(st).bonus : 0) - (diff(st).real ? outsiders(players) * 0.9 : 0) + prepEdge(st, id);
    const mine = id === st.userTeam;
    return { id, name: t.name, players, teamwork: t.teamwork, mapProf: t.mapProf, coach: t.coach + (mine ? staffLvl(st, 'assist') * 6 : 0), clutch: mine ? staffLvl(st, 'mental') : (t.staffLvl || 0) / 2, comp: {}, flex: t.flex, edge };
  }
  function afterMap(st, match) {
    match.sides.forEach((s, i) => {
      const won = match.winner === i;
      E.playerStats(match, i).forEach(r => {
        const p = st.players[r.id];
        p.career.maps++; p.career.k += r.k; p.career.d += r.d; p.career.ratingSum += r.rating;
        p.form = clamp(p.form * 0.8 + (r.rating - 1) * 2, -4, 4);
        p.morale = clamp(p.morale + (won ? 2 : -2 + (s.team.id === st.userTeam ? 0.35 * staffLvl(st, 'mental') : 0)), 40, 99);
        if (diff(st).real) p.fatigue = Math.min(100, (p.fatigue || 0) + 4);
      });
      const t = st.teams[s.team.id];
      t.teamwork = clamp(t.teamwork + 0.4 + (t.id === st.userTeam ? 0.08 * staffLvl(st, 'assist') : 0), 30, 95);
      t.mapProf[match.map.id] = clamp(t.mapProf[match.map.id] + 0.8, 30, 95);
    });
  }
  function simSeries(st, a, b, bo) {
    const veto = E.autoVeto(bo, [st.teams[a].mapProf, st.teams[b].mapProf], st.pool);
    const need = Math.ceil(bo / 2), score = [0, 0], maps = [];
    const ta = engineTeam(st, a), tb = engineTeam(st, b);
    for (const id of veto.maps) {
      const m = E.finishMatch(E.createMatch(ta, tb, id), true);
      afterMap(st, m); score[m.winner]++;
      maps.push({ map: id, score: [m.sides[0].score, m.sides[1].score] });
      if (score[m.winner] >= need) break;
    }
    return { winner: score[0] > score[1] ? a : b, score, maps };
  }

  /* ---------- fases ---------- */
  const regionTeams = (st, r) => Object.values(st.teams).filter(t => t.region === r).map(t => t.id);
  const openSlots = (st, r) => Math.max(1, 12 - regionTeams(st, r).filter(id => st.teams[id].partner).length);
  const bySeed = (st, ids) => ids.slice().sort((a, b) => strength(st, b) - strength(st, a));
  const byPoints = (st, ids) => ids.slice().sort((a, b) => st.teams[b].points - st.teams[a].points || strength(st, b) - strength(st, a));

  function runAll(st, tn) {
    while (!tn.done) {
      if (!tn.queue.length) { makeRound(tn); continue; }
      const m = tn.queue.shift();
      const r = simSeries(st, m.a, m.b, m.bo);
      applyResult(st, tn, m, r.winner, r.score);
    }
    return tn;
  }

  /* cria o torneio da fase para a região r (ou para a liga r, no Circuito Regional) */
  const nonPartners = (st, r) => regionTeams(st, r).filter(id => !st.teams[id].partner);
  function leagueTeams(st, lg) {
    const r = Object.keys(REGION_LEAGUES).find(k => REGION_LEAGUES[k].includes(lg));
    return bySeed(st, nonPartners(st, r).filter(id => (st.teams[id].tier === 2 || lg === 'CN' || id === st.userTeam) && (st.teams[id].lg || HOME_LEAGUE[r]) === lg)).slice(0, 12);
  }
  function regionalTourney(st, key, r) {
    const partners = regionTeams(st, r).filter(id => st.teams[id].partner), open = nonPartners(st, r);
    if (key === 'openK') return tourney('Classificatória aberta', open, { bo: 1, target: Math.max(1, Math.min(open.length - 1, openSlots(st, r))) });
    if (key === 'kickoff') return tourney('Kickoff (tripla eliminação)', partners.concat(st.qual.openK[r] || []).slice(0, 12), { lives: 3, target: 2, titleFinal: true });
    if (key === 'open1a' || key === 'open2a') { // parceiros e campeões das Challengers entram direto no ciclo 2
      const invited = (st.qual.invite[key] || []).filter(id => open.includes(id)).slice(0, 3);
      const field = open.filter(id => !invited.includes(id));
      return tourney('Classificatória aberta · ciclo 1', field, { bo: 1, invited, target: Math.max(1, Math.min(field.length - 1, 16 - partners.length - invited.length)) });
    }
    if (key === 'open1b' || key === 'open2b') {
      const field = partners.concat(st.qual[key === 'open1b' ? 'open1a' : 'open2a'][r]);
      return tourney('Classificatória aberta · ciclo 2', field, { target: Math.min(12, field.length - 1) });
    }
    return tourney('Cup (dupla eliminação)', st.qual[key === 'cup1' ? 'open1b' : 'open2b'][r], {});
  }
  const leagueTourney = (st, lg) => tourney('Challengers ' + LEAGUE_NAMES[lg], leagueTeams(st, lg), {});

  function beginPhase(st) {
    const info = phaseInfo(st), key = info.key, me = user(st);
    if (info.pay) {
      const sal = Math.round((payroll(st, st.userTeam) + staffPayroll(st)) / 4);
      const rank = byPoints(st, regionTeams(st, me.region)).indexOf(me.id);
      const sponsor = Math.round(((me.partner ? 330000 : 120000) + Math.max(0, 8 - rank) * 12000 + st.confidence * 600) * diff(st).sponsor);
      st.money += sponsor - sal;
      st.log.unshift({ year: st.year, text: `${info.title}: patrocínio +$${sponsor.toLocaleString('pt-BR')}, salários -$${sal.toLocaleString('pt-BR')}` });
    }
    Object.values(st.players).forEach(p => { if (p.fatigue) p.fatigue = Math.max(0, p.fatigue - 25 - 4 * staffLvl(st, 'mental')); });
    if (key === 'offseason') { offseason(st); st.stage = { key, done: true, t: null }; return; }
    let tn;
    if (info.tier2) tn = leagueTourney(st, homeLeague(st));
    else if (!isIntl(key)) {
      tn = regionalTourney(st, key, me.region);
    } else if (key.startsWith('masters')) {
      const src = key === 'masters1' ? st.qual.kickoff : st.qual.cup;
      const seeds1 = [], others = [];
      Object.keys(REGIONS).forEach(r => { seeds1.push(src[r][0]); others.push(src[r][1], src[r][2]); });
      tn = tourney('Fase Suíça', others, { wins: 2 });
      tn.byes = seeds1;
    } else {
      const field = [];
      Object.keys(REGIONS).forEach(r => field.push(...byPoints(st, regionTeams(st, r)).slice(0, 4)));
      tn = tourney('Fase Suíça', field, { wins: 2 });
      tn.byes = [];
    }
    st.stage = { key, t: tn, done: false };
    if (tn.entrants.concat(tn.byes || []).includes(st.userTeam)) markGoal(st, key);
  }

  function markGoal(st, key) {
    const g = st.goal;
    const hit = (g.key === 'kickoff' && key === 'kickoff') || (g.key === 'cup' && (key === 'cup1' || key === 'cup2')) ||
      (g.key === 'masters' && (key === 'masters1' || key === 'masters2')) || (g.key === 'champions' && key === 'champions');
    if (hit && !g.done) { g.done = true; st.confidence = clamp(st.confidence + 20, 0, 100); news(st, `Objetivo cumprido: ${g.text}!`); }
  }

  const PRIZE = {
    kickoff: [120000, 80000, 50000], cup1: [200000, 120000, 80000, 50000], cup2: [200000, 120000, 80000, 50000],
    masters1: [500000, 320000, 220000, 160000, 100000, 100000, 60000, 60000], masters2: [500000, 320000, 220000, 160000, 100000, 100000, 60000, 60000],
    champions: [1500000, 750000, 450000, 300000, 180000, 180000, 120000, 120000],
    ewc: [500000, 230000, 150000, 100000, 60000, 60000, 40000, 40000],
    league1: [40000, 22000, 12000, 6000], league2: [60000, 32000, 18000, 9000]
  };
  const POINTS = { kickoff: [4, 3, 2], cup1: [6, 4, 3, 2], cup2: [6, 4, 3, 2], masters1: [10, 7, 5, 4, 3, 3, 2, 2], masters2: [10, 7, 5, 4, 3, 3, 2, 2] };
  const APPEAR = { kickoff: 100000, cup1: 100000, cup2: 100000, masters1: 200000, masters2: 200000, champions: 400000 };

  function reward(st, key, table) {
    table.forEach((id, i) => { if (POINTS[key] && POINTS[key][i]) st.teams[id].points += POINTS[key][i]; });
    const pos = table.indexOf(st.userTeam);
    if (pos < 0) return null;
    let money = (PRIZE[key] && PRIZE[key][pos]) || 0;
    if (!user(st).partner && APPEAR[key]) money += APPEAR[key];
    st.money += money;
    if (money) st.log.unshift({ year: st.year, text: `${phaseInfo(st).title}: ${pos + 1}º lugar, +$${money.toLocaleString('pt-BR')}` });
    const size = table.length;
    const delta = (0.5 - pos / Math.max(1, size - 1)) * 10;
    st.confidence = clamp(st.confidence + Math.round(delta < 0 ? delta * diff(st).loss : delta), 0, 100);
    return pos + 1;
  }

  /* encerra o torneio atual da fase; pode abrir um segundo estágio (playoffs) */
  function closeTourney(st) {
    const stage = st.stage, key = stage.key, tn = stage.t, me = user(st);
    const intl = isIntl(key), tier2 = key.startsWith('league');
    if (intl && !stage.playoffs) {
      const field = (tn.byes || []).concat(standings(tn).slice(0, tn.through.length));
      stage.swiss = tn; stage.swissTable = standings(tn);
      stage.playoffs = true;
      stage.t = tourney('Playoffs (dupla eliminação)', field, {});
      return false;
    }
    let table = standings(tn);
    if (intl) table = table.concat(stage.swissTable.filter(id => !table.includes(id)));
    const champs = []; // campeões de todas as regiões, para a aba Circuito
    if (tier2) {
      const next = key === 'league1' ? 'open1a' : 'open2a'; // campeões das ligas pulam o ciclo 1 da classificatória seguinte
      if (table[0]) champs.push({ where: LEAGUE_NAMES[homeLeague(st)], id: table[0] });
      Object.values(REGION_LEAGUES).flat().filter(lg => lg !== homeLeague(st)).forEach(lg => {
        const tbl = standings(runAll(st, leagueTourney(st, lg)));
        if (tbl[0]) champs.push({ where: LEAGUE_NAMES[lg], id: tbl[0] });
      });
      st.qual.invite[next] = champs.map(c => c.id);
      champs.forEach(c => { const t = st.teams[c.id]; t.teamwork = clamp(t.teamwork + 3, 30, 95); });
    } else if (!intl) {
      Object.keys(REGIONS).forEach(r => {
        const tbl = r === me.region ? table : standings(runAll(st, regionalTourney(st, key, r)));
        champs.push({ where: REGIONS[r], id: tbl[0] });
        if (key === 'openK') { st.qual.openK = st.qual.openK || {}; st.qual.openK[r] = tbl.slice(0, openSlots(st, r)); }
        else if (key === 'open1a' || key === 'open2a') {
          const tn2 = r === me.region ? tn : null;
          const invited = tn2 ? tn2.invited : (st.qual.invite[key] || []).filter(id => nonPartners(st, r).includes(id)).slice(0, 3);
          const n = 16 - regionTeams(st, r).filter(id => st.teams[id].partner).length - invited.length;
          st.qual[key] = st.qual[key] || {}; st.qual[key][r] = invited.concat(tbl.slice(0, n));
        } else if (isOpen(key)) { st.qual[key] = st.qual[key] || {}; st.qual[key][r] = tbl.slice(0, 12); }
        else {
          st.qual[key === 'kickoff' ? 'kickoff' : 'cup'][r] = tbl.slice(0, 3);
          if (r !== me.region) reward(st, key, tbl);
        }
      });
    }
    const pos = reward(st, key, table);
    const champ = st.teams[table[0]];
    stage.done = true; stage.table = table; stage.pos = pos;
    if (intl) champs.push({ where: 'Mundial', id: table[0] });
    if (!isOpen(key)) {
      st.season.push({ key, name: PHASES[st.phase].name, champs: champs.map(c => [c.where, c.id]) });
      st.history.unshift({ year: st.year, event: phaseInfo(st).title, champion: champ.name, pos });
      news(st, `${champ.name} vence ${phaseInfo(st).title} ${st.year}.`);
    }
    return true;
  }

  /* avança: simula partidas da IA até a próxima partida do usuário ou o fim da fase.
   * Retorna { type:'match', match } | { type:'done' } */
  function advance(st) {
    if (!st.stage) beginPhase(st);
    let guard = 0;
    while (guard++ < 4000) {
      const stage = st.stage;
      if (stage.done) return { type: 'done' };
      const tn = stage.t;
      if (tn.done) { closeTourney(st); continue; }
      if (!tn.queue.length) { makeRound(tn); continue; }
      const m = tn.queue[0];
      if (m.a === st.userTeam || m.b === st.userTeam) return { type: 'match', match: m };
      tn.queue.shift();
      const r = simSeries(st, m.a, m.b, m.bo);
      applyResult(st, tn, m, r.winner, r.score);
    }
    throw new Error('torneio não terminou');
  }

  function reportUserMatch(st, winner, score) {
    const tn = st.stage.t, m = tn.queue.shift();
    applyResult(st, tn, m, winner, score);
    const win = winner === st.userTeam;
    st.confidence = clamp(st.confidence + (win ? 2 : -Math.round(2 * diff(st).loss)), 0, 100);
    st.record = st.record || { w: 0, l: 0 };
    st.record[win ? 'w' : 'l']++;
  }

  function nextPhase(st) {
    st.stage = null;
    st.phase++;
    st.trained = false;
    if (st.phase >= PHASES.length) { st.year++; startSeason(st); }
  }

  /* ---------- comissão técnica (pessoas fictícias) ---------- */
  const STAFF = {
    assist: { name: 'Assistente técnico', desc: 'Treinos rendem mais, o time entrosa mais rápido e o timeout vale mais.' },
    analyst: { name: 'Analista', desc: 'Prepara cada mapa e cada rival: vantagem nos duelos e leitura do adversário no veto e na economia.' },
    mental: { name: 'Preparador mental', desc: 'Segura a moral nas derrotas, reduz o cansaço e ajuda nos clutches.' },
    scout: { name: 'Olheiro', desc: 'Revela potencial e notas reais, baixa multas e traz jovens para o mercado.' }
  };
  const FIRST = 'Rafael Bruno Lucas Diego Marina Camila Paula Tiago Igor Nina Erik Jonas Mateo Sofia Hana Min-jun Yuki Chen Elif Omar Klara Viktor Ana Hugo'.split(' ');
  const LAST = 'Moraes Teixeira Duarte Lima Farias Rocha Vidal Castro Nunes Berg Novak Tanaka Seo Lin Yilmaz Haddad Weber Costa Prado Reis'.split(' ');
  const staffSalary = lvl => [0, 30000, 55000, 95000, 160000, 260000][lvl];
  const staffLvl = (st, role) => (st.staff && st.staff[role] ? st.staff[role].lvl : 0);
  function refreshStaff(st) {
    st.staff = st.staff || {};
    st.staffPool = [];
    Object.keys(STAFF).forEach(role => [ri(1, 2), ri(2, 3), ri(3, 5)].forEach(lvl => st.staffPool.push({ id: 's' + st.nextId++, role, lvl, name: `${pick(FIRST)} ${pick(LAST)}`, salary: Math.round(staffSalary(lvl) * (0.85 + rnd() * 0.3) / 1000) * 1000 })));
  }
  const staffPayroll = st => Object.values(st.staff || {}).filter(Boolean).reduce((t, x) => t + x.salary, 0);
  function hireStaff(st, id) {
    const x = st.staffPool.find(y => y.id === id);
    if (!x) return 'Este profissional não está mais disponível.';
    const fee = Math.round(x.salary * 0.25);
    if (st.money < fee) return 'Sem dinheiro para a assinatura.';
    st.money -= fee;
    const old = st.staff[x.role];
    if (old) st.staffPool.push(old);
    st.staff[x.role] = x; st.staffPool = st.staffPool.filter(y => y.id !== id);
    if (x.role === 'scout') for (let i = 0; i < x.lvl; i++) st.free.push(genPlayer(st, null, 60 + x.lvl, 70 + x.lvl, true).id);
    news(st, `${x.name} entra na comissão como ${STAFF[x.role].name.toLowerCase()}.`);
    return null;
  }
  function fireStaff(st, role) {
    const x = st.staff[role];
    if (!x) return 'Não há ninguém no cargo.';
    st.money -= Math.round(x.salary * 0.25); st.staff[role] = null; st.staffPool.push(x);
    return null;
  }
  /* análise: vantagem nos duelos; rivais também têm comissão */
  const prepEdge = (st, id) => 0.45 * (id === st.userTeam ? staffLvl(st, 'analyst') : st.teams[id].staffLvl || 0);

  /* ---------- treino ---------- */
  const TRAINING = {
    aim: { name: 'Mira', desc: 'Sessões de aim: melhora a mira.' },
    util: { name: 'Utilitários', desc: 'Lineups e combos: melhora uso de habilidades.' },
    sense: { name: 'Revisão de VOD', desc: 'Melhora leitura de jogo e IGL.' },
    team: { name: 'Entrosamento', desc: 'Scrims em equipe: sobe o entrosamento.' },
    map: { name: 'Mapa específico', desc: 'Sobe o domínio de um mapa. O analista aumenta o ganho.' },
    rest: { name: 'Descanso', desc: 'Recupera a moral.' }
  };
  function train(st, type, mapId) {
    if (st.trained) return 'Você já treinou neste intervalo.';
    st.trained = true;
    const t = user(st), ps = roster(st, t.id);
    if (diff(st).real) ps.forEach(p => (p.fatigue = type === 'rest' ? 0 : Math.min(100, (p.fatigue || 0) + 10)));
    let gains = 0; const help = staffLvl(st, 'assist'), prep = staffLvl(st, 'analyst');
    if (type === 'team') t.teamwork = clamp(t.teamwork + 5 + help, 30, 95);
    else if (type === 'map') t.mapProf[mapId] = clamp(t.mapProf[mapId] + 7 + prep * 1.5, 30, 95);
    else if (type === 'rest') ps.forEach(p => { p.morale = clamp(p.morale + 12 + staffLvl(st, 'mental') * 2, 40, 99); p.form = Math.max(p.form, 0); });
    else ps.forEach(p => {
      const chance = (p.age <= 20 ? 0.6 : p.age <= 23 ? 0.4 : p.age <= 26 ? 0.2 : 0.1) * (1 + help * 0.12);
      if (ovr(p) < p.potential && rnd() < chance) { p.attrs[type] = clamp(p.attrs[type] + ri(1, 3), 40, 99); gains++; }
      if (type === 'sense' && p.igl) p.attrs.igl = clamp(p.attrs.igl + 1, 40, 99);
      p.morale = clamp(p.morale - 2, 40, 99);
    });
    return ['aim', 'util', 'sense'].includes(type) ? `${gains} jogador(es) evoluíram.` : 'Treino concluído.';
  }

  /* ---------- mercado ---------- */
  const teamOf = (st, pid) => Object.values(st.teams).find(t => t.roster.includes(pid));
  const buyout = (st, p) => Math.round(value(p) * diff(st).buyout * (1 - 0.03 * staffLvl(st, 'scout')) / 1000) * 1000;
  const price = (st, pid) => (teamOf(st, pid) ? buyout(st, st.players[pid]) : 0);
  const squadValue = (st, id) => roster(st, id).reduce((s, p) => s + value(p), 0);
  /* Extremo: parte dos clubes não negocia o jogador nesta temporada */
  const notForSale = (st, p) => !!diff(st).real && !!teamOf(st, p.id) && ovr(p) >= 80 && ((+p.id.slice(1) * 7919 + st.year) % 100) < 45;

  function canSign(st, pid) {
    const p = st.players[pid], me = user(st);
    if (me.roster.includes(pid)) return 'Já está no seu time.';
    if (me.roster.length >= 7) return 'Elenco cheio (máx. 7). Venda ou dispense alguém.';
    const rep = (me.partner ? 82 : 72) + Math.round((st.confidence - 50) / 10) + (st.history.some(h => h.pos === 1 && h.year >= st.year - 1) ? 5 : 0);
    if (ovr(p) > rep + diff(st).rep) return `${p.nick} não quer jogar no seu time (ainda).`;
    if (notForSale(st, p)) return `O ${teamOf(st, pid).name} não aceita vender ${p.nick} nesta temporada.`;
    if (price(st, pid) > st.money) return 'Dinheiro insuficiente para a multa.';
    if (payroll(st, me.id) + p.salary > st.money * 2 + 1200000) return 'A diretoria vetou: folha salarial alta demais.';
    return null;
  }
  const offer = (st, pid) => Math.round(value(st.players[pid]) * diff(st).sell * 0.9 / 1000) * 1000;
  function sell(st, pid) {
    const me = user(st), p = st.players[pid];
    if (me.roster.length <= 5) return 'Contrate um substituto antes de vender.';
    const cash = offer(st, pid);
    const buyers = Object.values(st.teams).filter(t => t.id !== me.id && t.roster.length < 7)
      .sort((a, b) => Math.abs(strength(st, a.id) - ovr(p)) - Math.abs(strength(st, b.id) - ovr(p)));
    const to = buyers[ri(0, Math.min(5, buyers.length - 1))];
    me.roster = me.roster.filter(x => x !== pid);
    st.money += cash;
    if (to) {
      const out = to.roster.slice(0, 5).map(id => st.players[id]).sort((a, b) => (b.role === p.role) - (a.role === p.role) || ovr(a) - ovr(b))[0];
      if (out && ovr(out) < ovr(p)) {
        if (out.igl) { p.igl = true; p.attrs.igl = Math.max(p.attrs.igl, 66); }
        to.roster[to.roster.indexOf(out.id)] = pid; st.free.push(out.id);
      } else to.roster.push(pid);
      p.contract = 2;
    } else st.free.push(pid);
    news(st, `${me.name} vende ${p.nick}${to ? ' para ' + to.name : ''} por $${cash.toLocaleString('pt-BR')}.`);
    st.log.unshift({ year: st.year, text: `Venda de ${p.nick}: +$${cash.toLocaleString('pt-BR')}` });
    return null;
  }
  function replace(st, team, gone) {
    const cand = st.free.map(id => st.players[id]).filter(p => p.role === gone.role && p.id !== gone.id).sort((a, b) => ovr(b) - ovr(a))[0] || genPlayer(st, gone.role, 66, 76);
    st.free = st.free.filter(id => id !== cand.id);
    if (gone.igl) { cand.igl = true; cand.attrs.igl = Math.max(cand.attrs.igl, 66); }
    cand.contract = 2;
    team.roster.push(cand.id);
    return cand;
  }
  function sign(st, pid) {
    const err = canSign(st, pid);
    if (err) return err;
    const p = st.players[pid], from = teamOf(st, pid), me = user(st);
    if (from) {
      st.money -= buyout(st, p);
      from.roster = from.roster.filter(x => x !== pid);
      const n = replace(st, from, p);
      news(st, `${me.name} tira ${p.nick} de ${from.name}; ${from.name} contrata ${n.nick}.`);
    } else { st.free = st.free.filter(x => x !== pid); news(st, `${me.name} contrata ${p.nick}.`); }
    p.contract = 2; p.morale = 82;
    me.roster.push(pid);
    me.teamwork = clamp(me.teamwork - 6, 30, 95);
    return null;
  }
  function release(st, pid) {
    const me = user(st);
    if (me.roster.length <= 5) return 'Você precisa de pelo menos 5 jogadores. Contrate antes.';
    const p = st.players[pid];
    st.money -= Math.round(p.salary * 0.25);
    me.roster = me.roster.filter(x => x !== pid);
    st.free.push(pid);
    news(st, `${me.name} dispensa ${p.nick}.`);
    return null;
  }
  function renew(st, pid) {
    const p = st.players[pid];
    const cost = Math.round(salaryFor(ovr(p)) * 0.2);
    if (p.contract >= 3) return 'Contrato já é longo.';
    if (st.money < cost) return 'Sem dinheiro para as luvas.';
    st.money -= cost; p.contract = Math.min(3, p.contract + 2); p.salary = salaryFor(ovr(p)); p.morale = clamp(p.morale + 6, 40, 99);
    return null;
  }
  function swap(st, i, j) {
    const r = user(st).roster;
    [r[i], r[j]] = [r[j], r[i]];
  }
  function setIgl(st, pid) {
    roster(st, st.userTeam).forEach(p => (p.igl = p.id === pid));
    const p = st.players[pid];
    p.attrs.igl = Math.max(p.attrs.igl, clamp(p.attrs.sense - 8, 45, 85));
  }

  /* ---------- fim de temporada ---------- */
  function offseason(st) {
    const me = user(st);
    if (!st.goal.done) st.confidence = clamp(st.confidence - diff(st).fail, 0, 100);
    if (st.confidence <= 10) st.fired = true;
    Object.values(st.players).forEach(p => {
      p.age++;
      const o = ovr(p);
      const delta = p.age <= 21 ? ri(0, 4) : p.age <= 24 ? ri(-1, 2) : p.age <= 27 ? ri(-2, 1) : ri(-4, 0);
      const d = o + delta > p.potential ? Math.max(0, p.potential - o) : delta;
      ['aim', 'util', 'sense', 'clutch'].forEach(k => (p.attrs[k] = clamp(p.attrs[k] + d, 40, 99)));
      p.form = 0; p.morale = 75; p.contract--;
    });
    /* contratos vencidos do usuário */
    me.roster.slice().forEach(id => {
      const p = st.players[id];
      if (p.contract > 0) return;
      me.roster = me.roster.filter(x => x !== id); st.free.push(id);
      news(st, `${p.nick} deixa ${me.name} com o fim do contrato.`);
    });
    while (me.roster.length < 5) {
      const n = genPlayer(st, pick(['D', 'C', 'I', 'S']), 62, 72, true);
      n.contract = 2; me.roster.push(n.id);
      news(st, `A base promove ${n.nick} para completar o elenco.`);
    }
    /* aposentadorias e novatos */
    st.free = st.free.filter(id => !(st.players[id].age >= 30 && rnd() < 0.5) && !(st.free.length > 60 && ovr(st.players[id]) < 64));
    ['D', 'C', 'I', 'S', 'F'].forEach(r => { st.free.push(genPlayer(st, r, 60, 72, true).id); st.free.push(genPlayer(st, r, 60, 70, true).id); });
    /* mercado da IA */
    let moves = 0;
    Object.values(st.teams).filter(t => t.id !== me.id).forEach(t => {
      t.roster.forEach(id => {
        const p = st.players[id];
        const old = p.age >= 28 && rnd() < 0.35;
        if (p.contract > 0 && !old) return;
        if (!old && rnd() < 0.7) { p.contract = ri(1, 2); p.salary = salaryFor(ovr(p)); return; }
        t.roster = t.roster.filter(x => x !== id);
        const n = replace(st, t, p); st.free.push(id);
        if (moves++ < 8) news(st, `${t.name}: sai ${p.nick}, chega ${n.nick}.`);
      });
      t.teamwork = clamp(t.teamwork - 4, 45, 90);
    });
  }

  /* flex: quem faz a segunda função do mapa */
  function setFlex(st, pid) { user(st).flex = pid; }
  G.Career = { setFlex, CREATE_BUDGET, createBudget, DIFFS, diff, value, squadValue, offer, sell, outsiders, PHASES, TRAINING, newWorld, takeTeam, createTeam, user, roster, starters, strength, payroll, ovr, phaseInfo, advance, reportUserMatch, nextPhase, beginPhase, standings, engineTeam, afterMap, train, teamOf, price, buyout, canSign, sign, release, renew, swap, setIgl, byPoints, regionTeams, news, STAFF, staffLvl, staffPayroll, hireStaff, fireStaff, LEAGUES, LEAGUE_NAMES, CITY, isOpen, isIntl, leagueTeams, homeLeague, REGION_LEAGUES, HOME_LEAGUE };
})(typeof window !== 'undefined' ? window : globalThis);
