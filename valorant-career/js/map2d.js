/* Desenho do mapa 2D e da animação de um round. */
(function (G) {
  'use strict';
  const S = 800, K = S / 1000;
  const pos = (m, n) => [m.nodes[n][0] * K, m.nodes[n][1] * K];
  const lerp = (a, b, t) => a + (b - a) * t;

  /* piso em blocos: um desenho próprio, sem linhas de rota */
  function floor(ctx, m) {
    const rects = [];
    const box = (x0, y0, x1, y1, r) => rects.push([Math.min(x0, x1) - r, Math.min(y0, y1) - r, Math.abs(x1 - x0) + 2 * r, Math.abs(y1 - y0) + 2 * r]);
    Object.keys(m.nodes).forEach(n => {
      const [x, y] = pos(m, n);
      box(x, y, x, y, m.sites.includes(n) ? 52 : n === 'a' || n === 'd' || n === 'a2' ? 40 : 27);
    });
    m.edges.split(' ').filter(e => !/[~^]/.test(e)).forEach(e => {
      const [a, b] = e.split('-'), [ax, ay] = pos(m, a), [bx, by] = pos(m, b);
      box(ax, ay, bx, ay, 19); box(bx, ay, bx, by, 19); // corredor em L
    });
    ctx.fillStyle = '#48606f'; rects.forEach(([x, y, w, h]) => ctx.fillRect(x - 3, y - 3, w + 6, h + 6));
    ctx.fillStyle = '#243544'; rects.forEach(([x, y, w, h]) => ctx.fillRect(x, y, w, h));
  }
  function base(ctx, m, planted) {
    ctx.clearRect(0, 0, S, S);
    const img = G.Imagens && G.Imagens.map(m.id);
    if (img) ctx.drawImage(img, 0, 0, S, S); else floor(ctx, m);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    m.sites.forEach(s => {
      const [x, y] = pos(m, s), hot = planted === s;
      if (hot || !img) {
        ctx.fillStyle = hot ? 'rgba(255,70,85,.28)' : 'rgba(236,232,225,.07)';
        ctx.fillRect(x - 40, y - 40, 80, 80);
        ctx.strokeStyle = hot ? '#ff4655' : 'rgba(236,232,225,.35)'; ctx.lineWidth = 2;
        ctx.strokeRect(x - 40, y - 40, 80, 80);
      }
      ctx.fillStyle = 'rgba(236,232,225,.55)'; ctx.font = '56px Bebas, Impact, sans-serif'; ctx.fillText(s, x, y + 4);
    });
    // teleportes e tirolesas: um marcador em cada ponta
    const links = m.edges.split(' ').filter(e => /[~^]/.test(e));
    links.forEach((e, k) => e.split(/[~^]/).forEach((n, end) => {
      const [x, y] = pos(m, n);
      ctx.fillStyle = e.includes('~') ? '#8a5cff' : '#f2c94c';
      ctx.beginPath(); ctx.arc(x, y + (n === 'a2' ? 30 : -30), 11, 0, 7); ctx.fill();
      ctx.fillStyle = '#0f1923'; ctx.font = '700 13px BarlowC, sans-serif';
      ctx.fillText(e.includes('~') ? (end ? '⇩' : '⇧') + (links.length > 1 ? k + 1 : '') : '↕', x, y + (n === 'a2' ? 31 : -29));
    }));
    ctx.font = '22px Bebas, Impact, sans-serif'; ctx.fillStyle = 'rgba(236,232,225,.6)';
    Object.keys(m.nodes).filter(n => n === 'a' || n === 'a2').forEach(n => ctx.fillText('ATAQUE', pos(m, n)[0], pos(m, n)[1] + (n === 'a' ? 34 : -20)));
    ctx.fillText('DEFESA', pos(m, 'd')[0], pos(m, 'd')[1] - 34);
    ctx.textAlign = 'left'; ctx.font = '54px Bebas, Impact, sans-serif'; ctx.fillStyle = 'rgba(236,232,225,.18)';
    ctx.fillText(m.name.toUpperCase(), 18, 36);
    ctx.textAlign = 'center';
  }

  const OFFSET = [[0, 0], [23, -15], [-23, 15], [22, 18], [-22, -18]];
  /* ponto na fração p da rota; com a imagem do mapa, a rota acompanha as paredes */
  function along(m, a, b, p) {
    const pts = (G.Imagens && G.Imagens.route(m.id, a, b)) || [m.nodes[a], m.nodes[b]];
    const len = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
    let d = p * len.reduce((x, y) => x + y, 0), i = 0;
    while (i < len.length - 1 && d > len[i]) d -= len[i++];
    const t = len[i] ? d / len[i] : 0;
    return [lerp(pts[i][0], pts[i + 1][0], t) * K, lerp(pts[i][1], pts[i + 1][1], t) * K];
  }
  function unitXY(m, u, i, frac) {
    let [x, y] = pos(m, u.node);
    if (u.next && u.hp) [x, y] = along(m, u.node, u.next, Math.min(1, u.prog + 0.34 * frac));
    const o = OFFSET[i % 5];
    return [x + o[0] + (u.side ? 5 : -5), y + o[1]];
  }

  /* round: resultado do motor; info[side][i] = {agent, nick, color} */
  function draw(canvas, m, round, info, tick, frac) {
    if (canvas.width !== S) canvas.width = canvas.height = S;
    const ctx = canvas.getContext('2d');
    const f = round && round.frames[Math.min(round.frames.length - 1, tick)];
    base(ctx, m, f && f.planted);
    if (!f) return;
    const now = f.t;
    round.events.forEach(e => {
      if (e.type === 'smoke' && now >= e.t && now - e.t < 14) {
        const [x, y] = pos(m, e.node);
        [[-42, 22], [40, -28], [8, 48]].forEach(([dx, dy]) => {
          ctx.fillStyle = 'rgba(150,170,190,.34)'; ctx.beginPath(); ctx.arc(x + dx, y + dy, 30, 0, 7); ctx.fill();
        });
      }
    });
    const where = {};
    f.u.forEach((u, idx) => {
      const i = idx % 5, inf = info[u.side][i];
      const [x, y] = unitXY(m, u, i, frac);
      where[inf.nick] = [x, y];
      if (!u.hp) {
        ctx.strokeStyle = inf.color; ctx.globalAlpha = 0.45; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x - 7, y - 7); ctx.lineTo(x + 7, y + 7); ctx.moveTo(x + 7, y - 7); ctx.lineTo(x - 7, y + 7); ctx.stroke();
        ctx.globalAlpha = 1; return;
      }
      const face = G.Imagens && G.Imagens.agent(inf.agent);
      ctx.fillStyle = inf.color; ctx.beginPath(); ctx.arc(x, y, face ? 17 : 13, 0, 7); ctx.fill();
      if (face) {
        ctx.save(); ctx.beginPath(); ctx.arc(x, y, 14, 0, 7); ctx.clip();
        ctx.fillStyle = '#0f1923'; ctx.fillRect(x - 14, y - 14, 28, 28);
        ctx.drawImage(face, x - 14, y - 14, 28, 28); ctx.restore();
      } else { ctx.fillStyle = '#0f1923'; ctx.font = '700 13px BarlowC, sans-serif'; ctx.fillText(inf.agent.slice(0, 2).toUpperCase(), x, y + 1); }
      ctx.fillStyle = '#ece8e1'; ctx.font = '600 13px BarlowC, sans-serif';
      ctx.fillText(inf.nick, x, i % 2 ? y - 21 : y + 23);
      if (u.carry) { ctx.fillStyle = '#f2c94c'; diamond(ctx, x + 14, y - 13, 6); }
    });
    round.events.forEach(e => {
      if (e.type !== 'kill' || now < e.t || now - e.t > 1) return;
      const a = where[e.killer], b = where[e.victim];
      if (!a || !b) return;
      ctx.strokeStyle = e.hs ? '#f2c94c' : '#ece8e1'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
    });
    if (f.spike) {
      const [x, y] = pos(m, f.spike);
      ctx.fillStyle = f.planted && Math.floor((now + frac) * 2) % 2 ? '#fff' : '#ff4655';
      diamond(ctx, x, y, 12);
    }
  }
  function diamond(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.fill(); }

  G.Map2D = { draw };
})(window);
