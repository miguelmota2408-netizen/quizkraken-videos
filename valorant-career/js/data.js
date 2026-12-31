/* Base de dados do jogo. Elencos conferidos no vlr.gg em 31/12/2026 (ver docs/PESQUISA.md).
 * Notas (OVR), idades, salários e orçamentos são ESTIMATIVAS do jogo, não dados oficiais. */
(function (G) {
  'use strict';

  const ROLES = { D: 'Duelista', C: 'Controlador', I: 'Iniciador', S: 'Sentinela', F: 'Flex' };

  const AGENTS = {
    D: ['Jett', 'Raze', 'Neon', 'Phoenix', 'Reyna', 'Yoru', 'Iso', 'Waylay', 'Hush'],
    C: ['Omen', 'Viper', 'Brimstone', 'Astra', 'Clove', 'Harbor', 'Miks'],
    I: ['Sova', 'Fade', 'Breach', 'Skye', 'KAY/O', 'Gekko', 'Tejo'],
    S: ['Killjoy', 'Cypher', 'Sage', 'Chamber', 'Deadlock', 'Vyse', 'Veto']
  };

  /* Mapas: esquemas próprios (não são os minimapas oficiais). Coordenadas 0..1000.
   * a = base atacante, d = base defensora. meta = agentes que ganham bônus no mapa. */
  const MAPS = [
    { id: 'abyss', name: 'Abyss', atk: 0.48, meta: ['Jett', 'Omen', 'Sova', 'Astra', 'Cypher'], tip: 'Bordas sem proteção: cuidado em duelos abertos.',
      nodes: { a: [500, 920], d: [500, 90], al: [180, 720], am: [470, 690], bl: [830, 700], A: [200, 270], B: [810, 290], mid: [500, 460], am2: [330, 470], bm: [690, 480], ca: [380, 170], cb: [640, 170] },
      edges: 'a-al a-am a-bl al-A al-am2 am-mid am-am2 bl-B bl-bm mid-am2 mid-bm am2-A bm-B mid-d A-ca ca-d B-cb cb-d' },
    { id: 'bind', name: 'Bind', atk: 0.49, meta: ['Raze', 'Viper', 'Brimstone', 'Skye', 'Cypher'], tip: 'Sem meio: rotações passam pela base ou pelos teleportes.',
      nodes: { a: [500, 900], d: [500, 100], al: [220, 760], bl: [780, 760], as: [120, 480], ah: [330, 520], bs: [880, 480], bh: [670, 520], A: [240, 250], B: [760, 260], ct: [500, 250] },
      edges: 'a-al a-bl al-as al-ah bl-bs bl-bh as-A ah-A bs-B bh-B A-ct B-ct ct-d A-d B-d ah~bl bh~al' },
    { id: 'corrode', name: 'Corrode', atk: 0.47, meta: ['Yoru', 'Omen', 'Sova', 'Fade', 'Vyse'], tip: 'Corredores longos; o meio decide as rotações.',
      nodes: { a: [500, 920], d: [500, 90], al: [200, 740], am: [500, 710], bl: [800, 740], A: [170, 300], B: [830, 300], mid: [500, 480], ma: [320, 390], mb: [680, 390], ct: [500, 240] },
      edges: 'a-al a-am a-bl al-A al-ma am-mid bl-B bl-mb mid-ma mid-mb ma-A mb-B mid-ct ct-d ct-A ct-B A-d B-d' },
    { id: 'haven', name: 'Haven', atk: 0.48, meta: ['Jett', 'Omen', 'Breach', 'Sova', 'Killjoy'], tip: 'Três sites: defesa espalhada, ataque escolhe a brecha.',
      nodes: { a: [500, 930], d: [500, 80], al: [150, 720], am: [500, 720], cl: [850, 720], A: [130, 270], B: [500, 330], C: [870, 270], gar: [690, 500], mw: [330, 500], lk: [300, 200], ck: [700, 200] },
      edges: 'a-al a-am a-cl al-A al-mw am-mw am-B am-gar cl-C cl-gar mw-A mw-B gar-B gar-C A-lk lk-d lk-B B-d C-ck ck-d ck-B' },
    { id: 'lotus', name: 'Lotus', atk: 0.48, meta: ['Raze', 'Viper', 'Omen', 'Fade', 'Killjoy'], tip: 'Três sites e portas giratórias: pressão dupla funciona.',
      nodes: { a: [500, 930], d: [500, 90], al: [170, 710], am: [480, 700], cl: [830, 720], A: [150, 320], B: [500, 370], C: [850, 320], x1: [320, 480], x2: [680, 480], ta: [300, 190], tc: [700, 190] },
      edges: 'a-al a-am a-cl al-A al-x1 am-x1 am-B am-x2 cl-C cl-x2 x1-A x1-B x2-B x2-C A-ta ta-d ta-B B-d C-tc tc-d tc-B' },
    { id: 'summit', name: 'Summit', atk: 0.50, meta: ['Neon', 'Clove', 'KAY/O', 'Tejo', 'Deadlock'], tip: 'Mapa novo: passagens verticais e entradas apertadas.',
      nodes: { a: [500, 910], d: [500, 90], al: [240, 780], bl: [760, 780], am: [500, 660], lo: [130, 540], A: [230, 300], B: [780, 300], mid: [500, 440], hi: [870, 540], ct: [500, 230] },
      edges: 'a-al a-bl a-am al-lo lo-A al-am am-mid bl-hi hi-B bl-am mid-A mid-B mid-ct ct-A ct-B ct-d A-d B-d' },
    { id: 'sunset', name: 'Sunset', atk: 0.49, meta: ['Neon', 'Omen', 'Gekko', 'Breach', 'Cypher'], tip: 'Controle de meio é quase obrigatório.',
      nodes: { a: [500, 920], d: [500, 90], al: [190, 750], am: [500, 730], bl: [810, 750], A: [190, 290], B: [810, 290], mid: [500, 500], lk: [350, 370], mk: [650, 370], ct: [500, 210] },
      edges: 'a-al a-am a-bl al-A al-mid am-mid bl-B bl-mid mid-lk mid-mk lk-A mk-B lk-ct mk-ct ct-d A-d B-d' }
  ];

  const WEAPONS = {
    classic: { name: 'Classic', cost: 0, power: 0.55 },
    ghost: { name: 'Ghost', cost: 500, power: 0.66 },
    sheriff: { name: 'Sheriff', cost: 800, power: 0.74 },
    spectre: { name: 'Spectre', cost: 1600, power: 0.84 },
    bulldog: { name: 'Bulldog', cost: 2050, power: 0.91 },
    vandal: { name: 'Vandal', cost: 2900, power: 1.10 },
    phantom: { name: 'Phantom', cost: 2900, power: 1.08 },
    op: { name: 'Operator', cost: 4700, power: 1.30 }
  };

  /* Elencos: temporada 2026 (js/elencos.js). Parceiros: lista do ciclo 2027. */
  const PARTNERS = '100t g2 kru lev loud mibr nrg sen bbl fnc fut m8 kc th tl vit fs geng prx rrq t1 zeta ag blg edg jdg te tyl xlg'.split(' ');
  const TEAMS = G.ELENCOS.teams.map(t => Object.assign({}, t, { partner: PARTNERS.includes(t.id) }));
  const FREE_AGENTS = G.ELENCOS.free;

  const REGIONS = { AM: 'Américas', EMEA: 'EMEA', PAC: 'Pacífico', CN: 'China' };

  G.DATA = { ROLES, AGENTS, MAPS, WEAPONS, TEAMS, FREE_AGENTS, REGIONS };
})(typeof window !== 'undefined' ? window : globalThis);
