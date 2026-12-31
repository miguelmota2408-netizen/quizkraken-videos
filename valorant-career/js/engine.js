/* Motor de partida: rounds simulados segundo a segundo sobre o grafo do mapa.
 * Sem DOM, para rodar também no Node (testes). */
(function (G) {
  'use strict';
  const { AGENTS, MAPS, WEAPONS } = G.DATA;

  /* ---------- aleatoriedade com semente ---------- */
  let seed = (Date.now() % 2147483647) || 1;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const setSeed = s => { seed = (Math.abs(Math.floor(s)) % 2147483646) + 1; };
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const pick = a => a[Math.floor(rnd() * a.length)];
  const wpick = (items, w) => {
    let t = w.reduce((s, x) => s + x, 0) * rnd();
    for (let i = 0; i < items.length; i++) if ((t -= w[i]) <= 0) return items[i];
    return items[items.length - 1];
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- grafo dos mapas ---------- */
  MAPS.forEach(m => {
    m.adj = {}; m.tp = [];
    Object.keys(m.nodes).forEach(k => (m.adj[k] = []));
    m.edges.split(' ').forEach(e => {
      const tp = e.includes('~'); // teleporte de mão única
      const [x, y] = e.split(/[-~^]/); // ^ = tirolesa: liga em linha reta
      if (tp) { m.adj[x].push(y); m.tp.push([x, y]); }
      else { m.adj[x].push(y); m.adj[y].push(x); }
    });
    m.sites = ['A', 'B', 'C'].filter(s => m.nodes[s]);
  });
  const mapById = id => MAPS.find(m => m.id === id);

  /* ---------- geometria: piso, rotas e linha de visão (js/rotas.js) ---------- */
  const M = 200, CELL = 1000 / M, SPEED = 42; // células do piso; unidades do mapa por segundo (~5,5 m/s)
  const floors = {};
  const floorOf = id => floors[id] || (floors[id] = Uint8Array.from({ length: M * M }, (_, q) => (parseInt(G.PISO[id][q >> 2], 16) >> (3 - q % 4)) & 1));
  const isFloor = (id, x, y) => x >= 0 && y >= 0 && x < 1000 && y < 1000 && floorOf(id)[Math.floor(y / CELL) * M + Math.floor(x / CELL)] === 1;
  /* a vê b se nenhum ponto da reta entre eles cai fora do piso */
  function sees(id, a, b) {
    const f = floorOf(id), n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4) || 1, dx = (b[0] - a[0]) / n, dy = (b[1] - a[1]) / n;
    let x = a[0] / CELL, y = a[1] / CELL; const sx = dx / CELL, sy = dy / CELL;
    for (let k = 0; k <= n; k++, x += sx, y += sy) if (!f[(y | 0) * M + (x | 0)]) return false;
    return true;
  }
  /* ajuste do ataque em cada mapa, para o motor repetir o % real (tools/calibrar.js) */
  const BIAS = G.BIAS || {};
  const QUICK_ATK = 0.905; // peso do ataque no modo rápido, ajustado em tests/balance.js
  const legs = new Map();
  /* trecho entre dois pontos vizinhos: pontos da rota, comprimento e se é teleporte */
  function leg(m, a, b) {
    let mine = legs.get(m); if (!mine) legs.set(m, mine = {});
    const known = mine[a] || (mine[a] = {});
    if (known[b]) return known[b];
    const R = (G.ROTAS && G.ROTAS[m.id]) || {}, rev = R[`${b}-${a}`];
    const pts = R[`${a}-${b}`] || (rev && rev.slice().reverse()) || [m.nodes[a], m.nodes[b]];
    const cuts = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
    const tp = m.tp.some(([x, y]) => x === a && y === b);
    return (known[b] = { pts, cuts, tp, len: tp ? 60 : cuts.reduce((x, y) => x + y, 0) || 1 });
  }
  /* ponto na fração p do caminho de a para b */
  function along(m, a, b, p) {
    if (!b) return m.nodes[a];
    const L = leg(m, a, b);
    if (L.tp) return m.nodes[p < 0.5 ? a : b];
    let d = p * L.len, i = 0;
    while (i < L.cuts.length - 1 && d > L.cuts[i]) d -= L.cuts[i++];
    const t = L.cuts[i] ? Math.min(1, d / L.cuts[i]) : 0, [q, r] = [L.pts[i], L.pts[i + 1]];
    return [q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t];
  }
  const fixes = {};
  /* ponto de rota que raspa numa quina vai para o centro da célula de piso mais próxima */
  function onFloor(id, p) {
    if (isFloor(id, p[0], p[1])) return p;
    const memo = fixes[id] || (fixes[id] = {}), cell = Math.floor(p[1] / CELL) * M + Math.floor(p[0] / CELL);
    if (memo[cell]) return memo[cell];
    const f = floorOf(id), i0 = Math.floor(p[0] / CELL), j0 = Math.floor(p[1] / CELL);
    let best = p, bd = 1e9;
    for (let j = Math.max(0, j0 - 8); j <= Math.min(M - 1, j0 + 8); j++) for (let i = Math.max(0, i0 - 8); i <= Math.min(M - 1, i0 + 8); i++) {
      const d = Math.hypot(i - i0, j - j0);
      if (f[j * M + i] && d < bd) { bd = d; best = [(i + 0.5) * CELL, (j + 0.5) * CELL]; }
    }
    return (memo[cell] = best);
  }
  const r2 = v => Math.round(v * 100) / 100;
  /* os cinco de um lado não ficam empilhados: cada um tem um afastamento, encurtado se houver parede */
  const SPREAD = [[-4, 0], [27, -20], [-29, 18], [26, 23], [-27, -22]];
  function place(m, u) {
    const b = onFloor(m.id, along(m, u.node, u.route[0], u.prog)), o = SPREAD[u.n], sx = u.side ? 5 : 0;
    if (u.tight) return b;
    for (const k of [1, 0.6, 0.3]) {
      const p = [b[0] + (o[0] + sx) * k, b[1] + o[1] * k];
      if (sees(m.id, b, p)) return p;
    }
    return b;
  }

  const paths = {};
  /* caminho mais curto em distância; devolve sempre uma cópia */
  function path(m, from, to, avoid) {
    if (from === to) return [];
    const key = `${m.id} ${from} ${to} ${avoid ? avoid.join() : ''}`;
    if (!paths[key]) paths[key] = shortest(m, from, to, avoid);
    return paths[key].slice();
  }
  function shortest(m, from, to, avoid) {
    const dist = { [from]: 0 }, prev = {}, open = new Set([from]);
    while (open.size) {
      let n = null;
      open.forEach(x => { if (n === null || dist[x] < dist[n]) n = x; });
      open.delete(n);
      if (n === to) { const p = []; for (let c = to; c !== from; c = prev[c]) p.unshift(c); return p; }
      for (const x of m.adj[n]) {
        if (avoid && avoid.includes(x) && x !== to) continue;
        const d = dist[n] + leg(m, n, x).len;
        if (!(x in dist) || d < dist[x]) { dist[x] = d; prev[x] = n; open.add(x); }
      }
    }
    return avoid ? shortest(m, from, to) : [];
  }

  /* ---------- táticas ---------- */
  const ATK_TACTICS = {
    default: { name: 'Padrão', desc: 'Espalha, colhe informação e fecha no site mais fraco. Bom contra defesa agressiva.' },
    exec: { name: 'Execução', desc: 'Entrada coordenada com utilitários. Forte contra âncoras, exige utilitários.' },
    rush: { name: 'Rush', desc: 'Todos juntos, rápido. Pega a defesa desmontada; ótimo em eco.' },
    split: { name: 'Split', desc: 'Entra no site por dois caminhos ao mesmo tempo.' },
    fake: { name: 'Fake', desc: 'Finge um site e vai no outro. Pune quem roda cedo ou faz stack.' },
    lurk: { name: 'Lurk', desc: 'Um jogador flanqueia enquanto o resto ataca. Depende de bom "sense".' }
  };
  const DEF_TACTICS = {
    balanced: { name: 'Equilibrada', desc: 'Jogadores divididos entre os sites.' },
    stack: { name: 'Stack', desc: 'Quatro no site escolhido. Tudo ou nada.' },
    aggro: { name: 'Agressiva', desc: 'Disputa o mapa cedo. Pode render first blood ou custar caro.' },
    retake: { name: 'Retake', desc: 'Cede o site e retoma juntos com utilitários.' }
  };

  /* ---------- composição ---------- */
  const agentRole = a => Object.keys(AGENTS).find(r => AGENTS[r].includes(a));
  /* taxa de escolha (0..100) do agente no mapa, no circuito real */
  const usage = (a, map) => map.use[a] || 0;
  const META = 5.5, COMFORT = 0.25, OFFROLE = -0.8;
  const BASE = ['D', 'C', 'I', 'S'];

  /* segunda função: o que o quinto jogador faz no mapa, pelo uso real. Uma função usada por 177% dos times
   * significa que 77% levam um segundo dela. Devolve [[função, %], ...] do mais comum ao menos comum */
  const secondRoles = map => map.second || (map.second = BASE
    .map(r => [r, AGENTS[r].reduce((x, a) => x + usage(a, map), 0) - 100])
    .filter(x => x[1] > 4).sort((x, y) => y[1] - x[1]));

  /* quem é o flex e quem cobre cada uma das quatro funções. flex: id escolhido pelo coach (opcional) */
  const lineups = {};
  function lineup(players, flex) {
    const key = players.map(p => p.id + p.role + (p.pool || []).join()).join() + '|' + (flex || '');
    if (lineups[key]) return lineups[key];
    const inPool = (p, r) => (p.pool || []).filter(a => agentRole(a) === r).length;
    const suits = (p, r) => (p.role === r ? 3 : inPool(p, r) ? 0 : -3) + inPool(p, r) * 0.6;
    const range = p => new Set((p.pool || []).map(agentRole)).size;
    const forced = players.some(p => p.id === flex);
    let best = null;
    const go = (k, left, got, v) => {
      if (k === BASE.length || !left.length) {
        const f = left[0];
        if (forced && (!f || f.id !== flex)) return;
        if (f) v += (f.role === 'F' ? 2 : 0) + range(f) * 0.5 + (inPool(f, 'D') ? 0.3 : 0); // segundo duelista é a troca mais comum
        if (!best || v > best.v) best = { v, flex: f && f.id, base: got };
        return;
      }
      left.forEach(p => go(k + 1, left.filter(x => x !== p), Object.assign({}, got, { [p.id]: BASE[k] }), v + suits(p, BASE[k])));
    };
    go(0, players, {}, 0);
    return (lineups[key] = best || { base: {} });
  }
  /* encaixe do jogador no agente. O flex troca de função sem perder; os outros perdem fora da sua.
   * Um flex de uma função só (sem ser "Flex" nem ter agentes de outras) se adapta pior */
  function comfort(p, a, L) {
    const r = agentRole(a), likes = p.pool && p.pool.includes(a);
    if (p.id === L.flex) {
      if (likes) return COMFORT;
      return p.role === 'F' || p.role === r ? 0 : new Set((p.pool || []).map(agentRole)).size > 1 ? -0.2 : -0.5;
    }
    if (r === L.base[p.id] || r === p.role) return likes ? COMFORT : r === p.role ? 0 : -0.3;
    return likes ? 0 : OFFROLE;
  }
  const topUse = map => map.top || (map.top = Object.values(map.use).sort((x, y) => y - x).slice(0, 5).reduce((x, y) => x + y, 0));
  const MISS = { C: ['Sem controlador (sem fumaças)', 4], I: ['Sem iniciador (pouca informação)', 2.5], S: ['Sem sentinela (flancos abertos)', 2], D: ['Sem duelista (entrada fraca)', 2] };
  const PAIR = { D: 'Dois duelistas', C: 'Dois controladores', I: 'Dois iniciadores', S: 'Duas sentinelas' };
  const ROLE_OF = Object.fromEntries(BASE.flatMap(r => AGENTS[r].map(a => [a, r])));
  /* funções: falta de uma (não pesa se os times de verdade jogam assim no mapa) e repetição do que ninguém repete */
  function structure(list, map, notes) {
    const n = { D: 0, C: 0, I: 0, S: 0 }; let sum = 0, gap = 0, shape = 0;
    list.forEach(a => { n[ROLE_OF[a]]++; sum += usage(a, map); });
    const fit = sum / topUse(map), second = map.share || (map.share = Object.fromEntries(secondRoles(map)));
    BASE.forEach(r => {
      if (!n[r]) { gap -= MISS[r][1]; if (notes && fit < 0.8) notes.push(MISS[r][0]); }
      const v = second[r] || 0;
      if (n[r] > 1 && v < 35) { shape -= (1 - v / 35) * (n[r] - 1); if (notes && v < 20) notes.push(`${PAIR[r]} é raro neste mapa`); }
    });
    if (n.D > 2) { gap -= 2; if (notes && fit < 0.8) notes.push('Duelistas demais'); }
    return { fit, roles: gap * clamp((1 - fit) * 2, 0, 1) + shape };
  }
  /* quanto a composição vale em pontos de nota. O meta do mapa pesa mais que encaixe e função */
  function compInfo(comp, map, players, flex) {
    const list = Object.values(comp), notes = [], L = lineup(players, flex);
    const { fit, roles } = structure(list, map, notes), meta = (fit - 0.6) * META;
    const taste = players.reduce((x, p) => x + (comp[p.id] ? comfort(p, comp[p.id], L) : 0), 0);
    list.filter(a => usage(a, map) < 8).forEach(a => notes.push(`${a} quase não é usado aqui (${usage(a, map)}%)`));
    return { bonus: meta + roles + taste, meta, roles, taste, fit, notes };
  }
  /* escolhe os cinco agentes: o que está forte no mapa, dividido entre quem joga melhor com cada um */
  function autoComp(players, map, flex) {
    const L = lineup(players, flex), unit = META / topUse(map), all = Object.keys(ROLE_OF);
    const mood = all.map(a => usage(a, map) * unit + (rnd() - 0.5) * 0.55); // variação entre os times
    let beam = [{ v: 0, mask: 0, c: [] }];
    players.forEach(p => {
      const opts = all.map((a, i) => [i, mood[i] + comfort(p, a, L)]).sort((x, y) => y[1] - x[1]).slice(0, 9);
      const next = [];
      beam.forEach(b => opts.forEach(([i, v]) => { if (!(b.mask >> i & 1)) next.push({ v: b.v + v, mask: b.mask | 1 << i, c: b.c.concat(all[i]) }); }));
      beam = next.sort((x, y) => y.v - x.v).slice(0, 50);
    });
    beam.forEach(b => (b.v += structure(b.c, map).roles));
    const best = beam.reduce((x, y) => (y.v > x.v ? y : x)).c;
    return Object.fromEntries(players.map((p, i) => [p.id, best[i]]));
  }

  /* ---------- partida ---------- */
  /* team: { id, name, players:[5], comp, teamwork(0..100), mapProf, style } */
  function createMatch(teamA, teamB, mapId, opts) {
    const map = mapById(mapId);
    const sides = [teamA, teamB].map((t, i) => {
      const comp = Object.assign(autoComp(t.players, map, t.flex), t.comp || {});
      return {
        team: t, idx: i, score: 0, halfScore: [0, 0], lossStreak: 0, timeouts: 2, boost: 0,
        comp, info: compInfo(comp, map, t.players, t.flex), history: [],
        ps: t.players.map(p => ({
          p, agent: comp[p.id], credits: 800, weapon: 'classic', armor: 0, kit: 0, ult: ri(0, 3),
          ultCost: ri(6, 8), k: 0, d: 0, a: 0, dmg: 0, fk: 0, fd: 0, plants: 0, defuses: 0, clutches: 0, kastR: 0,
          day: (rnd() - 0.5) * (6 - (p.consistency || 70) / 20) // forma do dia
        }))
      };
    });
    return { map, sides, round: 0, attacker: rnd() < 0.5 ? 0 : 1, over: false, winner: null, log: [], bo: opts && opts.bo };
  }

  const isPistol = m => m.round === 0 || m.round === 12;

  /* ---------- economia ----------
   * Vitória 3000; derrota 1900/2400/2900 conforme a sequência; quem sobrevive sem plantar (ou deixa explodir) leva 1000;
   * abate 200; plant 300 por atacante; teto 9000. Arma, colete e habilidades não usadas passam de round. */
  const FULL_BUY = 3900, KIT = 200, MAX_KIT = 2, ARMOR = [0, 400, 1000];
  const lossPay = streak => [1900, 1900, 2400, 2900][clamp(streak, 1, 3)];
  const armorCost = (has, want) => (want <= has ? 0 : ARMOR[want] - ARMOR[has]);
  const gear = x => ({ credits: x.credits, weapon: x.weapon, armor: x.armor, kit: x.kit });
  const gearValue = x => WEAPONS[x.weapon].cost + ARMOR[x.armor] + x.kit * KIT;
  const wealth = x => x.credits + WEAPONS[x.weapon].cost;
  const nextLoss = s => lossPay(s.lossStreak + 1);

  /* aplica um plano [{weapon, armor, kit}] sobre as fichas; o que não couber no bolso vira drop de um colega ou é cortado */
  function applyPlan(ps, plan) {
    const drops = [], want = [];
    ps.forEach((x, n) => {
      const p = plan[n] || {};
      const w = p.weapon && WEAPONS[p.weapon] ? p.weapon : x.weapon;
      const cost = w === x.weapon ? 0 : WEAPONS[w].cost;
      if (cost <= x.credits) { x.credits -= cost; x.weapon = w; } else want.push([n, w, cost]);
    });
    ps.forEach((x, n) => {
      const p = plan[n] || {};
      for (let a = p.armor === undefined ? x.armor : p.armor; a > x.armor; a--) {
        const c = armorCost(x.armor, a);
        if (c <= x.credits) { x.credits -= c; x.armor = a; break; }
      }
      while (x.kit < Math.min(MAX_KIT, p.kit === undefined ? x.kit : p.kit) && x.credits >= KIT) { x.credits -= KIT; x.kit++; }
    });
    want.forEach(([n, w, cost]) => {
      const d = ps.map((x, i) => [x, i]).filter(([x, i]) => i !== n && x.credits >= cost).sort((a, b) => b[0].credits - a[0].credits)[0];
      if (d) { d[0].credits -= cost; ps[n].weapon = w; drops.push({ from: d[1], to: n, weapon: w }); }
      else { // nem com drop: leva a melhor arma que couber
        const x = ps[n];
        const best = Object.keys(WEAPONS).filter(k => WEAPONS[k].cost <= x.credits && WEAPONS[k].power > WEAPONS[x.weapon].power).sort((a, b) => WEAPONS[b].power - WEAPONS[a].power)[0];
        if (best) { x.credits -= WEAPONS[best].cost; x.weapon = best; }
      }
    });
    return drops;
  }

  function buyMode(m, side) {
    const s = m.sides[side], foe = m.sides[1 - side];
    if (isPistol(m)) return 'pistol';
    const avg = s.ps.reduce((t, x) => t + wealth(x), 0) / 5;
    if (avg >= FULL_BUY - 150) return 'full';
    if (m.round === 11 || m.round >= 23 || (foe.score >= 12 && foe.score > s.score)) return 'force'; // não há próximo round para guardar
    const cap = s.ps.find(x => x.p.igl), calm = cap ? cap.p.attrs.igl : 45;
    if (avg >= 2300 && rnd() < 0.42 - calm / 300) return 'force'; // IGL pior força mais vezes
    const spare = avg + nextLoss(s) - FULL_BUY; // quanto dá para gastar e ainda comprar tudo se perder
    return spare >= 1100 ? 'half' : 'eco';
  }

  function makePlan(m, side, mode) {
    const s = m.sides[side];
    const loss = nextLoss(s);
    return s.ps.map(x => {
      const up = w => (WEAPONS[w].power > WEAPONS[x.weapon].power ? w : x.weapon);
      const has = WEAPONS[x.weapon].power, sniper = x.agent === 'Jett' || x.agent === 'Chamber';
      const rifle = rnd() < 0.62 ? 'vandal' : 'phantom';
      if (mode === 'full') {
        if (has >= 1.05) return { weapon: x.weapon, armor: 2, kit: 2 };
        if (sniper && x.credits >= WEAPONS.op.cost + 1000) return { weapon: 'op', armor: 2, kit: 2 };
        const left = x.credits - 2900;
        return { weapon: rifle, armor: left >= 1000 ? 2 : left >= 400 ? 1 : left < 0 && x.credits < 1000 ? 1 : 2, kit: 2 };
      }
      if (mode === 'force') {
        if (has >= 0.84) return { weapon: x.weapon, armor: 2, kit: 2 };
        const c = x.credits;
        const w = c >= 3300 ? rifle : c >= 2850 ? 'outlaw' : c >= 2450 ? 'bulldog' : c >= 2000 ? 'spectre' : c >= 1500 ? 'stinger' : c >= 1200 ? 'sheriff' : 'ghost';
        return { weapon: up(w), armor: 1, kit: c >= 2600 ? 2 : 1 };
      }
      if (mode === 'half') {
        const c = Math.min(x.credits, x.credits + loss - FULL_BUY + WEAPONS[x.weapon].cost);
        const w = c >= 2000 ? 'spectre' : c >= 1500 ? (sniper ? 'marshal' : 'stinger') : c >= 1200 ? 'sheriff' : c >= 500 ? 'ghost' : 'classic';
        return { weapon: up(w), armor: c - WEAPONS[w].cost >= 400 ? 1 : 0, kit: c - WEAPONS[w].cost >= 600 ? 1 : 0 };
      }
      if (mode === 'pistol') {
        const r = rnd();
        return r < 0.4 ? { weapon: 'classic', armor: 1, kit: 2 } : r < 0.8 ? { weapon: 'ghost', armor: 0, kit: 1 } : r < 0.92 ? { weapon: 'frenzy', armor: 0, kit: 1 } : { weapon: 'sheriff', armor: 0, kit: 0 };
      }
      const spare = x.credits + loss - FULL_BUY; // eco: só o que não atrapalha a compra seguinte
      return { weapon: up(spare >= 800 ? 'sheriff' : spare >= 500 ? 'ghost' : 'classic'), armor: x.armor, kit: x.kit };
    });
  }

  /* sugestão de compra para a tela do técnico, sem mexer na partida */
  const suggestBuy = (m, side, policy) => { const mode = policy && policy !== 'auto' ? policy : buyMode(m, side); return { mode, plan: makePlan(m, side, mode) }; };
  function previewBuy(m, side, plan) {
    const ps = m.sides[side].ps.map(gear);
    return { drops: applyPlan(ps, plan), ps, ifLoss: ps.map(x => Math.min(9000, x.credits + nextLoss(m.sides[side]))), ifWin: ps.map(x => Math.min(9000, x.credits + 3000)) };
  }
  const labelOf = value => (value >= 3600 ? 'full' : value >= 2300 ? 'force' : value >= 900 ? 'half' : 'eco');

  function buy(m, side, order) {
    const o = order || {}, s = m.sides[side];
    let { mode, plan } = suggestBuy(m, side, isPistol(m) ? 'pistol' : o.buy);
    if (o.plan) plan = o.plan;
    const drops = applyPlan(s.ps, plan);
    const value = s.ps.reduce((t, x) => t + gearValue(x), 0) / 5;
    if (o.plan && !isPistol(m)) mode = labelOf(value);
    return { mode, value: Math.round(value), drops };
  }
  function resetEconomy(m, credits) { m.sides.forEach(s => { s.lossStreak = 0; s.ps.forEach(x => { x.credits = credits; x.weapon = 'classic'; x.armor = 0; x.kit = 0; }); }); }

  const aliveOf = (R, side) => R.units.filter(u => u.side === side && u.hp);

  /* IA escolhe tática a partir do histórico do adversário. */
  function aiAttack(m, side, mode) {
    const map = m.map;
    if (mode === 'eco') return { tactic: pick(['rush', 'rush', 'default', 'split']), site: pick(map.sites) };
    const tactic = wpick(Object.keys(ATK_TACTICS), [30, 22, 12, 14, 12, 10]);
    const enemy = m.sides[1 - side].history.filter(h => h.def === 'stack').slice(-3);
    let w = map.sites.map(() => 1);
    if (enemy.length) w = map.sites.map(s => enemy.filter(h => h.site === s).length ? 0.4 : 1.3);
    return { tactic, site: wpick(map.sites, w) };
  }
  function aiDefense(m, side) {
    const hist = m.sides[1 - side].history.filter(h => h.atk).slice(-6);
    const map = m.map;
    const counts = map.sites.map(s => 1 + hist.filter(h => h.site === s).length * 1.5);
    const tactic = wpick(['balanced', 'stack', 'aggro', 'retake'], [55, map.sites.length === 3 ? 7 : 14, 18, 13]);
    return { tactic, site: wpick(map.sites, counts) };
  }

  /* opts por lado: { tactic, site, buy } ; ausente = IA */
  function playRound(m, orders, wantFrames, quick) {
    if (m.over) return null;
    const map = m.map, atk = m.attacker, def = 1 - atk;
    const buys = [0, 1].map(i => buy(m, i, orders && orders[i]));
    const modes = buys.map(b => b.mode);
    const own = i => orders && orders[i] && orders[i].tactic ? orders[i] : null;
    const aO = Object.assign({}, own(atk) || aiAttack(m, atk, modes[atk]));
    const dO = Object.assign({}, own(def) || aiDefense(m, def));
    if (!map.sites.includes(aO.site)) aO.site = pick(map.sites);
    if (!map.sites.includes(dO.site)) dO.site = pick(map.sites);

    const loadout = m.sides.map(s => s.ps.map(x => ({ w: x.weapon, armor: x.armor, kit: x.kit, k: x.k, d: x.d, a: x.a, credits: x.credits })));
    const events = [], frames = [], kills = [];
    const units = [];
    const R = { units, events };
    [atk, def].forEach(si => m.sides[si].ps.forEach((x, n) => {
      const ultReady = x.ult >= x.ultCost;
      if (ultReady) x.ult = 0;
      units.push({
        x, side: si, n, hp: 1, node: si === atk ? 'a' : 'd', route: [], prog: 0, wait: 0, moved: -9, engaged: false, tight: false, xy: null, spot: '', sight: [], kills: 0, touched: false, traded: false,
        util: 1 + x.kit, ultOn: ultReady, saving: false // uma habilidade é gratuita por round
      });
    }));
    const attackers = units.slice(0, 5), defenders = units.slice(5);
    const say = (t, type, text, extra) => events.push(Object.assign({ t, type, text }, extra));
    buys.forEach((b, si) => b.drops.forEach(d => say(0, 'econ', `${m.sides[si].ps[d.from].p.nick} comprou ${WEAPONS[d.weapon].name} para ${m.sides[si].ps[d.to].p.nick}`, { side: si })));
    attackers.concat(defenders).forEach(u => { if (u.ultOn) say(0, 'ult', `${u.x.p.nick} está com a ultimate pronta (${u.x.agent})`, { side: u.side }); });

    /* quem carrega a spike */
    const carrierOrder = [...attackers].sort((a, b) => (agentRole(a.x.agent) === 'D') - (agentRole(b.x.agent) === 'D'));
    let carrier = carrierOrder[0];

    /* muda o destino sem saltos: no meio de um trecho, segue em frente ou dá meia-volta */
    const goto = (u, node, wait) => {
      if (u.saving && node !== (u.side === atk ? 'a' : 'd')) return;
      const nx = u.route[0], dist = p => p.reduce((d, n, i) => d + leg(map, i ? p[i - 1] : p.from, n).len, 0);
      if (nx && u.prog > 0) {
        const L = leg(map, u.node, nx), on = path(map, nx, node), back = path(map, u.node, node);
        on.from = nx; back.from = u.node;
        if (L.tp || !map.adj[nx].includes(u.node) || L.len * (1 - u.prog) + dist(on) <= L.len * u.prog + dist(back)) u.route = [nx, ...on];
        else { u.route = [u.node, ...back]; u.node = nx; u.prog = 1 - u.prog; }
      } else { u.route = path(map, u.node, node); u.prog = 0; }
      u.goal = node; u.wait = wait || 0; u.tight = false;
    };
    const step = u => {
      u.leg = null;
      if (u.wait > 0) { u.wait--; return; }
      if (!u.route.length || u.engaged) return;
      const from = u.prog;
      u.prog += SPEED / leg(map, u.node, u.route[0]).len; u.moved = t;
      u.leg = [u.node, u.route[0], from, Math.min(1, u.prog)]; // trecho andado neste segundo, para a animação
      if (u.prog >= 1) { u.node = u.route.shift(); u.prog = 0; }
    };
    const lanes = map.adj[aO.site].filter(n => n !== 'd' && map.adj[n].length > 0);
    const otherSite = pick(map.sites.filter(s => s !== aO.site));
    let hitTime = { default: ri(38, 55), exec: ri(22, 32), rush: ri(2, 5), split: ri(26, 36), fake: ri(34, 46), lurk: ri(26, 40) }[aO.tactic];
    let target = aO.site, committed = false;
    const entry = () => map.adj[target].filter(n => path(map, 'a', n, map.sites).length).sort((x, y) => path(map, 'a', x, map.sites).length - path(map, 'a', y, map.sites).length)[0] || target;
    const lurker = aO.tactic === 'lurk' ? [...attackers].filter(u => u !== carrier).sort((a, b) => b.x.p.attrs.sense - a.x.p.attrs.sense)[0] : null;

    /* posições iniciais */
    const spread = () => map.adj.a;
    attackers.forEach((u, i) => {
      if (aO.tactic === 'rush') goto(u, entry(), i > 2 ? 1 : 0);
      else if (aO.tactic === 'fake') goto(u, i < 2 || u === carrier ? spread()[i % spread().length] : map.adj[otherSite].find(n => n !== 'd' && path(map, 'a', n, map.sites).length) || 'a', 0);
      else if (aO.tactic === 'split') {
        const ways = map.adj[target].filter(n => n !== 'd' && n !== 'ct' && path(map, 'a', n, map.sites).length);
        goto(u, ways.length ? ways[i % Math.min(2, ways.length)] : entry(), 4);
      } else goto(u, pick(spread()), ri(0, 8));
    });
    /* defesa */
    const sites = map.sites;
    defenders.forEach((u, i) => {
      let s = sites[i % sites.length];
      if (dO.tactic === 'stack') s = i < 4 ? dO.site : pick(sites.filter(x => x !== dO.site));
      else if (i >= sites.length * Math.floor(5 / sites.length)) s = dO.site;
      u.anchor = s;
      const front = map.adj[s].filter(n => n !== 'd');
      if (dO.tactic === 'aggro' && i % 2 === 0) goto(u, pick(map.adj.a), 0);
      else if (dO.tactic === 'retake') goto(u, map.adj[s].includes('d') ? 'd' : (map.adj[s].find(n => path(map, n, 'd').length <= 1) || s), 0);
      else goto(u, rnd() < 0.55 ? s : pick(front.length ? front : [s]), 0);
    });

    let t = 0, planted = null, plantProg = 0, defuseProg = 0, spikeLoose = null, winner = null, how = '', firstBlood = false, rotated = false;
    let clutcher = null;

    const atkIdx = atk;
    const teamMod = si => {
      const s = m.sides[si], tm = s.team;
      return s.info.bonus + ((tm.teamwork || 60) - 60) / 12 + ((tm.mapProf && tm.mapProf[map.id] || 60) - 60) / 14 + s.boost + (tm.edge || 0);
    };
    const mods = [teamMod(0), teamMod(1)];
    const igl = si => { const c = m.sides[si].ps.find(x => x.p.igl); return c ? c.p.attrs.igl : 45; };
    const iglDiff = (igl(0) - igl(1)) / 45;

    const power = (u, foe, ctx) => {
      const a = u.x.p.attrs, w = WEAPONS[u.x.weapon];
      let v = a.aim * 0.55 + a.sense * 0.25 + a.util * 0.2;
      v += u.x.day + mods[u.side] + (u.side === 0 ? iglDiff : -iglDiff);
      v -= Math.max(0, (u.x.p.fatigue || 0) - 40) / 12;
      v += (u.x.p.form || 0) * 0.6 + ((u.x.p.morale || 70) - 70) / 15;
      const alive = aliveOf(R, u.side).length, foes = aliveOf(R, 1 - u.side).length;
      if (alive === 1 && foes > 1) v += (a.clutch - 72) / 3 + (m.sides[u.side].team.clutch || 0);
      let pw = Math.exp(v / 55) * Math.pow(w.power, 1.25);
      pw *= u.x.armor === 2 ? 1.22 : u.x.armor === 1 ? 1.12 : 1;
      if (ctx.holding) pw *= 1.14;
      if (ctx.util) pw *= 1.28;
      if (u.ultOn) pw *= 1.3;
      if (u.x.weapon === 'op' && ctx.holding) pw *= 1.12;
      if (u.side === atkIdx) pw *= (BIAS[map.id] || 1) * (u.edge || 1);
      return pw;
    };

    const moving = u => t - u.moved <= 1;

    function duel(a, b, node) {
      const useUtil = u => {
        if (u.util <= 0) return false;
        const coordinated = (u.side === atk && (aO.tactic === 'exec' || aO.tactic === 'split') && committed) || (u.side === def && dO.tactic === 'retake' && planted);
        if (rnd() < (coordinated ? 0.85 : 0.35) * (0.6 + u.x.p.attrs.util / 200)) { u.util--; return true; }
        return false;
      };
      const aHold = !moving(a) && moving(b), bHold = !moving(b) && moving(a);
      let pa = power(a, b, { holding: aHold, util: useUtil(a) });
      let pb = power(b, a, { holding: bHold, util: useUtil(b) });
      const rushing = aO.tactic === 'rush' && committed && t < 32;
      if (rushing) { if (a.side === atk) pa *= 1.16; if (b.side === atk) pb *= 1.16; }
      if (lurker && (a === lurker && moving(b))) pa *= 1.25;
      if (lurker && (b === lurker && moving(a))) pb *= 1.25;
      const [w, l] = rnd() < pa / (pa + pb) ? [a, b] : [b, a];
      l.hp = 0; l.x.d++; w.x.k++; w.kills++; w.x.ult++; l.x.ult++;
      w.x.credits = Math.min(9000, w.x.credits + 200);
      w.x.dmg += ri(130, 165); l.x.dmg += ri(0, 90);
      w.touched = true; w.wait = Math.max(w.wait, 1); // para e atira
      const hs = rnd() < 0.18 + w.x.p.attrs.aim / 400;
      if (!firstBlood) { firstBlood = true; w.x.fk++; l.x.fd++; }
      const mates = aliveOf(R, w.side).filter(u => u !== w);
      if (mates.length && rnd() < 0.34) { pick(mates).x.a++; }
      const prev = kills.filter(k => k.killer === l && t - k.t <= 4);
      prev.forEach(k => (k.victim.traded = true));
      kills.push({ t, killer: w, victim: l });
      say(t, 'kill', `${w.x.p.nick} eliminou ${l.x.p.nick}`, { side: w.side, killer: w.x.p.nick, victim: l.x.p.nick, weapon: WEAPONS[w.x.weapon].name, hs, node, ka: w.x.agent, va: l.x.agent, from: w.xy.slice(), to: l.xy.slice() });
      if (l === carrier && !planted) { spikeLoose = { node: l.node, next: l.route[0], xy: l.xy }; carrier = null; say(t, 'drop', 'A spike caiu', { side: atk }); }
      /* sobrevivente fica com a arma melhor */
      if (WEAPONS[l.x.weapon].power > WEAPONS[w.x.weapon].power + 0.15) w.x.weapon = l.x.weapon;
      const la = aliveOf(R, l.side);
      if (la.length === 1 && aliveOf(R, w.side).length >= 2 && !clutcher) { clutcher = la[0]; say(t, 'clutch', `${la[0].x.p.nick} está sozinho: 1v${aliveOf(R, w.side).length}`, { side: l.side }); }
    }

    /* desistir do round para guardar a arma: só vale com arma cara, em desvantagem e sem dinheiro para repor */
    const saveRule = si => (orders && orders[si] && orders[si].save) || 'auto';
    const canSave = m.round !== 11 && m.round < 23;
    function trySave(si, foes, late) {
      if (!canSave || saveRule(si) === 'never' || m.sides[1 - si].score >= 12) return;
      const left = aliveOf(R, si).filter(u => !u.saving);
      const all = aliveOf(R, si).length;
      if (!left.length || foes - all < 2 && !(late && foes > all)) return;
      left.forEach(u => {
        if (WEAPONS[u.x.weapon].cost < 2000) return;
        const poor = u.x.credits + nextLoss(m.sides[si]) < FULL_BUY;
        if (rnd() < (saveRule(si) === 'always' ? 1 : poor ? 0.55 : 0.12)) {
          u.saving = true; goto(u, si === atk ? 'a' : 'd', 0);
          say(t, 'econ', `${u.x.p.nick} desiste do round para guardar a ${WEAPONS[u.x.weapon].name}`, { side: si });
        }
      });
    }

    const snapshot = () => frames.push({
      t, planted: planted && planted.site, spike: planted ? map.nodes[planted.site] : spikeLoose && spikeLoose.xy.map(Math.round),
      u: units.map(u => ({ side: u.side, hp: u.hp, node: u.node, leg: u.hp ? u.leg : null, xy: u.xy.map(r2), carry: u === carrier, plant: (u === carrier && plantProg > 0) }))
    });

    /* partida que ninguém assiste: os mesmos duelos, sem posição no mapa */
    if (quick) {
      const site = target, still = Math.sqrt(map.atk / (100 - map.atk)) * QUICK_ATK;
      units.forEach(u => { u.xy = [0, 0]; u.node = site; u.edge = u.side === atk ? still / (BIAS[map.id] || 1) : 1; });
      t = Math.max(12, hitTime - 8);
      committed = true;
      while (winner === null) {
        t += ri(2, 9);
        const A = aliveOf(R, atk), D = aliveOf(R, def), a = pick(A), d = pick(D);
        const hold = rnd() < 0.7 ? (planted ? a : d) : null; // quem segura o ângulo
        a.moved = hold === a ? -9 : t; d.moved = hold === d ? -9 : t;
        duel(a, d, site);
        const na = aliveOf(R, atk).length, nd = aliveOf(R, def).length;
        if (!nd) { winner = atk; how = 'elim'; break; }
        if (!na) { winner = def; how = planted ? 'defuse' : 'elim'; if (planted) { const u = pick(aliveOf(R, def)); u.x.defuses++; u.x.ult++; } break; }
        if (!planted && rnd() < (na > nd ? 0.36 : na === nd ? 0.2 : 0.08)) {
          const u = carrier && carrier.hp ? carrier : pick(aliveOf(R, atk));
          planted = { site, at: t }; u.x.plants++; u.x.ult++;
        }
        if (planted && t - planted.at >= 45) { winner = atk; how = 'boom'; }
        else if (!planted && t >= 100) { winner = def; how = 'time'; }
        if (planted && nd < na - 1) trySave(def, na, false);
        if (winner === null && planted && aliveOf(R, def).every(u => u.saving)) { winner = atk; how = 'boom'; }
      }
    }

    /* barreiras: na fase de compra os times já saem da base; a defesa chega aos sites, o ataque ao começo dos corredores */
    if (!quick) {
      for (let k = 0; k < 9; k++) units.forEach(u => { if (u.side === def || k < 4) step(u); });
      units.forEach(u => { u.xy = place(map, u); u.moved = -9; });
    }
    if (wantFrames) snapshot();

    while (winner === null) {
      t++;
      /* decisão de ataque */
      if (!committed && (t >= hitTime || aliveOf(R, atk).length < 3)) {
        committed = true;
        if (aO.tactic === 'default' || aO.tactic === 'lurk') {
          const known = defenders.filter(u => u.hp).map(u => u.anchor);
          const weakest = [...sites].sort((x, y) => known.filter(k => k === x).length - known.filter(k => k === y).length)[0];
          const sense = attackers.reduce((s, u) => s + u.x.p.attrs.sense, 0) / 5;
          if (rnd() < (sense - 55) / 70) target = weakest;
        }
        aliveOf(R, atk).forEach((u, i) => { if (u !== lurker) goto(u, target, i > 1 ? 1 : 0); });
        say(t, 'call', `${m.sides[atk].team.name} parte para o site ${target}`, { side: atk });
        const n = aliveOf(R, atk).reduce((s, u) => s + (u.util > 0), 0);
        if (n >= 2 && aO.tactic !== 'default') say(t, 'smoke', `Utilitários caem no ${target}`, { side: atk, node: target });
      }
      /* rotação da defesa */
      if (!planted && !rotated && dO.tactic !== 'stack') {
        const seen = defenders.some(u => u.hp && attackers.some(e => e.hp && (e.node === u.node || map.adj[u.node].includes(e.node))));
        const fakeBait = aO.tactic === 'fake' && !committed && t > 14;
        if (fakeBait && seen && rnd() < 0.2) {
          rotated = true;
          aliveOf(R, def).filter(u => u.anchor !== otherSite).slice(0, 2).forEach(u => goto(u, otherSite, 1));
          say(t, 'call', `A defesa começa a rodar para o ${otherSite}`, { side: def });
        } else if (committed && seen && rnd() < 0.3) {
          rotated = true;
          aliveOf(R, def).filter(u => u.anchor !== target).forEach((u, i) => { if (i < 2) goto(u, target, ri(1, 6)); });
        }
      }
      if (planted && t - planted.at === 6) trySave(def, aliveOf(R, atk).length, false);
      if (planted && t - planted.at === 30) trySave(def, aliveOf(R, atk).length, true);
      if (!planted && t === 80) trySave(atk, aliveOf(R, def).length, true);
      units.forEach(u => {
        if (!u.hp) return;
        step(u);
        const spot = u.node + (u.route[0] || '') + u.prog + u.tight;
        if (spot !== u.spot) { u.spot = spot; u.xy = place(map, u); }
      });
      /* spike solta */
      if (spikeLoose) {
        const L = spikeLoose, near = u => Math.hypot(u.xy[0] - L.xy[0], u.xy[1] - L.xy[1]) < 60 && sees(map.id, u.xy, L.xy);
        const f = aliveOf(R, atk).find(near);
        if (f) { carrier = f; spikeLoose = null; say(t, 'drop', `${f.x.p.nick} recuperou a spike`, { side: atk }); if (committed) goto(f, target); }
        else {
          const u = aliveOf(R, atk).sort((p, q) => Math.hypot(p.xy[0] - L.xy[0], p.xy[1] - L.xy[1]) - Math.hypot(q.xy[0] - L.xy[0], q.xy[1] - L.xy[1]))[0];
          if (u && !u.route.length) goto(u, u.node === L.node && L.next ? L.next : L.node);
          else if (u && u.goal !== L.node && u.goal !== L.next) goto(u, L.node);
        }
      }
      /* duelos */
      const A = aliveOf(R, atk), D = aliveOf(R, def);
      const contacts = [];
      units.forEach(u => (u.engaged = false));
      A.forEach(a => D.forEach(d => {
        const c = a.sight[d.n] || (a.sight[d.n] = {});
        if (c.a !== a.xy || c.d !== d.xy) { c.a = a.xy; c.d = d.xy; c.ok = sees(map.id, a.xy, d.xy); }
        const far = Math.hypot(a.xy[0] - d.xy[0], a.xy[1] - d.xy[1]);
        if (!c.ok) { // no mesmo lugar, cada um numa quina: um dos dois sai para procurar
          if (a.node === d.node && !a.route.length && !d.route.length) (rnd() < 0.5 ? a : d).tight = true;
          return;
        }
        contacts.push([a, d, (far < 170 ? 0.5 : far < 380 ? 0.3 : 0.16) * (a.saving || d.saving ? 0.5 : 1)]);
        if (far < 330) { a.engaged = !a.saving; d.engaged = !d.saving; } // quem vê o inimigo de perto para e luta
      }));
      const busy = new Set();
      contacts.sort(() => rnd() - 0.5).forEach(([a, d, p]) => {
        if (!a.hp || !d.hp || busy.has(a) || busy.has(d) || rnd() > p) return;
        busy.add(a); busy.add(d); duel(a, d, d.node);
      });

      /* plant */
      if (!planted && carrier && carrier.hp && sites.includes(carrier.node)) {
        const site = carrier.node;
        const contested = aliveOf(R, def).some(u => u.node === site);
        if (!contested) {
          plantProg++;
          if (plantProg >= 4) {
            planted = { site, at: t };
            carrier.x.plants++; carrier.x.ult++; say(t, 'plant', `${carrier.x.p.nick} plantou no site ${site}`, { side: atk, node: site });
            attackers.filter(u => u.hp).forEach((u, i) => { const n = map.adj[site].filter(x => x !== 'd'); goto(u, i % 2 ? site : pick(n.length ? n : [site]), 0); });
            const delay = dO.tactic === 'retake' ? 5 : ri(0, 4);
            aliveOf(R, def).forEach(u => goto(u, site, delay));
            carrier = null;
          }
        } else plantProg = 0;
      } else if (!planted) {
        plantProg = 0;
        if (carrier && carrier.hp && !carrier.route.length && committed && carrier.wait <= 0) goto(carrier, target);
      }

      /* ataque parado sem objetivo volta a avançar */
      if (committed && !planted) aliveOf(R, atk).forEach(u => { if (!u.route.length && u.node !== target && u !== lurker && u.wait <= 0 && !spikeLoose) goto(u, target); });
      if (lurker && lurker.hp && !planted && !lurker.route.length && t > hitTime + 8) goto(lurker, target);
      if (!planted && t > 30) aliveOf(R, def).forEach(u => { if (!u.route.length && committed && rotated && u.node !== target && rnd() < 0.05) goto(u, target); });

      /* defuse */
      if (planted) {
        const there = aliveOf(R, def).filter(u => u.node === planted.site);
        const clear = !aliveOf(R, atk).some(u => u.node === planted.site);
        aliveOf(R, def).forEach(u => { if (!u.route.length && u.node !== planted.site && u.wait <= 0) goto(u, planted.site); });
        aliveOf(R, atk).forEach(u => { if (!u.route.length && u.node !== planted.site && rnd() < (defuseProg ? 0.5 : 0.04)) goto(u, planted.site); });
        const timeLeft = 45 - (t - planted.at);
        const desperate = timeLeft <= 8;
        if (there.length && (clear || (desperate && rnd() < 0.3))) {
          defuseProg++;
          if (defuseProg === 1) say(t, 'call', `${there[0].x.p.nick} começa o defuse`, { side: def });
          if (defuseProg >= 7) { there[0].x.defuses++; there[0].x.ult++; winner = def; how = 'defuse'; say(t, 'defuse', `${there[0].x.p.nick} desarmou a spike`, { side: def }); }
        } else defuseProg = 0;
      }

      /* fim do round */
      if (winner === null) {
        const na = aliveOf(R, atk).length, nd = aliveOf(R, def).length;
        if (!nd) { winner = atk; how = 'elim'; }
        else if (planted) { if (t - planted.at >= 45) { winner = atk; how = 'boom'; say(t, 'boom', 'A spike explodiu', { side: atk }); } }
        else if (!na) { winner = def; how = 'elim'; }
        else if (t >= 100) { winner = def; how = 'time'; say(t, 'call', 'O tempo acabou', { side: def }); }
      }
      if (wantFrames) snapshot();
    }

    /* pós-round */
    const loser = 1 - winner;
    const W = m.sides[winner], L = m.sides[loser];
    if (clutcher && clutcher.side === winner && clutcher.hp) { clutcher.x.clutches++; say(t, 'clutch', `CLUTCH de ${clutcher.x.p.nick}!`, { side: winner }); }
    units.forEach(u => {
      if (u.hp || u.kills || u.traded || rnd() < 0.12) u.x.kastR++;
      if (u.kills >= 5) say(t, 'ace', `ACE de ${u.x.p.nick}!`, { side: u.side });
    });
    W.score++; W.halfScore[m.round < 12 ? 0 : 1]++;
    L.lossStreak++; W.lossStreak = 0;
    units.forEach(u => {
      const x = u.x;
      if (u.side === winner) x.credits += 3000;
      else x.credits += (u.side === atk && u.hp && !planted) || (u.side === def && u.hp && how === 'boom') ? 1000 : lossPay(L.lossStreak);
      if (u.side === atk && planted) x.credits += 300;
      x.credits = Math.min(9000, x.credits);
      x.kit = Math.max(0, Math.min(x.kit, u.util)); // carga comprada que sobrou
      if (!u.hp) { x.weapon = 'classic'; x.armor = 0; } else x.armor = Math.min(x.armor, 1) || 0;
    });
    m.sides[atk].history.push({ atk: aO.tactic, site: target });
    m.sides[def].history.push({ def: dO.tactic, site: dO.site });
    m.sides.forEach(s => (s.boost *= 0.6));

    const result = {
      round: m.round + 1, winner, how, atk, events, frames, modes, loadout,
      tactics: { atk: aO.tactic, def: dO.tactic, site: target }, seconds: t,
      value: buys.map(b => b.value), saved: [0, 1].map(si => units.filter(u => u.side === si && u.hp && u.saving).length)
    };
    m.log.push({ winner, how, atk, modes, value: result.value, score: [m.sides[0].score, m.sides[1].score] });
    m.round++;
    result.score = [m.sides[0].score, m.sides[1].score];

    const [s0, s1] = result.score;
    if ((Math.max(s0, s1) >= 13 && Math.abs(s0 - s1) >= 2) || m.round >= 36) {
      m.over = true; m.winner = s0 > s1 ? 0 : s1 > s0 ? 1 : (rnd() < 0.5 ? 0 : 1);
      if (s0 === s1) m.sides[m.winner].score++;
    } else if (m.round === 12) { m.attacker = 1 - m.attacker; resetEconomy(m, 800); }
    else if (m.round >= 24) { m.attacker = 1 - m.attacker; resetEconomy(m, 5000); }
    return result;
  }

  function timeout(m, side) {
    const s = m.sides[side];
    if (s.timeouts <= 0 || m.over) return false;
    s.timeouts--;
    s.boost = 1.5 + (s.team.coach || 60) / 30;
    return true;
  }

  function finishMatch(m, quick) { while (!m.over) playRound(m, null, false, quick); return m; }

  function playerStats(m, side) {
    const rounds = Math.max(1, m.round);
    return m.sides[side].ps.map(x => {
      const acs = (x.k * 205 + x.a * 55 + x.fk * 50 + x.dmg * 0.25) / rounds;
      const rating = 0.35 + (x.k / rounds) * 0.55 - (x.d / rounds) * 0.3 + (x.a / rounds) * 0.2 + (x.fk - x.fd) / rounds * 0.35 + (x.kastR / rounds) * 0.55 + x.clutches * 0.012;
      return { id: x.p.id, nick: x.p.nick, agent: x.agent, k: x.k, d: x.d, a: x.a, fk: x.fk, fd: x.fd, clutches: x.clutches, plants: x.plants, defuses: x.defuses, acs: Math.round(acs), rating: clamp(rating, 0.1, 2.5) };
    }).sort((a, b) => b.acs - a.acs);
  }

  /* rounds vencidos por tipo de compra */
  function econStats(m, side) {
    const out = {};
    m.log.forEach(l => { const k = l.modes[side]; out[k] = out[k] || { n: 0, w: 0 }; out[k].n++; if (l.winner === side) out[k].w++; });
    return out;
  }

  /* ---------- série ---------- */
  /* rotação competitiva atual; o padrão do jogo é vetar entre todos os mapas */
  const ROTATION = ['abyss', 'bind', 'corrode', 'haven', 'lotus', 'summit', 'sunset'];
  const poolIds = mode => (mode === 'rotacao' ? ROTATION.slice() : MAPS.map(m => m.id));
  function vetoSeq(bo, size) {
    const seq = bo === 1 ? ['b0', 'b1', 'b0', 'b1', 'b0', 'b1'] : bo === 3 ? ['b0', 'b1', 'p0', 'p1', 'b0', 'b1'] : ['b0', 'b1', 'p0', 'p1', 'p0', 'p1'];
    // com mais de 7 mapas, bans alternados antes do veto normal
    return Array.from({ length: Math.max(0, size - 7) }, (_, i) => 'b' + (i % 2)).concat(seq);
  }
  function autoVeto(bo, prof, mode) {
    // prof: [ {mapId:valor}, {mapId:valor} ]
    let pool = poolIds(mode);
    const picks = [], steps = [];
    const seq = vetoSeq(bo, pool.length);
    seq.forEach(a => {
      const who = +a[1], type = a[0];
      const map = autoChoice(pool, type, prof[who], prof[1 - who]);
      pool = pool.filter(x => x !== map);
      if (type === 'p') picks.push(map);
      steps.push({ who, type, map });
    });
    picks.push(pool[0]); steps.push({ who: -1, type: 'd', map: pool[0] });
    return { maps: picks, steps, seq };
  }
  function autoChoice(pool, type, mine, theirs) {
    const v = id => ((mine && mine[id]) || 60) - ((theirs && theirs[id]) || 60) + rnd() * 8;
    return pool.map(id => [id, v(id)]).sort((a, b) => (type === 'p' ? b[1] - a[1] : a[1] - b[1]))[0][0];
  }

  G.Engine = { secondRoles, lineup, along, isFloor, sees, usage, rnd, setSeed, ri, pick, wpick, clamp, mapById, path, ATK_TACTICS, DEF_TACTICS, agentRole, autoComp, compInfo, createMatch, playRound, finishMatch, timeout, playerStats, autoVeto, autoChoice, vetoSeq, poolIds, suggestBuy, previewBuy, nextLoss, gearValue, econStats };
})(typeof window !== 'undefined' ? window : globalThis);
