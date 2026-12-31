/* Minimapas e ícones de agentes. Usa os da pasta img/, se ela existir; o jogador pode trocar por outros,
 * que ficam só no navegador dele. Sem imagem nenhuma, o jogo desenha o mapa em blocos. */
(function (G) {
  'use strict';
  const { MAPS, AGENTS } = G.DATA;
  const KEY = 'protocolo-coach-imagens';
  const NAMES = Object.values(AGENTS).flat();
  const CALIBRATED = MAPS.filter(m => m.real);
  const N = 150, CELL = 4, SIZE = 600, K = SIZE / 1000; // grade caminhável 150x150 sobre 600x600
  const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  let store = { maps: {}, agents: {} };
  try { store = Object.assign(store, JSON.parse(localStorage.getItem(KEY))); } catch (e) { /* sem armazenamento */ }
  const imgs = { maps: {}, agents: {} };

  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const canvas = s => { const c = document.createElement('canvas'); c.width = c.height = s; return c; };

  /* quais células da imagem são chão: transparência ou, sem ela, diferença para a cor do canto */
  function analyse(c) {
    const d = c.getContext('2d').getImageData(0, 0, SIZE, SIZE).data;
    const clear = d[3] < 60, bg = [d[0], d[1], d[2]];
    const floor = k => d[k + 3] > 180 && !(d[k + 1] - d[k] > 60) && (clear || Math.abs(d[k] - bg[0]) + Math.abs(d[k + 1] - bg[1]) + Math.abs(d[k + 2] - bg[2]) > 45);
    const grid = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      let n = 0;
      for (let a = 0; a < CELL; a++) for (let b = 0; b < CELL; b++) if (floor(((j * CELL + b) * SIZE + i * CELL + a) * 4)) n++;
      grid[j * N + i] = n >= CELL * CELL / 2 ? 1 : 0;
    }
    const site = (x, y) => { // destaque amarelado dos sites perto do ponto
      for (let dy = -24; dy <= 24; dy += 4) for (let dx = -24; dx <= 24; dx += 4) {
        const k = ((y + dy) * SIZE + x + dx) * 4;
        if (d[k + 3] > 180 && d[k] - d[k + 2] > 18 && d[k + 1] - d[k + 2] > 16) return true;
      }
      return false;
    };
    return { grid, site };
  }
  const walk = (g, i, j) => i >= 0 && j >= 0 && i < N && j < N && g[j * N + i] === 1;

  /* testa os quatro giros e devolve o que encaixa nos pontos do mapa, ou null */
  function fit(img, m) {
    let best = null;
    for (const rot of [0, 1, 2, 3]) {
      const c = canvas(SIZE), x = c.getContext('2d');
      const k = SIZE / Math.max(img.width, img.height), w = img.width * k, h = img.height * k;
      x.translate(SIZE / 2, SIZE / 2); x.rotate(rot * Math.PI / 2); x.drawImage(img, -w / 2, -h / 2, w, h);
      const { grid, site } = analyse(c);
      const pts = Object.values(m.nodes);
      const hit = pts.filter(([px, py]) => {
        const i = Math.floor(px * K / CELL), j = Math.floor(py * K / CELL);
        for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (walk(grid, i + a, j + b)) return true;
        return false;
      }).length / pts.length;
      const sites = m.sites.filter(s => site(Math.round(m.nodes[s][0] * K), Math.round(m.nodes[s][1] * K))).length / m.sites.length;
      const floor = grid.reduce((a, b) => a + b, 0) / grid.length; // imagem toda preenchida não é minimapa
      const score = hit + sites;
      if (hit >= 0.9 && floor < 0.6 && (!best || score > best.score)) best = { score, canvas: c, grid };
    }
    return best;
  }

  /* rotas que desviam das paredes (A*), em coordenadas 0..1000 */
  function buildRoutes(m, grid) {
    const snap = ([px, py]) => {
      let best = null, bd = 1e9;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (walk(grid, i, j)) {
        const d = Math.hypot(i * CELL + 2 - px * K, j * CELL + 2 - py * K);
        if (d < bd) { bd = d; best = [i, j]; }
      }
      return best;
    };
    const room = (i, j) => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (!walk(grid, i + a, j + b)) return Math.max(Math.abs(a), Math.abs(b)); return 3; };
    const astar = (s, t) => {
      const id = p => p[1] * N + p[0], open = [[0, s]], cost = { [id(s)]: 0 }, prev = {};
      while (open.length) {
        let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
        const [, p] = open.splice(bi, 1)[0];
        if (p[0] === t[0] && p[1] === t[1]) { const res = [p]; let k = id(p); while (prev[k]) { res.unshift(prev[k]); k = id(prev[k]); } return res; }
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
          const q = [p[0] + a, p[1] + b];
          if ((!a && !b) || !walk(grid, q[0], q[1]) || (a && b && (!walk(grid, p[0] + a, p[1]) || !walk(grid, p[0], p[1] + b)))) continue;
          const c = cost[id(p)] + Math.hypot(a, b) * (1 + [3, 2, 0.7, 0][room(q[0], q[1])]);
          if (!(id(q) in cost) || c < cost[id(q)]) { cost[id(q)] = c; prev[id(q)] = p; open.push([c + Math.hypot(t[0] - q[0], t[1] - q[1]), q]); }
        }
      }
      return null;
    };
    const open = (p, q) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) * 3); for (let k = 0; k <= n; k++) { const i = Math.round(p[0] + (q[0] - p[0]) * k / n), j = Math.round(p[1] + (q[1] - p[1]) * k / n); if (!walk(grid, i, j) || room(i, j) < 2) return false; } return true; };
    const smooth = pts => { const r = [pts[0]]; let i = 0; while (i < pts.length - 1) { let j = Math.min(pts.length - 1, i + 14); while (j > i + 1 && !open(pts[i], pts[j])) j--; r.push(pts[j]); i = j; } return r; };

    const out = {};
    m.edges.split(' ').filter(e => !/[~^]/.test(e)).forEach(e => {
      const [a, b] = e.split('-'), s = snap(m.nodes[a]), t = snap(m.nodes[b]), p = s && t && astar(s, t);
      if (p) out[e] = [m.nodes[a], ...smooth(p).slice(1, -1).map(q => q.map(v => (v * CELL + 2) / K)), m.nodes[b]];
    });
    return out;
  }

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); return true; } catch (e) { return false; }
  }
  /* imagens da pasta img/: a tela não pode ser lida de volta em file://, por isso rotas e piso vêm prontos em rotas.js */
  const own = { maps: {}, agents: {} };
  const bundled = () => Promise.all([
    ...CALIBRATED.map(m => loadImg(`img/maps/${m.id}.png`).then(i => { own.maps[m.id] = i; }, () => {})),
    ...NAMES.map(n => loadImg(`img/agents/${norm(n)}.png`).then(i => { own.agents[n] = i; }, () => {}))
  ]);
  async function restore() {
    for (const [name, src] of Object.entries(store.agents)) imgs.agents[name] = await loadImg(src);
    for (const [id, src] of Object.entries(store.maps)) imgs.maps[id] = await loadImg(src);
  }

  /* recebe os arquivos escolhidos; o nome do arquivo diz o que cada um é */
  async function add(files) {
    const done = [], failed = [];
    for (const file of files) {
      const base = norm(file.name.replace(/\.[^.]+$/, ''));
      const map = MAPS.find(m => base.includes(m.id));
      const agent = NAMES.find(n => base.includes(norm(n)));
      if (!map && !agent) { failed.push(`${file.name}: o nome não diz qual mapa ou agente é`); continue; }
      let img;
      const url = URL.createObjectURL(file);
      try { img = await loadImg(url); } catch (e) { failed.push(`${file.name}: não é uma imagem`); continue; } finally { URL.revokeObjectURL(url); }
      if (map) {
        const res = fit(img, map);
        if (!res) { failed.push(`${file.name}: não encaixa em ${map.name} (use o minimapa limpo, visto de cima)`); continue; }
        store.maps[map.id] = res.canvas.toDataURL('image/png');
        imgs.maps[map.id] = await loadImg(store.maps[map.id]);
        done.push(map.name);
      } else {
        const c = canvas(96), k = 96 / Math.max(img.width, img.height);
        c.getContext('2d').drawImage(img, (96 - img.width * k) / 2, (96 - img.height * k) / 2, img.width * k, img.height * k);
        store.agents[agent] = c.toDataURL('image/png');
        imgs.agents[agent] = await loadImg(store.agents[agent]);
        done.push(agent);
      }
    }
    return { done, failed, saved: persist() };
  }
  function clear() { store = { maps: {}, agents: {} }; imgs.maps = {}; imgs.agents = {}; persist(); }

  const mapImg = id => imgs.maps[id] || own.maps[id] || null;
  /* rotas prontas de rotas.js, as mesmas que o motor usa */
  function route(id, a, b) {
    const R = G.ROTAS && G.ROTAS[id];
    return R ? R[`${a}-${b}`] || (R[`${b}-${a}`] && R[`${b}-${a}`].slice().reverse()) || null : null;
  }
  const src = name => store.agents[name] || (own.agents[name] ? own.agents[name].src : '');
  const icon = (name, cls) => (src(name) ? `<img class="${cls || 'ag'}" alt="" src="${src(name)}">` : '');
  const thumb = id => { const i = mapImg(id); return i ? `<img class="thumb" alt="" src="${i.src}">` : ''; };
  /* usado por tools/gerar_rotas.js, com a imagem em data: */
  async function buildFor(id, dataUrl) {
    const c = canvas(SIZE); c.getContext('2d').drawImage(await loadImg(dataUrl), 0, 0, SIZE, SIZE);
    return { routes: buildRoutes(MAPS.find(m => m.id === id), analyse(c).grid), floor: floorBits(c) };
  }
  /* piso em 200x200 (células de 3 px), um dígito hexadecimal a cada 4 células: é o que o motor usa como parede */
  function floorBits(c) {
    const d = c.getContext('2d').getImageData(0, 0, SIZE, SIZE).data, M = 200, k = SIZE / M;
    let out = '', acc = 0;
    for (let q = 0; q < M * M; q++) {
      let n = 0; const x = (q % M) * k, y = Math.floor(q / M) * k;
      for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) if (d[((y + b) * SIZE + x + a) * 4 + 3] > 180) n++;
      acc = acc * 2 + (n >= 8 ? 1 : 0);
      if (q % 4 === 3) { out += acc.toString(16); acc = 0; }
    }
    return out;
  }

  /* ---------- janela ---------- */
  function panel(report) {
    let box = document.getElementById('images');
    if (!box) { box = document.createElement('div'); box.id = 'images'; box.className = 'modal'; document.body.appendChild(box); }
    const chips = (list, has) => `<div class="chips">${list.map(n => `<span class="${has(n) ? 'ok' : ''}">${n.name || n}</span>`).join('')}</div>`;
    box.innerHTML = `<div class="panel"><h3>Imagens do jogo</h3>
      <p>O jogo já usa os minimapas e ícones da pasta <b>img</b>. Se quiser trocar algum, escolha os arquivos aqui. O nome de cada arquivo precisa conter o nome do mapa ou do agente (ex.: <b>bind.png</b>, <b>jett.png</b>). Eles ficam só neste navegador.</p>
      <p><input type="file" id="imgFiles" accept="image/*" multiple aria-label="Arquivos de imagem"></p>
      ${report ? `<p class="small">${report.done.length ? `<span class="teal">Adicionado: ${report.done.join(', ')}.</span> ` : ''}${report.failed.map(f => `<span class="red">${f.replace(/</g, '&lt;')}.</span> `).join('')}${report.saved ? '' : '<span class="red">Sem espaço para guardar: valem só até fechar a página.</span>'}</p>` : ''}
      <div class="small muted">Mapas</div>${chips(CALIBRATED, m => mapImg(m.id))}
      <div class="small muted">Agentes</div>${chips(NAMES, n => src(n))}
      <div class="row"><button class="primary" id="imgClose">Fechar</button><button class="sm" id="imgClear">Apagar as minhas</button></div></div>`;
    box.querySelector('#imgFiles').onchange = async e => panel(await add([...e.target.files]));
    box.querySelector('#imgClose').onclick = () => { box.remove(); if (G.Imagens.onclose) G.Imagens.onclose(); };
    box.querySelector('#imgClear').onclick = () => { clear(); panel(); };
  }

  const ready = Promise.all([restore().catch(() => {}), bundled()]);
  G.Imagens = { add, clear, icon, route, map: mapImg, agent: n => imgs.agents[n] || own.agents[n] || null, thumb, buildFor, open: () => panel(), ready, onclose: null };
})(window);
