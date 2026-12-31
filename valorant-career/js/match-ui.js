/* Série ao vivo: veto → agentes → rounds no mapa 2D → estatísticas. */
(function (G) {
  'use strict';
  const { AGENTS, ROLES, WEAPONS, MAPS } = G.DATA;
  const C = G.Career, E = G.Engine, UI = G.UI;
  const { esc, badge, toast } = UI;
  const A = UI.actions;
  const app = document.getElementById('app');
  const COLORS = ['#18e5c1', '#ff4655'];
  let S = null; // série em andamento

  A.startMatch = () => {
    const st = UI.st, r = C.advance(st);
    if (r.type !== 'match') return UI.render();
    const m = r.match, foe = m.a === st.userTeam ? m.b : m.a;
    const bo = m.bo;
    const pool = E.poolIds(st.pool);
    S = {
      bo, meta: m, foe, teams: [C.engineTeam(st, st.userTeam), C.engineTeam(st, foe)], // 0 = você
      pool, allMaps: pool.slice(), maps: [], step: 0, score: [0, 0], idx: 0, results: [],
      seq: E.vetoSeq(bo, pool.length),
      vetoed: {}
    };
    UI.screen = 'match';
    vetoAI(); renderVeto();
  };

  /* ---------- veto ---------- */
  function applyVeto(id) {
    const a = S.seq[S.step++], who = +a[1];
    S.pool = S.pool.filter(x => x !== id);
    S.vetoed[id] = { type: a[0], who };
    if (a[0] === 'p') S.maps.push(id);
    if (S.step === S.seq.length) { const d = S.pool[0]; S.maps.push(d); S.vetoed[d] = { type: 'd' }; }
  }
  function vetoAI() {
    const prof = S.teams.map(t => t.mapProf);
    while (S.step < S.seq.length && +S.seq[S.step][1] === 1) applyVeto(E.autoChoice(S.pool, S.seq[S.step][0], prof[1], prof[0]));
  }
  function renderVeto() {
    const done = S.step >= S.seq.length;
    const type = !done && S.seq[S.step][0];
    app.innerHTML = `<div class="wrap"><h2>Veto de mapas · MD${S.bo}</h2>
      <p>${done ? 'Veto encerrado. Ordem dos mapas: <b>' + S.maps.map(id => E.mapById(id).name).join(' → ') + '</b>' : `Sua vez: <b class="${type === 'b' ? 'red' : 'teal'}">${type === 'b' ? 'BANIR' : 'ESCOLHER'}</b> um mapa. Os números são o domínio de cada time.`}</p>
      <div class="veto" style="margin:16px 0">${MAPS.filter(m => S.allMaps.includes(m.id)).map(m => {
        const v = S.vetoed[m.id];
        const label = !v ? '' : v.type === 'd' ? 'Decisivo' : `${v.type === 'b' ? 'Banido' : 'Escolha'} · ${esc(S.teams[v.who].name)}`;
        return `<button class="${v ? (v.type === 'b' ? 'banned' : 'picked') : ''}" data-do="veto" data-arg="${m.id}" ${v || done ? 'disabled' : ''}>
          <span class="small">${label}</span><b>${m.name}</b><span class="small">você ${Math.round(S.teams[0].mapProf[m.id])} · rival ${Math.round(S.teams[1].mapProf[m.id])}</span></button>`;
      }).join('')}</div>
      ${done ? '<button class="primary" data-do="toAgents">Escolher agentes</button>' : ''}</div>`;
  }
  A.veto = id => { applyVeto(id); vetoAI(); renderVeto(); };

  /* ---------- agentes ---------- */
  A.toAgents = () => {
    const map = E.mapById(S.maps[S.idx]);
    const st = UI.st, me = C.user(st);
    const saved = me.comps[map.id] || {};
    S.comp = Object.assign(E.autoComp(S.teams[0].players, map), Object.fromEntries(Object.entries(saved).filter(([id]) => S.teams[0].players.some(p => p.id === id))));
    if (new Set(Object.values(S.comp)).size < 5) S.comp = E.autoComp(S.teams[0].players, map);
    renderAgents();
  };
  function renderAgents() {
    const map = E.mapById(S.maps[S.idx]), info = E.compInfo(S.comp, map);
    app.innerHTML = `<div class="wrap"><div class="cond red">Mapa ${S.idx + 1} · placar da série ${S.score[0]} x ${S.score[1]}</div><h2>${map.name}: composição</h2>
      <p class="muted">${map.tip} Agentes fortes aqui: ${map.meta.join(', ')}.</p>
      <div class="panel" style="margin:14px 0">${S.teams[0].players.map(p => `<div class="row between" style="margin-bottom:8px">
        <span><span class="ovr">${C.ovr(p)}</span> ${G.Imagens.icon(S.comp[p.id])} <b>${esc(p.nick)}</b> <span class="tag">${ROLES[p.role]}</span> <span class="small muted">prefere ${p.pool.join(', ')}</span></span>
        <select data-change="agent" data-pid="${p.id}" aria-label="Agente de ${esc(p.nick)}">${Object.entries(AGENTS).map(([r, list]) => `<optgroup label="${ROLES[r]}">${list.map(a => `<option ${S.comp[p.id] === a ? 'selected' : ''}>${a}</option>`).join('')}</optgroup>`).join('')}</select></div>`).join('')}
        <p>Ajuste da composição: <b class="${info.bonus < 0 ? 'red' : 'teal'}">${info.bonus > 0 ? '+' : ''}${info.bonus.toFixed(1)}</b> ${info.notes.map(n => `<span class="red small">· ${n}</span>`).join(' ')}</p></div>
      <button class="primary" data-do="startMap">Entrar no servidor</button></div>`;
  }
  A.agent = (v, el) => {
    const pid = el.dataset.pid;
    const other = Object.keys(S.comp).find(k => S.comp[k] === v && k !== pid);
    if (other) S.comp[other] = S.comp[pid]; // troca para não repetir agente
    S.comp[pid] = v; renderAgents();
  };

  /* ---------- mapa ao vivo ---------- */
  A.startMap = () => {
    const st = UI.st, map = S.maps[S.idx];
    C.user(st).comps[map] = S.comp;
    S.teams[0].comp = S.comp;
    S.m = E.createMatch(S.teams[0], S.teams[1], map);
    S.orders = { atk: 'auto', atkSite: 'auto', def: 'auto', defSite: 'auto', buy: 'auto' };
    S.plan = C.diff(UI.st).real ? 3 : Infinity; // rounds em que a orientação do coach ainda vale
    S.round = null; S.tick = 0; S.playing = false; S.auto = false; S.speed = S.speed || 2; S.feed = [];
    buildLive(); refresh();
  };
  const info = () => S.m.sides.map((s, i) => s.ps.map(x => ({ nick: x.p.nick, agent: x.agent, color: COLORS[i] })));
  function buildLive() {
    app.innerHTML = `<div class="scorebar" id="bar"></div><div class="match">
      <div id="team0"></div>
      <div class="center"><canvas id="cv" aria-label="Mapa tático do round"></canvas><div class="controls" id="ctl"></div></div>
      <div><div id="team1"></div><div class="feed" id="feed"></div></div></div>`;
  }
  const $ = id => document.getElementById(id);

  function refresh() { renderBar(); renderTeams(); renderControls(); renderFeed(); draw(0); }
  function draw(frac) { G.Map2D.draw($('cv'), S.m.map, S.round, info(), S.tick, frac); }

  /* valores mostrados: durante a animação, só o que já aconteceu */
  const shownScore = () => S.playing ? S.before : [S.m.sides[0].score, S.m.sides[1].score];
  function renderBar() {
    const sc = shownScore(), r = S.round;
    const f = S.playing && r.frames[S.tick];
    let clock = '1:40', spike = false;
    if (f) {
      const plant = r.events.find(e => e.type === 'plant' && e.t <= f.t);
      const left = plant ? 45 - (f.t - plant.t) : 100 - f.t;
      spike = !!plant; clock = `${Math.floor(Math.max(0, left) / 60)}:${String(Math.max(0, left) % 60).padStart(2, '0')}`;
    }
    const atk = S.playing ? r.atk : S.m.attacker;
    const log = S.m.log.slice(0, S.playing ? -1 : undefined);
    const side = i => `<div class="side ${i ? 'r' : ''}">${badge(UI.st.teams[S.teams[i].id])}<div><h3 style="margin:0">${esc(S.teams[i].name)}</h3><span class="cond small" style="color:${COLORS[i]}">${atk === i ? 'Ataque' : 'Defesa'} · série ${S.score[i]}</span></div><div class="pts" style="margin-${i ? 'right' : 'left'}:auto">${sc[i]}</div></div>`;
    $('bar').innerHTML = `${side(0)}<div><div class="clock ${spike ? 'spike' : ''}">${S.m.over && !S.playing ? 'FIM' : clock}</div><div class="cond small muted" style="text-align:center">${S.m.map.name} · round ${S.playing ? r.round : Math.min(S.m.round + 1, 36)}</div><div class="pips">${log.map(l => `<i style="background:${COLORS[l.winner]}" title="${l.how}"></i>`).join('')}</div></div>${side(1)}`;
  }
  function renderTeams() {
    const f = S.playing && S.round.frames[S.tick];
    [0, 1].forEach(i => {
      $('team' + i).innerHTML = S.m.sides[i].ps.map((x, n) => {
        let k = x.k, d = x.d, a = x.a, w = x.weapon, armor = x.armor, dead = false, credits = x.credits;
        if (S.playing) {
          const l = S.round.loadout[i][n];
          const seen = S.round.events.filter(e => e.type === 'kill' && e.t <= f.t);
          k = l.k + seen.filter(e => e.killer === x.p.nick).length;
          d = l.d + seen.filter(e => e.victim === x.p.nick).length;
          a = l.a; w = l.w; armor = l.armor; credits = l.credits;
          dead = seen.some(e => e.victim === x.p.nick);
        }
        const ult = x.ult >= x.ultCost ? '<span class="gold">ULT</span>' : `ult ${Math.min(x.ult, x.ultCost)}/${x.ultCost}`;
        return `<div class="pl ${i ? 'foe' : ''} ${dead ? 'dead' : ''}"><b>${G.Imagens.icon(x.agent)}${esc(x.p.nick)} <span class="muted small">${x.agent}</span></b><span class="k">${k}/${d}/${a}</span>
          <span class="small muted">${WEAPONS[w].name}${armor === 2 ? ' · colete pesado' : armor ? ' · colete leve' : ''} · ${ult}</span><span class="small" style="text-align:right">$${credits}</span></div>`;
      }).join('');
    });
  }
  function renderControls() {
    const m = S.m, o = S.orders;
    if (m.over && !S.playing) {
      $('ctl').innerHTML = `<div class="row between"><h3 style="margin:0">${m.winner === 0 ? '<span class="teal">Mapa vencido</span>' : '<span class="red">Mapa perdido</span>'} · ${m.sides[0].score} x ${m.sides[1].score}</h3><button class="primary" data-do="mapEnd">Ver estatísticas</button></div>`;
      return;
    }
    const atk = S.playing ? S.round.atk : m.attacker;
    const attacking = atk === 0;
    const opt = (key, list) => list.map(([v, label, tip]) => `<button class="sm ${o[key] === v ? 'on' : ''}" data-do="order" data-arg="${key}:${v}" title="${esc(tip || '')}">${label}</button>`).join('');
    const real = C.diff(UI.st).real;
    const tactics = attacking ? E.ATK_TACTICS : E.DEF_TACTICS;
    const tk = attacking ? 'atk' : 'def', sk = attacking ? 'atkSite' : 'defSite';
    const chosen = tactics[o[tk]];
    $('ctl').innerHTML = `${real ? `<p class="small ${S.plan > 0 ? 'teal' : 'muted'}" style="margin-bottom:6px">${S.plan > 0 ? `Sua orientação vale por mais ${S.plan} round(s).` : 'O IGL está no comando. Peça timeout ou espere o intervalo para orientar o time.'} A compra é decidida pelo time.</p>` : ''}
      <div class="row"><span class="lbl">${attacking ? 'Ataque' : 'Defesa'}</span>${opt(tk, [['auto', 'IGL decide'], ...Object.entries(tactics).map(([k, v]) => [k, v.name, v.desc])])}</div>
      <div class="row"><span class="lbl">Site</span>${opt(sk, [['auto', 'Auto'], ...m.map.sites.map(s => [s, s])])}<span class="small muted">${chosen ? esc(chosen.desc) : ''}</span></div>
      ${real ? '' : `<div class="row"><span class="lbl">Compra</span>${opt('buy', [['auto', 'Auto'], ['full', 'Full'], ['force', 'Força'], ['half', 'Meia'], ['eco', 'Eco']])}</div>`}
      <div class="row"><button class="primary" data-do="round" ${S.playing ? 'disabled' : ''}>Jogar round</button>
        <button class="sm ${S.auto ? 'on' : ''}" data-do="auto">Automático</button>
        ${[1, 2, 4, 8].map(v => `<button class="sm ${S.speed === v ? 'on' : ''}" data-do="speed" data-arg="${v}">${v}x</button>`).join('')}
        <button class="sm" data-do="skip" ${S.playing ? '' : 'disabled'}>Pular</button>
        <button class="sm" data-do="timeout" ${S.playing || !m.sides[0].timeouts ? 'disabled' : ''}>Timeout (${m.sides[0].timeouts})</button>
        <button class="sm" data-do="simMap" ${S.playing ? 'disabled' : ''}>Simular mapa</button></div>`;
  }
  function renderFeed() {
    $('feed').innerHTML = S.feed.slice(-60).reverse().map(e => {
      if (e.type !== 'kill') return `<div class="${['ace', 'clutch', 'end'].includes(e.type) ? 'big' : ''}">${esc(e.text)}</div>`;
      return `<div><span style="color:${COLORS[e.side]}">${esc(e.killer)}</span> <span class="muted">[${e.weapon}${e.hs ? ' · HS' : ''}]</span> <span style="color:${COLORS[1 - e.side]}">${esc(e.victim)}</span></div>`;
    }).join('') || '<div class="muted">Escolha a tática e jogue o primeiro round.</div>';
  }

  A.order = arg => {
    if (S.plan <= 0) return toast('No Extremo você só orienta no intervalo ou no timeout.'); const [k, v] = arg.split(':'); S.orders[k] = v; renderControls(); };
  A.speed = v => { S.speed = +v; renderControls(); };
  A.auto = () => { S.auto = !S.auto; renderControls(); if (S.auto && !S.playing) A.round(); };
  A.timeout = () => {
    if (!E.timeout(S.m, 0)) return;
    if (C.diff(UI.st).real) S.plan = 2;
    const h = S.m.sides[1].history.slice(-4);
    const tend = {};
    h.forEach(x => { const k = x.atk ? `ataque no ${x.site}` : `defesa ${E.DEF_TACTICS[x.def].name.toLowerCase()}`; tend[k] = (tend[k] || 0) + 1; });
    const top = Object.entries(tend).sort((a, b) => b[1] - a[1])[0];
    const msg = `Timeout: moral renovada.${top ? ` Análise: o rival fez ${top[0]} em ${top[1]} dos últimos ${h.length} rounds.` : ''}`;
    S.feed.push({ type: 'end', text: msg }); toast(msg); renderControls(); renderFeed();
  };

  function orders() {
    const o = S.orders, attacking = S.m.attacker === 0;
    if (S.plan <= 0) return [null, null];
    const tactic = attacking ? o.atk : o.def, site = attacking ? o.atkSite : o.defSite;
    const mine = { buy: o.buy };
    if (tactic !== 'auto') { mine.tactic = tactic; mine.site = site; }
    else if (site !== 'auto') { mine.tactic = attacking ? 'default' : 'balanced'; mine.site = site; }
    return [mine, null];
  }
  A.round = () => {
    if (S.playing || S.m.over) return;
    S.before = [S.m.sides[0].score, S.m.sides[1].score];
    S.round = E.playRound(S.m, orders(), true);
    S.plan--;
    S.playing = true; S.tick = 0; S.shown = 0;
    const d = S.round.atk === 0 ? 'atk' : 'def';
    const names = d === 'atk' ? E.ATK_TACTICS[S.round.tactics.atk] : E.DEF_TACTICS[S.round.tactics.def];
    S.feed.push({ type: 'end', text: `— Round ${S.round.round} · você: ${names.name} · compra ${({ full: 'full', force: 'forçada', half: 'meia', eco: 'eco', pistol: 'de pistola' })[S.round.modes[0]]} —` });
    renderControls(); renderTeams(); renderBar();
    animate();
  };
  function animate() {
    cancelAnimationFrame(S.raf);
    let last = null, acc = 0;
    const me = S;
    const step = ts => {
      if (S !== me || UI.screen !== 'match' || !S.playing) return;
      if (last !== null) acc += Math.min(200, ts - last) * S.speed * 3 / 1000; // 3 s de jogo por segundo em 1x
      last = ts;
      let changed = false;
      while (acc >= 1 && S.tick < S.round.frames.length - 1) { acc -= 1; S.tick++; changed = true; }
      const t = S.round.frames[S.tick].t;
      let added = false;
      while (S.shown < S.round.events.length && S.round.events[S.shown].t <= t) { S.feed.push(S.round.events[S.shown++]); added = true; }
      if (changed) { renderBar(); renderTeams(); }
      if (added) renderFeed();
      draw(Math.min(1, acc));
      if (S.tick >= S.round.frames.length - 1) return endRound();
      S.raf = requestAnimationFrame(step);
    };
    S.raf = requestAnimationFrame(step);
  }
  A.skip = () => { if (!S.playing) return; S.tick = S.round.frames.length - 1; while (S.shown < S.round.events.length) S.feed.push(S.round.events[S.shown++]); endRound(); };

  function endRound() {
    if (!S.playing) return;
    cancelAnimationFrame(S.raf);
    S.playing = false;
    const r = S.round, won = r.winner === 0;
    const how = { elim: 'eliminação', defuse: 'spike desarmada', boom: 'spike explodiu', time: 'tempo esgotado' }[r.how];
    S.feed.push({ type: 'end', text: `${S.teams[r.winner].name} vence o round (${how})` });
    renderBar(); renderTeams(); renderControls(); renderFeed(); draw(0);
    if (S.speed < 8) {
      const old = document.querySelector('.banner'); if (old) old.remove();
      const b = document.createElement('div');
      b.className = 'banner' + (won ? '' : ' lose');
      b.innerHTML = `${won ? 'ROUND VENCIDO' : 'ROUND PERDIDO'}<small>${how}</small>`;
      app.appendChild(b); setTimeout(() => b.remove(), 1500);
    }
    if (C.diff(UI.st).real && !S.m.over && (S.m.round === 12 || S.m.round === 24)) S.plan = 3;
    if (S.m.round === 12 && !S.m.over) { toast('Intervalo: troca de lados.'); S.auto = false; renderControls(); }
    if (S.auto && !S.m.over) { const me = S; setTimeout(() => { if (S === me && S.auto && UI.screen === 'match') A.round(); }, 1600 / S.speed + 150); }
  }
  A.simMap = () => {
    S.auto = false;
    while (!S.m.over) {
      E.playRound(S.m, orders()); S.plan--;
      if (C.diff(UI.st).real && (S.m.round === 12 || S.m.round === 24)) S.plan = 3;
    }
    S.round = null; refresh();
  };

  /* ---------- fim de mapa / série ---------- */
  A.mapEnd = () => {
    const st = UI.st, m = S.m;
    C.afterMap(st, m);
    S.score[m.winner]++;
    S.results.push({ map: m.map.name, score: [m.sides[0].score, m.sides[1].score] });
    const over = Math.max(...S.score) > S.bo / 2;
    if (over) {
      const winner = S.teams[S.score[0] > S.score[1] ? 0 : 1].id;
      const flip = S.meta.a !== st.userTeam;
      C.reportUserMatch(st, winner, flip ? [S.score[1], S.score[0]] : S.score.slice());
      C.advance(st); UI.save();
    }
    const table = i => `<div class="panel scroll"><h3 style="color:${COLORS[i]}">${esc(S.teams[i].name)}</h3><table><tr><th>Jogador</th><th>Agente</th><th>K/D/A</th><th>ACS</th><th>FK</th><th>Clutch</th><th>Rating</th></tr>
      ${E.playerStats(m, i).map(p => `<tr><td><b>${esc(p.nick)}</b></td><td>${G.Imagens.icon(p.agent)}${p.agent}</td><td>${p.k}/${p.d}/${p.a}</td><td>${p.acs}</td><td>${p.fk}</td><td>${p.clutches}</td><td class="${p.rating >= 1 ? 'teal' : 'red'}">${p.rating.toFixed(2)}</td></tr>`).join('')}</table></div>`;
    app.innerHTML = `<div class="wrap"><div class="cond muted">${S.results.map(r => `${r.map} ${r.score[0]}-${r.score[1]}`).join(' · ')}</div>
      <h2>${over ? (S.score[0] > S.score[1] ? 'Vitória na série' : 'Derrota na série') : 'Fim do mapa'} ${S.score[0]} x ${S.score[1]}</h2>
      <div class="grid g2">${table(0)}${table(1)}</div>
      <button class="primary" style="margin-top:16px" data-do="${over ? 'leave' : 'nextMap'}">${over ? 'Voltar à central' : 'Próximo mapa'}</button></div>`;
    window.scrollTo(0, 0);
  };
  A.nextMap = () => { S.idx++; A.toAgents(); };
  A.leave = () => { S = null; UI.tab = 'central'; UI.go('game'); };
})(window);
