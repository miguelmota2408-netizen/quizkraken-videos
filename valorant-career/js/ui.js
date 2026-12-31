/* Telas de menu e gestão. A tela de partida fica em match-ui.js. */
(function (G) {
  'use strict';
  const { REGIONS, ROLES, MAPS } = G.DATA;
  const C = G.Career, E = G.Engine;
  const app = document.getElementById('app');
  const SAVE = 'protocolo-coach-save';

  const UI = G.UI = { st: null, tab: 'central', screen: 'title', actions: {}, draft: null };

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = v => (v < 0 ? '-' : '') + '$' + Math.abs(Math.round(v / 1000)).toLocaleString('pt-BR') + 'k';
  /* logo do time (img/teams, fora do git); sem o arquivo, fica o hexágono com a sigla */
  const LOGOS = new Set(ELENCOS.teams.map(t => t.id).filter(id => !['xc', 'swt', 'ego'].includes(id)));
  const hexagon = (t, lg) => `<span class="badge ${lg ? 'lg' : ''}" style="background:${esc(t.color)}">${esc(t.tag)}</span>`;
  const badge = (t, lg) => LOGOS.has(t.id) ? `<img class="logo ${lg ? 'lg' : ''}" src="img/teams/${t.id}.png" alt="${esc(t.tag)}" data-color="${esc(t.color)}">` : hexagon(t, lg);
  const mini = t => LOGOS.has(t.id) ? `<img class="logo mini" src="img/teams/${t.id}.png" alt="${esc(t.tag)}" data-color="${esc(t.color)}">` : `<span style="color:${esc(t.color)}">◆</span>`;
  document.addEventListener('error', e => {
    const i = e.target;
    if (!i.matches || !i.matches('img.logo')) return;
    LOGOS.delete(i.getAttribute('src').slice(10, -4));
    const t = { tag: i.alt, color: i.dataset.color };
    i.outerHTML = i.classList.contains('mini') ? mini(t) : hexagon(t, i.classList.contains('lg'));
  }, true);
  const toast = msg => {
    const el = document.getElementById('toast');
    el.textContent = msg; el.classList.add('show');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 3200);
  };
  function save() {
    try { localStorage.setItem(SAVE, JSON.stringify(UI.st)); }
    catch (e) { toast('Não foi possível salvar neste navegador. Use "Copiar save".'); }
  }
  /* saves da versão 1 têm outro calendário e não servem mais */
  const upgrade = st => { if (!st || st.v !== 2) return null; if (st.teams) Object.values(st.teams).forEach(t => MAPS.forEach(m => { if (t.mapProf && t.mapProf[m.id] == null) t.mapProf[m.id] = 55; })); return st; };
  const readSave = () => { try { return upgrade(JSON.parse(localStorage.getItem(SAVE))); } catch (e) { return null; } };
  Object.assign(UI, { esc, money, badge, toast, save });

  /* ---------- eventos ---------- */
  app.addEventListener('click', ev => {
    const b = ev.target.closest('[data-do]');
    if (b && !b.disabled && UI.actions[b.dataset.do]) UI.actions[b.dataset.do](b.dataset.arg, b);
  });
  app.addEventListener('change', ev => {
    const b = ev.target.closest('[data-change]');
    if (b && UI.actions[b.dataset.change]) UI.actions[b.dataset.change](b.value, b);
  });
  app.addEventListener('input', ev => {
    const b = ev.target.closest('[data-input]');
    if (b && UI.actions[b.dataset.input]) UI.actions[b.dataset.input](b.value, b);
  });
  const A = UI.actions;
  const render = UI.render = () => {
    const y = window.scrollY;
    ({ title: renderTitle, pick: renderPick, create: renderCreate, game: renderGame }[UI.screen] || (() => {}))();
    window.scrollTo(0, y);
  };
  const go = (screen) => { UI.screen = screen; render(); window.scrollTo(0, 0); };

  /* ---------- título ---------- */
  function renderTitle() {
    const s = readSave();
    app.innerHTML = `<div class="hero">
      <div class="cond red">Simulador de carreira · temporada 2027 · elencos de 2026</div>
      <h1>Protocolo<span>Coach</span></h1>
      <p>Assuma um time do circuito ou funde o seu. Monte o elenco, faça o veto, escolha as táticas e leve a equipe das classificatórias ao Champions.</p>
      <div class="menu">
        ${s ? `<button class="primary" data-do="continue">Continuar · ${esc(s.teams[s.userTeam].name)} ${s.year}</button>` : ''}
        <button class="${s ? '' : 'primary'}" data-do="newPick">Assumir um time</button>
        <button data-do="newCreate">Criar time do zero</button>
        <button data-do="tutorial">Tutorial rápido</button>
        <button data-do="import">Importar save</button>
        <button data-do="images">Imagens do jogo</button>
        <div id="imp" class="panel" hidden><input type="file" accept=".json" data-change="importFile" aria-label="Arquivo de save">
          <textarea id="impText" rows="3" placeholder="ou cole aqui o texto do save" aria-label="Texto do save"></textarea><button class="sm" data-do="importText">Carregar texto</button></div>
      </div>
      <p class="small">Projeto de fã, não oficial, sem vínculo nem aprovação da Riot Games. VALORANT, mapas e agentes pertencem à Riot Games. Notas, salários e valores são estimativas do jogo.</p>
    </div>`;
  }
  A.continue = () => { UI.st = readSave(); UI.tab = 'central'; go('game'); };
  const load = text => {
    try {
      const st = upgrade(JSON.parse(text));
      if (!st || !st.teams || !st.players || !st.userTeam || !st.teams[st.userTeam]) throw 0;
      UI.st = st; save(); UI.tab = 'central'; go('game');
    } catch (e) { toast('Save inválido.'); }
  };
  A.import = () => { document.getElementById('imp').hidden = false; };
  A.importText = () => load(document.getElementById('impText').value);
  A.importFile = (_, input) => input.files[0] && input.files[0].text().then(load);
  /* confirmação dentro da página: o primeiro clique arma o botão, o segundo confirma */
  const armed = (btn, label) => {
    if (btn.dataset.armed) return true;
    const old = btn.textContent;
    btn.dataset.armed = '1'; btn.textContent = label;
    setTimeout(() => { delete btn.dataset.armed; btn.textContent = old; }, 3500);
    return false;
  };
  const confirmOverwrite = btn => !readSave() || armed(btn, 'Apaga o save atual. Clique de novo');

  /* ---------- escolher time ---------- */
  A.newPick = (_, btn) => { if (!confirmOverwrite(btn)) return; UI.draft = { st: C.newWorld(), region: 'AM', coach: '', diff: 'medio' }; go('pick'); };
  function renderPick() {
    const d = UI.draft, st = d.st;
    const teams = Object.values(st.teams).filter(t => t.region === d.region).sort((a, b) => b.tier === a.tier ? C.strength(st, b.id) - C.strength(st, a.id) : a.tier - b.tier);
    app.innerHTML = `<div class="wrap">
      <div class="row between"><h2>Escolha seu time</h2><button data-do="home">Voltar</button></div>
      <div class="row" style="margin-bottom:14px"><label class="cond" for="coach">Seu nome</label><input id="coach" maxlength="20" placeholder="Coach" value="${esc(d.coach)}" data-change="coachName">
      ${Object.entries(REGIONS).map(([k, v]) => `<button class="${d.region === k ? 'on' : ''}" data-do="pickRegion" data-arg="${k}">${v}</button>`).join('')}</div>
      ${diffPicker(d)}
      <div class="grid g3">${teams.map(t => `<button class="card" data-do="take" data-arg="${t.id}">${badge(t)}<span>
        <b>${esc(t.name)}</b><span class="small muted">${t.partner ? 'Parceiro' : t.tier === 1 ? 'Sem parceria' : 'Tier 2'} · força <span class="teal">${C.strength(st, t.id).toFixed(0)}</span> · elenco <span class="gold">${money(C.squadValue(st, t.id))}</span></span><br>
        <span class="small">${C.starters(st, t.id).map(p => esc(p.nick)).join(' · ')}</span></span></button>`).join('')}</div>
    </div>`;
  }
  A.cLeague = v => { UI.draft.lg = v; };
  A.home = () => go('title');
  A.pickRegion = r => { UI.draft.region = r; UI.draft.lg = null; render(); };
  A.coachName = v => { UI.draft.coach = v; };
  A.take = id => { const d = UI.draft; C.takeTeam(d.st, id, d.coach, d.diff); UI.st = d.st; save(); UI.tab = 'central'; go('game'); };

  /* ---------- criar time ---------- */
  A.newCreate = (_, btn) => {
    if (!confirmOverwrite(btn)) return;
    UI.draft = { st: C.newWorld(), name: '', tag: '', color: '#ff4655', region: 'AM', coach: '', picks: [], role: 'all', diff: 'medio' };
    go('create');
  };
  function renderCreate() {
    const d = UI.draft, st = d.st;
    const list = st.free.map(id => st.players[id]).filter(p => (d.role === 'all' || p.role === d.role)).sort((a, b) => C.ovr(b) - C.ovr(a));
    const cost = d.picks.reduce((s, id) => s + st.players[id].salary, 0);
    const budget = C.createBudget(d.diff), rest = budget - cost;
    const limit = C.DIFFS[d.diff].limit;
    app.innerHTML = `<div class="wrap">
      <div class="row between"><h2>Funde seu time</h2><button data-do="home">Voltar</button></div>
      ${diffPicker(d)}
      <div class="grid g2">
        <div class="panel"><h3>Identidade</h3>
          <div class="row">${badge({ color: d.color, tag: d.tag || '???' }, true)}
            <div class="grid" style="gap:8px;flex:1">
              <input maxlength="24" placeholder="Nome do time" value="${esc(d.name)}" data-input="cName" aria-label="Nome do time">
              <div class="row"><input maxlength="4" size="6" placeholder="TAG" value="${esc(d.tag)}" data-input="cTag" aria-label="Sigla"><input type="color" value="${d.color}" data-change="cColor" aria-label="Cor"></div>
              <input maxlength="20" placeholder="Seu nome (coach)" value="${esc(d.coach)}" data-change="coachName" aria-label="Nome do coach">
            </div></div>
          <div class="row" style="margin-top:12px">${Object.entries(REGIONS).map(([k, v]) => `<button class="sm ${d.region === k ? 'on' : ''}" data-do="pickRegion" data-arg="${k}">${v}</button>`).join('')}</div>
          <div class="row" style="margin-top:12px"><label class="cond" for="clg">Liga Challengers</label><select id="clg" data-change="cLeague">${C.REGION_LEAGUES[d.region].map(k => `<option value="${k}" ${(d.lg || C.HOME_LEAGUE[d.region]) === k ? 'selected' : ''}>${C.LEAGUES[k]}</option>`).join('')}</select></div>
        </div>
        <div class="panel"><h3>Elenco inicial (${d.picks.length}/5)</h3>
          ${d.picks.map(id => { const p = st.players[id]; return `<div class="row between"><span><span class="ovr">${C.ovr(p)}</span> ${esc(p.nick)} <span class="tag">${ROLES[p.role]}</span></span><span>${money(p.salary)}/ano <button class="sm" data-do="unpick" data-arg="${id}">Tirar</button></span></div>`; }).join('') || '<p class="muted">Escolha cinco jogadores na lista abaixo. O ideal é ter pelo menos um de cada função.</p>'}
          <p style="margin:10px 0">Orçamento ${money(budget)} · folha ${money(cost)} · sobra <b class="${rest < 0 ? 'red' : 'teal'}">${money(rest)}</b></p>
          <button class="primary" data-do="found" ${d.picks.length === 5 && d.name && d.tag && rest >= 200000 ? '' : 'disabled'}>Fundar time</button>
          <p class="small muted">Precisa de nome, sigla, 5 jogadores e pelo menos $200k de caixa.</p>
        </div>
      </div>
      <div class="panel" style="margin-top:16px"><div class="row between"><h3>Jogadores sem time</h3>
        <div class="row">${[['all', 'Todos'], ...Object.entries(ROLES)].map(([k, v]) => `<button class="sm ${d.role === k ? 'on' : ''}" data-do="cRole" data-arg="${k}">${v}</button>`).join('')}</div></div>
        <div class="scroll"><table><tr><th>Nota</th><th>Jogador</th><th>Função</th><th>Idade</th><th>Potencial</th><th>Valor</th><th>Salário/ano</th><th></th></tr>
        ${list.map(p => { const o = C.ovr(p), sel = d.picks.includes(p.id); return `<tr class="${sel ? 'me' : ''}"><td class="ovr">${o}</td><td>${nickCell(p)}</td><td>${ROLES[p.role]}</td><td>${age(p)}</td><td>${stars(p)}</td><td class="gold">${money(C.value(p))}</td><td>${money(p.salary)}</td>
          <td>${o > limit ? '<span class="small muted">exige time maior</span>' : `<button class="sm" data-do="${sel ? 'unpick' : 'pick'}" data-arg="${p.id}" ${!sel && d.picks.length >= 5 ? 'disabled' : ''}>${sel ? 'Tirar' : 'Contratar'}</button>`}</td></tr>`; }).join('')}
        </table></div></div>
    </div>`;
  }
  const stars = p => { const n = E.clamp(Math.round((p.potential - 60) / 7), 1, 5); return `<span class="gold" title="Potencial">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span>`; };
  /* sem redesenhar a tela enquanto se digita, para não perder foco nem cliques */
  const identity = () => {
    const d = UI.draft, cost = d.picks.reduce((t, id) => t + d.st.players[id].salary, 0);
    app.querySelector('.badge.lg').textContent = d.tag || '???';
    app.querySelector('[data-do=found]').disabled = !(d.picks.length === 5 && d.name && d.tag && C.createBudget(d.diff) - cost >= 200000);
  };
  A.cName = v => { UI.draft.name = v.trim(); identity(); };
  A.cTag = v => { UI.draft.tag = v.trim().toUpperCase(); identity(); };
  A.cColor = v => { UI.draft.color = v; render(); };
  A.cRole = v => { UI.draft.role = v; render(); };
  A.pick = id => { UI.draft.picks.push(id); render(); };
  A.unpick = id => { UI.draft.picks = UI.draft.picks.filter(x => x !== id); render(); };
  A.found = () => { const d = UI.draft; C.createTeam(d.st, d, d.picks, d.coach, d.diff); UI.st = d.st; save(); UI.tab = 'central'; go('game'); };

  A.diff = v => { UI.draft.diff = v; render(); };
  const diffPicker = d => `<div class="panel" style="margin-bottom:14px"><div class="row"><span class="cond">Dificuldade</span>${Object.entries(C.DIFFS).map(([k, v]) => `<button class="sm ${d.diff === k ? 'on' : ''}" data-do="diff" data-arg="${k}">${v.name}</button>`).join('')}</div><p class="small muted" style="margin-top:6px">${C.DIFFS[d.diff].desc}</p></div>`;
  const flag = p => p.flag && p.flag !== 'un' ? `<span class="tag">${esc(p.flag.toUpperCase())}</span>` : '';
  const nickCell = p => `<b>${esc(p.nick)}</b> ${flag(p)}${p.real ? '' : ' <span class="tag">fictício</span>'}`;
  /* no Extremo, a nota de quem não é do seu time é só uma estimativa de olheiro */
  const age = p => (p.ageEst ? `<span title="idade estimada">~${p.age}</span>` : p.age);
  const scouting = p => !!(UI.st && C.diff(UI.st).real && !C.user(UI.st).roster.includes(p.id));
  const rate = p => { if (!scouting(p)) return C.ovr(p); const lvl = C.staffLvl(UI.st, 'scout'); if (lvl >= 5) return C.ovr(p); const w = 5 - lvl, low = C.ovr(p) - (+p.id.slice(1) % (w + 1)); return `${low}–${low + w}`; };
  const hidden = () => !!(UI.st && C.diff(UI.st).real) && C.staffLvl(UI.st, 'scout') < 2;
  const past = p => p.stats ? `${p.stats[0].toFixed(2)} <span class="small muted">/ ${p.stats[1]}</span>` : '<span class="muted">–</span>';
  const force = id => { const s = C.strength(UI.st, id); return C.diff(UI.st).real && id !== UI.st.userTeam ? '~' + Math.round(s / 3) * 3 : s.toFixed(1); };
  Object.assign(UI, { rate, force });

  /* ---------- jogo ---------- */
  const TABS = [['central', 'Central'], ['elenco', 'Elenco'], ['mercado', 'Mercado'], ['treino', 'Treino'], ['comissao', 'Comissão'], ['torneio', 'Torneio'], ['circuito', 'Circuito'], ['taticas', 'Táticas'], ['historia', 'Histórico']];
  function renderGame() {
    const st = UI.st, t = C.user(st);
    const views = { central, elenco, mercado, treino, comissao, torneio, circuito, taticas, historia };
    app.innerHTML = `<header>${badge(t)}<div><div class="name">${esc(t.name)}</div><div class="small muted">${esc(st.coach)} · ${REGIONS[t.region]} · ${st.year} · ${C.diff(st).name}</div></div>
      <div class="stat"><b class="${st.money < 0 ? 'red' : 'teal'}">${money(st.money)}</b><span>caixa</span></div>
      <div class="stat"><b>${C.strength(st, t.id).toFixed(1)}</b><span>força</span></div>
      <div class="stat"><b>${t.points}</b><span>pontos VCT</span></div>
      <div class="stat"><b class="gold">${money(C.squadValue(st, t.id))}</b><span>valor do elenco</span></div>
      <nav>${TABS.map(([k, v]) => `<button class="${UI.tab === k ? 'on' : ''}" data-do="tab" data-arg="${k}">${v}</button>`).join('')}<button data-do="tutorial">Ajuda</button><button data-do="images">Imagens</button><button data-do="quit">Sair</button></nav></header>
      <div class="wrap">${views[UI.tab]()}</div>`;
  }
  A.tab = k => { UI.tab = k; render(); window.scrollTo(0, 0); };
  A.quit = () => { save(); go('title'); };

  const windowOpen = st => !st.stage && C.phaseInfo(st).window;
  const nameCell = (st, id) => `${mini(st.teams[id])} ${esc(st.teams[id].name)}`;

  function central() {
    const st = UI.st, info = C.phaseInfo(st), stage = st.stage;
    const timeline = `<div class="timeline">${C.PHASES.map((p, i) => `<div class="${i < st.phase ? 'past' : i === st.phase ? 'now' : ''}">${p.name}</div>`).join('')}</div>`;
    if (st.fired) return `<div class="panel"><h2>Você foi demitido</h2><p>A diretoria perdeu a confiança. Escolha outro time para recomeçar; o mundo do jogo continua o mesmo.</p>
      <div class="grid g3" style="margin-top:14px">${jobOffers(st).map(t => `<button class="card" data-do="job" data-arg="${t.id}">${badge(t)}<span><b>${esc(t.name)}</b><span class="small muted">${REGIONS[t.region]} · força ${C.strength(st, t.id).toFixed(0)}</span></span></button>`).join('')}</div></div>`;
    let main;
    if (!stage) {
      main = `<h2>${info.title}</h2><p class="muted">${info.window ? 'Janela de transferências aberta. ' : ''}${st.trained ? 'Treino do intervalo feito.' : 'Você ainda pode treinar neste intervalo.'}</p>
        <div class="row" style="margin-top:14px"><button class="primary" data-do="play">${info.key === 'offseason' ? 'Encerrar temporada' : 'Começar ' + info.name}</button><button data-do="tab" data-arg="treino">Treinar</button>${info.window ? '<button data-do="tab" data-arg="mercado">Mercado</button>' : ''}</div>`;
    } else if (stage.done) {
      const champ = stage.table && st.teams[stage.table[0]];
      main = info.key === 'offseason'
        ? `<h2>Offseason</h2><p>Contratos, evolução e mercado atualizados. ${st.goal.done ? '<span class="teal">Objetivo da temporada cumprido.</span>' : '<span class="red">Objetivo não cumprido.</span>'}</p><ul style="margin:10px 0 0 18px">${st.news.slice(0, 8).map(n => `<li>${esc(n.text)}</li>`).join('')}</ul><button class="primary" style="margin-top:14px" data-do="next">Iniciar ${st.year + 1}</button>`
        : `<h2>${info.title} encerrado</h2><div class="row">${badge(champ, true)}<div><div class="cond muted">Primeiro colocado</div><h3>${esc(champ.name)}</h3><p>${stage.pos ? `Seu time terminou em <b class="teal">${stage.pos}º</b>.` : 'Seu time não participou.'}</p></div></div>
          <button class="primary" style="margin-top:14px" data-do="next">Avançar</button> <button data-do="tab" data-arg="torneio">Ver classificação</button>`;
    } else {
      const m = stage.t.queue[0];
      const mine = m && (m.a === st.userTeam || m.b === st.userTeam);
      if (!mine) main = `<h2>${info.title}</h2><button class="primary" data-do="play">Continuar</button>`;
      else {
        const a = st.teams[st.userTeam], b = st.teams[m.a === st.userTeam ? m.b : m.a];
        const losses = stage.t.losses[st.userTeam] || 0;
        main = `<div class="cond red">${info.title} · ${stage.t.label}${m.title ? ' · Final' : ''}</div>
          <div class="vs">${badge(a, true)}<div><div class="disp">${esc(a.name)}<br><span class="red">VS</span><br>${esc(b.name)}</div></div>${badge(b, true)}</div>
          <p class="muted" style="text-align:center">MD${m.bo} · derrotas na chave: ${losses}/${stage.t.lives} · força ${force(a.id)} x ${force(b.id)}<br>
          Adversário: ${C.starters(st, b.id).map(p => `${esc(p.nick)} (${rate(p)})`).join(', ')}</p>
          <div class="row" style="justify-content:center;margin-top:14px"><button class="primary" data-do="startMatch">Jogar como técnico</button><button data-do="quickMatch">Simular resultado</button></div>`;
      }
    }
    return `${UI.tutorialHint()}${timeline}<div class="grid g2"><div class="panel">${main}</div>
      <div class="panel"><h3>Diretoria</h3><p>Objetivo da temporada: <b>${st.goal.text}</b> ${st.goal.done ? '<span class="teal">✔</span>' : ''}</p>
        <p class="small muted" style="margin:8px 0 3px">Confiança ${st.confidence}/100</p><div style="height:8px;background:var(--bg)"><div style="height:8px;width:${st.confidence}%;background:${st.confidence < 30 ? 'var(--red)' : 'var(--teal)'}"></div></div>
        ${st.record ? `<p style="margin-top:10px">Cartel: ${st.record.w}V ${st.record.l}D</p>` : ''}
        <h3 style="margin-top:18px">Notícias</h3>${st.news.slice(0, 7).map(n => `<p class="small"><span class="muted">${n.year}</span> ${esc(n.text)}</p>`).join('')}</div></div>`;
  }
  const jobOffers = st => Object.values(st.teams).filter(t => t.id !== st.userTeam && C.strength(st, t.id) <= C.strength(st, st.userTeam) + 3).sort((a, b) => C.strength(st, b.id) - C.strength(st, a.id)).slice(0, 6);
  A.job = id => {
    const st = UI.st;
    st.userTeam = id; st.fired = false; st.confidence = 55; st.money = Math.round(C.payroll(st, id) * 0.5 + 300000);
    C.news(st, `${st.coach} é o novo técnico de ${st.teams[id].name}.`);
    save(); render();
  };
  A.play = () => { C.advance(UI.st); save(); render(); };
  A.next = () => { C.nextPhase(UI.st); save(); render(); };
  A.quickMatch = () => {
    const st = UI.st, r = C.advance(st);
    if (r.type !== 'match') return render();
    const m = r.match, ta = C.engineTeam(st, m.a), tb = C.engineTeam(st, m.b);
    const veto = E.autoVeto(m.bo, [st.teams[m.a].mapProf, st.teams[m.b].mapProf], st.pool);
    const score = [0, 0], out = [];
    for (const id of veto.maps) {
      const g = E.finishMatch(E.createMatch(ta, tb, id));
      C.afterMap(st, g); score[g.winner]++;
      out.push(`${E.mapById(id).name} ${g.sides[0].score}-${g.sides[1].score}`);
      if (Math.max(...score) > m.bo / 2) break;
    }
    const winner = score[0] > score[1] ? m.a : m.b;
    C.reportUserMatch(st, winner, score);
    C.advance(st); save(); render();
    toast(`${winner === st.userTeam ? 'Vitória' : 'Derrota'} · ${st.teams[m.a].tag} ${score[0]} x ${score[1]} ${st.teams[m.b].tag} (${out.join(', ')})`);
  };

  /* ---------- elenco ---------- */
  function elenco() {
    const st = UI.st, me = C.user(st), ps = C.roster(st, me.id), flexId = E.lineup(ps.slice(0, 5), me.flex).flex;
    return `<h2>Elenco</h2><div class="panel scroll"><table>
      <tr><th></th><th>Nota</th><th>Jogador</th><th>Função</th><th>Id.</th><th title="Mira · Utilitários · Leitura · Clutch">Mir·Uti·Lei·Clu</th><th>Moral</th><th>Forma</th><th>Rating</th>${C.diff(st).real ? '<th>Cansaço</th>' : ''}<th>2026 R/ACS</th><th>Valor</th><th>Salário</th><th>Contr.</th><th>Ações</th></tr>
      ${ps.map((p, i) => `<tr class="${i < 5 ? 'me' : ''}"><td class="cond">${i < 5 ? 'Titular' : 'Reserva'}</td><td class="ovr">${C.ovr(p)}</td><td>${nickCell(p)} ${p.igl ? '<span class="tag">IGL</span>' : ''} ${p.id === flexId ? '<span class="tag teal">FLEX</span>' : ''} ${stars(p)}<div class="small muted">${p.pool.join(', ')}</div></td>
        <td>${ROLES[p.role]}</td><td>${age(p)}</td><td>${p.attrs.aim}·${p.attrs.util}·${p.attrs.sense}·${p.attrs.clutch}</td><td>${Math.round(p.morale)}</td>
        <td class="${p.form > 0.5 ? 'teal' : p.form < -0.5 ? 'red' : ''}">${p.form > 0.5 ? '▲' : p.form < -0.5 ? '▼' : '–'}</td><td>${p.career.maps ? (p.career.ratingSum / p.career.maps).toFixed(2) : '–'}</td>${C.diff(st).real ? `<td class="${p.fatigue > 40 ? 'red' : ''}">${Math.round(p.fatigue || 0)}</td>` : ''}<td>${past(p)}</td><td class="gold">${money(C.value(p))}</td><td>${money(p.salary)}</td><td>${p.contract}a</td>
        <td class="acts">${i >= 5 ? `<select data-change="promote" data-arg="${i}" aria-label="Promover ${esc(p.nick)}"><option value="">Titular no lugar de…</option>${ps.slice(0, 5).map((q, j) => `<option value="${i},${j}">${esc(q.nick)}</option>`).join('')}</select>` : ''}
          <button class="sm" data-do="igl" data-arg="${p.id}" ${p.igl ? 'disabled' : ''}>IGL</button> ${i < 5 ? `<button class="sm" data-do="flex" data-arg="${p.id}" ${p.id === flexId ? 'disabled' : ''} title="Faz a segunda função que cada mapa pede">Flex</button>` : ''} <button class="sm" data-do="renew" data-arg="${p.id}">Renovar</button> <button class="sm" data-do="release" data-arg="${p.id}">Dispensar</button> <button class="sm" data-do="sell" data-arg="${p.id}" ${windowOpen(st) ? '' : 'disabled'} title="Proposta: ${money(C.offer(st, p.id))}">Vender ${money(C.offer(st, p.id))}</button></td></tr>`).join('')}
    </table></div>
    <div class="panel" style="margin-top:16px"><h3>Time</h3><p>Entrosamento <b>${Math.round(me.teamwork)}</b>${C.diff(st).real ? ` · jogadores fora do idioma principal: <b>${C.outsiders(C.starters(st, me.id))}</b>` : ''} · folha anual <b>${money(C.payroll(st, me.id))}</b></p>
      <div class="row" style="margin-top:8px">${MAPS.map(m => `<span class="tag">${m.name} <b class="teal">${Math.round(me.mapProf[m.id])}</b></span>`).join('')}</div>
      <div class="row" style="margin-top:14px"><button class="sm" data-do="copySave">Copiar save</button>${/^(file:)$/.test(location.protocol) || location.hostname === 'localhost' ? '<button class="sm" data-do="export">Baixar save</button>' : ''}</div></div>`;
  }
  A.promote = v => { if (!v) return; const [i, j] = v.split(',').map(Number); C.swap(UI.st, i, j); save(); render(); };
  const act = (fn) => id => { const err = fn(UI.st, id); if (err) toast(err); else save(); render(); };
  A.flex = act((st, id) => (C.setFlex(st, id), null));
  A.igl = act((st, id) => (C.setIgl(st, id), null));
  A.renew = act(C.renew);
  A.release = (id, btn) => { if (armed(btn, 'Multa 25%. Confirmar?')) act(C.release)(id); };
  A.copySave = () => {
    const fail = () => toast('O navegador não deixou copiar.');
    try { navigator.clipboard.writeText(JSON.stringify(UI.st)).then(() => toast('Save copiado. Cole em um arquivo de texto para guardar.'), fail); }
    catch (e) { fail(); }
  };
  A.sell = (id, btn) => { if (armed(btn, 'Vender mesmo?')) act(C.sell)(id); };
  A.export = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(UI.st)], { type: 'application/json' }));
    a.download = `protocolo-coach-${UI.st.year}.json`; a.click();
  };

  /* ---------- mercado ---------- */
  UI.filter = { role: 'all', src: 'free', q: '' };
  function mercado() {
    const st = UI.st, f = UI.filter, open = windowOpen(st);
    let list = (f.src === 'free' ? st.free : Object.values(st.teams).filter(t => t.id !== st.userTeam).flatMap(t => t.roster)).map(id => st.players[id]);
    list = list.filter(p => (f.role === 'all' || p.role === f.role) && p.nick.toLowerCase().includes(f.q.toLowerCase())).sort((a, b) => C.ovr(b) - C.ovr(a)).slice(0, 80);
    return `<h2>Mercado</h2>${open ? '' : '<p class="red">A janela está fechada. Ela abre antes do Kickoff, antes de algumas classificatórias e ligas, e na offseason.</p>'}
      <div class="row" style="margin:10px 0">${[['free', 'Sem time'], ['clubs', 'De outros times']].map(([k, v]) => `<button class="sm ${f.src === k ? 'on' : ''}" data-do="mSrc" data-arg="${k}">${v}</button>`).join('')}
        <select data-change="mRole" aria-label="Função"><option value="all">Todas as funções</option>${Object.entries(ROLES).map(([k, v]) => `<option value="${k}" ${f.role === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <input placeholder="Buscar nick" value="${esc(f.q)}" data-change="mQ" aria-label="Buscar"></div>
      <div class="panel scroll"><table><tr><th>Nota</th><th>Jogador</th><th>Função</th><th>Id.</th><th>Potencial</th><th>Time</th><th>2026 R/ACS</th><th>Valor</th><th>Salário</th><th>Multa</th><th></th></tr>
      ${list.map(p => { const t = C.teamOf(st, p.id); return `<tr><td class="ovr">${rate(p)}</td><td>${nickCell(p)}</td><td>${ROLES[p.role]}</td><td>${age(p)}</td><td>${hidden() ? '<span class="muted" title="Um olheiro de nível 2 revela">?</span>' : stars(p)}</td><td>${t ? nameCell(st, t.id) : '<span class="muted">Livre</span>'}</td><td>${past(p)}</td><td class="gold">${money(C.value(p))}</td><td>${money(p.salary)}</td><td>${t ? money(C.buyout(st, p)) : '–'}</td><td><button class="sm" data-do="sign" data-arg="${p.id}" ${open ? '' : 'disabled'}>Contratar</button></td></tr>`; }).join('')}
      </table></div>`;
  }
  A.mSrc = v => { UI.filter.src = v; render(); };
  A.mRole = v => { UI.filter.role = v; render(); };
  A.mQ = v => { UI.filter.q = v; render(); };
  A.sign = id => {
    const err = C.sign(UI.st, id);
    toast(err || `${UI.st.players[id].nick} contratado! Ele entra como reserva; promova no Elenco.`);
    if (!err) save();
    render();
  };

  /* ---------- treino ---------- */
  function treino() {
    const st = UI.st, me = C.user(st), lock = st.trained || !!st.stage;
    return `<h2>Treino</h2><p class="muted">${st.stage ? 'Há um torneio em andamento. O treino volta no próximo intervalo.' : st.trained ? 'Treino deste intervalo já feito.' : 'Uma sessão por intervalo entre torneios.'}</p>
      <div class="grid g3" style="margin-top:12px">${Object.entries(C.TRAINING).map(([k, v]) => `<div class="panel"><h3>${v.name}</h3><p class="small muted" style="margin-bottom:10px">${v.desc}</p>
        ${k === 'map' ? `<select id="tmap" aria-label="Mapa">${MAPS.map(m => `<option value="${m.id}">${m.name} (${Math.round(me.mapProf[m.id])})</option>`).join('')}</select> ` : ''}
        <button class="primary sm" data-do="train" data-arg="${k}" ${lock ? 'disabled' : ''}>Treinar</button></div>`).join('')}</div>`;
  }
  A.train = k => { const s = document.getElementById('tmap'); toast(C.train(UI.st, k, s && s.value)); save(); render(); };

  /* ---------- comissão ---------- */
  const lvl = n => `<span class="gold">${'◆'.repeat(n)}${'◇'.repeat(5 - n)}</span>`;
  function comissao() {
    const st = UI.st;
    return `<h2>Comissão técnica</h2><p class="muted">Folha anual da comissão: <b>${money(C.staffPayroll(st))}</b>, paga junto com os salários. Contratar custa 25% do salário na hora; dispensar, a mesma multa. As pessoas são fictícias e novos candidatos aparecem a cada temporada.</p>
      <div class="grid g2" style="margin-top:12px">${Object.entries(C.STAFF).map(([role, info]) => { const x = st.staff[role]; return `<div class="panel scroll"><h3>${info.name}</h3><p class="small muted" style="margin-bottom:10px">${info.desc}</p>
        ${x ? `<div class="row between"><span><b>${esc(x.name)}</b> ${lvl(x.lvl)} · ${money(x.salary)}/ano</span><button class="sm" data-do="fireStaff" data-arg="${role}">Dispensar</button></div>` : '<p class="red">Cargo vago</p>'}
        <table style="margin-top:10px"><tr><th>Candidato</th><th>Nível</th><th>Salário/ano</th><th></th></tr>${st.staffPool.filter(y => y.role === role).sort((a, b) => a.lvl - b.lvl).map(y => `<tr><td>${esc(y.name)}</td><td>${lvl(y.lvl)}</td><td>${money(y.salary)}</td><td><button class="sm" data-do="hireStaff" data-arg="${y.id}">Contratar</button></td></tr>`).join('')}</table></div>`; }).join('')}</div>`;
  }
  A.hireStaff = id => act(C.hireStaff)(id);
  A.fireStaff = (role, btn) => { if (armed(btn, 'Multa 25%. Confirmar?')) act(C.fireStaff)(role); };

  /* ---------- torneio / circuito ---------- */
  function torneio() {
    const st = UI.st, stage = st.stage;
    if (!stage || !stage.t) return '<h2>Torneio</h2><p class="muted">Nenhum torneio em andamento.</p>';
    const tn = stage.t;
    const block = (title, t) => {
      const table = C.standings(t);
      return `<div class="panel scroll"><h3>${title}</h3><table><tr><th>#</th><th>Time</th><th>V</th><th>D</th><th>Status</th></tr>${table.map((id, i) => `<tr class="${id === st.userTeam ? 'me' : ''}"><td>${i + 1}</td><td>${nameCell(st, id)}</td><td>${t.won[id] || 0}</td><td>${t.losses[id] || 0}</td><td class="small muted">${t.champion === id ? 'campeão' : t.out.includes(id) ? 'eliminado' : t.through.includes(id) ? 'classificado' : 'vivo'}</td></tr>`).join('')}</table></div>`;
    };
    const results = t => `<div class="panel scroll"><h3>Resultados</h3><table>${t.results.slice().reverse().slice(0, 24).map(r => `<tr class="${r.a === st.userTeam || r.b === st.userTeam ? 'me' : ''}"><td class="small muted">${r.title ? 'Final' : 'R' + r.round}</td><td style="text-align:right">${nameCell(st, r.a)}</td><td class="ovr">${r.score[0]} - ${r.score[1]}</td><td>${nameCell(st, r.b)}</td></tr>`).join('') || '<tr><td class="muted">Ainda sem partidas.</td></tr>'}</table></div>`;
    return `<h2>${C.phaseInfo(st).title}</h2>${tn.byes && tn.byes.length ? `<p class="muted">Direto nos playoffs: ${tn.byes.map(id => esc(st.teams[id].name)).join(', ')}</p>` : ''}
      <div class="grid g2">${block(tn.label, tn)}${results(tn)}${stage.swiss ? block('Fase Suíça', stage.swiss) : ''}</div>`;
  }
  function circuito() {
    const st = UI.st;
    const cities = p => (C.CITY[p.key] ? Object.values(C.CITY[p.key]).join(', ') : p.tier2 ? 'Ligas de 13 regiões' : C.isOpen(p.key) ? 'Online, nas quatro regiões' : p.key === 'ewc' ? 'Mundial · datas de VALORANT não anunciadas' : p.key === 'offseason' ? '' : 'Mundial');
    const champs = p => { const s = st.season.find(x => x.key === p.key); return s ? s.champs.map(([w, id]) => `<span class="nw"><span class="muted">${esc(w)}:</span> ${nameCell(st, id)}</span>`).join(' · ') : ''; };
    const lgs = Object.keys(C.LEAGUES);
    return `<h2>Circuito ${st.year}</h2><div class="panel scroll"><h3>Calendário</h3><table class="cal"><tr><th>Quando</th><th>Competição</th><th>Onde</th><th>Campeões</th></tr>${C.PHASES.map((p, i) => `<tr class="${i === st.phase ? 'me' : ''}"><td>${p.when}</td><td><b>${p.name}</b>${p.tier2 ? ' <span class="tag">tier 2</span>' : ''}</td><td class="small muted">${cities(p)}</td><td class="small">${champs(p)}</td></tr>`).join('')}</table></div>
      <h3 style="margin-top:22px">Pontos para o Champions</h3><p class="muted">Os 4 times com mais pontos de cada região vão ao Champions. A pontuação é uma regra do jogo.</p><div class="grid g2" style="margin-top:12px">
      ${Object.entries(REGIONS).map(([r, name]) => `<div class="panel scroll"><h3>${name}</h3><table><tr><th>#</th><th>Time</th><th>Força</th><th>Pts</th></tr>${C.byPoints(st, C.regionTeams(st, r)).map((id, i) => `<tr class="${id === st.userTeam ? 'me' : ''}"><td>${i + 1}</td><td title="${esc(C.starters(st, id).map(p => p.nick).join(', '))}">${nameCell(st, id)}</td><td>${force(id)}</td><td>${st.teams[id].points}</td></tr>`).join('')}</table></div>`).join('')}</div>
      <h3 style="margin-top:22px">Ligas Challengers</h3><div class="grid g3">${lgs.map(lg => `<div class="panel"><h3>${C.LEAGUE_NAMES[lg]}</h3><p class="small">${C.leagueTeams(st, lg).map(id => nameCell(st, id)).join('<br>')}</p></div>`).join('')}</div>`;
  }
  function taticas() {
    const card = (t) => `<div class="panel"><h3>${t.name}</h3><p>${t.desc}</p></div>`;
    return `<h2>Manual tático</h2><h3>Ataque</h3><div class="grid g3">${Object.values(E.ATK_TACTICS).map(card).join('')}</div>
      <h3 style="margin-top:18px">Defesa</h3><div class="grid g3">${Object.values(E.DEF_TACTICS).map(card).join('')}</div>
      <h3 style="margin-top:18px">Economia</h3><div class="panel"><p>Vitória: $3.000. Derrotas seguidas: $1.900 e depois $2.400 ou $2.900. Abate: $200. Plant: $300 para cada atacante. Máximo $9.000.<br><b>Full</b> compra rifle e colete; <b>Força</b> gasta o que tiver; <b>Meia</b> gasta só o que ainda permite comprar tudo no round seguinte; <b>Eco</b> guarda.<br>Colete leve $400, pesado $1.000, cada carga de habilidade $200. Quem morre perde arma e colete; quem sobrevive mantém. Colega rico compra para o pobre. Em desvantagem, quem tem arma cara pode desistir do round para guardá-la. A economia zera na troca de lado.</p></div>
      <h3 style="margin-top:18px">Funções e composição</h3><div class="panel"><p><b>Duelista</b> abre espaço. <b>Controlador</b> solta fumaças. <b>Iniciador</b> busca informação. <b>Sentinela</b> segura flancos e sites. O <b>flex</b> é o quinto jogador: faz a segunda função que o mapa pede, como segundo controlador em Bind ou segundo duelista em Ascent. Escolha o seu na aba Elenco. Jogar sem uma das quatro funções reduz o desempenho. O que mais pesa é o <b>meta do mapa</b>: quanto cada agente é usado ali no circuito real.</p></div>
      <h3 style="margin-top:18px">Mapas</h3><p class="row" style="margin-bottom:10px"><span class="lbl">No veto</span>${[['todos', 'Todos os ' + MAPS.length], ['rotacao', 'Rotação competitiva (7)']].map(([v, l]) => `<button class="sm ${(UI.st.pool || 'todos') === v ? 'on' : ''}" data-do="pool" data-arg="${v}">${l}</button>`).join('')}</p><div class="grid g3">${MAPS.map(m => `<div class="panel"><h3>${m.name}</h3><p class="small">${m.tip}<br><span class="muted">Fortes no jogo: ${m.meta.join(', ')}</span></p></div>`).join('')}</div>`;
  }
  A.pool = v => { UI.st.pool = v; save(); render(); };
  function historia() {
    const st = UI.st;
    return `<h2>Histórico</h2><div class="grid g2"><div class="panel scroll"><h3>Campeões</h3><table>${st.history.map(h => `<tr><td>${h.year}</td><td>${esc(h.event)}</td><td><b>${esc(h.champion)}</b></td><td class="small muted">${h.pos ? 'você: ' + h.pos + 'º' : ''}</td></tr>`).join('') || '<tr><td class="muted">Nada ainda.</td></tr>'}</table></div>
      <div class="panel scroll"><h3>Finanças</h3><table>${st.log.slice(0, 30).map(l => `<tr><td>${l.year}</td><td style="white-space:normal">${esc(l.text)}</td></tr>`).join('') || '<tr><td class="muted">Sem movimentações.</td></tr>'}</table></div></div>`;
  }

  UI.go = go;
  window.addEventListener("DOMContentLoaded", () => { render(); if (G.Imagens) G.Imagens.ready.then(() => UI.screen === "title" && render()); });
})(window);
window.UI.actions.images = () => window.Imagens.open();
