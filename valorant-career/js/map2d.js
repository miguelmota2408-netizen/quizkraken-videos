/* Desenho do mapa 2D e da animação de um round. */
(function (G) {
  'use strict';
  const S = 800, K = S / 1000;
  const pos = (m, n) => [m.nodes[n][0] * K, m.nodes[n][1] * K];
  const lerp = (a, b, t) => a + (b - a) * t;

  function base(ctx, m, planted) {
    ctx.clearRect(0, 0, S, S);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const edges = m.edges.split(' ').filter(e => !e.includes('~')).map(e => e.split('-'));
    const corridors = (w, color) => {
      ctx.strokeStyle = color; ctx.lineWidth = w;
      edges.forEach(([a, b]) => { ctx.beginPath(); ctx.moveTo(...pos(m, a)); ctx.lineTo(...pos(m, b)); ctx.stroke(); });
    };
    const rooms = (r, color) => {
      ctx.fillStyle = color;
      Object.keys(m.nodes).forEach(n => {
        const [x, y] = pos(m, n), site = m.sites.includes(n);
        const s = site ? r * 1.75 : r, c = s * 0.35;
        ctx.beginPath();
        [[x - s + c, y - s], [x + s, y - s], [x + s, y + s - c], [x + s - c, y + s], [x - s, y + s], [x - s, y - s + c]].forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
        ctx.fill();
      });
    };
    corridors(54, '#48606f'); rooms(36, '#48606f');
    corridors(48, '#243544'); rooms(33, '#243544');
    ctx.setLineDash([8, 10]); ctx.strokeStyle = '#8a5cff'; ctx.lineWidth = 3;
    m.tp.forEach(([a, b]) => { ctx.beginPath(); ctx.moveTo(...pos(m, a)); ctx.lineTo(...pos(m, b)); ctx.stroke(); });
    ctx.setLineDash([]);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    m.sites.forEach(s => {
      const [x, y] = pos(m, s), hot = planted === s;
      ctx.fillStyle = hot ? 'rgba(255,70,85,.28)' : 'rgba(236,232,225,.07)';
      ctx.fillRect(x - 46, y - 46, 92, 92);
      ctx.strokeStyle = hot ? '#ff4655' : 'rgba(236,232,225,.35)'; ctx.lineWidth = 2;
      ctx.strokeRect(x - 46, y - 46, 92, 92);
      ctx.fillStyle = 'rgba(236,232,225,.45)'; ctx.font = '62px Bebas, Impact, sans-serif'; ctx.fillText(s, x, y + 4);
    });
    ctx.font = '22px Bebas, Impact, sans-serif'; ctx.fillStyle = 'rgba(236,232,225,.5)';
    ctx.fillText('ATAQUE', pos(m, 'a')[0], pos(m, 'a')[1] + 48);
    ctx.fillText('DEFESA', pos(m, 'd')[0], pos(m, 'd')[1] - 46);
    ctx.textAlign = 'left'; ctx.font = '54px Bebas, Impact, sans-serif'; ctx.fillStyle = 'rgba(236,232,225,.18)';
    ctx.fillText(m.name.toUpperCase(), 18, 36);
    ctx.textAlign = 'center';
  }

  const OFFSET = [[0, 0], [23, -15], [-23, 15], [22, 18], [-22, -18]];
  function unitXY(m, u, i, frac) {
    let [x, y] = pos(m, u.node);
    if (u.next && u.hp) {
      const [nx, ny] = pos(m, u.next);
      const p = Math.min(1, u.prog + 0.34 * frac);
      x = lerp(x, nx, p); y = lerp(y, ny, p);
    }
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
      ctx.fillStyle = inf.color; ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fill();
      ctx.fillStyle = '#0f1923'; ctx.font = '700 13px BarlowC, sans-serif'; ctx.fillText(inf.agent.slice(0, 2).toUpperCase(), x, y + 1);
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
