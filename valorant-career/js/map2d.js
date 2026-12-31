/* Desenho do mapa 2D e da animação de um round. */
(function (G) {
  'use strict';
  const S = 800, K = S / 1000;
  const pos = (m, n) => [m.nodes[n][0] * K, m.nodes[n][1] * K];
  const lerp = (a, b, t) => a + (b - a) * t;

  /* sem a imagem do mapa: o mesmo piso que o motor usa, em células */
  const plain = {};
  function floor(ctx, m) {
    if (!plain[m.id]) {
      const c = plain[m.id] = document.createElement('canvas'); c.width = c.height = S;
      const x = c.getContext('2d'), k = S / 200;
      for (const [color, g] of [['#48606f', 2], ['#243544', 0]]) {
        x.fillStyle = color;
        for (let j = 0; j < 200; j++) for (let i = 0; i < 200; i++) if (G.Engine.isFloor(m.id, i * 5 + 2, j * 5 + 2)) x.fillRect(i * k - g, j * k - g, k + 2 * g, k + 2 * g);
      }
    }
    ctx.drawImage(plain[m.id], 0, 0);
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

  /* posição entre um segundo e o próximo: anda pela rota do motor, que nunca atravessa parede */
  function unitXY(m, u, v, frac) {
    if (!v || !v.hp) return u.xy.map(c => c * K);
    if (!v.leg) return u.xy.map((c, k) => lerp(c, v.xy[k], frac) * K);
    const [from, to, p0, p1] = v.leg, at = p => G.Engine.along(m, from, to, p);
    const now = at(lerp(p0, p1, frac)), a = at(p0), b = at(p1);
    return [0, 1].map(c => (now[c] + lerp(u.xy[c] - a[c], v.xy[c] - b[c], frac)) * K);
  }

  /* round: resultado do motor; info[side][i] = {agent, nick, color} */
  function draw(canvas, m, round, info, tick, frac) {
    if (canvas.width !== S) canvas.width = canvas.height = S;
    const ctx = canvas.getContext('2d');
    const f = round && round.frames[Math.min(round.frames.length - 1, tick)];
    const next = f && round.frames[tick + 1];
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
    f.u.forEach((u, idx) => {
      const i = idx % 5, inf = info[u.side][i];
      const [x, y] = unitXY(m, u, next && next.u[idx], frac);
      const shooting = round.events.some(e => e.type === 'kill' && e.t === now && e.killer === inf.nick);
      if (!u.hp) {
        ctx.strokeStyle = inf.color; ctx.globalAlpha = 0.45; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x - 7, y - 7); ctx.lineTo(x + 7, y + 7); ctx.moveTo(x + 7, y - 7); ctx.lineTo(x - 7, y + 7); ctx.stroke();
        ctx.globalAlpha = 1; return;
      }
      const face = G.Imagens && G.Imagens.agent(inf.agent);
      if (shooting) { ctx.fillStyle = 'rgba(236,232,225,.35)'; ctx.beginPath(); ctx.arc(x, y, 23, 0, 7); ctx.fill(); }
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
      if (e.type !== 'kill' || now !== e.t) return;
      const a = e.from.map(c => c * K), b = e.to.map(c => c * K);
      ctx.strokeStyle = e.hs ? '#f2c94c' : '#ece8e1'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
    });
    if (f.spike) {
      const [x, y] = f.spike.map(c => c * K);
      ctx.fillStyle = f.planted && Math.floor((now + frac) * 2) % 2 ? '#fff' : '#ff4655';
      diamond(ctx, x, y, 12);
    }
  }
  function diamond(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.fill(); }

  G.Map2D = { draw, unitXY };
})(window);
